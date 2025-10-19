"use client";

import { Navigation } from "@/components/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Send, Volume2, VolumeX, Settings, Users } from "lucide-react";
import { useState, useEffect } from "react";

interface StreamPageProps {
  params: {
    id: string;
  };
}

export default function StreamPage({ params }: StreamPageProps) {
  const [isConnected, setIsConnected] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [query, setQuery] = useState("");
  const [isMuted, setIsMuted] = useState(false);
  const [listeners, setListeners] = useState(0);

  // Mock stream data based on ID
  const streamData = {
    "ocean": {
      title: "Ocean Waves",
      description: "Relaxing ocean sounds with ambient music",
      thumbnail: "/ocean-thumb.jpg",
      listeners: 2300
    },
    "city": {
      title: "City Lights", 
      description: "Urban nightscape with electronic beats",
      thumbnail: "/city-thumb.jpg",
      listeners: 1800
    },
    "forest": {
      title: "Forest Rain",
      description: "Nature sounds with orchestral arrangements", 
      thumbnail: "/forest-thumb.jpg",
      listeners: 3100
    }
  };

  const currentStream = streamData[params.id as keyof typeof streamData] || streamData.ocean;

  useEffect(() => {
    // Simulate WebSocket connection
    const timer = setTimeout(() => {
      setIsConnected(true);
      setListeners(currentStream.listeners);
      // TODO: Open WebSocket connection to backend
      // TODO: Start video playback when music generation begins
    }, 1000);

    return () => clearTimeout(timer);
  }, [currentStream.listeners]);

  const handleQuerySubmit = () => {
    if (query.trim()) {
      // Send query to WebSocket for music modification
      console.log("Sending query:", query);
      // TODO: Send to WebSocket backend
      setQuery("");
    }
  };

  const togglePlay = () => {
    setIsPlaying(!isPlaying);
  };

  const toggleMute = () => {
    setIsMuted(!isMuted);
  };

  return (
    <div className="min-h-screen bg-slate-950 relative overflow-hidden">
      {/* Twinkling Stars Background */}
      <div className="stars-container">
        <div className="stars"></div>
        <div className="stars2"></div>
        <div className="stars3"></div>
      </div>

      {/* Navigation */}
      <Navigation />

      {/* Main Content */}
      <main className="container mx-auto px-6 pt-32 pb-20">
        <div className="max-w-6xl mx-auto">
          {/* Stream Header */}
          <div className="mb-6">
            <h1 className="text-3xl font-semibold text-white mb-2">{currentStream.title}</h1>
            <p className="text-slate-300">{currentStream.description}</p>
            <div className="flex items-center gap-4 mt-2">
              <div className="flex items-center gap-2 text-sm text-slate-400">
                <Users className="w-4 h-4" />
                <span>{listeners.toLocaleString()} listening</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`}></div>
                <span className={isConnected ? 'text-green-400' : 'text-red-400'}>
                  {isConnected ? 'Connected' : 'Connecting...'}
                </span>
              </div>
            </div>
          </div>

          <div className="grid lg:grid-cols-3 gap-6">
            {/* Video Player */}
            <div className="lg:col-span-2">
              <Card className="bg-slate-900/50 backdrop-blur-md border-slate-700/50">
                <CardContent className="p-0">
                  <div className="relative aspect-video bg-slate-800 rounded-lg overflow-hidden">
                    {/* Video Placeholder */}
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="text-center">
                        <div className="w-16 h-16 rounded-full bg-slate-700 flex items-center justify-center mx-auto mb-4">
                          <Volume2 className="w-8 h-8 text-slate-400" />
                        </div>
                        <p className="text-slate-400">Video will start when music generation begins</p>
                      </div>
                    </div>
                    
                    {/* Play Button Overlay */}
                    <div className="absolute inset-0 flex items-center justify-center">
                      <Button
                        onClick={togglePlay}
                        size="lg"
                        className="rounded-full w-16 h-16 bg-sky-500 hover:bg-sky-600"
                      >
                        {isPlaying ? '⏸️' : '▶️'}
                      </Button>
                    </div>

                    {/* Controls */}
                    <div className="absolute bottom-4 right-4 flex gap-2">
                      <Button
                        onClick={toggleMute}
                        size="sm"
                        variant="outline"
                        className="rounded-full border-slate-600 hover:border-sky-400"
                      >
                        {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="rounded-full border-slate-600 hover:border-sky-400"
                      >
                        <Settings className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Music Controls */}
            <div className="space-y-6">
              {/* Query Input */}
              <Card className="bg-slate-900/50 backdrop-blur-md border-slate-700/50">
                <CardContent className="p-6">
                  <h3 className="text-lg font-semibold text-white mb-4">Modify Music</h3>
                  <div className="space-y-4">
                    <div>
                      <label className="text-sm text-slate-300 mb-2 block">
                        Describe how you want the music to change:
                      </label>
                      <div className="flex gap-2">
                        <Input
                          value={query}
                          onChange={(e) => setQuery(e.target.value)}
                          placeholder="e.g., 'make it more upbeat' or 'add piano'"
                          className="bg-slate-800 border-slate-600 text-white placeholder-slate-400"
                          onKeyPress={(e) => e.key === 'Enter' && handleQuerySubmit()}
                        />
                        <Button
                          onClick={handleQuerySubmit}
                          size="sm"
                          className="rounded-full bg-sky-500 hover:bg-sky-600"
                        >
                          <Send className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Quick Suggestions */}
              <Card className="bg-slate-900/50 backdrop-blur-md border-slate-700/50">
                <CardContent className="p-6">
                  <h3 className="text-lg font-semibold text-white mb-4">Quick Suggestions</h3>
                  <div className="space-y-2">
                    {[
                      "Make it more energetic",
                      "Add orchestral elements", 
                      "Slow down the tempo",
                      "Add electronic sounds",
                      "Make it more ambient"
                    ].map((suggestion, index) => (
                      <Button
                        key={index}
                        variant="outline"
                        size="sm"
                        className="w-full justify-start text-left border-slate-600 hover:border-sky-400 hover:text-sky-400"
                        onClick={() => setQuery(suggestion)}
                      >
                        {suggestion}
                      </Button>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
