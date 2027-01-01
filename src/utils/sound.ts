// Synthesized popup & notification sounds using Web Audio API (no external audio files)
export type NotificationSoundTone =
  | 'success'
  | 'error'
  | 'warning'
  | 'info'
  | 'alert'
  | 'message';

let sharedAudioCtx: AudioContext | null = null;
let lastPlayedAt = 0;
let unlockBound = false;

function getAudioContext(): AudioContext | null {
  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return null;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioContextClass();
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function bindAutoUnlock() {
  if (unlockBound || typeof window === 'undefined') return;
  unlockBound = true;
  const unlock = () => {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'running') {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    }
  };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
}

if (typeof window !== 'undefined') {
  bindAutoUnlock();
}

function scheduleTone(
  ctx: AudioContext,
  startOffset: number,
  freq: number,
  duration: number,
  volume: number,
  type: OscillatorType = 'sine',
  endFreq?: number
) {
  const start = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (typeof endFreq === 'number') {
    osc.frequency.exponentialRampToValueAtTime(endFreq, start + duration);
  }

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(start);
  osc.stop(start + duration + 0.02);
}

export function playNotificationSound(tone: NotificationSoundTone = 'alert') {
  try {
    const now = Date.now();
    // Prevent harsh overlapping chimes if multiple popups fire together
    if (now - lastPlayedAt < 140) return;
    lastPlayedAt = now;

    const ctx = getAudioContext();
    if (!ctx) return;

    switch (tone) {
      case 'success':
        // Bright ascending confirmation pop (C6 -> E6)
        scheduleTone(ctx, 0, 523.25, 0.14, 0.11, 'sine', 587.33);
        scheduleTone(ctx, 0.08, 783.99, 0.26, 0.12, 'sine');
        break;
      case 'error':
        // Soft low double-tap warning (E4 -> C4)
        scheduleTone(ctx, 0, 329.63, 0.14, 0.1, 'triangle');
        scheduleTone(ctx, 0.11, 261.63, 0.22, 0.1, 'triangle');
        break;
      case 'warning':
        // Gentle two-note nudge (A4 -> F#4)
        scheduleTone(ctx, 0, 440, 0.14, 0.09, 'sine');
        scheduleTone(ctx, 0.1, 369.99, 0.18, 0.08, 'sine');
        break;
      case 'info':
        // Subtle crisp glass pop
        scheduleTone(ctx, 0, 622.25, 0.16, 0.08, 'sine', 783.99);
        break;
      case 'message':
        // Clean messenger bubble pop (G5 -> C6)
        scheduleTone(ctx, 0, 783.99, 0.12, 0.1, 'sine', 880);
        scheduleTone(ctx, 0.075, 1046.5, 0.22, 0.09, 'sine');
        break;
      case 'alert':
      default:
        // Pleasant Ozara two-tone bell chime (E5 -> G#5 -> B5)
        scheduleTone(ctx, 0, 659.25, 0.2, 0.11, 'sine');
        scheduleTone(ctx, 0.085, 830.61, 0.26, 0.11, 'sine');
        scheduleTone(ctx, 0.17, 987.77, 0.34, 0.07, 'sine');
        break;
    }
  } catch {
    // Ignore audio autoplay restrictions if user hasn't interacted yet
  }
}
