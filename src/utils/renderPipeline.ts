import { GlitchEffect } from '../types/glitch';
import { RenderEngine, createRenderEngine } from './renderEngine';
import { WASMHelper, createWASMHelper, GIFComposer } from './wasmHelpers';
import { MemoryManager } from './wasmHelpers';

export interface RenderPipelineConfig {
  targetFPS: number;
  debounceMs: number;
  maxMemoryMB: number;
  enableWebGL: boolean;
  enableWASM: boolean;
}

export interface RenderRequest {
  id: string;
  sourceImage: HTMLImageElement;
  effects: GlitchEffect[];
  priority: number;
  timestamp: number;
}

export class RenderPipeline {
  private renderEngine: RenderEngine;
  private wasmHelper: WASMHelper;
  private memoryManager: MemoryManager;
  private config: RenderPipelineConfig;
  
  private renderQueue: RenderRequest[] = [];
  private activeRequest: RenderRequest | null = null;
  private animationId: number | null = null;
  private lastRenderTime = 0;
  private frameCount = 0;
  private fpsCounter = 0;
  private lastFpsTime = 0;
  
  private gifComposer: GIFComposer | null = null;
  private isRendering = false;
  private pendingEffects: GlitchEffect[] = [];

  constructor(canvas: HTMLCanvasElement, config: Partial<RenderPipelineConfig> = {}) {
    this.config = {
      targetFPS: 60,
      debounceMs: 16,
      maxMemoryMB: 100,
      enableWebGL: true,
      enableWASM: true,
      ...config
    };

    this.memoryManager = MemoryManager.getInstance();
    this.renderEngine = createRenderEngine(canvas);
    this.wasmHelper = createWASMHelper();
    
    this.startRenderLoop();
  }

  private startRenderLoop(): void {
    const render = (timestamp: number) => {
      this.updateFPS(timestamp);
      this.processRenderQueue();
      this.animationId = requestAnimationFrame(render);
    };
    
    this.animationId = requestAnimationFrame(render);
  }

  private updateFPS(timestamp: number): void {
    this.frameCount++;
    
    if (timestamp - this.lastFpsTime >= 1000) {
      this.fpsCounter = this.frameCount;
      this.frameCount = 0;
      this.lastFpsTime = timestamp;
    }
  }

  private processRenderQueue(): void {
    if (this.isRendering || this.renderQueue.length === 0) {
      return;
    }

    // Sort by priority and timestamp
    this.renderQueue.sort((a, b) => {
      if (a.priority !== b.priority) {
        return b.priority - a.priority; // Higher priority first
      }
      return a.timestamp - b.timestamp; // Older requests first
    });

    const request = this.renderQueue.shift()!;
    this.activeRequest = request;
    this.renderRequest(request);
  }

  private async renderRequest(request: RenderRequest): Promise<void> {
    this.isRendering = true;
    
    try {
      const now = performance.now();
      const deltaTime = now - this.lastRenderTime;
      
      // Throttle rendering based on target FPS
      const minFrameTime = 1000 / this.config.targetFPS;
      if (deltaTime < minFrameTime) {
        // Re-queue the request for later
        this.renderQueue.unshift(request);
        this.isRendering = false;
        return;
      }
      
      this.lastRenderTime = now;
      
      // Check memory availability
      const imageSize = request.sourceImage.width * request.sourceImage.height * 4;
      if (!this.memoryManager.isMemoryAvailable(imageSize)) {
        console.warn('Insufficient memory for rendering, skipping frame');
        this.isRendering = false;
        return;
      }
      
      // Allocate memory
      this.memoryManager.allocate(imageSize);
      
      // Separate effects by processing type
      const webglEffects = request.effects.filter(e => this.isWebGLEffect(e.type));
      const wasmEffects = request.effects.filter(e => this.isWASMEffect(e.type));
      const canvasEffects = request.effects.filter(e => this.isCanvasEffect(e.type));
      
      // Process effects in order
      let currentImage = request.sourceImage;
      
      // WebGL effects first (fastest)
      if (webglEffects.length > 0) {
        await this.renderEngine.render(currentImage, webglEffects);
        currentImage = this.renderEngine.getCanvas();
      }
      
      // WASM effects (for complex operations)
      if (wasmEffects.length > 0 && this.config.enableWASM) {
        currentImage = await this.processWASMEffects(currentImage, wasmEffects);
      }
      
      // Canvas effects (fallback)
      if (canvasEffects.length > 0) {
        await this.renderEngine.render(currentImage, canvasEffects);
      }
      
      // Handle GIF composition for animated effects
      if (this.hasAnimatedEffects(request.effects)) {
        await this.processAnimatedEffects(request);
      }
      
    } catch (error) {
      console.error('Render error:', error);
    } finally {
      this.isRendering = false;
      this.activeRequest = null;
      
      // Deallocate memory
      const imageSize = request.sourceImage.width * request.sourceImage.height * 4;
      this.memoryManager.deallocate(imageSize);
    }
  }

  private isWebGLEffect(effectType: string): boolean {
    const webglEffects = ['rgbSplit', 'noise', 'scanlines', 'posterize', 'chromaticAberration'];
    return webglEffects.includes(effectType);
  }

  private isWASMEffect(effectType: string): boolean {
    const wasmEffects = ['pixelSort', 'datamosh', 'compressionArtifacts'];
    return wasmEffects.includes(effectType);
  }

  private isCanvasEffect(effectType: string): boolean {
    const canvasEffects = ['distortion', 'pixelate', 'jitter', 'gifJitter'];
    return canvasEffects.includes(effectType);
  }

  private hasAnimatedEffects(effects: GlitchEffect[]): boolean {
    return effects.some(e => e.enabled && (e.type === 'jitter' || e.type === 'gifJitter'));
  }

  private async processWASMEffects(sourceImage: HTMLImageElement, effects: GlitchEffect[]): Promise<HTMLImageElement> {
    // Convert image to ImageData
    const canvas = document.createElement('canvas');
    canvas.width = sourceImage.width;
    canvas.height = sourceImage.height;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(sourceImage, 0, 0);
    
    let imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    
    // Process each WASM effect
    for (const effect of effects) {
      if (!effect.enabled) continue;
      
      switch (effect.type) {
        case 'pixelSort':
          imageData = await this.wasmHelper.processPixelSort(imageData, effect.params);
          break;
        case 'datamosh':
        case 'compressionArtifacts':
          imageData = await this.wasmHelper.processJPEGGlitch(imageData, effect.params);
          break;
      }
    }
    
    // Convert back to image
    ctx.putImageData(imageData, 0, 0);
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.src = canvas.toDataURL();
    });
  }

  private async processAnimatedEffects(request: RenderRequest): Promise<void> {
    if (!this.gifComposer) {
      this.gifComposer = new GIFComposer(10, 1000);
    }
    
    // Generate frames for animated effects
    const frameCount = 10;
    for (let i = 0; i < frameCount; i++) {
      const time = i / frameCount;
      const animatedEffects = this.applyTimeToEffects(request.effects, time);
      
      await this.renderEngine.render(request.sourceImage, animatedEffects);
      const frameData = this.renderEngine.getCanvas().getContext('2d')!.getImageData(
        0, 0, request.sourceImage.width, request.sourceImage.height
      );
      
      this.gifComposer.addFrame(frameData);
    }
    
    // Compose final frames
    const composedFrames = await this.gifComposer.composeFrames();
    
    // Render the composed frames (this would typically be handled by the UI)
    console.log(`Generated ${composedFrames.length} animated frames`);
  }

  private applyTimeToEffects(effects: GlitchEffect[], time: number): GlitchEffect[] {
    return effects.map(effect => {
      if (effect.type === 'jitter' || effect.type === 'gifJitter') {
        return {
          ...effect,
          params: {
            ...effect.params,
            time: time
          }
        };
      }
      return effect;
    });
  }

  // Public API
  public queueRender(sourceImage: HTMLImageElement, effects: GlitchEffect[], priority: number = 0): string {
    const requestId = `render_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const request: RenderRequest = {
      id: requestId,
      sourceImage,
      effects,
      priority,
      timestamp: performance.now()
    };
    
    // Debounce similar requests
    this.debounceRequest(request);
    
    return requestId;
  }

  private debounceRequest(newRequest: RenderRequest): void {
    // Remove similar requests from queue
    this.renderQueue = this.renderQueue.filter(req => 
      !this.isSimilarRequest(req, newRequest)
    );
    
    // Add new request
    this.renderQueue.push(newRequest);
  }

  private isSimilarRequest(req1: RenderRequest, req2: RenderRequest): boolean {
    // Consider requests similar if they have the same effects and image
    if (req1.sourceImage !== req2.sourceImage) return false;
    if (req1.effects.length !== req2.effects.length) return false;
    
    return req1.effects.every((effect1, index) => {
      const effect2 = req2.effects[index];
      return effect1.type === effect2.type && 
             effect1.enabled === effect2.enabled &&
             JSON.stringify(effect1.params) === JSON.stringify(effect2.params);
    });
  }

  public getFPS(): number {
    return this.fpsCounter;
  }

  public getMemoryUsage(): number {
    return this.memoryManager.getMemoryUsage();
  }

  public getMemoryLimit(): number {
    return this.memoryManager.getMemoryLimit();
  }

  public getQueueLength(): number {
    return this.renderQueue.length;
  }

  public isRenderingActive(): boolean {
    return this.isRendering;
  }

  public updateConfig(newConfig: Partial<RenderPipelineConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  public dispose(): void {
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
    }
    
    this.renderEngine.dispose();
    this.wasmHelper.dispose();
    
    if (this.gifComposer) {
      this.gifComposer.dispose();
    }
    
    this.renderQueue = [];
    this.activeRequest = null;
  }
}

// Factory function
export function createRenderPipeline(canvas: HTMLCanvasElement, config?: Partial<RenderPipelineConfig>): RenderPipeline {
  return new RenderPipeline(canvas, config);
}
