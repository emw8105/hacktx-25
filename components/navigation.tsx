"use client";

import Link from "next/link";
import { Sparkles } from "lucide-react";
import { usePathname } from "next/navigation";

export function Navigation() {
  const pathname = usePathname();
  
  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-slate-950/80 backdrop-blur-sm border-b border-slate-800/50">
      <div className="container mx-auto px-6 py-4">
        <div className="flex items-center justify-between">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 text-lg font-semibold text-white">
            <Sparkles className="w-5 h-5 text-sky-400" />
            <span>Earth2Echo</span>
          </Link>

          {/* Navigation Links - Pill Style - Centered */}
          <div className="absolute left-1/2 transform -translate-x-1/2 hidden md:flex items-center gap-3">
            <Link 
              href="/streams" 
              className={`px-6 py-2.5 rounded-full text-sm font-medium transition-all ${
                pathname === '/streams' 
                  ? 'bg-gradient-to-r from-blue-500 to-cyan-400 text-white shadow-lg shadow-blue-500/25' 
                  : 'bg-transparent text-slate-300 border border-slate-600/50 hover:border-slate-500 hover:bg-slate-800/30'
              }`}
            >
              Streams
            </Link>
            <Link 
              href="/upload" 
              className={`px-6 py-2.5 rounded-full text-sm font-medium transition-all ${
                pathname === '/upload' 
                  ? 'bg-gradient-to-r from-blue-500 to-cyan-400 text-white shadow-lg shadow-blue-500/25' 
                  : 'bg-transparent text-slate-300 border border-slate-600/50 hover:border-slate-500 hover:bg-slate-800/30'
              }`}
            >
              Upload
            </Link>
            <Link 
              href="/showcase" 
              className={`px-6 py-2.5 rounded-full text-sm font-medium transition-all ${
                pathname === '/showcase' 
                  ? 'bg-gradient-to-r from-blue-500 to-cyan-400 text-white shadow-lg shadow-blue-500/25' 
                  : 'bg-transparent text-slate-300 border border-slate-600/50 hover:border-slate-500 hover:bg-slate-800/30'
              }`}
            >
              Showcase
            </Link>
            <Link 
              href="/about" 
              className={`px-6 py-2.5 rounded-full text-sm font-medium transition-all ${
                pathname === '/about' 
                  ? 'bg-gradient-to-r from-blue-500 to-cyan-400 text-white shadow-lg shadow-blue-500/25' 
                  : 'bg-transparent text-slate-300 border border-slate-600/50 hover:border-slate-500 hover:bg-slate-800/30'
              }`}
            >
              About
            </Link>
          </div>
        </div>
      </div>
    </nav>
  );
}

