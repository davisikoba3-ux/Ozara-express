import React, { useEffect, useState } from 'react';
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
  MapPin,
} from 'lucide-react';
import {
  RiderProfile,
  RiderVehicleType,
  RiderVerificationStatus,
  UserProfilePrefs,
} from '../types';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { doc, onSnapshot, setDoc, updateDoc } from '../firebase';
import { formatUGX } from '../utils/format';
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
  const [vehicleType, setVehicleType] = useState<RiderVehicleType>('Boda Boda');
  const [plateNumber, setPlateNumber] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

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
          setVehicleType(profile.vehicleType);
          setPlateNumber(profile.plateNumber === 'N/A' ? '' : profile.plateNumber);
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userUid) {
      onOpenAuth();
      return;
    }
    setErrorMsg('');

    const cleanName = fullName.trim().slice(0, 100);
    const cleanPhone = normalizePhoneInput(phoneNumber).slice(0, 40);
    const cleanPlate = plateNumber.trim().toUpperCase().slice(0, 30);

    if (cleanName.length < 2) {
      setErrorMsg('Please enter your name.');
      return;
    }
    const phoneErr = validatePhoneNumber(cleanPhone, true);
    if (phoneErr) {
      setErrorMsg(`Phone number: ${phoneErr}`);
      return;
    }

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

    try {
      if (existingRider) {
        await updateDoc(doc(db, 'riders', userUid), {
          fullName: cleanName,
          phoneNumber: cleanPhone,
          vehicleType,
          plateNumber: plateFinal,
          verificationStatus: 'approved',
          rejectionReason: '',
          isAvailable: true,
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
          vehicleType,
          plateNumber: plateFinal,
          verificationStatus: 'approved',
          isAvailable: true,
          currentLat: gpsLat,
          currentLng: gpsLng,
          lastGpsAt: gpsTs,
          completedDeliveries: 0,
          totalEarned: 0,
          createdAt: now,
          updatedAt: now,
        });
      }

      // Immediately broadcast rider location with bike icon & name on every map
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

      onShowToast('Welcome! Your rider account is active — opening live map');
      onOpenJobs();
    } catch (err) {
      handleFirestoreError(
        err,
        existingRider ? OperationType.UPDATE : OperationType.CREATE,
        `riders/${userUid}`
      );
      setErrorMsg('Could not activate rider account. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickToggleAvailability = async () => {
    if (!userUid || !existingRider) return;
    const next = !existingRider.isAvailable;
    const now = Date.now();
    try {
      await updateDoc(doc(db, 'riders', userUid), {
        isAvailable: next,
        verificationStatus: 'approved',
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
            <Bike className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h1 className="font-display text-lg font-bold text-zinc-950 dark:text-white">
              Become a Rider
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Sign in and start riding instantly.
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
                  <div className="w-12 h-12 rounded-xl bg-[#00B53F] text-white flex items-center justify-center shrink-0">
                    {renderVehicleIcon(existingRider.vehicleType)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h1 className="font-display text-base font-bold text-zinc-950 dark:text-white truncate">
                        {existingRider.fullName}
                      </h1>
                      <ShieldCheck className="w-4 h-4 text-[#00B53F] shrink-0" />
                    </div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 font-mono">
                      {existingRider.vehicleType} · {existingRider.plateNumber || 'Ready'}
                    </p>
                  </div>
                </div>

                {existingRider.verificationStatus !== 'rejected' && (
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

              <button
                type="button"
                onClick={onOpenJobs}
                className="w-full py-2.5 px-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 hover:bg-emerald-100 dark:hover:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 flex items-center justify-between text-xs font-semibold text-zinc-900 dark:text-white transition cursor-pointer"
              >
                <span>Open Live Map &amp; Take Jobs</span>
                <ChevronRight className="w-4 h-4 text-[#00B53F]" />
              </button>
            </div>
          )}

          {/* Simple Instant Rider Registration Form — Zero ID Required */}
          <form
            onSubmit={handleSubmit}
            className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-zinc-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-bold text-zinc-950 dark:text-white">
                  {existingRider ? 'Rider Profile' : 'Rider Signup'}
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Name, phone, and ride details.
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#00B53F]">
                <MapPin className="w-3.5 h-3.5" />
                <span>Live</span>
              </span>
            </div>

            <div className="p-5 space-y-5">
              {errorMsg && (
                <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-xs px-3.5 py-2.5 rounded-xl flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                    Your Name *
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
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                    Phone Number *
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
              </div>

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
                    Number Plate (Optional)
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

              <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-end gap-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="bg-[#00B53F] hover:bg-[#009b35] disabled:opacity-50 text-white px-6 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>
                    {saving
                      ? 'Activating...'
                      : existingRider
                      ? 'Save & Open Live Map'
                      : 'Start Riding Now'}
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
