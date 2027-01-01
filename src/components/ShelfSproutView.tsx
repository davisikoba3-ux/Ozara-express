import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BookOpen,
  Check,
  Download,
  Eye,
  FileText,
  Image as ImageIcon,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
} from '../firebase';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  ShelfBook,
  ShelfBookGenre,
  ShelfBookPage,
  ShelfCartItem,
  ShelfOrder,
} from '../types';
import { formatUGX } from '../utils/format';
import { uploadImageToR2 } from '../utils/r2Upload';
import { ConfirmDialog } from './ConfirmDialog';
import { PopupTone } from './NotificationPopup';

interface ShelfSproutViewProps {
  userUid: string | null;
  userEmail: string | null;
  userName: string;
  userPhone?: string;
  isAdmin: boolean;
  onBack: () => void;
  onOpenAuth: () => void;
  onShowToast: (msg: string, opts?: { title?: string; tone?: PopupTone }) => void;
}

type ShelfTab = 'library' | 'leaderboard' | 'my_books' | 'cart';

const GENRES: ShelfBookGenre[] = [
  'Novel',
  'Romance',
  'Thriller',
  'Business',
  'Self-Help',
  'Poetry',
  'Education',
  'Sci-Fi',
];

const CART_STORAGE_KEY = 'ozara_shelf_cart_v1';
const MAX_PDF_PAGES = 4;
const MAX_SINGLE_PDF_DATAURL = 820000; // ~600 KB binary PDF safely inside Firestore 1MB doc limit

function compressCoverTo2x3(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read cover image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid cover image file.'));
      img.onload = () => {
        const targetW = 480;
        const targetH = 720;
        const targetRatio = targetW / targetH;
        const srcRatio = img.width / img.height;

        let sx = 0;
        let sy = 0;
        let sw = img.width;
        let sh = img.height;

        if (srcRatio > targetRatio) {
          sw = img.height * targetRatio;
          sx = (img.width - sw) / 2;
        } else {
          sh = img.width / targetRatio;
          sy = (img.height - sh) / 2;
        }

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Could not process image.'));
          return;
        }
        ctx.fillStyle = '#18181b';
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);

        let quality = 0.82;
        let dataUrl = canvas.toDataURL('image/jpeg', quality);
        while (dataUrl.length > 420000 && quality > 0.45) {
          quality -= 0.08;
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function readPdfAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      reject(new Error(`"${file.name}" must be a PDF file.`));
      return;
    }
    if (file.size > 600 * 1024) {
      reject(new Error(`"${file.name}" is too large. Keep each PDF page under 600 KB.`));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Could not read "${file.name}".`));
    reader.onload = () => {
      const result = String(reader.result || '');
      if (result.length > MAX_SINGLE_PDF_DATAURL) {
        reject(new Error(`"${file.name}" exceeds the max page size. Compress it slightly and retry.`));
        return;
      }
      resolve(result);
    };
    reader.readAsDataURL(file);
  });
}

interface PendingPdfPage {
  fileName: string;
  mimeType: string;
  dataUrl: string;
  sizeKb: number;
}

export const ShelfSproutView: React.FC<ShelfSproutViewProps> = ({
  userUid,
  userEmail,
  userName,
  userPhone = '',
  isAdmin,
  onBack,
  onOpenAuth,
  onShowToast,
}) => {
  const [tab, setTab] = useState<ShelfTab>('library');
  const [books, setBooks] = useState<ShelfBook[]>([]);
  const [loadingBooks, setLoadingBooks] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGenre, setSelectedGenre] = useState<ShelfBookGenre | 'All'>('All');

  // Persistent shopping cart
  const [cart, setCart] = useState<ShelfCartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as ShelfCartItem[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {}
  }, [cart]);

  // Buyer orders
  const [myOrders, setMyOrders] = useState<ShelfOrder[]>([]);

  // Upload modal state
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [title, setTitle] = useState('');
  const [authorName, setAuthorName] = useState(userName || '');
  const [genre, setGenre] = useState<ShelfBookGenre>('Novel');
  const [priceInput, setPriceInput] = useState('');
  const [synopsis, setSynopsis] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [pdfPages, setPdfPages] = useState<PendingPdfPage[]>([]);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);

  // Reader / Preview modal state
  const [activeBook, setActiveBook] = useState<ShelfBook | null>(null);
  const [activePages, setActivePages] = useState<ShelfBookPage[]>([]);
  const [loadingPages, setLoadingPages] = useState(false);
  const [currentPageIdx, setCurrentPageIdx] = useState(0);

  // Cart checkout state
  const [buyerName, setBuyerName] = useState(userName || '');
  const [buyerPhone, setBuyerPhone] = useState(userPhone || '');
  const [orderNote, setOrderNote] = useState('');
  const [placingOrder, setPlacingOrder] = useState(false);

  // Delete confirmation state
  const [bookToDelete, setBookToDelete] = useState<ShelfBook | null>(null);
  const [deletingBook, setDeletingBook] = useState(false);

  useEffect(() => {
    if (userName && !authorName) setAuthorName(userName);
    if (userName && !buyerName) setBuyerName(userName);
    if (userPhone && !buyerPhone) setBuyerPhone(userPhone);
  }, [userName, userPhone]);

  // Live books stream from Firestore
  useEffect(() => {
    const q = query(collection(db, 'shelf_books'), limit(60));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ShelfBook, 'id'>) }))
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setBooks(list);
        setLoadingBooks(false);
      },
      (err) => {
        setLoadingBooks(false);
        handleFirestoreError(err, OperationType.LIST, 'shelf_books');
      }
    );
    return () => unsub();
  }, []);

  // Buyer's own orders
  useEffect(() => {
    if (!userUid) {
      setMyOrders([]);
      return;
    }
    const q = query(
      collection(db, 'shelf_orders'),
      where('buyerId', '==', userUid),
      limit(20)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ShelfOrder, 'id'>) }))
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setMyOrders(list);
      },
      () => {}
    );
    return () => unsub();
  }, [userUid]);

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return books.filter((b) => {
      if (selectedGenre !== 'All' && b.genre !== selectedGenre) return false;
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.authorName.toLowerCase().includes(q) ||
        b.genre.toLowerCase().includes(q)
      );
    });
  }, [books, searchQuery, selectedGenre]);

  const myBooks = useMemo(() => {
    if (!userUid) return [];
    return books.filter((b) => b.authorId === userUid);
  }, [books, userUid]);

  // Real Best Writers Leaderboard aggregated from Firestore books
  const writersLeaderboard = useMemo(() => {
    const map = new Map<
      string,
      {
        authorId: string;
        authorName: string;
        booksCount: number;
        totalReads: number;
        totalSales: number;
        totalRevenueUgx: number;
        score: number;
      }
    >();

    for (const b of books) {
      const existing = map.get(b.authorId) || {
        authorId: b.authorId,
        authorName: b.authorName,
        booksCount: 0,
        totalReads: 0,
        totalSales: 0,
        totalRevenueUgx: 0,
        score: 0,
      };
      existing.booksCount += 1;
      existing.totalReads += b.readsCount || 0;
      existing.totalSales += b.salesCount || 0;
      existing.totalRevenueUgx += (b.salesCount || 0) * (b.priceUgx || 0);
      existing.score = existing.totalSales * 10 + existing.totalReads + existing.booksCount * 5;
      map.set(b.authorId, existing);
    }

    return Array.from(map.values()).sort((a, b) => b.score - a.score || b.totalSales - a.totalSales);
  }, [books]);

  const cartTotal = useMemo(
    () => cart.reduce((sum, item) => sum + (item.priceUgx || 0), 0),
    [cart]
  );

  const isInCart = (bookId: string) => cart.some((c) => c.bookId === bookId);

  const handleAddToCart = (book: ShelfBook) => {
    if (isInCart(book.id)) {
      onShowToast('Already in your cart.', { title: 'Shelf Sprout', tone: 'info' });
      return;
    }
    setCart((prev) => [
      ...prev,
      {
        bookId: book.id,
        title: book.title,
        authorId: book.authorId,
        authorName: book.authorName,
        coverUrl: book.coverUrl,
        priceUgx: book.priceUgx,
      },
    ]);
    onShowToast(`Added "${book.title}" to cart.`, { title: 'Added to Cart', tone: 'success' });
  };

  const handleRemoveFromCart = (bookId: string) => {
    setCart((prev) => prev.filter((c) => c.bookId !== bookId));
  };

  const handleOpenBook = async (book: ShelfBook) => {
    setActiveBook(book);
    setActivePages([]);
    setCurrentPageIdx(0);
    setLoadingPages(true);

    // Increment reads counter safely (public read metric)
    updateDoc(doc(db, 'shelf_books', book.id), {
      readsCount: increment(1),
    }).catch(() => {});

    try {
      const snap = await getDocs(collection(db, 'shelf_books', book.id, 'pages'));
      const loaded = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<ShelfBookPage, 'id'>) }))
        .sort((a, b) => a.pageNumber - b.pageNumber);
      setActivePages(loaded);
    } catch {
      onShowToast('Could not load preview pages right now.', { title: 'Notice', tone: 'error' });
    } finally {
      setLoadingPages(false);
    }
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onShowToast('Please choose a valid image for the book cover.', { title: 'Invalid File', tone: 'error' });
      return;
    }
    try {
      setUploadingCover(true);
      const dataUrl = await compressCoverTo2x3(file);
      const r2CoverUrl = await uploadImageToR2(dataUrl, file.name);
      setCoverUrl(r2CoverUrl);
      onShowToast('Cover image ready!', { title: 'Cover Added', tone: 'success' });
    } catch (err: any) {
      onShowToast(err?.message || 'Could not process cover image.', { title: 'Error', tone: 'error' });
    } finally {
      setUploadingCover(false);
      if (coverInputRef.current) coverInputRef.current.value = '';
    }
  };

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const remaining = MAX_PDF_PAGES - pdfPages.length;
    if (remaining <= 0) {
      onShowToast(`You can upload up to ${MAX_PDF_PAGES} PDF pages per book.`, {
        title: 'Limit Reached',
        tone: 'warning',
      });
      return;
    }

    const chosen = files.slice(0, remaining);
    if (files.length > remaining) {
      onShowToast(`Only the first ${remaining} PDF page(s) were added (max 4 pages).`, {
        title: 'Max 4 Pages',
        tone: 'warning',
      });
    }

    setUploadingPdf(true);
    try {
      const processed: PendingPdfPage[] = [];
      for (const file of chosen) {
        const dataUrl = await readPdfAsDataUrl(file);
        processed.push({
          fileName: file.name.slice(0, 180),
          mimeType: 'application/pdf',
          dataUrl,
          sizeKb: Math.max(1, Math.round(file.size / 1024)),
        });
      }
      setPdfPages((prev) => [...prev, ...processed].slice(0, MAX_PDF_PAGES));
      onShowToast(`${processed.length} PDF page(s) added.`, { title: 'Pages Ready', tone: 'success' });
    } catch (err: any) {
      onShowToast(err?.message || 'Could not attach PDF page.', { title: 'Upload Issue', tone: 'error' });
    } finally {
      setUploadingPdf(false);
      if (pdfInputRef.current) pdfInputRef.current.value = '';
    }
  };

  const handlePublishBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userUid) {
      onOpenAuth();
      return;
    }
    if (!title.trim()) {
      onShowToast('Please enter your book or novel title.', { title: 'Missing Title', tone: 'error' });
      return;
    }
    if (!coverUrl) {
      onShowToast('Please upload a cover picture first.', { title: 'Cover Required', tone: 'error' });
      return;
    }
    if (pdfPages.length === 0) {
      onShowToast('Please upload at least 1 PDF page (up to 4).', { title: 'PDF Required', tone: 'error' });
      return;
    }

    const parsedPrice = Math.max(0, Math.round(parseFloat(priceInput.replace(/[^0-9.]/g, '')) || 0));
    const bookId = `book_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const now = Date.now();

    setPublishing(true);
    try {
      await setDoc(doc(db, 'shelf_books', bookId), {
        authorId: userUid,
        authorName: (authorName.trim() || userName || userEmail?.split('@')[0] || 'Writer').slice(0, 100),
        title: title.trim().slice(0, 140),
        synopsis: synopsis.trim().slice(0, 1000),
        genre,
        priceUgx: parsedPrice,
        coverUrl,
        pageCount: pdfPages.length,
        readsCount: 0,
        salesCount: 0,
        createdAt: now,
        updatedAt: now,
      });

      for (let i = 0; i < pdfPages.length; i++) {
        const pg = pdfPages[i];
        await setDoc(doc(db, 'shelf_books', bookId, 'pages', `page_${i + 1}`), {
          authorId: userUid,
          pageNumber: i + 1,
          fileName: pg.fileName,
          mimeType: pg.mimeType,
          dataUrl: pg.dataUrl,
          createdAt: now,
        });
      }

      setTitle('');
      setPriceInput('');
      setSynopsis('');
      setCoverUrl('');
      setPdfPages([]);
      setShowUploadModal(false);
      setTab('my_books');
      onShowToast('Your book is now live on Shelf Sprout!', { title: 'Published', tone: 'success' });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `shelf_books/${bookId}`);
      onShowToast('Could not publish your book. Please try again.', { title: 'Error', tone: 'error' });
    } finally {
      setPublishing(false);
    }
  };

  const handleConfirmDeleteBook = async () => {
    const target = bookToDelete;
    if (!target) return;
    setDeletingBook(true);
    try {
      const pageSnap = await getDocs(collection(db, 'shelf_books', target.id, 'pages'));
      await Promise.all(
        pageSnap.docs.map((p) => deleteDoc(doc(db, 'shelf_books', target.id, 'pages', p.id)).catch(() => {}))
      );
      await deleteDoc(doc(db, 'shelf_books', target.id));
      setCart((prev) => prev.filter((c) => c.bookId !== target.id));
      if (activeBook?.id === target.id) setActiveBook(null);
      setBookToDelete(null);
      onShowToast('Book removed from Shelf Sprout.', { title: 'Deleted', tone: 'info' });
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `shelf_books/${target.id}`);
      onShowToast('Could not delete this book.', { title: 'Error', tone: 'error' });
    } finally {
      setDeletingBook(false);
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userUid) {
      onOpenAuth();
      return;
    }
    if (cart.length === 0) return;
    if (!buyerName.trim() || buyerPhone.trim().length < 6) {
      onShowToast('Please enter your name and valid phone number.', { title: 'Details Required', tone: 'error' });
      return;
    }

    setPlacingOrder(true);
    const orderId = `sord_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    try {
      await setDoc(doc(db, 'shelf_orders', orderId), {
        buyerId: userUid,
        buyerName: buyerName.trim().slice(0, 100),
        buyerPhone: buyerPhone.trim().slice(0, 40),
        note: orderNote.trim().slice(0, 300),
        items: cart,
        totalUgx: cartTotal,
        status: 'pending',
        createdAt: Date.now(),
      });

      // Update live salesCount on each ordered book so Best Writers Leaderboard updates immediately
      await Promise.all(
        cart.map((item) =>
          updateDoc(doc(db, 'shelf_books', item.bookId), {
            salesCount: increment(1),
          }).catch(() => {})
        )
      );

      setCart([]);
      setOrderNote('');
      onShowToast('Order placed! Writers have been credited on the leaderboard.', {
        title: 'Order Confirmed',
        tone: 'success',
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `shelf_orders/${orderId}`);
      onShowToast('Could not place your order. Please try again.', { title: 'Error', tone: 'error' });
    } finally {
      setPlacingOrder(false);
    }
  };

  const currentPage = activePages[currentPageIdx] || null;

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 pb-24 space-y-5 animate-fade-in">
      {/* Top Editorial Header */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="w-9 h-9 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center text-zinc-700 dark:text-zinc-200 hover:border-[#00B53F] transition cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-display text-lg sm:text-2xl font-extrabold tracking-tight text-zinc-950 dark:text-white leading-none">
                SHELF SPROUT
              </h1>
              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-red-600 text-white text-[10px] font-black uppercase tracking-wider shadow-xs">
                NEW
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              eBooks &amp; Novels
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setTab('cart')}
            className="relative h-9 px-3 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-[#00B53F] text-zinc-800 dark:text-zinc-100 text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <ShoppingCart className="w-4 h-4 text-[#00B53F]" />
            <span className="hidden sm:inline">Cart</span>
            {cart.length > 0 && (
              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center font-mono">
                {cart.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              if (!userUid) {
                onOpenAuth();
                return;
              }
              setShowUploadModal(true);
            }}
            className="h-9 px-3.5 rounded-xl bg-[#00B53F] hover:bg-[#009b35] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Upload Book</span>
          </button>
        </div>
      </header>

      {/* Tabs Bar */}
      <nav
        role="tablist"
        aria-label="Shelf Sprout Sections"
        className="flex items-center gap-1.5 overflow-x-auto scrollbar-none p-1 rounded-2xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800"
      >
        {[
          { id: 'library' as ShelfTab, label: 'Library', icon: <BookOpen className="w-3.5 h-3.5" />, count: books.length },
          { id: 'leaderboard' as ShelfTab, label: 'Top Writers', icon: <Award className="w-3.5 h-3.5" />, count: writersLeaderboard.length },
          { id: 'my_books' as ShelfTab, label: 'My Uploads', icon: <Upload className="w-3.5 h-3.5" />, count: myBooks.length },
          { id: 'cart' as ShelfTab, label: 'Cart', icon: <ShoppingCart className="w-3.5 h-3.5" />, count: cart.length },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`h-9 px-3.5 rounded-xl text-xs font-bold whitespace-nowrap inline-flex items-center gap-1.5 transition cursor-pointer ${
              tab === item.id
                ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs'
                : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
            {item.count > 0 && (
              <span
                className={`text-[10px] font-mono px-1.5 py-0.5 rounded-md ${
                  item.id === 'cart' && item.count > 0
                    ? 'bg-red-600 text-white'
                    : 'bg-zinc-200/80 dark:bg-zinc-700 text-zinc-700 dark:text-zinc-200'
                }`}
              >
                {item.count}
              </span>
            )}
          </button>
        ))}
      </nav>

      {/* TAB 1: LIBRARY */}
      {tab === 'library' && (
        <div className="space-y-4">
          {/* Search + Genre Filters */}
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search novels, eBooks, or authors..."
                className="w-full h-10 pl-10 pr-4 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs sm:text-sm text-zinc-950 dark:text-white focus:outline-none focus:border-[#00B53F]"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
              {(['All', ...GENRES] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setSelectedGenre(g)}
                  className={`h-9 px-3 rounded-xl text-xs font-semibold whitespace-nowrap border transition cursor-pointer ${
                    selectedGenre === g
                      ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white'
                      : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800 hover:border-[#00B53F]'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          {loadingBooks ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5 sm:gap-4" aria-busy="true" aria-label="Loading Shelf Sprout">
              {Array.from({ length: 5 }).map((_, idx) => (
                <div
                  key={idx}
                  className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 p-2.5 space-y-2.5"
                >
                  <div className="aspect-[2/3] w-full rounded-xl ozara-shimmer" />
                  <div className="h-3.5 w-4/5 rounded ozara-shimmer" />
                  <div className="h-3 w-1/2 rounded ozara-shimmer" />
                </div>
              ))}
            </div>
          ) : filteredBooks.length === 0 ? (
            <div className="py-8 px-4 text-center rounded-2xl bg-white dark:bg-zinc-900 border border-dashed border-zinc-300 dark:border-zinc-700 space-y-2.5 max-w-md mx-auto">
              <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-950/50 text-red-600 mx-auto flex items-center justify-center">
                <BookOpen className="w-5 h-5" />
              </div>
              <h2 className="font-display text-base font-bold text-zinc-950 dark:text-white">
                {books.length === 0 ? 'Be the first writer on Shelf Sprout' : 'No matching books found'}
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-sm mx-auto">
                Upload a book cover picture and up to 4 PDF preview pages to reach readers and climb the Best Writers leaderboard.
              </p>
              <button
                type="button"
                onClick={() => (userUid ? setShowUploadModal(true) : onOpenAuth())}
                className="h-10 px-5 rounded-xl bg-[#00B53F] hover:bg-[#009b35] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                <span>Upload Your First Book</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
              {filteredBooks.map((book) => {
                const inCart = isInCart(book.id);
                return (
                  <article
                    key={book.id}
                    className="group bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 hover:border-[#00B53F]/60 overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => handleOpenBook(book)}
                      className="relative w-full aspect-[2/3] bg-zinc-100 dark:bg-zinc-950 overflow-hidden cursor-pointer text-left"
                    >
                      <img
                        src={book.coverUrl}
                        alt={book.title}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-zinc-950/75 text-white text-[10px] font-bold backdrop-blur-xs">
                        {book.genre}
                      </span>
                      <span className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-white/95 text-zinc-950 text-[10px] font-bold font-mono shadow-xs">
                        {book.pageCount}p PDF
                      </span>
                    </button>

                    <div className="p-3 flex flex-col flex-1 gap-2">
                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => handleOpenBook(book)}
                          className="font-display text-xs sm:text-sm font-bold text-zinc-950 dark:text-white line-clamp-2 text-left hover:text-[#00B53F] cursor-pointer leading-snug"
                        >
                          {book.title}
                        </button>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                          by {book.authorName}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-[10px] text-zinc-500 dark:text-zinc-400">
                        <span className="font-mono font-extrabold text-xs text-[#00B53F]">
                          {book.priceUgx === 0 ? 'FREE' : formatUGX(book.priceUgx)}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono">
                          <Eye className="w-3 h-3" />
                          {book.readsCount || 0}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => handleOpenBook(book)}
                          className="h-8 rounded-lg bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-900 dark:text-zinc-100 text-[11px] font-bold transition cursor-pointer"
                        >
                          Read
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAddToCart(book)}
                          className={`h-8 rounded-lg text-[11px] font-bold inline-flex items-center justify-center gap-1 transition cursor-pointer ${
                            inCart
                              ? 'bg-emerald-50 text-[#00B53F] border border-[#00B53F]/40 dark:bg-emerald-950/50'
                              : 'bg-[#00B53F] hover:bg-[#009b35] text-white'
                          }`}
                        >
                          {inCart ? (
                            <>
                              <Check className="w-3 h-3" />
                              <span>Added</span>
                            </>
                          ) : (
                            <>
                              <ShoppingCart className="w-3 h-3" />
                              <span>Cart</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: BEST WRITERS LEADERBOARD */}
      {tab === 'leaderboard' && (
        <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 dark:border-zinc-800 pb-3">
            <div>
              <h2 className="font-display text-base sm:text-lg font-extrabold text-zinc-950 dark:text-white flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-500" />
                <span>Best Writers Leaderboard</span>
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Ranked live by book orders, reader previews, and published titles.
              </p>
            </div>
            <span className="text-[11px] font-semibold text-[#00B53F]">Live Rankings</span>
          </div>

          {writersLeaderboard.length === 0 ? (
            <p className="text-xs text-zinc-500 text-center py-10">
              No writers ranked yet. Upload a book to take the #1 spot!
            </p>
          ) : (
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {writersLeaderboard.map((w, idx) => {
                const rank = idx + 1;
                const badgeStyle =
                  rank === 1
                    ? 'bg-amber-400 text-zinc-950'
                    : rank === 2
                    ? 'bg-zinc-300 text-zinc-900'
                    : rank === 3
                    ? 'bg-amber-700 text-white'
                    : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300';

                return (
                  <div
                    key={w.authorId}
                    className="py-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-8 h-8 rounded-full font-mono text-xs font-black flex items-center justify-center shrink-0 ${badgeStyle}`}
                      >
                        #{rank}
                      </span>
                      <div className="min-w-0">
                        <div className="font-display text-sm font-bold text-zinc-950 dark:text-white truncate">
                          {w.authorName}
                        </div>
                        <div className="text-[11px] text-zinc-500 dark:text-zinc-400 flex items-center gap-2 flex-wrap">
                          <span>{w.booksCount} {w.booksCount === 1 ? 'book' : 'books'}</span>
                          <span>·</span>
                          <span>{w.totalReads} reads</span>
                          <span>·</span>
                          <span>{w.totalSales} orders</span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="font-mono text-sm font-extrabold text-[#00B53F]">
                        {w.score.toLocaleString()} pts
                      </div>
                      {w.totalRevenueUgx > 0 && (
                        <div className="font-mono text-[10px] text-zinc-500">
                          {formatUGX(w.totalRevenueUgx)}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: MY UPLOADS */}
      {tab === 'my_books' && (
        <section className="space-y-4">
          {!userUid ? (
            <div className="p-8 text-center rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-3">
              <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-200">
                Sign in to upload your eBooks &amp; novels.
              </p>
              <button
                type="button"
                onClick={onOpenAuth}
                className="h-10 px-5 rounded-xl bg-[#00B53F] text-white text-xs font-bold cursor-pointer"
              >
                Sign In
              </button>
            </div>
          ) : myBooks.length === 0 ? (
            <div className="p-10 text-center rounded-2xl bg-white dark:bg-zinc-900 border border-dashed border-zinc-300 dark:border-zinc-700 space-y-3">
              <p className="text-sm font-semibold text-zinc-600 dark:text-zinc-300">
                You haven&apos;t uploaded any books yet.
              </p>
              <button
                type="button"
                onClick={() => setShowUploadModal(true)}
                className="h-10 px-5 rounded-xl bg-[#00B53F] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Upload Book</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {myBooks.map((book) => (
                <div
                  key={book.id}
                  className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-3 flex items-center gap-3"
                >
                  <img
                    src={book.coverUrl}
                    alt={book.title}
                    className="w-16 h-24 rounded-lg object-cover shrink-0 bg-zinc-100"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <h3 className="font-display text-sm font-bold text-zinc-950 dark:text-white truncate">
                      {book.title}
                    </h3>
                    <p className="text-[11px] text-zinc-500">
                      {book.genre} · {book.pageCount} PDF pages
                    </p>
                    <p className="font-mono text-xs font-bold text-[#00B53F]">
                      {book.priceUgx === 0 ? 'FREE' : formatUGX(book.priceUgx)}
                    </p>
                    <p className="text-[11px] text-zinc-500">
                      {book.readsCount || 0} reads · {book.salesCount || 0} orders
                    </p>
                  </div>
                  <div className="flex flex-col gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleOpenBook(book)}
                      className="h-8 px-3 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-xs font-semibold text-zinc-800 dark:text-zinc-100 cursor-pointer"
                    >
                      Open
                    </button>
                    <button
                      type="button"
                      onClick={() => setBookToDelete(book)}
                      className="h-8 px-3 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 4: SHOPPING CART & ORDERS */}
      {tab === 'cart' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 space-y-4">
            <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-4 sm:p-5 space-y-3">
              <h2 className="font-display text-sm sm:text-base font-bold text-zinc-950 dark:text-white flex items-center gap-2">
                <ShoppingCart className="w-4 h-4 text-[#00B53F]" />
                <span>Your Book Cart ({cart.length})</span>
              </h2>

              {cart.length === 0 ? (
                <div className="py-10 text-center space-y-3">
                  <p className="text-xs text-zinc-500">
                    Your Shelf Sprout cart is empty. Pick a novel or eBook from the library!
                  </p>
                  <button
                    type="button"
                    onClick={() => setTab('library')}
                    className="h-9 px-4 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-bold cursor-pointer"
                  >
                    Browse Library
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {cart.map((item) => (
                    <div key={item.bookId} className="py-3 flex items-center gap-3">
                      <img
                        src={item.coverUrl}
                        alt={item.title}
                        className="w-12 h-16 rounded-md object-cover shrink-0 bg-zinc-100"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs sm:text-sm font-bold text-zinc-950 dark:text-white truncate">
                          {item.title}
                        </div>
                        <div className="text-[11px] text-zinc-500 truncate">
                          by {item.authorName}
                        </div>
                        <div className="font-mono text-xs font-bold text-[#00B53F] mt-0.5">
                          {item.priceUgx === 0 ? 'FREE' : formatUGX(item.priceUgx)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveFromCart(item.bookId)}
                        aria-label="Remove from cart"
                        className="p-2 rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {myOrders.length > 0 && (
              <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-4 sm:p-5 space-y-3">
                <h3 className="font-display text-sm font-bold text-zinc-950 dark:text-white">
                  Your Recent Book Orders ({myOrders.length})
                </h3>
                <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {myOrders.map((ord) => (
                    <div key={ord.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <div className="font-semibold text-zinc-950 dark:text-white truncate">
                          {ord.items.map((i) => i.title).join(', ')}
                        </div>
                        <div className="text-[11px] text-zinc-500">
                          {ord.items.length} {ord.items.length === 1 ? 'book' : 'books'} · {new Date(ord.createdAt).toLocaleDateString()}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono font-bold text-[#00B53F]">
                          {ord.totalUgx === 0 ? 'FREE' : formatUGX(ord.totalUgx)}
                        </div>
                        <div className="text-[10px] capitalize text-zinc-500">{ord.status}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <form
            onSubmit={handlePlaceOrder}
            className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-4 sm:p-5 space-y-3.5 h-fit"
          >
            <h3 className="font-display text-sm font-bold text-zinc-950 dark:text-white">
              Checkout Summary
            </h3>
            <div className="flex items-center justify-between text-xs border-b border-zinc-100 dark:border-zinc-800 pb-2.5">
              <span className="text-zinc-500">Items ({cart.length})</span>
              <span className="font-mono text-base font-extrabold text-zinc-950 dark:text-white">
                {cartTotal === 0 ? 'FREE' : formatUGX(cartTotal)}
              </span>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-zinc-500 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={buyerName}
                onChange={(e) => setBuyerName(e.target.value)}
                placeholder="Your name"
                className="w-full h-9 px-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-950 dark:text-white focus:outline-none focus:border-[#00B53F]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-zinc-500 mb-1">Phone / WhatsApp</label>
              <input
                type="tel"
                required
                value={buyerPhone}
                onChange={(e) => setBuyerPhone(e.target.value)}
                placeholder="+256 7XX XXXXXX"
                className="w-full h-9 px-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs font-mono text-zinc-950 dark:text-white focus:outline-none focus:border-[#00B53F]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-zinc-500 mb-1">Note (optional)</label>
              <input
                type="text"
                maxLength={300}
                value={orderNote}
                onChange={(e) => setOrderNote(e.target.value)}
                placeholder="Delivery preference or message"
                className="w-full h-9 px-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-950 dark:text-white focus:outline-none focus:border-[#00B53F]"
              />
            </div>

            <button
              type="submit"
              disabled={cart.length === 0 || placingOrder}
              className="w-full h-10 rounded-xl bg-[#00B53F] hover:bg-[#009b35] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-50"
            >
              {placingOrder ? (
                <span>Placing Order...</span>
              ) : (
                <span>{userUid ? 'Place Order' : 'Sign In to Checkout'}</span>
              )}
            </button>
          </form>
        </div>
      )}

      {/* MODAL: UPLOAD BOOK (Cover + Up to 4 PDF Pages) */}
      {showUploadModal && (
        <div
          className="fixed inset-0 z-[700] bg-black/65 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
          onClick={() => !publishing && setShowUploadModal(false)}
        >
          <form
            onSubmit={handlePublishBook}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 sm:p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
              <div>
                <h2 className="font-display text-base font-extrabold text-zinc-950 dark:text-white">
                  Publish to Shelf Sprout
                </h2>
                <p className="text-[11px] text-zinc-500">
                  Add a cover picture and up to 4 PDF preview pages.
                </p>
              </div>
              <button
                type="button"
                disabled={publishing}
                onClick={() => setShowUploadModal(false)}
                className="p-1.5 rounded-full text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 items-start">
              {/* Cover Picture Slot (2:3) */}
              <div className="col-span-1">
                <input
                  ref={coverInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleCoverUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => coverInputRef.current?.click()}
                  disabled={uploadingCover}
                  className="w-full aspect-[2/3] rounded-xl border-2 border-dashed border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 overflow-hidden flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer hover:border-[#00B53F] transition"
                >
                  {coverUrl ? (
                    <img src={coverUrl} alt="Book cover" className="w-full h-full object-cover" />
                  ) : uploadingCover ? (
                    <div className="w-full h-full ozara-shimmer flex items-center justify-center">
                      <span className="text-[10px] font-bold text-zinc-600 dark:text-zinc-300">Uploading...</span>
                    </div>
                  ) : (
                    <>
                      <ImageIcon className="w-5 h-5 text-[#00B53F]" />
                      <span className="text-[10px] font-bold text-zinc-700 dark:text-zinc-300 px-1">
                        Upload Cover
                      </span>
                    </>
                  )}
                </button>
              </div>

              <div className="col-span-2 space-y-2.5">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-500 mb-1">Title</label>
                  <input
                    type="text"
                    required
                    maxLength={140}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Shadows of Kampala"
                    className="w-full h-9 px-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-950 dark:text-white focus:outline-none focus:border-[#00B53F]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-zinc-500 mb-1">Author Name</label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={authorName}
                    onChange={(e) => setAuthorName(e.target.value)}
                    placeholder="Your writer name"
                    className="w-full h-9 px-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-950 dark:text-white focus:outline-none focus:border-[#00B53F]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-500 mb-1">Genre</label>
                    <select
                      value={genre}
                      onChange={(e) => setGenre(e.target.value as ShelfBookGenre)}
                      className="w-full h-9 px-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-950 dark:text-white focus:outline-none focus:border-[#00B53F]"
                    >
                      {GENRES.map((g) => (
                        <option key={g} value={g}>{g}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-500 mb-1">Price (UGX)</label>
                    <input
                      type="number"
                      min={0}
                      value={priceInput}
                      onChange={(e) => setPriceInput(e.target.value)}
                      placeholder="0 = Free"
                      className="w-full h-9 px-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs font-mono text-zinc-950 dark:text-white focus:outline-none focus:border-[#00B53F]"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                Short Story / Description
              </label>
              <textarea
                rows={2}
                maxLength={1000}
                value={synopsis}
                onChange={(e) => setSynopsis(e.target.value)}
                placeholder="Tell readers what your book is about..."
                className="w-full px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-950 dark:text-white focus:outline-none focus:border-[#00B53F]"
              />
            </div>

            {/* 4 PDF Pages Uploader */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold text-zinc-800 dark:text-zinc-200">
                  PDF Preview Pages ({pdfPages.length} / {MAX_PDF_PAGES})
                </label>
                <span className="text-[10px] text-zinc-500">Max 600 KB per page</span>
              </div>

              <input
                ref={pdfInputRef}
                type="file"
                accept="application/pdf,.pdf"
                multiple
                onChange={handlePdfUpload}
                className="hidden"
              />

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {Array.from({ length: MAX_PDF_PAGES }).map((_, idx) => {
                  const pg = pdfPages[idx];
                  return pg ? (
                    <div
                      key={idx}
                      className="relative p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/35 border border-[#00B53F]/40 flex flex-col items-center gap-1 text-center"
                    >
                      <button
                        type="button"
                        onClick={() => setPdfPages((prev) => prev.filter((__, i) => i !== idx))}
                        className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-red-600 text-white flex items-center justify-center cursor-pointer"
                        aria-label={`Remove page ${idx + 1}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                      <FileText className="w-4 h-4 text-[#00B53F]" />
                      <span className="text-[10px] font-bold text-zinc-900 dark:text-white">
                        Page {idx + 1}
                      </span>
                      <span className="text-[9px] text-zinc-500 truncate w-full">
                        {pg.sizeKb} KB
                      </span>
                    </div>
                  ) : (
                    <button
                      key={idx}
                      type="button"
                      disabled={uploadingPdf}
                      onClick={() => pdfInputRef.current?.click()}
                      className="p-2.5 rounded-xl border-2 border-dashed border-zinc-200 dark:border-zinc-700 hover:border-[#00B53F] bg-zinc-50 dark:bg-zinc-950 flex flex-col items-center justify-center gap-1 text-zinc-400 hover:text-[#00B53F] transition cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span className="text-[10px] font-semibold">Page {idx + 1}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                disabled={publishing}
                onClick={() => setShowUploadModal(false)}
                className="flex-1 h-10 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={publishing || uploadingCover || uploadingPdf}
                className="flex-1 h-10 rounded-xl bg-[#00B53F] hover:bg-[#009b35] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {publishing ? (
                  <span>Publishing...</span>
                ) : (
                  <span>Publish Book</span>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: BOOK READER / 4-PAGE PDF PREVIEW */}
      {activeBook && (
        <div
          className="fixed inset-0 z-[720] bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 animate-fade-in"
          onClick={() => setActiveBook(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-2xl p-4 sm:p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3 border-b border-zinc-100 dark:border-zinc-800 pb-3">
              <div className="flex items-start gap-3 min-w-0">
                <img
                  src={activeBook.coverUrl}
                  alt={activeBook.title}
                  className="w-14 h-20 rounded-lg object-cover shrink-0 shadow-xs"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="font-display text-base sm:text-lg font-extrabold text-zinc-950 dark:text-white leading-tight">
                      {activeBook.title}
                    </h2>
                    <span className="px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-[10px] font-bold text-zinc-700 dark:text-zinc-200">
                      {activeBook.genre}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    by <strong className="text-zinc-800 dark:text-zinc-200">{activeBook.authorName}</strong> · {activeBook.readsCount || 0} reads · {activeBook.salesCount || 0} orders
                  </p>
                  {activeBook.synopsis && (
                    <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-1.5 leading-relaxed">
                      {activeBook.synopsis}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveBook(null)}
                className="p-1.5 rounded-full text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* PDF Page Switcher */}
            {loadingPages ? (
              <div className="h-64 rounded-2xl ozara-shimmer" aria-busy="true" aria-label="Loading PDF preview" />
            ) : activePages.length === 0 ? (
              <p className="text-xs text-zinc-500 text-center py-10 border border-dashed border-zinc-200 dark:border-zinc-800 rounded-2xl">
                No preview pages available for this book yet.
              </p>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {activePages.map((pg, idx) => (
                      <button
                        key={pg.id}
                        type="button"
                        onClick={() => setCurrentPageIdx(idx)}
                        className={`h-8 px-3 rounded-lg text-xs font-bold transition cursor-pointer ${
                          idx === currentPageIdx
                            ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                            : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200'
                        }`}
                      >
                        Page {pg.pageNumber}
                      </button>
                    ))}
                  </div>

                  {currentPage && (
                    <a
                      href={currentPage.dataUrl}
                      download={currentPage.fileName || `page-${currentPage.pageNumber}.pdf`}
                      className="h-8 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-800 dark:text-zinc-100 inline-flex items-center gap-1.5 hover:bg-zinc-50 dark:hover:bg-zinc-800"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download Page {currentPage.pageNumber}</span>
                    </a>
                  )}
                </div>

                {currentPage && (
                  <div className="w-full h-[55vh] rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-950">
                    <iframe
                      title={`${activeBook.title} Page ${currentPage.pageNumber}`}
                      src={currentPage.dataUrl}
                      className="w-full h-full"
                    />
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
              <div className="font-mono text-base font-extrabold text-[#00B53F]">
                {activeBook.priceUgx === 0 ? 'FREE' : formatUGX(activeBook.priceUgx)}
              </div>

              <div className="flex items-center gap-2">
                {(isAdmin || (userUid && activeBook.authorId === userUid)) && (
                  <button
                    type="button"
                    onClick={() => setBookToDelete(activeBook)}
                    className="h-10 px-4 rounded-xl border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Delete</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    handleAddToCart(activeBook);
                    setActiveBook(null);
                    setTab('cart');
                  }}
                  className="h-10 px-5 rounded-xl bg-[#00B53F] hover:bg-[#009b35] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ShoppingCart className="w-4 h-4" />
                  <span>{isInCart(activeBook.id) ? 'Go to Cart' : 'Add to Cart'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(bookToDelete)}
        title="Delete this book?"
        description="The book cover and all uploaded PDF preview pages will be removed from Shelf Sprout."
        itemLabel={bookToDelete?.title}
        confirmText="Delete Book"
        cancelText="Keep Book"
        variant="danger"
        icon="trash"
        loading={deletingBook}
        onCancel={() => {
          if (!deletingBook) setBookToDelete(null);
        }}
        onConfirm={handleConfirmDeleteBook}
      />
    </div>
  );
};
