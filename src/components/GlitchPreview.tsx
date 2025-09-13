'use client';

import { forwardRef, useEffect, useRef, useImperativeHandle, useCallback } from 'react';
import { GlitchEffect } from '../types/glitch';
import { applyGlitchEffects } from '../utils/glitchEffects';

interface GlitchPreviewProps {
  image: HTMLImageElement | null;
  effects: GlitchEffect[];
  isProcessing: boolean;
  onProcessingChange: (processing: boolean) => void;
}

export interface GlitchPreviewRef {
  getCanvas: () => HTMLCanvasElement | null;
  redraw: () => void;
}

const GlitchPreview = forwardRef<GlitchPreviewRef, GlitchPreviewProps>(
  ({ image, effects, isProcessing, onProcessingChange }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const animationRef = useRef<number | undefined>(undefined);

    useImperativeHandle(ref, () => ({
      getCanvas: () => canvasRef.current,
      redraw: () => {
        if (canvasRef.current && image) {
          drawImage();
        }
      }
    }));

    const drawImage = useCallback(async () => {
      if (!canvasRef.current || !image) return;

      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      onProcessingChange(true);

      try {
        // Set canvas size to match image
        canvas.width = image.width;
        canvas.height = image.height;

        // Clear canvas
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Draw original image
        ctx.drawImage(image, 0, 0);

        // Apply glitch effects
        const enabledEffects = effects.filter(effect => effect.enabled);
        if (enabledEffects.length > 0) {
          await applyGlitchEffects(canvas, enabledEffects);
        }
      } catch (error) {
        console.error('Error applying glitch effects:', error);
      } finally {
        onProcessingChange(false);
      }
    }, [image, effects, onProcessingChange]);

    useEffect(() => {
      if (image) {
        drawImage();
      }
    }, [image, effects, drawImage]);

    // Handle jitter animation
    useEffect(() => {
      const hasJitter = effects.some(effect => 
        effect.enabled && effect.type === 'jitter'
      );

      if (hasJitter && image) {
        const animate = () => {
          drawImage();
          animationRef.current = requestAnimationFrame(animate);
        };
        animate();

        return () => {
          if (animationRef.current) {
            cancelAnimationFrame(animationRef.current);
          }
        };
      }
    }, [effects, image, drawImage]);

    return (
      <div className="bg-white/10 backdrop-blur-sm rounded-lg p-6 border border-white/20">
        <h2 className="text-xl font-semibold text-white mb-4">Preview</h2>
        
        <div className="relative">
          {!image ? (
            <div className="aspect-square bg-white/5 rounded-lg border-2 border-dashed border-white/20 flex items-center justify-center">
              <div className="text-center">
                <svg
                  className="w-16 h-16 text-white/40 mx-auto mb-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                  />
                </svg>
                <p className="text-white/60">Upload an image to see preview</p>
              </div>
            </div>
          ) : (
            <div className="relative">
              <canvas
                ref={canvasRef}
                className="max-w-full h-auto rounded-lg shadow-lg"
                style={{ maxHeight: '500px' }}
              />
              
              {isProcessing && (
                <div className="absolute inset-0 bg-black/50 rounded-lg flex items-center justify-center">
                  <div className="flex items-center space-x-2 text-white">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-white"></div>
                    <span>Processing...</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {image && (
          <div className="mt-4 text-sm text-white/60">
            <p>Size: {image.width} × {image.height}px</p>
            <p>Effects: {effects.filter(e => e.enabled).length} active</p>
          </div>
        )}
      </div>
    );
  }
);

GlitchPreview.displayName = 'GlitchPreview';

export default GlitchPreview;
