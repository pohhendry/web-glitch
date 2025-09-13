'use client';

import { useState, useMemo } from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import {
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GlitchEffect } from '../types/glitch';
import EffectParameterControls from './EffectParameterControls';

interface EffectPickerProps {
  effects: GlitchEffect[];
  onAddEffect: (effectType: string) => void;
  onUpdateEffect: (id: string, updates: Partial<GlitchEffect>) => void;
  onRemoveEffect: (id: string) => void;
  onReorderEffects: (effects: GlitchEffect[]) => void;
}

// Enhanced effect catalog with new effects
const EFFECT_CATALOG = [
  { id: 'pixelSort', name: 'Pixel Sort', description: 'Sort pixels by brightness', category: 'distortion' },
  { id: 'rgbSplit', name: 'RGB Split', description: 'Separate RGB channels with offset', category: 'color' },
  { id: 'scanlines', name: 'Scanlines/CRT', description: 'Classic CRT scanline effect', category: 'retro' },
  { id: 'datamosh', name: 'Datamosh-like', description: 'JPEG re-encode glitch effect', category: 'compression' },
  { id: 'compressionArtifacts', name: 'Compression Artifacts', description: 'Simulate compression artifacts', category: 'compression' },
  { id: 'gifJitter', name: 'GIF Jitter', description: 'Animated GIF-style jitter', category: 'animation' },
  { id: 'noise', name: 'Noise', description: 'Add random or structured noise', category: 'texture' },
  { id: 'posterize', name: 'Posterize', description: 'Reduce color levels', category: 'color' },
  { id: 'rgbShift', name: 'RGB Shift', description: 'Separate RGB channels', category: 'color' },
  { id: 'distortion', name: 'Distortion', description: 'Wave-like distortion', category: 'distortion' },
  { id: 'chromaticAberration', name: 'Chromatic Aberration', description: 'Color separation', category: 'color' },
  { id: 'pixelate', name: 'Pixelate', description: 'Block pixelation', category: 'distortion' },
  { id: 'jitter', name: 'Jitter', description: 'Animated jitter effect', category: 'animation' },
];

const CATEGORIES = [
  { id: 'all', name: 'All Effects' },
  { id: 'color', name: 'Color Effects' },
  { id: 'distortion', name: 'Distortion' },
  { id: 'compression', name: 'Compression' },
  { id: 'animation', name: 'Animation' },
  { id: 'texture', name: 'Texture' },
  { id: 'retro', name: 'Retro' },
];

interface SortableEffectItemProps {
  effect: GlitchEffect;
  onUpdateEffect: (id: string, updates: Partial<GlitchEffect>) => void;
  onRemoveEffect: (id: string) => void;
}

function SortableEffectItem({ effect, onUpdateEffect, onRemoveEffect }: SortableEffectItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: effect.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const effectInfo = EFFECT_CATALOG.find(e => e.id === effect.type);

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="bg-white/5 rounded-lg p-4 border border-white/10"
    >
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center space-x-3">
          <div
            {...attributes}
            {...listeners}
            className="cursor-grab active:cursor-grabbing p-1 hover:bg-white/10 rounded"
            title="Drag to reorder"
          >
            <svg className="w-4 h-4 text-white/60" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8h16M4 16h16" />
            </svg>
          </div>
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
          title="Remove effect"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Parameter Controls */}
      {effect.enabled && (
        <div className="mt-3">
          <EffectParameterControls
            effect={effect}
            onUpdateEffect={onUpdateEffect}
          />
        </div>
      )}
    </div>
  );
}

export default function EffectPicker({
  effects,
  onAddEffect,
  onUpdateEffect,
  onRemoveEffect,
  onReorderEffects,
}: EffectPickerProps) {
  const [isAddingEffect, setIsAddingEffect] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const filteredEffects = useMemo(() => {
    let filtered = EFFECT_CATALOG;

    // Filter by category
    if (selectedCategory !== 'all') {
      filtered = filtered.filter(effect => effect.category === selectedCategory);
    }

    // Filter by search query
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(effect =>
        effect.name.toLowerCase().includes(query) ||
        effect.description.toLowerCase().includes(query) ||
        effect.category.toLowerCase().includes(query)
      );
    }

    // Filter out already added effects
    const addedEffectTypes = effects.map(e => e.type);
    filtered = filtered.filter(effect => !addedEffectTypes.includes(effect.id));

    return filtered;
  }, [searchQuery, selectedCategory, effects]);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      const oldIndex = effects.findIndex(effect => effect.id === active.id);
      const newIndex = effects.findIndex(effect => effect.id === over.id);
      
      const reorderedEffects = arrayMove(effects, oldIndex, newIndex);
      onReorderEffects(reorderedEffects);
    }
  };

  const handleAddEffect = (effectType: string) => {
    onAddEffect(effectType);
    setIsAddingEffect(false);
    setSearchQuery('');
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
          <h3 className="text-white font-medium mb-3">Choose effects to add:</h3>
          
          {/* Search and Category Filters */}
          <div className="mb-4 space-y-3">
            <input
              type="text"
              placeholder="Search effects..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full p-2 bg-white/10 border border-white/20 rounded-lg text-white placeholder-white/50 text-sm"
            />
            
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((category) => (
                <button
                  key={category.id}
                  onClick={() => setSelectedCategory(category.id)}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                    selectedCategory === category.id
                      ? 'bg-purple-600 text-white'
                      : 'bg-white/10 text-white/70 hover:bg-white/20'
                  }`}
                >
                  {category.name}
                </button>
              ))}
            </div>
          </div>

          {/* Effect Grid */}
          <div className="grid grid-cols-1 gap-2 max-h-64 overflow-y-auto">
            {filteredEffects.length === 0 ? (
              <div className="text-center py-4 text-white/60">
                {searchQuery || selectedCategory !== 'all' 
                  ? 'No effects found matching your criteria'
                  : 'All effects have been added'
                }
              </div>
            ) : (
              filteredEffects.map((effect) => (
                <button
                  key={effect.id}
                  onClick={() => handleAddEffect(effect.id)}
                  className="text-left p-3 bg-white/5 hover:bg-white/10 rounded-lg transition-colors border border-white/10"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-medium text-white">{effect.name}</div>
                      <div className="text-sm text-white/60">{effect.description}</div>
                    </div>
                    <span className="text-xs text-white/40 bg-white/10 px-2 py-1 rounded">
                      {CATEGORIES.find(c => c.id === effect.category)?.name}
                    </span>
                  </div>
                </button>
              ))
            )}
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
            <p className="text-white/40 text-sm">Click "Add Effect" to get started</p>
          </div>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={effects.map(e => e.id)}
              strategy={verticalListSortingStrategy}
            >
              {effects.map((effect) => (
                <SortableEffectItem
                  key={effect.id}
                  effect={effect}
                  onUpdateEffect={onUpdateEffect}
                  onRemoveEffect={onRemoveEffect}
                />
              ))}
            </SortableContext>
          </DndContext>
        )}
      </div>
    </div>
  );
}
