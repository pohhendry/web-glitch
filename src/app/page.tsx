'use client';

import { useState, useRef, useCallback } from 'react';
import ImageUpload from '../components/ImageUpload';
import GlitchPreview, { GlitchPreviewRef } from '../components/GlitchPreview';
import EffectPicker from '../components/EffectPicker';
import ExportPanel from '../components/ExportPanel';
import { GlitchEffect, GlitchParams } from '../types/glitch';

export default function Home() {
  const [uploadedImage, setUploadedImage] = useState<HTMLImageElement | null>(null);
  const [effects, setEffects] = useState<GlitchEffect[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const canvasRef = useRef<GlitchPreviewRef>(null);

  const handleImageUpload = useCallback((image: HTMLImageElement) => {
    setUploadedImage(image);
    // Reset effects when new image is uploaded
    setEffects([]);
  }, []);

  const addEffect = useCallback((effectType: string) => {
    const newEffect: GlitchEffect = {
      id: Date.now().toString(),
      type: effectType,
      enabled: true,
      params: getDefaultParams(effectType),
    };
    setEffects(prev => [...prev, newEffect]);
  }, []);

  const updateEffect = useCallback((id: string, updates: Partial<GlitchEffect>) => {
    setEffects(prev => prev.map(effect => 
      effect.id === id ? { ...effect, ...updates } : effect
    ));
  }, []);

  const removeEffect = useCallback((id: string) => {
    setEffects(prev => prev.filter(effect => effect.id !== id));
  }, []);

  const reorderEffects = useCallback((reorderedEffects: GlitchEffect[]) => {
    setEffects(reorderedEffects);
  }, []);

  const getDefaultParams = (effectType: string): GlitchParams => {
    const defaults: Record<string, GlitchParams> = {
      rgbShift: { intensity: 0.5, angle: 0 },
      noise: { amount: 0.3, type: 'random' },
      distortion: { strength: 0.2, frequency: 0.1 },
      scanlines: { opacity: 0.3, count: 100 },
      chromaticAberration: { strength: 0.1, direction: 0 },
      pixelate: { blockSize: 4 },
      jitter: { intensity: 0.1, jitterFrequency: 0.5 },
      pixelSort: { threshold: 0.5, angle: 0, intensity: 0.3 },
      rgbSplit: { redOffset: 5, greenOffset: 0, blueOffset: -5, intensity: 0.8 },
      datamosh: { intensity: 0.3, blockSize: 8, corruptionChance: 0.1 },
      compressionArtifacts: { intensity: 0.4, blockSize: 8, quality: 0.3 },
      gifJitter: { intensity: 0.2, frameRate: 0.1, colorReduction: 0.3 },
      posterize: { levels: 8, intensity: 1.0 },
    };
    return defaults[effectType] || {};
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900">
      <div className="container mx-auto px-4 py-8">
        <header className="text-center mb-8">
          <h1 className="text-4xl md:text-6xl font-bold text-white mb-4 bg-gradient-to-r from-pink-400 to-purple-400 bg-clip-text text-transparent">
            WebGlitch
          </h1>
          <p className="text-xl text-gray-300 max-w-2xl mx-auto">
            Create stunning glitch effects on your images with real-time preview and export
          </p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Panel - Upload & Effects */}
          <div className="lg:col-span-1 space-y-6">
            <ImageUpload onImageUpload={handleImageUpload} />
            <EffectPicker
              effects={effects}
              onAddEffect={addEffect}
              onUpdateEffect={updateEffect}
              onRemoveEffect={removeEffect}
              onReorderEffects={reorderEffects}
            />
          </div>

          {/* Center Panel - Preview */}
          <div className="lg:col-span-1">
            <GlitchPreview
              ref={canvasRef}
              image={uploadedImage}
              effects={effects}
              isProcessing={isProcessing}
              onProcessingChange={setIsProcessing}
            />
          </div>

          {/* Right Panel - Export */}
          <div className="lg:col-span-1">
            <ExportPanel
              canvasRef={canvasRef}
              effects={effects}
              isProcessing={isProcessing}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
