'use client';

import { forwardRef, useEffect, useRef, useImperativeHandle, useCallback, useState } from 'react';
import { GlitchEffect } from '../types/glitch';
import { createRenderPipeline, RenderPipeline } from '../utils/renderPipeline';
import { logWebGLCapabilities, getRecommendedRenderEngine } from '../utils/webglDetection';

interface GlitchPreviewProps {
  image: HTMLImageElement | null;
  effects: GlitchEffect[];
  isProcessing: boolean;
  onProcessingChange: (processing: boolean) => void;
}

export interface GlitchPreviewRef {
  getCanvas: () => HTMLCanvasElement | null;
  redraw: () => void;
  getFPS: () => number;
  getMemoryUsage: () => number;
}

const GlitchPreview = forwardRef<GlitchPreviewRef, GlitchPreviewProps>(
  ({ image, effects, isProcessing, onProcessingChange }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const renderPipelineRef = useRef<RenderPipeline | null>(null);
    const [fps, setFps] = useState(0);
    const [memoryUsage, setMemoryUsage] = useState(0);
    const [renderEngine, setRenderEngine] = useState<string>('Unknown');

    useImperativeHandle(ref, () => ({
      getCanvas: () => canvasRef.current,
      redraw: () => {
        if (canvasRef.current && image && renderPipelineRef.current) {
          renderPipelineRef.current.queueRender(image, effects, 1);
        }
      },
      getFPS: () => fps,
      getMemoryUsage: () => memoryUsage
    }));

    // Initialize render pipeline
    useEffect(() => {
      if (canvasRef.current && !renderPipelineRef.current) {
        try {
          renderPipelineRef.current = createRenderPipeline(canvasRef.current, {
            targetFPS: 60,
            debounceMs: 16,
            maxMemoryMB: 100,
            enableWebGL: true,
            enableWASM: true
          });
          
          // Detect which render engine is being used
          const canvas = canvasRef.current;
          logWebGLCapabilities(canvas);
          
          try {
            const recommended = getRecommendedRenderEngine(canvas);
            setRenderEngine(recommended.toUpperCase());
          } catch (error) {
            setRenderEngine('Error');
          }
        } catch (error) {
          console.error('Failed to create render pipeline:', error);
          setRenderEngine('Error');
        }
      }

      return () => {
        if (renderPipelineRef.current) {
          renderPipelineRef.current.dispose();
          renderPipelineRef.current = null;
        }
      };
    }, []);

    // Update performance metrics
    useEffect(() => {
      if (!renderPipelineRef.current) return;

      const interval = setInterval(() => {
        setFps(renderPipelineRef.current!.getFPS());
        setMemoryUsage(renderPipelineRef.current!.getMemoryUsage());
      }, 1000);

      return () => clearInterval(interval);
    }, []);

    const queueRender = useCallback(() => {
      if (!renderPipelineRef.current || !image) return;

      onProcessingChange(true);
      
      const requestId = renderPipelineRef.current.queueRender(image, effects, 0);
      
      // Simulate processing state (in real implementation, this would be handled by the pipeline)
      setTimeout(() => {
        onProcessingChange(false);
      }, 100);
    }, [image, effects, onProcessingChange]);

    useEffect(() => {
      if (image) {
        queueRender();
      }
    }, [image, effects, queueRender]);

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
          <div className="mt-4 text-sm text-white/60 space-y-1">
            <p>Size: {image.width} × {image.height}px</p>
            <p>Effects: {effects.filter(e => e.enabled).length} active</p>
            <div className="flex justify-between">
              <span>FPS: {fps}</span>
              <span>Memory: {(memoryUsage / 1024 / 1024).toFixed(1)}MB</span>
            </div>
            <div className="flex justify-between">
              <span>Engine: {renderEngine}</span>
              <span>Queue: {renderPipelineRef.current?.getQueueLength() || 0}</span>
            </div>
          </div>
        )}
      </div>
    );
  }
);

GlitchPreview.displayName = 'GlitchPreview';

export default GlitchPreview;
