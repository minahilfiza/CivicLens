// Client-side image compression and MIME/size validation (JPEG/PNG/WebP, max 5 MB).

import imageCompression from 'browser-image-compression';
import { ALLOWED_IMAGE_MIMES, MAX_IMAGE_BYTES } from '../constants/civic';

export function validateImageFile(file: File): string | null {
  if (!ALLOWED_IMAGE_MIMES.includes(file.type as (typeof ALLOWED_IMAGE_MIMES)[number])) {
    return 'Only JPEG, PNG, and WebP images are allowed.';
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return 'Image exceeds the maximum allowed size of 5 MB.';
  }
  return null;
}

export async function compressReportImage(file: File): Promise<{ file: File; dataUrl: string }> {
  const err = validateImageFile(file);
  if (err) throw new Error(err);

  const compressed = await imageCompression(file, {
    maxSizeMB: 1.5,
    maxWidthOrHeight: 1600,
    useWebWorker: true,
    fileType: file.type,
  });

  if (compressed.size > MAX_IMAGE_BYTES) {
    throw new Error('Compressed image still exceeds 5 MB. Please choose a smaller photo.');
  }

  const finalFile = new File([compressed], file.name, { type: compressed.type || file.type });
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.readAsDataURL(finalFile);
  });

  return { file: finalFile, dataUrl };
}
