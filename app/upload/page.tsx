"use client";

import { Navigation } from "@/components/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Upload, Video, Music, Sparkles, FileVideo, Download, Loader2, CheckCircle } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { uploadVideo, type UploadResponse } from "@/lib/api";

export default function UploadPage() {
  const [uploading, setUploading] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<UploadResponse | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [isClient, setIsClient] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = async (file: File) => {
    if (!file) return;
    
    setUploading(true);
    try {
      const result = await uploadVideo(file, file.name);
      setUploadedFile(result);
    } catch (error) {
      console.error('Upload failed:', error);
      alert('Upload failed. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileSelect(file);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files[0];
    if (file) {
      handleFileSelect(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
  };

  const startStream = () => {
    if (uploadedFile) {
      window.location.href = `/stream/${uploadedFile.id}`;
    }
  };

  useEffect(() => {
    setIsClient(true);
  }, []);

  return (
    <div className="h-screen bg-black relative overflow-hidden" style={{ overflow: 'hidden', height: '100vh' }}>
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
      <main className="relative z-10 container mx-auto px-6 pt-35 h-full flex flex-col">
        <div className="flex-1 flex flex-col justify-start items-center">
          {/* Hero Section */}
          <div className="text-center mb-4">
            <h1 className="text-4xl md:text-5xl font-light tracking-tight leading-tight text-white mb-2">
              Upload Your <span className="text-cyan-400">Video</span>
            </h1>
            <p className="text-lg text-slate-300 max-w-2xl mx-auto mb-3">
              Transform your visual content into AI-generated music that perfectly matches your video's mood and energy.
            </p>
          </div>

          {/* Upload Area */}
          <div className="max-w-5xl mx-auto w-full">
            <div className="bg-black/40 border border-white/10 rounded-3xl overflow-hidden">
              <div className="p-8 text-center">
              {uploadedFile ? (
                <div className="text-center space-y-4">
                  <div className="w-24 h-24 rounded-full bg-gradient-to-r from-green-500 to-emerald-500 flex items-center justify-center mx-auto">
                    <CheckCircle className="w-12 h-12 text-white" />
                  </div>
                  <div>
                    <h3 className="text-3xl font-light text-white mb-4">Upload Successful!</h3>
                    <p className="text-lg text-slate-300 mb-8">
                      {uploadedFile.name} ({Math.round(uploadedFile.bytes / 1024 / 1024 * 100) / 100} MB)
                    </p>
                    <Button 
                      onClick={startStream}
                      size="lg"
                      className="bg-gradient-to-r from-blue-500 to-cyan-400 hover:from-blue-600 hover:to-cyan-500 text-white px-8 py-4 text-lg font-medium rounded-full transition-all duration-300 hover:scale-105 shadow-lg shadow-blue-500/25"
                    >
                      Start Music Generation
                    </Button>
                  </div>
                </div>
              ) : (
                <div 
                  className={`w-full border-2 border-dashed rounded-2xl p-16 text-center transition-all duration-300 cursor-pointer group ${
                    dragActive ? 'border-cyan-400 bg-cyan-500/10' : 'border-white/20 hover:border-cyan-400 hover:bg-cyan-500/5'
                  }`}
                  onDrop={handleDrop}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="video/*"
                    onChange={handleFileInput}
                    className="hidden"
                  />
                  <div className="flex flex-col items-center space-y-6">
                    <div className={`w-32 h-32 rounded-full flex items-center justify-center transition-all duration-300 ${
                      uploading ? 'bg-cyan-500/20' : 'bg-white/10 group-hover:bg-cyan-500/20 group-hover:scale-110'
                    }`}>
                      {uploading ? (
                        <Loader2 className="w-16 h-16 text-cyan-400 animate-spin" />
                      ) : (
                        <Upload className="w-16 h-16 text-cyan-400" />
                      )}
                    </div>
                    <div>
                      <h3 className="text-3xl font-light text-white mb-4">
                        {uploading ? 'Uploading...' : 'Drop your video here'}
                      </h3>
                      <p className="text-lg text-slate-300 mb-8">
                        {uploading ? 'Please wait while we process your video' : 'or click to browse files'}
                      </p>
                      {!uploading && (
                        <Button 
                          size="lg"
                          className="bg-gradient-to-r from-blue-500 to-cyan-400 hover:from-blue-600 hover:to-cyan-500 text-white px-8 py-4 text-lg font-medium rounded-full transition-all duration-300 hover:scale-105 shadow-lg shadow-blue-500/25"
                          onClick={(e) => {
                            e.stopPropagation();
                            fileInputRef.current?.click();
                          }}
                        >
                          Choose File
                        </Button>
                      )}
                    </div>
                    <p className="text-sm text-slate-400">Supports MP4, MOV, AVI up to 100MB</p>
                  </div>
                </div>
              )}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
