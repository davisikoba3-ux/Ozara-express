import React, { useState } from 'react';
import { OzaraLogo } from './OzaraLogo';
import { ArrowLeft, Mail, Lock, Phone, User, ShieldCheck } from 'lucide-react';
import { auth, db, googleProvider } from '../firebase';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  User as FirebaseUser,
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { normalizePhoneInput, validatePhoneNumber } from '../utils/phone';

export interface SignupContactPayload {
  displayName: string;
  phone: string;
  whatsapp: string;
}

interface AuthViewProps {
  detectedCountry: string;
  detectedCity: string;
  onBack: () => void;
  onOpenTerms?: () => void;
  onSuccess: (email: string, contact?: SignupContactPayload) => void;
}

export const AuthView: React.FC<AuthViewProps> = ({
  detectedCountry,
  detectedCity,
  onBack,
  onOpenTerms,
  onSuccess,
}) => {
  const [isSignUp, setIsSignUp] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [pendingGoogleUser, setPendingGoogleUser] = useState<FirebaseUser | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const saveSignupContactToProfile = async (
    user: FirebaseUser,
    contact: SignupContactPayload,
    existingSavedIds: string[] = [],
    existingCountry?: string,
    existingDistrict?: string,
    existingExperience?: string
  ) => {
    const prefs = {
      displayName: contact.displayName.slice(0, 100),
      phone: normalizePhoneInput(contact.phone).slice(0, 40),
      whatsapp: normalizePhoneInput(contact.whatsapp).slice(0, 40),
      country: (existingCountry || detectedCountry || 'Uganda').slice(0, 60),
      district: (existingDistrict || detectedCity || 'Kampala').slice(0, 50),
      experience: (existingExperience || 'New Member').slice(0, 50),
    };

    try {
      localStorage.setItem(`ozara_profile_prefs_${user.uid}`, JSON.stringify(prefs));
      sessionStorage.setItem(`ozara_profile_synced_${user.uid}`, 'true');
    } catch {
      // ignore storage quota errors
    }

    await setDoc(doc(db, 'users', user.uid), {
      ...prefs,
      savedIds: existingSavedIds.slice(0, 200),
      updatedAt: Date.now(),
    });

    return prefs;
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const user = result.user;

      // Check once if this Google account already has a valid phone number on file
      const userSnap = await getDoc(doc(db, 'users', user.uid));
      const existingData = userSnap.exists() ? userSnap.data() : null;
      const existingPhone = typeof existingData?.phone === 'string' ? existingData.phone : '';

      if (existingPhone && validatePhoneNumber(existingPhone, true) === null) {
        try {
          sessionStorage.setItem(`ozara_profile_synced_${user.uid}`, 'true');
        } catch {
          // ignore
        }
        onSuccess(user.email || user.displayName || 'Google User', {
          displayName:
            typeof existingData?.displayName === 'string' && existingData.displayName
              ? existingData.displayName
              : user.displayName || '',
          phone: existingPhone,
          whatsapp: typeof existingData?.whatsapp === 'string' ? existingData.whatsapp : '',
        });
        return;
      }

      // New or phone-less Google user: require uploading a valid phone number to finish signup
      setDisplayName(
        (typeof existingData?.displayName === 'string' && existingData.displayName) ||
          user.displayName ||
          ''
      );
      setPendingGoogleUser(user);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-blocked') {
        setError('Pop-up was blocked by your browser. Please allow pop-ups for this site and try again.');
      } else if (code === 'auth/popup-closed-by-user') {
        setError('Google Sign-In pop-up was closed before completing sign-in.');
      } else if (code === 'auth/unauthorized-domain') {
        setError(
          `This domain (${window.location.hostname}) is not authorized in Firebase Console > Authentication > Settings > Authorized domains.`
        );
      } else {
        const msg = err instanceof Error ? err.message : 'Google Sign-In failed.';
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteGooglePhone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingGoogleUser) return;
    setError('');

    const phoneErr = validatePhoneNumber(phone, true);
    if (phoneErr) {
      setError(phoneErr);
      return;
    }
    const altErr = validatePhoneNumber(whatsapp, false);
    if (altErr) {
      setError(`Alternate number: ${altErr}`);
      return;
    }

    setLoading(true);
    try {
      const contact: SignupContactPayload = {
        displayName:
          displayName.trim() ||
          pendingGoogleUser.displayName ||
          (pendingGoogleUser.email ? pendingGoogleUser.email.split('@')[0] : 'Ozara Member'),
        phone: normalizePhoneInput(phone),
        whatsapp: normalizePhoneInput(whatsapp),
      };
      await saveSignupContactToProfile(pendingGoogleUser, contact);
      onSuccess(
        pendingGoogleUser.email || pendingGoogleUser.displayName || 'Google User',
        contact
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not save your phone number.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (isSignUp) {
      const phoneErr = validatePhoneNumber(phone, true);
      if (phoneErr) {
        setError(phoneErr);
        return;
      }
      const altErr = validatePhoneNumber(whatsapp, false);
      if (altErr) {
        setError(`Alternate number: ${altErr}`);
        return;
      }
    }

    setLoading(true);

    try {
      if (isSignUp) {
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        const contact: SignupContactPayload = {
          displayName: displayName.trim() || email.split('@')[0],
          phone: normalizePhoneInput(phone),
          whatsapp: normalizePhoneInput(whatsapp),
        };
        await saveSignupContactToProfile(cred.user, contact);
        onSuccess(email, contact);
      } else {
        await signInWithEmailAndPassword(auth, email, password);
        onSuccess(email);
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setError('Email/password sign-in is not enabled yet. Please use "Continue with Google" above.');
      } else {
        const msg = err instanceof Error ? err.message : 'Authentication failed. Please check your credentials.';
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  if (pendingGoogleUser) {
    return (
      <div className="max-w-md mx-auto px-4 py-8 animate-fade-in">
        <div className="bg-white dark:bg-gray-900 rounded-2xl overflow-hidden shadow-2xs border border-gray-200 dark:border-gray-800 p-6">
          <div className="flex items-center gap-2.5 mb-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-[#00B53F] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-gray-900 dark:text-white">
                Add Your Phone Number
              </h1>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Every Ozara Express member must upload a valid phone number
              </p>
            </div>
          </div>

          {error && (
            <div className="bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs p-3 rounded-xl mb-4 leading-relaxed">
              {error}
            </div>
          )}

          <form onSubmit={handleCompleteGooglePhone} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase mb-1">
                Display / Shop Name
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                  <User className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  maxLength={100}
                  placeholder="Your name or business"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase mb-1">
                Valid Phone Number *
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#00B53F]">
                  <Phone className="w-4 h-4" />
                </div>
                <input
                  type="tel"
                  required
                  maxLength={40}
                  placeholder="+256 747 943247"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]"
                />
              </div>
              <p className="text-[11px] text-gray-400 mt-1">
                Include country code or 10-digit local number (9–15 digits).
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase mb-1">
                Alt / WhatsApp Number (Optional)
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                  <Phone className="w-4 h-4" />
                </div>
                <input
                  type="tel"
                  maxLength={40}
                  placeholder="Optional second number"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#00B53F] hover:bg-[#009b35] text-white py-3 rounded-xl font-bold text-sm shadow-sm transition disabled:opacity-50"
            >
              {loading ? 'Saving...' : 'Save Phone & Continue'}
            </button>
            {onOpenTerms && (
              <p className="text-[11px] text-center text-gray-500 dark:text-gray-400">
                By continuing, you agree to our{' '}
                <button
                  type="button"
                  onClick={onOpenTerms}
                  className="text-[#00B53F] font-semibold hover:underline cursor-pointer"
                >
                  Terms & Conditions
                </button>
                .
              </p>
            )}
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 py-8 animate-fade-in">
      <div className="mb-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-bold text-gray-700 dark:text-gray-200 hover:text-[#00B53F] transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>
      </div>

      <div className="bg-white dark:bg-gray-900 rounded-2xl overflow-hidden shadow-2xs border border-gray-200 dark:border-gray-800 p-6">
        <div className="mb-5">
          <div className="mb-3">
            <OzaraLogo className="h-7 sm:h-8" />
          </div>
          <h1 className="text-lg font-bold text-gray-900 dark:text-white">
            {isSignUp ? 'Create Ozara Express Account' : 'Sign In to Ozara Express'}
          </h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            {isSignUp
              ? 'Upload a valid phone number so buyers & sellers can reach you'
              : 'Buy & sell safely across Uganda'}
          </p>
        </div>

        {error && (
          <div className="bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs p-3 rounded-xl mb-4 leading-relaxed">
            {error}
          </div>
        )}

        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={loading}
          className="w-full bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-800 dark:text-gray-100 border border-gray-300 dark:border-gray-700 py-2.5 px-4 rounded-xl font-bold text-sm shadow-2xs transition flex items-center justify-center gap-2.5 disabled:opacity-50"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
            />
          </svg>
          <span>Continue with Google</span>
        </button>

        <div className="my-4 flex items-center gap-3">
          <div className="h-px bg-gray-200 dark:bg-gray-800 flex-1" />
          <span className="text-[11px] font-medium text-gray-400 uppercase">or with email</span>
          <div className="h-px bg-gray-200 dark:bg-gray-800 flex-1" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {isSignUp && (
            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase mb-1">
                Display / Shop Name
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                  <User className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  maxLength={100}
                  placeholder="e.g. Kampala Gadgets"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase mb-1">
              Email Address
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                <Mail className="w-4 h-4" />
              </div>
              <input
                type="email"
                required
                placeholder="yourname@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]"
              />
            </div>
          </div>

          {isSignUp && (
            <>
              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase mb-1">
                  Valid Phone Number *
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#00B53F]">
                    <Phone className="w-4 h-4" />
                  </div>
                  <input
                    type="tel"
                    required
                    maxLength={40}
                    placeholder="+256 747 943247"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]"
                  />
                </div>
                <p className="text-[11px] text-gray-400 mt-1">
                  Required during signup (9–15 digits, e.g. +256 747 943247).
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase mb-1">
                  Alt / WhatsApp Phone (Optional)
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                    <Phone className="w-4 h-4" />
                  </div>
                  <input
                    type="tel"
                    maxLength={40}
                    placeholder="Optional second phone number"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase mb-1">
              Password
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                <Lock className="w-4 h-4" />
              </div>
              <input
                type="password"
                required
                minLength={6}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#00B53F] hover:bg-[#009b35] text-white py-3 rounded-xl font-bold text-sm shadow-sm transition disabled:opacity-50"
          >
            {loading ? 'Processing...' : isSignUp ? 'Sign Up with Phone & Email' : 'Sign In with Email'}
          </button>
        </form>

        <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-800 text-center space-y-2.5">
          <button
            type="button"
            onClick={() => {
              setIsSignUp(!isSignUp);
              setError('');
            }}
            className="text-xs text-[#00B53F] font-semibold hover:underline"
          >
            {isSignUp ? 'Already have an account? Sign In' : "Don't have an account? Sign Up"}
          </button>
          {onOpenTerms && (
            <p className="text-[11px] text-gray-500 dark:text-gray-400">
              By using Ozara Express, you agree to the{' '}
              <button
                type="button"
                onClick={onOpenTerms}
                className="text-[#00B53F] font-semibold hover:underline cursor-pointer"
              >
                Terms & Conditions
              </button>
              .
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
