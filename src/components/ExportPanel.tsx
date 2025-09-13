'use client';

import { useState, useRef } from 'react';
import { ExportOptions, WatermarkConfig } from '../types/glitch';
import { GlitchPreviewRef } from './GlitchPreview';

interface ExportPanelProps {
  canvasRef: React.RefObject<GlitchPreviewRef | null>;
  effects: { enabled: boolean; type: string }[];
  isProcessing: boolean;
}

export default function ExportPanel({ canvasRef, effects, isProcessing }: ExportPanelProps) {
  const [exportOptions, setExportOptions] = useState<ExportOptions>({
    format: 'png',
    quality: 0.9,
    watermark: null,
  });
  const [isExporting, setIsExporting] = useState(false);
  const [watermarkConfig, setWatermarkConfig] = useState<WatermarkConfig>({
    text: 'WebGlitch',
    fontSize: 24,
    color: '#ffffff',
    opacity: 0.7,
    position: 'bottom-right',
    offset: { x: 20, y: 20 },
  });
  const [showWatermarkSettings, setShowWatermarkSettings] = useState(false);

  const downloadLinkRef = useRef<HTMLDivElement>(null);

  const applyWatermark = (canvas: HTMLCanvasElement, config: WatermarkConfig): HTMLCanvasElement => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return canvas;

    // Create a new canvas for the watermarked image
    const watermarkedCanvas = document.createElement('canvas');
    watermarkedCanvas.width = canvas.width;
    watermarkedCanvas.height = canvas.height;
    const watermarkedCtx = watermarkedCanvas.getContext('2d');
    if (!watermarkedCtx) return canvas;

    // Draw original image
    watermarkedCtx.drawImage(canvas, 0, 0);

    // Apply watermark
    watermarkedCtx.font = `${config.fontSize}px Arial`;
    watermarkedCtx.fillStyle = config.color;
    watermarkedCtx.globalAlpha = config.opacity;

    // Calculate position
    const textMetrics = watermarkedCtx.measureText(config.text);
    let x = 0, y = 0;

    switch (config.position) {
      case 'top-left':
        x = config.offset.x;
        y = config.fontSize + config.offset.y;
        break;
      case 'top-right':
        x = canvas.width - textMetrics.width - config.offset.x;
        y = config.fontSize + config.offset.y;
        break;
      case 'bottom-left':
        x = config.offset.x;
        y = canvas.height - config.offset.y;
        break;
      case 'bottom-right':
        x = canvas.width - textMetrics.width - config.offset.x;
        y = canvas.height - config.offset.y;
        break;
      case 'center':
        x = (canvas.width - textMetrics.width) / 2 + config.offset.x;
        y = (canvas.height + config.fontSize) / 2 + config.offset.y;
        break;
    }

    watermarkedCtx.fillText(config.text, x, y);
    watermarkedCtx.globalAlpha = 1;

    return watermarkedCanvas;
  };

  const exportImage = async () => {
    if (!canvasRef.current) return;

    setIsExporting(true);

    try {
      let canvas = canvasRef.current.getCanvas();
      if (!canvas) return;

      // Apply watermark if enabled
      if (exportOptions.watermark) {
        canvas = applyWatermark(canvas, watermarkConfig);
      }

      // Convert to blob
      const blob = await new Promise<Blob>((resolve) => {
        canvas.toBlob((blob) => {
          if (blob) resolve(blob);
        }, `image/${exportOptions.format}`, exportOptions.quality);
      });

      // Create download link
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `glitched-image.${exportOptions.format}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

    } catch (error) {
      console.error('Export failed:', error);
    } finally {
      setIsExporting(false);
    }
  };

  const exportGif = async () => {
    if (!canvasRef.current) return;

    setIsExporting(true);

    try {
      // This would require gif.js library for actual GIF creation
      // For now, we'll export as PNG with a note
      alert('GIF export requires additional setup. Exporting as PNG instead.');
      await exportImage();
    } catch (error) {
      console.error('GIF export failed:', error);
    } finally {
      setIsExporting(false);
    }
  };

  const hasJitterEffect = effects.some(effect => 
    effect.enabled && effect.type === 'jitter'
  );

  return (
    <div className="bg-white/10 backdrop-blur-sm rounded-lg p-6 border border-white/20">
      <h2 className="text-xl font-semibold text-white mb-4">Export</h2>

      {/* Format Selection */}
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-white/80 mb-2">
            Format
          </label>
          <div className="grid grid-cols-3 gap-2">
            {['png', 'jpeg', 'gif'].map((format) => (
              <button
                key={format}
                onClick={() => setExportOptions(prev => ({ ...prev, format: format as 'png' | 'jpeg' | 'gif' }))}
                className={`p-2 rounded-lg text-sm font-medium transition-colors ${
                  exportOptions.format === format
                    ? 'bg-purple-600 text-white'
                    : 'bg-white/10 text-white/70 hover:bg-white/20'
                }`}
              >
                {format.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        {/* Quality (for JPEG) */}
        {exportOptions.format === 'jpeg' && (
          <div>
            <label className="block text-sm font-medium text-white/80 mb-2">
              Quality: {Math.round(exportOptions.quality * 100)}%
            </label>
            <input
              type="range"
              min="0.1"
              max="1"
              step="0.1"
              value={exportOptions.quality}
              onChange={(e) => setExportOptions(prev => ({
                ...prev,
                quality: parseFloat(e.target.value)
              }))}
              className="w-full h-2 bg-white/20 rounded-lg appearance-none cursor-pointer slider"
            />
          </div>
        )}

        {/* Watermark Toggle */}
        <div className="flex items-center justify-between">
          <label className="text-sm font-medium text-white/80">
            Add Watermark
          </label>
          <input
            type="checkbox"
            checked={!!exportOptions.watermark}
            onChange={(e) => setExportOptions(prev => ({
              ...prev,
              watermark: e.target.checked ? watermarkConfig : null
            }))}
            className="w-4 h-4 text-purple-600 bg-white/20 border-white/30 rounded focus:ring-purple-500"
          />
        </div>

        {/* Watermark Settings */}
        {exportOptions.watermark && (
          <div className="bg-white/5 rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-white font-medium">Watermark Settings</h3>
              <button
                onClick={() => setShowWatermarkSettings(!showWatermarkSettings)}
                className="text-white/60 hover:text-white transition-colors"
              >
                <svg
                  className={`w-4 h-4 transition-transform ${showWatermarkSettings ? 'rotate-180' : ''}`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>
            </div>

            {showWatermarkSettings && (
              <div className="space-y-3">
                <div>
                  <label className="block text-sm text-white/80 mb-1">Text</label>
                  <input
                    type="text"
                    value={watermarkConfig.text}
                    onChange={(e) => setWatermarkConfig(prev => ({ ...prev, text: e.target.value }))}
                    className="w-full p-2 bg-white/10 border border-white/20 rounded-lg text-white text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm text-white/80 mb-1">Size</label>
                    <input
                      type="number"
                      min="8"
                      max="72"
                      value={watermarkConfig.fontSize}
                      onChange={(e) => setWatermarkConfig(prev => ({ ...prev, fontSize: parseInt(e.target.value) }))}
                      className="w-full p-2 bg-white/10 border border-white/20 rounded-lg text-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-white/80 mb-1">Opacity</label>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.1"
                      value={watermarkConfig.opacity}
                      onChange={(e) => setWatermarkConfig(prev => ({ ...prev, opacity: parseFloat(e.target.value) }))}
                      className="w-full h-2 bg-white/20 rounded-lg appearance-none cursor-pointer slider"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm text-white/80 mb-1">Position</label>
                  <select
                    value={watermarkConfig.position}
                    onChange={(e) => setWatermarkConfig(prev => ({ ...prev, position: e.target.value as WatermarkConfig['position'] }))}
                    className="w-full p-2 bg-white/10 border border-white/20 rounded-lg text-white text-sm"
                  >
                    <option value="top-left" className="bg-gray-800">Top Left</option>
                    <option value="top-right" className="bg-gray-800">Top Right</option>
                    <option value="bottom-left" className="bg-gray-800">Bottom Left</option>
                    <option value="bottom-right" className="bg-gray-800">Bottom Right</option>
                    <option value="center" className="bg-gray-800">Center</option>
                  </select>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Export Buttons */}
        <div className="space-y-2">
          {exportOptions.format === 'gif' && hasJitterEffect ? (
            <button
              onClick={exportGif}
              disabled={isExporting || isProcessing}
              className="w-full py-3 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium rounded-lg transition-all duration-200"
            >
              {isExporting ? 'Creating GIF...' : 'Export Animated GIF'}
            </button>
          ) : (
            <button
              onClick={exportImage}
              disabled={isExporting || isProcessing}
              className="w-full py-3 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium rounded-lg transition-all duration-200"
            >
              {isExporting ? 'Exporting...' : `Export ${exportOptions.format.toUpperCase()}`}
            </button>
          )}

          {exportOptions.format === 'gif' && !hasJitterEffect && (
            <p className="text-xs text-white/60 text-center">
              GIF export works best with jitter effects
            </p>
          )}
        </div>
      </div>

      <div ref={downloadLinkRef} style={{ display: 'none' }} />
    </div>
  );
}
