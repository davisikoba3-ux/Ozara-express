const DEFAULT_R2_WORKER_URL = 'https://ozara.mobilabs-tech.workers.dev';

/**
 * Compresses an image File on canvas into a JPEG Blob while keeping sharp quality.
 */
export async function compressImageFileToBlob(
  file: File,
  maxWidth = 1000,
  maxHeight = 1000,
  quality = 0.8
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        let { width, height } = img;
        const ratio = Math.min(maxWidth / width, maxHeight / height, 1);
        width = Math.max(1, Math.round(width * ratio));
        height = Math.max(1, Math.round(height * ratio));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(file);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            if (blob) {
              resolve(blob);
            } else {
              resolve(file);
            }
          },
          'image/jpeg',
          quality
        );
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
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
  let resolvedName = fileName || (fileOrBlob instanceof File ? fileOrBlob.name : `ozara-${Date.now()}.jpg`);

  if (typeof fileOrBlob === 'string') {
    if (fileOrBlob.startsWith('http://') || fileOrBlob.startsWith('https://')) {
      return fileOrBlob;
    }
    if (fileOrBlob.startsWith('data:')) {
      const res = await fetch(fileOrBlob);
      blobToUpload = await res.blob();
    } else {
      throw new Error('Invalid image input for Cloudflare R2 upload.');
    }
  } else {
    blobToUpload = fileOrBlob;
  }

  if (!resolvedName.includes('.')) {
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

  // Normalize missing slash safeguard if worker returned https://r2.dev<key>
  const normalizedUrl = data.url.replace(/^(https:\/\/[^/]+)(?!\/)(.+)$/, '$1/$2');
  return normalizedUrl;
}
