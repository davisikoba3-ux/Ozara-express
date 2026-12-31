import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bike,
  Car,
  Truck,
  Check,
  Phone,
  ShieldCheck,
  ShieldAlert,
  Clock,
  ChevronRight,
  Camera,
  Upload,
  CheckCircle2,
  AlertTriangle,
  MapPin,
  IdCard,
  UserCheck,
  RotateCcw,
} from 'lucide-react';
import {
  RiderProfile,
  RiderVehicleType,
  RiderVerificationStatus,
  UserProfilePrefs,
} from '../types';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { doc, onSnapshot, setDoc, updateDoc } from 'firebase/firestore';
import { formatUGX } from '../utils/format';
import { OzaraLoader } from './OzaraLoader';
import { analyzeAndCompressKycPhoto, KycPhotoKind } from '../utils/imageQuality';
import { normalizePhoneInput, validatePhoneNumber } from '../utils/phone';
import { KAMPALA_CENTER } from '../utils/kampalaDelivery';
import { detectGpsLocation } from '../utils/locationDetect';

interface RiderSignupViewProps {
  userUid: string | null;
  userEmail: string | null;
  profilePrefs: UserProfilePrefs;
  onBack: () => void;
  onOpenAuth: () => void;
  onOpenJobs: () => void;
  onShowToast: (msg: string) => void;
}

const VEHICLE_OPTIONS: { value: RiderVehicleType; label: string; desc: string }[] = [
  { value: 'Boda Boda', label: 'Boda Boda', desc: 'Fastest for Kampala parcels' },
  { value: 'Car', label: 'Car', desc: 'Medium & fragile items' },
  { value: 'Van', label: 'Van', desc: 'Furniture & bulk loads' },
  { value: 'Bicycle', label: 'Bicycle', desc: 'Short central drops' },
];

type KycSlotKey = 'idFront' | 'idBack' | 'passport';

interface KycSlotMeta {
  url: string;
  sharpnessScore?: number;
  sizeKb?: number;
  error?: string;
  analyzing?: boolean;
}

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
  const [ninNumber, setNinNumber] = useState('');
  const [vehicleType, setVehicleType] = useState<RiderVehicleType>('Boda Boda');
  const [plateNumber, setPlateNumber] = useState('');
  const [consentChecked, setConsentChecked] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [kycPhotos, setKycPhotos] = useState<Record<KycSlotKey, KycSlotMeta>>({
    idFront: { url: '' },
    idBack: { url: '' },
    passport: { url: '' },
  });

  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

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
          setVehicleType(profile.vehicleType);
          setPlateNumber(profile.plateNumber);
          setConsentChecked(true);
          setKycPhotos((prev) => ({
            idFront: { ...prev.idFront, url: profile.idFrontUrl || prev.idFront.url },
            idBack: { ...prev.idBack, url: profile.idBackUrl || prev.idBack.url },
            passport: {
              ...prev.passport,
              url: profile.passportPhotoUrl || prev.passport.url,
            },
          }));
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

  const handlePhotoSelected = async (
    slot: KycSlotKey,
    kind: KycPhotoKind,
    file: File | undefined
  ) => {
    if (!file) return;
    setErrorMsg('');
    setKycPhotos((prev) => ({
      ...prev,
      [slot]: { ...prev[slot], analyzing: true, error: undefined },
    }));

    const result = await analyzeAndCompressKycPhoto(file, kind);
    if (!result.ok) {
      setKycPhotos((prev) => ({
        ...prev,
        [slot]: {
          url: prev[slot].url,
          analyzing: false,
          error: result.error,
        },
      }));
      onShowToast('Photo rejected — blurry or unclear');
      return;
    }

    setKycPhotos((prev) => ({
      ...prev,
      [slot]: {
        url: result.dataUrl,
        sharpnessScore: result.sharpnessScore,
        sizeKb: result.sizeKb,
        analyzing: false,
        error: undefined,
      },
    }));
    onShowToast('Clear photo verified');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userUid) {
      onOpenAuth();
      return;
    }
    setErrorMsg('');

    const cleanName = fullName.trim().slice(0, 100);
    const cleanPhone = normalizePhoneInput(phoneNumber).slice(0, 40);
    const cleanSecondary = normalizePhoneInput(secondaryPhone).slice(0, 40);
    const cleanNin = ninNumber.trim().toUpperCase().replace(/\s+/g, '').slice(0, 40);
    const cleanPlate = plateNumber.trim().toUpperCase().slice(0, 30);

    if (cleanName.length < 2) {
      setErrorMsg('Enter your full legal name as shown on your National ID.');
      return;
    }
    const phoneErr = validatePhoneNumber(cleanPhone, true);
    if (phoneErr) {
      setErrorMsg(`Primary phone: ${phoneErr}`);
      return;
    }
    const secErr = validatePhoneNumber(cleanSecondary, true);
    if (secErr) {
      setErrorMsg(`Secondary/emergency phone required: ${secErr}`);
      return;
    }
    if (cleanPhone === cleanSecondary) {
      setErrorMsg('Provide a different secondary or next-of-kin phone number for verification.');
      return;
    }
    if (cleanNin.length < 6) {
      setErrorMsg('Enter your full National ID / NIN number (at least 6 characters).');
      return;
    }
    if (vehicleType !== 'Bicycle' && cleanPlate.length < 3) {
      setErrorMsg('Enter your vehicle number plate.');
      return;
    }
    if (!kycPhotos.idFront.url || kycPhotos.idFront.url.length < 50) {
      setErrorMsg('Upload a clear, unblurred photo of the FRONT side of your ID.');
      return;
    }
    if (!kycPhotos.idBack.url || kycPhotos.idBack.url.length < 50) {
      setErrorMsg('Upload a clear, unblurred photo of the BACK side of your ID.');
      return;
    }
    if (!kycPhotos.passport.url || kycPhotos.passport.url.length < 50) {
      setErrorMsg('Upload a clear, unblurred Passport portrait photo showing your face.');
      return;
    }
    if (kycPhotos.idFront.error || kycPhotos.idBack.error || kycPhotos.passport.error) {
      setErrorMsg('Retake any rejected or blurry photos before submitting.');
      return;
    }
    if (!consentChecked) {
      setErrorMsg('Please accept continuous GPS location & identity verification to register.');
      return;
    }

    setSaving(true);
    const now = Date.now();

    let gpsLat = existingRider?.currentLat ?? KAMPALA_CENTER.lat;
    let gpsLng = existingRider?.currentLng ?? KAMPALA_CENTER.lng;
    let gpsTs = existingRider?.lastGpsAt;
    try {
      const loc = await detectGpsLocation();
      gpsLat = Number(loc.lat.toFixed(6));
      gpsLng = Number(loc.lng.toFixed(6));
      gpsTs = now;
    } catch {
      // fallback to existing/default coordinates if user blocks browser GPS at registration time
    }

    try {
      if (existingRider) {
        await updateDoc(doc(db, 'riders', userUid), {
          fullName: cleanName,
          phoneNumber: cleanPhone,
          secondaryPhone: cleanSecondary,
          ninNumber: cleanNin,
          vehicleType,
          plateNumber: cleanPlate || 'N/A',
          idFrontUrl: kycPhotos.idFront.url,
          idBackUrl: kycPhotos.idBack.url,
          passportPhotoUrl: kycPhotos.passport.url,
          verificationStatus: 'pending',
          rejectionReason: '',
          isAvailable: false,
          currentLat: gpsLat,
          currentLng: gpsLng,
          ...(gpsTs ? { lastGpsAt: gpsTs } : {}),
          updatedAt: now,
        });
        onShowToast('Verification documents submitted for Admin review');
      } else {
        await setDoc(doc(db, 'riders', userUid), {
          userId: userUid,
          fullName: cleanName,
          phoneNumber: cleanPhone,
          secondaryPhone: cleanSecondary,
          ninNumber: cleanNin,
          vehicleType,
          plateNumber: cleanPlate || 'N/A',
          idFrontUrl: kycPhotos.idFront.url,
          idBackUrl: kycPhotos.idBack.url,
          passportPhotoUrl: kycPhotos.passport.url,
          verificationStatus: 'pending',
          isAvailable: false,
          currentLat: gpsLat,
          currentLng: gpsLng,
          ...(gpsTs ? { lastGpsAt: gpsTs } : {}),
          completedDeliveries: 0,
          totalEarned: 0,
          createdAt: now,
          updatedAt: now,
        });
        onShowToast('KYC submitted! Waiting for Admin approval');
      }
    } catch (err) {
      handleFirestoreError(
        err,
        existingRider ? OperationType.UPDATE : OperationType.CREATE,
        `riders/${userUid}`
      );
    } finally {
      setSaving(false);
    }
  };

  const handleQuickToggleAvailability = async () => {
    if (!userUid || !existingRider) return;
    if (existingRider.verificationStatus !== 'approved') {
      onShowToast('Only admin-approved riders can go online');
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
        plateNumber: existingRider.plateNumber || '',
        lat: existingRider.currentLat ?? KAMPALA_CENTER.lat,
        lng: existingRider.currentLng ?? KAMPALA_CENTER.lng,
        isOnline: next,
        updatedAt: now,
      });
      onShowToast(
        next ? 'Online — Live GPS streaming across the app' : 'You are now offline'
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

  const renderKycSlot = (
    slot: KycSlotKey,
    kind: KycPhotoKind,
    title: string,
    hint: string,
    captureMode: 'environment' | 'user',
    icon: React.ReactNode
  ) => {
    const state = kycPhotos[slot];
    const camKey = `${slot}_cam`;
    const fileKey = `${slot}_file`;

    return (
      <div
        className={`rounded-2xl border p-3.5 space-y-3 transition ${
          state.error
            ? 'border-red-300 dark:border-red-800 bg-red-50/40 dark:bg-red-950/20'
            : state.url
            ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/30 dark:bg-emerald-950/20'
            : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center text-[#00B53F] shrink-0">
              {icon}
            </span>
            <div className="min-w-0">
              <div className="text-xs font-bold text-zinc-950 dark:text-white truncate">
                {title}
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-tight">
                {hint}
              </div>
            </div>
          </div>

          {state.analyzing ? (
            <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 shrink-0">
              Checking focus...
            </span>
          ) : state.url && !state.error ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#00B53F] shrink-0">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>
                {state.sharpnessScore
                  ? `Sharp (${state.sharpnessScore})`
                  : 'Uploaded'}
              </span>
            </span>
          ) : null}
        </div>

        {state.url ? (
          <div className="relative aspect-[16/10] rounded-xl overflow-hidden bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
            <img
              src={state.url}
              alt={title}
              className={`w-full h-full ${
                slot === 'passport' ? 'object-cover object-top' : 'object-cover'
              }`}
            />
            {state.sizeKb && (
              <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-black/70 text-[10px] font-mono text-white">
                {state.sizeKb} KB
              </span>
            )}
          </div>
        ) : (
          <div className="aspect-[16/10] rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 flex flex-col items-center justify-center text-center px-3 bg-white/70 dark:bg-zinc-900/60">
            <Camera className="w-5 h-5 text-zinc-400 mb-1" />
            <span className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
              No photo yet · Must be sharp &amp; glare-free
            </span>
          </div>
        )}

        {state.error && (
          <div className="flex items-start gap-1.5 text-[11px] text-red-700 dark:text-red-300 bg-red-100/70 dark:bg-red-950/50 px-2.5 py-2 rounded-lg">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>{state.error}</span>
          </div>
        )}

        <input
          ref={(el) => {
            fileInputRefs.current[camKey] = el;
          }}
          type="file"
          accept="image/*"
          capture={captureMode}
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            handlePhotoSelected(slot, kind, f);
          }}
        />
        <input
          ref={(el) => {
            fileInputRefs.current[fileKey] = el;
          }}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            handlePhotoSelected(slot, kind, f);
          }}
        />

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={state.analyzing}
            onClick={() => fileInputRefs.current[camKey]?.click()}
            className="py-2 px-2.5 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-90 disabled:opacity-50 transition cursor-pointer"
          >
            {state.url ? <RotateCcw className="w-3.5 h-3.5" /> : <Camera className="w-3.5 h-3.5" />}
            <span>{state.url ? 'Retake' : 'Camera'}</span>
          </button>
          <button
            type="button"
            disabled={state.analyzing}
            onClick={() => fileInputRefs.current[fileKey]?.click()}
            className="py-2 px-2.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 hover:border-[#00B53F] disabled:opacity-50 transition cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Choose File</span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-7 animate-fade-in space-y-5">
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
              Verified Ozara Rider Onboarding
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-md mx-auto leading-relaxed">
              Every rider must verify their identity with clear front &amp; back National ID photos,
              a passport portrait, backup phone contact, and live GPS location before taking trips.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAuth}
            className="bg-[#00B53F] hover:bg-[#009b35] text-white px-6 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer"
          >
            Sign in to Register
          </button>
        </div>
      ) : loading ? (
        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800">
          <OzaraLoader variant="section" size="sm" />
        </div>
      ) : (
        <>
          {/* Existing Rider Status Banner */}
          {existingRider && (
            <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-5 space-y-4">
              {existingRider.verificationStatus === 'pending' && (
                <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-4 flex items-start gap-3">
                  <Clock className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="text-xs font-bold text-amber-900 dark:text-amber-200">
                      Pending Admin Verification
                    </div>
                    <p className="text-[11px] text-amber-800/90 dark:text-amber-300/90 leading-relaxed">
                      Your Front ID, Back ID, Passport photo, and phone numbers have been sent to
                      Ozara Admin for review. You cannot go online or accept trips until approved.
                    </p>
                  </div>
                </div>
              )}

              {existingRider.verificationStatus === 'rejected' && (
                <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 p-4 flex items-start gap-3">
                  <ShieldAlert className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="text-xs font-bold text-red-900 dark:text-red-200">
                      Verification Rejected — Action Required
                    </div>
                    <p className="text-[11px] text-red-800 dark:text-red-300 leading-relaxed">
                      {existingRider.rejectionReason ||
                        'Your KYC documents did not pass verification. Please retake crisp, unblurred photos below and resubmit.'}
                    </p>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  {existingRider.passportPhotoUrl ? (
                    <img
                      src={existingRider.passportPhotoUrl}
                      alt={existingRider.fullName}
                      className="w-12 h-12 rounded-xl object-cover object-top border border-zinc-200 dark:border-zinc-700 shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-xl bg-[#00B53F] text-white flex items-center justify-center shrink-0">
                      {renderVehicleIcon(existingRider.vehicleType)}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h1 className="font-display text-base font-bold text-zinc-950 dark:text-white truncate">
                        {existingRider.fullName}
                      </h1>
                      {existingRider.verificationStatus === 'approved' ? (
                        <ShieldCheck className="w-4 h-4 text-[#00B53F] shrink-0" />
                      ) : existingRider.verificationStatus === 'rejected' ? (
                        <ShieldAlert className="w-4 h-4 text-red-500 shrink-0" />
                      ) : (
                        <Clock className="w-4 h-4 text-amber-500 shrink-0" />
                      )}
                    </div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 font-mono">
                      {existingRider.vehicleType} · {existingRider.plateNumber} · NIN{' '}
                      {existingRider.ninNumber || 'Pending'}
                    </p>
                  </div>
                </div>

                {existingRider.verificationStatus === 'approved' && (
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                      {existingRider.isAvailable ? 'Online · GPS Live' : 'Offline'}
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
                  className="w-full py-2.5 px-4 rounded-xl bg-zinc-50 dark:bg-zinc-950 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 border border-zinc-200 dark:border-zinc-800 flex items-center justify-between text-xs font-semibold text-zinc-900 dark:text-white transition cursor-pointer"
                >
                  <span>Open Live Dispatch Map &amp; Active Jobs</span>
                  <ChevronRight className="w-4 h-4 text-[#00B53F]" />
                </button>
              )}
            </div>
          )}

          {/* Strict KYC Registration / Resubmission Form */}
          <form
            onSubmit={handleSubmit}
            className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-zinc-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-bold text-zinc-950 dark:text-white">
                  {existingRider
                    ? 'Identity & KYC Verification Details'
                    : 'Strict Rider KYC Registration'}
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  All photos are automatically checked for blur &amp; sent to Admin for approval.
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#00B53F]">
                <ShieldCheck className="w-4 h-4" />
                <span>Anti-Blur Protected</span>
              </span>
            </div>

            <div className="p-5 space-y-5">
              {errorMsg && (
                <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-xs px-3.5 py-2.5 rounded-xl flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Identity & Dual Phone Accountability */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                    Full Name (as on National ID) *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Kato Brian Ssemakula"
                    className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]/25 focus:border-[#00B53F] transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                    National ID / NIN Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={ninNumber}
                    onChange={(e) => setNinNumber(e.target.value.toUpperCase())}
                    placeholder="e.g. CM94052104ABCD"
                    className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm font-mono uppercase text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]/25 focus:border-[#00B53F] transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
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
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                    Secondary / Emergency Phone *
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      required
                      value={secondaryPhone}
                      onChange={(e) => setSecondaryPhone(e.target.value)}
                      placeholder="+256 7XX XXXXXX (Next of kin / backup)"
                      className="w-full pl-9 pr-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm font-mono text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]/25 focus:border-[#00B53F] transition"
                    />
                  </div>
                </div>
              </div>

              {/* Mandatory Unblurred KYC Photos */}
              <div className="space-y-2.5">
                <div>
                  <div className="text-xs font-bold text-zinc-950 dark:text-white">
                    Required KYC Verification Photos (No Blur) *
                  </div>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Blurry, dark, or unreadable photos are rejected automatically before submission.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                  {renderKycSlot(
                    'idFront',
                    'id',
                    'National ID — Front',
                    'Face & full ID details readable',
                    'environment',
                    <IdCard className="w-4 h-4" />
                  )}
                  {renderKycSlot(
                    'idBack',
                    'id',
                    'National ID — Back',
                    'Barcode & serial crisp & visible',
                    'environment',
                    <IdCard className="w-4 h-4" />
                  )}
                  {renderKycSlot(
                    'passport',
                    'passport',
                    'Passport Portrait Photo',
                    'Clear full face in good lighting',
                    'user',
                    <UserCheck className="w-4 h-4" />
                  )}
                </div>
              </div>

              {/* Vehicle Type & Plate */}
              <div className="space-y-3">
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">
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
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                    Number Plate {vehicleType === 'Bicycle' ? '(Optional)' : '*'}
                  </label>
                  <input
                    type="text"
                    required={vehicleType !== 'Bicycle'}
                    value={plateNumber}
                    onChange={(e) => setPlateNumber(e.target.value.toUpperCase())}
                    placeholder="e.g. UEX 482K"
                    className="w-full sm:max-w-xs px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm font-mono uppercase text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]/25 focus:border-[#00B53F] transition"
                  />
                </div>
              </div>

              {/* Mandatory Accountability & Everywhere Location Consent */}
              <label className="flex items-start gap-3 p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentChecked}
                  onChange={(e) => setConsentChecked(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-[#00B53F] rounded shrink-0"
                />
                <span className="text-[11px] text-zinc-600 dark:text-zinc-300 leading-relaxed">
                  <strong className="text-zinc-950 dark:text-white inline-flex items-center gap-1 mr-1">
                    <MapPin className="w-3 h-3 text-[#00B53F]" />
                    Location &amp; Identity Indemnity Consent:
                  </strong>
                  I confirm all submitted ID &amp; passport photos belong to me and consent to Ozara
                  Express continuously tracking and displaying my live GPS location across every
                  screen of the app whenever I am online for safety and accountability.
                </span>
              </label>

              {existingRider?.verificationStatus === 'approved' && (
                <p className="text-[11px] text-amber-600 dark:text-amber-400">
                  Note: Updating your ID photos, phone numbers, or vehicle plate will require a quick
                  Admin re-verification before you can go back online.
                </p>
              )}

              <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-end gap-2">
                <button
                  type="submit"
                  disabled={
                    saving ||
                    kycPhotos.idFront.analyzing ||
                    kycPhotos.idBack.analyzing ||
                    kycPhotos.passport.analyzing
                  }
                  className="bg-[#00B53F] hover:bg-[#009b35] disabled:opacity-50 text-white px-6 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>
                    {saving
                      ? 'Submitting KYC...'
                      : existingRider
                      ? 'Submit Updated KYC for Approval'
                      : 'Submit Rider KYC for Admin Approval'}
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
