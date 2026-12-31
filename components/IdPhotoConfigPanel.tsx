import React from 'react';

interface IdPhotoConfigPanelProps {
  sizeOption: string;
  setSizeOption: (val: string) => void;
  bgColor: string;
  setBgColor: (val: string) => void;
  clothingOption: string;
  setClothingOption: (val: string) => void;
  skinSmooth: number;
  setSkinSmooth: (val: number) => void;
  removeBlemishes: boolean;
  setRemoveBlemishes: (val: boolean) => void;
  balanceFacialFeatures: boolean;
  setBalanceFacialFeatures: (val: boolean) => void;
  studioStyle: boolean;
  setStudioStyle: (val: boolean) => void;
  relightImage: boolean;
  setRelightImage: (val: boolean) => void;
  imageSize: string;
  setImageSize: (val: string) => void;
  manualPrompt: string;
  setManualPrompt: (val: string) => void;
  useManualPrompt: boolean;
  setUseManualPrompt: (val: boolean) => void;
  customClothingImage?: { file: File | null; base64: string | null };
  setCustomClothingImage?: (val: { file: File | null; base64: string | null }) => void;
  customClothingDescription: string;
  setCustomClothingDescription: (val: string) => void;
  disabled?: boolean;
}

export const IdPhotoConfigPanel: React.FC<IdPhotoConfigPanelProps> = ({
  sizeOption, setSizeOption,
  bgColor, setBgColor,
  clothingOption, setClothingOption,
  skinSmooth, setSkinSmooth,
  removeBlemishes, setRemoveBlemishes,
  balanceFacialFeatures, setBalanceFacialFeatures,
  studioStyle, setStudioStyle,
  relightImage, setRelightImage,
  imageSize, setImageSize,
  manualPrompt, setManualPrompt,
  useManualPrompt, setUseManualPrompt,
  customClothingImage, setCustomClothingImage,
  customClothingDescription, setCustomClothingDescription,
  disabled
}) => {
  const sizeOptions = ['5x5', '2x3', '3x4', '4x6', '3.5x4.5', '3.3x4.8', '6x9', '5x7', 'Gốc'];
  const bgColors = [
    { id: 'white', class: 'bg-white border-gray-300' },
    { id: 'blue', class: 'bg-[#3b82f6] border-[#2563eb]' },
    { id: 'black', class: 'bg-[#000000] border-gray-700' },
    { id: 'gray', class: 'bg-[#e5e7eb] border-gray-400' },
    { id: 'dark-gray', class: 'bg-[#374151] border-[#1f2937]' },
    { id: 'dark-blue', class: 'bg-[#1e3a8a] border-[#1e40af]' },
    { id: 'light-pink', class: 'bg-[#fbcfe8] border-[#f9a8d4]' },
  ];
  const commonClothingOptions = [
    { id: 'Giữ Nguyên', label: 'Giữ Nguyên' },
    { id: 'Polo Trắng', label: 'Polo Trắng' },
    { id: 'Tùy Chỉnh', label: 'Tùy Chỉnh' },
  ];
  const maleClothingOptions = [
    { id: 'Sơ Mi Nam', label: 'Sơ Mi Trắng' },
    { id: 'Sơ Mi Nam (Xanh Navy)', label: 'Sơ Mi Xanh Navy' },
    { id: 'Vest Nam (Đen)', label: 'Vest Đen' },
  ];
  const femaleClothingOptions = [
    { id: 'Sơ Mi Nữ', label: 'Sơ Mi Trắng' },
    { id: 'Sơ Mi Nữ (Xanh Nhạt)', label: 'Sơ Mi Xanh Nhạt' },
    { id: 'Vest Nữ', label: 'Vest Nữ' },
    { id: 'Áo Dài Trắng', label: 'Áo Dài Trắng' },
  ];

  const handleCustomClothingUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && setCustomClothingImage) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setCustomClothingImage({ file, base64: reader.result as string });
      };
      reader.readAsDataURL(file);
    }
  };

  const resolutionOptions = sizeOption === 'Gốc' ? ['1K', '2K', '4K'] : ['1K', '2K'];

  const handleSizeSelect = (size: string) => {
    setSizeOption(size);
    if (size !== 'Gốc' && imageSize === '4K') {
      setImageSize('2K');
    }
  };

  return (
    <div className="bg-[#111827] rounded-xl p-6 border border-gray-800 text-gray-300">
      {/* Kích Thước */}
      <div className="mb-6">
        <div className="grid grid-cols-4 gap-3">
          {sizeOptions.map(size => (
            <button
              key={size}
              onClick={() => handleSizeSelect(size)}
              disabled={disabled}
              className={`py-2 px-4 rounded-lg text-sm border transition-colors ${
                sizeOption === size
                  ? 'bg-[#2D1B4E] border-purple-500 text-white'
                  : 'bg-[#1F2937] border-gray-700 hover:bg-gray-800'
              } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              {size}
            </button>
          ))}
        </div>
      </div>

      {/* Độ Phân Giải */}
      <div className="mb-6">
        <div className={`grid gap-3 ${resolutionOptions.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
          {resolutionOptions.map(res => (
            <button
              key={res}
              onClick={() => setImageSize(res)}
              disabled={disabled}
              className={`py-2 px-3 rounded-lg text-sm border transition-colors text-center ${
                imageSize === res
                  ? 'bg-[#164e63] border-cyan-500 text-white'
                  : 'bg-[#1F2937] border-gray-700 hover:bg-gray-800'
              } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              {res}
            </button>
          ))}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-700 mb-6">
        <button
          className={`flex-1 py-2 text-center font-medium text-sm transition-colors ${!useManualPrompt ? 'text-purple-400 border-b-2 border-purple-500' : 'text-gray-400 hover:text-gray-200'}`}
          onClick={() => setUseManualPrompt(false)}
          disabled={disabled}
        >
          Cấu Hình Tự Động
        </button>
        <button
          className={`flex-1 py-2 text-center font-medium text-sm transition-colors ${useManualPrompt ? 'text-purple-400 border-b-2 border-purple-500' : 'text-gray-400 hover:text-gray-200'}`}
          onClick={() => setUseManualPrompt(true)}
          disabled={disabled}
        >
          Nhập Prompt Thủ Công
        </button>
      </div>

      {!useManualPrompt ? (
        <>
          {/* Màu Nền */}
          <div className="mb-6">
            <div className="flex items-center gap-4 bg-[#1F2937] p-3 rounded-lg border border-gray-700">
              {bgColors.map(color => (
                <button
                  key={color.id}
                  onClick={() => setBgColor(color.id)}
                  disabled={disabled}
                  className={`w-8 h-8 rounded-full border-2 transition-transform ${
                    bgColor === color.id ? 'ring-2 ring-purple-500 ring-offset-2 ring-offset-[#1F2937] scale-110' : ''
                  } ${color.class} ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
                />
              ))}
            </div>
          </div>

          {/* Thay Trang Phục */}
          <div className="mb-6 space-y-4">
            {/* Chung */}
            <div>
              <div className="grid grid-cols-3 gap-2">
                {commonClothingOptions.map(clothing => (
                  <button
                    key={clothing.id}
                    onClick={() => setClothingOption(clothing.id)}
                    disabled={disabled}
                    className={`py-2 px-2.5 rounded-lg text-xs sm:text-sm border transition-colors text-center ${
                      clothingOption === clothing.id
                        ? 'bg-[#2D1B4E] border-purple-500 text-white font-medium'
                        : 'bg-[#1F2937] border-gray-700 hover:bg-gray-800'
                    } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
                  >
                    {clothing.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Trang Phục Nam */}
            <div className="p-3 rounded-lg bg-[#161F30] border border-gray-800">
              <div className="text-xs font-semibold uppercase tracking-wider text-cyan-400 mb-2.5">
                Trang Phục Nam
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {maleClothingOptions.map(clothing => (
                  <button
                    key={clothing.id}
                    onClick={() => setClothingOption(clothing.id)}
                    disabled={disabled}
                    className={`py-2 px-3 rounded-lg text-sm border transition-colors text-left ${
                      clothingOption === clothing.id
                        ? 'bg-[#2D1B4E] border-purple-500 text-white font-medium'
                        : 'bg-[#1F2937] border-gray-700 hover:bg-gray-800'
                    } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
                  >
                    {clothing.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Trang Phục Nữ */}
            <div className="p-3 rounded-lg bg-[#161F30] border border-gray-800">
              <div className="text-xs font-semibold uppercase tracking-wider text-pink-400 mb-2.5">
                Trang Phục Nữ
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {femaleClothingOptions.map(clothing => (
                  <button
                    key={clothing.id}
                    onClick={() => setClothingOption(clothing.id)}
                    disabled={disabled}
                    className={`py-2 px-3 rounded-lg text-sm border transition-colors text-left ${
                      clothingOption === clothing.id
                        ? 'bg-[#2D1B4E] border-purple-500 text-white font-medium'
                        : 'bg-[#1F2937] border-gray-700 hover:bg-gray-800'
                    } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
                  >
                    {clothing.label}
                  </button>
                ))}
              </div>
            </div>
            {clothingOption === 'Tùy Chỉnh' && (
              <div className="mt-3 p-3 bg-[#1F2937] rounded-lg border border-gray-700">
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Tải lên ảnh trang phục (Tùy chọn)
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleCustomClothingUpload}
                    disabled={disabled}
                    className="block w-full text-sm text-gray-400
                      file:mr-4 file:py-2 file:px-4
                      file:rounded-md file:border-0
                      file:text-sm file:font-semibold
                      file:bg-purple-500 file:text-white
                      hover:file:bg-purple-600
                      cursor-pointer"
                  />
                  {customClothingImage?.base64 && (
                    <div className="mt-3 relative w-20 h-20 rounded-md overflow-hidden border border-gray-600">
                      <img src={customClothingImage.base64} alt="Custom clothing" className="w-full h-full object-cover" />
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Tự mô tả trang phục
                  </label>
                  <textarea
                    value={customClothingDescription}
                    onChange={(e) => setCustomClothingDescription(e.target.value)}
                    disabled={disabled}
                    placeholder="Ví dụ: Áo sơ mi xanh nhạt, cà vạt đỏ..."
                    className="w-full h-20 bg-[#111827] border border-gray-600 rounded-lg p-2 text-sm text-gray-200 focus:ring-1 focus:ring-purple-500 outline-none resize-none"
                  />
                </div>
              </div>
            )}
          </div>

          <hr className="border-gray-800 my-6" />

          {/* Làm Đẹp Da & Xử Lý */}
          <div>
            <div className="mb-6">
              <div className="flex justify-between text-sm mb-2">
                <span className="text-white">Mịn Da (Skin Smooth)</span>
                <span className="text-gray-400">{skinSmooth}</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={skinSmooth}
                onChange={(e) => setSkinSmooth(parseInt(e.target.value))}
                disabled={disabled}
                className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-purple-500"
              />
            </div>

            <div className="space-y-4">
              <label className={`flex items-center gap-3 ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}>
                <input
                  type="checkbox"
                  checked={removeBlemishes}
                  onChange={(e) => setRemoveBlemishes(e.target.checked)}
                  disabled={disabled}
                  className="w-5 h-5 rounded border-gray-600 text-purple-500 focus:ring-purple-500 bg-gray-800"
                />
                <div>
                  <div className="text-sm font-medium text-white">Nhặt Mụn / Xóa Vết Xước</div>
                  <div className="text-xs text-gray-500">Acne & Blemish Removal</div>
                </div>
              </label>

              <label className={`flex items-center gap-3 ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}>
                <input
                  type="checkbox"
                  checked={balanceFacialFeatures}
                  onChange={(e) => setBalanceFacialFeatures(e.target.checked)}
                  disabled={disabled}
                  className="w-5 h-5 rounded border-gray-600 text-purple-500 focus:ring-purple-500 bg-gray-800"
                />
                <div className="text-sm font-medium text-white">Cân Bằng Ngũ Quan</div>
              </label>

              <label className={`flex items-center gap-3 ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}>
                <input
                  type="checkbox"
                  checked={studioStyle}
                  onChange={(e) => setStudioStyle(e.target.checked)}
                  disabled={disabled}
                  className="w-5 h-5 rounded border-gray-600 text-purple-500 focus:ring-purple-500 bg-gray-800"
                />
                <div>
                  <div className="text-sm font-medium text-white">Biến Ảnh Thành Ảnh Studio</div>
                  <div className="text-xs text-gray-500">Professional Studio Headshot</div>
                </div>
              </label>

              <label className={`flex items-center gap-3 ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}>
                <input
                  type="checkbox"
                  checked={relightImage}
                  onChange={(e) => setRelightImage(e.target.checked)}
                  disabled={disabled}
                  className="w-5 h-5 rounded border-gray-600 text-purple-500 focus:ring-purple-500 bg-gray-800"
                />
                <div>
                  <div className="text-sm font-medium text-white">Đánh Sáng Lại Toàn Bộ Ảnh</div>
                  <div className="text-xs text-gray-500">Studio Relighting</div>
                </div>
              </label>
            </div>
          </div>
        </>
      ) : (
        <div className="mb-6">
          <textarea
            value={manualPrompt}
            onChange={(e) => setManualPrompt(e.target.value)}
            disabled={disabled}
            placeholder="Nhập prompt tiếng Anh tại đây..."
            className="w-full h-32 bg-[#1F2937] border border-gray-700 rounded-lg p-3 text-sm text-gray-200 focus:ring-2 focus:ring-purple-500 focus:border-transparent resize-none"
          />
          <p className="text-xs text-gray-500 mt-2">
            Lưu ý: Hệ thống sẽ chỉ sử dụng chính xác câu prompt này của bạn mà không thêm bất kỳ từ khóa nào khác. (Kích thước khung hình và độ phân giải vẫn được áp dụng ở bước cắt ảnh).
          </p>
        </div>
      )}
    </div>
  );
};
