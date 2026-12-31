import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowLeft,
  ShieldCheck,
  Upload,
  CheckCircle2,
  TrendingUp,
  Package,
  Lock,
  FileText,
  Clock,
  X,
  Search,
  Copy,
  Pause,
  Play,
  Trash2,
  ExternalLink,
  MousePointerClick,
  ShoppingBag,
  Wallet,
  SlidersHorizontal,
  Edit3,
  AlertCircle,
  Sparkles,
  Share2,
  Bike,
  Check,
} from 'lucide-react';
import {
  Listing,
  UserProfilePrefs,
  DropshippingApplication,
  DropshipCampaign,
  DeliveryOrder,
} from '../types';
import { CATEGORY_LIST } from '../data/categories';
import { formatUGX } from '../utils/format';
import { analyzeAndCompressKycPhoto, KycPhotoResult } from '../utils/imageQuality';
import { ConfirmDialog } from './ConfirmDialog';
import { formatDeliveryStatusLabel } from '../utils/kampalaDelivery';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  limit,
} from 'firebase/firestore';
import { SmartImage } from './SmartImage';

interface DropshippingViewProps {
  userUid: string | null;
  userEmail: string | null;
  allListings: Listing[];
  profilePrefs: UserProfilePrefs;
  onBack: () => void;
  onShowToast: (msg: string) => void;
  onOpenAuth: () => void;
  onSelectListing: (listing: Listing) => void;
}

type DashboardTab = 'campaigns' | 'catalog' | 'orders';

const MARGIN_PRESETS = [
  { label: '+15%', mult: 1.15 },
  { label: '+25%', mult: 1.25 },
  { label: '+35%', mult: 1.35 },
  { label: '+50%', mult: 1.5 },
];

export const DropshippingView: React.FC<DropshippingViewProps> = ({
  userUid,
  userEmail,
  allListings,
  profilePrefs,
  onBack,
  onShowToast,
  onOpenAuth,
  onSelectListing,
}) => {
  const [application, setApplication] = useState<DropshippingApplication | null>(null);
  const [appLoading, setAppLoading] = useState<boolean>(true);
  const [ninNumber, setNinNumber] = useState<string>('');
  const [idImage, setIdImage] = useState<string | null>(null);
  const [idQuality, setIdQuality] = useState<KycPhotoResult | null>(null);
  const [checkingPhoto, setCheckingPhoto] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string>('');

  // Real Firestore campaigns & attributed orders
  const [campaigns, setCampaigns] = useState<DropshipCampaign[]>([]);
  const [campaignsLoading, setCampaignsLoading] = useState<boolean>(false);
  const [orders, setOrders] = useState<DeliveryOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState<boolean>(false);

  // Dashboard UI state
  const [activeTab, setActiveTab] = useState<DashboardTab>('campaigns');
  const [catalogSearch, setCatalogSearch] = useState<string>('');
  const [catalogCategory, setCatalogCategory] = useState<string>('all');
  const [campaignFilter, setCampaignFilter] = useState<'all' | 'active' | 'paused'>('all');

  // Create / Edit Campaign Modal state
  const [selectedProduct, setSelectedProduct] = useState<Listing | null>(null);
  const [editingCampaign, setEditingCampaign] = useState<DropshipCampaign | null>(null);
  const [resellPrice, setResellPrice] = useState<string>('');
  const [savingCampaign, setSavingCampaign] = useState<boolean>(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteCamp, setConfirmDeleteCamp] = useState<DropshipCampaign | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Live subscription to user's dropshipping application
  useEffect(() => {
    if (!userUid) {
      setApplication(null);
      setAppLoading(false);
      return;
    }
    setAppLoading(true);
    const docRef = doc(db, 'dropshippingApplications', userUid);
    const unsub = onSnapshot(
      docRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setApplication({
            id: snap.id,
            userEmail: data.userEmail || userEmail || '',
            userName: data.userName || profilePrefs.displayName || 'Agent',
            ninNumber: data.ninNumber || '',
            idImageUrl: data.idImageUrl || '',
            status: data.status || 'pending',
            createdAt: data.createdAt || Date.now(),
          });
          if (data.ninNumber && !ninNumber) {
            setNinNumber(String(data.ninNumber));
          }
        } else {
          setApplication(null);
        }
        setAppLoading(false);
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, `dropshippingApplications/${userUid}`);
        setAppLoading(false);
      }
    );
    return () => unsub();
  }, [userUid, userEmail, profilePrefs.displayName]);

  // Live subscription to user's persisted resell campaigns once approved
  const isApproved = application?.status === 'approved';
  useEffect(() => {
    if (!userUid || !isApproved) {
      setCampaigns([]);
      setOrders([]);
      return;
    }
    setCampaignsLoading(true);
    const campQuery = query(
      collection(db, 'dropship_campaigns'),
      where('agentId', '==', userUid),
      limit(100)
    );
    const unsubCamps = onSnapshot(
      campQuery,
      (snap) => {
        const list: DropshipCampaign[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<DropshipCampaign, 'id'>) }))
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setCampaigns(list);
        setCampaignsLoading(false);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'dropship_campaigns');
        setCampaignsLoading(false);
      }
    );

    setOrdersLoading(true);
    const ordersQuery = query(
      collection(db, 'orders'),
      where('dropshipAgentId', '==', userUid),
      limit(50)
    );
    const unsubOrders = onSnapshot(
      ordersQuery,
      (snap) => {
        const list: DeliveryOrder[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<DeliveryOrder, 'id'>) }))
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setOrders(list);
        setOrdersLoading(false);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'orders');
        setOrdersLoading(false);
      }
    );

    return () => {
      unsubCamps();
      unsubOrders();
    };
  }, [userUid, isApproved]);

  const handleIdUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSubmitError('');
    setCheckingPhoto(true);
    try {
      const result = await analyzeAndCompressKycPhoto(file, 'id');
      if (result.ok) {
        setIdQuality(result);
        setIdImage(result.dataUrl);
        onShowToast('ID photo passed sharpness check.');
      } else {
        setIdQuality(null);
        setIdImage(null);
        setSubmitError(result.error || 'Photo is blurry or dark. Retake in bright light.');
      }
    } catch {
      setIdImage(null);
      setSubmitError('Could not process that image. Please try another photo.');
    } finally {
      setCheckingPhoto(false);
      e.target.value = '';
    }
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userUid) return;
    setSubmitError('');

    const cleanNin = ninNumber.trim().toUpperCase();
    if (cleanNin.length < 6) {
      setSubmitError('Enter a valid National ID Number (NIN).');
      return;
    }
    if (!idImage) {
      setSubmitError('Upload a clear, unblurred photo of your National ID.');
      return;
    }

    setIsSubmitting(true);
    const payload = {
      userEmail: (userEmail || 'user@ozara.express').slice(0, 150),
      userName: (profilePrefs.displayName || userEmail?.split('@')[0] || 'Agent').slice(0, 100),
      ninNumber: cleanNin.slice(0, 40),
      idImageUrl: idImage,
      status: 'pending' as const,
      createdAt: Date.now(),
    };

    try {
      await setDoc(doc(db, 'dropshippingApplications', userUid), payload);
      setApplication({ id: userUid, ...payload });
      onShowToast('Application submitted for admin verification.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `dropshippingApplications/${userUid}`);
      setSubmitError('Submission failed. Check your connection and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const buildCampaignLink = (camp: { id: string; listingId: string }) =>
    `${window.location.origin}/?ad=${encodeURIComponent(camp.listingId)}&camp=${encodeURIComponent(camp.id)}`;

  const openCreateModal = (item: Listing) => {
    const existing = campaigns.find((c) => c.listingId === item.id);
    if (existing) {
      setEditingCampaign(existing);
      setSelectedProduct(item);
      setResellPrice(String(existing.resellPrice));
      return;
    }
    setEditingCampaign(null);
    setSelectedProduct(item);
    const suggested = Math.ceil((item.price * 1.2) / 1000) * 1000;
    setResellPrice(String(Math.max(suggested, item.price + 5000)));
  };

  const openEditModal = (camp: DropshipCampaign) => {
    const matched = allListings.find((l) => l.id === camp.listingId) || null;
    setEditingCampaign(camp);
    setSelectedProduct(matched);
    setResellPrice(String(camp.resellPrice));
  };

  const closeCampaignModal = () => {
    setSelectedProduct(null);
    setEditingCampaign(null);
    setResellPrice('');
  };

  const modalWholesale = editingCampaign
    ? editingCampaign.wholesalePrice
    : selectedProduct?.price || 0;
  const modalTitle = editingCampaign
    ? editingCampaign.listingTitle
    : selectedProduct?.title || '';
  const modalImage = editingCampaign
    ? editingCampaign.listingImage
    : selectedProduct?.imageUrl || '';
  const parsedResell = Number(resellPrice) || 0;
  const liveProfit = parsedResell - modalWholesale;
  const liveMarginPct =
    modalWholesale > 0 && liveProfit > 0
      ? Math.round((liveProfit / modalWholesale) * 100)
      : 0;

  const handleSaveCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userUid) return;
    const targetResell = Math.round(Number(resellPrice));
    if (!Number.isFinite(targetResell) || targetResell <= modalWholesale) {
      onShowToast('Selling price must be higher than wholesale price.');
      return;
    }
    const profitMargin = targetResell - modalWholesale;
    setSavingCampaign(true);

    try {
      const now = Date.now();
      if (editingCampaign) {
        await updateDoc(doc(db, 'dropship_campaigns', editingCampaign.id), {
          resellPrice: targetResell,
          profitMargin,
          updatedAt: now,
        });
        onShowToast(`Updated! Profit per sale: ${formatUGX(profitMargin)}`);
      } else if (selectedProduct) {
        const campaignId = `cmp_${now}_${Math.random().toString(36).slice(2, 7)}`;
        const payload = {
          agentId: userUid,
          agentName: (profilePrefs.displayName || userEmail?.split('@')[0] || 'Agent').slice(0, 100),
          ...(profilePrefs.phone ? { agentPhone: profilePrefs.phone.slice(0, 40) } : {}),
          listingId: selectedProduct.id,
          listingTitle: selectedProduct.title.slice(0, 150),
          listingImage: (selectedProduct.imageUrl || '').slice(0, 900000),
          category: selectedProduct.category,
          district: (selectedProduct.district || 'Kampala').slice(0, 60),
          wholesalePrice: selectedProduct.price,
          resellPrice: targetResell,
          profitMargin,
          clicksCount: 0,
          ordersCount: 0,
          earnedUgx: 0,
          status: 'active' as const,
          createdAt: now,
          updatedAt: now,
        };
        await setDoc(doc(db, 'dropship_campaigns', campaignId), payload);
        setActiveTab('campaigns');
        onShowToast(`Campaign live! You earn ${formatUGX(profitMargin)} per sale.`);
      }
      closeCampaignModal();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'dropship_campaigns');
      onShowToast('Could not save campaign. Please try again.');
    } finally {
      setSavingCampaign(false);
    }
  };

  const handleToggleStatus = async (camp: DropshipCampaign) => {
    const nextStatus = camp.status === 'active' ? 'paused' : 'active';
    try {
      await updateDoc(doc(db, 'dropship_campaigns', camp.id), {
        status: nextStatus,
        updatedAt: Date.now(),
      });
      onShowToast(nextStatus === 'active' ? 'Campaign resumed.' : 'Campaign paused.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `dropship_campaigns/${camp.id}`);
    }
  };

  const handleDeleteCampaign = (camp: DropshipCampaign) => {
    setConfirmDeleteCamp(camp);
  };

  const handleConfirmDeleteCampaign = async () => {
    const camp = confirmDeleteCamp;
    if (!camp) return;
    setDeletingId(camp.id);
    try {
      await deleteDoc(doc(db, 'dropship_campaigns', camp.id));
      setConfirmDeleteCamp(null);
      onShowToast('Campaign removed.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `dropship_campaigns/${camp.id}`);
    } finally {
      setDeletingId(null);
    }
  };

  const handleCopyLink = (camp: DropshipCampaign) => {
    const url = buildCampaignLink(camp);
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedId(camp.id);
    setTimeout(() => setCopiedId((prev) => (prev === camp.id ? null : prev)), 1800);
    onShowToast('Tracked resell link copied!');
  };

  const handleShareWhatsApp = (camp: DropshipCampaign) => {
    const url = buildCampaignLink(camp);
    const msg = `${camp.listingTitle}\nPrice: ${formatUGX(camp.resellPrice)}\nDelivery across Kampala available!\nOrder here: ${url}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  const handleCopyTikTokCaption = (camp: DropshipCampaign) => {
    const url = buildCampaignLink(camp);
    const caption = `${camp.listingTitle} — only ${formatUGX(camp.resellPrice)}! Fast rider delivery in ${camp.district}. Order via link: ${url} #OzaraExpress #UgandaDeals @ozaraexpress`;
    navigator.clipboard?.writeText(caption).catch(() => {});
    onShowToast('TikTok caption & tracked link copied!');
  };

  // Real derived KPIs from Firestore
  const stats = useMemo(() => {
    const activeCount = campaigns.filter((c) => c.status === 'active').length;
    const totalClicks = campaigns.reduce((acc, c) => acc + (c.clicksCount || 0), 0);
    const totalOrders = campaigns.reduce((acc, c) => acc + (c.ordersCount || 0), 0);
    const totalEarned = campaigns.reduce((acc, c) => acc + (c.earnedUgx || 0), 0);
    const avgMargin =
      campaigns.length > 0
        ? Math.round(campaigns.reduce((acc, c) => acc + (c.profitMargin || 0), 0) / campaigns.length)
        : 0;
    return { activeCount, totalClicks, totalOrders, totalEarned, avgMargin };
  }, [campaigns]);

  const filteredCampaigns = useMemo(() => {
    if (campaignFilter === 'all') return campaigns;
    return campaigns.filter((c) => c.status === campaignFilter);
  }, [campaigns, campaignFilter]);

  const campaignByListingId = useMemo(() => {
    const map = new Map<string, DropshipCampaign>();
    campaigns.forEach((c) => map.set(c.listingId, c));
    return map;
  }, [campaigns]);

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return allListings.filter((item) => {
      if (catalogCategory !== 'all' && item.category !== catalogCategory) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.district.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [allListings, catalogSearch, catalogCategory]);

  const activeCategoryTabs = useMemo(() => {
    const present = new Set(allListings.map((l) => l.category));
    return CATEGORY_LIST.filter((c) => present.has(c.id));
  }, [allListings]);

  const status = application?.status || 'none';

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-7 animate-fade-in space-y-6">
      {/* Top Bar */}
      <div className="space-y-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-zinc-600 dark:text-zinc-300 hover:text-[#00B53F] transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 pb-4 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-3">
            <div className="relative w-11 h-11 rounded-2xl bg-gradient-to-br from-[#00B53F] to-emerald-600 text-white flex items-center justify-center shrink-0 overflow-hidden shadow-xs">
              <span className="ozara-tile-sheen" aria-hidden="true" />
              <TrendingUp className="w-5 h-5 ozara-icon-lift" />
            </div>
            <div>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white tracking-tight leading-tight">
                Dropshipping Studio
              </h1>
              <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
                Resell wholesale listings with real link click, order &amp; profit tracking
              </p>
            </div>
          </div>

          {isApproved && (
            <button
              type="button"
              onClick={() => setActiveTab('catalog')}
              className="group self-start sm:self-auto inline-flex items-center gap-2 bg-[#00B53F] hover:bg-[#009b35] text-white px-4 py-2.5 rounded-xl text-xs font-bold transition shadow-xs whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 ozara-icon-glint" />
              <span>Pick Wholesale Item</span>
            </button>
          )}
        </div>
      </div>

      {/* State 1: Signed Out */}
      {!userUid ? (
        <div className="space-y-6">
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 sm:p-10 text-center space-y-5">
            <div className="relative w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-[#00B53F] flex items-center justify-center mx-auto overflow-hidden">
              <Lock className="w-7 h-7 ozara-icon-pop" />
            </div>
            <div className="space-y-1.5 max-w-lg mx-auto">
              <h2 className="font-display text-xl font-bold text-zinc-950 dark:text-white">
                Turn Your Audience Into Daily Sales
              </h2>
              <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 leading-relaxed">
                Pick any item from Ozara Express wholesale sellers, set your selling price, share a tracked link on WhatsApp or TikTok, and keep your margin on every delivery order.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-3xl mx-auto pt-2 text-left">
              {[
                {
                  icon: <ShieldCheck className="w-4 h-4 text-[#00B53F] ozara-icon-breathe" />,
                  step: '01',
                  title: 'Verify Your ID',
                  desc: 'Submit your NIN and a crisp, unblurred ID photo for fast admin review.',
                },
                {
                  icon: <SlidersHorizontal className="w-4 h-4 text-amber-500 ozara-icon-tilt" />,
                  step: '02',
                  title: 'Set Your Margin',
                  desc: 'Add your profit on top of any seller’s wholesale price and publish a link.',
                },
                {
                  icon: <MousePointerClick className="w-4 h-4 text-sky-500 ozara-icon-compass" />,
                  step: '03',
                  title: 'Track Real Orders',
                  desc: 'Every click and rider delivery order syncs live to your dashboard.',
                },
              ].map((col) => (
                <div
                  key={col.step}
                  className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="w-8 h-8 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center">
                      {col.icon}
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-zinc-400">
                      {col.step}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-zinc-950 dark:text-white">{col.title}</h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">{col.desc}</p>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={onOpenAuth}
              className="bg-[#00B53F] hover:bg-[#009b35] text-white px-6 py-3 rounded-xl text-xs sm:text-sm font-bold transition shadow-xs cursor-pointer"
            >
              Sign In / Create Account
            </button>
          </div>
        </div>
      ) : appLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-2xl ozara-shimmer" />
          ))}
        </div>
      ) : status === 'none' || status === 'rejected' ? (
        /* State 2: KYC Application / Re-apply */
        <div className="max-w-2xl mx-auto bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 sm:p-8 space-y-6">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-[#00B53F] flex items-center justify-center mx-auto">
              <ShieldCheck className="w-6 h-6 ozara-icon-breathe" />
            </div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-950 dark:text-white">
              {status === 'rejected'
                ? 'Application Declined — Resubmit Clear ID'
                : 'Agent Identity Verification'}
            </h2>
            <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 max-w-md mx-auto leading-relaxed">
              Upload a sharp, readable National ID photo and enter your NIN. Blurry or dark photos are automatically blocked before upload.
            </p>
          </div>

          {status === 'rejected' && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>Your previous application was declined. Please upload a brighter, sharper photo of your National ID and double-check your NIN.</span>
            </div>
          )}

          {submitError && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          <form onSubmit={handleVerifySubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                National ID Number (NIN) *
              </label>
              <input
                type="text"
                required
                maxLength={40}
                placeholder="e.g. CM90123456ABCD"
                value={ninNumber}
                onChange={(e) => setNinNumber(e.target.value.toUpperCase())}
                className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm font-mono text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]/25 focus:border-[#00B53F]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                National ID Front Photo (Sharp &amp; Well-Lit) *
              </label>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                {idImage ? (
                  <div className="w-full sm:w-32 h-24 rounded-xl overflow-hidden border border-[#00B53F]/60 shrink-0 bg-zinc-100 dark:bg-zinc-800">
                    <img src={idImage} alt="National ID preview" className="w-full h-full object-cover" />
                  </div>
                ) : (
                  <div className="w-full sm:w-32 h-24 rounded-xl bg-zinc-50 dark:bg-zinc-950 flex flex-col items-center justify-center text-zinc-400 shrink-0 border border-dashed border-zinc-300 dark:border-zinc-700 gap-1">
                    <FileText className="w-5 h-5" />
                    <span className="text-[10px]">No photo</span>
                  </div>
                )}

                <label className="flex-1 min-h-[96px] border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-[#00B53F] rounded-xl px-4 py-3 flex flex-col items-center justify-center cursor-pointer bg-zinc-50/70 dark:bg-zinc-950/60 transition text-center gap-1">
                  <Upload className={`w-4 h-4 text-[#00B53F] ${checkingPhoto ? 'animate-bounce' : 'ozara-icon-lift'}`} />
                  <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                    {checkingPhoto
                      ? 'Checking sharpness & lighting...'
                      : idImage
                      ? 'Replace ID Photo'
                      : 'Upload National ID Photo'}
                  </span>
                  <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Auto-checked for blur &amp; compressed for fast review
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleIdUpload}
                    disabled={checkingPhoto}
                    className="hidden"
                  />
                </label>
              </div>

              {idQuality && (
                <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-medium text-[#00B53F]">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    Verified sharp ({Math.round(idQuality.sharpnessScore)} score · {idQuality.sizeKb} KB)
                  </span>
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting || checkingPhoto || !idImage}
              className="w-full bg-[#00B53F] hover:bg-[#009b35] text-white py-3 rounded-xl font-bold text-sm transition disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? 'Submitting to Admin...' : 'Submit for Admin Approval'}
            </button>
          </form>
        </div>
      ) : status === 'pending' ? (
        /* State 3: Pending Review */
        <div className="max-w-xl mx-auto bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-8 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
            <Clock className="w-7 h-7 ozara-icon-tilt" />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-white">
              Verification Under Review
            </h2>
            <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 max-w-md mx-auto leading-relaxed">
              Your NIN (<span className="font-mono font-semibold text-zinc-800 dark:text-zinc-200">{application?.ninNumber}</span>) and ID photo are queued for admin approval. This dashboard unlocks automatically once approved.
            </p>
          </div>
          <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400 pt-2 border-t border-zinc-100 dark:border-zinc-800">
            Status: Pending Review · Submitted {application?.createdAt ? new Date(application.createdAt).toLocaleDateString() : 'Today'}
          </p>
        </div>
      ) : (
        /* State 4: Approved Real-Logic Dropshipping Studio */
        <div className="space-y-6">
          {/* Verified Identity Strip (clean, unboxed metadata) */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-600 dark:text-zinc-400">
            <div className="inline-flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#00B53F] shrink-0" />
              <span className="font-semibold text-zinc-900 dark:text-white">Verified Agent</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{application?.ninNumber}</span>
              <span aria-hidden="true">·</span>
              <span>Live Firestore tracking</span>
            </div>
            <span className="font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
              Avg. margin: <strong className="text-[#00B53F]">{formatUGX(stats.avgMargin)}</strong>
            </span>
          </div>

          {/* Single-Elevation KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              {
                label: 'Active Campaigns',
                value: String(stats.activeCount),
                sub: `${campaigns.length} total saved`,
                icon: <Package className="w-4 h-4 text-[#00B53F] ozara-icon-breathe" />,
                bg: 'bg-emerald-50 dark:bg-emerald-950/50',
              },
              {
                label: 'Real Link Clicks',
                value: stats.totalClicks.toLocaleString(),
                sub: 'Unique buyer visits',
                icon: <MousePointerClick className="w-4 h-4 text-sky-600 dark:text-sky-400 ozara-icon-compass" />,
                bg: 'bg-sky-50 dark:bg-sky-950/50',
              },
              {
                label: 'Attributed Orders',
                value: stats.totalOrders.toLocaleString(),
                sub: `${orders.length} delivery logs`,
                icon: <ShoppingBag className="w-4 h-4 text-violet-600 dark:text-violet-400 ozara-icon-pop" />,
                bg: 'bg-violet-50 dark:bg-violet-950/50',
              },
              {
                label: 'Profit Earned',
                value: formatUGX(stats.totalEarned),
                sub: 'From tracked orders',
                icon: <Wallet className="w-4 h-4 text-amber-600 dark:text-amber-400 ozara-icon-coin" />,
                bg: 'bg-amber-50 dark:bg-amber-950/50',
                accent: true,
              },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="group bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-4 flex flex-col justify-between gap-3 hover:border-zinc-300 dark:hover:border-zinc-700 transition"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    {kpi.label}
                  </span>
                  <span className={`relative w-8 h-8 rounded-xl ${kpi.bg} flex items-center justify-center overflow-hidden shrink-0`}>
                    <span className="ozara-tile-sheen" aria-hidden="true" />
                    {kpi.icon}
                  </span>
                </div>
                <div>
                  <div
                    className={`font-mono tabular-nums text-lg sm:text-xl font-bold leading-tight ${
                      kpi.accent ? 'text-[#00B53F]' : 'text-zinc-950 dark:text-white'
                    }`}
                  >
                    {kpi.value}
                  </div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                    {kpi.sub}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Segmented Dashboard Navigation */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 dark:border-zinc-800">
            <div className="flex items-center gap-1 overflow-x-auto scrollbar-none">
              {(
                [
                  { id: 'campaigns', label: `My Campaigns (${campaigns.length})` },
                  { id: 'catalog', label: `Wholesale Catalog (${allListings.length})` },
                  { id: 'orders', label: `Orders (${orders.length})` },
                ] as const
              ).map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-3.5 py-2.5 text-xs sm:text-sm font-semibold whitespace-nowrap border-b-2 transition cursor-pointer ${
                      isActive
                        ? 'border-[#00B53F] text-[#00B53F]'
                        : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {activeTab === 'campaigns' && campaigns.length > 0 && (
              <div className="flex items-center gap-1 pb-2 sm:pb-1">
                {(['all', 'active', 'paused'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setCampaignFilter(f)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold capitalize transition cursor-pointer ${
                      campaignFilter === f
                        ? 'bg-zinc-950 dark:bg-white text-white dark:text-zinc-950'
                        : 'text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Tab 1: My Persisted Campaigns */}
          {activeTab === 'campaigns' && (
            <div className="space-y-3">
              {campaignsLoading ? (
                <div className="space-y-3">
                  {[0, 1].map((i) => (
                    <div key={i} className="h-28 rounded-2xl ozara-shimmer" />
                  ))}
                </div>
              ) : filteredCampaigns.length === 0 ? (
                <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-10 text-center space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-zinc-100 dark:bg-zinc-800 text-zinc-400 flex items-center justify-center mx-auto">
                    <Share2 className="w-6 h-6 ozara-icon-float" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-display text-base font-bold text-zinc-950 dark:text-white">
                      {campaigns.length === 0
                        ? 'Create Your First Resell Campaign'
                        : `No ${campaignFilter} campaigns`}
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-sm mx-auto">
                      Pick a product from the Wholesale Catalog, set your selling price, and share your tracked link to start earning profit per order.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('catalog')}
                    className="bg-[#00B53F] hover:bg-[#009b35] text-white px-5 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer"
                  >
                    Browse Wholesale Catalog
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredCampaigns.map((camp) => {
                    const marginPct =
                      camp.wholesalePrice > 0
                        ? Math.round((camp.profitMargin / camp.wholesalePrice) * 100)
                        : 0;
                    const linkedListing = allListings.find((l) => l.id === camp.listingId);

                    return (
                      <div
                        key={camp.id}
                        className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-4 flex flex-col md:flex-row gap-4 justify-between"
                      >
                        <div className="flex gap-3.5 min-w-0 flex-1">
                          <SmartImage
                            src={camp.listingImage}
                            alt={camp.listingTitle}
                            containerClassName="relative w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden bg-zinc-100 dark:bg-zinc-800 shrink-0"
                            className="w-full h-full object-cover"
                          />
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                              <span
                                className={`font-semibold ${
                                  camp.status === 'active'
                                    ? 'text-[#00B53F]'
                                    : 'text-amber-600 dark:text-amber-400'
                                }`}
                              >
                                {camp.status === 'active' ? 'Active' : 'Paused'}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="capitalize">{camp.category}</span>
                              <span aria-hidden="true">·</span>
                              <span>{camp.district}</span>
                            </div>

                            <h3 className="text-sm font-bold text-zinc-950 dark:text-white line-clamp-1">
                              {camp.listingTitle}
                            </h3>

                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums">
                              <span className="text-zinc-500 dark:text-zinc-400">
                                Cost {formatUGX(camp.wholesalePrice)}
                              </span>
                              <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">→</span>
                              <span className="font-bold text-zinc-950 dark:text-white">
                                Sell {formatUGX(camp.resellPrice)}
                              </span>
                              <span className="font-bold text-[#00B53F]">
                                +{formatUGX(camp.profitMargin)} ({marginPct}%)
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono tabular-nums text-zinc-500 dark:text-zinc-400 pt-0.5">
                              <span>{camp.clicksCount} clicks</span>
                              <span aria-hidden="true">·</span>
                              <span>{camp.ordersCount} orders</span>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#00B53F] font-semibold">
                                Earned {formatUGX(camp.earnedUgx)}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="flex flex-wrap md:flex-col md:items-end justify-between gap-2 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-zinc-100 dark:border-zinc-800">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleCopyLink(camp)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold hover:opacity-90 transition cursor-pointer"
                            >
                              {copiedId === camp.id ? (
                                <Check className="w-3.5 h-3.5 text-[#00B53F]" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                              <span>{copiedId === camp.id ? 'Copied' : 'Copy Link'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleShareWhatsApp(camp)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#1ebe5a] text-white text-xs font-semibold transition cursor-pointer"
                            >
                              <span>WhatsApp</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleCopyTikTokCaption(camp)}
                              title="Copy TikTok promo caption with tracked link"
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 text-xs font-semibold transition cursor-pointer"
                            >
                              <svg viewBox="0 0 24 24" fill="currentColor" className="w-3.5 h-3.5" aria-hidden="true">
                                <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
                              </svg>
                              <span className="hidden sm:inline">TikTok</span>
                            </button>
                          </div>

                          <div className="flex items-center gap-1">
                            {linkedListing && (
                              <button
                                type="button"
                                onClick={() => onSelectListing(linkedListing)}
                                title="View product"
                                className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditModal(camp)}
                              title="Edit resell price"
                              className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(camp)}
                              title={camp.status === 'active' ? 'Pause campaign' : 'Resume campaign'}
                              className="p-1.5 rounded-lg text-zinc-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition cursor-pointer"
                            >
                              {camp.status === 'active' ? (
                                <Pause className="w-3.5 h-3.5" />
                              ) : (
                                <Play className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              disabled={deletingId === camp.id}
                              onClick={() => handleDeleteCampaign(camp)}
                              title="Delete campaign"
                              className="p-1.5 rounded-lg text-zinc-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition disabled:opacity-40 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Tab 2: Searchable Wholesale Catalog */}
          {activeTab === 'catalog' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={catalogSearch}
                    onChange={(e) => setCatalogSearch(e.target.value)}
                    placeholder="Search wholesale products, districts, or categories..."
                    className="w-full pl-10 pr-3.5 py-2.5 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs sm:text-sm text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]/25 focus:border-[#00B53F]"
                  />
                </div>
                <select
                  value={catalogCategory}
                  onChange={(e) => setCatalogCategory(e.target.value)}
                  className="px-3.5 py-2.5 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs sm:text-sm text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]/25 focus:border-[#00B53F] sm:w-48"
                >
                  <option value="all">All Categories</option>
                  {activeCategoryTabs.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              {filteredCatalog.length === 0 ? (
                <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-10 text-center space-y-2">
                  <Package className="w-8 h-8 text-zinc-300 dark:text-zinc-700 mx-auto" />
                  <p className="text-xs text-zinc-500">No wholesale products match your filter.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredCatalog.map((item) => {
                    const existing = campaignByListingId.get(item.id);
                    const estProfit20 = Math.round(item.price * 0.2);

                    return (
                      <div
                        key={item.id}
                        className="group bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden flex flex-col justify-between hover:border-[#00B53F]/50 transition"
                      >
                        <div className="p-3.5 space-y-2.5">
                          <SmartImage
                            src={item.imageUrl}
                            alt={item.title}
                            containerClassName="relative w-full h-40 rounded-xl overflow-hidden bg-zinc-100 dark:bg-zinc-800"
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                          />
                          <div className="space-y-1">
                            <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                              <span className="capitalize">{item.category}</span>
                              <span aria-hidden="true"> · </span>
                              <span>{item.district}</span>
                            </div>
                            <h4 className="text-xs sm:text-sm font-bold text-zinc-950 dark:text-white line-clamp-2 min-h-[2.25rem]">
                              {item.title}
                            </h4>
                            <div className="flex items-baseline justify-between gap-2 pt-0.5">
                              <span className="font-mono tabular-nums text-sm font-bold text-zinc-950 dark:text-white">
                                {formatUGX(item.price)}
                              </span>
                              <span className="font-mono tabular-nums text-[11px] font-semibold text-[#00B53F]">
                                +{formatUGX(existing ? existing.profitMargin : estProfit20)} {existing ? 'set' : 'at 20%'}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="px-3.5 pb-3.5">
                          <button
                            type="button"
                            onClick={() => openCreateModal(item)}
                            className={`w-full py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                              existing
                                ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-white hover:bg-zinc-200 dark:hover:bg-zinc-700'
                                : 'bg-[#00B53F] hover:bg-[#009b35] text-white'
                            }`}
                          >
                            {existing ? 'Edit Active Campaign' : 'Create Resell Link'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Tab 3: Real Attributed Delivery Orders */}
          {activeTab === 'orders' && (
            <div className="space-y-3">
              {ordersLoading ? (
                <div className="space-y-3">
                  {[0, 1].map((i) => (
                    <div key={i} className="h-20 rounded-2xl ozara-shimmer" />
                  ))}
                </div>
              ) : orders.length === 0 ? (
                <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-10 text-center space-y-2.5">
                  <div className="w-12 h-12 rounded-2xl bg-zinc-100 dark:bg-zinc-800 text-zinc-400 flex items-center justify-center mx-auto">
                    <Bike className="w-6 h-6 ozara-icon-cruise" />
                  </div>
                  <h3 className="font-display text-base font-bold text-zinc-950 dark:text-white">
                    No Tracked Orders Yet
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-sm mx-auto">
                    When a buyer clicks your campaign link and places an Ozara Rider delivery order, it appears here automatically with your exact profit margin.
                  </p>
                </div>
              ) : (
                <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                        <th className="py-3 px-4">Item</th>
                        <th className="py-3 px-4">Drop-off</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Order Total</th>
                        <th className="py-3 px-4 text-right">Your Profit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                      {orders.map((ord) => (
                        <tr key={ord.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-950/50 transition">
                          <td className="py-3 px-4">
                            <div className="font-semibold text-zinc-950 dark:text-white truncate max-w-[200px]">
                              {ord.listingTitle}
                            </div>
                            <div className="text-[11px] text-zinc-500 font-mono">
                              {new Date(ord.createdAt).toLocaleDateString()}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-zinc-600 dark:text-zinc-300 whitespace-nowrap">
                            {ord.dropoffArea}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap font-medium text-zinc-800 dark:text-zinc-200">
                            {formatDeliveryStatusLabel(ord.deliveryStatus)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                            {formatUGX(ord.totalAmount)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-[#00B53F] whitespace-nowrap">
                            +{formatUGX(ord.dropshipProfit || 0)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Resell Campaign Modal */}
      {(selectedProduct || editingCampaign) && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={closeCampaignModal}
        >
          <div
            className="bg-white dark:bg-zinc-900 rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4 border border-zinc-200 dark:border-zinc-800 shadow-2xl animate-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {modalImage && (
                  <img
                    src={modalImage}
                    alt={modalTitle}
                    className="w-12 h-12 rounded-xl object-cover bg-zinc-100 dark:bg-zinc-800 shrink-0"
                  />
                )}
                <div className="min-w-0">
                  <h3 className="font-display text-base font-bold text-zinc-950 dark:text-white">
                    {editingCampaign ? 'Edit Selling Price' : 'Launch Resell Campaign'}
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                    {modalTitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeCampaignModal}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCampaign} className="space-y-4">
              <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs">
                <span className="text-zinc-500 dark:text-zinc-400">Seller wholesale price</span>
                <span className="font-mono tabular-nums font-bold text-zinc-950 dark:text-white">
                  {formatUGX(modalWholesale)}
                </span>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Your Resell Price (UGX) *
                </label>
                <input
                  type="number"
                  required
                  min={modalWholesale + 500}
                  step={500}
                  value={resellPrice}
                  onChange={(e) => setResellPrice(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm font-mono font-bold text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]/25 focus:border-[#00B53F]"
                />
                <div className="grid grid-cols-4 gap-1.5">
                  {MARGIN_PRESETS.map((preset) => {
                    const target = Math.ceil((modalWholesale * preset.mult) / 1000) * 1000;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setResellPrice(String(Math.max(target, modalWholesale + 1000)))}
                        className="py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 hover:text-[#00B53F] text-[11px] font-mono font-semibold text-zinc-700 dark:text-zinc-300 transition cursor-pointer"
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between px-3.5 py-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900">
                <span className="text-xs font-medium text-emerald-900 dark:text-emerald-200">
                  Your profit per sale
                </span>
                <span className="font-mono tabular-nums text-sm font-bold text-[#00B53F]">
                  {liveProfit > 0 ? `+${formatUGX(liveProfit)} (${liveMarginPct}%)` : 'Increase price'}
                </span>
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={closeCampaignModal}
                  className="flex-1 bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingCampaign || liveProfit <= 0}
                  className="flex-1 bg-[#00B53F] hover:bg-[#009b35] text-white py-2.5 rounded-xl text-xs font-bold disabled:opacity-50 transition cursor-pointer"
                >
                  {savingCampaign
                    ? 'Saving...'
                    : editingCampaign
                    ? 'Update Price'
                    : 'Save & Get Link'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDeleteCamp)}
        title="Remove this resell link?"
        description="Customers will no longer be able to order through this link. Past order records stay safe."
        itemLabel={confirmDeleteCamp?.listingTitle}
        confirmText="Remove Link"
        cancelText="Keep Link"
        variant="danger"
        icon="trash"
        loading={Boolean(confirmDeleteCamp && deletingId === confirmDeleteCamp.id)}
        onCancel={() => {
          if (!deletingId) setConfirmDeleteCamp(null);
        }}
        onConfirm={handleConfirmDeleteCampaign}
      />
    </div>
  );
};
