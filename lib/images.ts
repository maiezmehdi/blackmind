// Generated and imported pictures can weigh several MB each. A course has a
// dozen of them, so they are resized and recompressed before being saved.
export const shrinkImage = (src: string, max = 1400, quality = 0.82): Promise<string> =>
  new Promise((resolve) => {
    if (!src.startsWith('data:image/') || src.startsWith('data:image/svg')) { resolve(src); return; }
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * k));
      c.height = Math.max(1, Math.round(img.naturalHeight * k));
      const ctx = c.getContext('2d');
      if (!ctx) { resolve(src); return; }
      ctx.drawImage(img, 0, 0, c.width, c.height);
      const out = c.toDataURL('image/webp', quality);
      resolve(out.length < src.length ? out : src);
    };
    img.onerror = () => resolve(src);
    img.src = src;
  });

export const readImageFile = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) { reject(new Error('not_image')); return; }
    const reader = new FileReader();
    reader.onload = () => resolve(shrinkImage(String(reader.result)));
    reader.onerror = () => reject(new Error('unreadable'));
    reader.readAsDataURL(file);
  });
