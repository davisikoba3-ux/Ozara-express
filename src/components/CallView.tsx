import React, { useEffect, useRef, useState } from 'react';
import {
  Phone,
  PhoneCall,
  PhoneOff,
  Mic,
  MicOff,
  Video,
  VideoOff,
  Copy,
  Check,
  ArrowLeft,
  Share2,
  MapPin,
} from 'lucide-react';
import { Listing } from '../types';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { formatLastSeen, formatProductSpent } from '../utils/presence';
import { playNotificationSound } from '../utils/sound';
import {
  collection,
  doc,
  setDoc,
  getDoc,
  updateDoc,
  addDoc,
  onSnapshot,
  query,
  where,
  limit,
} from 'firebase/firestore';

interface CallViewProps {
  listing: Listing;
  callerName: string;
  initialCallId?: string | null;
  onBack: () => void;
}

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
  ],
};

export const CallView: React.FC<CallViewProps> = ({
  listing,
  callerName,
  initialCallId = null,
  onBack,
}) => {
  const [callId, setCallId] = useState<string>('');
  const [joinCodeInput, setJoinCodeInput] = useState<string>(initialCallId || '');
  const [activeRingingCall, setActiveRingingCall] = useState<{
    id: string;
    callerName: string;
  } | null>(null);
  const [status, setStatus] = useState<'idle' | 'calling' | 'connected' | 'ended'>('idle');
  const [isMuted, setIsMuted] = useState(false);
  const [videoEnabled, setVideoEnabled] = useState(false);
  const [cameraOn, setCameraOn] = useState(true);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [durationSec, setDurationSec] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [audioLevel, setAudioLevel] = useState(0);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const unsubRef = useRef<Array<() => void>>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const activeCallIdRef = useRef<string>('');
  const notifiedRingIdRef = useRef<string | null>(null);

  const presence = formatLastSeen(listing.sellerLastSeen, listing.seller.isVerified);
  const spentLabel = formatProductSpent(listing.productAge, listing.condition);

  const cleanupCall = async (markEnded = true) => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    unsubRef.current.forEach((fn) => fn());
    unsubRef.current = [];

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }

    const idToEnd = activeCallIdRef.current;
    if (markEnded && idToEnd) {
      activeCallIdRef.current = '';
      try {
        await updateDoc(doc(db, 'calls', idToEnd), { status: 'ended' });
      } catch {
        // ignore if already ended or unreachable
      }
    }
  };

  // Listen for any incoming ringing call for this product
  useEffect(() => {
    const callsQuery = query(
      collection(db, 'calls'),
      where('listingId', '==', listing.id),
      where('status', '==', 'ringing'),
      limit(1)
    );
    const unsub = onSnapshot(
      callsQuery,
      (snap) => {
        if (!snap.empty && status === 'idle') {
          const docSnap = snap.docs[0];
          const data = docSnap.data();
          setActiveRingingCall({
            id: docSnap.id,
            callerName: typeof data.callerName === 'string' ? data.callerName : 'Buyer',
          });
          if (notifiedRingIdRef.current !== docSnap.id) {
            notifiedRingIdRef.current = docSnap.id;
            playNotificationSound();
          }
        } else {
          setActiveRingingCall(null);
        }
      },
      () => {}
    );
    return () => unsub();
  }, [listing.id, status]);

  // Call timer
  useEffect(() => {
    if (status !== 'calling' && status !== 'connected') {
      setDurationSec(0);
      return;
    }
    const interval = setInterval(() => {
      setDurationSec((s) => s + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [status]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cleanupCall(true);
    };
  }, []);

  const setupAudioMeter = (stream: MediaStream) => {
    try {
      const AudioContextClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const audioCtx = new AudioContextClass();
      audioCtxRef.current = audioCtx;
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 64;
      const source = audioCtx.createMediaStreamSource(stream);
      source.connect(analyser);
      const dataArray = new Uint8Array(analyser.frequencyBinCount);

      const tick = () => {
        analyser.getByteFrequencyData(dataArray);
        const avg = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
        setAudioLevel(Math.min(100, Math.round((avg / 128) * 100)));
        animFrameRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      // Audio meter optional
    }
  };

  const acquireMedia = async (withVideo: boolean) => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('UNSUPPORTED_MEDIA');
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: withVideo,
    });
    localStreamRef.current = stream;
    if (localVideoRef.current && withVideo) {
      localVideoRef.current.srcObject = stream;
    }
    setupAudioMeter(stream);
    return stream;
  };

  const createPeerConnection = () => {
    const pc = new RTCPeerConnection(ICE_SERVERS);
    const remoteStream = new MediaStream();
    remoteStreamRef.current = remoteStream;

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current!);
      });
    }

    pc.ontrack = (event) => {
      event.streams[0].getTracks().forEach((track) => {
        remoteStream.addTrack(track);
      });
      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = remoteStream;
      }
      if (remoteAudioRef.current) {
        remoteAudioRef.current.srcObject = remoteStream;
      }
      setStatus('connected');
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') {
        setStatus('connected');
        playNotificationSound();
      } else if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        setStatus('ended');
      }
    };

    pcRef.current = pc;
    return pc;
  };

  const handleStartCall = async (withVideo = false) => {
    setErrorMsg(null);
    setVideoEnabled(withVideo);
    setCameraOn(withVideo);
    setIsMuted(false);

    try {
      await acquireMedia(withVideo);
      const pc = createPeerConnection();
      const newCallId = `call_${listing.id}_${Date.now()}`.replace(/[^a-zA-Z0-9_-]/g, '_');
      setCallId(newCallId);
      activeCallIdRef.current = newCallId;
      setStatus('calling');

      const callDocRef = doc(db, 'calls', newCallId);
      const offerCandidatesRef = collection(callDocRef, 'offerCandidates');
      const answerCandidatesRef = collection(callDocRef, 'answerCandidates');

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          addDoc(offerCandidatesRef, event.candidate.toJSON()).catch(() => {});
        }
      };

      const offerDescription = await pc.createOffer();
      await pc.setLocalDescription(offerDescription);

      await setDoc(callDocRef, {
        listingId: listing.id,
        listingTitle: listing.title.slice(0, 150),
        callerName: (callerName || 'Customer').slice(0, 100),
        status: 'ringing',
        createdAt: Date.now(),
        offer: {
          sdp: offerDescription.sdp,
          type: offerDescription.type,
        },
      });

      const unsubDoc = onSnapshot(
        callDocRef,
        (snapshot) => {
          const data = snapshot.data();
          if (!pc.currentRemoteDescription && data?.answer) {
            const answerDesc = new RTCSessionDescription(data.answer);
            pc.setRemoteDescription(answerDesc).catch(() => {});
            setStatus('connected');
            playNotificationSound();
          }
          if (data?.status === 'ended') {
            setStatus('ended');
          }
        },
        (err) => handleFirestoreError(err, OperationType.GET, `calls/${newCallId}`)
      );

      const unsubAns = onSnapshot(answerCandidatesRef, (snapshot) => {
        snapshot.docChanges().forEach((change) => {
          if (change.type === 'added') {
            const candidate = new RTCIceCandidate(change.doc.data());
            pc.addIceCandidate(candidate).catch(() => {});
          }
        });
      });

      unsubRef.current.push(unsubDoc, unsubAns);
    } catch (err) {
      await cleanupCall(false);
      const msg =
        err instanceof Error && err.message === 'UNSUPPORTED_MEDIA'
          ? 'Your browser does not support online calls here. Use Direct Phone Call above instead.'
          : 'Microphone/camera access was blocked. Allow permission in browser settings or call the phone number directly.';
      setErrorMsg(msg);
      setStatus('idle');
    }
  };

  const handleJoinCall = async (targetCallId: string, withVideo = false) => {
    const cleanId = targetCallId.trim();
    if (!cleanId) return;
    setErrorMsg(null);
    setVideoEnabled(withVideo);
    setCameraOn(withVideo);
    setIsMuted(false);

    try {
      const callDocRef = doc(db, 'calls', cleanId);
      const callSnap = await getDoc(callDocRef);
      if (!callSnap.exists()) {
        setErrorMsg('Call invite code was not found. Double-check the code or dial the phone number directly.');
        return;
      }

      const callData = callSnap.data();
      if (!callData?.offer || callData.status === 'ended') {
        setErrorMsg('This call has already ended.');
        return;
      }

      await acquireMedia(withVideo);
      const pc = createPeerConnection();
      setCallId(cleanId);
      activeCallIdRef.current = cleanId;
      setStatus('connected');

      const offerCandidatesRef = collection(callDocRef, 'offerCandidates');
      const answerCandidatesRef = collection(callDocRef, 'answerCandidates');

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          addDoc(answerCandidatesRef, event.candidate.toJSON()).catch(() => {});
        }
      };

      await pc.setRemoteDescription(new RTCSessionDescription(callData.offer));
      const answerDescription = await pc.createAnswer();
      await pc.setLocalDescription(answerDescription);

      await updateDoc(callDocRef, {
        status: 'connected',
        answer: {
          type: answerDescription.type,
          sdp: answerDescription.sdp,
        },
      });

      const unsubOfferCand = onSnapshot(offerCandidatesRef, (snapshot) => {
        snapshot.docChanges().forEach((change) => {
          if (change.type === 'added') {
            pc.addIceCandidate(new RTCIceCandidate(change.doc.data())).catch(() => {});
          }
        });
      });

      const unsubStatus = onSnapshot(callDocRef, (snap) => {
        if (snap.data()?.status === 'ended') {
          setStatus('ended');
        }
      });

      unsubRef.current.push(unsubOfferCand, unsubStatus);
    } catch {
      await cleanupCall(false);
      setErrorMsg('Unable to connect online call. Please allow microphone permission or use Direct Phone Call.');
      setStatus('idle');
    }
  };

  const toggleMute = () => {
    if (!localStreamRef.current) return;
    localStreamRef.current.getAudioTracks().forEach((track) => {
      track.enabled = isMuted;
    });
    setIsMuted(!isMuted);
  };

  const toggleVideo = () => {
    if (!localStreamRef.current) return;
    const videoTracks = localStreamRef.current.getVideoTracks();
    if (videoTracks.length > 0) {
      const next = !cameraOn;
      videoTracks.forEach((t) => {
        t.enabled = next;
      });
      setCameraOn(next);
    }
  };

  const handleHangupAndReset = async () => {
    await cleanupCall(true);
    setCallId('');
    setStatus('idle');
  };

  const handleExit = async () => {
    await cleanupCall(true);
    onBack();
  };

  const shareInviteLink = () => {
    if (!callId) return;
    const inviteUrl = `${window.location.origin}/?ad=${encodeURIComponent(listing.id)}&call=${encodeURIComponent(callId)}`;
    if (navigator.share) {
      navigator
        .share({
          title: `Ozara Call: ${listing.title}`,
          text: `Tap to join our voice/video call about "${listing.title}"`,
          url: inviteUrl,
        })
        .catch(() => {});
      return;
    }
    navigator.clipboard?.writeText(inviteUrl).then(() => {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    });
  };

  const copyCallCode = () => {
    if (!callId) return;
    navigator.clipboard?.writeText(callId).then(() => {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    });
  };

  const formatTimer = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-6 sm:py-8 animate-fade-in">
      <div className="mb-4">
        <button
          type="button"
          onClick={handleExit}
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-zinc-700 dark:text-zinc-200 hover:text-[#00B53F] transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Listing</span>
        </button>
      </div>

      <div className="bg-white dark:bg-zinc-900 rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800 shadow-sm">
        {/* Clean Header */}
        <div className="px-5 py-4 bg-zinc-50 dark:bg-zinc-950/60 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <PhoneCall className="w-4 h-4 text-[#00B53F]" />
            <span className="font-display text-sm font-bold text-zinc-950 dark:text-white">
              Voice & Video Call
            </span>
          </div>
          <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
            {presence.label}
          </span>
        </div>

        <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />

        <div className="p-5 sm:p-6 space-y-5">
          {/* Seller & Listing Summary Strip */}
          <div className="flex items-center gap-3 p-3 bg-zinc-50 dark:bg-zinc-950/70 rounded-xl border border-zinc-200/80 dark:border-zinc-800">
            <img
              src={listing.imageUrl}
              alt={listing.title}
              referrerPolicy="no-referrer"
              className="w-12 h-12 rounded-lg object-cover shrink-0 bg-zinc-200 dark:bg-zinc-800"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <p className="text-xs font-bold text-zinc-950 dark:text-white truncate">
                  {listing.seller.name}
                </p>
                {presence.isOnline && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#00B53F] shrink-0" aria-hidden="true" />
                )}
              </div>
              <p className="text-[11px] text-zinc-600 dark:text-zinc-300 truncate mt-0.5">
                {listing.title}
              </p>
              <p className="text-[10px] text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5 mt-0.5 truncate">
                <MapPin className="w-3 h-3 text-[#00B53F] shrink-0" />
                <span>
                  {listing.district} · {spentLabel} · {listing.createdAt}
                </span>
              </p>
            </div>
          </div>

          {errorMsg && (
            <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300 text-xs p-3.5 rounded-xl leading-relaxed">
              {errorMsg}
            </div>
          )}

          {status === 'idle' ? (
            <div className="space-y-5">
              {/* Incoming Ringing Call Prompt */}
              {activeRingingCall && (
                <div className="bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-xl p-4 text-center space-y-2.5">
                  <p className="text-xs font-bold text-[#00B53F]">
                    Incoming online call from {activeRingingCall.callerName}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleJoinCall(activeRingingCall.id, false)}
                      className="bg-[#00B53F] hover:bg-[#009b35] text-white py-2.5 rounded-xl font-semibold text-xs transition cursor-pointer"
                    >
                      Answer Audio
                    </button>
                    <button
                      type="button"
                      onClick={() => handleJoinCall(activeRingingCall.id, true)}
                      className="bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 py-2.5 rounded-xl font-semibold text-xs transition cursor-pointer"
                    >
                      Answer Video
                    </button>
                  </div>
                </div>
              )}

              {/* 1. Direct Cellular Carrier Call */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                    Direct Phone Call
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(listing.seller.phone);
                      setCopiedPhone(true);
                      setTimeout(() => setCopiedPhone(false), 2000);
                    }}
                    className="text-[11px] font-semibold text-[#00B53F] hover:underline cursor-pointer"
                  >
                    {copiedPhone ? 'Copied!' : 'Copy number'}
                  </button>
                </div>

                <a
                  href={`tel:${listing.seller.phone.replace(/\s+/g, '')}`}
                  className="w-full bg-zinc-950 dark:bg-white hover:bg-zinc-800 dark:hover:bg-zinc-100 text-white dark:text-zinc-950 py-3 px-4 rounded-xl font-semibold text-xs flex items-center justify-between transition"
                >
                  <span className="flex items-center gap-2 font-mono tabular-nums">
                    <Phone className="w-4 h-4 text-[#00B53F]" />
                    <span>{listing.seller.phone}</span>
                  </span>
                  <span className="text-[#00B53F] font-semibold">Dial Now</span>
                </a>

                {listing.seller.whatsapp &&
                  listing.seller.whatsapp.replace(/\s+/g, '') !==
                    listing.seller.phone.replace(/\s+/g, '') && (
                    <a
                      href={`tel:${listing.seller.whatsapp.replace(/\s+/g, '')}`}
                      className="w-full bg-zinc-50 dark:bg-zinc-950 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-900 dark:text-white border border-zinc-200 dark:border-zinc-800 py-2.5 px-4 rounded-xl font-medium text-xs flex items-center justify-between transition"
                    >
                      <span className="flex items-center gap-2 font-mono tabular-nums">
                        <Phone className="w-3.5 h-3.5 text-[#00B53F]" />
                        <span>Alt: {listing.seller.whatsapp}</span>
                      </span>
                      <span className="text-[#00B53F] font-semibold">Dial</span>
                    </a>
                  )}
              </div>

              {/* 2. Browser Voice / Video Room */}
              <div className="pt-4 border-t border-zinc-100 dark:border-zinc-800 space-y-3">
                <div>
                  <h3 className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Online Browser Call Room
                  </h3>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Start a free live room and share the invite link with {listing.seller.name}.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleStartCall(false)}
                    className="bg-[#00B53F] hover:bg-[#009b35] text-white py-3 px-3 rounded-xl font-semibold text-xs flex items-center justify-center gap-2 transition cursor-pointer"
                  >
                    <Phone className="w-4 h-4" />
                    <span>Start Voice Call</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStartCall(true)}
                    className="bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-950 dark:text-white py-3 px-3 rounded-xl font-semibold text-xs flex items-center justify-center gap-2 transition cursor-pointer"
                  >
                    <Video className="w-4 h-4 text-[#00B53F]" />
                    <span>Start Video Call</span>
                  </button>
                </div>

                <div className="pt-2">
                  <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
                    Join an existing call code
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={joinCodeInput}
                      onChange={(e) => setJoinCodeInput(e.target.value)}
                      placeholder="Paste invite code..."
                      className="flex-1 px-3 py-2 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs text-zinc-900 dark:text-white focus:outline-none focus:border-[#00B53F]"
                    />
                    <button
                      type="button"
                      onClick={() => handleJoinCall(joinCodeInput, false)}
                      disabled={!joinCodeInput.trim()}
                      className="bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 disabled:opacity-40 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer"
                    >
                      Join Audio
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center text-center">
              {videoEnabled && (
                <div className="relative w-full aspect-video bg-zinc-950 rounded-xl overflow-hidden mb-4 border border-zinc-800">
                  <video
                    ref={remoteVideoRef}
                    autoPlay
                    playsInline
                    className="w-full h-full object-cover"
                  />
                  <video
                    ref={localVideoRef}
                    autoPlay
                    muted
                    playsInline
                    className="absolute bottom-2 right-2 w-24 h-16 rounded-lg object-cover border border-white/60 shadow-md bg-black"
                  />
                </div>
              )}

              {!videoEnabled && (
                <div className="w-20 h-20 rounded-full bg-emerald-50 dark:bg-emerald-950 text-[#00B53F] font-display font-bold text-2xl flex items-center justify-center mb-3 relative border border-emerald-200 dark:border-emerald-800">
                  {listing.seller.name.charAt(0).toUpperCase()}
                  {status === 'calling' && (
                    <span className="absolute inset-0 rounded-full border-2 border-[#00B53F] animate-ping opacity-35" />
                  )}
                </div>
              )}

              <p className="text-sm font-bold text-zinc-950 dark:text-white">
                {status === 'calling'
                  ? 'Waiting for seller to join...'
                  : status === 'connected'
                  ? 'Connected · Live Call'
                  : 'Call Ended'}
              </p>
              <p className="text-xs text-[#00B53F] font-mono tabular-nums font-bold mt-1">
                {formatTimer(durationSec)}
              </p>

              {/* Microphone Activity Meter */}
              <div className="w-full max-w-[200px] h-1.5 bg-zinc-200 dark:bg-zinc-800 rounded-full overflow-hidden mt-3">
                <div
                  className="h-full bg-[#00B53F] transition-all duration-100"
                  style={{ width: `${isMuted ? 0 : audioLevel}%` }}
                />
              </div>

              {callId && status !== 'ended' && (
                <div className="mt-4 w-full bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl p-3 space-y-2 text-left">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono text-zinc-600 dark:text-zinc-300 truncate">
                      {callId}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={copyCallCode}
                        className="text-[11px] font-semibold text-[#00B53F] inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedCode ? 'Copied' : 'Copy Code'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={shareInviteLink}
                        className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 inline-flex items-center gap-1 hover:text-[#00B53F] cursor-pointer"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>Share Link</span>
                      </button>
                    </div>
                  </div>
                  {status === 'calling' && (
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      Share this call link or code with {listing.seller.name} via chat or SMS so they can join right away.
                    </p>
                  )}
                </div>
              )}

              {/* Call Controls */}
              <div className="flex items-center justify-center gap-3.5 mt-6">
                {status !== 'ended' ? (
                  <>
                    <button
                      type="button"
                      onClick={toggleMute}
                      className={`w-12 h-12 rounded-full flex items-center justify-center transition cursor-pointer ${
                        isMuted
                          ? 'bg-amber-500 text-white'
                          : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-700'
                      }`}
                      title={isMuted ? 'Unmute microphone' : 'Mute microphone'}
                    >
                      {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                    </button>

                    {videoEnabled && (
                      <button
                        type="button"
                        onClick={toggleVideo}
                        className={`w-12 h-12 rounded-full flex items-center justify-center transition cursor-pointer ${
                          !cameraOn
                            ? 'bg-amber-500 text-white'
                            : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-700'
                        }`}
                        title={cameraOn ? 'Turn off camera' : 'Turn on camera'}
                      >
                        {cameraOn ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleHangupAndReset}
                      className="w-12 h-12 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center shadow-sm transition cursor-pointer"
                      title="End Call"
                    >
                      <PhoneOff className="w-5 h-5" />
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={handleHangupAndReset}
                    className="bg-[#00B53F] hover:bg-[#009b35] text-white px-5 py-2.5 rounded-xl font-semibold text-xs transition cursor-pointer"
                  >
                    Return to Call Options
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
