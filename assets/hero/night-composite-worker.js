'use strict';
self.onmessage = event => {
  const { images, placement, width, height } = event.data;
  try {
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext('2d');
    if (!context || !('filter' in context)) throw new Error('Offscreen filters unavailable');
    // Keep the original sources, drawing order, filter and fractional placement.
    context.filter = 'brightness(0.68) saturate(0.88)';
    context.drawImage(images[0], 0, 0);
    context.filter = 'none';
    context.drawImage(images[2], placement.x, placement.y, placement.width, placement.height);
    context.filter = 'brightness(0.68) saturate(0.88)';
    context.drawImage(images[1], 0, 0);
    const bitmap = canvas.transferToImageBitmap();
    self.postMessage({ bitmap }, [bitmap]);
  } catch (error) {
    self.postMessage({ error: error.message });
  } finally {
    images.forEach(image => image.close());
  }
};
