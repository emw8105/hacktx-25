"use client";

import { Button } from "@/components/ui/button";
import { Play, Search, Star, ExternalLink } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

export default function HeroPage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
    const video = videoRef.current;
    if (video) {
      console.log('Video element found:', video);
      console.log('Video src:', video.src);
      console.log('Video readyState:', video.readyState);
      
      // Force play
      video.play().catch(console.error);
    }
  }, []);

  return (
    <div className="min-h-screen bg-black relative overflow-hidden">
      {/* Video Background */}
      <div className="absolute inset-0">
        {isClient && (
          <video
            ref={videoRef}
            autoPlay
            loop
            muted
            playsInline
            className="w-full h-full object-cover"
            style={{ filter: 'blur(1px)', animationDuration: '20s' }}
            onLoadStart={() => console.log('Video load started')}
            onCanPlay={() => console.log('Video can play')}
            onError={(e) => console.error('Video error:', e)}
            onLoadedData={() => console.log('Video data loaded')}
            preload="auto"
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


      {/* Main Hero Content */}
      <main className="relative z-10 flex flex-col items-center justify-center min-h-screen text-center px-6">
        <div className="max-w-4xl mx-auto">
          {/* Main Title */}
          <h1 className="text-6xl md:text-8xl font-light text-white mb-6 tracking-tight">
            Earth2Echo
          </h1>
          
          {/* Subtitle */}
          <p className="text-xl md:text-2xl text-slate-300 mb-12 font-light">
            Where the universe finds its voice
          </p>
          
          {/* CTA Button */}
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

    </div>
  );
}
