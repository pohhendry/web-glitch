'use client';

import { GlitchEffect } from '../types/glitch';

interface EffectParameterControlsProps {
  effect: GlitchEffect;
  onUpdateEffect: (id: string, updates: Partial<GlitchEffect>) => void;
}

export default function EffectParameterControls({
  effect,
  onUpdateEffect,
}: EffectParameterControlsProps) {
  const getEffectParameters = (effectType: string) => {
    const params: Record<string, string> = {
      rgbShift: 'intensity,angle',
      noise: 'amount,type',
      distortion: 'strength,frequency',
      scanlines: 'opacity,count',
      chromaticAberration: 'strength,direction',
      pixelate: 'blockSize',
      jitter: 'intensity,jitterFrequency',
      pixelSort: 'threshold,angle,intensity',
      rgbSplit: 'redOffset,greenOffset,blueOffset,intensity',
      datamosh: 'intensity,blockSize,corruptionChance',
      compressionArtifacts: 'intensity,blockSize,quality',
      gifJitter: 'intensity,frameRate,colorReduction',
      posterize: 'levels,intensity',
    };
    return params[effectType]?.split(',') || [];
  };

  const getParameterType = (param: string) => {
    if (param === 'angle' || param === 'direction') return 'angle';
    if (param === 'count' || param === 'blockSize' || param === 'levels') return 'integer';
    if (param === 'type') return 'select';
    if (param === 'frameRate' || param === 'colorReduction' || param === 'quality' || 
        param === 'corruptionChance' || param === 'threshold') return 'float';
    return 'float';
  };

  const renderParameterControl = (param: string, type: string) => {
    const value = effect.params[param as keyof typeof effect.params] || 0;
    const min = 0;
    const max = type === 'angle' || type === 'direction' ? 360 : 1;
    const step = type === 'angle' || type === 'direction' ? 1 : 0.01;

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

  const parameters = getEffectParameters(effect.type);

  if (parameters.length === 0) {
    return null;
  }

  return (
    <div className="space-y-3">
      {parameters.map((param) => {
        const type = getParameterType(param);
        return renderParameterControl(param, type);
      })}
    </div>
  );
}
