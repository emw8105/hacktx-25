"use client";

import { Navigation } from "@/components/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Play, Plus, Music, Video as VideoIcon, Youtube, Loader2 } from "lucide-react";
import { useState, useEffect } from "react";
import { fetchVideos, addCustomVideo, type Video } from "@/lib/api";

export default function StreamsPage() {
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [customName, setCustomName] = useState("");
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [selectedType, setSelectedType] = useState<"upload" | "youtube">("youtube");
  const [videos, setVideos] = useState<Video[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [isClient, setIsClient] = useState(false);

  // Extract YouTube video ID from URL
  const extractYouTubeId = (url: string): string | null => {
    const regex = /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]+)/;
    const match = url.match(regex);
    return match ? match[1] : null;
  };

  // Get YouTube thumbnail URL - start with more reliable option
  const getYouTubeThumbnail = (url: string): string | null => {
    const videoId = extractYouTubeId(url);
    if (videoId) {
      // Start with hqdefault as it's more reliable
      return `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
    }
    return null;
  };

  // Get high-res thumbnail URL (fallback to this if hqdefault works)
  const getYouTubeThumbnailHighRes = (url: string): string | null => {
    const videoId = extractYouTubeId(url);
    if (videoId) {
      return `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`;
    }
    return null;
  };

  // Handle thumbnail load error with fallback
  const handleThumbnailError = (e: React.SyntheticEvent<HTMLImageElement>, video: Video) => {
    const img = e.currentTarget;
    const highResUrl = getYouTubeThumbnailHighRes(video.source);
    
    console.log('Thumbnail error for:', video.name, 'Current src:', img.src, 'High-res:', highResUrl);
    
    if (highResUrl && !img.src.includes('maxresdefault')) {
      // Try the high-res thumbnail
      console.log('Trying high-res thumbnail for:', video.name);
      img.src = highResUrl;
    } else {
      // Show play icon if all thumbnails fail
      console.log('All thumbnails failed for:', video.name);
      img.style.display = 'none';
      const fallback = img.nextElementSibling as HTMLElement;
      if (fallback) {
        fallback.classList.remove('hidden');
      }
    }
  };

  // Fetch videos on component mount
  useEffect(() => {
    setIsClient(true);
    const loadVideos = async () => {
      try {
        const fetchedVideos = await fetchVideos();
        setVideos(fetchedVideos);
      } catch (error) {
        console.error('Failed to fetch videos:', error);
      } finally {
        setLoading(false);
      }
    };
    loadVideos();
  }, []);


  const handleStreamClick = (streamId: string) => {
    // Navigate to stream page
    window.location.href = `/stream/${streamId}`;
  };


  const handleCreateCustom = () => {
    setShowCustomModal(true);
  };

  const handleCustomSubmit = async () => {
    if (customName.trim() && youtubeUrl.trim()) {
      setSubmitting(true);
      try {
        const newVideo = await addCustomVideo({
          name: customName,
          url: youtubeUrl
        });
        setVideos(prev => [...prev, newVideo]);
        setShowCustomModal(false);
        setCustomName("");
        setYoutubeUrl("");
        // Navigate to the new stream
        window.location.href = `/stream/${newVideo.id}`;
      } catch (error) {
        console.error('Failed to add custom video:', error);
        alert('Failed to add custom video. Please try again.');
      } finally {
        setSubmitting(false);
      }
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
      <main className="relative z-10 container mx-auto px-6 pt-20 pb-4">
        {/* Header with Button */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-4">
            <div className="text-left">
               <h1 className="text-4xl md:text-5xl font-light tracking-tight leading-tight text-white mb-4">
                 Live <span className="text-sky-400">Music Generation</span>
               </h1>
              <p className="text-lg text-slate-300">
                Experience real-time AI music generation from live video streams.
              </p>
            </div>
            <Button 
              onClick={handleCreateCustom}
              size="lg"
              className="bg-gradient-to-r from-blue-500 to-cyan-400 hover:from-blue-600 hover:to-cyan-500 text-white px-6 py-3 text-base font-medium rounded-full transition-all duration-300 hover:scale-105 shadow-lg shadow-blue-500/25 flex-shrink-0"
            >
              <Plus className="w-5 h-5 mr-2" />
              Create Stream
            </Button>
          </div>
        </div>

        {/* Featured Livestreams */}
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-white mb-3">Available Streams</h2>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 text-sky-400 animate-spin" />
              <span className="ml-2 text-slate-400">Loading streams...</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {videos.map((video, index) => {
                const thumbnailUrl = getYouTubeThumbnail(video.source);
                // Generate mock viewer count (replace with real data from backend later)
                const viewerCount = video.type === 'stream' 
                  ? Math.floor(Math.random() * 5000) + 1000 
                  : Math.floor(Math.random() * 10000) + 500;
                const formatViewers = (count: number) => {
                  if (count >= 1000) {
                    return `${(count / 1000).toFixed(1)}K`;
                  }
                  return count.toString();
                };
                
                return (
                  <div
                    key={video.id}
                    onClick={() => handleStreamClick(video.id)}
                    className="group cursor-pointer"
                  >
                     {/* Card with border and padding */}
                     <div className="bg-slate-900 border border-slate-700 rounded-xl p-3 hover:border-sky-400/50 transition-all">
                      {/* Thumbnail - floating inside card */}
                      <div className="relative aspect-video bg-slate-800 rounded-lg overflow-hidden">
                        {thumbnailUrl ? (
                          <img 
                            src={thumbnailUrl} 
                            alt={video.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            onError={(e) => handleThumbnailError(e, video)}
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <Play className="w-12 h-12 text-slate-500" />
                          </div>
                        )}
                        
                        {/* Play overlay on hover */}
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                          <div className="w-16 h-16 rounded-full bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                            <Play className="w-8 h-8 text-white fill-white ml-1" />
                          </div>
                        </div>

                        {/* LIVE badge */}
                        <div className={`absolute top-2 left-2 px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          video.type === 'stream' ? 'bg-red-600 text-white' : 'bg-slate-900/90 text-white'
                        }`}>
                          {video.type === 'stream' ? 'LIVE' : 'VIDEO'}
                        </div>
                      </div>

                      {/* Info - Inside card below thumbnail */}
                      <div className="mt-2">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-white text-base font-bold font-medium line-clamp-2 leading-snug flex-1">
                            {video.name}
                          </h3>
                          <span className="text-sm text-slate-400 whitespace-nowrap flex-shrink-0 mt-0.5">
                            {formatViewers(viewerCount)} {video.type === 'stream' ? 'viewers' : 'views'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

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
                      variant="outline"
                      size="sm"
                      className={`rounded-full transition-all duration-300 ${
                        selectedType === "youtube" 
                          ? 'bg-gradient-to-r from-blue-500 to-cyan-400 text-white border-0 shadow-lg shadow-blue-500/25' 
                          : 'bg-slate-800/50 text-slate-300 border-slate-600/50 hover:bg-slate-700/50 hover:border-cyan-400/50'
                      }`}
                    >
                      <Youtube className="w-4 h-4 mr-2" />
                      YouTube
                    </Button>
                    <Button
                      onClick={() => setSelectedType("upload")}
                      variant="outline"
                      size="sm"
                      className={`rounded-full transition-all duration-300 ${
                        selectedType === "upload" 
                          ? 'bg-gradient-to-r from-blue-500 to-cyan-400 text-white border-0 shadow-lg shadow-blue-500/25' 
                          : 'bg-slate-800/50 text-slate-300 border-slate-600/50 hover:bg-slate-700/50 hover:border-cyan-400/50'
                      }`}
                    >
                      <VideoIcon className="w-4 h-4 mr-2" />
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
                      <VideoIcon className="w-8 h-8 text-slate-400 mx-auto mb-2" />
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
                    disabled={!customName.trim() || (selectedType === "youtube" && !youtubeUrl.trim()) || submitting}
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Creating...
                      </>
                    ) : (
                      'Create Stream'
                    )}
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
