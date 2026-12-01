/**
 * ROZGARX: Client-Side WebP Image Compressor & Validator
 * Automatically converts & compresses uploaded student profile pictures
 * to image/webp strictly under 50 KB (51,200 bytes).
 */

export const MAX_PROFILE_PHOTO_BYTES = 51200; // Strict 50 KB ceiling
export const TARGET_PROFILE_PHOTO_BYTES = 46000; // Target safely below 50 KB

const ALLOWED_INPUT_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/bmp',
  'image/gif'
]);

export interface CompressedWebpResult {
  file: File;
  blob: Blob;
  sizeBytes: number;
  width: number;
  height: number;
  previewDataUrl: string;
}

export function validateSourceImageFile(file: File | null | undefined): string | null {
  if (!file) return 'Please choose an image file.';
  if (file.size <= 0) return 'Selected image file is empty.';
  if (file.size > 15 * 1024 * 1024) {
    return 'Source image is too large (max 15 MB before compression).';
  }
  const type = (file.type || '').toLowerCase();
  if (type && !ALLOWED_INPUT_MIME_TYPES.has(type)) {
    return 'Unsupported image format. Please choose JPG, PNG, or WebP.';
  }
  return null;
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not decode selected image file.'));
    };
    img.src = objectUrl;
  });
}

function canvasToWebpBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Browser WebP conversion returned empty output.'));
          return;
        }
        resolve(blob);
      },
      'image/webp',
      quality
    );
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to preview compressed image.'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Compresses any uploaded photo into square/proportional WebP < 50 KB.
 */
export async function compressImageToWebpUnder50KB(file: File): Promise<CompressedWebpResult> {
  const validationErr = validateSourceImageFile(file);
  if (validationErr) {
    throw new Error(validationErr);
  }

  const img = await loadImageElement(file);
  const srcWidth = img.naturalWidth || img.width || 400;
  const srcHeight = img.naturalHeight || img.height || 400;

  const maxDims = [512, 384, 300, 240, 180, 140];
  const qualities = [0.82, 0.72, 0.62, 0.52, 0.42, 0.32, 0.24];

  for (const maxDim of maxDims) {
    const scale = Math.min(1, maxDim / Math.max(srcWidth, srcHeight));
    const targetW = Math.max(64, Math.round(srcWidth * scale));
    const targetH = Math.max(64, Math.round(srcHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context is not available in this browser.');
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.clearRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    for (const quality of qualities) {
      const blob = await canvasToWebpBlob(canvas, quality);
      if (blob.type !== 'image/webp') {
        throw new Error('Your browser does not support WebP image encoding.');
      }
      if (blob.size < MAX_PROFILE_PHOTO_BYTES && blob.size <= TARGET_PROFILE_PHOTO_BYTES + 4000) {
        const compressedFile = new File([blob], 'profile.webp', {
          type: 'image/webp',
          lastModified: Date.now()
        });
        const previewDataUrl = await blobToDataUrl(blob);
        return {
          file: compressedFile,
          blob,
          sizeBytes: blob.size,
          width: targetW,
          height: targetH,
          previewDataUrl
        };
      }
    }
  }

  throw new Error('Could not compress image under 50 KB WebP limit. Please choose a simpler image.');
}
