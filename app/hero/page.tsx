"use client";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";

export default function HeroPage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isClient, setIsClient] = useState(false);
  const [isOn, setIsOn] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const animationRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);
  const [nasaData, setNasaData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  
  // WebSocket and Audio state
  const [isConnected, setIsConnected] = useState(false);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioQueueRef = useRef<AudioBuffer[]>([]);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);

  // Constant music prompt
  const MUSIC_PROMPT = "Generate ambient cosmic space music with ethereal soundscapes, deep resonant tones, and celestial harmonies that evoke the vastness of the universe";

  useEffect(() => {
    setIsClient(true);
    const video = videoRef.current;
    if (video) {
      video.play().catch(console.error);
    }
  }, []);

  // Handle rotation animation
  useEffect(() => {
    if (isOn) {
      lastTimeRef.current = Date.now();
      const animate = () => {
        const now = Date.now();
        const delta = now - lastTimeRef.current;
        lastTimeRef.current = now;
        
        // 6 seconds per full rotation = 360deg / 6000ms = 0.06deg/ms
        setRotation((prev) => (prev + (delta * 0.06)) % 360);
        animationRef.current = requestAnimationFrame(animate);
      };
      animationRef.current = requestAnimationFrame(animate);
    } else {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    }

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [isOn]);

  // Fetch NASA solar flare data
  const fetchNASAData = async () => {
    try {
      const endDate = new Date().toISOString().split('T')[0];
      const startDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      const response = await fetch(
        `https://api.nasa.gov/DONKI/FLR?startDate=${startDate}&endDate=${endDate}&api_key=L80dgT0OGiMmXTnIr1GlvC4xdzf4DGjnWbRcKmLW`
      );
      const data = await response.json();
      setNasaData(data);
      console.log('NASA Solar Flare Data:', data);
      return data;
    } catch (error) {
      console.error('Failed to fetch NASA data:', error);
      return null;
    }
  };

  // Initialize WebSocket connection
  const initializeWebSocket = async (nasaContext: any) => {
    const sessionId = `session-${Date.now()}`;
    const ws = new WebSocket(`ws://localhost:8000/ws/session/${sessionId}`);
    
    ws.onopen = () => {
      console.log('WebSocket connected');
      setIsConnected(true);
      
      // Format NASA data for music context
      const nasaPromptContext = formatNASAContext(nasaContext);
      const fullPrompt = `${MUSIC_PROMPT}. ${nasaPromptContext}`;
      
      console.log('Full music prompt:', fullPrompt);
      
      // Send start message with prompt and NASA context
      ws.send(JSON.stringify({
        type: 'start',
        source: 'stream',
        id: 'nasa-cosmic-stream',
        prompt: fullPrompt
      }));
    };
    
    ws.onmessage = async (event) => {
      // Handle binary audio data
      if (event.data instanceof ArrayBuffer) {
        console.log('Received binary audio data:', event.data.byteLength, 'bytes');
        await processAudioChunk(event.data);
        return;
      }
      
      // Handle Blob audio data
      if (event.data instanceof Blob) {
        console.log('Received blob audio data:', event.data.size, 'bytes');
        const arrayBuffer = await event.data.arrayBuffer();
        await processAudioChunk(arrayBuffer);
        return;
      }
      
      // Handle JSON messages
      try {
        const data = JSON.parse(event.data);
        console.log('WebSocket message:', data);
        
        // Check for audio chunks in serverContent
        if (data.serverContent && Array.isArray(data.serverContent)) {
          for (const chunk of data.serverContent) {
            if (chunk.data && chunk.mimeType && chunk.mimeType.includes('audio')) {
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
        }
        
        if (data.status === 'lyria_stream_started') {
          console.log('Lyria stream started');
          setIsAudioPlaying(true);
          setIsLoading(false);
        }
      } catch (e) {
        console.error('Failed to parse WebSocket message:', e);
      }
    };
    
    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
      setIsConnected(false);
      setIsLoading(false);
    };
    
    ws.onclose = () => {
      console.log('WebSocket closed');
      setIsConnected(false);
      setIsLoading(false);
    };
    
    wsRef.current = ws;
  };

  // Format NASA context for music generation
  const formatNASAContext = (nasaContext: any) => {
    if (!nasaContext || nasaContext.length === 0) {
      return "Create ambient cosmic music inspired by the vastness of space.";
    }
    
    const recentFlares = nasaContext.slice(0, 3);
    const flareClasses = recentFlares.map((f: any) => f.classType).join(', ');
    const totalFlares = nasaContext.length;
    
    // Determine intensity based on flare class (X > M > C > B)
    const hasXClass = recentFlares.some((f: any) => f.classType?.startsWith('X'));
    const hasMClass = recentFlares.some((f: any) => f.classType?.startsWith('M'));
    
    let intensityDesc = "calm and serene";
    if (hasXClass) {
      intensityDesc = "extremely intense and powerful";
    } else if (hasMClass) {
      intensityDesc = "dynamic and energetic";
    } else if (totalFlares > 10) {
      intensityDesc = "active and vibrant";
    }
    
    return `Influenced by ${totalFlares} solar flares detected in the past week (${flareClasses}). The cosmic environment is ${intensityDesc}. Reflect this solar activity in the music's energy, dynamics, and intensity.`;
  };

  // Audio handling functions
  const initializeAudioContext = async () => {
    if (!audioContextRef.current) {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      audioContextRef.current = ctx;
    }
    return audioContextRef.current;
  };

  const createWavFile = (pcmData: ArrayBuffer, sampleRate: number, channels: number): Uint8Array => {
    const length = pcmData.byteLength;
    const buffer = new ArrayBuffer(44 + length);
    const view = new DataView(buffer);
    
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
    view.setUint16(20, 1, true);
    view.setUint16(22, channels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * channels * 2, true);
    view.setUint16(32, channels * 2, true);
    view.setUint16(34, 16, true);
    writeString(36, 'data');
    view.setUint32(40, length, true);
    
    const pcmView = new Uint8Array(pcmData);
    const wavView = new Uint8Array(buffer, 44);
    wavView.set(pcmView);
    
    return new Uint8Array(buffer);
  };

  const processAudioChunk = async (arrayBuffer: ArrayBuffer) => {
    const ctx = await initializeAudioContext();
    if (!ctx) return;

    try {
      console.log('Processing audio chunk:', arrayBuffer.byteLength, 'bytes');
      
      const wavData = createWavFile(arrayBuffer, 48000, 2);
      const wavBuffer = new ArrayBuffer(wavData.length);
      new Uint8Array(wavBuffer).set(wavData);
      
      try {
        const audioBuffer = await ctx.decodeAudioData(wavBuffer);
        console.log('Successfully decoded audio');
        
        audioQueueRef.current.push(audioBuffer);
        
        if (!sourceNodeRef.current) {
          playNextAudioChunk();
        }
      } catch (error) {
        console.error('Failed to decode audio:', error);
      }
    } catch (error) {
      console.error('Failed to process audio chunk:', error);
    }
  };

  const playNextAudioChunk = () => {
    const ctx = audioContextRef.current;
    if (!ctx || audioQueueRef.current.length === 0) return;

    const audioBuffer = audioQueueRef.current.shift();
    if (!audioBuffer) return;

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);
    
    source.onended = () => {
      sourceNodeRef.current = null;
      if (audioQueueRef.current.length > 0) {
        playNextAudioChunk();
      }
    };

    source.start();
    sourceNodeRef.current = source;
  };

  // Handle record button click - start or stop music
  const handleRecordClick = async () => {
    if (!isOn) {
      // Start music
      setIsLoading(true);
      setIsOn(true);
      
      // Fetch NASA data
      const nasaContext = await fetchNASAData();
      
      // Initialize WebSocket and start music generation
      await initializeWebSocket(nasaContext);
    } else {
      // Stop music
      setIsOn(false);
      setIsLoading(false);
      
      if (sourceNodeRef.current) {
        sourceNodeRef.current.stop();
        sourceNodeRef.current = null;
      }
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      audioQueueRef.current = [];
      setIsAudioPlaying(false);
      setIsConnected(false);
    }
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (sourceNodeRef.current) {
        sourceNodeRef.current.stop();
      }
      if (wsRef.current) {
        wsRef.current.close();
      }
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
    };
  }, []);

  return (
    <div className="min-h-screen bg-black relative overflow-hidden">
      {/* Background Video */}
      <div className="absolute inset-0">
        {isClient && (
          <video
            ref={videoRef}
            autoPlay
            loop
            muted
            playsInline
            className="w-full h-full object-cover"
            style={{ filter: "blur(1px)" }}
            preload="auto"
          >
            <source src="/lyria_header.mp4" type="video/mp4" />
          </video>
        )}
      </div>

      {/* Button wrapper with inline styles to bypass any CSS conflicts */}
      <div 
        style={{ position: 'absolute', top: '60px', left: '48px', zIndex: 50 }}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        {/* Record needle */}
        <div
          style={{
            position: 'absolute',
            top: '-15px',
            right: '15px',
            width: '4px',
            height: '65px',
            backgroundColor: 'rgba(148, 163, 184, 0.9)',
            transformOrigin: 'top center',
            transform: isOn ? 'rotate(2deg)' : 'rotate(-15deg)',
            transition: 'transform 0.5s ease-out',
            zIndex: 10,
            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.5)',
          }}
        >
          {/* Needle tip */}
          <div
            style={{
              position: 'absolute',
              bottom: '-8px',
              left: '50%',
              transform: 'translateX(-50%)',
              width: '0',
              height: '0',
              borderLeft: '5px solid transparent',
              borderRight: '5px solid transparent',
              borderTop: '10px solid rgba(148, 163, 184, 0.9)',
            }}
          />
          {/* Needle base/pivot */}
          <div
            style={{
              position: 'absolute',
              top: '-10px',
              left: '50%',
              transform: 'translateX(-50%)',
              width: '20px',
              height: '20px',
              borderRadius: '50%',
              backgroundColor: 'rgba(71, 85, 105, 0.9)',
              border: '2px solid rgba(148, 163, 184, 0.7)',
            }}
          />
        </div>

        <button
          onClick={handleRecordClick}
          disabled={isLoading}
          style={{
            width: '80px',
            height: '80px',
            borderRadius: '50%',
            overflow: 'hidden',
            backgroundColor: 'rgba(0, 0, 0, 0.3)',
            backdropFilter: 'blur(4px)',
            border: `1px solid ${isConnected ? 'rgba(34, 211, 238, 0.8)' : 'rgba(34, 211, 238, 0.5)'}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'transform 0.3s',
            cursor: isLoading ? 'not-allowed' : 'pointer',
            boxShadow: isConnected ? '0 0 30px rgba(34, 211, 238, 0.5)' : '0 0 20px rgba(34, 211, 238, 0.3)',
            position: 'relative',
            opacity: isLoading ? 0.7 : 1,
          }}
          onMouseEnter={(e) => !isLoading && (e.currentTarget.style.transform = 'scale(1.1)')}
          onMouseLeave={(e) => !isLoading && (e.currentTarget.style.transform = 'scale(1)')}
          onMouseDown={(e) => !isLoading && (e.currentTarget.style.transform = 'scale(0.95)')}
          onMouseUp={(e) => !isLoading && (e.currentTarget.style.transform = 'scale(1.1)')}
        >
          {isLoading ? (
            <Loader2 className="w-8 h-8 text-cyan-400 animate-spin" />
          ) : (
            <img
              src="/record-icon.png"
              alt="Record icon"
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                borderRadius: '50%',
                transform: `rotate(${rotation}deg)`,
              }}
            />
          )}
          {isConnected && !isLoading && (
            <div style={{
              position: 'absolute',
              top: '4px',
              right: '4px',
              width: '12px',
              height: '12px',
              borderRadius: '50%',
              backgroundColor: '#22d3ee',
              boxShadow: '0 0 10px rgba(34, 211, 238, 0.8)',
              animation: 'pulse 2s ease-in-out infinite',
            }} />
          )}
        </button>
      </div>

      {/* Hero content */}
      <main className="relative z-10 flex flex-col items-center justify-center min-h-screen text-center px-6">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-6xl md:text-8xl font-light text-white mb-6 tracking-tight">
            Earth2Echo
          </h1>
          <p className="text-xl md:text-2xl text-slate-300 mb-4 font-light">
            Where the universe finds its voice
          </p>
          <Link href="/streams">
            <Button
              size="lg"
              className="bg-gradient-to-r from-blue-500 to-cyan-400 hover:from-blue-600 hover:to-cyan-500 text-white px-8 py-4 text-lg font-medium rounded-full transition-all duration-300 hover:scale-105 shadow-lg shadow-blue-500/25"
            >
              Try Earth2Echo
            </Button>
          </Link>
        </div>
      </main>

      <style jsx>{`
        @keyframes pulse {
          0%, 100% {
            opacity: 1;
          }
          50% {
            opacity: 0.5;
          }
        }
      `}</style>
    </div>
  );
}