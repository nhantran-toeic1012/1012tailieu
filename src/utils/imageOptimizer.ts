export interface OptimizeImageOptions {
  maxDimension?: number;
  quality?: number;
  minBytesToCompress?: number;
}

function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Không thể đọc dữ liệu hình ảnh.'));
      }
    };
    reader.onerror = () => reject(new Error('Không thể đọc dữ liệu hình ảnh.'));
    reader.readAsDataURL(blob);
  });
}

function loadHtmlImage(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Không thể giải mã hình ảnh.'));
    };
    img.src = objectUrl;
  });
}

/**
 * Resizes and compresses large raster images (JPEG/PNG/WebP) in-browser before upload
 * so multi-megabyte photos upload in milliseconds instead of stalling.
 */
export async function optimizeImageForUpload(
  file: File,
  options: OptimizeImageOptions = {},
): Promise<File> {
  const {
    maxDimension = 1280,
    quality = 0.82,
    minBytesToCompress = 180 * 1024,
  } = options;

  const mime = (file.type || '').toLowerCase();
  if (
    typeof document === 'undefined' ||
    !mime.startsWith('image/') ||
    mime === 'image/gif' ||
    mime === 'image/svg+xml' ||
    file.size <= minBytesToCompress
  ) {
    return file;
  }

  try {
    const img = await loadHtmlImage(file);
    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    if (!srcW || !srcH) return file;

    const scale = Math.min(1, maxDimension / Math.max(srcW, srcH));
    const targetW = Math.max(1, Math.round(srcW * scale));
    const targetH = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;

    ctx.drawImage(img, 0, 0, targetW, targetH);

    const outputMime = mime === 'image/png' ? 'image/webp' : 'image/jpeg';
    const compressedBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, outputMime, quality),
    );

    if (!compressedBlob || compressedBlob.size >= file.size) {
      return file;
    }

    const baseName = file.name.replace(/\.[^/.]+$/, '') || 'image';
    const nextExt = outputMime === 'image/webp' ? '.webp' : '.jpg';
    return new File([compressedBlob], `${baseName}${nextExt}`, {
      type: outputMime,
      lastModified: Date.now(),
    });
  } catch {
    return file;
  }
}

/**
 * Generates a compact Data URL fallback so localStorage / portal_config.json
 * never bloat with multi-megabyte inline strings if bucket upload fails.
 */
export async function fileToCompactDataUrl(
  file: File,
  maxDimension = 720,
): Promise<string> {
  const compactFile = await optimizeImageForUpload(file, {
    maxDimension,
    quality: 0.76,
    minBytesToCompress: 60 * 1024,
  });
  return readAsDataUrl(compactFile);
}
