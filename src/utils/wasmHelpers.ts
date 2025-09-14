// WASM helpers for complex image processing operations
// These provide optimized implementations for pixel sort and JPEG operations

export interface WASMHelper {
  processPixelSort: (imageData: ImageData, params: any) => Promise<ImageData>;
  processJPEGGlitch: (imageData: ImageData, params: any) => Promise<ImageData>;
  dispose: () => void;
}

// Simple WASM-like implementation using Web Workers for heavy computations
export class WebWorkerWASMHelper implements WASMHelper {
  private workers: Worker[] = [];
  private workerIndex = 0;

  constructor() {
    // Create a pool of workers for parallel processing
    this.createWorkers();
  }

  private createWorkers(): void {
    const workerCount = Math.min(navigator.hardwareConcurrency || 4, 4);
    
    for (let i = 0; i < workerCount; i++) {
      const worker = new Worker(
        new URL('./imageProcessingWorker.ts', import.meta.url),
        { type: 'module' }
      );
      this.workers.push(worker);
    }
  }

  async processPixelSort(imageData: ImageData, params: any): Promise<ImageData> {
    return new Promise((resolve, reject) => {
      const worker = this.getWorker();
      const transferableData = imageData.data.buffer.slice();
      
      worker.postMessage({
        type: 'pixelSort',
        imageData: {
          data: new Uint8ClampedArray(transferableData),
          width: imageData.width,
          height: imageData.height
        },
        params
      }, [transferableData]);
      
      worker.onmessage = (e) => {
        if (e.data.error) {
          reject(new Error(e.data.error));
        } else {
          resolve(new ImageData(e.data.imageData.data, e.data.imageData.width, e.data.imageData.height));
        }
      };
      
      worker.onerror = (error) => {
        reject(error);
      };
    });
  }

  async processJPEGGlitch(imageData: ImageData, params: any): Promise<ImageData> {
    return new Promise((resolve, reject) => {
      const worker = this.getWorker();
      const transferableData = imageData.data.buffer.slice();
      
      worker.postMessage({
        type: 'jpegGlitch',
        imageData: {
          data: new Uint8ClampedArray(transferableData),
          width: imageData.width,
          height: imageData.height
        },
        params
      }, [transferableData]);
      
      worker.onmessage = (e) => {
        if (e.data.error) {
          reject(new Error(e.data.error));
        } else {
          resolve(new ImageData(e.data.imageData.data, e.data.imageData.width, e.data.imageData.height));
        }
      };
      
      worker.onerror = (error) => {
        reject(error);
      };
    });
  }

  private getWorker(): Worker {
    const worker = this.workers[this.workerIndex];
    this.workerIndex = (this.workerIndex + 1) % this.workers.length;
    return worker;
  }

  dispose(): void {
    this.workers.forEach(worker => worker.terminate());
    this.workers = [];
  }
}

// Fallback implementation using Canvas API and browser codecs
export class CanvasWASMHelper implements WASMHelper {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d')!;
  }

  async processPixelSort(imageData: ImageData, params: any): Promise<ImageData> {
    const { threshold = 0.5, intensity = 0.3 } = params;
    
    // Optimized pixel sort implementation
    const data = new Uint8ClampedArray(imageData.data);
    const width = imageData.width;
    const height = imageData.height;
    
    // Process in chunks to avoid blocking the main thread
    const chunkSize = Math.max(1, Math.floor(height / 10));
    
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
      
      // Yield control to prevent blocking
      if (startY % (chunkSize * 2) === 0) {
        await new Promise(resolve => setTimeout(resolve, 0));
      }
    }
    
    return new ImageData(data, width, height);
  }

  async processJPEGGlitch(imageData: ImageData, params: any): Promise<ImageData> {
    const { intensity = 0.3, quality = 0.3 } = params;
    
    // Simulate JPEG compression/decompression cycle
    this.canvas.width = imageData.width;
    this.canvas.height = imageData.height;
    this.ctx.putImageData(imageData, 0, 0);
    
    // Convert to JPEG and back to simulate compression artifacts
    const jpegBlob = await this.canvasToJPEG(quality);
    const jpegImage = await this.blobToImage(jpegBlob);
    
    // Draw the JPEG back to canvas
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.ctx.drawImage(jpegImage, 0, 0);
    
    // Get the compressed image data
    const compressedData = this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);
    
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

  private async canvasToJPEG(quality: number): Promise<Blob> {
    return new Promise((resolve, reject) => {
      this.canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve(blob);
          } else {
            reject(new Error('Failed to convert canvas to JPEG'));
          }
        },
        'image/jpeg',
        quality
      );
    });
  }

  private async blobToImage(blob: Blob): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Failed to load image from blob'));
      img.src = URL.createObjectURL(blob);
    });
  }

  dispose(): void {
    // Clean up canvas
    this.canvas.width = 0;
    this.canvas.height = 0;
  }
}

// GIF frame composition helper
export class GIFComposer {
  private frames: ImageData[] = [];
  private frameRate: number;
  private duration: number;

  constructor(frameRate: number = 10, duration: number = 1000) {
    this.frameRate = frameRate;
    this.duration = duration;
  }

  addFrame(imageData: ImageData): void {
    this.frames.push(imageData);
  }

  async composeFrames(): Promise<ImageData[]> {
    const totalFrames = Math.floor((this.duration / 1000) * this.frameRate);
    const composedFrames: ImageData[] = [];
    
    for (let i = 0; i < totalFrames; i++) {
      const frameIndex = Math.floor((i / totalFrames) * this.frames.length);
      const frame = this.frames[frameIndex];
      
      if (frame) {
        // Apply time-based jitter
        const time = i / this.frameRate;
        const jitteredFrame = await this.applyJitter(frame, time);
        composedFrames.push(jitteredFrame);
      }
    }
    
    return composedFrames;
  }

  private async applyJitter(imageData: ImageData, time: number): Promise<ImageData> {
    const data = new Uint8ClampedArray(imageData.data);
    const width = imageData.width;
    const height = imageData.height;
    
    // Apply time-based jitter
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const jitterX = Math.floor(Math.sin(time + x * 0.01) * 2);
        const jitterY = Math.floor(Math.cos(time + y * 0.01) * 2);
        
        const sourceX = Math.max(0, Math.min(width - 1, x + jitterX));
        const sourceY = Math.max(0, Math.min(height - 1, y + jitterY));
        
        const sourceIdx = (sourceY * width + sourceX) * 4;
        const targetIdx = (y * width + x) * 4;
        
        data[targetIdx] = imageData.data[sourceIdx];
        data[targetIdx + 1] = imageData.data[sourceIdx + 1];
        data[targetIdx + 2] = imageData.data[sourceIdx + 2];
        data[targetIdx + 3] = imageData.data[sourceIdx + 3];
      }
    }
    
    return new ImageData(data, width, height);
  }

  dispose(): void {
    this.frames = [];
  }
}

// Memory management utilities
export class MemoryManager {
  private static instance: MemoryManager;
  private memoryUsage = 0;
  private maxMemory = 100 * 1024 * 1024; // 100MB limit

  static getInstance(): MemoryManager {
    if (!MemoryManager.instance) {
      MemoryManager.instance = new MemoryManager();
    }
    return MemoryManager.instance;
  }

  allocate(size: number): boolean {
    if (this.memoryUsage + size > this.maxMemory) {
      return false;
    }
    this.memoryUsage += size;
    return true;
  }

  deallocate(size: number): void {
    this.memoryUsage = Math.max(0, this.memoryUsage - size);
  }

  getMemoryUsage(): number {
    return this.memoryUsage;
  }

  getMemoryLimit(): number {
    return this.maxMemory;
  }

  isMemoryAvailable(size: number): boolean {
    return this.memoryUsage + size <= this.maxMemory;
  }
}

// Factory function to create WASM helper
export function createWASMHelper(): WASMHelper {
  // Try Web Worker implementation first, fallback to Canvas
  if (typeof Worker !== 'undefined') {
    try {
      return new WebWorkerWASMHelper();
    } catch (error) {
      console.warn('Web Worker not available, falling back to Canvas implementation:', error);
    }
  }
  
  return new CanvasWASMHelper();
}
