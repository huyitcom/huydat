import { GoogleGenAI } from '@google/genai';

const IMAGE_MODEL = 'gemini-nano-banana-3';
const ALLOWED_IMAGE_SIZES = new Set(['1K', '2K', '4K']);
const ALLOWED_ASPECT_RATIOS = new Set([
  '1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4',
  '9:16', '16:9', '21:9', '1:4', '1:8', '4:1', '8:1',
]);

function getAiInstance(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY chưa được cấu hình trên máy chủ Vercel.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatApiError(error: unknown): { status: number; message: string } {
  console.error('Error calling Gemini API:', error);
  if (error instanceof Error) {
    const msg = error.message;
    if (msg.includes('Requested entity was not found') || msg.includes('404') || msg.includes('NOT_FOUND')) {
      return {
        status: 404,
        message: 'Không tìm thấy mô hình hoặc tài nguyên yêu cầu. Vui lòng kiểm tra lại cấu hình API Key.',
      };
    }
    if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
      return {
        status: 403,
        message: 'Lỗi quyền truy cập API Key. Vui lòng kiểm tra lại biến môi trường GEMINI_API_KEY.',
      };
    }
    if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('quota')) {
      if (msg.includes('limit: 0')) {
        return {
          status: 429,
          message: 'Hạn mức sử dụng của mô hình Nano Banana 3 đang bằng 0. Mô hình này yêu cầu API Key có bật thanh toán (Paid Tier).',
        };
      }
      return {
        status: 429,
        message: 'Bạn đã đạt giới hạn tần suất hoặc hạn mức API trong lúc này. Vui lòng đợi vài phút rồi thử lại.',
      };
    }
    return { status: 500, message: msg };
  }
  return {
    status: 500,
    message: 'Yêu cầu tới dịch vụ AI thất bại. Vui lòng thử lại sau.',
  };
}

function extractImageResult(response: any): { imageUrl: string | null; text: string | null } {
  let imageUrl: string | null = null;
  let text: string | null = null;

  const responseParts = response?.candidates?.[0]?.content?.parts ?? [];
  for (const part of responseParts) {
    if (part.thought) continue;
    if (part.inlineData?.data) {
      const base64Bytes: string = part.inlineData.data;
      const imageMimeType: string = part.inlineData.mimeType ?? 'image/png';
      imageUrl = `data:${imageMimeType};base64,${base64Bytes}`;
    } else if (part.text) {
      text = text ? `${text}\n${part.text}` : part.text;
    }
  }

  if (!imageUrl) {
    let errorMessage = 'AI không trả về ảnh đã chỉnh sửa.';
    const blockReason = response?.promptFeedback?.blockReason;
    const finishReason = response?.candidates?.[0]?.finishReason;

    if (blockReason) {
      errorMessage += ` Yêu cầu bị chặn vì lý do: ${blockReason}.`;
    } else if (finishReason === 'SAFETY') {
      errorMessage += ' Quá trình tạo ảnh bị dừng vì lý do an toàn.';
    } else {
      errorMessage += ' AI có thể đã từ chối yêu cầu.';
    }

    if (text) {
      errorMessage += ` Phản hồi văn bản của AI: "${text}"`;
    }
    throw new Error(errorMessage);
  }

  return { imageUrl, text };
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body ?? {});
    const {
      personBase64Data,
      personMimeType,
      prompt,
      aspectRatio,
      clothingBase64Data,
      clothingMimeType,
      imageSize,
    } = body;

    if (typeof personBase64Data !== 'string' || !personBase64Data || typeof personMimeType !== 'string' || !personMimeType) {
      res.status(400).json({ error: 'Thiếu dữ liệu ảnh đầu vào.' });
      return;
    }
    if (typeof prompt !== 'string' || !prompt.trim()) {
      res.status(400).json({ error: 'Thiếu nội dung mô tả (prompt).' });
      return;
    }

    const normalizedSize = typeof imageSize === 'string' && ALLOWED_IMAGE_SIZES.has(imageSize.toUpperCase())
      ? imageSize.toUpperCase()
      : '1K';

    const parts: Array<Record<string, unknown>> = [
      {
        inlineData: {
          data: personBase64Data,
          mimeType: personMimeType,
        },
      },
    ];

    if (typeof clothingBase64Data === 'string' && clothingBase64Data && typeof clothingMimeType === 'string' && clothingMimeType) {
      parts.push({
        inlineData: {
          data: clothingBase64Data,
          mimeType: clothingMimeType,
        },
      });
    }

    parts.push({ text: prompt });

    const imageConfig: Record<string, string> = {
      imageSize: normalizedSize,
    };
    if (typeof aspectRatio === 'string' && ALLOWED_ASPECT_RATIOS.has(aspectRatio)) {
      imageConfig.aspectRatio = aspectRatio;
    }

    const ai = getAiInstance();
    const response = await ai.models.generateContent({
      model: IMAGE_MODEL,
      contents: { parts },
      config: {
        imageConfig,
      },
    });

    const result = extractImageResult(response);
    res.status(200).json(result);
  } catch (error) {
    const { status, message } = formatApiError(error);
    res.status(status).json({ error: message });
  }
}
