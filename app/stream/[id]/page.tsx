"use client";

import { Navigation } from "@/components/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Send, Users, Loader2, Image as ImageIcon, Play, Pause, Volume2, VolumeX, Download } from "lucide-react";
import { useState, useEffect, useRef, useCallback } from "react";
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
  const [streamId, setStreamId] = useState<string | null>(null);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);

  // Audio state
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const [isProcessingQuery, setIsProcessingQuery] = useState(false);
  const [userPromptActive, setUserPromptActive] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(1.0); // 0.0 to 1.0

  // Audio refs
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioQueueRef = useRef<AudioBuffer[]>([]);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const hasInitializedRef = useRef(false);

  // Extract YouTube video ID from URL
  const extractYouTubeId = (url: string): string | null => {
    const regex = /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]+)/;
    const match = url.match(regex);
    return match ? match[1] : null;
  };

  // Extract the stream ID first
  useEffect(() => {
    const extractId = async () => {
      const { id } = await params;
      setStreamId(id);
    };
    extractId();
  }, [params]);

  // Set isClient once on mount
  useEffect(() => {
    setIsClient(true);
  }, []);

  useEffect(() => {
    if (!streamId) return;

    // Prevent double initialization
    if (hasInitializedRef.current) {
      console.log('Stream already initialized, skipping...');
      return;
    }
    hasInitializedRef.current = true;

    const initializeStream = async () => {
      try {
        // Fetch video data
        const videos = await fetchVideos();
        const video = videos.find(v => v.id === streamId);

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
        setCurrentSessionId(sessionId);
        const ws = new WebSocket(`ws://localhost:8000/ws/session/${sessionId}`);

        ws.onopen = () => {
          console.log('WebSocket connected');
          setIsConnected(true);
          setSessionStatus('Connected');
        };

        ws.onmessage = async (event) => {
          // Check if it's binary data (raw audio) - like test_socket.py
          if (event.data instanceof ArrayBuffer) {
            console.log('Received binary audio data:', event.data.byteLength, 'bytes');
            await processAudioChunk(event.data);
            return;
          }

          // Check if it's a Blob (also binary audio)
          if (event.data instanceof Blob) {
            console.log('Received blob audio data:', event.data.size, 'bytes');
            const arrayBuffer = await event.data.arrayBuffer();
            await processAudioChunk(arrayBuffer);
            return;
          }

          // Handle text/JSON messages (including base64 audio data)
          try {
            const data = JSON.parse(event.data);
            console.log('WebSocket message:', data);

            // Check if this message contains audio data in serverContent
            if (data.serverContent && Array.isArray(data.serverContent)) {
              console.log('Found audio chunks in serverContent:', data.serverContent.length);

              for (const chunk of data.serverContent) {
                if (chunk.data && chunk.mimeType && chunk.mimeType.includes('audio')) {
                  console.log('Processing audio chunk:', chunk.mimeType, 'data length:', chunk.data.length);

                  // Decode base64 audio data
                  const binaryString = atob(chunk.data);
                  const arrayBuffer = new ArrayBuffer(binaryString.length);
                  const uint8Array = new Uint8Array(arrayBuffer);
                  for (let i = 0; i < binaryString.length; i++) {
                    uint8Array[i] = binaryString.charCodeAt(i);
                  }

                  await processAudioChunk(arrayBuffer);
                }
              }
              return;
            }

            // Handle other JSON messages
            if (data.status === 'session_started') {
              // Only update if not already connected to avoid re-render
              if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
                setIsConnected(true);
              }
              setSessionStatus('Session started');
            } else if (data.status === 'snapshot_processed') {
              if (userPromptActive) {
                console.log('Ignoring automatic snapshot because user prompt is active');
                // Don't update status to avoid re-render
              } else {
                // Batch state updates
                if (data.prompt) {
                  setLastPrompt(data.prompt);
                }
                setSessionStatus('Processing snapshot...');
              }
            } else if (data.status === 'heartbeat') {
              // Don't update status on heartbeat to avoid unnecessary re-renders
              // setSessionStatus('Connected');
            } else if (data.status === 'lyria_stream_started') {
              console.log('Lyria stream started');
              // Only update if not already playing
              setIsAudioPlaying(prev => {
                if (prev) return prev; // Already playing, don't trigger re-render
                return true;
              });
            } else if (data.type === 'lyria_playback_started') {
              console.log('Audio playback started');
              // Don't set state here, already set by lyria_stream_started
            } else if (data.type === 'query_result') {
              console.log('Query result received:', data);
              setIsProcessingQuery(false);
              if (data.prompt) {
                // Batch these updates
                setLastPrompt(data.prompt);
                setSessionStatus('Music updated with your prompt');
              }
            } else if (data.error) {
              console.error('WebSocket error:', data.error);

              // Handle Gemini API errors gracefully
              if (data.error.includes('gemini failed')) {
                console.log('Gemini API error, but audio should continue playing');
                // Don't update status to avoid re-render on this common error
              } else {
                setSessionStatus(`Error: ${data.error}`);
              }
            }
          } catch (e) {
            console.error('Failed to parse WebSocket message:', e);
            console.log('Raw message:', event.data);
          }
        };

        ws.onerror = (error) => {
          console.error('WebSocket error:', error);
          setSessionStatus('Connection error');
        };

        ws.onclose = () => {
          console.log('WebSocket closed');
          setIsConnected(false);
          setSessionStatus('Disconnected');
        };

        wsRef.current = ws;

        // Wait for WebSocket to be ready and start streaming session
        try {
          // Wait for WebSocket to be open
          await new Promise<void>((resolve, reject) => {
            const timeout = setTimeout(() => reject(new Error('WebSocket connection timeout')), 5000);
            const originalOnOpen = ws.onopen;
            ws.onopen = (event) => {
              if (originalOnOpen) originalOnOpen.call(ws, event);
              clearTimeout(timeout);
              resolve();
            };
            const originalOnError = ws.onerror;
            ws.onerror = (event) => {
              if (originalOnError) originalOnError.call(ws, event);
              clearTimeout(timeout);
              reject(new Error('WebSocket connection failed'));
            };
          });

          // Send start message
          ws.send(JSON.stringify({
            type: 'start',
            source: video.type,
            id: video.id,
            prompt: 'Generate ambient space music that matches the visual content'
          }));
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
      console.log('Stream component unmounting (navigation away) - full cleanup...');

      // Reset initialization flag
      hasInitializedRef.current = false;

      // Stop audio playback
      if (sourceNodeRef.current) {
        try {
          sourceNodeRef.current.stop();
          sourceNodeRef.current.disconnect();
        } catch (e) {
          console.log('Error stopping audio on unmount:', e);
        }
        sourceNodeRef.current = null;
      }

      // Clear audio queue
      audioQueueRef.current = [];

      // Close WebSocket
      if (wsRef.current) {
        try {
          wsRef.current.close(1000, 'Component unmounted');
          console.log('WebSocket closed on unmount');
        } catch (e) {
          console.log('Error closing WebSocket on unmount:', e);
        }
        wsRef.current = null;
      }

      // Close audio context
      if (audioContextRef.current) {
        try {
          audioContextRef.current.close();
          console.log('Audio context closed on unmount');
        } catch (e) {
          console.log('Error closing audio context on unmount:', e);
        }
        audioContextRef.current = null;
        gainNodeRef.current = null;
      }
    };
  }, [streamId]); // Only depend on streamId, not params!

  const handleQuerySubmit = useCallback(() => {
    if (query.trim() && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      // Send query to WebSocket for music modification
      console.log("Sending query:", query);
      setIsProcessingQuery(true);
      setUserPromptActive(true);

      // Send query message in the same format as test_socket.py
      const queryMessage = {
        type: 'query',
        text: query
      };

      wsRef.current.send(JSON.stringify(queryMessage));
      setQuery("");

      // Reset user prompt flag after 30 seconds to allow automatic snapshots again
      setTimeout(() => {
        setUserPromptActive(false);
        console.log('User prompt period ended, automatic snapshots will resume');
      }, 30000);
    }
  }, [query]); // Only re-create when query changes

  const handleDJParameterChange = useCallback((params: DJParameters) => {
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
  }, []); // No dependencies - uses ref which is stable

  // Audio handling functions
  const initializeAudioContext = async () => {
    if (!audioContextRef.current) {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      audioContextRef.current = ctx;

      // Create gain node for volume control
      const gainNode = ctx.createGain();
      gainNode.connect(ctx.destination);
      gainNode.gain.value = isMuted ? 0 : volume;
      gainNodeRef.current = gainNode;
    }
    return audioContextRef.current;
  };

  const processAudioChunk = async (arrayBuffer: ArrayBuffer) => {
    const ctx = await initializeAudioContext();
    if (!ctx) return;

    try {
      console.log('Processing audio chunk:', arrayBuffer.byteLength, 'bytes');

      // Match test_socket.py: Raw PCM audio at 48kHz, 16-bit, STEREO
      // Convert to WAV format for Web Audio API
      const wavData = createWavFile(arrayBuffer, 48000, 2); // 48kHz, stereo
      const wavBuffer = new ArrayBuffer(wavData.length);
      new Uint8Array(wavBuffer).set(wavData);

      try {
        const audioBuffer = await ctx.decodeAudioData(wavBuffer);
        console.log('Successfully decoded raw PCM audio (48kHz stereo)');

        audioQueueRef.current.push(audioBuffer);

        // Play immediately if not already playing
        if (!sourceNodeRef.current) {
          playNextAudioChunk();
        }
      } catch (error) {
        console.error('Failed to decode WAV audio:', error);
        console.log('Audio buffer length:', arrayBuffer.byteLength);
        console.log('WAV data length:', wavData.length);
      }
    } catch (error) {
      console.error('Failed to process audio chunk:', error);
    }
  };

  // Helper function to create WAV file from raw PCM data
  const createWavFile = (pcmData: ArrayBuffer, sampleRate: number, channels: number): Uint8Array => {
    const length = pcmData.byteLength;
    const buffer = new ArrayBuffer(44 + length);
    const view = new DataView(buffer);

    // WAV header
    const writeString = (offset: number, string: string) => {
      for (let i = 0; i < string.length; i++) {
        view.setUint8(offset + i, string.charCodeAt(i));
      }
    };

    writeString(0, 'RIFF');
    view.setUint32(4, 36 + length, true);
    writeString(8, 'WAVE');
    writeString(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM format
    view.setUint16(22, channels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * channels * 2, true); // byte rate
    view.setUint16(32, channels * 2, true); // block align
    view.setUint16(34, 16, true); // bits per sample
    writeString(36, 'data');
    view.setUint32(40, length, true);

    // Copy PCM data (16-bit little-endian)
    const pcmView = new Uint8Array(pcmData);
    const wavView = new Uint8Array(buffer, 44);
    wavView.set(pcmView);

    return new Uint8Array(buffer);
  };

  const playNextAudioChunk = () => {
    const ctx = audioContextRef.current;
    const gainNode = gainNodeRef.current;
    if (!ctx || !gainNode || audioQueueRef.current.length === 0) return;

    const audioBuffer = audioQueueRef.current.shift();
    if (!audioBuffer) return;

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(gainNode); // Connect to gain node instead of destination

    source.onended = () => {
      sourceNodeRef.current = null;
      // Play next chunk if available
      if (audioQueueRef.current.length > 0) {
        playNextAudioChunk();
      }
    };

    source.start();
    sourceNodeRef.current = source;
  };

  const toggleMute = useCallback(() => {
    const gainNode = gainNodeRef.current;
    if (!gainNode) return;

    const newMutedState = !isMuted;
    setIsMuted(newMutedState);
    gainNode.gain.value = newMutedState ? 0 : volume;
  }, [isMuted, volume]); // Only re-create when mute state or volume changes

  const toggleAudio = useCallback(() => {
    if (isAudioPlaying) {
      // Stop audio
      if (sourceNodeRef.current) {
        sourceNodeRef.current.stop();
        sourceNodeRef.current = null;
      }
      setIsAudioPlaying(false);
    } else {
      // Start audio - the WebSocket should already be connected
      setIsAudioPlaying(true);
    }
  }, [isAudioPlaying]); // Only re-create when audio playing state changes

  // Cleanup function to stop all audio and connections
  const cleanup = useCallback(() => {
    console.log('Manual cleanup triggered...');

    // Stop audio playback immediately
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.stop();
        sourceNodeRef.current.disconnect();
        console.log('Stopped audio source');
      } catch (e) {
        console.log('Error stopping audio source:', e);
      }
      sourceNodeRef.current = null;
    }

    // Clear audio queue
    audioQueueRef.current = [];
    console.log('Cleared audio queue');

    // Close WebSocket connection immediately
    if (wsRef.current) {
      try {
        console.log('Closing WebSocket connection...');
        wsRef.current.close(1000, 'User requested disconnect');
        console.log('WebSocket closed');
      } catch (e) {
        console.log('Error closing WebSocket:', e);
      }
      wsRef.current = null;
    }

    // Close audio context
    if (audioContextRef.current) {
      try {
        audioContextRef.current.close();
        console.log('Audio context closed');
      } catch (e) {
        console.log('Error closing audio context:', e);
      }
      audioContextRef.current = null;
    }

    // Reset states
    setIsAudioPlaying(false);
    setIsConnected(false);
    console.log('Cleanup completed');
  }, []); // No dependencies - all refs are stable

  // Memoize input onChange to prevent inline function recreation
  const handleQueryChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setQuery(e.target.value);
  }, []);

  // Memoize keypress handler to prevent inline function recreation
  const handleKeyPress = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleQuerySubmit();
    }
  }, [handleQuerySubmit]);

  // Debug handler
  const handleDebugClick = useCallback(async () => {
    const ctx = await initializeAudioContext();
    console.log('Audio context state:', ctx.state);
    console.log('Audio queue length:', audioQueueRef.current.length);
    console.log('Currently playing:', !!sourceNodeRef.current);
  }, []);

  // Resume auto-snapshots handler
  const handleResumeAutoSnapshots = useCallback(() => {
    setUserPromptActive(false);
    console.log('User manually ended prompt period');
  }, []);

  // Download latest audio file from server
  const handleDownloadAudio = useCallback(async () => {
    try {
      // Use current session ID if available, otherwise fall back to latest
      const endpoint = currentSessionId
        ? `http://localhost:8000/audio/current/${currentSessionId}`
        : 'http://localhost:8000/audio/latest';

      const response = await fetch(endpoint);
      if (!response.ok) {
        console.error('Failed to download audio:', response.statusText);
        alert('No audio file available for download yet. Please wait for the session to generate some music first.');
        return;
      }

      // Get filename from Content-Disposition header
      const contentDisposition = response.headers.get('Content-Disposition');
      let filename = 'music.wav';
      if (contentDisposition) {
        const match = contentDisposition.match(/filename="(.+)"/);
        if (match) filename = match[1];
      }

      // Download the file
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      console.log('Audio downloaded successfully:', filename);
    } catch (error) {
      console.error('Error downloading audio:', error);
      alert('Failed to download audio file. Please try again.');
    }
  }, [currentSessionId]);

  // Cleanup audio and WebSocket on unmount
  useEffect(() => {
    const handleBeforeUnload = () => {
      console.log('Page is unloading, cleaning up...');
      cleanup();
    };

    // REMOVED: visibilitychange handler that was closing connections when tabbing out
    // The connection should stay alive even when the tab is hidden

    // Add event listeners for page unload only
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      console.log('Cleaning up audio and WebSocket...');

      // Remove event listeners
      window.removeEventListener('beforeunload', handleBeforeUnload);

      // Stop audio playback
      if (sourceNodeRef.current) {
        try {
          sourceNodeRef.current.stop();
          sourceNodeRef.current.disconnect();
        } catch (e) {
          console.log('Error stopping audio source:', e);
        }
        sourceNodeRef.current = null;
      }

      // Clear audio queue
      audioQueueRef.current = [];

      // Close WebSocket connection
      if (wsRef.current) {
        try {
          console.log('Closing WebSocket on page unload...');
          wsRef.current.close(1000, 'Page unload');
          console.log('WebSocket closed on page unload');
        } catch (e) {
          console.log('Error closing WebSocket on unload:', e);
        }
        wsRef.current = null;
      }

      // Close audio context
      if (audioContextRef.current) {
        try {
          audioContextRef.current.close();
        } catch (e) {
          console.log('Error closing audio context:', e);
        }
        audioContextRef.current = null;
      }

      // Reset states
      setIsAudioPlaying(false);
      setIsConnected(false);
    };
  }, []);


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
      <main className={`relative z-10 container mx-auto px-6 pt-20 transition-all duration-500 ${isControlsExpanded ? 'pb-96' : 'pb-20'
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
                  <button
                    onClick={toggleAudio}
                    disabled={!isConnected}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium transition-all duration-300 ${isAudioPlaying
                      ? 'bg-gradient-to-r from-blue-500 to-cyan-400 text-white shadow-lg shadow-blue-500/25'
                      : 'bg-white/10 text-slate-300 hover:bg-cyan-500/20 hover:text-cyan-400'
                      } disabled:opacity-50 disabled:cursor-not-allowed`}
                  >
                    {isAudioPlaying ? (
                      <>
                        <Pause className="w-4 h-4" />
                        <span>Stop Audio</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4" />
                        <span>Play Audio</span>
                      </>
                    )}
                  </button>
                  <button
                    onClick={toggleMute}
                    disabled={!isConnected}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium transition-all duration-300 ${isMuted
                      ? 'bg-red-500/20 text-red-400 hover:bg-red-500/30'
                      : 'bg-white/10 text-slate-300 hover:bg-slate-700'
                      } disabled:opacity-50 disabled:cursor-not-allowed`}
                  >
                    {isMuted ? (
                      <>
                        <VolumeX className="w-4 h-4" />
                        <span>Unmute</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-4 h-4" />
                        <span>Mute</span>
                      </>
                    )}
                  </button>
                  <button
                    onClick={handleDownloadAudio}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium bg-gradient-to-r from-green-500 to-emerald-400 text-white hover:from-green-600 hover:to-emerald-500 shadow-lg shadow-green-500/25 transition-all duration-300"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download</span>
                  </button>
                  <button
                    onClick={handleDebugClick}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium bg-slate-700 text-slate-300 hover:bg-slate-600"
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>Debug</span>
                  </button>
                  <button
                    onClick={cleanup}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium bg-red-600 text-white hover:bg-red-700"
                  >
                    <Pause className="w-4 h-4" />
                    <span>Stop All</span>
                  </button>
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
                    src={`https://www.youtube.com/embed/${youtubeVideoId}?autoplay=1&controls=1&showinfo=0&rel=0&modestbranding=1&fs=1&cc_load_policy=0&iv_load_policy=3&autohide=0&mute=1`}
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
              {userPromptActive && (
                <div className="mb-4 p-3 bg-blue-500/20 border border-blue-400/30 rounded-lg">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-blue-300">
                      <div className="w-2 h-2 bg-blue-400 rounded-full animate-pulse"></div>
                      <span className="text-sm font-medium">User prompt active</span>
                    </div>
                    <button
                      onClick={handleResumeAutoSnapshots}
                      className="text-xs text-blue-400 hover:text-blue-300 underline"
                    >
                      Resume auto-snapshots
                    </button>
                  </div>
                </div>
              )}
              <div className="flex items-center gap-4">
                <div className="flex-1">
                  <Input
                    value={query}
                    onChange={handleQueryChange}
                    placeholder="Describe how you want the music to change..."
                    className="bg-slate-900 border-slate-600 text-white placeholder-slate-400 rounded-full px-6 py-3"
                    onKeyPress={handleKeyPress}
                  />
                </div>
                <Button
                  onClick={handleQuerySubmit}
                  disabled={!query.trim() || isProcessingQuery}
                  className="bg-gradient-to-r from-blue-500 to-cyan-400 hover:from-blue-600 hover:to-cyan-500 text-white px-6 py-3 rounded-full transition-all duration-300 hover:scale-105 shadow-lg shadow-blue-500/25 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isProcessingQuery ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <Send className="w-5 h-5" />
                  )}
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
