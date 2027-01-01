import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileText,
  Image as ImageIcon,
  Lock,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  ShoppingCart,
  Trash2,
  Unlock,
  Upload,
  X,
  XCircle,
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
} from '../firebase';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  ShelfBook,
  ShelfBookGenre,
  ShelfBookMeta,
  ShelfBookPage,
  ShelfCartItem,
  ShelfOrder,
} from '../types';
import { formatUGX } from '../utils/format';
import { formatFileSize, uploadImageToR2, uploadPdfToR2 } from '../utils/r2Upload';
import { ConfirmDialog } from './ConfirmDialog';
import { PopupTone } from './NotificationPopup';
import { OzaraSpinnerRing } from './OzaraLoader';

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

type ShelfTab = 'library' | 'approvals' | 'leaderboard' | 'my_books' | 'cart';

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
const MAX_PDF_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB via Cloudflare R2
const META_START = '<!--ozara_meta:';
const META_END = '-->';

function parseBookMeta(book: ShelfBook): {
  synopsis: string;
  meta: ShelfBookMeta;
} {
  const raw = book.synopsis || '';
  const startIdx = raw.indexOf(META_START);
  const endIdx = startIdx >= 0 ? raw.indexOf(META_END, startIdx + META_START.length) : -1;

  const fallbackAccess: 'free' | 'paid' = (book.priceUgx || 0) > 0 ? 'paid' : 'free';
  let meta: ShelfBookMeta = { accessMode: fallbackAccess };
  let cleanSynopsis = raw;

  if (startIdx >= 0 && endIdx > startIdx) {
    const jsonStr = raw.slice(startIdx + META_START.length, endIdx);
    cleanSynopsis = (raw.slice(0, startIdx) + raw.slice(endIdx + META_END.length)).trim();
    try {
      const parsed = JSON.parse(jsonStr) as Partial<ShelfBookMeta>;
      meta = {
        accessMode: parsed.accessMode === 'paid' || parsed.accessMode === 'free'
          ? parsed.accessMode
          : fallbackAccess,
        pdfUrl: typeof parsed.pdfUrl === 'string' ? parsed.pdfUrl : undefined,
        pdfName: typeof parsed.pdfName === 'string' ? parsed.pdfName : undefined,
        pdfSizeBytes: typeof parsed.pdfSizeBytes === 'number' ? parsed.pdfSizeBytes : undefined,
        paymentPhone: typeof parsed.paymentPhone === 'string' ? parsed.paymentPhone : undefined,
        paymentInstructions:
          typeof parsed.paymentInstructions === 'string' ? parsed.paymentInstructions : undefined,
      };
    } catch {
      // Ignore malformed metadata comment and fall back to price
    }
  }

  return { synopsis: cleanSynopsis, meta };
}

function encodeBookSynopsis(plainSynopsis: string, meta: ShelfBookMeta): string {
  const clean = plainSynopsis.trim().slice(0, 900);
  const compactMeta: Record<string, string | number> = {
    accessMode: meta.accessMode,
  };
  if (meta.pdfUrl) compactMeta.pdfUrl = meta.pdfUrl;
  if (meta.pdfName) compactMeta.pdfName = meta.pdfName.slice(0, 120);
  if (typeof meta.pdfSizeBytes === 'number' && meta.pdfSizeBytes > 0) {
    compactMeta.pdfSizeBytes = Math.round(meta.pdfSizeBytes);
  }
  if (meta.paymentPhone?.trim()) compactMeta.paymentPhone = meta.paymentPhone.trim().slice(0, 60);
  if (meta.paymentInstructions?.trim()) {
    compactMeta.paymentInstructions = meta.paymentInstructions.trim().slice(0, 220);
  }
  const tag = `${META_START}${JSON.stringify(compactMeta)}${META_END}`;
  return clean ? `${clean}\n\n${tag}` : tag;
}

function getOrderItemState(order: ShelfOrder, bookId: string): 'approved' | 'declined' | 'pending' {
  const matched = order.items?.find((i) => i.bookId === bookId);
  if (matched?.approvalStatus === 'declined') return 'declined';
  if (matched?.approvalStatus === 'approved' || order.status === 'confirmed' || order.status === 'delivered') {
    return 'approved';
  }
  return 'pending';
}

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
  const [allOrders, setAllOrders] = useState<ShelfOrder[]>([]);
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

  // Upload modal state
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [title, setTitle] = useState('');
  const [authorName, setAuthorName] = useState(userName || '');
  const [genre, setGenre] = useState<ShelfBookGenre>('Novel');
  const [accessMode, setAccessMode] = useState<'free' | 'paid'>('free');
  const [priceInput, setPriceInput] = useState('');
  const [paymentPhone, setPaymentPhone] = useState(userPhone || '');
  const [paymentInstructions, setPaymentInstructions] = useState('');
  const [synopsis, setSynopsis] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [coverPreviewUrl, setCoverPreviewUrl] = useState('');
  const [coverRemoteFailed, setCoverRemoteFailed] = useState(false);
  const [uploadedPdf, setUploadedPdf] = useState<{
    url: string;
    fileName: string;
    sizeBytes: number;
  } | null>(null);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);

  // Reader / Payment Gate modal state
  const [activeBook, setActiveBook] = useState<ShelfBook | null>(null);
  const [activePages, setActivePages] = useState<ShelfBookPage[]>([]);
  const [loadingPages, setLoadingPages] = useState(false);
  const [currentPageIdx, setCurrentPageIdx] = useState(0);

  // Single-book payment request form state
  const [payerName, setPayerName] = useState(userName || '');
  const [payerPhone, setPayerPhone] = useState(userPhone || '');
  const [paymentRef, setPaymentRef] = useState('');
  const [submittingPayment, setSubmittingPayment] = useState(false);

  // Cart checkout state
  const [buyerName, setBuyerName] = useState(userName || '');
  const [buyerPhone, setBuyerPhone] = useState(userPhone || '');
  const [cartPaymentRef, setCartPaymentRef] = useState('');
  const [orderNote, setOrderNote] = useState('');
  const [placingOrder, setPlacingOrder] = useState(false);

  // Approval action state
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  // Delete confirmation state
  const [bookToDelete, setBookToDelete] = useState<ShelfBook | null>(null);
  const [deletingBook, setDeletingBook] = useState(false);

  useEffect(() => {
    if (userName && !authorName) setAuthorName(userName);
    if (userName && !buyerName) setBuyerName(userName);
    if (userName && !payerName) setPayerName(userName);
    if (userPhone && !buyerPhone) setBuyerPhone(userPhone);
    if (userPhone && !payerPhone) setPayerPhone(userPhone);
    if (userPhone && !paymentPhone) setPaymentPhone(userPhone);
  }, [userName, userPhone]);

  // Live books stream
  useEffect(() => {
    const q = query(collection(db, 'shelf_books'), limit(80));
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

  // Live orders stream (used for both buyer unlock status & author approval requests)
  useEffect(() => {
    if (!userUid) {
      setAllOrders([]);
      return;
    }
    const q = query(collection(db, 'shelf_orders'), limit(120));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => {
            const raw = d.data() as Omit<ShelfOrder, 'id'>;
            return {
              id: d.id,
              ...raw,
              items: Array.isArray(raw.items) ? raw.items : [],
            };
          })
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setAllOrders(list);
      },
      () => {}
    );
    return () => unsub();
  }, [userUid]);

  const myOrders = useMemo(() => {
    if (!userUid) return [];
    return allOrders.filter((ord) => ord.buyerId === userUid);
  }, [allOrders, userUid]);

  // Orders containing at least one book uploaded by current user (or all for admin)
  const incomingApprovals = useMemo(() => {
    if (!userUid) return [];
    return allOrders.filter((ord) => {
      if (isAdmin) return ord.items.length > 0 && ord.totalUgx > 0;
      return ord.items.some((item) => item.authorId === userUid);
    });
  }, [allOrders, userUid, isAdmin]);

  const pendingApprovalsCount = useMemo(() => {
    if (!userUid) return 0;
    return incomingApprovals.filter((ord) => {
      const relevantItems = isAdmin
        ? ord.items
        : ord.items.filter((i) => i.authorId === userUid);
      return relevantItems.some((item) => getOrderItemState(ord, item.bookId) === 'pending');
    }).length;
  }, [incomingApprovals, userUid, isAdmin]);

  // Helper: check buyer's access status for a given book
  const getBookAccessState = (book: ShelfBook): 'free' | 'owner' | 'approved' | 'pending' | 'declined' | 'locked' => {
    const { meta } = parseBookMeta(book);
    if (meta.accessMode === 'free' || (book.priceUgx || 0) <= 0) return 'free';
    if (isAdmin || (userUid && book.authorId === userUid)) return 'owner';
    if (!userUid) return 'locked';

    let hasPending = false;
    let hasDeclined = false;
    for (const ord of myOrders) {
      if (!ord.items.some((i) => i.bookId === book.id)) continue;
      const st = getOrderItemState(ord, book.id);
      if (st === 'approved') return 'approved';
      if (st === 'pending') hasPending = true;
      if (st === 'declined') hasDeclined = true;
    }
    if (hasPending) return 'pending';
    if (hasDeclined) return 'declined';
    return 'locked';
  };

  const getLatestOrderForBook = (bookId: string): ShelfOrder | null => {
    for (const ord of myOrders) {
      if (ord.items.some((i) => i.bookId === bookId)) return ord;
    }
    return null;
  };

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

  // Real Best Writers Leaderboard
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

  const cartHasPaidBook = useMemo(() => cart.some((item) => (item.priceUgx || 0) > 0), [cart]);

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
    setPaymentRef('');

    updateDoc(doc(db, 'shelf_books', book.id), {
      readsCount: increment(1),
    }).catch(() => {});

    const access = getBookAccessState(book);
    const canViewContent = access === 'free' || access === 'owner' || access === 'approved';
    const { meta } = parseBookMeta(book);

    if (!canViewContent) {
      setLoadingPages(false);
      return;
    }

    if (meta.pdfUrl) {
      setActivePages([
        {
          id: 'pdf_main',
          authorId: book.authorId,
          pageNumber: 1,
          fileName: meta.pdfName || `${book.title}.pdf`,
          mimeType: 'application/pdf',
          dataUrl: meta.pdfUrl,
          createdAt: book.createdAt,
        },
      ]);
      setLoadingPages(false);
      return;
    }

    setLoadingPages(true);
    try {
      const snap = await getDocs(collection(db, 'shelf_books', book.id, 'pages'));
      const loaded = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<ShelfBookPage, 'id'>) }))
        .sort((a, b) => a.pageNumber - b.pageNumber);
      setActivePages(loaded);
    } catch {
      onShowToast('Could not load this PDF right now.', { title: 'Notice', tone: 'error' });
    } finally {
      setLoadingPages(false);
    }
  };

  // Keep open modal PDF synced when author approves while buyer has modal open
  useEffect(() => {
    if (!activeBook) return;
    const access = getBookAccessState(activeBook);
    const canView = access === 'free' || access === 'owner' || access === 'approved';
    if (!canView || activePages.length > 0 || loadingPages) return;

    const { meta } = parseBookMeta(activeBook);
    if (meta.pdfUrl) {
      setActivePages([
        {
          id: 'pdf_main',
          authorId: activeBook.authorId,
          pageNumber: 1,
          fileName: meta.pdfName || `${activeBook.title}.pdf`,
          mimeType: 'application/pdf',
          dataUrl: meta.pdfUrl,
          createdAt: activeBook.createdAt,
        },
      ]);
      return;
    }

    setLoadingPages(true);
    getDocs(collection(db, 'shelf_books', activeBook.id, 'pages'))
      .then((snap) => {
        const loaded = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ShelfBookPage, 'id'>) }))
          .sort((a, b) => a.pageNumber - b.pageNumber);
        setActivePages(loaded);
      })
      .catch(() => {})
      .finally(() => setLoadingPages(false));
  }, [allOrders, activeBook]);

  // Lock page scroll and allow Escape to close active modals
  useEffect(() => {
    if (!showUploadModal && !activeBook) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activeBook) setActiveBook(null);
        else if (showUploadModal && !publishing) setShowUploadModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [showUploadModal, activeBook, publishing]);

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isImage =
      file.type.startsWith('image/') ||
      /\.(jpe?g|png|webp|gif|heic|heif|avif)$/i.test(file.name);
    if (!isImage) {
      onShowToast('Please choose a valid image for the book cover.', {
        title: 'Invalid File',
        tone: 'error',
      });
      if (coverInputRef.current) coverInputRef.current.value = '';
      return;
    }
    try {
      setUploadingCover(true);
      setCoverRemoteFailed(false);
      const dataUrl = await compressCoverTo2x3(file);
      // Show instant local JPEG preview so mobile browsers never flash a broken icon
      setCoverPreviewUrl(dataUrl);
      const r2CoverUrl = await uploadImageToR2(dataUrl, file.name);
      setCoverUrl(r2CoverUrl);
      onShowToast('Cover image uploaded!', { title: 'Cover Ready', tone: 'success' });
    } catch (err: any) {
      setCoverPreviewUrl('');
      setCoverUrl('');
      onShowToast(err?.message || 'Could not upload cover image.', { title: 'Error', tone: 'error' });
    } finally {
      setUploadingCover(false);
      if (coverInputRef.current) coverInputRef.current.value = '';
    }
  };

  const handleSinglePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      onShowToast('Please select a PDF (.pdf) file.', { title: 'Invalid File', tone: 'error' });
      if (pdfInputRef.current) pdfInputRef.current.value = '';
      return;
    }
    if (file.size > MAX_PDF_SIZE_BYTES) {
      onShowToast(`PDF must be ${formatFileSize(MAX_PDF_SIZE_BYTES)} or smaller.`, {
        title: 'File Too Large',
        tone: 'error',
      });
      if (pdfInputRef.current) pdfInputRef.current.value = '';
      return;
    }

    setUploadingPdf(true);
    try {
      const publicPdfUrl = await uploadPdfToR2(file, MAX_PDF_SIZE_BYTES);
      setUploadedPdf({
        url: publicPdfUrl,
        fileName: file.name.slice(0, 140),
        sizeBytes: file.size,
      });
      onShowToast(`PDF ready (${formatFileSize(file.size)}).`, {
        title: 'PDF Uploaded',
        tone: 'success',
      });
    } catch (err: any) {
      onShowToast(err?.message || 'Could not upload PDF file.', {
        title: 'Upload Failed',
        tone: 'error',
      });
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
      onShowToast('Please enter your book title.', { title: 'Missing Title', tone: 'error' });
      return;
    }
    if (!coverUrl) {
      onShowToast('Please upload a cover picture first.', { title: 'Cover Required', tone: 'error' });
      return;
    }
    if (!uploadedPdf) {
      onShowToast('Please upload your PDF book file first.', { title: 'PDF Required', tone: 'error' });
      return;
    }

    const parsedPrice =
      accessMode === 'free'
        ? 0
        : Math.max(0, Math.round(parseFloat(priceInput.replace(/[^0-9.]/g, '')) || 0));

    if (accessMode === 'paid' && parsedPrice <= 0) {
      onShowToast('Please set a price greater than 0 UGX for paid books.', {
        title: 'Price Required',
        tone: 'error',
      });
      return;
    }
    if (accessMode === 'paid' && paymentPhone.trim().length < 6) {
      onShowToast('Please enter your Mobile Money or payment contact number.', {
        title: 'Payment Number Required',
        tone: 'error',
      });
      return;
    }

    const bookId = `book_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const now = Date.now();
    const packedSynopsis = encodeBookSynopsis(synopsis, {
      accessMode,
      pdfUrl: uploadedPdf.url,
      pdfName: uploadedPdf.fileName,
      pdfSizeBytes: uploadedPdf.sizeBytes,
      paymentPhone: accessMode === 'paid' ? paymentPhone.trim() : undefined,
      paymentInstructions: accessMode === 'paid' ? paymentInstructions.trim() : undefined,
    });

    setPublishing(true);
    try {
      await setDoc(doc(db, 'shelf_books', bookId), {
        authorId: userUid,
        authorName: (authorName.trim() || userName || userEmail?.split('@')[0] || 'Writer').slice(0, 100),
        title: title.trim().slice(0, 140),
        synopsis: packedSynopsis,
        genre,
        priceUgx: parsedPrice,
        coverUrl,
        pageCount: 1,
        readsCount: 0,
        salesCount: 0,
        createdAt: now,
        updatedAt: now,
      });

      // Mirror PDF URL into shelf_book_pages for compatibility with legacy readers
      await setDoc(doc(db, 'shelf_books', bookId, 'pages', 'page_1'), {
        authorId: userUid,
        pageNumber: 1,
        fileName: uploadedPdf.fileName,
        mimeType: 'application/pdf',
        dataUrl: uploadedPdf.url,
        createdAt: now,
      }).catch(() => {});

      setTitle('');
      setAccessMode('free');
      setPriceInput('');
      setPaymentInstructions('');
      setSynopsis('');
      setCoverUrl('');
      setCoverPreviewUrl('');
      setCoverRemoteFailed(false);
      setUploadedPdf(null);
      setShowUploadModal(false);
      setTab('my_books');
      onShowToast('Your PDF book is now live on Shelf Sprout!', {
        title: 'Published',
        tone: 'success',
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `shelf_books/${bookId}`);
      onShowToast('Could not publish your book. Please try again.', { title: 'Error', tone: 'error' });
    } finally {
      setPublishing(false);
    }
  };

  const handleSubmitPaymentProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBook) return;
    if (!userUid) {
      onOpenAuth();
      return;
    }
    if (!payerName.trim() || payerPhone.trim().length < 6) {
      onShowToast('Please enter your name and phone number.', {
        title: 'Details Required',
        tone: 'error',
      });
      return;
    }
    if (!paymentRef.trim()) {
      onShowToast('Please enter your payment reference or transaction ID.', {
        title: 'Reference Required',
        tone: 'error',
      });
      return;
    }

    const orderId = `sord_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const cleanRef = paymentRef.trim().slice(0, 180);
    setSubmittingPayment(true);
    try {
      await setDoc(doc(db, 'shelf_orders', orderId), {
        buyerId: userUid,
        buyerName: payerName.trim().slice(0, 100),
        buyerPhone: payerPhone.trim().slice(0, 40),
        note: `Payment Ref: ${cleanRef}`,
        items: [
          {
            bookId: activeBook.id,
            title: activeBook.title,
            authorId: activeBook.authorId,
            authorName: activeBook.authorName,
            coverUrl: activeBook.coverUrl,
            priceUgx: activeBook.priceUgx,
            approvalStatus: 'pending',
            paymentRef: cleanRef,
          },
        ],
        totalUgx: activeBook.priceUgx,
        status: 'pending',
        createdAt: Date.now(),
      });
      setPaymentRef('');
      onShowToast('Payment submitted! Download unlocks once the author approves.', {
        title: 'Waiting for Approval',
        tone: 'success',
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `shelf_orders/${orderId}`);
      onShowToast('Could not submit payment proof. Please try again.', {
        title: 'Error',
        tone: 'error',
      });
    } finally {
      setSubmittingPayment(false);
    }
  };

  const handleDecisionOnOrder = async (
    order: ShelfOrder,
    decision: 'approved' | 'declined'
  ) => {
    setUpdatingOrderId(order.id);
    try {
      const updatedItems: ShelfCartItem[] = order.items.map((item) => {
        const isMine = isAdmin || item.authorId === userUid;
        if (!isMine) return item;
        return { ...item, approvalStatus: decision };
      });

      const allApproved = updatedItems.every((i) => i.approvalStatus === 'approved');
      await updateDoc(doc(db, 'shelf_orders', order.id), {
        items: updatedItems,
        status: decision === 'approved' && allApproved ? 'confirmed' : 'pending',
      });

      if (decision === 'approved') {
        await Promise.all(
          updatedItems
            .filter((i) => (isAdmin || i.authorId === userUid) && i.approvalStatus === 'approved')
            .map((item) =>
              updateDoc(doc(db, 'shelf_books', item.bookId), {
                salesCount: increment(1),
              }).catch(() => {})
            )
        );
        onShowToast(`Approved! ${order.buyerName} can now download the PDF.`, {
          title: 'Payment Approved',
          tone: 'success',
        });
      } else {
        onShowToast(`Declined payment request from ${order.buyerName}.`, {
          title: 'Request Declined',
          tone: 'info',
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `shelf_orders/${order.id}`);
      onShowToast('Could not update payment status right now.', {
        title: 'Error',
        tone: 'error',
      });
    } finally {
      setUpdatingOrderId(null);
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
      onShowToast('Please enter your name and valid phone number.', {
        title: 'Details Required',
        tone: 'error',
      });
      return;
    }
    if (cartHasPaidBook && !cartPaymentRef.trim()) {
      onShowToast('Please enter your payment reference for paid books.', {
        title: 'Payment Ref Required',
        tone: 'error',
      });
      return;
    }

    setPlacingOrder(true);
    const orderId = `sord_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const allFree = !cartHasPaidBook;
    const preparedItems: ShelfCartItem[] = cart.map((item) => ({
      ...item,
      approvalStatus: item.priceUgx <= 0 ? 'approved' : 'pending',
      paymentRef: cartPaymentRef.trim() || undefined,
    }));

    try {
      await setDoc(doc(db, 'shelf_orders', orderId), {
        buyerId: userUid,
        buyerName: buyerName.trim().slice(0, 100),
        buyerPhone: buyerPhone.trim().slice(0, 40),
        note: [
          cartPaymentRef.trim() ? `Payment Ref: ${cartPaymentRef.trim()}` : '',
          orderNote.trim(),
        ]
          .filter(Boolean)
          .join(' · ')
          .slice(0, 300),
        items: preparedItems,
        totalUgx: cartTotal,
        status: allFree ? 'confirmed' : 'pending',
        createdAt: Date.now(),
      });

      if (allFree) {
        await Promise.all(
          cart.map((item) =>
            updateDoc(doc(db, 'shelf_books', item.bookId), {
              salesCount: increment(1),
            }).catch(() => {})
          )
        );
      }

      setCart([]);
      setCartPaymentRef('');
      setOrderNote('');
      onShowToast(
        allFree
          ? 'Free books unlocked! Open any book to download the PDF.'
          : 'Order sent! Authors will approve your payment to unlock PDF downloads.',
        {
          title: allFree ? 'Ready to Download' : 'Waiting for Approval',
          tone: 'success',
        }
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `shelf_orders/${orderId}`);
      onShowToast('Could not place your order. Please try again.', {
        title: 'Error',
        tone: 'error',
      });
    } finally {
      setPlacingOrder(false);
    }
  };

  const currentPage = activePages[currentPageIdx] || null;
  const activeBookParsed = activeBook ? parseBookMeta(activeBook) : null;
  const activeAccessState = activeBook ? getBookAccessState(activeBook) : 'locked';
  const canActiveDownload =
    activeAccessState === 'free' ||
    activeAccessState === 'owner' ||
    activeAccessState === 'approved';
  const activeLatestOrder = activeBook ? getLatestOrderForBook(activeBook.id) : null;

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
                PDF Store
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              Free &amp; Paid PDF eBooks · Instant download or author-approved payment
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
            <span>Upload PDF</span>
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
          {
            id: 'library' as ShelfTab,
            label: 'Library',
            icon: <BookOpen className="w-3.5 h-3.5" />,
            count: books.length,
          },
          {
            id: 'approvals' as ShelfTab,
            label: 'Approvals',
            icon: <ShieldCheck className="w-3.5 h-3.5" />,
            count: pendingApprovalsCount,
            urgent: pendingApprovalsCount > 0,
          },
          {
            id: 'leaderboard' as ShelfTab,
            label: 'Top Writers',
            icon: <Award className="w-3.5 h-3.5" />,
            count: writersLeaderboard.length,
          },
          {
            id: 'my_books' as ShelfTab,
            label: 'My Uploads',
            icon: <Upload className="w-3.5 h-3.5" />,
            count: myBooks.length,
          },
          {
            id: 'cart' as ShelfTab,
            label: 'Cart',
            icon: <ShoppingCart className="w-3.5 h-3.5" />,
            count: cart.length,
            urgent: cart.length > 0,
          },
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
                  item.urgent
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
            <div className="flex flex-col items-center justify-center py-14 gap-3" aria-busy="true">
              <OzaraSpinnerRing size="lg" />
              <span className="text-xs text-zinc-500">Loading books...</span>
            </div>
          ) : filteredBooks.length === 0 ? (
            <div className="py-8 px-4 text-center rounded-2xl bg-white dark:bg-zinc-900 border border-dashed border-zinc-300 dark:border-zinc-700 space-y-2.5 max-w-md mx-auto">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-[#00B53F] mx-auto flex items-center justify-center">
                <BookOpen className="w-5 h-5" />
              </div>
              <h2 className="font-display text-base font-bold text-zinc-950 dark:text-white">
                {books.length === 0 ? 'Be the first writer on Shelf Sprout' : 'No matching books found'}
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-sm mx-auto">
                Upload a cover picture and a full PDF file (up to 25 MB). Offer it free or require payment approval before download.
              </p>
              <button
                type="button"
                onClick={() => (userUid ? setShowUploadModal(true) : onOpenAuth())}
                className="h-10 px-5 rounded-xl bg-[#00B53F] hover:bg-[#009b35] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                <span>Upload Your First PDF</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
              {filteredBooks.map((book) => {
                const { meta } = parseBookMeta(book);
                const access = getBookAccessState(book);
                const isFree = access === 'free';
                const canDownload = isFree || access === 'owner' || access === 'approved';
                const sizeLabel = meta.pdfSizeBytes
                  ? formatFileSize(meta.pdfSizeBytes)
                  : `${book.pageCount}p PDF`;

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
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-zinc-950/75 text-white text-[10px] font-bold backdrop-blur-xs">
                        {book.genre}
                      </span>
                      <span className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-white/95 text-zinc-950 text-[10px] font-bold font-mono shadow-xs">
                        {sizeLabel}
                      </span>
                      {access === 'pending' && (
                        <span className="absolute bottom-2 left-2 right-2 px-2 py-1 rounded-lg bg-amber-500/95 text-zinc-950 text-[10px] font-bold flex items-center justify-center gap-1">
                          <Clock className="w-3 h-3" />
                          <span>Pending approval</span>
                        </span>
                      )}
                      {access === 'approved' && (
                        <span className="absolute bottom-2 left-2 right-2 px-2 py-1 rounded-lg bg-[#00B53F]/95 text-white text-[10px] font-bold flex items-center justify-center gap-1">
                          <Unlock className="w-3 h-3" />
                          <span>Approved · Ready</span>
                        </span>
                      )}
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
                          {isFree ? 'FREE' : formatUGX(book.priceUgx)}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono">
                          <Eye className="w-3 h-3" />
                          {book.readsCount || 0}
                        </span>
                      </div>

                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => handleOpenBook(book)}
                          className={`w-full h-9 rounded-lg text-[11px] font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                            canDownload
                              ? 'bg-[#00B53F] hover:bg-[#009b35] text-white'
                              : access === 'pending'
                              ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-300/70 dark:border-amber-800'
                              : 'bg-zinc-950 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-zinc-950'
                          }`}
                        >
                          {canDownload ? (
                            <>
                              <Download className="w-3.5 h-3.5" />
                              <span>Read &amp; Download</span>
                            </>
                          ) : access === 'pending' ? (
                            <>
                              <Clock className="w-3.5 h-3.5" />
                              <span>Awaiting Approval</span>
                            </>
                          ) : (
                            <>
                              <Lock className="w-3.5 h-3.5" />
                              <span>Buy PDF</span>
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

      {/* TAB 2: AUTHOR PAYMENT APPROVALS */}
      {tab === 'approvals' && (
        <section className="space-y-4">
          {!userUid ? (
            <div className="p-8 text-center rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-3">
              <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-200">
                Sign in to review and approve buyer payments for your PDF books.
              </p>
              <button
                type="button"
                onClick={onOpenAuth}
                className="h-10 px-5 rounded-xl bg-[#00B53F] text-white text-xs font-bold cursor-pointer"
              >
                Sign In
              </button>
            </div>
          ) : incomingApprovals.length === 0 ? (
            <div className="p-10 text-center rounded-2xl bg-white dark:bg-zinc-900 border border-dashed border-zinc-300 dark:border-zinc-700 space-y-2">
              <ShieldCheck className="w-7 h-7 text-[#00B53F] mx-auto" />
              <p className="text-sm font-bold text-zinc-900 dark:text-white">
                No payment requests yet
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-sm mx-auto">
                When a buyer pays for one of your paid PDF books and enters their payment reference, it will appear here for you to approve or decline.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {incomingApprovals.map((ord) => {
                const relevantItems = isAdmin
                  ? ord.items
                  : ord.items.filter((i) => i.authorId === userUid);
                const firstItem = relevantItems[0];
                if (!firstItem) return null;
                const state = getOrderItemState(ord, firstItem.bookId);
                const isBusy = updatingOrderId === ord.id;
                const refText =
                  firstItem.paymentRef ||
                  ord.note ||
                  'No payment reference provided';

                return (
                  <div
                    key={ord.id}
                    className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <img
                        src={firstItem.coverUrl}
                        alt={firstItem.title}
                        referrerPolicy="no-referrer"
                        className="w-14 h-20 rounded-lg object-cover shrink-0 bg-zinc-100"
                      />
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-display text-sm font-bold text-zinc-950 dark:text-white truncate">
                            {relevantItems.map((i) => i.title).join(', ')}
                          </h3>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                              state === 'approved'
                                ? 'bg-emerald-50 text-[#00B53F] dark:bg-emerald-950/50'
                                : state === 'declined'
                                ? 'bg-red-50 text-red-600 dark:bg-red-950/40'
                                : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                            }`}
                          >
                            {state === 'approved'
                              ? 'Approved'
                              : state === 'declined'
                              ? 'Declined'
                              : 'Needs Approval'}
                          </span>
                        </div>
                        <p className="text-xs text-zinc-700 dark:text-zinc-300">
                          Buyer: <strong>{ord.buyerName}</strong> ·{' '}
                          <a
                            href={`tel:${ord.buyerPhone}`}
                            className="font-mono text-[#0F6FFF] hover:underline inline-flex items-center gap-1"
                          >
                            <Phone className="w-3 h-3" />
                            {ord.buyerPhone}
                          </a>
                        </p>
                        <p className="text-[11px] font-mono bg-zinc-50 dark:bg-zinc-950 border border-zinc-200/80 dark:border-zinc-800 rounded-lg px-2.5 py-1 inline-block text-zinc-700 dark:text-zinc-300">
                          {refText}
                        </p>
                        <div className="text-[11px] text-zinc-500 flex items-center gap-2">
                          <span className="font-mono font-bold text-[#00B53F]">
                            {ord.totalUgx === 0 ? 'FREE' : formatUGX(ord.totalUgx)}
                          </span>
                          <span>·</span>
                          <span>{new Date(ord.createdAt).toLocaleString()}</span>
                        </div>
                      </div>
                    </div>

                    {state === 'pending' && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDecisionOnOrder(ord, 'declined')}
                          className="h-9 px-3 rounded-xl border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Decline</span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDecisionOnOrder(ord, 'approved')}
                          className="h-9 px-4 rounded-xl bg-[#00B53F] hover:bg-[#009b35] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          {isBusy ? (
                            <OzaraSpinnerRing size="xs" color="#FFFFFF" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          )}
                          <span>Approve &amp; Unlock</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: BEST WRITERS LEADERBOARD */}
      {tab === 'leaderboard' && (
        <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 dark:border-zinc-800 pb-3">
            <div>
              <h2 className="font-display text-base sm:text-lg font-extrabold text-zinc-950 dark:text-white flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-500" />
                <span>Best Writers Leaderboard</span>
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Ranked live by approved book sales, reader views, and published PDFs.
              </p>
            </div>
            <span className="text-[11px] font-semibold text-[#00B53F]">Live Rankings</span>
          </div>

          {writersLeaderboard.length === 0 ? (
            <p className="text-xs text-zinc-500 text-center py-10">
              No writers ranked yet. Upload a PDF book to take the #1 spot!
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
                          <span>{w.totalSales} sales</span>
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

      {/* TAB 4: MY UPLOADS */}
      {tab === 'my_books' && (
        <section className="space-y-4">
          {!userUid ? (
            <div className="p-8 text-center rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-3">
              <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-200">
                Sign in to upload your PDF eBooks &amp; novels.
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
                You haven&apos;t uploaded any PDF books yet.
              </p>
              <button
                type="button"
                onClick={() => setShowUploadModal(true)}
                className="h-10 px-5 rounded-xl bg-[#00B53F] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Upload PDF Book</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {myBooks.map((book) => {
                const { meta } = parseBookMeta(book);
                const pendingCount = incomingApprovals.filter(
                  (ord) =>
                    ord.items.some((i) => i.bookId === book.id) &&
                    getOrderItemState(ord, book.id) === 'pending'
                ).length;

                return (
                  <div
                    key={book.id}
                    className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-3 flex items-center gap-3"
                  >
                    <img
                      src={book.coverUrl}
                      alt={book.title}
                      referrerPolicy="no-referrer"
                      className="w-16 h-24 rounded-lg object-cover shrink-0 bg-zinc-100"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <h3 className="font-display text-sm font-bold text-zinc-950 dark:text-white truncate">
                        {book.title}
                      </h3>
                      <p className="text-[11px] text-zinc-500">
                        {book.genre} ·{' '}
                        {meta.pdfSizeBytes ? `${formatFileSize(meta.pdfSizeBytes)} PDF` : `${book.pageCount} PDF pages`}
                      </p>
                      <p className="font-mono text-xs font-bold text-[#00B53F]">
                        {meta.accessMode === 'free' || book.priceUgx === 0
                          ? 'FREE · Instant Download'
                          : `${formatUGX(book.priceUgx)} · Approval Required`}
                      </p>
                      <p className="text-[11px] text-zinc-500">
                        {book.readsCount || 0} reads · {book.salesCount || 0} approved sales
                      </p>
                      {pendingCount > 0 && (
                        <button
                          type="button"
                          onClick={() => setTab('approvals')}
                          className="text-[11px] font-bold text-amber-700 dark:text-amber-300 hover:underline cursor-pointer"
                        >
                          {pendingCount} payment{pendingCount === 1 ? '' : 's'} waiting for approval →
                        </button>
                      )}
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
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 5: SHOPPING CART & ORDERS */}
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
                    Your Shelf Sprout cart is empty. Pick a book from the library!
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
                        referrerPolicy="no-referrer"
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
                  My Purchases &amp; Downloads ({myOrders.length})
                </h3>
                <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {myOrders.map((ord) => {
                    const first = ord.items[0];
                    const status = first ? getOrderItemState(ord, first.bookId) : 'pending';
                    const matchedBook = first ? books.find((b) => b.id === first.bookId) : null;

                    return (
                      <div key={ord.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <div className="font-semibold text-zinc-950 dark:text-white truncate">
                            {ord.items.map((i) => i.title).join(', ')}
                          </div>
                          <div className="text-[11px] text-zinc-500">
                            {new Date(ord.createdAt).toLocaleDateString()} ·{' '}
                            <span
                              className={
                                status === 'approved'
                                  ? 'text-[#00B53F] font-semibold'
                                  : status === 'declined'
                                  ? 'text-red-600 font-semibold'
                                  : 'text-amber-600 font-semibold'
                              }
                            >
                              {status === 'approved'
                                ? 'Approved — Ready to download'
                                : status === 'declined'
                                ? 'Declined'
                                : 'Waiting for author approval'}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono font-bold text-[#00B53F]">
                            {ord.totalUgx === 0 ? 'FREE' : formatUGX(ord.totalUgx)}
                          </span>
                          {status === 'approved' && matchedBook && (
                            <button
                              type="button"
                              onClick={() => handleOpenBook(matchedBook)}
                              className="h-7 px-2.5 rounded-lg bg-[#00B53F] text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Download className="w-3 h-3" />
                              <span>PDF</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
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

            {cartHasPaidBook && (
              <div>
                <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                  Payment Reference / MoMo ID *
                </label>
                <input
                  type="text"
                  required
                  value={cartPaymentRef}
                  onChange={(e) => setCartPaymentRef(e.target.value)}
                  placeholder="Transaction ID or payer name"
                  className="w-full h-9 px-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs font-mono text-zinc-950 dark:text-white focus:outline-none focus:border-[#00B53F]"
                />
              </div>
            )}

            <div>
              <label className="block text-[11px] font-medium text-zinc-500 mb-1">Note (optional)</label>
              <input
                type="text"
                maxLength={300}
                value={orderNote}
                onChange={(e) => setOrderNote(e.target.value)}
                placeholder="Message to the author"
                className="w-full h-9 px-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-950 dark:text-white focus:outline-none focus:border-[#00B53F]"
              />
            </div>

            <button
              type="submit"
              disabled={cart.length === 0 || placingOrder}
              className="w-full h-10 rounded-xl bg-[#00B53F] hover:bg-[#009b35] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-50"
            >
              {placingOrder ? (
                <>
                  <OzaraSpinnerRing size="xs" color="#FFFFFF" />
                  <span>Submitting...</span>
                </>
              ) : (
                <span>
                  {!userUid
                    ? 'Sign In to Checkout'
                    : cartHasPaidBook
                    ? 'Submit Payment for Approval'
                    : 'Get Free Books'}
                </span>
              )}
            </button>
          </form>
        </div>
      )}

      {/* MODAL: UPLOAD PDF BOOK (Portaled above Header & BottomNav) */}
      {showUploadModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[750] bg-black/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 animate-modal-fade"
            onClick={() => !publishing && setShowUploadModal(false)}
          >
            <form
              onSubmit={handlePublishBook}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-2xl max-h-[88dvh] flex flex-col overflow-hidden"
            >
              {/* Pinned Header */}
              <div className="shrink-0 flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 px-5 py-4 bg-white dark:bg-zinc-900">
                <div>
                  <h2 className="font-display text-base font-extrabold text-zinc-950 dark:text-white leading-tight">
                    Upload PDF Book
                  </h2>
                  <p className="text-[11px] text-zinc-500 mt-0.5">
                    Add a cover and your full PDF (up to 25 MB). Choose Free or Paid.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={publishing}
                  onClick={() => setShowUploadModal(false)}
                  aria-label="Close upload modal"
                  className="p-2 rounded-full text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Scrollable Body */}
              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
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
                      className="relative w-full aspect-[2/3] rounded-xl border-2 border-dashed border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 overflow-hidden flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer hover:border-[#00B53F] transition"
                    >
                      {coverPreviewUrl || coverUrl ? (
                        <>
                          <img
                            src={
                              coverPreviewUrl ||
                              (coverRemoteFailed ? '' : coverUrl)
                            }
                            alt="Book cover"
                            referrerPolicy="no-referrer"
                            onError={() => {
                              if (!coverRemoteFailed) setCoverRemoteFailed(true);
                            }}
                            className="w-full h-full object-cover"
                          />
                          {uploadingCover ? (
                            <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center gap-1">
                              <OzaraSpinnerRing size="sm" color="#FFFFFF" />
                              <span className="text-[10px] font-bold text-white">Saving...</span>
                            </div>
                          ) : (
                            <span className="absolute inset-x-1 bottom-1 py-0.5 rounded-md bg-black/65 text-white text-[10px] font-semibold">
                              Change
                            </span>
                          )}
                        </>
                      ) : uploadingCover ? (
                        <div className="flex flex-col items-center gap-1.5">
                          <OzaraSpinnerRing size="sm" />
                          <span className="text-[10px] font-bold text-zinc-500">Uploading...</span>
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
                  <label className="block text-[11px] font-medium text-zinc-500 mb-1">Title *</label>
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
                  <label className="block text-[11px] font-medium text-zinc-500 mb-1">Author Name *</label>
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
              </div>
            </div>

            {/* Pricing / Access Preference Selector */}
            <div className="space-y-2">
              <label className="block text-[11px] font-bold text-zinc-800 dark:text-zinc-200">
                Download Preference
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setAccessMode('free')}
                  className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                    accessMode === 'free'
                      ? 'border-[#00B53F] bg-emerald-50/70 dark:bg-emerald-950/30'
                      : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-950 dark:text-white">
                    <Unlock className="w-3.5 h-3.5 text-[#00B53F]" />
                    <span>Free</span>
                  </div>
                  <p className="text-[10px] text-zinc-500 mt-0.5">
                    Anyone downloads right away
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setAccessMode('paid')}
                  className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                    accessMode === 'paid'
                      ? 'border-[#0F6FFF] bg-blue-50/70 dark:bg-blue-950/30'
                      : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-950 dark:text-white">
                    <Lock className="w-3.5 h-3.5 text-[#0F6FFF]" />
                    <span>Paid (Approve first)</span>
                  </div>
                  <p className="text-[10px] text-zinc-500 mt-0.5">
                    Buyers download after you approve
                  </p>
                </button>
              </div>
            </div>

            {accessMode === 'paid' && (
              <div className="p-3 rounded-2xl bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200/70 dark:border-blue-900/50 space-y-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-300 mb-1">
                      Price (UGX) *
                    </label>
                    <input
                      type="number"
                      min={500}
                      required
                      value={priceInput}
                      onChange={(e) => setPriceInput(e.target.value)}
                      placeholder="e.g. 15000"
                      className="w-full h-9 px-2.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-xs font-mono text-zinc-950 dark:text-white focus:outline-none focus:border-[#0F6FFF]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-300 mb-1">
                      Payment Number *
                    </label>
                    <input
                      type="tel"
                      required
                      value={paymentPhone}
                      onChange={(e) => setPaymentPhone(e.target.value)}
                      placeholder="+256 7XX XXXXXX"
                      className="w-full h-9 px-2.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-xs font-mono text-zinc-950 dark:text-white focus:outline-none focus:border-[#0F6FFF]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-300 mb-1">
                    Payment Instructions (optional)
                  </label>
                  <input
                    type="text"
                    maxLength={200}
                    value={paymentInstructions}
                    onChange={(e) => setPaymentInstructions(e.target.value)}
                    placeholder="e.g. MTN / Airtel MoMo name: Jane Doe"
                    className="w-full h-9 px-3 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-950 dark:text-white focus:outline-none focus:border-[#0F6FFF]"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                Short Story / Description
              </label>
              <textarea
                rows={2}
                maxLength={900}
                value={synopsis}
                onChange={(e) => setSynopsis(e.target.value)}
                placeholder="Tell readers what your book is about..."
                className="w-full px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-950 dark:text-white focus:outline-none focus:border-[#00B53F]"
              />
            </div>

            {/* Single Full PDF File Uploader (up to 25 MB) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold text-zinc-800 dark:text-zinc-200">
                  Book PDF File *
                </label>
                <span className="text-[10px] text-zinc-500">Max 25 MB</span>
              </div>

              <input
                ref={pdfInputRef}
                type="file"
                accept="application/pdf,.pdf"
                onChange={handleSinglePdfUpload}
                className="hidden"
              />

              {uploadedPdf ? (
                <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/35 border border-[#00B53F]/40 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-[#00B53F]/15 text-[#00B53F] flex items-center justify-center shrink-0">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-zinc-950 dark:text-white truncate">
                        {uploadedPdf.fileName}
                      </p>
                      <p className="text-[11px] font-mono text-[#00B53F]">
                        {formatFileSize(uploadedPdf.sizeBytes)} · Uploaded
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => pdfInputRef.current?.click()}
                      className="h-8 px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 cursor-pointer"
                    >
                      Replace
                    </button>
                    <button
                      type="button"
                      onClick={() => setUploadedPdf(null)}
                      aria-label="Remove PDF"
                      className="w-8 h-8 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={uploadingPdf}
                  onClick={() => pdfInputRef.current?.click()}
                  className="w-full py-5 px-4 rounded-xl border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-[#00B53F] bg-zinc-50 dark:bg-zinc-950 flex flex-col items-center justify-center gap-1.5 text-center transition cursor-pointer disabled:opacity-70"
                >
                  {uploadingPdf ? (
                    <>
                      <OzaraSpinnerRing size="md" />
                      <span className="text-xs font-bold text-zinc-700 dark:text-zinc-200">
                        Uploading PDF...
                      </span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-5 h-5 text-[#00B53F]" />
                      <span className="text-xs font-bold text-zinc-800 dark:text-zinc-100">
                        Choose PDF file from device
                      </span>
                      <span className="text-[10px] text-zinc-500">
                        Supports single full book PDFs up to 25 MB
                      </span>
                    </>
                  )}
                </button>
              )}
            </div>

              </div>

              {/* Pinned Footer */}
              <div className="shrink-0 flex gap-2 px-5 py-3.5 border-t border-zinc-100 dark:border-zinc-800 bg-white dark:bg-zinc-900">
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
                    <>
                      <OzaraSpinnerRing size="xs" color="#FFFFFF" />
                      <span>Publishing...</span>
                    </>
                  ) : (
                    <span>Publish Book</span>
                  )}
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}

      {/* MODAL: BOOK DETAIL, PAYMENT GATE & PDF DOWNLOADER (Portaled above Header & BottomNav) */}
      {activeBook &&
        activeBookParsed &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[760] bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 animate-modal-fade"
            onClick={() => setActiveBook(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-4xl max-h-[88dvh] overflow-y-auto rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-2xl p-4 sm:p-6 space-y-4"
            >
              <div className="flex items-start justify-between gap-3 border-b border-zinc-100 dark:border-zinc-800 pb-3">
                <div className="flex items-start gap-3 min-w-0">
                  <img
                    src={activeBook.coverUrl}
                    alt={activeBook.title}
                    referrerPolicy="no-referrer"
                    className="w-16 h-24 rounded-lg object-cover shrink-0 shadow-xs"
                  />
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="font-display text-base sm:text-lg font-extrabold text-zinc-950 dark:text-white leading-tight">
                      {activeBook.title}
                    </h2>
                    <span className="px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-[10px] font-bold text-zinc-700 dark:text-zinc-200">
                      {activeBook.genre}
                    </span>
                    {activeBookParsed.meta.pdfSizeBytes && (
                      <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-[#00B53F] text-[10px] font-mono font-bold">
                        {formatFileSize(activeBookParsed.meta.pdfSizeBytes)} PDF
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    by <strong className="text-zinc-800 dark:text-zinc-200">{activeBook.authorName}</strong> · {activeBook.readsCount || 0} reads · {activeBook.salesCount || 0} sales
                  </p>
                  {activeBookParsed.synopsis && (
                    <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-1.5 leading-relaxed">
                      {activeBookParsed.synopsis}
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

            {canActiveDownload ? (
              loadingPages ? (
                <div className="h-64 rounded-2xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 flex flex-col items-center justify-center gap-2.5">
                  <OzaraSpinnerRing size="lg" />
                  <span className="text-xs text-zinc-500">Opening PDF...</span>
                </div>
              ) : activePages.length === 0 ? (
                <p className="text-xs text-zinc-500 text-center py-10 border border-dashed border-zinc-200 dark:border-zinc-800 rounded-2xl">
                  No PDF file attached to this book yet.
                </p>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {activePages.length > 1 ? (
                        activePages.map((pg, idx) => (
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
                        ))
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00B53F]">
                          <Unlock className="w-3.5 h-3.5" />
                          <span>
                            {activeAccessState === 'approved'
                              ? 'Payment approved — ready to download'
                              : activeAccessState === 'owner'
                              ? 'Your uploaded PDF'
                              : 'Free PDF — ready to download'}
                          </span>
                        </span>
                      )}
                    </div>

                    {currentPage && (
                      <a
                        href={currentPage.dataUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        download={currentPage.fileName || `${activeBook.title}.pdf`}
                        className="h-9 px-4 rounded-xl bg-[#00B53F] hover:bg-[#009b35] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs"
                      >
                        <Download className="w-4 h-4" />
                        <span>
                          Download PDF
                          {activeBookParsed.meta.pdfSizeBytes
                            ? ` (${formatFileSize(activeBookParsed.meta.pdfSizeBytes)})`
                            : ''}
                        </span>
                      </a>
                    )}
                  </div>

                  {currentPage && (
                    <div className="w-full h-[55vh] rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-950">
                      <iframe
                        title={`${activeBook.title} PDF`}
                        src={currentPage.dataUrl}
                        className="w-full h-full"
                      />
                    </div>
                  )}
                </div>
              )
            ) : (
              /* Locked Paid PDF Gate */
              <div className="rounded-2xl border border-blue-200/80 dark:border-blue-900/60 bg-blue-50/40 dark:bg-blue-950/20 p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#0F6FFF]/10 text-[#0F6FFF] flex items-center justify-center shrink-0">
                      <Lock className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-display text-sm sm:text-base font-bold text-zinc-950 dark:text-white">
                        Pay to unlock this PDF download
                      </h3>
                      <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-0.5">
                        Send <strong>{formatUGX(activeBook.priceUgx)}</strong> to the author, submit your payment reference, and download immediately once approved.
                      </p>
                    </div>
                  </div>
                  <div className="font-mono text-lg font-extrabold text-[#00B53F]">
                    {formatUGX(activeBook.priceUgx)}
                  </div>
                </div>

                {/* Author Payment Instructions */}
                <div className="rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-3.5 text-xs space-y-1">
                  <div className="text-[11px] font-bold text-zinc-500 uppercase tracking-wide">
                    Author Payment Details
                  </div>
                  {activeBookParsed.meta.paymentPhone ? (
                    <p className="font-mono font-bold text-zinc-950 dark:text-white">
                      {activeBookParsed.meta.paymentPhone}
                    </p>
                  ) : (
                    <p className="text-zinc-600 dark:text-zinc-300">
                      Contact <strong>{activeBook.authorName}</strong> to complete payment.
                    </p>
                  )}
                  {activeBookParsed.meta.paymentInstructions && (
                    <p className="text-zinc-600 dark:text-zinc-300">
                      {activeBookParsed.meta.paymentInstructions}
                    </p>
                  )}
                </div>

                {activeAccessState === 'pending' ? (
                  <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800 flex items-start gap-3">
                    <Clock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                    <div className="text-xs space-y-1">
                      <p className="font-bold text-amber-900 dark:text-amber-200">
                        Waiting for {activeBook.authorName} to approve your payment
                      </p>
                      <p className="text-amber-800/80 dark:text-amber-300/80">
                        Submitted ref:{' '}
                        <span className="font-mono font-semibold">
                          {activeLatestOrder?.note || activeLatestOrder?.items?.[0]?.paymentRef || 'Sent'}
                        </span>
                      </p>
                      <p className="text-[11px] text-amber-700 dark:text-amber-300/70">
                        As soon as the author taps Approve, the PDF download unlocks here automatically.
                      </p>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitPaymentProof} className="space-y-3">
                    {activeAccessState === 'declined' && (
                      <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                        Your previous payment reference was declined. Please double-check and submit a valid reference.
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-300 mb-1">
                          Your Name *
                        </label>
                        <input
                          type="text"
                          required
                          value={payerName}
                          onChange={(e) => setPayerName(e.target.value)}
                          placeholder="Full name"
                          className="w-full h-9 px-3 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-950 dark:text-white focus:outline-none focus:border-[#0F6FFF]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-300 mb-1">
                          Your Phone / WhatsApp *
                        </label>
                        <input
                          type="tel"
                          required
                          value={payerPhone}
                          onChange={(e) => setPayerPhone(e.target.value)}
                          placeholder="+256 7XX XXXXXX"
                          className="w-full h-9 px-3 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-xs font-mono text-zinc-950 dark:text-white focus:outline-none focus:border-[#0F6FFF]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-300 mb-1">
                        Payment Reference / Transaction ID *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={180}
                        value={paymentRef}
                        onChange={(e) => setPaymentRef(e.target.value)}
                        placeholder="e.g. MoMo ID 89234100 or sender name"
                        className="w-full h-9 px-3 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-xs font-mono text-zinc-950 dark:text-white focus:outline-none focus:border-[#0F6FFF]"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="submit"
                        disabled={submittingPayment}
                        className="h-10 px-5 rounded-xl bg-[#00B53F] hover:bg-[#009b35] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        {submittingPayment ? (
                          <>
                            <OzaraSpinnerRing size="xs" color="#FFFFFF" />
                            <span>Submitting...</span>
                          </>
                        ) : (
                          <>
                            <Check className="w-4 h-4" />
                            <span>{userUid ? 'Submit Payment for Approval' : 'Sign In to Submit Payment'}</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          handleAddToCart(activeBook);
                          setActiveBook(null);
                          setTab('cart');
                        }}
                        className="h-10 px-4 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <ShoppingCart className="w-3.5 h-3.5" />
                        <span>Add to Cart</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
              <div className="font-mono text-base font-extrabold text-[#00B53F]">
                {activeBook.priceUgx === 0 ? 'FREE' : formatUGX(activeBook.priceUgx)}
              </div>

              {(isAdmin || (userUid && activeBook.authorId === userUid)) && (
                <button
                  type="button"
                  onClick={() => setBookToDelete(activeBook)}
                  className="h-9 px-4 rounded-xl border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete Book</span>
                </button>
              )}
            </div>
            </div>
          </div>,
          document.body
        )}

      <ConfirmDialog
        open={Boolean(bookToDelete)}
        title="Delete this book?"
        description="The book cover and PDF file will be removed from Shelf Sprout."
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
