import { Navigation } from "@/components/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Upload, Video, Music, Sparkles, FileVideo, Download } from "lucide-react";

export default function UploadPage() {
  return (
    <div className="min-h-screen bg-slate-950 relative overflow-hidden">
      {/* Twinkling Stars Background */}
      <div className="stars-container">
        <div className="stars"></div>
        <div className="stars2"></div>
        <div className="stars3"></div>
      </div>

      {/* Navigation */}
      <Navigation />

      {/* Main Content */}
      <main className="container mx-auto px-6 pt-32 pb-20">
        <div className="max-w-4xl mx-auto">
          {/* Header */}
          <div className="text-center mb-12">
            <h1 className="text-4xl md:text-5xl font-normal tracking-tight leading-tight text-white mb-4">
              Upload Your <span className="text-sky-400">Video</span>
            </h1>
            <p className="text-lg text-slate-300 max-w-2xl mx-auto">
              Transform your visual content into AI-generated music. Upload any video and watch it come alive with sound.
            </p>
          </div>

          {/* Upload Area */}
          <Card className="bg-slate-900/50 backdrop-blur-md border-slate-700/50 mb-8">
            <CardContent className="p-8">
              <div className="border-2 border-dashed border-slate-600 rounded-lg p-12 text-center hover:border-sky-400 transition-colors cursor-pointer group">
                <div className="flex flex-col items-center space-y-4">
                  <div className="w-16 h-16 rounded-full bg-slate-800 flex items-center justify-center group-hover:bg-sky-500/20 transition-colors">
                    <Upload className="w-8 h-8 text-slate-400 group-hover:text-sky-400" />
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-white mb-2">Drop your video here</h3>
                    <p className="text-slate-400 mb-4">or click to browse files</p>
                    <Button variant="outline" className="rounded-full border-slate-600 hover:border-sky-400 hover:text-sky-400">
                      Choose File
                    </Button>
                  </div>
                  <p className="text-sm text-slate-500">Supports MP4, MOV, AVI up to 100MB</p>
                </div>
              </div>
            </CardContent>
          </Card>


          {/* Recent Uploads */}
          <Card className="bg-slate-900/50 backdrop-blur-md border-slate-700/50">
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
