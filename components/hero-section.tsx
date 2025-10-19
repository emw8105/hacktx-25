import { Card } from "@/components/ui/card"
import { ChevronRight } from "lucide-react"

export function HeroSection() {
  return (
    <section className="relative min-h-screen flex flex-col items-center justify-center px-6 py-20 overflow-hidden">
      {/* Navy blue gradient orbs */}
      <div className="navy-orb navy-orb-1" />
      <div className="navy-orb navy-orb-2" />
      <div className="navy-orb navy-orb-3" />

      {/* Feature card in top right */}
      <div className="absolute top-24 right-6 z-10 hidden lg:block">
        <Card className="w-80 p-4 bg-slate-900/50 backdrop-blur-md border-slate-700/50">
          <div className="flex items-start gap-3">
            <div className="w-16 h-16 rounded-lg bg-gradient-to-br from-blue-700 to-blue-900 flex-shrink-0 flex items-center justify-center">
              <svg className="w-8 h-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
              </svg>
            </div>
            <div className="flex-1">
              <h3 className="text-sm font-normal mb-1 text-white">Visual-to-Audio AI</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Convert any video into dynamic musical compositions using advanced AI
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 flex-shrink-0" />
          </div>
        </Card>
      </div>

      {/* Main hero content */}
      <div className="relative z-10 max-w-5xl mx-auto text-center space-y-8">
        <h1 className="text-5xl md:text-6xl lg:text-7xl font-normal tracking-tight leading-tight text-white">
          Transform visual motion
          <br />
          into <span className="text-sky-400">AI-generated music</span>.
        </h1>
        
        <p className="text-xl md:text-2xl leading-relaxed text-slate-300 max-w-4xl mx-auto">
          Cosmic Voice is an AI platform. We create and generate
          <br />
          music from visual motion — Collaborating with creators
          <br />
          to develop experiences that achieve their full potential.
        </p>
      </div>
    </section>
  )
}

