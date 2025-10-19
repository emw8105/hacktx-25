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
      <main className="relative z-10 container mx-auto px-6 pt-20 pb-8 min-h-screen flex flex-col">
        <div className="flex-1 flex flex-col">
          {/* Header */}
          <div className="text-center mb-6">
            <h1 className="text-2xl md:text-3xl font-normal tracking-tight leading-tight text-white mb-1">
              Upload Your <span className="text-sky-400">Video</span>
            </h1>
            <p className="text-sm text-slate-300">
              Transform your visual content into AI-generated music.
            </p>
          </div>

          {/* Upload Area - Takes up remaining space */}
          <Card className="bg-slate-900/80 backdrop-blur-md border-2 border-slate-700/70 flex-1 flex flex-col mb-6">
            <CardContent className="p-8 flex-1 flex items-center justify-center">
              {uploadedFile ? (
                <div className="text-center space-y-4">
                  <div className="w-16 h-16 rounded-full bg-green-500/20 flex items-center justify-center mx-auto">
                    <CheckCircle className="w-8 h-8 text-green-400" />
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-white mb-2">Upload Successful!</h3>
                    <p className="text-slate-400 mb-4">
                      {uploadedFile.name} ({Math.round(uploadedFile.bytes / 1024 / 1024 * 100) / 100} MB)
                    </p>
                    <Button 
                      onClick={startStream}
                      className="rounded-full bg-sky-500 hover:bg-sky-600"
                    >
                      Start Music Generation
                    </Button>
                  </div>
                </div>
              ) : (
                <div 
                  className={`w-full border-2 border-dashed rounded-lg p-16 text-center transition-colors cursor-pointer group ${
                    dragActive ? 'border-sky-400 bg-sky-500/10' : 'border-slate-600 hover:border-sky-400'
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
                  <div className="flex flex-col items-center space-y-4">
                    <div className={`w-24 h-24 rounded-full flex items-center justify-center transition-colors ${
                      uploading ? 'bg-sky-500/20' : 'bg-slate-800 group-hover:bg-sky-500/20'
                    }`}>
                      {uploading ? (
                        <Loader2 className="w-12 h-12 text-sky-400 animate-spin" />
                      ) : (
                        <Upload className="w-12 h-12 text-slate-400 group-hover:text-sky-400" />
                      )}
                    </div>
                    <div>
                      <h3 className="text-2xl font-semibold text-white mb-3">
                        {uploading ? 'Uploading...' : 'Drop your video here'}
                      </h3>
                      <p className="text-lg text-slate-400 mb-6">
                        {uploading ? 'Please wait while we process your video' : 'or click to browse files'}
                      </p>
                      {!uploading && (
                        <Button 
                          variant="outline" 
                          className="rounded-full border-slate-600 hover:border-sky-400 hover:text-sky-400"
                          onClick={(e) => {
                            e.stopPropagation();
                            fileInputRef.current?.click();
                          }}
                        >
                          Choose File
                        </Button>
                      )}
                    </div>
                    <p className="text-sm text-slate-500">Supports MP4, MOV, AVI up to 100MB</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Recent Uploads */}
          <Card className="bg-slate-900/80 backdrop-blur-md border-2 border-slate-700/70">
            <CardHeader>
              <CardTitle className="text-white flex items-center gap-2">
                <FileVideo className="w-5 h-5" />
                Recent Uploads
              </CardTitle>
              <CardDescription className="text-slate-400">
                Your previously processed videos
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex items-center justify-between p-3 rounded-lg bg-slate-800/50">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded bg-slate-700 flex items-center justify-center">
                      <Video className="w-5 h-5 text-slate-400" />
                    </div>
                    <div>
                      <p className="text-white font-medium">sunset_dance.mp4</p>
                      <p className="text-sm text-slate-400">2.3 MB • 30 seconds</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="outline" className="rounded-full border-slate-600 hover:border-sky-400">
                      <Download className="w-4 h-4 mr-2" />
                      Download
                    </Button>
                  </div>
                </div>
                
                <div className="flex items-center justify-between p-3 rounded-lg bg-slate-800/50">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded bg-slate-700 flex items-center justify-center">
                      <Video className="w-5 h-5 text-slate-400" />
                    </div>
                    <div>
                      <p className="text-white font-medium">ocean_waves.mov</p>
                      <p className="text-sm text-slate-400">5.1 MB • 45 seconds</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="outline" className="rounded-full border-slate-600 hover:border-sky-400">
                      <Download className="w-4 h-4 mr-2" />
                      Download
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
