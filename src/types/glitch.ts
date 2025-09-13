export interface GlitchParams {
  // RGB Shift
  intensity?: number;
  angle?: number;
  
  // Noise
  amount?: number;
  type?: 'random' | 'gaussian' | 'perlin';
  
  // Distortion
  strength?: number;
  frequency?: number;
  
  // Scanlines
  opacity?: number;
  count?: number;
  
  // Chromatic Aberration
  direction?: number;
  
  // Pixelate
  blockSize?: number;
  
  // Jitter
  jitterFrequency?: number;
  
  // Pixel Sort
  threshold?: number;
  
  // RGB Split
  redOffset?: number;
  greenOffset?: number;
  blueOffset?: number;
  
  // Datamosh
  corruptionChance?: number;
  
  // Compression Artifacts
  quality?: number;
  
  // GIF Jitter
  frameRate?: number;
  colorReduction?: number;
  
  // Posterize
  levels?: number;
}

export interface GlitchEffect {
  id: string;
  type: string;
  enabled: boolean;
  params: GlitchParams;
}

export interface WatermarkConfig {
  text: string;
  fontSize: number;
  color: string;
  opacity: number;
  position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'center';
  offset: { x: number; y: number };
}

export interface ExportOptions {
  format: 'png' | 'jpeg' | 'gif';
  quality: number;
  watermark: WatermarkConfig | null;
  animation?: {
    duration: number;
    frameRate: number;
  };
}
