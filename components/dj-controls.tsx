"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { 
  Volume2, 
  Zap, 
  Heart, 
  Star,
  Sparkles,
  Orbit,
  Flame,
  RotateCcw,
  Plus,
  Minus,
  Play,
  Pause
} from "lucide-react";

interface DJControlsProps {
  onParameterChange: (params: DJParameters) => void;
  isConnected: boolean;
  isPlaying: boolean;
  onExpandedChange?: (expanded: boolean) => void;
}

export interface DJParameters {
  tempo: number;        // 60-180 BPM
  energy: number;      // 0-100
  mood: number;        // 0-100 (0=sad, 100=happy)
  intensity: number;   // 0-100
  genre: string;       // 'electronic', 'jazz', 'orchestral', 'ambient', 'rock'
  volume: number;      // 0-100
}

export default function DJControls({ onParameterChange, isConnected, isPlaying, onExpandedChange }: DJControlsProps) {
  const [parameters, setParameters] = useState<DJParameters>({
    tempo: 120,
    energy: 50,
    mood: 50,
    intensity: 50,
    genre: 'electronic',
    volume: 80
  });

  const [isDragging, setIsDragging] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  // Notify parent when expanded state changes
  useEffect(() => {
    onExpandedChange?.(isExpanded);
  }, [isExpanded, onExpandedChange]);


  const updateParameter = (key: keyof DJParameters, value: number | string) => {
    const newParams = { ...parameters, [key]: value };
    setParameters(newParams);
    onParameterChange(newParams);
  };

  const adjustParameter = (key: keyof DJParameters, delta: number) => {
    const currentValue = parameters[key] as number;
    const newValue = Math.max(0, Math.min(100, currentValue + delta));
    updateParameter(key, newValue);
  };

  const resetToDefaults = () => {
    const defaults: DJParameters = {
      tempo: 120,
      energy: 50,
      mood: 50,
      intensity: 50,
      genre: 'electronic',
      volume: 80
    };
    setParameters(defaults);
    onParameterChange(defaults);
  };

  return (
    <>
      {/* Toggle Button */}
      <Button
        onClick={() => setIsExpanded(!isExpanded)}
        className={`fixed bottom-4 right-6 w-14 h-14 rounded-full z-50 ${
          isExpanded 
            ? 'bg-gradient-to-r from-cyan-500/30 to-blue-500/30 border-cyan-400/60 shadow-2xl shadow-cyan-500/50' 
            : 'bg-black/70 border-white/30 hover:border-cyan-400/60 hover:bg-gradient-to-r hover:from-cyan-500/20 hover:to-blue-500/20'
        } border backdrop-blur-xl hover:scale-110 transition-all duration-500 shadow-2xl`}
        variant="outline"
      >
        {isExpanded ? (
          <Minus className="w-6 h-6 text-cyan-400" />
        ) : (
          <Sparkles className="w-6 h-6 text-cyan-400 animate-pulse" />
        )}
      </Button>

      {/* Collapsible Control Panel */}
      <div className={`fixed bottom-0 left-0 right-0 z-40 bg-black/95 backdrop-blur-xl border-t border-white/10 transition-all duration-500 ${
        isExpanded ? 'translate-y-0' : 'translate-y-full'
      }`}>
        {/* Compact Control Bar */}
        <div className="container mx-auto px-4 py-4">
        
        {/* Compact Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-6 h-6 rounded-full bg-gradient-to-r from-cyan-500 to-blue-500 flex items-center justify-center">
              <Star className="w-3 h-3 text-white" />
            </div>
            <h3 className="text-lg font-medium text-white">Cosmic Controls</h3>
            <div className={`w-2 h-2 rounded-full ${
              isConnected ? 'bg-green-400 animate-pulse' : 'bg-red-400'
            }`} />
          </div>
          
          <Button
            onClick={resetToDefaults}
            variant="outline"
            size="sm"
            className="bg-slate-800/50 border-slate-600/50 text-slate-300 hover:bg-slate-700/50 hover:border-cyan-400/50"
          >
            <RotateCcw className="w-3 h-3 mr-1" />
            Reset
          </Button>
        </div>

        {/* Compact Control Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
          
          {/* Pulse Control - Compact */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 mb-2">
              <Zap className="w-4 h-4 text-cyan-400" />
              <span className="text-sm font-medium text-white">Pulse</span>
              <span className="ml-auto text-sm font-mono text-cyan-400">{parameters.tempo}</span>
            </div>
            
            <div className="flex items-center gap-1">
              <Button
                onClick={() => updateParameter('tempo', Math.max(60, parameters.tempo - 10))}
                size="sm"
                className="w-8 h-8 rounded-full bg-slate-800/50 border border-slate-600/50 hover:bg-slate-700/50 hover:border-cyan-400/50"
              >
                <Minus className="w-3 h-3 text-cyan-400" />
              </Button>
              
              <div className="flex-1 h-8 rounded-full bg-gradient-to-r from-cyan-500/20 to-blue-500/20 border border-cyan-400/30 flex items-center justify-center">
                <span className="text-sm font-bold text-cyan-400">{parameters.tempo} BPM</span>
              </div>
              
              <Button
                onClick={() => updateParameter('tempo', Math.min(180, parameters.tempo + 10))}
                size="sm"
                className="w-8 h-8 rounded-full bg-slate-800/50 border border-slate-600/50 hover:bg-slate-700/50 hover:border-cyan-400/50"
              >
                <Plus className="w-3 h-3 text-cyan-400" />
              </Button>
            </div>
          </div>

          {/* Energy Control - Compact */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 mb-2">
              <Flame className="w-4 h-4 text-yellow-400" />
              <span className="text-sm font-medium text-white">Energy</span>
              <span className="ml-auto text-sm font-mono text-yellow-400">{parameters.energy}%</span>
            </div>
            
            <div className="flex items-center gap-1">
              <Button
                onClick={() => adjustParameter('energy', -10)}
                size="sm"
                className="w-8 h-8 rounded-full bg-slate-800/50 border border-slate-600/50 hover:bg-slate-700/50 hover:border-yellow-400/50"
              >
                <Minus className="w-3 h-3 text-yellow-400" />
              </Button>
              
              <div className="flex-1 h-8 rounded-full bg-gradient-to-r from-yellow-500/20 to-orange-500/20 border border-yellow-400/30 flex items-center justify-center">
                <span className="text-sm font-bold text-yellow-400">{parameters.energy}%</span>
              </div>
              
              <Button
                onClick={() => adjustParameter('energy', 10)}
                size="sm"
                className="w-8 h-8 rounded-full bg-slate-800/50 border border-slate-600/50 hover:bg-slate-700/50 hover:border-yellow-400/50"
              >
                <Plus className="w-3 h-3 text-yellow-400" />
              </Button>
            </div>
          </div>

          {/* Mood Control - Compact */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 mb-2">
              <Heart className="w-4 h-4 text-pink-400" />
              <span className="text-sm font-medium text-white">Mood</span>
              <span className="ml-auto text-sm font-mono text-pink-400">{parameters.mood}%</span>
            </div>
            
            <div className="flex items-center gap-1">
              <Button
                onClick={() => adjustParameter('mood', -10)}
                size="sm"
                className="w-8 h-8 rounded-full bg-slate-800/50 border border-slate-600/50 hover:bg-slate-700/50 hover:border-pink-400/50"
              >
                <Minus className="w-3 h-3 text-pink-400" />
              </Button>
              
              <div className="flex-1 h-8 rounded-full bg-gradient-to-r from-pink-500/20 to-red-500/20 border border-pink-400/30 flex items-center justify-center">
                <span className="text-sm font-bold text-pink-400">{parameters.mood}%</span>
              </div>
              
              <Button
                onClick={() => adjustParameter('mood', 10)}
                size="sm"
                className="w-8 h-8 rounded-full bg-slate-800/50 border border-slate-600/50 hover:bg-slate-700/50 hover:border-pink-400/50"
              >
                <Plus className="w-3 h-3 text-pink-400" />
              </Button>
            </div>
          </div>

          {/* Intensity Control - Compact */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 mb-2">
              <Orbit className="w-4 h-4 text-purple-400" />
              <span className="text-sm font-medium text-white">Intensity</span>
              <span className="ml-auto text-sm font-mono text-purple-400">{parameters.intensity}%</span>
            </div>
            
            <div className="flex items-center gap-1">
              <Button
                onClick={() => adjustParameter('intensity', -10)}
                size="sm"
                className="w-8 h-8 rounded-full bg-slate-800/50 border border-slate-600/50 hover:bg-slate-700/50 hover:border-purple-400/50"
              >
                <Minus className="w-3 h-3 text-purple-400" />
              </Button>
              
              <div className="flex-1 h-8 rounded-full bg-gradient-to-r from-purple-500/20 to-pink-500/20 border border-purple-400/30 flex items-center justify-center">
                <span className="text-sm font-bold text-purple-400">{parameters.intensity}%</span>
              </div>
              
              <Button
                onClick={() => adjustParameter('intensity', 10)}
                size="sm"
                className="w-8 h-8 rounded-full bg-slate-800/50 border border-slate-600/50 hover:bg-slate-700/50 hover:border-purple-400/50"
              >
                <Plus className="w-3 h-3 text-purple-400" />
              </Button>
            </div>
          </div>


          {/* Volume Control - Compact */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 mb-2">
              <Volume2 className="w-4 h-4 text-cyan-400" />
              <span className="text-sm font-medium text-white">Volume</span>
              <span className="ml-auto text-sm font-mono text-cyan-400">{parameters.volume}%</span>
            </div>
            
            <div className="flex items-center gap-1">
              <Button
                onClick={() => adjustParameter('volume', -10)}
                size="sm"
                className="w-8 h-8 rounded-full bg-slate-800/50 border border-slate-600/50 hover:bg-slate-700/50 hover:border-cyan-400/50"
              >
                <Minus className="w-3 h-3 text-cyan-400" />
              </Button>
              
              <div className="flex-1 h-8 rounded-full bg-gradient-to-r from-cyan-500/20 to-blue-500/20 border border-cyan-400/30 flex items-center justify-center">
                <span className="text-sm font-bold text-cyan-400">{parameters.volume}%</span>
              </div>
              
              <Button
                onClick={() => adjustParameter('volume', 10)}
                size="sm"
                className="w-8 h-8 rounded-full bg-slate-800/50 border border-slate-600/50 hover:bg-slate-700/50 hover:border-cyan-400/50"
              >
                <Plus className="w-3 h-3 text-cyan-400" />
              </Button>
            </div>
          </div>
        </div>

          {/* Live Status */}
          <div className="mt-4 text-center">
            <div className="inline-flex items-center gap-2 text-xs text-cyan-400">
              <Sparkles className="w-3 h-3" />
              Live cosmic shaping active
            </div>
          </div>
        </div>
      </div>
    </>
  );
}