import type { GeminiApiResult } from '../types';

const MAX_PERSON_BASE64_BYTES = 2_400_000; // ~1.8 MB binary, safely under Vercel's 4.5 MB limit
const MAX_SECONDARY_BASE64_BYTES = 1_100_000; // ~800 KB binary for clothing/mask

function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Không thể xử lý ảnh trước khi gửi tới AI.'));
    img.src = dataUrl;
  });
}

async function ensureImageWithinLimit(
  base64Data: string,
  mimeType: string,
  maxBase64Length: number,
  maxDimension: number = 2048
): Promise<{ data: string; mimeType: string }> {
  if (base64Data.length <= maxBase64Length) {
    return { data: base64Data, mimeType };
  }

  const img = await loadImage(`data:${mimeType};base64,${base64Data}`);
  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;

  if (Math.max(width, height) > maxDimension) {
    const scale = maxDimension / Math.max(width, height);
    width = Math.round(width * scale);
    height = Math.round(height * scale);
  }

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { data: base64Data, mimeType };
  }

  const qualities = [0.92, 0.85, 0.78, 0.7, 0.6];
  let currentWidth = width;
  let currentHeight = height;

  for (let pass = 0; pass < 3; pass++) {
    canvas.width = currentWidth;
    canvas.height = currentHeight;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.clearRect(0, 0, currentWidth, currentHeight);
    ctx.drawImage(img, 0, 0, currentWidth, currentHeight);

    for (const quality of qualities) {
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      const compressedBase64 = dataUrl.split(',')[1] ?? '';
      if (compressedBase64.length <= maxBase64Length) {
        return { data: compressedBase64, mimeType: 'image/jpeg' };
      }
    }

    currentWidth = Math.round(currentWidth * 0.75);
    currentHeight = Math.round(currentHeight * 0.75);
  }

  const fallbackUrl = canvas.toDataURL('image/jpeg', 0.6);
  return {
    data: fallbackUrl.split(',')[1] ?? base64Data,
    mimeType: 'image/jpeg',
  };
}

async function resizeMaskPng(maskBase64Data: string, targetWidth: number, targetHeight: number): Promise<string> {
  const img = await loadImage(`data:image/png;base64,${maskBase64Data}`);
  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return maskBase64Data;
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
  return canvas.toDataURL('image/png').split(',')[1] ?? maskBase64Data;
}

async function postGeminiApi<T>(endpoint: string, payload: Record<string, unknown>): Promise<T> {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    if (response.status === 413) {
      throw new Error('Dung lượng ảnh quá lớn vượt giới hạn máy chủ (413). Vui lòng thử ảnh nhẹ hơn.');
    }
    const errorMessage =
      (data && typeof data.error === 'string' && data.error) ||
      `Yêu cầu tới dịch vụ AI thất bại (HTTP ${response.status}).`;
    throw new Error(errorMessage);
  }

  return data as T;
}

/**
 * Edits an image using a text prompt via the server-side Gemini Nano Banana 3 API.
 */
export const editImageWithGemini = async (
  personBase64Data: string,
  personMimeType: string,
  prompt: string,
  aspectRatio?: string,
  clothingBase64Data?: string,
  clothingMimeType?: string,
  imageSize: string = '1K'
): Promise<GeminiApiResult> => {
  const preparedPerson = await ensureImageWithinLimit(
    personBase64Data,
    personMimeType,
    MAX_PERSON_BASE64_BYTES,
    2048
  );

  let preparedClothingData = clothingBase64Data;
  let preparedClothingMime = clothingMimeType;

  if (clothingBase64Data && clothingMimeType) {
    const preparedClothing = await ensureImageWithinLimit(
      clothingBase64Data,
      clothingMimeType,
      MAX_SECONDARY_BASE64_BYTES,
      1536
    );
    preparedClothingData = preparedClothing.data;
    preparedClothingMime = preparedClothing.mimeType;
  }

  return postGeminiApi<GeminiApiResult>('/api/gemini/edit', {
    personBase64Data: preparedPerson.data,
    personMimeType: preparedPerson.mimeType,
    prompt,
    aspectRatio,
    clothingBase64Data: preparedClothingData,
    clothingMimeType: preparedClothingMime,
    imageSize,
  });
};

/**
 * Inpaints an image with a mask via the server-side Gemini Nano Banana 3 API.
 */
export const inpaintImageWithGemini = async (
  originalBase64Data: string,
  originalMimeType: string,
  maskBase64Data: string,
  prompt: string
): Promise<GeminiApiResult> => {
  let finalOriginalData = originalBase64Data;
  let finalOriginalMime = originalMimeType;
  let finalMaskData = maskBase64Data;

  if (originalBase64Data.length + maskBase64Data.length > 3_200_000) {
    const preparedOriginal = await ensureImageWithinLimit(
      originalBase64Data,
      originalMimeType,
      MAX_PERSON_BASE64_BYTES,
      1600
    );
    finalOriginalData = preparedOriginal.data;
    finalOriginalMime = preparedOriginal.mimeType;

    const resizedImg = await loadImage(`data:${finalOriginalMime};base64,${finalOriginalData}`);
    finalMaskData = await resizeMaskPng(
      maskBase64Data,
      resizedImg.naturalWidth || resizedImg.width,
      resizedImg.naturalHeight || resizedImg.height
    );
  }

  return postGeminiApi<GeminiApiResult>('/api/gemini/inpaint', {
    originalBase64Data: finalOriginalData,
    originalMimeType: finalOriginalMime,
    maskBase64Data: finalMaskData,
    prompt,
  });
};