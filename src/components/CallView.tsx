import React, { useEffect, useRef, useState } from 'react';
import {
  Phone,
  PhoneOff,
  Mic,
  MicOff,
  Video,
  VideoOff,
  Copy,
  Check,
  ArrowLeft,
  Radio,
} from 'lucide-react';
import { Listing } from '../types';
import { db, handleFirestoreError, OperationType } from '../firebase';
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
  onBack,
}) => {
  const [callId, setCallId] = useState<string>('');
  const [joinCodeInput, setJoinCodeInput] = useState<string>('');
  const [activeRingingCallId, setActiveRingingCallId] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'calling' | 'connected' | 'ended'>('idle');
  const [isMuted, setIsMuted] = useState(false);
  const [videoEnabled, setVideoEnabled] = useState(false);
  const [copied, setCopied] = useState(false);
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
        // ignore if already ended or closed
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
          setActiveRingingCallId(snap.docs[0].id);
        } else {
          setActiveRingingCallId(null);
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
      } else if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed') {
        setStatus('ended');
      }
    };

    pcRef.current = pc;
    return pc;
  };

  const handleStartCall = async (withVideo = false) => {
    setErrorMsg(null);
    setVideoEnabled(withVideo);
    try {
      await acquireMedia(withVideo);
      const pc = createPeerConnection();
      const newCallId = `call_${listing.id}_${Date.now()}`;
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
        callerName: callerName || 'Customer',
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
    } catch {
      setErrorMsg('Please allow microphone or camera permission in your browser to start a call.');
      setStatus('idle');
    }
  };

  const handleJoinCall = async (targetCallId: string, withVideo = false) => {
    const cleanId = targetCallId.trim();
    if (!cleanId) return;
    setErrorMsg(null);
    setVideoEnabled(withVideo);

    try {
      const callDocRef = doc(db, 'calls', cleanId);
      const callSnap = await getDoc(callDocRef);
      if (!callSnap.exists()) {
        setErrorMsg('Call was not found. Please check the invite code and try again.');
        return;
      }

      const callData = callSnap.data();
      if (!callData?.offer) {
        setErrorMsg('This call has already ended or is not ready yet.');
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
      setErrorMsg('Unable to connect the call right now. Check microphone permission and try again.');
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
      videoTracks.forEach((t) => {
        t.enabled = !videoEnabled;
      });
      setVideoEnabled(!videoEnabled);
    }
  };

  const handleEndCall = async () => {
    await cleanupCall(true);
    setStatus('ended');
    onBack();
  };

  const copyCallCode = () => {
    if (!callId) return;
    navigator.clipboard.writeText(callId).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const formatTimer = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-6 animate-fade-in">
      {/* Top Back Bar */}
      <div className="mb-4">
        <button
          type="button"
          onClick={handleEndCall}
          className="inline-flex items-center gap-2 text-sm font-bold text-gray-700 dark:text-gray-200 hover:text-[#00B53F] transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Product</span>
        </button>
      </div>

      <div className="bg-white dark:bg-gray-900 rounded-2xl overflow-hidden shadow-sm border border-gray-200 dark:border-gray-800">
        {/* Header */}
        <div className="px-5 py-4 bg-gray-50 dark:bg-gray-800/80 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Radio className="w-4 h-4 text-[#00B53F] animate-pulse" />
            <span className="text-sm font-bold text-gray-900 dark:text-white">
              Direct Voice & Video Call
            </span>
          </div>
          <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400">
            Free Online Call
          </span>
        </div>

        <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />

        <div className="p-6">
          {/* Product Summary */}
          <div className="flex items-center gap-3 p-3 bg-gray-50 dark:bg-gray-800/70 rounded-xl border border-gray-200 dark:border-gray-700 mb-5">
            <img
              src={listing.imageUrl}
              alt={listing.title}
              className="w-12 h-12 rounded-lg object-cover shrink-0"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-gray-900 dark:text-white truncate">
                {listing.seller.name}
              </p>
              <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
                {listing.title}
              </p>
            </div>
          </div>

          {errorMsg && (
            <div className="bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs p-3 rounded-xl mb-4">
              {errorMsg}
            </div>
          )}

          {status === 'idle' ? (
            <div className="space-y-4">
              {activeRingingCallId && (
                <div className="bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-xl p-4 text-center">
                  <p className="text-xs font-bold text-[#00B53F] mb-2">
                    Someone is calling about this item!
                  </p>
                  <button
                    type="button"
                    onClick={() => handleJoinCall(activeRingingCallId, false)}
                    className="w-full bg-[#00B53F] hover:bg-[#009b35] text-white py-2.5 rounded-xl font-bold text-xs shadow-sm transition"
                  >
                    Answer Incoming Call
                  </button>
                </div>
              )}

              <p className="text-xs text-gray-600 dark:text-gray-400 text-center">
                Pick a phone number to call {listing.seller.name} directly, or start a free online call.
              </p>

              {/* Direct Owner Phone Call Options */}
              <div className="space-y-2">
                <a
                  href={`tel:${listing.seller.phone.replace(/\s+/g, '')}`}
                  className="w-full bg-gray-900 dark:bg-gray-800 hover:bg-black text-white py-3 px-4 rounded-xl font-bold text-xs flex items-center justify-between transition shadow-xs"
                >
                  <span className="flex items-center gap-2">
                    <Phone className="w-4 h-4 text-[#00B53F]" />
                    <span>Call Owner: {listing.seller.phone}</span>
                  </span>
                  <span className="bg-[#00B53F] text-white text-[10px] px-2 py-0.5 rounded">
                    Dial Now
                  </span>
                </a>
                {listing.seller.whatsapp &&
                  listing.seller.whatsapp.replace(/\s+/g, '') !==
                    listing.seller.phone.replace(/\s+/g, '') && (
                    <a
                      href={`tel:${listing.seller.whatsapp.replace(/\s+/g, '')}`}
                      className="w-full bg-gray-50 dark:bg-gray-800/70 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-gray-900 dark:text-white border border-gray-200 dark:border-gray-700 py-2.5 px-4 rounded-xl font-bold text-xs flex items-center justify-between transition"
                    >
                      <span className="flex items-center gap-2">
                        <Phone className="w-4 h-4 text-[#00B53F]" />
                        <span>Alt Phone: {listing.seller.whatsapp}</span>
                      </span>
                      <span className="text-[#00B53F] text-[10px] font-bold">Dial</span>
                    </a>
                  )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => handleStartCall(false)}
                  className="bg-[#00B53F] hover:bg-[#009b35] text-white py-3 px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-2 shadow-sm transition"
                >
                  <Phone className="w-4 h-4" />
                  <span>Online Voice Call</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleStartCall(true)}
                  className="bg-blue-600 hover:bg-blue-700 text-white py-3 px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-2 shadow-sm transition"
                >
                  <Video className="w-4 h-4" />
                  <span>Online Video Call</span>
                </button>
              </div>

              <div className="pt-3 border-t border-gray-100 dark:border-gray-800">
                <label className="block text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase mb-1.5">
                  Have a Call Invite Code?
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value)}
                    placeholder="Paste invite code..."
                    className="flex-1 px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#00B53F]"
                  />
                  <button
                    type="button"
                    onClick={() => handleJoinCall(joinCodeInput, false)}
                    disabled={!joinCodeInput.trim()}
                    className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white px-4 py-2 rounded-xl text-xs font-bold transition"
                  >
                    Join
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center text-center">
              {videoEnabled && (
                <div className="relative w-full aspect-video bg-gray-900 rounded-xl overflow-hidden mb-4 border border-gray-700">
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
                    className="absolute bottom-2 right-2 w-24 h-16 rounded-lg object-cover border-2 border-white shadow-md bg-black"
                  />
                </div>
              )}

              {!videoEnabled && (
                <div className="w-20 h-20 rounded-full bg-emerald-100 dark:bg-emerald-950 text-[#00B53F] font-black text-2xl flex items-center justify-center mb-3 relative">
                  {listing.seller.name.charAt(0)}
                  {status === 'calling' && (
                    <span className="absolute inset-0 rounded-full border-2 border-[#00B53F] animate-ping opacity-40" />
                  )}
                </div>
              )}

              <p className="text-sm font-bold text-gray-900 dark:text-white">
                {status === 'calling'
                  ? 'Calling seller...'
                  : status === 'connected'
                  ? 'Connected • Live Call'
                  : 'Call Ended'}
              </p>
              <p className="text-xs text-[#00B53F] font-mono font-bold mt-1">
                {formatTimer(durationSec)}
              </p>

              {/* Microphone Activity Bar */}
              <div className="w-full max-w-[200px] h-1.5 bg-gray-200 dark:bg-gray-800 rounded-full overflow-hidden mt-3">
                <div
                  className="h-full bg-[#00B53F] transition-all duration-100"
                  style={{ width: `${isMuted ? 0 : audioLevel}%` }}
                />
              </div>

              {callId && (
                <div className="mt-4 w-full bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-2.5 flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono text-gray-600 dark:text-gray-300 truncate">
                    Call Code: {callId}
                  </span>
                  <button
                    type="button"
                    onClick={copyCallCode}
                    className="text-[11px] font-bold text-[#00B53F] flex items-center gap-1 shrink-0"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              )}

              {/* Call Controls */}
              <div className="flex items-center justify-center gap-4 mt-6">
                <button
                  type="button"
                  onClick={toggleMute}
                  className={`w-12 h-12 rounded-full flex items-center justify-center transition ${
                    isMuted
                      ? 'bg-amber-500 text-white'
                      : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-700'
                  }`}
                  title={isMuted ? 'Unmute' : 'Mute'}
                >
                  {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                </button>

                {videoEnabled && (
                  <button
                    type="button"
                    onClick={toggleVideo}
                    className="w-12 h-12 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-700 flex items-center justify-center transition"
                    title="Toggle Camera"
                  >
                    <VideoOff className="w-5 h-5" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleEndCall}
                  className="w-12 h-12 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center shadow-md transition"
                  title="End Call"
                >
                  <PhoneOff className="w-5 h-5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
