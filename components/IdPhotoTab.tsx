
import React, { useState, useCallback, useEffect } from 'react';
import { ImageUploader } from './ImageUploader';
import { EditButton } from './EditButton';
import { ResultDisplay } from './ResultDisplay';
import { ErrorMessage } from './ErrorMessage';
import { IdPhotoConfigPanel } from './IdPhotoConfigPanel';
import { editImageWithGemini } from '../services/geminiService';
import { addToHistory } from '../services/historyService';
import type { EditedImageResult } from '../types';

const cropImageToAspectRatio = (base64: string, targetRatio: number, zoom: number = 1, panY: number = 0, forceWidth?: number, forceHeight?: number, panX: number = 0): Promise<string> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Could not get canvas context'));
        return;
      }

      const imgRatio = img.width / img.height;
      const actualTargetRatio = targetRatio > 0 ? targetRatio : imgRatio;
      
      let baseWidth = img.width;
      let baseHeight = img.height;

      if (imgRatio > actualTargetRatio) {
        // Image is wider than target
        baseWidth = img.height * actualTargetRatio;
      } else {
        // Image is taller than target
        baseHeight = img.width / actualTargetRatio;
      }

      // Apply zoom (rounded to integer)
      const sWidth = Math.round(baseWidth / zoom);
      const sHeight = Math.round(baseHeight / zoom);

      // Center X (rounded to integer)
      const sx_center = Math.round((img.width - sWidth) / 2);
      
      // Center Y (rounded to integer)
      const sy_center = Math.round((img.height - sHeight) / 2);
      
      // Pan Y: panY is from -100 (top) to 100 (bottom)
      // Moving slider down (positive) should move person down, which means crop window moves up (sy decreases)
      const maxPanY = sy_center;
      let sy = Math.round(sy_center - (panY / 100) * maxPanY);
      
      // Pan X: panX is from -100 (left) to 100 (right)
      // Moving slider right (positive) should move person right, which means crop window moves left (sx decreases)
      const maxPanX = sx_center;
      let sx = Math.round(sx_center - (panX / 100) * maxPanX);

      // Clamp sx to ensure we don't crop outside the image
      sx = Math.max(0, Math.min(sx, img.width - sWidth));

      // Clamp sy to ensure we don't crop outside the image
      sy = Math.max(0, Math.min(sy, img.height - sHeight));

      canvas.width = Math.round(forceWidth || sWidth);
      canvas.height = Math.round(forceHeight || sHeight);

      // Configure high-quality scaling on the context
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      // Draw using integer coordinates to prevent subpixel antialiasing blur
      ctx.drawImage(img, sx, sy, sWidth, sHeight, 0, 0, canvas.width, canvas.height);
      
      // Detect MIME type and apply highest encoding quality possible (0.98 or PNG)
      const mimeTypeMatch = base64.match(/^data:([^;]+);base64,/);
      const mimeType = mimeTypeMatch ? mimeTypeMatch[1] : 'image/jpeg';
      const quality = mimeType === 'image/png' ? undefined : 0.98;

      resolve(canvas.toDataURL(mimeType, quality));
    };
    img.onerror = reject;
    img.src = base64;
  });
};

const NumericInput: React.FC<{
  value: number;
  onChange: (val: number) => void;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  decimals?: number;
}> = ({ value, onChange, min, max, step = 1, suffix, decimals }) => {
  const formatVal = (v: number) => (decimals !== undefined ? v.toFixed(decimals) : String(v));
  const [inputVal, setInputVal] = useState<string>(formatVal(value));
  const [isFocused, setIsFocused] = useState<boolean>(false);

  useEffect(() => {
    if (!isFocused) {
      setInputVal(formatVal(value));
    }
  }, [value, isFocused, decimals]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setInputVal(raw);
    const parsed = parseFloat(raw);
    if (!isNaN(parsed)) {
      const clamped = Math.max(min, Math.min(max, parsed));
      onChange(clamped);
    }
  };

  const handleBlur = () => {
    setIsFocused(false);
    const parsed = parseFloat(inputVal);
    if (isNaN(parsed)) {
      setInputVal(formatVal(value));
    } else {
      const clamped = Math.max(min, Math.min(max, parsed));
      onChange(clamped);
      setInputVal(formatVal(clamped));
    }
  };

  return (
    <div className="flex items-center gap-1">
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={isFocused ? inputVal : formatVal(value)}
        onFocus={() => {
          setIsFocused(true);
          setInputVal(String(value));
        }}
        onChange={handleChange}
        onBlur={handleBlur}
        className="w-20 bg-gray-800 border border-gray-700 rounded-md px-2 py-0.5 text-right text-sm text-white focus:outline-none focus:border-purple-500 transition-colors"
      />
      {suffix && <span className="text-gray-400 text-sm">{suffix}</span>}
    </div>
  );
};

export const IdPhotoTab: React.FC = () => {
  const [originalImage, setOriginalImage] = useState<{ file: File | null; base64: string | null }>({
    file: null,
    base64: null,
  });
  const [editedResults, setEditedResults] = useState<EditedImageResult[] | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [sizeOption, setSizeOption] = useState<string>('4x6');
  const [appliedSizeOption, setAppliedSizeOption] = useState<string>('4x6');
  const [bgColor, setBgColor] = useState<string>('white');
  const [clothingOption, setClothingOption] = useState<string>('Sơ Mi Nam');
  const [skinSmooth, setSkinSmooth] = useState<number>(0);
  const [removeBlemishes, setRemoveBlemishes] = useState<boolean>(false);
  const [balanceFacialFeatures, setBalanceFacialFeatures] = useState<boolean>(false);
  const [studioStyle, setStudioStyle] = useState<boolean>(false);
  const [relightImage, setRelightImage] = useState<boolean>(false);
  const [imageSize, setImageSize] = useState<string>('1K');
  const [manualPrompt, setManualPrompt] = useState<string>('');
  const [useManualPrompt, setUseManualPrompt] = useState<boolean>(false);
  const [customClothingImage, setCustomClothingImage] = useState<{ file: File | null; base64: string | null }>({
    file: null,
    base64: null,
  });
  const [customClothingDescription, setCustomClothingDescription] = useState<string>('');
  
  const [rawAiImage, setRawAiImage] = useState<string | null>(null);
  const [faceZoom, setFaceZoom] = useState<number>(1.0);
  const [verticalPan, setVerticalPan] = useState<number>(0);
  const [horizontalPan, setHorizontalPan] = useState<number>(0);

  // Interactive cropping effect
  useEffect(() => {
    if (!rawAiImage) return;

    const cleanSize = appliedSizeOption.replace(' cm', '');
    let targetRatio = 1;

    switch (cleanSize) {
      case '5x5': targetRatio = 1; break;
      case '2x3': targetRatio = 2 / 3; break;
      case '3x4': targetRatio = 3 / 4; break;
      case '4x6': targetRatio = 4 / 6; break;
      case '3.5x4.5': targetRatio = 3.5 / 4.5; break;
      case '3.3x4.8': targetRatio = 3.3 / 4.8; break;
      case '6x9': targetRatio = 6 / 9; break;
      case '5x7': targetRatio = 5 / 7; break;
      case 'Gốc': targetRatio = 0; break;
    }

    cropImageToAspectRatio(rawAiImage, targetRatio, faceZoom, verticalPan, undefined, undefined, horizontalPan)
      .then(cropped => {
        setEditedResults(prev => {
          if (!prev || prev.length === 0) return prev;
          return [{ ...prev[0], imageUrl: cropped }];
        });
      })
      .catch(err => console.error("Error re-cropping image:", err));
  }, [rawAiImage, appliedSizeOption, faceZoom, verticalPan, horizontalPan]);

  const handleFileChange = (file: File | null) => {
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setOriginalImage({ file, base64: reader.result as string });
        setEditedResults(null); // Clear previous results on new image upload
        setError(null);
      };
      reader.onerror = () => {
        setError('Không thể đọc tệp hình ảnh.');
      };
      reader.readAsDataURL(file);
    } else {
      setOriginalImage({ file: null, base64: null });
    }
  };

  const handleEdit = useCallback(async () => {
    if (!originalImage.base64 || !originalImage.file) {
      setError('Vui lòng tải ảnh lên trước.');
      return;
    }

    setIsLoading(true);
    setError(null);
    setEditedResults(null);
    setAppliedSizeOption(sizeOption);

    try {
      let clothingPrompt = '';
      switch (clothingOption) {
        case 'Giữ Nguyên':
          clothingPrompt = 'Keep the original clothing.';
          break;
        case 'Vest Nam (Đen)':
          clothingPrompt = 'Replace the outfit with a black professional business suit for men.';
          break;
        case 'Vest Nữ':
          clothingPrompt = 'Replace the outfit with a professional business suit for women.';
          break;
        case 'Sơ Mi Nam':
          clothingPrompt = 'Replace the outfit with a white formal button-down shirt for men.';
          break;
        case 'Sơ Mi Nữ':
          clothingPrompt = 'Replace the outfit with a white formal button-down shirt for women.';
          break;
        case 'Sơ Mi Nam (Xanh Navy)':
          clothingPrompt = 'Replace the outfit with a navy blue formal button-down shirt for men.';
          break;
        case 'Sơ Mi Nữ (Xanh Nhạt)':
          clothingPrompt = 'Replace the outfit with a light blue formal button-down shirt for women.';
          break;
        case 'Polo Trắng':
          clothingPrompt = 'Replace the outfit with a white polo shirt.';
          break;
        case 'Áo Dài Trắng':
          clothingPrompt = 'Replace the outfit with a traditional Vietnamese white Ao Dai.';
          break;
        case 'Tùy Chỉnh':
          if (customClothingDescription.trim()) {
            clothingPrompt = `Replace the outfit with: ${customClothingDescription}.`;
          } else {
            clothingPrompt = 'Replace the outfit with the clothing provided in the reference image.';
          }
          break;
      }

      let bgPrompt = '';
      switch (bgColor) {
        case 'white': bgPrompt = 'solid white background'; break;
        case 'blue': bgPrompt = 'solid blue background'; break;
        case 'black': bgPrompt = 'solid black background'; break;
        case 'gray': bgPrompt = 'solid gray background'; break;
        case 'dark-gray': bgPrompt = 'solid dark gray background'; break;
        case 'dark-blue': bgPrompt = 'solid dark blue background'; break;
        case 'light-pink': bgPrompt = 'solid light pink background'; break;
      }

      let sizePrompt = '';
      let geminiAspectRatio: string | undefined = '3:4';
      let targetRatio = 3 / 4;

      switch (sizeOption) {
        case '5x5':
          sizePrompt = 'Set the frame to a 1x1 aspect ratio.';
          geminiAspectRatio = '1:1';
          targetRatio = 1 / 1;
          break;
        case '2x3': 
          sizePrompt = 'Keep the framing compatible with a 2:3 portrait ratio.'; 
          geminiAspectRatio = '2:3';
          targetRatio = 2 / 3;
          break;
        case '3x4': 
          sizePrompt = 'Keep the framing compatible with a 3:4 portrait ratio.'; 
          geminiAspectRatio = '3:4';
          targetRatio = 3 / 4;
          break;
        case '4x6': 
          sizePrompt = 'Keep the framing compatible with a 2:3 portrait ratio.'; 
          geminiAspectRatio = '2:3';
          targetRatio = 4 / 6;
          break;
        case '3.5x4.5': 
          sizePrompt = 'Keep the framing compatible with a 3.5:4.5 portrait ratio.'; 
          geminiAspectRatio = '3:4';
          targetRatio = 3.5 / 4.5;
          break;
        case '3.3x4.8': 
          sizePrompt = 'Keep the framing compatible with a 3.3:4.8 portrait ratio.'; 
          geminiAspectRatio = '3:4';
          targetRatio = 3.3 / 4.8;
          break;
        case '6x9':
          sizePrompt = 'Keep the framing compatible with a 2:3 portrait ratio.';
          geminiAspectRatio = '2:3';
          targetRatio = 6 / 9;
          break;
        case '5x7':
          sizePrompt = 'Keep the framing compatible with a 5:7 portrait ratio.';
          geminiAspectRatio = '3:4';
          targetRatio = 5 / 7;
          break;
        case 'Gốc':
          sizePrompt = 'Keep the exact original aspect ratio and framing of the image.';
          geminiAspectRatio = undefined;
          targetRatio = 0;
          break;
      }

      let retouchPrompt = '';
      if (skinSmooth > 0) {
        retouchPrompt += ` Apply subtle skin smoothing at ${skinSmooth}% intensity without changing facial structure or features.`;
      }
      if (removeBlemishes) {
        retouchPrompt += ` Gently remove temporary acne and blemishes only, preserving natural skin texture and permanent marks.`;
      }
      if (balanceFacialFeatures) {
        retouchPrompt += ` Very subtly balance facial symmetry while keeping the person's exact likeness intact.`;
      }

      let prompt = '';
      if (useManualPrompt && manualPrompt.trim() !== '') {
        prompt = manualPrompt;
      } else {
        const hasRetouch = retouchPrompt.trim().length > 0;
        const lightingInstruction = relightImage
          ? 'Relight the entire image evenly with soft, balanced professional studio lighting so the face, neck, and clothing have clean, flattering studio illumination.'
          : "Match the new clothing's lighting, shadows, and color tone to the original photo's existing lighting on the face and neck (do NOT relight the face or head).";

        const studioInstruction = studioStyle
          ? 'Edit the photo into a polished, high-definition professional studio headshot.'
          : "Perform a strict, localized photo edit on the provided image — ONLY edit the background and clothing, keeping the person's head, face, hair, neck, and posture completely untouched and unchanged.";

        const faceLockInstruction = (hasRetouch || studioStyle || relightImage)
          ? `STRICT FACE & HEAD PRESERVATION: Keep the person's exact face, eyes, eyebrows, nose, mouth, ears, jawline, neck, hair, hairline, head shape, and expression 100% identical to the original photo. Do NOT alter facial features or identity.${hasRetouch ? ` Only apply these requested retouches:${retouchPrompt}` : ''}`
          : `STRICT FACE & HEAD PRESERVATION: Do NOT alter, redraw, re-render, beautify, smooth, or relight the person's face, eyes, eyebrows, nose, mouth, ears, jawline, neck, skin texture, stubble, hair, hairline, head shape, or facial expression in any way. Keep every pixel of the face, hair, and head 100% identical to the original photo.`;

        prompt = `${studioInstruction} Background: replace only the background with a clean, uniform ${bgPrompt} while preserving natural hair edges. Clothing: ${clothingPrompt} ${lightingInstruction} ${faceLockInstruction} ${sizePrompt} Keep the original camera distance, head proportions, and straight posture unchanged, centered for an official ID photo.`;
      }

      const personBase64Data = originalImage.base64.split(',')[1];
      const personMimeType = originalImage.file.type;
      
      let clothingBase64Data: string | undefined = undefined;
      let clothingMimeType: string | undefined = undefined;
      
      if (clothingOption === 'Tùy Chỉnh' && customClothingImage.base64 && customClothingImage.file) {
        clothingBase64Data = customClothingImage.base64.split(',')[1];
        clothingMimeType = customClothingImage.file.type;
      }

      const result = await editImageWithGemini(
        personBase64Data, 
        personMimeType, 
        prompt,
        geminiAspectRatio,
        clothingBase64Data,
        clothingMimeType,
        imageSize
      );

      if (result.imageUrl) {
        setRawAiImage(result.imageUrl);

        try {
          const croppedBase64 = await cropImageToAspectRatio(result.imageUrl, targetRatio, faceZoom, verticalPan, undefined, undefined, horizontalPan);
          result.imageUrl = croppedBase64;
        } catch (cropErr) {
          console.error("Error cropping image:", cropErr);
        }
      }

      const finalResult: EditedImageResult = {
        ...result,
        title: 'Ảnh Thẻ',
        prompt: prompt,
      };

      setEditedResults([finalResult]);

      if (finalResult.imageUrl) {
        addToHistory({
            imageUrl: finalResult.imageUrl,
            prompt: finalResult.prompt,
            category: 'id'
        });
      }

    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Đã xảy ra lỗi không xác định.';
      setError(`Chỉnh sửa ảnh thất bại: ${errorMessage}`);
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  }, [originalImage, clothingOption, bgColor, sizeOption, skinSmooth, removeBlemishes, balanceFacialFeatures, studioStyle, relightImage, imageSize, useManualPrompt, manualPrompt, faceZoom, verticalPan, horizontalPan, customClothingImage, customClothingDescription]);

  const handleUseOriginal = useCallback(async () => {
    if (!originalImage.base64) {
      setError('Vui lòng tải ảnh lên trước.');
      return;
    }

    setIsLoading(true);
    setError(null);
    setAppliedSizeOption(sizeOption);

    try {
      const cleanSize = sizeOption.replace(' cm', '');
      let targetRatio = 1;

      switch (cleanSize) {
        case '5x5': targetRatio = 1; break;
        case '2x3': targetRatio = 2 / 3; break;
        case '3x4': targetRatio = 3 / 4; break;
        case '4x6': targetRatio = 4 / 6; break;
        case '3.5x4.5': targetRatio = 3.5 / 4.5; break;
        case '3.3x4.8': targetRatio = 3.3 / 4.8; break;
        case '6x9': targetRatio = 6 / 9; break;
        case '5x7': targetRatio = 5 / 7; break;
        case 'Gốc': targetRatio = 0; break;
      }

      setRawAiImage(originalImage.base64);
      
      let croppedBase64 = originalImage.base64;
      try {
        croppedBase64 = await cropImageToAspectRatio(originalImage.base64, targetRatio, faceZoom, verticalPan, undefined, undefined, horizontalPan);
      } catch (cropErr) {
        console.error("Error cropping image:", cropErr);
      }

      const finalResult: EditedImageResult = {
        imageUrl: croppedBase64,
        title: 'Ảnh Thẻ (Gốc)',
        prompt: 'Sử dụng ảnh gốc',
        text: null,
      };

      setEditedResults([finalResult]);

      addToHistory({
          imageUrl: finalResult.imageUrl,
          prompt: finalResult.prompt,
          category: 'id'
      });
    } catch (err) {
      setError('Đã xảy ra lỗi khi xử lý ảnh gốc.');
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  }, [originalImage, sizeOption, faceZoom, verticalPan, horizontalPan]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      {/* Controls Column */}
      <div className="lg:col-span-4 space-y-6 h-fit">
        <IdPhotoConfigPanel
          sizeOption={sizeOption}
          setSizeOption={setSizeOption}
          bgColor={bgColor}
          setBgColor={setBgColor}
          clothingOption={clothingOption}
          setClothingOption={setClothingOption}
          skinSmooth={skinSmooth}
          setSkinSmooth={setSkinSmooth}
          removeBlemishes={removeBlemishes}
          setRemoveBlemishes={setRemoveBlemishes}
          balanceFacialFeatures={balanceFacialFeatures}
          setBalanceFacialFeatures={setBalanceFacialFeatures}
          studioStyle={studioStyle}
          setStudioStyle={setStudioStyle}
          relightImage={relightImage}
          setRelightImage={setRelightImage}
          imageSize={imageSize}
          setImageSize={setImageSize}
          manualPrompt={manualPrompt}
          setManualPrompt={setManualPrompt}
          useManualPrompt={useManualPrompt}
          setUseManualPrompt={setUseManualPrompt}
          customClothingImage={customClothingImage}
          setCustomClothingImage={setCustomClothingImage}
          customClothingDescription={customClothingDescription}
          setCustomClothingDescription={setCustomClothingDescription}
          disabled={isLoading}
        />

        <div className="bg-slate-800/50 p-6 rounded-2xl shadow-lg border border-slate-700">
          <EditButton 
            onClick={handleEdit} 
            isLoading={isLoading}
            disabled={!originalImage.file}
          />
          <button
            type="button"
            onClick={handleUseOriginal}
            disabled={isLoading || !originalImage.file}
            className="mt-3 flex w-full justify-center items-center rounded-md bg-slate-700 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-slate-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            Dùng ảnh gốc
          </button>
          {error && <div className="mt-4"><ErrorMessage message={error} /></div>}
        </div>
      </div>

      {/* Results Column */}
      <div className="lg:col-span-8 flex flex-col gap-6">
        <ResultDisplay
          originalImageUrl={originalImage.base64}
          editedResults={editedResults}
          isLoading={isLoading}
          showIdPhotoGuide={true}
          sizeOption={appliedSizeOption}
          originalImageComponent={
            <div className="h-full w-full">
              <ImageUploader 
                onFileChange={handleFileChange} 
                previewUrl={originalImage.base64}
                showCameraButton={true}
                hideLabel={true}
                borderless={true}
              />
            </div>
          }
        />

        {/* Căn Chỉnh Khung Hình (Hiện khi có ảnh kết quả) */}
        {!isLoading && editedResults && editedResults.length > 0 && (
          <div className="bg-gray-900/50 p-6 rounded-2xl border border-gray-800">
            <h3 className="font-medium mb-4 text-white flex items-center gap-2">
              <svg className="w-5 h-5 text-purple-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
              </svg>
              Căn Chỉnh Khung Hình
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <div className="flex justify-between items-center text-sm mb-2">
                  <span className="text-white">Phóng To (Zoom)</span>
                  <NumericInput
                    value={faceZoom}
                    onChange={setFaceZoom}
                    min={1}
                    max={2}
                    step={0.01}
                    decimals={2}
                    suffix="x"
                  />
                </div>
                <input
                  type="range"
                  min="1"
                  max="2"
                  step="0.01"
                  value={faceZoom}
                  onChange={(e) => setFaceZoom(parseFloat(e.target.value))}
                  className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-purple-500"
                />
              </div>

              <div>
                <div className="flex justify-between items-center text-sm mb-2">
                  <span className="text-white">Lên/Xuống</span>
                  <NumericInput
                    value={verticalPan}
                    onChange={setVerticalPan}
                    min={-100}
                    max={100}
                    step={1}
                    suffix="%"
                  />
                </div>
                <input
                  type="range"
                  min="-100"
                  max="100"
                  step="1"
                  value={verticalPan}
                  onChange={(e) => setVerticalPan(parseInt(e.target.value))}
                  className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-purple-500"
                />
              </div>

              <div>
                <div className="flex justify-between items-center text-sm mb-2">
                  <span className="text-white">Trái/Phải</span>
                  <NumericInput
                    value={horizontalPan}
                    onChange={setHorizontalPan}
                    min={-100}
                    max={100}
                    step={1}
                    suffix="%"
                  />
                </div>
                <input
                  type="range"
                  min="-100"
                  max="100"
                  step="1"
                  value={horizontalPan}
                  onChange={(e) => setHorizontalPan(parseInt(e.target.value))}
                  className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-purple-500"
                />
              </div>
            </div>
            <p className="text-xs text-gray-500 mt-4 text-center">
              * Sử dụng thanh trượt hoặc nhập trực tiếp thông số để căn chỉnh khuôn mặt khớp với các đường gióng tiêu chuẩn trên ảnh.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
