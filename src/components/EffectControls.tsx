'use client';

import { useState } from 'react';
import { GlitchEffect } from '../types/glitch';

interface EffectControlsProps {
  effects: GlitchEffect[];
  onAddEffect: (effectType: string) => void;
  onUpdateEffect: (id: string, updates: Partial<GlitchEffect>) => void;
  onRemoveEffect: (id: string) => void;
}

const AVAILABLE_EFFECTS = [
  { id: 'rgbShift', name: 'RGB Shift', description: 'Separate RGB channels' },
  { id: 'noise', name: 'Noise', description: 'Add random noise' },
  { id: 'distortion', name: 'Distortion', description: 'Wave-like distortion' },
  { id: 'scanlines', name: 'Scanlines', description: 'CRT scanline effect' },
  { id: 'chromaticAberration', name: 'Chromatic Aberration', description: 'Color separation' },
  { id: 'pixelate', name: 'Pixelate', description: 'Block pixelation' },
  { id: 'jitter', name: 'Jitter', description: 'Animated jitter effect' },
];

export default function EffectControls({
  effects,
  onAddEffect,
  onUpdateEffect,
  onRemoveEffect,
}: EffectControlsProps) {
  const [isAddingEffect, setIsAddingEffect] = useState(false);

  const renderParameterControl = (effect: GlitchEffect, param: string, type: string) => {
    const value = effect.params[param as keyof typeof effect.params] || 0;
    const min = 0;
    const max = type === 'angle' || type === 'direction' ? 360 : 1;
    const step = type === 'angle' || type === 'direction' ? 1 : 0.01;

    return (
      <div key={param} className="space-y-2">
        <label className="text-sm text-white/80 capitalize">
          {param.replace(/([A-Z])/g, ' $1').trim()}
        </label>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => {
            const newValue = type === 'angle' || type === 'direction' 
              ? parseInt(e.target.value)
              : parseFloat(e.target.value);
            onUpdateEffect(effect.id, {
              params: { ...effect.params, [param]: newValue }
            });
          }}
          className="w-full h-2 bg-white/20 rounded-lg appearance-none cursor-pointer slider"
        />
        <div className="text-xs text-white/60 text-right">
          {type === 'angle' || type === 'direction' ? `${value}°` : 
           typeof value === 'number' ? value.toFixed(2) : String(value)}
        </div>
      </div>
    );
  };

  const getEffectParameters = (effectType: string) => {
    const params: Record<string, string> = {
      rgbShift: 'intensity,angle',
      noise: 'amount,type',
      distortion: 'strength,frequency',
      scanlines: 'opacity,count',
      chromaticAberration: 'strength,direction',
      pixelate: 'blockSize',
      jitter: 'intensity,jitterFrequency',
    };
    return params[effectType]?.split(',') || [];
  };

  const getParameterType = (param: string) => {
    if (param === 'angle' || param === 'direction') return 'angle';
    if (param === 'count' || param === 'blockSize') return 'integer';
    if (param === 'type') return 'select';
    return 'float';
  };

  return (
    <div className="bg-white/10 backdrop-blur-sm rounded-lg p-6 border border-white/20">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-semibold text-white">Effects</h2>
        <button
          onClick={() => setIsAddingEffect(!isAddingEffect)}
          className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition-colors text-sm font-medium"
        >
          {isAddingEffect ? 'Cancel' : 'Add Effect'}
        </button>
      </div>

      {/* Add Effect Panel */}
      {isAddingEffect && (
        <div className="mb-6 p-4 bg-white/5 rounded-lg border border-white/10">
          <h3 className="text-white font-medium mb-3">Choose an effect:</h3>
          <div className="grid grid-cols-1 gap-2">
            {AVAILABLE_EFFECTS.map((effect) => (
              <button
                key={effect.id}
                onClick={() => {
                  onAddEffect(effect.id);
                  setIsAddingEffect(false);
                }}
                className="text-left p-3 bg-white/5 hover:bg-white/10 rounded-lg transition-colors border border-white/10"
              >
                <div className="font-medium text-white">{effect.name}</div>
                <div className="text-sm text-white/60">{effect.description}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Active Effects */}
      <div className="space-y-4">
        {effects.length === 0 ? (
          <div className="text-center py-8">
            <svg
              className="w-12 h-12 text-white/40 mx-auto mb-3"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M13 10V3L4 14h7v7l9-11h-7z"
              />
            </svg>
                <p className="text-white/60">No effects added yet</p>
                <p className="text-white/40 text-sm">Click &quot;Add Effect&quot; to get started</p>
          </div>
        ) : (
          effects.map((effect) => {
            const effectInfo = AVAILABLE_EFFECTS.find(e => e.id === effect.type);
            const parameters = getEffectParameters(effect.type);

            return (
              <div
                key={effect.id}
                className="bg-white/5 rounded-lg p-4 border border-white/10"
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center space-x-3">
                    <input
                      type="checkbox"
                      checked={effect.enabled}
                      onChange={(e) => onUpdateEffect(effect.id, { enabled: e.target.checked })}
                      className="w-4 h-4 text-purple-600 bg-white/20 border-white/30 rounded focus:ring-purple-500"
                    />
                    <div>
                      <h3 className="font-medium text-white">
                        {effectInfo?.name || effect.type}
                      </h3>
                      <p className="text-sm text-white/60">
                        {effectInfo?.description}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => onRemoveEffect(effect.id)}
                    className="text-red-400 hover:text-red-300 transition-colors"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>

                {effect.enabled && parameters.length > 0 && (
                  <div className="space-y-3">
                    {parameters.map((param) => {
                      const type = getParameterType(param);
                      
                      if (type === 'select') {
                        const options = param === 'type' ? ['random', 'gaussian', 'perlin'] : [];
                        return (
                          <div key={param} className="space-y-2">
                            <label className="text-sm text-white/80 capitalize">
                              {param.replace(/([A-Z])/g, ' $1').trim()}
                            </label>
                            <select
                              value={effect.params[param as keyof typeof effect.params] || 'random'}
                              onChange={(e) => onUpdateEffect(effect.id, {
                                params: { ...effect.params, [param]: e.target.value }
                              })}
                              className="w-full p-2 bg-white/10 border border-white/20 rounded-lg text-white text-sm"
                            >
                              {options.map(option => (
                                <option key={option} value={option} className="bg-gray-800">
                                  {option}
                                </option>
                              ))}
                            </select>
                          </div>
                        );
                      }
                      
                      return renderParameterControl(effect, param, type);
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
