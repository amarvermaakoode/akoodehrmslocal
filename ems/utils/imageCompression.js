/**
 * Compresses and resizes an image file using the Canvas API.
 * This helps in reducing the payload size for uploads, especially for mobile photos.
 * 
 * @param {File} file - The original image file.
 * @param {Object} options - Compression options.
 * @param {number} options.maxWidth - Maximum width of the compressed image (default: 1200).
 * @param {number} options.maxHeight - Maximum height of the compressed image (default: 1200).
 * @param {number} options.quality - JPEG quality (0.0 to 1.0, default: 0.7).
 * @returns {Promise<File>} - A promise that resolves to the compressed File object.
 */
export const compressImage = (file, { maxWidth = 1200, maxHeight = 1200, quality = 0.7 } = {}) => {
  return new Promise((resolve, reject) => {
    // If it's not an image or it's an SVG, don't compress
    if (!file.type.startsWith('image/') || file.type.includes('svg')) {
      return resolve(file);
    }

    // If file is already small (e.g. < 500KB), only compress if requested quality is low
    // However, for consistency and ensuring it's not a massive resolution, we still process it
    // if it's > 1MB.
    if (file.size < 500 * 1024 && file.type === 'image/jpeg') {
        // resolve(file); // Optional optimization: skip if already small
    }

    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target.result;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        // Calculate new dimensions while maintaining aspect ratio
        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        // Use better image smoothing
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, width, height);

        // Convert canvas to blob
        // We use image/jpeg for best compression-to-quality ratio and compatibility
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              return reject(new Error('Canvas to Blob conversion failed'));
            }
            
            // Create a new File object from the blob
            const compressedFile = new File([blob], file.name.replace(/\.[^/.]+$/, "") + ".jpg", {
              type: 'image/jpeg',
              lastModified: Date.now(),
            });

            // Only return the compressed file if it's actually smaller than the original
            // (unless the original was massive resolution and we needed to resize it)
            if (compressedFile.size < file.size || width !== img.width) {
                resolve(compressedFile);
            } else {
                resolve(file);
            }
          },
          'image/jpeg',
          quality
        );
      };
      img.onerror = (err) => reject(err);
    };
    reader.onerror = (err) => reject(err);
  });
};
