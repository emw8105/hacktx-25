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
      <main className="relative z-10 container mx-auto px-6 pt-32 pb-20">
        <div className="max-w-6xl mx-auto">
          {/* Stream Header */}
          <div className="mb-6">
            {loading ? (
              <div className="flex items-center gap-2">
                <Loader2 className="w-5 h-5 text-sky-400 animate-spin" />
                <span className="text-slate-400">Loading stream...</span>
              </div>
            ) : currentVideo ? (
              <>
                <h1 className="text-3xl font-semibold text-white mb-2">{currentVideo.name}</h1>
                <p className="text-slate-300">
                  {currentVideo.type === 'stream' ? 'Live stream with AI music generation' : 'Video with AI music generation'}
                </p>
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
                  {sessionStatus && (
                    <div className="text-sm text-slate-400">
                      {sessionStatus}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="text-center py-8">
                <h1 className="text-2xl font-semibold text-white mb-2">Stream Not Found</h1>
                <p className="text-slate-400">The requested stream could not be found.</p>
              </div>
            )}
          </div>

          <div className="grid lg:grid-cols-3 gap-6">
            {/* Video Player */}
            <div className="lg:col-span-2">
              <Card className="bg-slate-900/50 backdrop-blur-md border-slate-700/50">
                <CardContent className="p-0">
                  <div className="relative aspect-video bg-slate-800 rounded-lg overflow-hidden">
                    {youtubeVideoId ? (
                      <div className="w-full h-full relative overflow-hidden rounded-lg">
                        <iframe
                          width="100%"
                          height="100%"
                          src={`https://www.youtube.com/embed/${youtubeVideoId}?autoplay=1&controls=1&showinfo=0&rel=0&modestbranding=1&fs=1&cc_load_policy=0&iv_load_policy=3&autohide=0`}
                          title={currentVideo?.name || 'Video'}
                          frameBorder="0"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                          className="absolute inset-0 w-full h-full rounded-lg"
                          style={{ 
                            border: 'none',
                            outline: 'none',
                            borderRadius: '0.5rem'
                          }}
                        />
                      </div>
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
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="text-center">
                          <div className="w-16 h-16 rounded-full bg-slate-700 flex items-center justify-center mx-auto mb-4">
                            <ImageIcon className="w-8 h-8 text-slate-400" />
                          </div>
                          <p className="text-slate-400">Loading video...</p>
                          {currentVideo && (
                            <p className="text-xs text-slate-500 mt-2">
                              Video: {currentVideo.name} ({currentVideo.type})
                            </p>
                          )}
                        </div>
                      </div>
                    )}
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

              {/* AI Generated Prompt */}
              {lastPrompt && (
                <Card className="bg-slate-900/50 backdrop-blur-md border-slate-700/50">
                  <CardContent className="p-6">
                    <h3 className="text-lg font-semibold text-white mb-4">AI Analysis</h3>
                    <div className="bg-slate-800/50 rounded-lg p-4">
                      <p className="text-slate-300 text-sm">{lastPrompt}</p>
                    </div>
                  </CardContent>
                </Card>
              )}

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

      {/* DJ Controls */}
      <DJControls 
        onParameterChange={handleDJParameterChange}
        isConnected={isConnected}
        isPlaying={true}
      />
    </div>
  );
}
