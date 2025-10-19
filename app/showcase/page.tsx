"use client";

import { Navigation } from "@/components/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Play, Youtube, ExternalLink, Loader2 } from "lucide-react";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";

export default function ShowcasePage() {
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isClient, setIsClient] = useState(false);
  const router = useRouter();

  useEffect(() => {
    setIsClient(true);
  }, []);

  // Extract YouTube video ID from URL
  const extractYouTubeId = (url: string): string | null => {
    const regex = /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]+)/;
    const match = url.match(regex);
    return match ? match[1] : null;
  };

  const handleWatchStream = () => {
    if (!youtubeUrl.trim()) return;
    
    const videoId = extractYouTubeId(youtubeUrl);
    if (!videoId) {
      alert('Please enter a valid YouTube URL');
      return;
    }

    setIsLoading(true);
    // Navigate to a stream page with the YouTube video
    // For now, we'll use a generic stream ID, but this could be enhanced
    router.push('/stream/iss'); // Using existing stream as placeholder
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
            className="w-full h-full object-cover fixed"
            style={{ filter: 'blur(1px)' }}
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
      <main className="relative z-10 container mx-auto px-6 pt-20 pb-20 min-h-screen flex flex-col">
        <div className="flex-1 flex flex-col justify-center">
          {/* Hero Section */}
          <div className="text-center mb-8">
            <h1 className="text-4xl md:text-5xl font-light tracking-tight leading-tight text-white mb-4">
              Live <span className="text-cyan-400">Showcase</span>
            </h1>
            <p className="text-lg text-slate-300 max-w-2xl mx-auto mb-6">
              Watch live YouTube streams with AI-generated music that adapts to the content in real-time.
            </p>
          </div>

          {/* YouTube Link Box */}
          <div className="max-w-6xl mx-auto w-full">
            <div className="bg-black/40 border border-white/10 rounded-3xl overflow-hidden">
              <div className="p-16 text-center">
                <div className="flex flex-col items-center space-y-8">
                  <div className="w-28 h-28 rounded-full bg-gradient-to-r from-blue-500 to-cyan-400 flex items-center justify-center">
                    <Youtube className="w-14 h-14 text-white" />
                  </div>
                  
                  <div>
                    <h3 className="text-3xl font-light text-white mb-4">
                      Enter YouTube Live URL
                    </h3>
                    <p className="text-lg text-slate-300 mb-8">
                      Paste any live YouTube stream URL to start watching with AI music generation
                    </p>
                  </div>

                  <div className="w-full space-y-6">
                    <Input
                      value={youtubeUrl}
                      onChange={(e) => setYoutubeUrl(e.target.value)}
                      placeholder="https://youtube.com/watch?v=..."
                      className="bg-slate-900 border-slate-600 text-white placeholder-slate-400 rounded-full px-8 py-4 text-center text-lg"
                    />
                    
                    <Button
                      onClick={handleWatchStream}
                      disabled={!youtubeUrl.trim() || isLoading}
                      className="w-full bg-gradient-to-r from-blue-500 to-cyan-400 hover:from-blue-600 hover:to-cyan-500 text-white px-12 py-5 text-xl font-medium rounded-full transition-all duration-300 hover:scale-105 shadow-lg shadow-blue-500/25 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isLoading ? (
                        <>
                          <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                          Loading...
                        </>
                      ) : (
                        <>
                          <Play className="w-5 h-5 mr-2" />
                          Watch with AI Music
                        </>
                      )}
                    </Button>
                  </div>

                  <p className="text-sm text-slate-400">
                    Supports any live YouTube stream or video
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
