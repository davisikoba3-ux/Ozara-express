import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bike,
  Car,
  Truck,
  Check,
  Phone,
  ShieldCheck,
  ChevronRight,
  AlertTriangle,
  Camera,
  IdCard,
  Trash2,
  Clock,
  FileCheck2,
  Upload,
} from 'lucide-react';
import {
  RiderProfile,
  RiderVehicleType,
  RiderVerificationStatus,
  UserProfilePrefs,
} from '../types';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { doc, onSnapshot, setDoc, updateDoc, deleteDoc } from '../firebase';
import { formatUGX } from '../utils/format';
import { normalizePhoneInput, validatePhoneNumber } from '../utils/phone';
import { KAMPALA_CENTER } from '../utils/kampalaDelivery';
import { detectGpsLocation } from '../utils/locationDetect';
import { compressImageFileToBlob, uploadImageToR2 } from '../utils/r2Upload';
import { OzaraSpinnerRing } from './OzaraLoader';

interface RiderSignupViewProps {
  userUid: string | null;
  userEmail: string | null;
  profilePrefs: UserProfilePrefs;
  onBack: () => void;
  onOpenAuth: () => void;
  onOpenJobs: () => void;
  onShowToast: (msg: string) => void;
}

type IdDocType = 'national_id' | 'passport';
type PhotoSlot = 'portrait' | 'front' | 'back';

const VEHICLE_OPTIONS: { value: RiderVehicleType; label: string; desc: string }[] = [
  { value: 'Boda Boda', label: 'Boda Boda', desc: 'Fastest for Kampala parcels' },
  { value: 'Car', label: 'Car', desc: 'Medium & fragile items' },
  { value: 'Van', label: 'Van', desc: 'Furniture & bulk loads' },
  { value: 'Bicycle', label: 'Bicycle', desc: 'Short central drops' },
];

export const RiderSignupView: React.FC<RiderSignupViewProps> = ({
  userUid,
  profilePrefs,
  onBack,
  onOpenAuth,
  onOpenJobs,
  onShowToast,
}) => {
  const [existingRider, setExistingRider] = useState<RiderProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [fullName, setFullName] = useState(profilePrefs.displayName || '');
  const [phoneNumber, setPhoneNumber] = useState(profilePrefs.phone || '');
  const [secondaryPhone, setSecondaryPhone] = useState('');
  const [idDocType, setIdDocType] = useState<IdDocType>('national_id');
  const [ninNumber, setNinNumber] = useState('');
  const [vehicleType, setVehicleType] = useState<RiderVehicleType>('Boda Boda');
  const [plateNumber, setPlateNumber] = useState('');

  // Mandatory KYC photo URLs (stored on Cloudflare R2) + instant local previews
  const [passportPhotoUrl, setPassportPhotoUrl] = useState('');
  const [idFrontUrl, setIdFrontUrl] = useState('');
  const [idBackUrl, setIdBackUrl] = useState('');

  const [previews, setPreviews] = useState<Record<PhotoSlot, string>>({
    portrait: '',
    front: '',
    back: '',
  });
  const [uploadingSlot, setUploadingSlot] = useState<Record<PhotoSlot, boolean>>({
    portrait: false,
    front: false,
    back: false,
  });

  const [errorMsg, setErrorMsg] = useState('');

  const portraitInputRef = useRef<HTMLInputElement>(null);
  const frontInputRef = useRef<HTMLInputElement>(null);
  const backInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      Object.values(previews).forEach((u) => {
        if (u && u.startsWith('blob:')) {
          try {
            URL.revokeObjectURL(u);
          } catch {
            // ignore
          }
        }
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!userUid) {
      setExistingRider(null);
      setLoading(false);
      return;
    }

    const unsub = onSnapshot(
      doc(db, 'riders', userUid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          const verificationStatus: RiderVerificationStatus =
            data.verificationStatus === 'approved' || data.verificationStatus === 'rejected'
              ? data.verificationStatus
              : 'pending';
          const profile: RiderProfile = {
            id: snap.id,
            userId: data.userId || userUid,
            fullName: data.fullName || '',
            phoneNumber: data.phoneNumber || '',
            secondaryPhone: typeof data.secondaryPhone === 'string' ? data.secondaryPhone : '',
            ninNumber: typeof data.ninNumber === 'string' ? data.ninNumber : '',
            vehicleType: (data.vehicleType || 'Boda Boda') as RiderVehicleType,
            plateNumber: data.plateNumber || '',
            idFrontUrl: typeof data.idFrontUrl === 'string' ? data.idFrontUrl : '',
            idBackUrl: typeof data.idBackUrl === 'string' ? data.idBackUrl : '',
            passportPhotoUrl:
              typeof data.passportPhotoUrl === 'string' ? data.passportPhotoUrl : '',
            verificationStatus,
            rejectionReason:
              typeof data.rejectionReason === 'string' ? data.rejectionReason : undefined,
            reviewedBy: typeof data.reviewedBy === 'string' ? data.reviewedBy : undefined,
            reviewedAt: typeof data.reviewedAt === 'number' ? data.reviewedAt : undefined,
            isAvailable: Boolean(data.isAvailable),
            currentLat: typeof data.currentLat === 'number' ? data.currentLat : undefined,
            currentLng: typeof data.currentLng === 'number' ? data.currentLng : undefined,
            lastGpsAt: typeof data.lastGpsAt === 'number' ? data.lastGpsAt : undefined,
            completedDeliveries:
              typeof data.completedDeliveries === 'number' ? data.completedDeliveries : 0,
            totalEarned: typeof data.totalEarned === 'number' ? data.totalEarned : 0,
            createdAt: typeof data.createdAt === 'number' ? data.createdAt : Date.now(),
            updatedAt: typeof data.updatedAt === 'number' ? data.updatedAt : Date.now(),
          };
          setExistingRider(profile);
          setFullName(profile.fullName);
          setPhoneNumber(profile.phoneNumber);
          setSecondaryPhone(profile.secondaryPhone || '');
          setNinNumber(profile.ninNumber || '');
          if ((profile.ninNumber || '').toUpperCase().startsWith('PP:')) {
            setIdDocType('passport');
          }
          setVehicleType(profile.vehicleType);
          setPlateNumber(profile.plateNumber === 'N/A' ? '' : profile.plateNumber);
          setPassportPhotoUrl(profile.passportPhotoUrl || '');
          setIdFrontUrl(profile.idFrontUrl || '');
          setIdBackUrl(profile.idBackUrl || '');
        } else {
          setExistingRider(null);
        }
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.GET, `riders/${userUid}`);
      }
    );

    return () => unsub();
  }, [userUid]);

  const handleUploadPhoto = async (slot: PhotoSlot, file: File | undefined) => {
    if (!file) return;
    if (file.size > 12 * 1024 * 1024) {
      setErrorMsg('Each photo must be under 12 MB.');
      return;
    }
    const prevBlob = previews[slot];
    if (prevBlob && prevBlob.startsWith('blob:')) {
      URL.revokeObjectURL(prevBlob);
    }
    const localPreview = URL.createObjectURL(file);
    setPreviews((p) => ({ ...p, [slot]: localPreview }));
    setUploadingSlot((u) => ({ ...u, [slot]: true }));
    setErrorMsg('');

    try {
      const maxDim = slot === 'portrait' ? 900 : 1400;
      const blob = await compressImageFileToBlob(file, maxDim, maxDim, 0.84);
      const uploadedUrl = await uploadImageToR2(blob, `rider-${slot}-${file.name || 'photo.jpg'}`);
      if (slot === 'portrait') setPassportPhotoUrl(uploadedUrl);
      else if (slot === 'front') setIdFrontUrl(uploadedUrl);
      else setIdBackUrl(uploadedUrl);
      onShowToast(
        slot === 'portrait'
          ? 'Driver photo uploaded'
          : slot === 'front'
          ? idDocType === 'passport'
            ? 'Passport photo page uploaded'
            : 'National ID front uploaded'
          : idDocType === 'passport'
          ? 'Selfie with passport uploaded'
          : 'National ID back uploaded'
      );
    } catch {
      setPreviews((p) => ({ ...p, [slot]: '' }));
      URL.revokeObjectURL(localPreview);
      setErrorMsg('Could not upload photo. Please check your connection and try a clear JPG or PNG image.');
    } finally {
      setUploadingSlot((u) => ({ ...u, [slot]: false }));
    }
  };

  const handleClearPhoto = (slot: PhotoSlot) => {
    const prevBlob = previews[slot];
    if (prevBlob && prevBlob.startsWith('blob:')) {
      URL.revokeObjectURL(prevBlob);
    }
    setPreviews((p) => ({ ...p, [slot]: '' }));
    if (slot === 'portrait') setPassportPhotoUrl('');
    else if (slot === 'front') setIdFrontUrl('');
    else setIdBackUrl('');
  };

  const isAnyUploading = uploadingSlot.portrait || uploadingSlot.front || uploadingSlot.back;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userUid) {
      onOpenAuth();
      return;
    }
    setErrorMsg('');

    if (isAnyUploading) {
      setErrorMsg('Please wait for all photos to finish uploading.');
      return;
    }

    const cleanName = fullName.trim().slice(0, 100);
    const cleanPhone = normalizePhoneInput(phoneNumber).slice(0, 40);
    const cleanSecondary = normalizePhoneInput(secondaryPhone).slice(0, 40);
    const rawNin = ninNumber.trim().toUpperCase().replace(/^PP:\s*/i, '').slice(0, 40);
    const cleanPlate = plateNumber.trim().toUpperCase().slice(0, 30);

    if (cleanName.length < 2) {
      setErrorMsg('Please enter your full legal name as shown on your ID or Passport.');
      return;
    }
    const phoneErr = validatePhoneNumber(cleanPhone, true);
    if (phoneErr) {
      setErrorMsg(`Primary phone: ${phoneErr}`);
      return;
    }
    const secErr = validatePhoneNumber(cleanSecondary, true);
    if (secErr) {
      setErrorMsg(`Backup / emergency phone: ${secErr}`);
      return;
    }
    if (rawNin.length < 5) {
      setErrorMsg(
        idDocType === 'passport'
          ? 'Please enter your valid Passport number.'
          : 'Please enter your National ID Number (NIN).'
      );
      return;
    }
    if (!passportPhotoUrl) {
      setErrorMsg('Driver face / portrait photo is required for safety verification.');
      return;
    }
    if (!idFrontUrl) {
      setErrorMsg(
        idDocType === 'passport'
          ? 'Passport bio/photo page image is required.'
          : 'National ID front photo is required.'
      );
      return;
    }
    if (!idBackUrl) {
      setErrorMsg(
        idDocType === 'passport'
          ? 'Selfie holding your passport is required for verification.'
          : 'National ID back photo is required.'
      );
      return;
    }

    const storedDocNum = idDocType === 'passport' ? `PP:${rawNin}` : rawNin;

    setSaving(true);
    const now = Date.now();

    let gpsLat = existingRider?.currentLat ?? KAMPALA_CENTER.lat;
    let gpsLng = existingRider?.currentLng ?? KAMPALA_CENTER.lng;
    let gpsTs = existingRider?.lastGpsAt ?? now;
    try {
      const loc = await detectGpsLocation();
      gpsLat = Number(loc.lat.toFixed(6));
      gpsLng = Number(loc.lng.toFixed(6));
      gpsTs = now;
    } catch {
      // Fallback to Kampala center if location permission isn't granted yet
    }

    const plateFinal = cleanPlate || (vehicleType === 'Bicycle' ? 'BICYCLE' : 'N/A');

    // Require admin verification whenever documents are new or changed
    const docsChanged =
      !existingRider ||
      existingRider.passportPhotoUrl !== passportPhotoUrl ||
      existingRider.idFrontUrl !== idFrontUrl ||
      existingRider.idBackUrl !== idBackUrl ||
      existingRider.ninNumber !== storedDocNum;

    const nextStatus: RiderVerificationStatus =
      existingRider?.verificationStatus === 'approved' && !docsChanged
        ? 'approved'
        : 'pending';
    const nextAvailable = nextStatus === 'approved' ? existingRider?.isAvailable ?? false : false;

    try {
      if (existingRider) {
        await updateDoc(doc(db, 'riders', userUid), {
          fullName: cleanName,
          phoneNumber: cleanPhone,
          secondaryPhone: cleanSecondary,
          ninNumber: storedDocNum,
          vehicleType,
          plateNumber: plateFinal,
          passportPhotoUrl,
          idFrontUrl,
          idBackUrl,
          verificationStatus: nextStatus,
          rejectionReason: nextStatus === 'pending' ? '' : existingRider.rejectionReason || '',
          isAvailable: nextAvailable,
          currentLat: gpsLat,
          currentLng: gpsLng,
          lastGpsAt: gpsTs,
          updatedAt: now,
        });
      } else {
        await setDoc(doc(db, 'riders', userUid), {
          userId: userUid,
          fullName: cleanName,
          phoneNumber: cleanPhone,
          secondaryPhone: cleanSecondary,
          ninNumber: storedDocNum,
          vehicleType,
          plateNumber: plateFinal,
          passportPhotoUrl,
          idFrontUrl,
          idBackUrl,
          verificationStatus: 'pending',
          isAvailable: false,
          currentLat: gpsLat,
          currentLng: gpsLng,
          lastGpsAt: gpsTs,
          completedDeliveries: 0,
          totalEarned: 0,
          createdAt: now,
          updatedAt: now,
        });
      }

      if (nextStatus === 'approved' && nextAvailable) {
        await setDoc(doc(db, 'rider_beacons', userUid), {
          riderId: userUid,
          name: cleanName,
          vehicleType,
          plateNumber: plateFinal === 'N/A' ? '' : plateFinal,
          lat: gpsLat,
          lng: gpsLng,
          isOnline: true,
          updatedAt: now,
        });
      } else {
        await deleteDoc(doc(db, 'rider_beacons', userUid)).catch(() => {});
      }

      if (nextStatus === 'approved') {
        onShowToast('Rider profile updated!');
        onOpenJobs();
      } else {
        onShowToast('Documents submitted! Our admin team will review your photo & ID shortly.');
      }
    } catch (err) {
      handleFirestoreError(
        err,
        existingRider ? OperationType.UPDATE : OperationType.CREATE,
        `riders/${userUid}`
      );
      setErrorMsg('Could not submit verification documents. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickToggleAvailability = async () => {
    if (!userUid || !existingRider) return;
    if (existingRider.verificationStatus !== 'approved') {
      onShowToast('Your photo and ID/Passport must be approved by Admin before going online.');
      return;
    }
    const next = !existingRider.isAvailable;
    const now = Date.now();
    try {
      await updateDoc(doc(db, 'riders', userUid), {
        isAvailable: next,
        updatedAt: now,
      });
      await setDoc(doc(db, 'rider_beacons', userUid), {
        riderId: userUid,
        name: existingRider.fullName,
        vehicleType: existingRider.vehicleType,
        plateNumber: existingRider.plateNumber === 'N/A' ? '' : existingRider.plateNumber || '',
        lat: existingRider.currentLat ?? KAMPALA_CENTER.lat,
        lng: existingRider.currentLng ?? KAMPALA_CENTER.lng,
        isOnline: next,
        updatedAt: now,
      });
      onShowToast(
        next ? 'You are online — visible on the live map' : 'You are now offline'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `riders/${userUid}`);
    }
  };

  const renderVehicleIcon = (type: RiderVehicleType) => {
    if (type === 'Car') return <Car className="w-4 h-4" />;
    if (type === 'Van') return <Truck className="w-4 h-4" />;
    return <Bike className="w-4 h-4" />;
  };

  const renderPhotoSlot = ({
    slot,
    title,
    hint,
    url,
    inputRef,
    icon,
  }: {
    slot: PhotoSlot;
    title: string;
    hint: string;
    url: string;
    inputRef: React.RefObject<HTMLInputElement | null>;
    icon: React.ReactNode;
  }) => {
    const preview = previews[slot];
    const displaySrc = preview || url;
    const isUploading = uploadingSlot[slot];

    return (
      <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 overflow-hidden flex flex-col">
        <div className="px-3 py-2 border-b border-zinc-200/70 dark:border-zinc-800 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-zinc-900 dark:text-white truncate">
            {icon}
            <span className="truncate">{title}</span>
          </span>
          {url && !isUploading && (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#00B53F] shrink-0">
              <Check className="w-3 h-3" />
              <span>Ready</span>
            </span>
          )}
        </div>

        <div className="p-2.5 flex-1 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="relative aspect-[4/3] w-full rounded-xl border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-[#00B53F] bg-white dark:bg-zinc-900 overflow-hidden flex flex-col items-center justify-center text-center transition cursor-pointer"
          >
            {displaySrc ? (
              <>
                <img
                  src={displaySrc}
                  alt={title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                {isUploading && (
                  <div className="absolute inset-0 bg-black/55 flex flex-col items-center justify-center gap-1.5 text-white text-[11px] font-semibold">
                    <OzaraSpinnerRing size="sm" />
                    <span>Uploading...</span>
                  </div>
                )}
              </>
            ) : (
              <div className="p-3 flex flex-col items-center gap-1.5 text-zinc-500 dark:text-zinc-400">
                {isUploading ? (
                  <OzaraSpinnerRing size="sm" />
                ) : (
                  <Upload className="w-5 h-5 text-[#00B53F]" />
                )}
                <span className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-200">
                  Tap to upload
                </span>
                <span className="text-[10px] leading-snug">{hint}</span>
              </div>
            )}
          </button>

          {displaySrc && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="flex-1 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 hover:border-[#00B53F] transition cursor-pointer"
              >
                Replace
              </button>
              <button
                type="button"
                onClick={() => handleClearPhoto(slot)}
                aria-label={`Remove ${title}`}
                className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-400 hover:text-red-600 hover:border-red-300 transition cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          onChange={(e) => {
            handleUploadPhoto(slot, e.target.files?.[0]);
            e.target.value = '';
          }}
          className="hidden"
        />
      </div>
    );
  };

  const hasAllRequiredPhotos = Boolean(passportPhotoUrl && idFrontUrl && idBackUrl);

  return (
    <div className="max-w-3xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-7 animate-fade-in space-y-5">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-zinc-700 dark:text-zinc-200 hover:text-[#00B53F] transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>
      </div>

      {!userUid ? (
        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-[#00B53F] flex items-center justify-center mx-auto">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h1 className="font-display text-lg font-bold text-zinc-950 dark:text-white">
              Become a Verified Rider
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Sign in to upload your driver photo and National ID or Passport for safety verification.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAuth}
            className="bg-[#00B53F] hover:bg-[#009b35] text-white px-6 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer"
          >
            Sign In
          </button>
        </div>
      ) : loading ? (
        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-5 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl ozara-shimmer shrink-0" />
            <div className="space-y-2 flex-1 max-w-xs">
              <div className="h-4 w-2/3 rounded ozara-shimmer" />
              <div className="h-3 w-1/2 rounded ozara-shimmer" />
            </div>
          </div>
          <div className="h-10 w-full rounded-xl ozara-shimmer" />
          <div className="h-10 w-full rounded-xl ozara-shimmer" />
        </div>
      ) : (
        <>
          {/* Existing Rider Status Card */}
          {existingRider && (
            <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  {existingRider.passportPhotoUrl ? (
                    <img
                      src={existingRider.passportPhotoUrl}
                      alt={existingRider.fullName}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-xl object-cover object-top border border-zinc-200 dark:border-zinc-700 shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-xl bg-[#00B53F] text-white flex items-center justify-center shrink-0">
                      {renderVehicleIcon(existingRider.vehicleType)}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h1 className="font-display text-base font-bold text-zinc-950 dark:text-white truncate">
                        {existingRider.fullName}
                      </h1>
                      {existingRider.verificationStatus === 'approved' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-[#00B53F] text-[10px] font-bold">
                          <ShieldCheck className="w-3 h-3" />
                          Verified
                        </span>
                      ) : existingRider.verificationStatus === 'rejected' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 text-[10px] font-bold">
                          <AlertTriangle className="w-3 h-3" />
                          Action Needed
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                          <Clock className="w-3 h-3" />
                          Pending Review
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 font-mono">
                      {existingRider.vehicleType} · {existingRider.plateNumber || 'Ready'}
                    </p>
                  </div>
                </div>

                {existingRider.verificationStatus === 'approved' && (
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                      {existingRider.isAvailable ? 'Online · Live on Map' : 'Offline'}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={existingRider.isAvailable}
                      onClick={handleQuickToggleAvailability}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                        existingRider.isAvailable
                          ? 'bg-[#00B53F]'
                          : 'bg-zinc-300 dark:bg-zinc-700'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition duration-200 ${
                          existingRider.isAvailable ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                )}
              </div>

              {existingRider.verificationStatus === 'pending' && (
                <div className="rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/70 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200">
                  Our admin team is reviewing your driver photo and ID/Passport documents. You will appear on the live map as soon as you are approved.
                </div>
              )}

              {existingRider.verificationStatus === 'rejected' && (
                <div className="rounded-xl bg-red-50 dark:bg-red-950/35 border border-red-200 dark:border-red-900/70 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
                  <strong>Verification rejected:</strong>{' '}
                  {existingRider.rejectionReason || 'Please re-upload clear photos of your face and ID/Passport below.'}
                </div>
              )}

              <div className="grid grid-cols-2 divide-x divide-zinc-100 dark:divide-zinc-800 pt-4 border-t border-zinc-100 dark:border-zinc-800">
                <div className="pr-4">
                  <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    Completed Drops
                  </div>
                  <div className="mt-0.5 font-mono tabular-nums text-xl font-bold text-zinc-950 dark:text-white">
                    {existingRider.completedDeliveries}
                  </div>
                </div>
                <div className="pl-4">
                  <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    Total Earned
                  </div>
                  <div className="mt-0.5 font-mono tabular-nums text-xl font-bold text-[#00B53F]">
                    {formatUGX(existingRider.totalEarned)}
                  </div>
                </div>
              </div>

              {existingRider.verificationStatus === 'approved' && (
                <button
                  type="button"
                  onClick={onOpenJobs}
                  className="w-full py-2.5 px-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 hover:bg-emerald-100 dark:hover:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 flex items-center justify-between text-xs font-semibold text-zinc-900 dark:text-white transition cursor-pointer"
                >
                  <span>Open Live Map &amp; Take Jobs</span>
                  <ChevronRight className="w-4 h-4 text-[#00B53F]" />
                </button>
              )}
            </div>
          )}

          {/* Mandatory Identity-Verified Driver Registration Form */}
          <form
            onSubmit={handleSubmit}
            className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-zinc-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-bold text-zinc-950 dark:text-white">
                  {existingRider ? 'Driver Profile & Identity Verification' : 'Driver Verification & Signup'}
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  For customer safety, every rider must upload a clear face photo plus National ID or Passport photos.
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#00B53F] bg-emerald-50 dark:bg-emerald-950/50 px-2.5 py-1 rounded-lg">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>ID Required</span>
              </span>
            </div>

            <div className="p-5 space-y-6">
              {errorMsg && (
                <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-xs px-3.5 py-2.5 rounded-xl flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Step 1: Personal Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Full Legal Name (matching ID / Passport) *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Kato Brian"
                    className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]/25 focus:border-[#00B53F] transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Primary Phone Number *
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      required
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      placeholder="+256 7XX XXXXXX"
                      className="w-full pl-9 pr-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm font-mono text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]/25 focus:border-[#00B53F] transition"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Emergency / Backup Phone *
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      required
                      value={secondaryPhone}
                      onChange={(e) => setSecondaryPhone(e.target.value)}
                      placeholder="+256 7XX XXXXXX"
                      className="w-full pl-9 pr-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm font-mono text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]/25 focus:border-[#00B53F] transition"
                    />
                  </div>
                </div>
              </div>

              {/* Step 2: Mandatory Driver Photos + National ID / Passport */}
              <div className="space-y-4 pt-4 border-t border-zinc-100 dark:border-zinc-800">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-zinc-950 dark:text-white flex items-center gap-1.5">
                      <FileCheck2 className="w-4 h-4 text-[#00B53F]" />
                      <span>Required Verification Photos *</span>
                    </h3>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                      Take clear, well-lit photos where all text and your face are readable.
                    </p>
                  </div>

                  <div className="inline-flex rounded-xl bg-zinc-100 dark:bg-zinc-800 p-1 border border-zinc-200 dark:border-zinc-700">
                    <button
                      type="button"
                      onClick={() => setIdDocType('national_id')}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                        idDocType === 'national_id'
                          ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white shadow-2xs'
                          : 'text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      National ID
                    </button>
                    <button
                      type="button"
                      onClick={() => setIdDocType('passport')}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                        idDocType === 'passport'
                          ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white shadow-2xs'
                          : 'text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      Passport
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                    {idDocType === 'passport' ? 'Passport Number *' : 'National ID Number (NIN) *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={ninNumber.replace(/^PP:\s*/i, '')}
                    onChange={(e) => setNinNumber(e.target.value.toUpperCase())}
                    placeholder={idDocType === 'passport' ? 'e.g. A01234567' : 'e.g. CM90012345ABCD'}
                    className="w-full sm:max-w-sm px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm font-mono uppercase text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]/25 focus:border-[#00B53F] transition"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {renderPhotoSlot({
                    slot: 'portrait',
                    title: 'Driver Photo (Selfie)',
                    hint: 'Clear face photo, no sunglasses',
                    url: passportPhotoUrl,
                    inputRef: portraitInputRef,
                    icon: <Camera className="w-3.5 h-3.5 text-[#00B53F] shrink-0" />,
                  })}

                  {renderPhotoSlot({
                    slot: 'front',
                    title: idDocType === 'passport' ? 'Passport Bio Page' : 'National ID — Front',
                    hint:
                      idDocType === 'passport'
                        ? 'Full open photo & details page'
                        : 'Front side with face & NIN',
                    url: idFrontUrl,
                    inputRef: frontInputRef,
                    icon: <IdCard className="w-3.5 h-3.5 text-[#0F6FFF] shrink-0" />,
                  })}

                  {renderPhotoSlot({
                    slot: 'back',
                    title:
                      idDocType === 'passport' ? 'Selfie Holding Passport' : 'National ID — Back',
                    hint:
                      idDocType === 'passport'
                        ? 'Hold your passport next to your face'
                        : 'Back side of your National ID',
                    url: idBackUrl,
                    inputRef: backInputRef,
                    icon: <IdCard className="w-3.5 h-3.5 text-amber-500 shrink-0" />,
                  })}
                </div>
              </div>

              {/* Step 3: Vehicle Details */}
              <div className="space-y-3 pt-4 border-t border-zinc-100 dark:border-zinc-800">
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Vehicle Type *
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {VEHICLE_OPTIONS.map((opt) => {
                    const selected = vehicleType === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setVehicleType(opt.value)}
                        className={`p-3 rounded-xl border text-left transition cursor-pointer flex items-start gap-2.5 ${
                          selected
                            ? 'border-[#00B53F] bg-emerald-50/50 dark:bg-emerald-950/30'
                            : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700'
                        }`}
                      >
                        <span
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            selected
                              ? 'bg-[#00B53F] text-white'
                              : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'
                          }`}
                        >
                          {renderVehicleIcon(opt.value)}
                        </span>
                        <span className="min-w-0">
                          <span className="block text-xs font-semibold text-zinc-950 dark:text-white">
                            {opt.label}
                          </span>
                          <span className="block text-[10px] text-zinc-500 dark:text-zinc-400 truncate">
                            {opt.desc}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Number Plate {vehicleType === 'Bicycle' ? '(Optional)' : ''}
                  </label>
                  <input
                    type="text"
                    value={plateNumber}
                    onChange={(e) => setPlateNumber(e.target.value.toUpperCase())}
                    placeholder="e.g. UEX 482K"
                    className="w-full sm:max-w-xs px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm font-mono uppercase text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]/25 focus:border-[#00B53F] transition"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {hasAllRequiredPhotos
                    ? 'All 3 verification photos ready.'
                    : 'Upload all 3 required photos above to submit.'}
                </p>
                <button
                  type="submit"
                  disabled={saving || isAnyUploading || !hasAllRequiredPhotos}
                  className="bg-[#00B53F] hover:bg-[#009b35] disabled:opacity-50 text-white px-6 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer"
                >
                  {saving ? <OzaraSpinnerRing size="xs" /> : <Check className="w-4 h-4" />}
                  <span>
                    {saving
                      ? 'Submitting...'
                      : existingRider?.verificationStatus === 'approved'
                      ? 'Save Driver Profile'
                      : 'Submit for Verification'}
                  </span>
                </button>
              </div>
            </div>
          </form>
        </>
      )}
    </div>
  );
};
