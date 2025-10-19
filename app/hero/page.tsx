"use client";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

export default function HeroPage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isClient, setIsClient] = useState(false);
  const [isOn, setIsOn] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const animationRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);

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
          onClick={() => setIsOn((prev) => !prev)}
          style={{
            width: '80px',
            height: '80px',
            borderRadius: '50%',
            overflow: 'hidden',
            backgroundColor: 'rgba(0, 0, 0, 0.3)',
            backdropFilter: 'blur(4px)',
            border: '1px solid rgba(34, 211, 238, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'transform 0.3s',
            cursor: 'pointer',
            boxShadow: '0 0 20px rgba(34, 211, 238, 0.3)'
          }}
          onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.1)'}
          onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
          onMouseDown={(e) => e.currentTarget.style.transform = 'scale(0.95)'}
          onMouseUp={(e) => e.currentTarget.style.transform = 'scale(1.1)'}
        >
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
        </button>
      </div>

      {/* Hero content */}
      <main className="relative z-10 flex flex-col items-center justify-center min-h-screen text-center px-6">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-6xl md:text-8xl font-light text-white mb-6 tracking-tight">
            Earth2Echo
          </h1>
          <p className="text-xl md:text-2xl text-slate-300 mb-12 font-light">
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
    </div>
  );
}