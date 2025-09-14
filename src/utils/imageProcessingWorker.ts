// Web Worker for heavy image processing operations
// This runs in a separate thread to avoid blocking the main UI

interface WorkerMessage {
  type: 'pixelSort' | 'jpegGlitch';
  imageData: {
    data: Uint8ClampedArray;
    width: number;
    height: number;
  };
  params: any;
}

interface WorkerResponse {
  imageData?: {
    data: Uint8ClampedArray;
    width: number;
    height: number;
  };
  error?: string;
}

self.onmessage = async (e: MessageEvent<WorkerMessage>) => {
  try {
    const { type, imageData, params } = e.data;
    let result: ImageData;

    switch (type) {
      case 'pixelSort':
        result = await processPixelSort(imageData, params);
        break;
      case 'jpegGlitch':
        result = await processJPEGGlitch(imageData, params);
        break;
      default:
        throw new Error(`Unknown processing type: ${type}`);
    }

    const response: WorkerResponse = {
      imageData: {
        data: result.data,
        width: result.width,
        height: result.height
      }
    };

    self.postMessage(response);
  } catch (error) {
    const response: WorkerResponse = {
      error: error instanceof Error ? error.message : 'Unknown error'
    };
    self.postMessage(response);
  }
};

async function processPixelSort(imageData: { data: Uint8ClampedArray; width: number; height: number }, params: any): Promise<ImageData> {
  const { threshold = 0.5, intensity = 0.3 } = params;
  const data = new Uint8ClampedArray(imageData.data);
  const width = imageData.width;
  const height = imageData.height;

  // Process in chunks to allow yielding
  const chunkSize = Math.max(1, Math.floor(height / 20));
  
  for (let startY = 0; startY < height; startY += chunkSize) {
    const endY = Math.min(startY + chunkSize, height);
    
    for (let y = startY; y < endY; y++) {
      const row = [];
      
      // Collect pixels in the row
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 4;
        const brightness = (data[idx] + data[idx + 1] + data[idx + 2]) / 3;
        row.push({ idx, brightness, x });
      }
      
      // Sort pixels by brightness with random skip
      const sortedRow = row.sort((a, b) => {
        if (Math.random() > intensity) return 0;
        return a.brightness - b.brightness;
      });
      
      // Apply sorted pixels back
      for (let x = 0; x < width; x++) {
        const originalIdx = (y * width + x) * 4;
        const sortedIdx = sortedRow[x].idx;
        
        data[originalIdx] = imageData.data[sortedIdx];
        data[originalIdx + 1] = imageData.data[sortedIdx + 1];
        data[originalIdx + 2] = imageData.data[sortedIdx + 2];
        data[originalIdx + 3] = imageData.data[sortedIdx + 3];
      }
    }
    
    // Yield control periodically
    if (startY % (chunkSize * 2) === 0) {
      await new Promise(resolve => setTimeout(resolve, 0));
    }
  }

  return new ImageData(data, width, height);
}

async function processJPEGGlitch(imageData: { data: Uint8ClampedArray; width: number; height: number }, params: any): Promise<ImageData> {
  const { intensity = 0.3, quality = 0.3 } = params;
  
  // Create a temporary canvas for JPEG compression simulation
  const canvas = new OffscreenCanvas(imageData.width, imageData.height);
  const ctx = canvas.getContext('2d')!;
  
  // Draw the image data
  const imgData = new ImageData(imageData.data, imageData.width, imageData.height);
  ctx.putImageData(imgData, 0, 0);
  
  // Convert to JPEG blob
  const jpegBlob = await canvas.convertToBlob({
    type: 'image/jpeg',
    quality: quality
  });
  
  // Create image from blob
  const bitmap = await createImageBitmap(jpegBlob);
  
  // Draw the compressed image back
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0);
  
  // Get the compressed image data
  const compressedData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  
  // Blend with original based on intensity
  const result = new Uint8ClampedArray(imageData.data);
  for (let i = 0; i < result.length; i += 4) {
    result[i] = Math.floor(imageData.data[i] * (1 - intensity) + compressedData.data[i] * intensity);
    result[i + 1] = Math.floor(imageData.data[i + 1] * (1 - intensity) + compressedData.data[i + 1] * intensity);
    result[i + 2] = Math.floor(imageData.data[i + 2] * (1 - intensity) + compressedData.data[i + 2] * intensity);
    result[i + 3] = imageData.data[i + 3]; // Alpha unchanged
  }
  
  return new ImageData(result, imageData.width, imageData.height);
}
