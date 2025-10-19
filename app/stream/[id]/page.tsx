"use client";

import { Navigation } from "@/components/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Send, Users, Loader2, Image as ImageIcon } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { createWebSocketConnection, startStreamingSession, getVideoSnapshot, getUploadSnapshot, fetchVideos, waitForWebSocketReady, type Video } from "@/lib/api";
import DJControls, { type DJParameters } from "@/components/dj-controls";

interface StreamPageProps {
  params: Promise<{
    id: string;
  }>;
}

export default function StreamPage({ params }: StreamPageProps) {
  const [isConnected, setIsConnected] = useState(false);
  const [query, setQuery] = useState("");
  const [listeners, setListeners] = useState(0);
  const [currentVideo, setCurrentVideo] = useState<Video | null>(null);
  const [snapshotUrl, setSnapshotUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionStatus, setSessionStatus] = useState<string>("");
  const [lastPrompt, setLastPrompt] = useState<string>("");
  const [youtubeVideoId, setYoutubeVideoId] = useState<string | null>(null);
  const [isClient, setIsClient] = useState(false);
  const [isControlsExpanded, setIsControlsExpanded] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);

  // Extract YouTube video ID from URL
  const extractYouTubeId = (url: string): string | null => {
    const regex = /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]+)/;
    const match = url.match(regex);
    return match ? match[1] : null;
  };

  useEffect(() => {
    setIsClient(true);
    const initializeStream = async () => {
      try {
        // Await params to get the id
        const { id } = await params;
        
        // Fetch video data
        const videos = await fetchVideos();
        const video = videos.find(v => v.id === id);
        
        if (!video) {
          console.error('Video not found');
          setLoading(false);
          return;
        }
        
        setCurrentVideo(video);
        
        // Extract YouTube video ID if it's a YouTube URL
        if (video.source && video.source.includes('youtube.com')) {
          const videoId = extractYouTubeId(video.source);
          if (videoId) {
            setYoutubeVideoId(videoId);
            console.log('YouTube video ID extracted:', videoId);
          }
        }
        
        // Get initial snapshot for non-YouTube videos or as fallback
        try {
          console.log('Getting snapshot for video:', video.id, 'type:', video.type);
          const snapshot = video.type === 'upload' 
            ? await getUploadSnapshot(video.id)
            : await getVideoSnapshot(video.id);
          console.log('Snapshot URL created:', snapshot);
          setSnapshotUrl(snapshot);
        } catch (error) {
          console.error('Failed to get snapshot:', error);
          setSessionStatus('Failed to load video snapshot');
        }
        
        // Create WebSocket connection
        const sessionId = `session-${Date.now()}`;
        const ws = createWebSocketConnection(sessionId, (data) => {
          console.log('WebSocket message:', data);
          
          if (data.status === 'session_started') {
            setIsConnected(true);
            setSessionStatus('Session started');
          } else if (data.status === 'snapshot_processed') {
            setSessionStatus('Processing snapshot...');
            if (data.prompt) {
              setLastPrompt(data.prompt);
            }
          } else if (data.status === 'heartbeat') {
            setSessionStatus('Connected');
          } else if (data.error) {
            console.error('WebSocket error:', data.error);
            setSessionStatus(`Error: ${data.error}`);
          }
        });
        
        wsRef.current = ws;
        
        // Wait for WebSocket to be ready and start streaming session
        try {
          await waitForWebSocketReady(ws);
          startStreamingSession(ws, video.type as 'stream' | 'video' | 'upload', video.id, '');
        } catch (error) {
          console.error('Failed to start streaming session:', error);
          setSessionStatus('Failed to connect to stream');
        }
        
      } catch (error) {
        console.error('Failed to initialize stream:', error);
      } finally {
        setLoading(false);
      }
    };
    
    initializeStream();
    
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [params]);

  const handleQuerySubmit = () => {
    if (query.trim() && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      // Send query to WebSocket for music modification
      console.log("Sending query:", query);
      startStreamingSession(wsRef.current, currentVideo?.type as 'stream' | 'video' | 'upload', currentVideo?.id || '', query);
      setQuery("");
    }
  };

  const handleDJParameterChange = (params: DJParameters) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      // Send DJ parameters to the backend for Lyria control
      const djMessage = {
        type: 'dj_parameters',
        parameters: {
          tempo: params.tempo,
          energy: params.energy,
          mood: params.mood,
          intensity: params.intensity,
          genre: params.genre,
          volume: params.volume
        }
      };
      
      console.log("Sending DJ parameters:", djMessage);
      wsRef.current.send(JSON.stringify(djMessage));
    }
  };


  return (
    <div className="min-h-screen bg-black relative overflow-hidden" style={{ overflow: 'hidden', height: '100vh' }}>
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
      <main className={`relative z-10 container mx-auto px-6 pt-20 transition-all duration-500 ${
        isControlsExpanded ? 'pb-96' : 'pb-20'
      }`}>
        <div className="max-w-6xl mx-auto">
          {/* Stream Header */}
          <div className="mb-8">
            {loading ? (
              <div className="flex items-center justify-center gap-2">
                <Loader2 className="w-5 h-5 text-cyan-400 animate-spin" />
                <span className="text-slate-400">Loading stream...</span>
              </div>
            ) : currentVideo ? (
              <div className="flex items-center justify-between">
                <h1 className="text-4xl font-light text-white">{currentVideo.name}</h1>
                <div className="flex items-center gap-6 text-sm text-slate-400">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4" />
                    <span>{listeners.toLocaleString()} listening</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`}></div>
                    <span className={isConnected ? 'text-green-400' : 'text-red-400'}>
                      {isConnected ? 'Connected' : 'Connecting...'}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-8">
                <h1 className="text-2xl font-semibold text-white mb-2">Stream Not Found</h1>
                <p className="text-slate-400">The requested stream could not be found.</p>
              </div>
            )}
          </div>

          {/* Centered Video Player */}
          <div className="mb-8">
            <div className="bg-black/40 border border-white/10 rounded-2xl overflow-hidden">
              <div className="relative aspect-[16/9]">
                {youtubeVideoId ? (
                  <iframe
                    width="100%"
                    height="100%"
                    src={`https://www.youtube.com/embed/${youtubeVideoId}?autoplay=1&controls=1&showinfo=0&rel=0&modestbranding=1&fs=1&cc_load_policy=0&iv_load_policy=3&autohide=0`}
                    title={currentVideo?.name || 'Video'}
                    frameBorder="0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="w-full h-full"
                    style={{ 
                      border: 'none',
                      outline: 'none'
                    }}
                  />
                ) : snapshotUrl ? (
                  <img 
                    src={snapshotUrl} 
                    alt="Video snapshot" 
                    className="w-full h-full object-cover"
                    onLoad={() => console.log('Snapshot loaded successfully')}
                    onError={(e) => {
                      console.error('Failed to load snapshot:', e);
                      setSessionStatus('Failed to load video snapshot');
                    }}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-slate-800">
                    <div className="text-center">
                      <div className="w-16 h-16 rounded-full bg-slate-700 flex items-center justify-center mx-auto mb-4">
                        <ImageIcon className="w-8 h-8 text-slate-400" />
                      </div>
                      <p className="text-slate-400">Loading video...</p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Music Modification Bar */}
            <div className="bg-black/40 border border-white/10 rounded-2xl p-6">
              <div className="flex items-center gap-4">
                <div className="flex-1">
                  <Input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Describe how you want the music to change..."
                    className="bg-slate-900 border-slate-600 text-white placeholder-slate-400 rounded-full px-6 py-3"
                    onKeyPress={(e) => e.key === 'Enter' && handleQuerySubmit()}
                  />
                </div>
                <Button
                  onClick={handleQuerySubmit}
                  disabled={!query.trim()}
                  className="bg-gradient-to-r from-blue-500 to-cyan-400 hover:from-blue-600 hover:to-cyan-500 text-white px-6 py-3 rounded-full transition-all duration-300 hover:scale-105 shadow-lg shadow-blue-500/25 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Send className="w-5 h-5" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* DJ Controls */}
      <DJControls 
        onParameterChange={handleDJParameterChange}
        isConnected={isConnected}
        isPlaying={true}
        onExpandedChange={setIsControlsExpanded}
      />
    </div>
  );
}
