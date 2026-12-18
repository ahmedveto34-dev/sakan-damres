export const MAX_LISTING_PHOTOS = 6;
export const MAX_IMAGE_DATA_URI_LENGTH = 180000;
const TARGET_COMPRESSED_LENGTH = 145000;
const MAX_RAW_FILE_BYTES = 15 * 1024 * 1024;

export const IMAGE_DATA_URI_REGEX = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

export function isSafeListingImageValue(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (
    trimmed.length >= 30 &&
    trimmed.length <= MAX_IMAGE_DATA_URI_LENGTH &&
    IMAGE_DATA_URI_REGEX.test(trimmed)
  ) {
    return true;
  }
  if (trimmed.length >= 5 && trimmed.length <= 300 && !/^javascript:/i.test(trimmed)) {
    return true;
  }
  return false;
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
      reject(new Error('تعذر قراءة الصورة. تأكد من أن الملف صورة صالحة (JPG أو PNG أو WebP).'));
    };
    img.src = objectUrl;
  });
}

function renderCompressedJpeg(
  img: HTMLImageElement,
  maxDimension: number,
  quality: number,
): string {
  const naturalWidth = img.naturalWidth || img.width;
  const naturalHeight = img.naturalHeight || img.height;
  if (!naturalWidth || !naturalHeight) {
    throw new Error('أبعاد الصورة غير صالحة.');
  }

  const scale = Math.min(1, maxDimension / Math.max(naturalWidth, naturalHeight));
  const targetWidth = Math.max(1, Math.round(naturalWidth * scale));
  const targetHeight = Math.max(1, Math.round(naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('المتصفح لا يدعم معالجة الصور حالياً.');
  }

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  return canvas.toDataURL('image/jpeg', quality);
}

export async function compressListingImageFile(file: File): Promise<string> {
  const isImageMime = file.type.startsWith('image/');
  const isImageExt = /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(file.name);
  if (!isImageMime && !isImageExt) {
    throw new Error('يرجى اختيار ملف صورة صالح فقط (JPG أو PNG أو WebP).');
  }
  if (file.size > MAX_RAW_FILE_BYTES) {
    throw new Error('حجم الصورة كبير جداً (الحد الأقصى 15 ميجابايت قبل الضغط).');
  }

  const img = await loadImageElement(file);

  const attempts: Array<{ maxDim: number; quality: number }> = [
    { maxDim: 1024, quality: 0.82 },
    { maxDim: 960, quality: 0.72 },
    { maxDim: 840, quality: 0.64 },
    { maxDim: 720, quality: 0.56 },
    { maxDim: 600, quality: 0.48 },
    { maxDim: 480, quality: 0.42 },
  ];

  let lastResult = '';
  for (const step of attempts) {
    const dataUrl = renderCompressedJpeg(img, step.maxDim, step.quality);
    lastResult = dataUrl;
    if (dataUrl.length <= TARGET_COMPRESSED_LENGTH && IMAGE_DATA_URI_REGEX.test(dataUrl)) {
      return dataUrl;
    }
  }

  if (lastResult.length <= MAX_IMAGE_DATA_URI_LENGTH && IMAGE_DATA_URI_REGEX.test(lastResult)) {
    return lastResult;
  }

  throw new Error('تعذر ضغط الصورة إلى الحجم المناسب. يرجى اختيار صورة أصغر.');
}
