export const COVER_IMAGE_GUIDELINES = {
  recommendedWidth: 840,
  recommendedHeight: 1160,
  minWidth: 420,
  minHeight: 580,
  maxWidth: 900,
  maxHeight: 1320,
  aspectLabel: "5:7 portrait",
} as const;

export interface CoverImageInspection {
  width: number;
  height: number;
  warning: string | null;
}

/**
 * Inspects a user-selected image file's natural dimensions and returns a helpful
 * non-blocking warning if the photo is low-resolution or wide landscape.
 */
export function inspectCoverImageFile(file: File): Promise<CoverImageInspection> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      URL.revokeObjectURL(objectUrl);

      let warning: string | null = null;
      if (w < COVER_IMAGE_GUIDELINES.minWidth || h < COVER_IMAGE_GUIDELINES.minHeight) {
        warning = `Low resolution (${w} × ${h} px) — may look soft when zoomed or printed. Recommended: ${COVER_IMAGE_GUIDELINES.recommendedWidth} × ${COVER_IMAGE_GUIDELINES.recommendedHeight} px (${COVER_IMAGE_GUIDELINES.aspectLabel}).`;
      } else if (w > h * 1.1) {
        warning = `Landscape image (${w} × ${h} px) — left & right edges will be cropped to fit the 5:7 vertical card cover.`;
      }

      resolve({ width: w, height: h, warning });
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not read image dimensions"));
    };

    img.src = objectUrl;
  });
}

/**
 * Compresses and resizes a user-selected photo or card scan into an optimized
 * JPEG data URL sized cleanly for Retina card rendering and offline HTML/PDF exports.
 */
export function fileToOptimizedDataUrl(
  file: File,
  maxWidth = COVER_IMAGE_GUIDELINES.maxWidth,
  maxHeight = COVER_IMAGE_GUIDELINES.maxHeight
): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        const scale = Math.min(
          1,
          maxWidth / Math.max(1, img.naturalWidth),
          maxHeight / Math.max(1, img.naturalHeight)
        );
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));

        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error("Canvas 2D context unavailable"));
          return;
        }
        ctx.fillStyle = "#FAF5EB";
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.86);
        URL.revokeObjectURL(objectUrl);
        resolve(dataUrl);
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not read image file"));
    };

    img.src = objectUrl;
  });
}
