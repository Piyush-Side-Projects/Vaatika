/** Photos are stored in the database, so keep each one small: aim for this size. */
export const PHOTO_TARGET_BYTES = 300 * 1024;

/**
 * Downscale and re-encode a photo in the browser as JPEG. Steps quality down, then
 * size, until it is under `target` bytes (or as small as it will reasonably go).
 */
export async function compressImage(
  file: File,
  maxSide = 1600,
  quality = 0.8,
  target = PHOTO_TARGET_BYTES,
): Promise<Blob> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
    throw new Error('Choose a JPEG, PNG or WebP image');
  if (file.size > 15 * 1024 * 1024) throw new Error('That image is larger than 15 MB');
  const bitmap = await createImageBitmap(file);
  try {
    let side = Math.min(maxSide, Math.max(bitmap.width, bitmap.height));
    let q = quality;
    for (;;) {
      const blob = await encode(bitmap, side, q);
      if (blob.size <= target || side <= 640) return blob;
      if (q > 0.55) q -= 0.1;
      else side = Math.round(side * 0.8);
    }
  } finally {
    bitmap.close();
  }
}

function encode(bitmap: ImageBitmap, side: number, quality: number) {
  const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Could not process image'))),
      'image/jpeg',
      quality,
    ),
  );
}

export const blobToDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
