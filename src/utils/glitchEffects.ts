import { GlitchEffect, GlitchParams } from '../types/glitch';

export async function applyGlitchEffects(
  canvas: HTMLCanvasElement,
  effects: GlitchEffect[]
): Promise<void> {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Get image data
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;

  // Apply effects in sequence
  for (const effect of effects) {
    switch (effect.type) {
      case 'rgbShift':
        await applyRgbShift(data, canvas.width, canvas.height, effect.params);
        break;
      case 'noise':
        await applyNoise(data, canvas.width, canvas.height, effect.params);
        break;
      case 'distortion':
        await applyDistortion(data, canvas.width, canvas.height, effect.params);
        break;
      case 'scanlines':
        await applyScanlines(data, canvas.width, canvas.height, effect.params);
        break;
      case 'chromaticAberration':
        await applyChromaticAberration(data, canvas.width, canvas.height, effect.params);
        break;
      case 'pixelate':
        await applyPixelate(data, canvas.width, canvas.height, effect.params);
        break;
      case 'jitter':
        await applyJitter(data, canvas.width, canvas.height, effect.params);
        break;
      case 'pixelSort':
        await applyPixelSort(data, canvas.width, canvas.height, effect.params);
        break;
      case 'rgbSplit':
        await applyRgbSplit(data, canvas.width, canvas.height, effect.params);
        break;
      case 'datamosh':
        await applyDatamosh(data, canvas.width, canvas.height, effect.params);
        break;
      case 'compressionArtifacts':
        await applyCompressionArtifacts(data, canvas.width, canvas.height, effect.params);
        break;
      case 'gifJitter':
        await applyGifJitter(data, canvas.width, canvas.height, effect.params);
        break;
      case 'posterize':
        await applyPosterize(data, canvas.width, canvas.height, effect.params);
        break;
    }
  }

  // Put modified image data back
  ctx.putImageData(imageData, 0, 0);
}

async function applyRgbShift(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  params: GlitchParams
): Promise<void> {
  const intensity = (params.intensity || 0.5) * 10;
  const angle = (params.angle || 0) * Math.PI / 180;
  
  const shiftX = Math.cos(angle) * intensity;
  const shiftY = Math.sin(angle) * intensity;

  const newData = new Uint8ClampedArray(data);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      
      // Red channel
      const redX = Math.floor(x + shiftX);
      const redY = Math.floor(y + shiftY);
      if (redX >= 0 && redX < width && redY >= 0 && redY < height) {
        const redIdx = (redY * width + redX) * 4;
        newData[idx] = data[redIdx];
      }
      
      // Blue channel
      const blueX = Math.floor(x - shiftX);
      const blueY = Math.floor(y - shiftY);
      if (blueX >= 0 && blueX < width && blueY >= 0 && blueY < height) {
        const blueIdx = (blueY * width + blueX) * 4;
        newData[idx + 2] = data[blueIdx + 2];
      }
    }
  }

  data.set(newData);
}

async function applyNoise(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  params: GlitchParams
): Promise<void> {
  const amount = params.amount || 0.3;
  const type = params.type || 'random';

  for (let i = 0; i < data.length; i += 4) {
    let noise = 0;
    
    switch (type) {
      case 'random':
        noise = (Math.random() - 0.5) * 2 * amount * 255;
        break;
      case 'gaussian':
        noise = gaussianRandom() * amount * 255;
        break;
      case 'perlin':
        // Simplified perlin-like noise
        const x = (i / 4) % width;
        const y = Math.floor((i / 4) / width);
        noise = perlinNoise(x * 0.01, y * 0.01) * amount * 255;
        break;
    }

    data[i] = Math.max(0, Math.min(255, data[i] + noise));     // Red
    data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + noise)); // Green
    data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + noise)); // Blue
  }
}

async function applyDistortion(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  params: GlitchParams
): Promise<void> {
  const strength = params.strength || 0.2;
  const frequency = params.frequency || 0.1;

  const newData = new Uint8ClampedArray(data);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      
      // Calculate distortion
      const distortionX = Math.sin(y * frequency) * strength * 10;
      const distortionY = Math.cos(x * frequency) * strength * 10;
      
      const newX = Math.floor(x + distortionX);
      const newY = Math.floor(y + distortionY);
      
      if (newX >= 0 && newX < width && newY >= 0 && newY < height) {
        const newIdx = (newY * width + newX) * 4;
        newData[idx] = data[newIdx];
        newData[idx + 1] = data[newIdx + 1];
        newData[idx + 2] = data[newIdx + 2];
        newData[idx + 3] = data[newIdx + 3];
      }
    }
  }

  data.set(newData);
}

async function applyScanlines(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  params: GlitchParams
): Promise<void> {
  const opacity = params.opacity || 0.3;
  const count = params.count || 100;

  for (let y = 0; y < height; y++) {
    const scanline = Math.sin((y / height) * count * Math.PI) * opacity;
    
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      
      data[idx] = Math.max(0, data[idx] - scanline * 255);     // Red
      data[idx + 1] = Math.max(0, data[idx + 1] - scanline * 255); // Green
      data[idx + 2] = Math.max(0, data[idx + 2] - scanline * 255); // Blue
    }
  }
}

async function applyChromaticAberration(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  params: GlitchParams
): Promise<void> {
  const strength = params.strength || 0.1;
  const direction = (params.direction || 0) * Math.PI / 180;

  const newData = new Uint8ClampedArray(data);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      
      // Red channel shift
      const redX = Math.floor(x + Math.cos(direction) * strength * 5);
      const redY = Math.floor(y + Math.sin(direction) * strength * 5);
      if (redX >= 0 && redX < width && redY >= 0 && redY < height) {
        const redIdx = (redY * width + redX) * 4;
        newData[idx] = data[redIdx];
      }
      
      // Blue channel shift (opposite direction)
      const blueX = Math.floor(x - Math.cos(direction) * strength * 5);
      const blueY = Math.floor(y - Math.sin(direction) * strength * 5);
      if (blueX >= 0 && blueX < width && blueY >= 0 && blueY < height) {
        const blueIdx = (blueY * width + blueX) * 4;
        newData[idx + 2] = data[blueIdx + 2];
      }
      
      // Keep green channel unchanged
      newData[idx + 1] = data[idx + 1];
      newData[idx + 3] = data[idx + 3];
    }
  }

  data.set(newData);
}

async function applyPixelate(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  params: GlitchParams
): Promise<void> {
  const blockSize = Math.max(1, Math.floor(params.blockSize || 4));

  for (let y = 0; y < height; y += blockSize) {
    for (let x = 0; x < width; x += blockSize) {
      // Calculate average color for the block
      let r = 0, g = 0, b = 0, a = 0;
      let count = 0;

      for (let dy = 0; dy < blockSize && y + dy < height; dy++) {
        for (let dx = 0; dx < blockSize && x + dx < width; dx++) {
          const idx = ((y + dy) * width + (x + dx)) * 4;
          r += data[idx];
          g += data[idx + 1];
          b += data[idx + 2];
          a += data[idx + 3];
          count++;
        }
      }

      r = Math.floor(r / count);
      g = Math.floor(g / count);
      b = Math.floor(b / count);
      a = Math.floor(a / count);

      // Apply average color to the block
      for (let dy = 0; dy < blockSize && y + dy < height; dy++) {
        for (let dx = 0; dx < blockSize && x + dx < width; dx++) {
          const idx = ((y + dy) * width + (x + dx)) * 4;
          data[idx] = r;
          data[idx + 1] = g;
          data[idx + 2] = b;
          data[idx + 3] = a;
        }
      }
    }
  }
}

async function applyJitter(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  params: GlitchParams
): Promise<void> {
  const intensity = params.intensity || 0.1;
  const frequency = params.jitterFrequency || 0.5;

  const newData = new Uint8ClampedArray(data);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      
      // Add time-based jitter
      const time = Date.now() * 0.001;
      const jitterX = Math.sin(time * frequency + x * 0.01) * intensity * 5;
      const jitterY = Math.cos(time * frequency + y * 0.01) * intensity * 5;
      
      const newX = Math.floor(x + jitterX);
      const newY = Math.floor(y + jitterY);
      
      if (newX >= 0 && newX < width && newY >= 0 && newY < height) {
        const newIdx = (newY * width + newX) * 4;
        newData[idx] = data[newIdx];
        newData[idx + 1] = data[newIdx + 1];
        newData[idx + 2] = data[newIdx + 2];
        newData[idx + 3] = data[newIdx + 3];
      }
    }
  }

  data.set(newData);
}

// Utility functions
function gaussianRandom(): number {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

function perlinNoise(x: number, y: number): number {
  // Simplified perlin noise implementation
  const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return (n - Math.floor(n)) * 2 - 1;
}

// New effect implementations
async function applyPixelSort(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  params: GlitchParams
): Promise<void> {
  const threshold = params.threshold || 0.5;
  const angle = (params.angle || 0) * Math.PI / 180;
  const intensity = params.intensity || 0.3;

  // Create a copy for reading
  const originalData = new Uint8ClampedArray(data);
  
  for (let y = 0; y < height; y++) {
    const row = [];
    
    // Collect pixels in the row
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const brightness = (originalData[idx] + originalData[idx + 1] + originalData[idx + 2]) / 3;
      row.push({ idx, brightness, x });
    }
    
    // Sort pixels by brightness if they meet threshold
    const sortedRow = row.sort((a, b) => {
      if (Math.random() > intensity) return 0; // Random skip
      return a.brightness - b.brightness;
    });
    
    // Apply sorted pixels back
    for (let x = 0; x < width; x++) {
      const originalIdx = (y * width + x) * 4;
      const sortedIdx = sortedRow[x].idx;
      
      data[originalIdx] = originalData[sortedIdx];
      data[originalIdx + 1] = originalData[sortedIdx + 1];
      data[originalIdx + 2] = originalData[sortedIdx + 2];
      data[originalIdx + 3] = originalData[sortedIdx + 3];
    }
  }
}

async function applyRgbSplit(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  params: GlitchParams
): Promise<void> {
  const redOffset = params.redOffset || 5;
  const greenOffset = params.greenOffset || 0;
  const blueOffset = params.blueOffset || -5;
  const intensity = params.intensity || 0.8;

  const newData = new Uint8ClampedArray(data);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      
      // Red channel with offset
      const redX = Math.floor(x + redOffset * intensity);
      const redY = y;
      if (redX >= 0 && redX < width) {
        const redIdx = (redY * width + redX) * 4;
        newData[idx] = data[redIdx];
      }
      
      // Green channel with offset
      const greenX = Math.floor(x + greenOffset * intensity);
      const greenY = y;
      if (greenX >= 0 && greenX < width) {
        const greenIdx = (greenY * width + greenX) * 4;
        newData[idx + 1] = data[greenIdx + 1];
      }
      
      // Blue channel with offset
      const blueX = Math.floor(x + blueOffset * intensity);
      const blueY = y;
      if (blueX >= 0 && blueX < width) {
        const blueIdx = (blueY * width + blueX) * 4;
        newData[idx + 2] = data[blueIdx + 2];
      }
      
      newData[idx + 3] = data[idx + 3]; // Alpha unchanged
    }
  }

  data.set(newData);
}

async function applyDatamosh(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  params: GlitchParams
): Promise<void> {
  const intensity = params.intensity || 0.3;
  const blockSize = Math.max(2, Math.floor(params.blockSize || 8));
  const corruptionChance = params.corruptionChance || 0.1;

  // Create blocks and randomly corrupt them
  for (let y = 0; y < height; y += blockSize) {
    for (let x = 0; x < width; x += blockSize) {
      if (Math.random() < corruptionChance * intensity) {
        // Corrupt this block
        const corruptionType = Math.random();
        
        if (corruptionType < 0.3) {
          // Random noise corruption
          for (let dy = 0; dy < blockSize && y + dy < height; dy++) {
            for (let dx = 0; dx < blockSize && x + dx < width; dx++) {
              const idx = ((y + dy) * width + (x + dx)) * 4;
              data[idx] = Math.random() * 255;     // Red
              data[idx + 1] = Math.random() * 255; // Green
              data[idx + 2] = Math.random() * 255; // Blue
            }
          }
        } else if (corruptionType < 0.6) {
          // Color shift corruption
          const shift = Math.floor(Math.random() * 50) - 25;
          for (let dy = 0; dy < blockSize && y + dy < height; dy++) {
            for (let dx = 0; dx < blockSize && x + dx < width; dx++) {
              const idx = ((y + dy) * width + (x + dx)) * 4;
              data[idx] = Math.max(0, Math.min(255, data[idx] + shift));     // Red
              data[idx + 1] = Math.max(0, Math.min(255, data[idx + 1] + shift)); // Green
              data[idx + 2] = Math.max(0, Math.min(255, data[idx + 2] + shift)); // Blue
            }
          }
        } else {
          // Block displacement
          const offsetX = Math.floor((Math.random() - 0.5) * blockSize * 2);
          const offsetY = Math.floor((Math.random() - 0.5) * blockSize * 2);
          
          for (let dy = 0; dy < blockSize && y + dy < height; dy++) {
            for (let dx = 0; dx < blockSize && x + dx < width; dx++) {
              const sourceX = x + dx + offsetX;
              const sourceY = y + dy + offsetY;
              
              if (sourceX >= 0 && sourceX < width && sourceY >= 0 && sourceY < height) {
                const sourceIdx = (sourceY * width + sourceX) * 4;
                const targetIdx = ((y + dy) * width + (x + dx)) * 4;
                
                data[targetIdx] = data[sourceIdx];
                data[targetIdx + 1] = data[sourceIdx + 1];
                data[targetIdx + 2] = data[sourceIdx + 2];
                data[targetIdx + 3] = data[sourceIdx + 3];
              }
            }
          }
        }
      }
    }
  }
}

async function applyCompressionArtifacts(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  params: GlitchParams
): Promise<void> {
  const intensity = params.intensity || 0.4;
  const blockSize = Math.max(4, Math.floor(params.blockSize || 8));
  const quality = params.quality || 0.3;

  // Simulate JPEG compression artifacts by averaging blocks
  for (let y = 0; y < height; y += blockSize) {
    for (let x = 0; x < width; x += blockSize) {
      // Calculate average color for the block
      let r = 0, g = 0, b = 0, count = 0;

      for (let dy = 0; dy < blockSize && y + dy < height; dy++) {
        for (let dx = 0; dx < blockSize && x + dx < width; dx++) {
          const idx = ((y + dy) * width + (x + dx)) * 4;
          r += data[idx];
          g += data[idx + 1];
          b += data[idx + 2];
          count++;
        }
      }

      r = Math.floor(r / count);
      g = Math.floor(g / count);
      b = Math.floor(b / count);

      // Apply compression artifacts
      const artifactStrength = intensity * (1 - quality);
      
      for (let dy = 0; dy < blockSize && y + dy < height; dy++) {
        for (let dx = 0; dx < blockSize && x + dx < width; dx++) {
          const idx = ((y + dy) * width + (x + dx)) * 4;
          
          // Blend original with averaged color
          data[idx] = Math.floor(data[idx] * (1 - artifactStrength) + r * artifactStrength);
          data[idx + 1] = Math.floor(data[idx + 1] * (1 - artifactStrength) + g * artifactStrength);
          data[idx + 2] = Math.floor(data[idx + 2] * (1 - artifactStrength) + b * artifactStrength);
        }
      }
    }
  }
}

async function applyGifJitter(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  params: GlitchParams
): Promise<void> {
  const intensity = params.intensity || 0.2;
  const frameRate = params.frameRate || 0.1;
  const colorReduction = params.colorReduction || 0.3;

  // Simulate GIF color reduction
  const colorLevels = Math.max(2, Math.floor(256 * (1 - colorReduction)));
  const step = 256 / colorLevels;

  for (let i = 0; i < data.length; i += 4) {
    // Reduce color levels
    data[i] = Math.floor(data[i] / step) * step;     // Red
    data[i + 1] = Math.floor(data[i + 1] / step) * step; // Green
    data[i + 2] = Math.floor(data[i + 2] / step) * step; // Blue
  }

  // Add time-based jitter
  const time = Date.now() * frameRate;
  const newData = new Uint8ClampedArray(data);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      
      // GIF-style frame jitter
      const jitterX = Math.floor(Math.sin(time + x * 0.01) * intensity * 3);
      const jitterY = Math.floor(Math.cos(time + y * 0.01) * intensity * 3);
      
      const sourceX = Math.max(0, Math.min(width - 1, x + jitterX));
      const sourceY = Math.max(0, Math.min(height - 1, y + jitterY));
      const sourceIdx = (sourceY * width + sourceX) * 4;
      
      data[idx] = newData[sourceIdx];
      data[idx + 1] = newData[sourceIdx + 1];
      data[idx + 2] = newData[sourceIdx + 2];
      data[idx + 3] = newData[sourceIdx + 3];
    }
  }
}

async function applyPosterize(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  params: GlitchParams
): Promise<void> {
  const levels = Math.max(2, Math.floor(params.levels || 8));
  const intensity = params.intensity || 1.0;
  const step = 256 / levels;

  for (let i = 0; i < data.length; i += 4) {
    // Apply posterization with intensity control
    const originalR = data[i];
    const originalG = data[i + 1];
    const originalB = data[i + 2];
    
    const posterizedR = Math.floor(originalR / step) * step;
    const posterizedG = Math.floor(originalG / step) * step;
    const posterizedB = Math.floor(originalB / step) * step;
    
    // Blend original with posterized
    data[i] = Math.floor(originalR * (1 - intensity) + posterizedR * intensity);
    data[i + 1] = Math.floor(originalG * (1 - intensity) + posterizedG * intensity);
    data[i + 2] = Math.floor(originalB * (1 - intensity) + posterizedB * intensity);
  }
}
