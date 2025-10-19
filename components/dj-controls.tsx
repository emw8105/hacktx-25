"use client";

import { useState, useEffect } from "react";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { 
  Volume2, 
  Zap, 
  Heart, 
  Music, 
  Play, 
  Pause, 
  RotateCcw,
  Settings,
  ChevronLeft,
  ChevronRight
} from "lucide-react";

interface DJControlsProps {
  onParameterChange: (params: DJParameters) => void;
  isConnected: boolean;
  isPlaying: boolean;
}

export interface DJParameters {
  tempo: number;        // 60-180 BPM
  energy: number;      // 0-100
  mood: number;        // 0-100 (0=sad, 100=happy)
  intensity: number;   // 0-100
  genre: string;       // 'electronic', 'jazz', 'orchestral', 'ambient', 'rock'
  volume: number;      // 0-100
}

export default function DJControls({ onParameterChange, isConnected, isPlaying }: DJControlsProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [parameters, setParameters] = useState<DJParameters>({
    tempo: 120,
    energy: 50,
    mood: 50,
    intensity: 50,
    genre: 'electronic',
    volume: 80
  });

  const [isDragging, setIsDragging] = useState(false);

  const genres = [
    { id: 'electronic', label: 'Electronic', color: 'bg-purple-500' },
    { id: 'jazz', label: 'Jazz', color: 'bg-amber-500' },
    { id: 'orchestral', label: 'Orchestral', color: 'bg-blue-500' },
    { id: 'ambient', label: 'Ambient', color: 'bg-green-500' },
    { id: 'rock', label: 'Rock', color: 'bg-red-500' }
  ];

  const updateParameter = (key: keyof DJParameters, value: number | string) => {
    const newParams = { ...parameters, [key]: value };
    setParameters(newParams);
    onParameterChange(newParams);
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

  const getMoodColor = (mood: number) => {
    if (mood < 20) return 'text-red-400';
    if (mood < 40) return 'text-orange-400';
    if (mood < 60) return 'text-yellow-400';
    if (mood < 80) return 'text-green-400';
    return 'text-blue-400';
  };

  const getEnergyColor = (energy: number) => {
    if (energy < 20) return 'text-slate-400';
    if (energy < 40) return 'text-blue-400';
    if (energy < 60) return 'text-green-400';
    if (energy < 80) return 'text-yellow-400';
    return 'text-red-400';
  };

  return (
    <>
      {/* Toggle Button - Always visible, positioned independently */}
      <Button
        onClick={() => setIsExpanded(!isExpanded)}
        className={`fixed right-4 top-20 w-12 h-12 rounded-full z-50 ${
          isExpanded ? 'bg-slate-800 border-slate-600' : 'bg-slate-900/95 border-slate-700 animate-pulse'
        } border hover:bg-slate-700 transition-all shadow-lg`}
        variant="outline"
      >
        {isExpanded ? (
          <ChevronRight className="w-4 h-4 text-white" />
        ) : (
          <Settings className="w-4 h-4 text-cyan-400" />
        )}
      </Button>

      {/* DJ Control Panel */}
      <div className={`fixed right-0 top-20 z-40 transition-all duration-300 ${
        isExpanded ? 'translate-x-0' : 'translate-x-full'
      }`}>
        <Card className={`w-72 bg-slate-900/95 backdrop-blur-md border border-slate-700/50 shadow-2xl ${
          isExpanded ? 'opacity-100' : 'opacity-0 pointer-events-none'
        } transition-all duration-300`}>
        <CardHeader className="pb-3">
          <CardTitle className="text-white text-lg flex items-center gap-2">
            <Music className="w-5 h-5 text-cyan-400" />
            DJ Controls
            <div className={`ml-auto w-2 h-2 rounded-full ${
              isConnected ? 'bg-green-400' : 'bg-red-400'
            }`} />
          </CardTitle>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Tempo Control */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-slate-300">Tempo</label>
              <span className="text-sm text-cyan-400 font-mono">{parameters.tempo} BPM</span>
            </div>
            <Slider
              value={[parameters.tempo]}
              onValueChange={([value]) => updateParameter('tempo', value)}
              min={60}
              max={180}
              step={5}
              className="w-full"
              onPointerDown={() => setIsDragging(true)}
              onPointerUp={() => setIsDragging(false)}
            />
            <div className="flex justify-between text-xs text-slate-500">
              <span>Slow</span>
              <span>Fast</span>
            </div>
          </div>

          {/* Energy Control */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-slate-300">Energy</label>
              <span className={`text-sm font-mono ${getEnergyColor(parameters.energy)}`}>
                {parameters.energy}%
              </span>
            </div>
            <Slider
              value={[parameters.energy]}
              onValueChange={([value]) => updateParameter('energy', value)}
              min={0}
              max={100}
              step={5}
              className="w-full"
              onPointerDown={() => setIsDragging(true)}
              onPointerUp={() => setIsDragging(false)}
            />
            <div className="flex justify-between text-xs text-slate-500">
              <span>Calm</span>
              <span>Intense</span>
            </div>
          </div>

          {/* Mood Control */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-slate-300">Mood</label>
              <span className={`text-sm font-mono ${getMoodColor(parameters.mood)}`}>
                {parameters.mood}%
              </span>
            </div>
            <Slider
              value={[parameters.mood]}
              onValueChange={([value]) => updateParameter('mood', value)}
              min={0}
              max={100}
              step={5}
              className="w-full"
              onPointerDown={() => setIsDragging(true)}
              onPointerUp={() => setIsDragging(false)}
            />
            <div className="flex justify-between text-xs text-slate-500">
              <span>Sad</span>
              <span>Happy</span>
            </div>
          </div>

          {/* Intensity Control */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-slate-300">Intensity</label>
              <span className="text-sm text-purple-400 font-mono">{parameters.intensity}%</span>
            </div>
            <Slider
              value={[parameters.intensity]}
              onValueChange={([value]) => updateParameter('intensity', value)}
              min={0}
              max={100}
              step={5}
              className="w-full"
              onPointerDown={() => setIsDragging(true)}
              onPointerUp={() => setIsDragging(false)}
            />
            <div className="flex justify-between text-xs text-slate-500">
              <span>Soft</span>
              <span>Hard</span>
            </div>
          </div>

          {/* Genre Selection */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-300">Genre</label>
            <div className="grid grid-cols-2 gap-2">
              {genres.map((genre) => (
                <Button
                  key={genre.id}
                  onClick={() => updateParameter('genre', genre.id)}
                  variant={parameters.genre === genre.id ? "default" : "outline"}
                  className={`h-8 text-xs ${
                    parameters.genre === genre.id 
                      ? `${genre.color} text-white border-0` 
                      : 'bg-slate-800 text-slate-300 border-slate-600 hover:bg-slate-700'
                  }`}
                >
                  {genre.label}
                </Button>
              ))}
            </div>
          </div>

          {/* Volume Control */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-slate-300 flex items-center gap-1">
                <Volume2 className="w-4 h-4" />
                Volume
              </label>
              <span className="text-sm text-slate-400 font-mono">{parameters.volume}%</span>
            </div>
            <Slider
              value={[parameters.volume]}
              onValueChange={([value]) => updateParameter('volume', value)}
              min={0}
              max={100}
              step={5}
              className="w-full"
            />
          </div>

          {/* Action Buttons */}
          <div className="flex gap-2 pt-2">
            <Button
              onClick={resetToDefaults}
              variant="outline"
              size="sm"
              className="flex-1 bg-slate-800 border-slate-600 text-slate-300 hover:bg-slate-700"
            >
              <RotateCcw className="w-4 h-4 mr-1" />
              Reset
            </Button>
            <Button
              onClick={() => onParameterChange(parameters)}
              variant="outline"
              size="sm"
              className="flex-1 bg-cyan-600 border-cyan-500 text-white hover:bg-cyan-700"
            >
              <Zap className="w-4 h-4 mr-1" />
              Apply
            </Button>
          </div>

          {/* Status Indicator */}
          <div className="pt-2 border-t border-slate-700">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Status:</span>
              <span className={`font-medium ${
                isConnected ? 'text-green-400' : 'text-red-400'
              }`}>
                {isConnected ? 'Connected' : 'Disconnected'}
              </span>
            </div>
            {isDragging && (
              <div className="text-xs text-cyan-400 mt-1 animate-pulse">
                Live adjusting...
              </div>
            )}
          </div>
        </CardContent>
        </Card>
      </div>
    </>
  );
}
