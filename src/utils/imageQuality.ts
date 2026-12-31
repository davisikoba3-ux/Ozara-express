export type KycPhotoKind = 'id' | 'passport';

export interface KycPhotoResult {
  ok: true;
  dataUrl: string;
  sharpnessScore: number;
  width: number;
  height: number;
  sizeKb: number;
}

export interface KycPhotoError {
  ok: false;
  error: string;
  sharpnessScore?: number;
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not read image file. Please select a valid JPG or PNG photo.'));
    };
    img.src = objectUrl;
  });
}

/**
 * Analyzes resolution, exposure, and Laplacian edge sharpness on an offscreen canvas,
 * rejecting blurry or poorly lit KYC photos before compressing for Firestore storage.
 */
export async function analyzeAndCompressKycPhoto(
  file: File,
  kind: KycPhotoKind
): Promise<KycPhotoResult | KycPhotoError> {
  if (!file.type.startsWith('image/')) {
    return { ok: false, error: 'Please upload a valid image file (JPG or PNG).' };
  }

  let img: HTMLImageElement;
  try {
    img = await loadImageFromFile(file);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to decode selected photo.',
    };
  }

  const origW = img.naturalWidth || img.width;
  const origH = img.naturalHeight || img.height;
  const maxEdgeOrig = Math.max(origW, origH);
  const minEdgeOrig = Math.min(origW, origH);

  if (kind === 'id' && (maxEdgeOrig < 420 || minEdgeOrig < 260)) {
    return {
      ok: false,
      error: `ID photo resolution (${origW}x${origH}) is too low. Move closer and take a clearer photo.`,
    };
  }
  if (kind === 'passport' && (maxEdgeOrig < 300 || minEdgeOrig < 240)) {
    return {
      ok: false,
      error: `Passport photo resolution (${origW}x${origH}) is too low. Take a clear portrait photo.`,
    };
  }

  // Normalize onto a 480px-max analysis canvas so Laplacian score is resolution-independent
  const analyzeScale = Math.min(1, 480 / maxEdgeOrig);
  const aw = Math.max(64, Math.round(origW * analyzeScale));
  const ah = Math.max(64, Math.round(origH * analyzeScale));

  const analyzeCanvas = document.createElement('canvas');
  analyzeCanvas.width = aw;
  analyzeCanvas.height = ah;
  const aCtx = analyzeCanvas.getContext('2d', { willReadFrequently: true });
  if (!aCtx) {
    return { ok: false, error: 'Browser canvas unavailable for photo quality check.' };
  }
  aCtx.drawImage(img, 0, 0, aw, ah);
  const { data } = aCtx.getImageData(0, 0, aw, ah);

  const luma = new Float32Array(aw * ah);
  let lumaSum = 0;
  for (let i = 0; i < aw * ah; i++) {
    const p = i * 4;
    const y = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
    luma[i] = y;
    lumaSum += y;
  }
  const meanLuma = lumaSum / (aw * ah);

  if (meanLuma < 32) {
    return {
      ok: false,
      error: 'Photo is too dark. Move to bright natural light or turn on flash and retake.',
    };
  }
  if (meanLuma > 242) {
    return {
      ok: false,
      error: 'Photo is overexposed or washed out. Avoid direct glare and retake clearly.',
    };
  }

  // Focus analysis on central 76% of the frame where ID text / face is placed
  const xStart = Math.max(1, Math.floor(aw * 0.12));
  const xEnd = Math.min(aw - 2, Math.ceil(aw * 0.88));
  const yStart = Math.max(1, Math.floor(ah * 0.12));
  const yEnd = Math.min(ah - 2, Math.ceil(ah * 0.88));

  let count = 0;
  let lapSum = 0;
  let lapSqSum = 0;
  for (let y = yStart; y <= yEnd; y++) {
    const row = y * aw;
    for (let x = xStart; x <= xEnd; x++) {
      const idx = row + x;
      const lap =
        luma[idx - aw] +
        luma[idx + aw] +
        luma[idx - 1] +
        luma[idx + 1] -
        4 * luma[idx];
      lapSum += lap;
      lapSqSum += lap * lap;
      count++;
    }
  }

  const lapMean = count > 0 ? lapSum / count : 0;
  const lapVariance = count > 0 ? lapSqSum / count - lapMean * lapMean : 0;
  const sharpnessScore = Math.round(lapVariance);

  const minSharpness = kind === 'id' ? 60 : 34;
  if (lapVariance < minSharpness) {
    return {
      ok: false,
      sharpnessScore,
      error:
        kind === 'id'
          ? `ID photo is blurry (focus score ${sharpnessScore}). Hold camera steady so every word & number on your ID is sharp.`
          : `Passport photo is blurry (focus score ${sharpnessScore}). Wipe lens, hold steady in bright light, and retake.`,
    };
  }

  // Compress crisp photo cleanly under 215 KB so 3 KYC photos stay well under Firestore's 1 MiB limit
  const outScale = Math.min(1, 900 / maxEdgeOrig);
  const ow = Math.max(300, Math.round(origW * outScale));
  const oh = Math.max(240, Math.round(origH * outScale));
  const outCanvas = document.createElement('canvas');
  outCanvas.width = ow;
  outCanvas.height = oh;
  const oCtx = outCanvas.getContext('2d');
  if (!oCtx) {
    return { ok: false, error: 'Failed to prepare compressed photo.' };
  }
  oCtx.drawImage(img, 0, 0, ow, oh);

  let quality = 0.8;
  let dataUrl = outCanvas.toDataURL('image/jpeg', quality);
  while (dataUrl.length > 215000 && quality > 0.45) {
    quality -= 0.08;
    dataUrl = outCanvas.toDataURL('image/jpeg', quality);
  }

  if (dataUrl.length > 245000) {
    const smallerCanvas = document.createElement('canvas');
    smallerCanvas.width = Math.round(ow * 0.78);
    smallerCanvas.height = Math.round(oh * 0.78);
    const sCtx = smallerCanvas.getContext('2d');
    if (sCtx) {
      sCtx.drawImage(outCanvas, 0, 0, smallerCanvas.width, smallerCanvas.height);
      dataUrl = smallerCanvas.toDataURL('image/jpeg', 0.65);
    }
  }

  if (dataUrl.length > 248000) {
    return {
      ok: false,
      error: 'Compressed photo exceeds upload limit. Please capture a closer framing and try again.',
    };
  }

  return {
    ok: true,
    dataUrl,
    sharpnessScore,
    width: ow,
    height: oh,
    sizeKb: Math.round((dataUrl.length * 3) / 4 / 1024),
  };
}
