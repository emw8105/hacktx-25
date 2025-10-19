"use client";

import { Navigation } from "@/components/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Play, Music, Radio, Volume2, Loader2, Headphones, Mic, Zap } from "lucide-react";
import { useState, useEffect } from "react";

// Mock radio stations data
const RADIO_STATIONS = [
  {
    id: "cosmic-ambient",
    name: "Cosmic Ambient",
    description: "Deep space ambient sounds and ethereal melodies",
    genres: ["Ambient", "Space", "Meditation"],
    listeners: 2847,
    color: "from-purple-500 to-pink-500"
  },
  {
    id: "electronic-pulse",
    name: "Electronic Pulse",
    description: "High-energy electronic beats and synth waves",
    genres: ["Electronic", "Synthwave", "Cyberpunk"],
    listeners: 1923,
    color: "from-cyan-500 to-blue-500"
  },
  {
    id: "jazz-fusion",
    name: "Jazz Fusion",
    description: "Smooth jazz with cosmic influences",
    genres: ["Jazz", "Fusion", "Smooth"],
    listeners: 1456,
    color: "from-emerald-500 to-teal-500"
  },
  {
    id: "classical-space",
    name: "Classical Space",
    description: "Orchestral masterpieces with space themes",
    genres: ["Classical", "Orchestral", "Epic"],
    listeners: 892,
    color: "from-amber-500 to-orange-500"
  },
  {
    id: "techno-void",
    name: "Techno Void",
    description: "Dark techno beats from the void",
    genres: ["Techno", "Dark", "Industrial"],
    listeners: 3241,
    color: "from-red-500 to-pink-500"
  },
  {
    id: "chill-cosmos",
    name: "Chill Cosmos",
    description: "Relaxing beats for stargazing",
    genres: ["Chill", "Lounge", "Downtempo"],
    listeners: 1876,
    color: "from-indigo-500 to-purple-500"
  },
  {
    id: "rock-galaxy",
    name: "Rock Galaxy",
    description: "Space rock and cosmic guitar riffs",
    genres: ["Rock", "Space Rock", "Psychedelic"],
    listeners: 2156,
    color: "from-orange-500 to-red-500"
  },
  {
    id: "hip-hop-universe",
    name: "Hip-Hop Universe",
    description: "Cosmic beats and stellar rhymes",
    genres: ["Hip-Hop", "Trap", "Futuristic"],
    listeners: 3421,
    color: "from-pink-500 to-purple-500"
  },
  {
    id: "dubstep-dimension",
    name: "Dubstep Dimension",
    description: "Heavy bass drops from another dimension",
    genres: ["Dubstep", "Bass", "Heavy"],
    listeners: 1892,
    color: "from-green-500 to-cyan-500"
  }
];

export default function RadioPage() {
  const [stations, setStations] = useState(RADIO_STATIONS);
  const [isClient, setIsClient] = useState(false);
  const [currentlyPlaying, setCurrentlyPlaying] = useState<string | null>(null);

  useEffect(() => {
    setIsClient(true);
  }, []);

  const handleStationClick = (stationId: string) => {
    setCurrentlyPlaying(currentlyPlaying === stationId ? null : stationId);
  };


  const formatListeners = (count: number) => {
    if (count >= 1000) {
      return `${(count / 1000).toFixed(1)}K`;
    }
    return count.toString();
  };

  return (
    <div className="min-h-screen bg-black relative overflow-hidden">
      {/* Video Background */}
      <div className="absolute inset-0">
        {isClient && (
          <video
            autoPlay
            loop
            muted
            playsInline
            className="w-full h-full object-cover"
            style={{ filter: 'blur(1px)', animationDuration: '20s' }}
          >
            <source src="/lyria_header.mp4" type="video/mp4" />
            Your browser does not support the video tag.
          </video>
        )}
        {/* Fallback gradient background - very subtle */}
        <div className="absolute bottom-0 left-0 w-full h-1/3 bg-gradient-to-t from-teal-500/10 via-emerald-400/5 to-transparent"></div>
        <div className="absolute bottom-0 right-0 w-1/2 h-1/3 bg-gradient-to-tl from-teal-400/8 via-transparent to-transparent"></div>
        <div className="absolute bottom-0 left-0 w-1/2 h-1/3 bg-gradient-to-tr from-emerald-400/6 via-transparent to-transparent"></div>
      </div>

      {/* Twinkling Stars Overlay */}
      <div className="stars-container">
        <div className="stars"></div>
        <div className="stars2"></div>
        <div className="stars3"></div>
        <div className="stars4"></div>
      </div>

      {/* Navigation */}
      <div className="relative z-20">
        <Navigation />
      </div>

      {/* Main Content */}
      <main className="relative z-10 container mx-auto px-6 pt-20 pb-4">
        {/* Header */}
        <div className="mb-6">
          <div className="text-left mb-4">
             <h1 className="text-4xl md:text-5xl font-light tracking-tight leading-tight text-white mb-4">
               Cosmic <span className="text-cyan-400">Radio</span>
             </h1>
            <p className="text-lg text-slate-300">
              Discover AI-generated music stations from across the universe.
            </p>
          </div>
        </div>

        {/* Radio Stations Grid */}
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-white mb-3">Available Stations</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {stations.map((station) => {
              const isPlaying = currentlyPlaying === station.id;
              
              return (
                <div
                  key={station.id}
                  onClick={() => handleStationClick(station.id)}
                  className="group cursor-pointer"
                >
                  {/* Station Card */}
                  <div className="bg-black border border-white/20 rounded-2xl p-4 hover:border-cyan-400/50 transition-all duration-300 hover:scale-105 hover:shadow-2xl hover:shadow-cyan-400/20">
                    {/* Station Icon */}
                    <div className="flex items-center justify-between mb-4">
                      <div className={`w-16 h-16 rounded-2xl bg-gradient-to-r ${station.color} flex items-center justify-center`}>
                        <Radio className="w-8 h-8 text-white" />
                      </div>
                      <div className="text-right">
                        <div className="text-sm text-slate-400">
                          {formatListeners(station.listeners)} listeners
                        </div>
                      </div>
                    </div>

                    {/* Station Info */}
                    <div className="mb-4">
                      <h3 className="text-white text-lg font-semibold mb-2 line-clamp-1">
                        {station.name}
                      </h3>
                      <p className="text-slate-300 text-sm mb-2 line-clamp-2">
                        {station.description}
                      </p>
                      <div className="flex items-center gap-2 flex-wrap">
                        {station.genres.map((genre, index) => (
                          <span key={index} className="text-xs text-cyan-400 bg-cyan-400/10 px-2 py-1 rounded-full">
                            {genre}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Play Button */}
                    <div className="flex items-center justify-center">
                      <div className={`w-12 h-12 rounded-full flex items-center justify-center transition-all duration-300 ${
                        isPlaying 
                          ? 'bg-gradient-to-r from-blue-500 to-cyan-400 shadow-lg shadow-blue-500/25' 
                          : 'bg-white/10 group-hover:bg-cyan-500/20 group-hover:scale-110'
                      }`}>
                        {isPlaying ? (
                          <Volume2 className="w-6 h-6 text-white" />
                        ) : (
                          <Play className="w-6 h-6 text-cyan-400 fill-cyan-400 ml-1" />
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

      </main>
    </div>
  );
}
