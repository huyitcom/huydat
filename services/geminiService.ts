import type { GeminiApiResult } from '../types';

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
  return postGeminiApi<GeminiApiResult>('/api/gemini/edit', {
    personBase64Data,
    personMimeType,
    prompt,
    aspectRatio,
    clothingBase64Data,
    clothingMimeType,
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
  return postGeminiApi<GeminiApiResult>('/api/gemini/inpaint', {
    originalBase64Data,
    originalMimeType,
    maskBase64Data,
    prompt,
  });
};