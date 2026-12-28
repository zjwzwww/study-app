// Canvas-based square center crop & JPEG compression for user avatars
// Keeps LocalStorage payload tiny (~10–25 KB) even for 12MP mobile photos.

const TARGET_SIZE = 200;
const INITIAL_QUALITY = 0.82;
const FALLBACK_QUALITY = 0.62;
const MAX_DATA_URL_BYTES = 120 * 1024;

export function compressAvatarImage(file: File): Promise<{
  dataUrl: string;
  sizeKB: number;
}> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('请选择图片格式文件（JPG / PNG / WebP）'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取图片失败，请重试'));
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) {
        reject(new Error('图片内容为空'));
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('图片解码失败，请换一张图片试试'));
      img.onload = () => {
        try {
          const side = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
          const sx = Math.max(0, Math.floor(((img.naturalWidth || img.width) - side) / 2));
          const sy = Math.max(0, Math.floor(((img.naturalHeight || img.height) - side) / 2));

          const canvas = document.createElement('canvas');
          canvas.width = TARGET_SIZE;
          canvas.height = TARGET_SIZE;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('当前环境不支持 Canvas 压缩'));
            return;
          }

          // White background for transparent PNGs converted to JPEG
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, TARGET_SIZE, TARGET_SIZE);
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, sx, sy, side, side, 0, 0, TARGET_SIZE, TARGET_SIZE);

          let dataUrl = canvas.toDataURL('image/jpeg', INITIAL_QUALITY);
          if (dataUrl.length > MAX_DATA_URL_BYTES) {
            dataUrl = canvas.toDataURL('image/jpeg', FALLBACK_QUALITY);
          }

          const sizeKB = Math.max(1, Math.round((dataUrl.length * 3) / 4 / 1024));
          resolve({ dataUrl, sizeKB });
        } catch {
          reject(new Error('图片裁切压缩失败，请重试'));
        }
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}
