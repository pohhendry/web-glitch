import { GlitchEffect, GlitchParams } from '../types/glitch';

export interface RenderEngine {
  render: (sourceImage: HTMLImageElement, effects: GlitchEffect[]) => Promise<void>;
  dispose: () => void;
  getCanvas: () => HTMLCanvasElement;
}

export interface RenderPipeline {
  sourceBitmap: ImageBitmap | null;
  workingTexture: WebGLTexture | null;
  outputCanvas: HTMLCanvasElement;
  framebuffers: WebGLFramebuffer[];
  textures: WebGLTexture[];
}

// Memory management constants
const MAX_IMAGE_SIZE = 2048; // Maximum dimension for memory safety
const MAX_TEXTURE_SIZE = 4096; // WebGL texture size limit

// WebGL2 Fragment Shaders
const VERTEX_SHADER = `#version 300 es
in vec2 a_position;
in vec2 a_texCoord;
out vec2 v_texCoord;

void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
  v_texCoord = a_texCoord;
}`;

const FRAGMENT_SHADER_BASE = `#version 300 es
precision highp float;

in vec2 v_texCoord;
out vec4 fragColor;

uniform sampler2D u_texture;
uniform vec2 u_resolution;
uniform float u_time;

void main() {
  vec2 uv = v_texCoord;
  vec4 color = texture(u_texture, uv);
  fragColor = color;
}`;

// Effect-specific shaders
const RGB_SPLIT_SHADER = `#version 300 es
precision highp float;

in vec2 v_texCoord;
out vec4 fragColor;

uniform sampler2D u_texture;
uniform vec2 u_resolution;
uniform float u_redOffset;
uniform float u_greenOffset;
uniform float u_blueOffset;
uniform float u_intensity;

void main() {
  vec2 uv = v_texCoord;
  vec2 pixelSize = 1.0 / u_resolution;
  
  float r = texture(u_texture, uv + vec2(u_redOffset * u_intensity * pixelSize.x, 0.0)).r;
  float g = texture(u_texture, uv + vec2(u_greenOffset * u_intensity * pixelSize.x, 0.0)).g;
  float b = texture(u_texture, uv + vec2(u_blueOffset * u_intensity * pixelSize.x, 0.0)).b;
  float a = texture(u_texture, uv).a;
  
  fragColor = vec4(r, g, b, a);
}`;

const NOISE_SHADER = `#version 300 es
precision highp float;

in vec2 v_texCoord;
out vec4 fragColor;

uniform sampler2D u_texture;
uniform vec2 u_resolution;
uniform float u_amount;
uniform float u_type;
uniform float u_time;

float random(vec2 st) {
  return fract(sin(dot(st.xy, vec2(12.9898, 78.233))) * 43758.5453123);
}

float noise(vec2 st) {
  vec2 i = floor(st);
  vec2 f = fract(st);
  float a = random(i);
  float b = random(i + vec2(1.0, 0.0));
  float c = random(i + vec2(0.0, 1.0));
  float d = random(i + vec2(1.0, 1.0));
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
}

void main() {
  vec4 color = texture(u_texture, v_texCoord);
  vec2 st = v_texCoord * u_resolution;
  
  float noiseValue = 0.0;
  if (u_type < 0.33) {
    noiseValue = random(st + u_time) - 0.5;
  } else if (u_type < 0.66) {
    noiseValue = noise(st * 0.1 + u_time) * 0.5;
  } else {
    noiseValue = sin(st.x * 0.1 + u_time) * cos(st.y * 0.1 + u_time) * 0.3;
  }
  
  color.rgb += noiseValue * u_amount;
  fragColor = color;
}`;

const SCANLINES_SHADER = `#version 300 es
precision highp float;

in vec2 v_texCoord;
out vec4 fragColor;

uniform sampler2D u_texture;
uniform vec2 u_resolution;
uniform float u_opacity;
uniform float u_count;

void main() {
  vec4 color = texture(u_texture, v_texCoord);
  float scanline = sin(v_texCoord.y * u_resolution.y * u_count * 3.14159) * u_opacity;
  color.rgb -= scanline;
  fragColor = color;
}`;

const POSTERIZE_SHADER = `#version 300 es
precision highp float;

in vec2 v_texCoord;
out vec4 fragColor;

uniform sampler2D u_texture;
uniform vec2 u_resolution;
uniform float u_levels;
uniform float u_intensity;

void main() {
  vec4 color = texture(u_texture, v_texCoord);
  float step = 1.0 / u_levels;
  vec3 posterized = floor(color.rgb / step) * step;
  color.rgb = mix(color.rgb, posterized, u_intensity);
  fragColor = color;
}`;

const CHROMATIC_ABERRATION_SHADER = `#version 300 es
precision highp float;

in vec2 v_texCoord;
out vec4 fragColor;

uniform sampler2D u_texture;
uniform vec2 u_resolution;
uniform float u_strength;
uniform float u_direction;

void main() {
  vec2 uv = v_texCoord;
  vec2 pixelSize = 1.0 / u_resolution;
  vec2 offset = vec2(cos(u_direction), sin(u_direction)) * u_strength * 5.0 * pixelSize;
  
  float r = texture(u_texture, uv + offset).r;
  float g = texture(u_texture, uv).g;
  float b = texture(u_texture, uv - offset).b;
  float a = texture(u_texture, uv).a;
  
  fragColor = vec4(r, g, b, a);
}`;

export class WebGL2RenderEngine implements RenderEngine {
  private gl: WebGL2RenderingContext;
  private canvas: HTMLCanvasElement;
  private pipeline: RenderPipeline;
  private programs: Map<string, WebGLProgram> = new Map();
  private vertexBuffer: WebGLBuffer | null = null;
  private texCoordBuffer: WebGLBuffer | null = null;
  private animationId: number | null = null;
  private lastRenderTime = 0;
  private renderQueue: (() => void)[] = [];

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    
    // Try to get WebGL2 context with proper attributes
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance'
    });
    
    if (!gl) {
      console.error('WebGL2 context creation failed');
      throw new Error('WebGL2 not supported or context creation failed');
    }
    
    this.gl = gl;
    console.log('WebGL2 context created successfully');

    this.pipeline = {
      sourceBitmap: null,
      workingTexture: null,
      outputCanvas: canvas,
      framebuffers: [],
      textures: []
    };

    this.initializeWebGL();
    this.setupBuffers();
    this.compileShaders();
  }

  private initializeWebGL(): void {
    const gl = this.gl;
    
    try {
      // Check WebGL2 support
      if (!gl.getParameter(gl.VERSION).includes('WebGL 2.0')) {
        throw new Error('WebGL 2.0 not supported');
      }
      
      console.log('WebGL2 version:', gl.getParameter(gl.VERSION));
      console.log('WebGL2 vendor:', gl.getParameter(gl.VENDOR));
      console.log('WebGL2 renderer:', gl.getParameter(gl.RENDERER));
      
      // Enable blending
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      
      // Set viewport
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      
      // Create framebuffers for ping-pong rendering
      for (let i = 0; i < 2; i++) {
        const framebuffer = gl.createFramebuffer();
        const texture = gl.createTexture();
        
        if (framebuffer && texture) {
          this.pipeline.framebuffers.push(framebuffer);
          this.pipeline.textures.push(texture);
        } else {
          throw new Error(`Failed to create framebuffer ${i}`);
        }
      }
      
      console.log('WebGL2 initialization successful');
    } catch (error) {
      console.error('WebGL2 initialization failed:', error);
      throw error;
    }
  }

  private setupBuffers(): void {
    const gl = this.gl;
    
    // Create vertex buffer (full-screen quad)
    this.vertexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vertexBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
      -1, -1,
       1, -1,
      -1,  1,
       1,  1,
    ]), gl.STATIC_DRAW);

    // Create texture coordinate buffer
    this.texCoordBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.texCoordBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
      0, 1,
      1, 1,
      0, 0,
      1, 0,
    ]), gl.STATIC_DRAW);
  }

  private compileShaders(): void {
    const shaders = [
      { name: 'base', fragment: FRAGMENT_SHADER_BASE },
      { name: 'rgbSplit', fragment: RGB_SPLIT_SHADER },
      { name: 'noise', fragment: NOISE_SHADER },
      { name: 'scanlines', fragment: SCANLINES_SHADER },
      { name: 'posterize', fragment: POSTERIZE_SHADER },
      { name: 'chromaticAberration', fragment: CHROMATIC_ABERRATION_SHADER },
    ];

    for (const { name, fragment } of shaders) {
      try {
        const program = this.createProgram(VERTEX_SHADER, fragment);
        if (program) {
          this.programs.set(name, program);
          console.log(`Shader '${name}' compiled successfully`);
        } else {
          console.error(`Failed to compile shader '${name}'`);
        }
      } catch (error) {
        console.error(`Error compiling shader '${name}':`, error);
      }
    }
  }

  private createProgram(vertexSource: string, fragmentSource: string): WebGLProgram | null {
    const gl = this.gl;
    
    const vertexShader = this.createShader(gl.VERTEX_SHADER, vertexSource);
    const fragmentShader = this.createShader(gl.FRAGMENT_SHADER, fragmentSource);
    
    if (!vertexShader || !fragmentShader) return null;
    
    const program = gl.createProgram();
    if (!program) return null;
    
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error('Program linking failed:', gl.getProgramInfoLog(program));
      gl.deleteProgram(program);
      return null;
    }
    
    return program;
  }

  private createShader(type: number, source: string): WebGLShader | null {
    const gl = this.gl;
    const shader = gl.createShader(type);
    if (!shader) return null;
    
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error('Shader compilation failed:', gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      return null;
    }
    
    return shader;
  }

  async render(sourceImage: HTMLImageElement, effects: GlitchEffect[]): Promise<void> {
    const now = performance.now();
    const deltaTime = now - this.lastRenderTime;
    
    // Throttle rendering to 60fps max
    if (deltaTime < 16.67) {
      return new Promise(resolve => {
        this.renderQueue.push(() => resolve());
      });
    }
    
    this.lastRenderTime = now;
    
    try {
      // Resize canvas if needed
      this.resizeCanvas(sourceImage.width, sourceImage.height);
      
      // Create source bitmap
      this.pipeline.sourceBitmap = await createImageBitmap(sourceImage);
      
      // Apply effects in sequence
      const enabledEffects = effects.filter(e => e.enabled);
      await this.applyEffects(enabledEffects);
      
      // Process render queue
      this.processRenderQueue();
      
    } catch (error) {
      console.error('Render error:', error);
    }
  }

  private resizeCanvas(width: number, height: number): void {
    // Apply memory guard - downscale if too large
    const scale = Math.min(1, MAX_IMAGE_SIZE / Math.max(width, height));
    const scaledWidth = Math.floor(width * scale);
    const scaledHeight = Math.floor(height * scale);
    
    if (this.canvas.width !== scaledWidth || this.canvas.height !== scaledHeight) {
      this.canvas.width = scaledWidth;
      this.canvas.height = scaledHeight;
      this.gl.viewport(0, 0, scaledWidth, scaledHeight);
    }
  }

  private async applyEffects(effects: GlitchEffect[]): Promise<void> {
    const gl = this.gl;
    
    // Create source texture
    const sourceTexture = this.createTexture(this.pipeline.sourceBitmap!);
    
    let currentTexture = sourceTexture;
    let useFramebuffer = true;
    
    for (const effect of effects) {
      if (this.isWebGLEffect(effect.type)) {
        currentTexture = await this.applyWebGLEffect(effect, currentTexture, useFramebuffer);
        useFramebuffer = !useFramebuffer; // Ping-pong
      } else {
        // Fallback to Canvas 2D for complex effects
        await this.applyCanvasEffect(effect);
      }
    }
    
    // Final render to output canvas
    this.renderToCanvas(currentTexture);
    
    // Cleanup
    gl.deleteTexture(sourceTexture);
  }

  private isWebGLEffect(effectType: string): boolean {
    const webglEffects = ['rgbSplit', 'noise', 'scanlines', 'posterize', 'chromaticAberration'];
    return webglEffects.includes(effectType);
  }

  private async applyWebGLEffect(effect: GlitchEffect, inputTexture: WebGLTexture, useFramebuffer: boolean): Promise<WebGLTexture> {
    const gl = this.gl;
    const program = this.programs.get(this.getShaderName(effect.type));
    if (!program) throw new Error(`Shader not found for effect: ${effect.type}`);
    
    gl.useProgram(program);
    
    // Set up geometry
    this.setupGeometry(program);
    
    // Bind input texture
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, inputTexture);
    gl.uniform1i(gl.getUniformLocation(program, 'u_texture'), 0);
    
    // Set uniforms
    this.setEffectUniforms(program, effect);
    
    // Set up output
    if (useFramebuffer) {
      const framebuffer = this.pipeline.framebuffers[0];
      const outputTexture = this.pipeline.textures[0];
      gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, outputTexture, 0);
    } else {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    
    // Draw
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    
    return useFramebuffer ? this.pipeline.textures[0] : inputTexture;
  }

  private getShaderName(effectType: string): string {
    const shaderMap: Record<string, string> = {
      'rgbSplit': 'rgbSplit',
      'noise': 'noise',
      'scanlines': 'scanlines',
      'posterize': 'posterize',
      'chromaticAberration': 'chromaticAberration',
    };
    return shaderMap[effectType] || 'base';
  }

  private setupGeometry(program: WebGLProgram): void {
    const gl = this.gl;
    
    // Position attribute
    const positionLocation = gl.getAttribLocation(program, 'a_position');
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vertexBuffer);
    gl.enableVertexAttribArray(positionLocation);
    gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0);
    
    // Texture coordinate attribute
    const texCoordLocation = gl.getAttribLocation(program, 'a_texCoord');
    gl.bindBuffer(gl.ARRAY_BUFFER, this.texCoordBuffer);
    gl.enableVertexAttribArray(texCoordLocation);
    gl.vertexAttribPointer(texCoordLocation, 2, gl.FLOAT, false, 0, 0);
  }

  private setEffectUniforms(program: WebGLProgram, effect: GlitchEffect): void {
    const gl = this.gl;
    
    // Common uniforms
    const resolutionLocation = gl.getUniformLocation(program, 'u_resolution');
    gl.uniform2f(resolutionLocation, this.canvas.width, this.canvas.height);
    
    const timeLocation = gl.getUniformLocation(program, 'u_time');
    gl.uniform1f(timeLocation, performance.now() * 0.001);
    
    // Effect-specific uniforms
    switch (effect.type) {
      case 'rgbSplit':
        gl.uniform1f(gl.getUniformLocation(program, 'u_redOffset'), effect.params.redOffset || 5);
        gl.uniform1f(gl.getUniformLocation(program, 'u_greenOffset'), effect.params.greenOffset || 0);
        gl.uniform1f(gl.getUniformLocation(program, 'u_blueOffset'), effect.params.blueOffset || -5);
        gl.uniform1f(gl.getUniformLocation(program, 'u_intensity'), effect.params.intensity || 0.8);
        break;
      case 'noise':
        gl.uniform1f(gl.getUniformLocation(program, 'u_amount'), effect.params.amount || 0.3);
        gl.uniform1f(gl.getUniformLocation(program, 'u_type'), this.getNoiseType(effect.params.type));
        break;
      case 'scanlines':
        gl.uniform1f(gl.getUniformLocation(program, 'u_opacity'), effect.params.opacity || 0.3);
        gl.uniform1f(gl.getUniformLocation(program, 'u_count'), effect.params.count || 100);
        break;
      case 'posterize':
        gl.uniform1f(gl.getUniformLocation(program, 'u_levels'), effect.params.levels || 8);
        gl.uniform1f(gl.getUniformLocation(program, 'u_intensity'), effect.params.intensity || 1.0);
        break;
      case 'chromaticAberration':
        gl.uniform1f(gl.getUniformLocation(program, 'u_strength'), effect.params.strength || 0.1);
        gl.uniform1f(gl.getUniformLocation(program, 'u_direction'), (effect.params.direction || 0) * Math.PI / 180);
        break;
    }
  }

  private getNoiseType(type?: string): number {
    switch (type) {
      case 'random': return 0.0;
      case 'gaussian': return 0.5;
      case 'perlin': return 1.0;
      default: return 0.0;
    }
  }

  private async applyCanvasEffect(effect: GlitchEffect): Promise<void> {
    // For complex effects that need Canvas 2D or WASM
    // This will be implemented in the Canvas2DRenderEngine
    console.log('Canvas effect not implemented yet:', effect.type);
  }

  private createTexture(bitmap: ImageBitmap): WebGLTexture {
    const gl = this.gl;
    const texture = gl.createTexture();
    if (!texture) throw new Error('Failed to create texture');
    
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    
    return texture;
  }

  private renderToCanvas(texture: WebGLTexture): void {
    const gl = this.gl;
    const program = this.programs.get('base');
    if (!program) return;
    
    gl.useProgram(program);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    
    this.setupGeometry(program);
    
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform1i(gl.getUniformLocation(program, 'u_texture'), 0);
    
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  private processRenderQueue(): void {
    const queue = this.renderQueue.splice(0);
    queue.forEach(callback => callback());
  }

  getCanvas(): HTMLCanvasElement {
    return this.canvas;
  }

  dispose(): void {
    const gl = this.gl;
    
    // Cancel any pending animations
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
    }
    
    // Clean up WebGL resources
    this.programs.forEach(program => gl.deleteProgram(program));
    this.pipeline.framebuffers.forEach(fb => gl.deleteFramebuffer(fb));
    this.pipeline.textures.forEach(tex => gl.deleteTexture(tex));
    
    if (this.vertexBuffer) gl.deleteBuffer(this.vertexBuffer);
    if (this.texCoordBuffer) gl.deleteBuffer(this.texCoordBuffer);
    
    if (this.pipeline.sourceBitmap) {
      this.pipeline.sourceBitmap.close();
    }
  }
}

export class WebGL1RenderEngine implements RenderEngine {
  private gl: WebGLRenderingContext;
  private canvas: HTMLCanvasElement;
  private animationId: number | null = null;
  private lastRenderTime = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (!gl) {
      throw new Error('WebGL1 not supported');
    }
    this.gl = gl;
    console.log('WebGL1 render engine created successfully');
  }

  async render(sourceImage: HTMLImageElement, effects: GlitchEffect[]): Promise<void> {
    const now = performance.now();
    const deltaTime = now - this.lastRenderTime;
    
    // Throttle rendering to 30fps for WebGL1
    if (deltaTime < 33.33) {
      return;
    }
    
    this.lastRenderTime = now;
    
    try {
      // Resize canvas if needed
      this.resizeCanvas(sourceImage.width, sourceImage.height);
      
      // Clear canvas
      this.gl.clear(this.gl.COLOR_BUFFER_BIT);
      
      // For now, fallback to Canvas 2D rendering
      const ctx = this.canvas.getContext('2d')!;
      ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      ctx.drawImage(sourceImage, 0, 0);
      
      // Apply effects using Canvas 2D
      const enabledEffects = effects.filter(e => e.enabled);
      if (enabledEffects.length > 0) {
        const { applyGlitchEffects } = await import('./glitchEffects');
        await applyGlitchEffects(this.canvas, enabledEffects);
      }
      
    } catch (error) {
      console.error('WebGL1 render error:', error);
    }
  }

  private resizeCanvas(width: number, height: number): void {
    const scale = Math.min(1, 2048 / Math.max(width, height));
    const scaledWidth = Math.floor(width * scale);
    const scaledHeight = Math.floor(height * scale);
    
    if (this.canvas.width !== scaledWidth || this.canvas.height !== scaledHeight) {
      this.canvas.width = scaledWidth;
      this.canvas.height = scaledHeight;
      this.gl.viewport(0, 0, scaledWidth, scaledHeight);
    }
  }

  getCanvas(): HTMLCanvasElement {
    return this.canvas;
  }

  dispose(): void {
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
    }
  }
}

export class Canvas2DRenderEngine implements RenderEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private animationId: number | null = null;
  private lastRenderTime = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D not supported');
    }
    this.ctx = ctx;
    console.log('Canvas 2D render engine created successfully');
  }

  async render(sourceImage: HTMLImageElement, effects: GlitchEffect[]): Promise<void> {
    const now = performance.now();
    const deltaTime = now - this.lastRenderTime;
    
    // Throttle rendering to 30fps for Canvas 2D
    if (deltaTime < 33.33) {
      return;
    }
    
    this.lastRenderTime = now;
    
    try {
      // Resize canvas if needed
      this.resizeCanvas(sourceImage.width, sourceImage.height);
      
      // Clear canvas
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      
      // Draw original image
      this.ctx.drawImage(sourceImage, 0, 0);
      
      // Apply effects
      const enabledEffects = effects.filter(e => e.enabled);
      for (const effect of enabledEffects) {
        await this.applyEffect(effect);
      }
      
    } catch (error) {
      console.error('Canvas 2D render error:', error);
    }
  }

  private resizeCanvas(width: number, height: number): void {
    // Apply memory guard - downscale if too large
    const scale = Math.min(1, MAX_IMAGE_SIZE / Math.max(width, height));
    const scaledWidth = Math.floor(width * scale);
    const scaledHeight = Math.floor(height * scale);
    
    if (this.canvas.width !== scaledWidth || this.canvas.height !== scaledHeight) {
      this.canvas.width = scaledWidth;
      this.canvas.height = scaledHeight;
    }
  }

  private async applyEffect(effect: GlitchEffect): Promise<void> {
    const imageData = this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);
    const data = imageData.data;
    
    // Import the existing effect functions
    const { applyGlitchEffects } = await import('./glitchEffects');
    
    // Create a temporary canvas for the effect
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = this.canvas.width;
    tempCanvas.height = this.canvas.height;
    const tempCtx = tempCanvas.getContext('2d')!;
    tempCtx.putImageData(imageData, 0, 0);
    
    // Apply the effect
    await applyGlitchEffects(tempCanvas, [effect]);
    
    // Copy result back
    const resultImageData = tempCtx.getImageData(0, 0, this.canvas.width, this.canvas.height);
    this.ctx.putImageData(resultImageData, 0, 0);
  }

  getCanvas(): HTMLCanvasElement {
    return this.canvas;
  }

  dispose(): void {
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
    }
  }
}

export function createRenderEngine(canvas: HTMLCanvasElement): RenderEngine {
  console.log('Creating render engine for canvas:', canvas);
  
  // Check WebGL2 support first
  const webgl2Supported = !!canvas.getContext('webgl2');
  console.log('WebGL2 support detected:', webgl2Supported);
  
  if (webgl2Supported) {
    try {
      console.log('Attempting to create WebGL2 render engine...');
      const engine = new WebGL2RenderEngine(canvas);
      console.log('WebGL2 render engine created successfully');
      return engine;
    } catch (error) {
      console.warn('WebGL2 render engine creation failed:', error);
    }
  }
  
  // Try WebGL1 as fallback
  const webgl1Supported = !!(canvas.getContext('webgl') || canvas.getContext('experimental-webgl'));
  console.log('WebGL1 support detected:', webgl1Supported);
  
  if (webgl1Supported) {
    try {
      console.log('Attempting to create WebGL1 render engine...');
      const engine = new WebGL1RenderEngine(canvas);
      console.log('WebGL1 render engine created successfully');
      return engine;
    } catch (error) {
      console.warn('WebGL1 render engine creation failed:', error);
    }
  }
  
  // Final fallback to Canvas 2D
  try {
    console.log('Creating Canvas 2D render engine...');
    const engine = new Canvas2DRenderEngine(canvas);
    console.log('Canvas 2D render engine created successfully');
    return engine;
  } catch (error) {
    console.error('Canvas 2D render engine creation failed:', error);
    throw new Error('Failed to create any render engine');
  }
}
