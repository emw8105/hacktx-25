"use client";

import { Navigation } from "@/components/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Play, Plus, Music, Sparkles, Video, Youtube } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

export default function Home() {
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [customName, setCustomName] = useState("");
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [selectedType, setSelectedType] = useState<"upload" | "youtube">("youtube");

  const handleStreamClick = (streamId: string) => {
    // Navigate to stream page
    window.location.href = `/stream/${streamId}`;
  };

  const handleCreateCustom = () => {
    setShowCustomModal(true);
  };

  const handleCustomSubmit = () => {
    if (customName.trim() && (youtubeUrl.trim() || selectedType === "upload")) {
      // Create custom stream and navigate
      const streamId = `custom-${Date.now()}`;
      // Store custom stream data in localStorage or send to backend
      localStorage.setItem(`stream-${streamId}`, JSON.stringify({
        name: customName,
        type: selectedType,
        url: youtubeUrl,
        isCustom: true
      }));
      window.location.href = `/stream/${streamId}`;
    }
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
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-4xl md:text-5xl font-normal tracking-tight leading-tight text-white mb-4">
            Live <span className="text-sky-400">Music Generation</span>
          </h1>
          <p className="text-lg text-slate-300 max-w-2xl mx-auto">
            Experience real-time AI music generation from live video streams. Choose a stream or create your own.
          </p>
        </div>

        {/* Featured Livestreams */}
        <div className="mb-12">
          <h2 className="text-2xl font-semibold text-white mb-6">Featured Streams</h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Stream 1 */}
            <Card 
              onClick={() => handleStreamClick("ocean")}
              className="bg-slate-900/50 backdrop-blur-md border-slate-700/50 hover:border-sky-400/50 transition-colors cursor-pointer group"
            >
              <div className="relative">
                <div className="aspect-video bg-slate-800 rounded-t-lg flex items-center justify-center">
                  <Play className="w-12 h-12 text-slate-400 group-hover:text-sky-400 transition-colors" />
                </div>
                <div className="absolute top-2 left-2 bg-red-600 text-white px-2 py-1 rounded text-xs font-medium">
                  LIVE
                </div>
              </div>
              <CardHeader>
                <CardTitle className="text-white">Ocean Waves</CardTitle>
                <CardDescription>Relaxing ocean sounds with ambient music</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-2 text-sm text-slate-400">
                  <Music className="w-4 h-4" />
                  <span>2.3k listening</span>
                </div>
              </CardContent>
            </Card>

            {/* Stream 2 */}
            <Card 
              onClick={() => handleStreamClick("city")}
              className="bg-slate-900/50 backdrop-blur-md border-slate-700/50 hover:border-sky-400/50 transition-colors cursor-pointer group"
            >
              <div className="relative">
                <div className="aspect-video bg-slate-800 rounded-t-lg flex items-center justify-center">
                  <Play className="w-12 h-12 text-slate-400 group-hover:text-sky-400 transition-colors" />
                </div>
                <div className="absolute top-2 left-2 bg-red-600 text-white px-2 py-1 rounded text-xs font-medium">
                  LIVE
                </div>
              </div>
              <CardHeader>
                <CardTitle className="text-white">City Lights</CardTitle>
                <CardDescription>Urban nightscape with electronic beats</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-2 text-sm text-slate-400">
                  <Music className="w-4 h-4" />
                  <span>1.8k listening</span>
                </div>
              </CardContent>
            </Card>

            {/* Stream 3 */}
            <Card 
              onClick={() => handleStreamClick("forest")}
              className="bg-slate-900/50 backdrop-blur-md border-slate-700/50 hover:border-sky-400/50 transition-colors cursor-pointer group"
            >
              <div className="relative">
                <div className="aspect-video bg-slate-800 rounded-t-lg flex items-center justify-center">
                  <Play className="w-12 h-12 text-slate-400 group-hover:text-sky-400 transition-colors" />
                </div>
                <div className="absolute top-2 left-2 bg-red-600 text-white px-2 py-1 rounded text-xs font-medium">
                  LIVE
                </div>
              </div>
              <CardHeader>
                <CardTitle className="text-white">Forest Rain</CardTitle>
                <CardDescription>Nature sounds with orchestral arrangements</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-2 text-sm text-slate-400">
                  <Music className="w-4 h-4" />
                  <span>3.1k listening</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Create Custom Stream */}
        <Card className="bg-gradient-to-r from-slate-900/50 to-slate-800/50 backdrop-blur-md border-slate-700/50">
          <CardContent className="p-8 text-center">
            <div className="flex flex-col items-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-sky-500/20 flex items-center justify-center">
                <Plus className="w-8 h-8 text-sky-400" />
              </div>
              <div>
                <h3 className="text-2xl font-semibold text-white mb-2">Create Custom Stream</h3>
                <p className="text-slate-300 mb-6">Upload your own video or connect a YouTube stream for personalized AI music generation</p>
                <div className="flex gap-4 justify-center">
                  <Button 
                    onClick={handleCreateCustom}
                    className="rounded-full bg-sky-500 hover:bg-sky-600 text-white"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Create Custom Stream
                  </Button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Custom Stream Modal */}
        {showCustomModal && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
            <Card className="bg-slate-900/95 backdrop-blur-md border-slate-700/50 w-full max-w-md mx-4">
              <CardHeader>
                <CardTitle className="text-white">Create Custom Stream</CardTitle>
                <CardDescription>Set up your personalized music generation stream</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="text-sm text-slate-300 mb-2 block">Stream Name</label>
                  <input
                    type="text"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder="My Custom Stream"
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:border-sky-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-sm text-slate-300 mb-2 block">Source Type</label>
                  <div className="flex gap-2">
                    <Button
                      onClick={() => setSelectedType("youtube")}
                      variant={selectedType === "youtube" ? "default" : "outline"}
                      size="sm"
                      className="rounded-full"
                    >
                      <Youtube className="w-4 h-4 mr-2" />
                      YouTube
                    </Button>
                    <Button
                      onClick={() => setSelectedType("upload")}
                      variant={selectedType === "upload" ? "default" : "outline"}
                      size="sm"
                      className="rounded-full"
                    >
                      <Video className="w-4 h-4 mr-2" />
                      Upload
                    </Button>
                  </div>
                </div>

                {selectedType === "youtube" && (
                  <div>
                    <label className="text-sm text-slate-300 mb-2 block">YouTube URL</label>
                    <input
                      type="url"
                      value={youtubeUrl}
                      onChange={(e) => setYoutubeUrl(e.target.value)}
                      placeholder="https://youtube.com/watch?v=..."
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:border-sky-400 focus:outline-none"
                    />
                  </div>
                )}

                {selectedType === "upload" && (
                  <div>
                    <label className="text-sm text-slate-300 mb-2 block">Upload Video</label>
                    <div className="border-2 border-dashed border-slate-600 rounded-lg p-4 text-center">
                      <Video className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                      <p className="text-slate-400 text-sm">Upload functionality coming soon</p>
                    </div>
                  </div>
                )}

                <div className="flex gap-2 pt-4">
                  <Button
                    onClick={() => setShowCustomModal(false)}
                    variant="outline"
                    className="flex-1 rounded-full border-slate-600 hover:border-slate-500"
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={handleCustomSubmit}
                    className="flex-1 rounded-full bg-sky-500 hover:bg-sky-600"
                    disabled={!customName.trim() || (selectedType === "youtube" && !youtubeUrl.trim())}
                  >
                    Create Stream
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </main>
    </div>
  );
}
