import Link from "next/link";
import { Sparkles } from "lucide-react";

export function Navigation() {
  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-slate-950/80 backdrop-blur-sm border-b border-slate-800/50">
      <div className="container mx-auto px-6 py-4">
        <div className="flex items-center justify-between">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 text-lg font-semibold text-white">
            <Sparkles className="w-5 h-5 text-sky-400" />
            <span>Cosmic Voice</span>
          </Link>

          {/* Navigation Links */}
          <div className="hidden md:flex items-center gap-4">
            <Link 
              href="/" 
              className="px-6 py-2.5 rounded-full bg-slate-900/50 text-white border-2 border-blue-700/50 text-sm font-medium hover:bg-slate-800/70 hover:border-blue-600 transition-colors backdrop-blur-sm"
            >
              Home
            </Link>
            <Link 
              href="/live-demo" 
              className="px-6 py-2.5 rounded-full bg-slate-900/50 text-white border-2 border-blue-700/50 text-sm font-medium hover:bg-slate-800/70 hover:border-blue-600 transition-colors backdrop-blur-sm"
            >
              Live Demo
            </Link>
            <Link 
              href="/upload" 
              className="px-6 py-2.5 rounded-full bg-slate-900/50 text-white border-2 border-blue-700/50 text-sm font-medium hover:bg-slate-800/70 hover:border-blue-600 transition-colors backdrop-blur-sm"
            >
              Upload
            </Link>
            <Link 
              href="/data" 
              className="px-6 py-2.5 rounded-full bg-slate-900/50 text-white border-2 border-blue-700/50 text-sm font-medium hover:bg-slate-800/70 hover:border-blue-600 transition-colors backdrop-blur-sm"
            >
              Data
            </Link>
          </div>

          {/* CTA Button */}
          <Link 
            href="#" 
            className="relative flex items-center gap-2 px-8 py-3 rounded-full bg-slate-900 text-sm font-medium hover:bg-slate-800 transition-all group overflow-hidden"
            style={{
              background: 'linear-gradient(135deg, #0ea5e9 0%, #1e3a8a 100%)',
              border: '2px solid transparent',
              backgroundClip: 'padding-box',
            }}
          >
            <div className="absolute inset-0 rounded-full p-[2px] bg-gradient-to-r from-sky-400 via-blue-700 to-blue-900 -z-10" style={{ margin: '-2px' }} />
            <Sparkles className="w-4 h-4 text-white relative z-10" />
            <span className="bg-gradient-to-r from-sky-100 to-blue-200 bg-clip-text text-transparent relative z-10 font-semibold">
              Get involved
            </span>
          </Link>
        </div>
      </div>
    </nav>
  );
}

