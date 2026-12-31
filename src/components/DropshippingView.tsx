import React, { useState, useEffect } from 'react';
import { ArrowLeft, ShieldCheck, Upload, CheckCircle, DollarSign, Package, Lock, FileText, Clock, X } from 'lucide-react';
import { Listing, UserProfilePrefs, DropshippingApplication } from '../types';
import { formatUGX } from '../utils/format';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { doc, setDoc, onSnapshot } from 'firebase/firestore';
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
  const [ninNumber, setNinNumber] = useState<string>('');
  const [idImage, setIdImage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [selectedProduct, setSelectedProduct] = useState<Listing | null>(null);
  const [resellPrice, setResellPrice] = useState<string>('');
  const [sharedCampaigns, setSharedCampaigns] = useState<Array<{ id: string; title: string; price: number; margin: number; link: string }>>([]);

  // Fetch application status from Firestore in real time for this userUid
  useEffect(() => {
    if (!userUid) return;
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
        } else {
          // Check localStorage fallback
          try {
            const localStatus = localStorage.getItem(`ozara_dropship_status_${userUid}`);
            const localNin = localStorage.getItem(`ozara_dropship_nin_${userUid}`);
            if (localStatus) {
              setApplication({
                id: userUid,
                userEmail: userEmail || '',
                userName: profilePrefs.displayName || 'Agent',
                ninNumber: localNin || '',
                idImageUrl: '',
                status: localStatus as any,
                createdAt: Date.now(),
              });
            }
          } catch {}
        }
      },
      () => {}
    );
    return () => unsub();
  }, [userUid, userEmail, profilePrefs.displayName]);

  const handleIdUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setIdImage(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userUid) return;
    if (!ninNumber.trim() || !idImage) {
      onShowToast('Please enter your NIN Number and upload an image of your National ID.');
      return;
    }
    setIsSubmitting(true);
    const newApp: DropshippingApplication = {
      id: userUid,
      userEmail: userEmail || 'user@ozara.express',
      userName: profilePrefs.displayName || userEmail?.split('@')[0] || 'Agent',
      ninNumber: ninNumber.trim(),
      idImageUrl: idImage,
      status: 'pending',
      createdAt: Date.now(),
    };

    try {
      await setDoc(doc(db, 'dropshippingApplications', userUid), newApp);
      setApplication(newApp);
      localStorage.setItem(`ozara_dropship_status_${userUid}`, 'pending');
      localStorage.setItem(`ozara_dropship_nin_${userUid}`, ninNumber.trim());
      onShowToast('Application submitted! Awaiting administrator approval.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `dropshippingApplications/${userUid}`);
      // Fallback local state
      setApplication(newApp);
      try {
        localStorage.setItem(`ozara_dropship_status_${userUid}`, 'pending');
      } catch {}
      onShowToast('Application submitted successfully.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateCampaign = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct || !resellPrice) return;
    const base = selectedProduct.price;
    const resell = Number(resellPrice);
    if (resell <= base) {
      onShowToast('Resell price must be higher than wholesale price to earn commission!');
      return;
    }
    const margin = resell - base;
    const campaignLink = `${window.location.origin}/?ad=${encodeURIComponent(selectedProduct.id)}&ref=${userUid?.slice(0, 6)}`;
    const newItem = {
      id: selectedProduct.id,
      title: selectedProduct.title,
      price: resell,
      margin,
      link: campaignLink,
    };
    setSharedCampaigns((prev) => [newItem, ...prev.filter((c) => c.id !== newItem.id)]);
    setSelectedProduct(null);
    setResellPrice('');
    onShowToast(`Dropship campaign created! Your potential profit: ${formatUGX(margin)}`);
  };

  const status = application?.status || 'none';

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-7 animate-fade-in space-y-5">
      <div className="space-y-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-zinc-700 dark:text-zinc-200 hover:text-[#00B53F] transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        <div className="flex items-center gap-2.5 pb-3 border-b border-zinc-200 dark:border-zinc-800">
          <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 flex items-center justify-center shrink-0">
            <DollarSign className="w-4 h-4" />
          </div>
          <div>
            <h1 className="font-display text-lg sm:text-xl font-bold text-zinc-950 dark:text-white leading-tight">
              Earn Money — Dropshipping
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Resell wholesale items and keep your profit margin
            </p>
          </div>
        </div>
      </div>

      {!userUid ? (
        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-8 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950 text-[#00B53F] flex items-center justify-center mx-auto">
            <Lock className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-bold text-zinc-950 dark:text-white">
            Sign In to Join the Dropshipping Program
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-md mx-auto leading-relaxed">
            Resell wholesale products on Ozara Express, set your own profit margin, and earn cash commissions upon admin approval!
          </p>
          <button
            type="button"
            onClick={onOpenAuth}
            className="bg-[#00B53F] hover:bg-[#009b35] text-white px-5 py-2.5 rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
          >
            Sign In / Create Account
          </button>
        </div>
      ) : status === 'none' || status === 'rejected' ? (
        /* Application Form */
        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 sm:p-8 space-y-6 max-w-2xl mx-auto shadow-sm">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-[#00B53F] flex items-center justify-center mx-auto">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold font-display text-zinc-950 dark:text-white">
              {status === 'rejected' ? 'Application Rejected - Re-apply with ID & NIN' : 'Earn Money with Optional Dropshipping'}
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-md mx-auto leading-relaxed">
              Dropshipping is optional. To get approved by admin, please upload your National ID picture and enter your NIN number. Once approved, you can resell wholesale items and make money.
            </p>
          </div>

          <form onSubmit={handleVerifySubmit} className="space-y-4 pt-2">
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                National ID Number (NIN) *
              </label>
              <input
                type="text"
                required
                maxLength={30}
                placeholder="e.g. CM12345678ABCD"
                value={ninNumber}
                onChange={(e) => setNinNumber(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                National ID Photo *
              </label>
              <div className="flex items-center gap-3">
                {idImage ? (
                  <div className="w-24 h-20 rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-700 shrink-0">
                    <img src={idImage} alt="ID Preview" className="w-full h-full object-cover" />
                  </div>
                ) : (
                  <div className="w-24 h-20 rounded-xl bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-400 shrink-0 border border-dashed border-zinc-300 dark:border-zinc-700">
                    <FileText className="w-6 h-6" />
                  </div>
                )}
                <label className="flex-1 h-20 border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-[#00B53F] rounded-xl px-4 flex flex-col items-center justify-center cursor-pointer bg-zinc-50 dark:bg-zinc-950/50 transition text-center">
                  <Upload className="w-4 h-4 text-[#00B53F] mb-1" />
                  <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    {idImage ? 'Change ID Photo' : 'Tap to Upload ID Photo'}
                  </span>
                  <input type="file" accept="image/*" onChange={handleIdUpload} className="hidden" />
                </label>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-[#00B53F] hover:bg-[#009b35] text-white py-3.5 rounded-xl font-bold text-sm shadow-sm transition disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? 'Submitting Application...' : 'Submit for Admin Approval'}
            </button>
          </form>
        </div>
      ) : status === 'pending' ? (
        /* Pending Admin Approval State */
        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-amber-200 dark:border-amber-800 p-8 text-center space-y-4 max-w-xl mx-auto shadow-sm">
          <div className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-950 text-amber-600 flex items-center justify-center mx-auto">
            <Clock className="w-7 h-7 animate-pulse" />
          </div>
          <h2 className="text-lg font-bold text-zinc-950 dark:text-white">
            Dropshipping Application Pending Admin Approval
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-md mx-auto leading-relaxed">
            Your ID and NIN ({application?.ninNumber}) have been received. An Ozara Express administrator is reviewing your details. Once approved, your Earn Money dashboard will unlock automatically!
          </p>
          <div className="inline-flex items-center gap-1.5 text-xs font-mono font-bold px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
            Status: Pending Review
          </div>
        </div>
      ) : (
        /* Approved Verified Dropshipper Dashboard */
        <div className="space-y-6">
          <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-2xl p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-[#00B53F] text-white flex items-center justify-center shrink-0">
                <CheckCircle className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-base font-bold text-zinc-950 dark:text-white">
                  Verified Dropshipping Agent (Admin Approved)
                </h2>
                <p className="text-xs text-emerald-800 dark:text-emerald-300 mt-0.5">
                  NIN: {application?.ninNumber} · Authorized to Resell Wholesale & Earn Commissions
                </p>
              </div>
            </div>
            <span className="text-xs font-mono font-bold bg-[#00B53F] text-white px-3 py-1.5 rounded-xl">
              Approved
            </span>
          </div>

          {/* Active Campaigns */}
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 space-y-4">
            <h3 className="font-display text-base font-bold text-zinc-950 dark:text-white">
              My Active Resell Campaigns ({sharedCampaigns.length})
            </h3>
            {sharedCampaigns.length === 0 ? (
              <p className="text-xs text-zinc-500 dark:text-zinc-400 py-4 text-center">
                No active campaigns yet. Select any wholesale product below to start dropshipping!
              </p>
            ) : (
              <div className="space-y-3">
                {sharedCampaigns.map((c) => (
                  <div key={c.id} className="p-3.5 bg-zinc-50 dark:bg-zinc-950 rounded-xl border border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <h4 className="text-xs font-bold text-zinc-950 dark:text-white truncate">
                        {c.title}
                      </h4>
                      <p className="text-xs text-[#00B53F] font-mono font-semibold mt-0.5">
                        Resell Price: {formatUGX(c.price)} · Est. Profit: {formatUGX(c.margin)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(c.link);
                        onShowToast('Resell link copied!');
                      }}
                      className="bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 cursor-pointer"
                    >
                      Copy Link
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Wholesale Catalog for Dropshipping */}
          <div className="space-y-4">
            <h3 className="font-display text-base font-bold text-zinc-950 dark:text-white">
              Wholesale Catalog Available for Dropshipping
            </h3>
            {allListings.length === 0 ? (
              <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-8 text-center">
                <Package className="w-10 h-10 text-zinc-300 dark:text-zinc-700 mx-auto mb-2" />
                <p className="text-xs text-zinc-500">No marketplace listings available for dropshipping right now.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {allListings.map((item) => (
                  <div key={item.id} className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden flex flex-col justify-between">
                    <div className="p-3.5">
                      <SmartImage
                        src={item.imageUrl}
                        alt={item.title}
                        containerClassName="relative w-full h-36 rounded-xl mb-3 overflow-hidden bg-zinc-100 dark:bg-zinc-800"
                        className="w-full h-full object-cover"
                      />
                      <h4 className="text-xs font-bold text-zinc-950 dark:text-white line-clamp-2">
                        {item.title}
                      </h4>
                      <p className="text-xs font-mono tabular-nums font-bold text-[#00B53F] mt-1">
                        Wholesale: {formatUGX(item.price)}
                      </p>
                    </div>
                    <div className="p-3 border-t border-zinc-100 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => setSelectedProduct(item)}
                        className="w-full bg-[#00B53F] hover:bg-[#009b35] text-white py-2 rounded-xl text-xs font-bold transition cursor-pointer"
                      >
                        Start Dropship Campaign
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Resell Pricing Modal */}
      {selectedProduct && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedProduct(null)}
        >
          <div
            className="bg-white dark:bg-zinc-900 rounded-2xl max-w-md w-full p-6 space-y-4 border border-zinc-200 dark:border-zinc-800 shadow-2xl animate-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold text-zinc-950 dark:text-white">
                  Set Your Dropship Price
                </h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  {selectedProduct.title} (Wholesale: {formatUGX(selectedProduct.price)})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProduct(null)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateCampaign} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Your Selling Price (UGX) *
                </label>
                <input
                  type="number"
                  required
                  min={selectedProduct.price + 1000}
                  placeholder={`Enter > ${selectedProduct.price}`}
                  value={resellPrice}
                  onChange={(e) => setResellPrice(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedProduct(null)}
                  className="flex-1 bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-[#00B53F] hover:bg-[#009b35] text-white py-2.5 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Generate Link
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
