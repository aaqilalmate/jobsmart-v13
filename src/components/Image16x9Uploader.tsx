import React, { useState, useRef } from 'react';
import {
  Image as ImageIcon,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Trash2,
} from 'lucide-react';

export interface NaturalImageUploaderProps {
  value: string | null | undefined;
  onChange: (dataUrl: string | null) => void;
  onFileChange?: (file: File | null) => void;
  label?: string;
  helperText?: string;
  accentColor?: 'blue' | 'emerald' | 'indigo';
  mode?: 'image' | 'logo';
  maxFileSizeMb?: number;
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

function formatAspectRatio(w: number, h: number): string {
  if (!w || !h) return 'Natural';
  const ratio = w / h;
  if (Math.abs(ratio - 16 / 9) <= 0.03) return '16:9';
  if (Math.abs(ratio - 4 / 3) <= 0.03) return '4:3';
  if (Math.abs(ratio - 2) <= 0.04) return '2:1';
  if (Math.abs(ratio - 1) <= 0.03) return '1:1';
  if (Math.abs(ratio - 9 / 16) <= 0.03) return '9:16';
  const divisor = gcd(Math.round(w), Math.round(h));
  const rw = Math.round(w / divisor);
  const rh = Math.round(h / divisor);
  if (rw > 32 || rh > 32) {
    return `${ratio.toFixed(2)}:1`;
  }
  return `${rw}:${rh}`;
}

function dataUrlToFile(dataUrl: string, filename: string): File {
  const arr = dataUrl.split(',');
  const mimeMatch = arr[0].match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/png';
  const ext = mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : 'jpg';
  const bstr = atob(arr[1] || '');
  let n = bstr.length;
  const u8arr = new Uint8Array(n);
  while (n--) {
    u8arr[n] = bstr.charCodeAt(n);
  }
  return new File([u8arr], `${filename.replace(/\.[^/.]+$/, '')}.${ext}`, { type: mime });
}

function optimizeNaturalDataUrl(
  img: HTMLImageElement,
  originalMime: string,
  rawDataUrl: string,
  mode: 'image' | 'logo'
): { dataUrl: string; width: number; height: number } {
  const srcW = img.naturalWidth || img.width || 1200;
  const srcH = img.naturalHeight || img.height || 675;

  const isTransparentCandidate =
    originalMime === 'image/png' || originalMime === 'image/webp';

  // Keep raw small PNG/WebP/JPEG intact without lossy recompression when <= ~480KB
  if (rawDataUrl.length <= 480_000 && srcW <= 1920 && srcH <= 1920) {
    return { dataUrl: rawDataUrl, width: srcW, height: srcH };
  }

  const maxDim = mode === 'logo' ? 600 : 1440;
  const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
  const targetW = Math.max(1, Math.round(srcW * scale));
  const targetH = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { dataUrl: rawDataUrl, width: srcW, height: srcH };
  }

  ctx.clearRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  // Preserve transparency for PNG/WebP logos & graphics
  if (isTransparentCandidate) {
    const webpResult = canvas.toDataURL('image/webp', 0.88);
    if (webpResult.startsWith('data:image/webp') && webpResult.length <= 680_000) {
      return { dataUrl: webpResult, width: targetW, height: targetH };
    }
    const pngResult = canvas.toDataURL('image/png');
    if (pngResult.length <= 680_000) {
      return { dataUrl: pngResult, width: targetW, height: targetH };
    }
  }

  // JPEG progressive compression for large photographic posters keeping exact natural aspect ratio
  if (!isTransparentCandidate) {
    ctx.globalCompositeOperation = 'destination-over';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.globalCompositeOperation = 'source-over';
  }

  let quality = 0.86;
  const outMime = isTransparentCandidate ? 'image/webp' : 'image/jpeg';
  let result = canvas.toDataURL(outMime, quality);
  while (result.length > 620_000 && quality > 0.45) {
    quality -= 0.08;
    result = canvas.toDataURL(outMime, quality);
  }
  return { dataUrl: result, width: targetW, height: targetH };
}

export const NaturalImageUploader: React.FC<NaturalImageUploaderProps> = ({
  value,
  onChange,
  onFileChange,
  label = 'Optional Image Banner / Poster',
  helperText,
  mode = 'image',
  maxFileSizeMb = 2,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'warning' | 'error';
    text: string;
  } | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const defaultHelperText =
    mode === 'logo'
      ? `Upload a clear bank logo (recommended 300×150px, max ${maxFileSizeMb}MB). Supports PNG, JPG, JPEG, WebP with transparency preserved.`
      : 'Upload any landscape, square, or portrait image (JPG, PNG, WebP). Your original aspect ratio is preserved without forced cropping.';

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type.toLowerCase()) && !file.type.startsWith('image/')) {
      setStatusMessage({
        type: 'error',
        text: 'Invalid file format. Please select a PNG, JPG, JPEG, or WebP image.',
      });
      return;
    }

    if (file.size > maxFileSizeMb * 1024 * 1024) {
      setStatusMessage({
        type: 'error',
        text: `File size exceeds ${maxFileSizeMb}MB limit. Please choose a smaller image file.`,
      });
      return;
    }

    setIsProcessing(true);
    setStatusMessage(null);

    const reader = new FileReader();
    reader.onload = () => {
      const rawDataUrl = reader.result as string;
      const img = new Image();
      img.onload = () => {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        const ratioText = formatAspectRatio(w, h);
        const optimized = optimizeNaturalDataUrl(img, file.type.toLowerCase(), rawDataUrl, mode);

        onChange(optimized.dataUrl);
        if (onFileChange) {
          onFileChange(dataUrlToFile(optimized.dataUrl, file.name));
        }

        setStatusMessage({
          type: 'success',
          text:
            mode === 'logo'
              ? `Logo ready (${w}×${h}px, ${ratioText} ratio).`
              : `Image ready in original ${ratioText} aspect ratio (${w}×${h}px) without cropping.`,
        });
        setIsProcessing(false);
      };
      img.onerror = () => {
        setStatusMessage({
          type: 'error',
          text: 'Could not read image dimensions. Please try another PNG, JPG, or WebP file.',
        });
        setIsProcessing(false);
      };
      img.src = rawDataUrl;
    };
    reader.onerror = () => {
      setStatusMessage({
        type: 'error',
        text: 'Failed to read selected file.',
      });
      setIsProcessing(false);
    };
    reader.readAsDataURL(file);
  };

  const handleClear = () => {
    onChange(null);
    if (onFileChange) onFileChange(null);
    setStatusMessage(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <label className="block text-sm font-bold text-slate-700 flex items-center gap-2">
          <ImageIcon className="w-4 h-4 text-blue-600" />
          {label}
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
            {mode === 'logo' ? '300×150 Recommended' : 'Natural Aspect Ratio'}
          </span>
        </label>
        {value && (
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 hover:text-rose-700 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" /> Remove Image
          </button>
        )}
      </div>

      <p className="text-xs text-slate-500">{helperText || defaultHelperText}</p>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/jpg,image/png,image/webp"
        onChange={handleFileSelect}
        className="hidden"
      />

      {statusMessage && (
        <div
          className={`p-3 rounded-xl border text-xs font-medium flex items-start gap-2.5 ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : statusMessage.type === 'warning'
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {statusMessage.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          )}
          <div className="flex-1">{statusMessage.text}</div>
        </div>
      )}

      {value ? (
        <div
          className={`relative rounded-xl overflow-hidden border border-slate-200 ${
            mode === 'logo' ? 'bg-white max-w-xs p-3' : 'bg-slate-50 max-w-xl'
          } shadow-xs group`}
        >
          <img
            src={value}
            alt="Uploaded Preview"
            className={`w-full h-auto ${
              mode === 'logo' ? 'max-h-28 object-contain' : 'max-h-96 object-contain mx-auto'
            }`}
          />
          <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-md bg-slate-900/80 backdrop-blur-sm text-white text-[11px] font-bold flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            {mode === 'logo' ? 'Logo Preview' : 'Full Natural Preview'}
          </div>
          <div className="absolute inset-0 bg-slate-900/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3.5 py-2 rounded-lg bg-white text-slate-900 text-xs font-bold shadow hover:bg-blue-50 transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" /> Replace
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="px-3.5 py-2 rounded-lg bg-rose-600 text-white text-xs font-bold shadow hover:bg-rose-700 transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" /> Remove
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isProcessing}
          className={`w-full ${
            mode === 'logo' ? 'max-w-sm py-6' : 'max-w-xl py-10'
          } rounded-xl border-2 border-dashed border-slate-300 hover:border-blue-500 bg-slate-50/70 hover:bg-blue-50/30 transition-all flex flex-col items-center justify-center px-6 text-center group cursor-pointer`}
        >
          <div className="w-11 h-11 rounded-xl bg-white border border-slate-200 shadow-xs flex items-center justify-center text-slate-500 group-hover:text-blue-600 group-hover:border-blue-200 transition-colors mb-2.5">
            <Upload className="w-5 h-5" />
          </div>
          <span className="text-sm font-bold text-slate-700 group-hover:text-blue-700">
            {isProcessing
              ? 'Processing image...'
              : mode === 'logo'
              ? 'Click to upload bank logo'
              : 'Click to upload image (any natural ratio)'}
          </span>
          <span className="text-xs text-slate-500 mt-1">
            Supports PNG, JPG, JPEG, WebP • Max {maxFileSizeMb}MB • No forced cropping
          </span>
        </button>
      )}
    </div>
  );
};

// Backward-compatible export alias for existing modules
export const Image16x9Uploader = NaturalImageUploader;
