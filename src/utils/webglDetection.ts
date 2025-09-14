// WebGL capability detection and debugging utilities

export interface WebGLCapabilities {
  webgl2: boolean;
  webgl1: boolean;
  canvas2d: boolean;
  version?: string;
  vendor?: string;
  renderer?: string;
  maxTextureSize?: number;
  maxViewportDims?: number[];
  extensions?: string[];
}

export function detectWebGLCapabilities(canvas: HTMLCanvasElement): WebGLCapabilities {
  const capabilities: WebGLCapabilities = {
    webgl2: false,
    webgl1: false,
    canvas2d: false
  };

  // Test Canvas 2D
  try {
    const ctx2d = canvas.getContext('2d');
    capabilities.canvas2d = !!ctx2d;
  } catch (error) {
    console.warn('Canvas 2D not supported:', error);
  }

  // Test WebGL1
  try {
    const gl1 = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (gl1) {
      capabilities.webgl1 = true;
      capabilities.version = gl1.getParameter(gl1.VERSION);
      capabilities.vendor = gl1.getParameter(gl1.VENDOR);
      capabilities.renderer = gl1.getParameter(gl1.RENDERER);
      capabilities.maxTextureSize = gl1.getParameter(gl1.MAX_TEXTURE_SIZE);
      capabilities.maxViewportDims = gl1.getParameter(gl1.MAX_VIEWPORT_DIMS);
      capabilities.extensions = gl1.getSupportedExtensions() || [];
    }
  } catch (error) {
    console.warn('WebGL1 not supported:', error);
  }

  // Test WebGL2
  try {
    const gl2 = canvas.getContext('webgl2');
    if (gl2) {
      capabilities.webgl2 = true;
      capabilities.version = gl2.getParameter(gl2.VERSION);
      capabilities.vendor = gl2.getParameter(gl2.VENDOR);
      capabilities.renderer = gl2.getParameter(gl2.RENDERER);
      capabilities.maxTextureSize = gl2.getParameter(gl2.MAX_TEXTURE_SIZE);
      capabilities.maxViewportDims = gl2.getParameter(gl2.MAX_VIEWPORT_DIMS);
      capabilities.extensions = gl2.getSupportedExtensions() || [];
    }
  } catch (error) {
    console.warn('WebGL2 not supported:', error);
  }

  return capabilities;
}

export function logWebGLCapabilities(canvas: HTMLCanvasElement): void {
  const caps = detectWebGLCapabilities(canvas);
  
  console.log('=== WebGL Capabilities Detection ===');
  console.log('Canvas 2D:', caps.canvas2d ? '✅ Supported' : '❌ Not supported');
  console.log('WebGL1:', caps.webgl1 ? '✅ Supported' : '❌ Not supported');
  console.log('WebGL2:', caps.webgl2 ? '✅ Supported' : '❌ Not supported');
  
  if (caps.version) {
    console.log('Version:', caps.version);
  }
  if (caps.vendor) {
    console.log('Vendor:', caps.vendor);
  }
  if (caps.renderer) {
    console.log('Renderer:', caps.renderer);
  }
  if (caps.maxTextureSize) {
    console.log('Max Texture Size:', caps.maxTextureSize);
  }
  if (caps.maxViewportDims) {
    console.log('Max Viewport Dimensions:', caps.maxViewportDims);
  }
  if (caps.extensions && caps.extensions.length > 0) {
    console.log('Extensions:', caps.extensions.slice(0, 10).join(', '), 
                caps.extensions.length > 10 ? `... and ${caps.extensions.length - 10} more` : '');
  }
  console.log('=====================================');
}

export function getRecommendedRenderEngine(canvas: HTMLCanvasElement): 'webgl2' | 'webgl1' | 'canvas2d' {
  const caps = detectWebGLCapabilities(canvas);
  
  if (caps.webgl2) {
    return 'webgl2';
  } else if (caps.webgl1) {
    return 'webgl1';
  } else if (caps.canvas2d) {
    return 'canvas2d';
  } else {
    throw new Error('No supported rendering context found');
  }
}
