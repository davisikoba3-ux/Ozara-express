const DEFAULT_R2_WORKER_URL = 'https://ozara.mobilabs-tech.workers.dev';

/**
 * Compresses an image File on canvas into a JPEG Blob while keeping sharp quality.
 * Uses URL.createObjectURL for lower memory pressure on mobile browsers, with FileReader fallback.
 */
export async function compressImageFileToBlob(
  file: File,
  maxWidth = 1000,
  maxHeight = 1000,
  quality = 0.8
): Promise<Blob> {
  if (!file || file.size === 0) {
    throw new Error('Selected image file is empty.');
  }

  const loadImageElement = (src: string): Promise<HTMLImageElement> =>
    new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Could not decode selected image file.'));
      img.src = src;
    });

  let objectUrl: string | null = null;
  let img: HTMLImageElement;

  try {
    objectUrl = URL.createObjectURL(file);
    img = await loadImageElement(objectUrl);
  } catch {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
      objectUrl = null;
    }
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read selected image file.'));
      reader.onload = () => resolve(String(reader.result || ''));
      reader.readAsDataURL(file);
    });
    img = await loadImageElement(dataUrl);
  } finally {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
    }
  }

  const naturalWidth = img.naturalWidth || img.width;
  const naturalHeight = img.naturalHeight || img.height;
  if (!naturalWidth || !naturalHeight) {
    return file;
  }

  const ratio = Math.min(maxWidth / naturalWidth, maxHeight / naturalHeight, 1);
  const width = Math.max(1, Math.round(naturalWidth * ratio));
  const height = Math.max(1, Math.round(naturalHeight * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return file;
  }

  ctx.drawImage(img, 0, 0, width, height);

  return new Promise((resolve) => {
    canvas.toBlob(
      (blob) => {
        if (blob && blob.size > 0) {
          resolve(blob);
        } else {
          resolve(file);
        }
      },
      'image/jpeg',
      quality
    );
  });
}

function normalizeUploadedImageUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new Error('Cloudflare R2 worker returned an empty image URL.');
  }

  // Only fix a literal missing slash right after `https://r2.dev` (e.g. `https://r2.dev1798...jpg`)
  let fixed = trimmed;
  if (/^https:\/\/r2\.dev(?![/.])/i.test(fixed)) {
    fixed = fixed.replace(/^https:\/\/r2\.dev/i, 'https://r2.dev/');
  }

  let parsed: URL;
  try {
    parsed = new URL(fixed);
  } catch {
    throw new Error('Cloudflare R2 worker returned an invalid image URL.');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Cloudflare R2 worker returned an unsupported URL protocol.');
  }

  if (!parsed.pathname || parsed.pathname === '/') {
    throw new Error('Cloudflare R2 worker URL is missing the uploaded file path.');
  }

  return parsed.toString();
}

function dataUrlToBlob(dataUrl: string): Blob {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx < 0) {
    throw new Error('Invalid image data URL.');
  }
  const header = dataUrl.slice(0, commaIdx);
  const body = dataUrl.slice(commaIdx + 1);
  const mimeMatch = header.match(/data:([^;]+)/i);
  const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';

  if (/;base64/i.test(header)) {
    const binary = atob(body);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mimeType });
  }
  return new Blob([decodeURIComponent(body)], { type: mimeType });
}

/**
 * Uploads an image File, Blob, or data URL to the Cloudflare R2 Worker
 * via POST FormData (field name 'file') and returns the public R2 https:// URL.
 */
export async function uploadImageToR2(
  fileOrBlob: File | Blob | string,
  fileName?: string
): Promise<string> {
  let blobToUpload: Blob;
  let resolvedName =
    fileName || (fileOrBlob instanceof File ? fileOrBlob.name : `ozara-${Date.now()}.jpg`);

  if (typeof fileOrBlob === 'string') {
    if (fileOrBlob.startsWith('http://') || fileOrBlob.startsWith('https://')) {
      return normalizeUploadedImageUrl(fileOrBlob);
    }
    if (fileOrBlob.startsWith('data:')) {
      blobToUpload = dataUrlToBlob(fileOrBlob);
    } else {
      throw new Error('Invalid image input for Cloudflare R2 upload.');
    }
  } else {
    blobToUpload = fileOrBlob;
  }

  if (!blobToUpload || blobToUpload.size === 0) {
    throw new Error('Selected image could not be processed (0 bytes).');
  }

  if (blobToUpload.type === 'image/jpeg' && !/\.(jpe?g)$/i.test(resolvedName)) {
    resolvedName = resolvedName.includes('.')
      ? resolvedName.replace(/\.[^.]+$/, '.jpg')
      : `${resolvedName}.jpg`;
  } else if (!resolvedName.includes('.')) {
    resolvedName = `${resolvedName}.jpg`;
  }

  const workerUrl = (import.meta.env.VITE_R2_UPLOAD_URL || DEFAULT_R2_WORKER_URL).trim();
  const formData = new FormData();
  formData.append('file', blobToUpload, resolvedName);

  const response = await fetch(workerUrl, {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    let errText = `R2 upload failed (HTTP ${response.status})`;
    try {
      const errJson = await response.json();
      if (errJson?.error) errText = String(errJson.error);
    } catch {
      // ignore non-json error body
    }
    throw new Error(errText);
  }

  const data = (await response.json()) as { url?: string; error?: string };
  if (!data?.url || typeof data.url !== 'string') {
    throw new Error(data?.error || 'Cloudflare R2 worker did not return an image URL.');
  }

  return normalizeUploadedImageUrl(data.url);
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(bytes >= 10 * 1024 * 1024 ? 1 : 2)} MB`;
}

/**
 * Uploads a PDF File directly to the Cloudflare R2 Worker via POST FormData
 * (field name 'file') and returns the public R2 https:// PDF URL.
 */
export async function uploadPdfToR2(file: File, maxSizeBytes = 25 * 1024 * 1024): Promise<string> {
  if (!file || file.size === 0) {
    throw new Error('Selected PDF file is empty.');
  }
  const isPdf =
    file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  if (!isPdf) {
    throw new Error('Please choose a valid PDF (.pdf) file.');
  }
  if (file.size > maxSizeBytes) {
    throw new Error(`PDF file is too large. Maximum size is ${formatFileSize(maxSizeBytes)}.`);
  }

  const safeName = file.name.toLowerCase().endsWith('.pdf')
    ? file.name
    : `${file.name}.pdf`;

  const workerUrl = (import.meta.env.VITE_R2_UPLOAD_URL || DEFAULT_R2_WORKER_URL).trim();
  const formData = new FormData();
  formData.append('file', file, safeName);

  const response = await fetch(workerUrl, {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    let errText = `PDF upload failed (HTTP ${response.status})`;
    try {
      const errJson = await response.json();
      if (errJson?.error) errText = String(errJson.error);
    } catch {
      // ignore non-json error body
    }
    throw new Error(errText);
  }

  const data = (await response.json()) as { url?: string; error?: string };
  if (!data?.url || typeof data.url !== 'string') {
    throw new Error(data?.error || 'Cloudflare R2 worker did not return a PDF URL.');
  }

  return normalizeUploadedImageUrl(data.url);
}

