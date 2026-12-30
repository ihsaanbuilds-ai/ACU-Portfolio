// CinemaStageCanvas.tsx — Bruno Simon inspired Three.js cinema stage (lazy-loaded)
'use client';

import { useRef, useEffect, useState, Suspense, lazy, Component, ReactNode } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// Error boundary for Canvas
class CanvasErrorBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { hasError: boolean; error: Error | null }> {
  state = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('[CinemaStageCanvas] WebGL Error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

// ============================================================================
// LAZY-LOADED CANVAS CONTENT
// ============================================================================
const CanvasContent = lazy(() => import('./CinemaStageCanvasContent').then(module => ({ default: module.CinemaStageCanvasContent })));

// ============================================================================
// MAIN CANVAS COMPONENT
// ============================================================================

interface CinemaStageCanvasProps {
  featuredImages: string[];
  ambientVideoSrc?: string;
}

export function CinemaStageCanvas({ featuredImages, ambientVideoSrc }: CinemaStageCanvasProps) {
  const [gpuTier, setGpuTier] = useState<'high' | 'low'>('high');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [showCanvas, setShowCanvas] = useState(false);
  const [canvasReady, setCanvasReady] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);

  useEffect(() => {
    // Detect GPU tier
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) {
      setGpuTier('low');
      return;
    }
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = debugInfo ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) : '';
    const isLow = /intel|hd graphics|iris|mali|adreno|powervr|videocore|llvmpipe|swiftshader/i.test(renderer);
    const isMobile = /Mobi|Android/i.test(navigator.userAgent);
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setGpuTier((isLow || (isMobile && (navigator.hardwareConcurrency || 4) <= 4) || prefersReduced) ? 'low' : 'high');
  }, []);

  // Mount immediately on home page (above fold)
  useEffect(() => {
    const isHome = window.location.pathname === '/';
    if (isHome) {
      setShowCanvas(true);
    } else {
      // Lazy-mount for other pages
      const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            setShowCanvas(true);
            observer.disconnect();
          }
        });
      }, { rootMargin: '100px' });

      const canvasDiv = document.getElementById('cinema-stage-canvas');
      if (canvasDiv) observer.observe(canvasDiv);
      return () => observer.disconnect();
    }
  }, []);

  if (gpuTier === 'low') {
    return <CinemaStageFallback ambientVideoSrc={ambientVideoSrc} />;
  }

  // Scroll-triggered camera progress
  useEffect(() => {
    const trigger = ScrollTrigger.create({
      trigger: '#cinema-stage-canvas',
      start: 'top top',
      end: 'bottom top',
      scrub: 1,
      onUpdate: (self) => {
        (window as any).__cameraDolly?.setProgress?.(self.progress * 0.8);
      },
    });
    return () => trigger.kill();
  }, []);

  return (
    <div id="cinema-stage-canvas" className="fixed inset-0 -z-10" style={{ touchAction: 'none' }}>
      {/* Loading indicator - visible while Three.js loads */}
      {!canvasReady && (
        <div className="absolute inset-0 flex items-center justify-center z-10 bg-bg" style={{ zIndex: 9 }}>
          <div className="text-center">
            <div className="w-16 h-16 border-4 border-gold/30 border-t-gold rounded-full animate-spin mx-auto mb-4" />
            <p className="text-caption text-gold tracking-widest">LOADING CINEMATIC STAGE</p>
            <p className="text-body-sm text-fg-muted mt-2">Initializing 3D canvas...</p>
          </div>
        </div>
      )}
      
      {showCanvas && (
        <CanvasErrorBoundary fallback={
          <div className="absolute inset-0 flex items-center justify-center z-10 bg-bg" style={{ zIndex: 9 }}>
            <div className="text-center">
              <p className="text-caption text-gold tracking-widest mb-2">WEBGL UNAVAILABLE</p>
              <p className="text-body-sm text-fg-muted">Falling back to cinematic video...</p>
            </div>
          </div>
        }>
          <Canvas
            ref={canvasRef}
            gl={{ antialias: true, alpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' }}
            camera={{ position: [0, 1.5, 8], fov: 50, near: 0.1, far: 100 }}
            dpr={[1, 1.75]}
            style={{ width: '100%', height: '100%', touchAction: 'none' }}
            onCreated={({ gl }) => {
              gl.setClearColor(0x0a0a0b, 1);
              gl.physicallyCorrectLights = true;
              gl.outputColorSpace = THREE.SRGBColorSpace;
              gl.toneMapping = THREE.ACESFilmicToneMapping;
              gl.toneMappingExposure = 1.0;
              setCanvasReady(true);
            }}
          >
            <Suspense fallback={null}>
              <CanvasContent featuredImages={featuredImages} />
            </Suspense>
          </Canvas>
        </CanvasErrorBoundary>
      )}
    </div>
  );
}

function CinemaStageFallback({ ambientVideoSrc }: { ambientVideoSrc?: string }) {
  return (
    <div className="relative w-full h-full bg-bg overflow-hidden">
      {ambientVideoSrc && (
        <div className="absolute inset-0 -z-10">
          <video
            autoPlay
            muted
            loop
            playsInline
            poster="/assets/placeholders/showreel-poster.webp"
            className="w-full h-full object-cover opacity-30"
            aria-hidden="true"
          >
            <source src={ambientVideoSrc} type="video/webm" />
            <source src={ambientVideoSrc.replace('.webm', '.mp4')} type="video/mp4" />
          </video>
        </div>
      )}
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-gold/10 via-transparent to-transparent" />
      <div className="absolute inset-0 -z-10" aria-hidden="true">
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="absolute rounded-full border border-gold/20 animate-float"
            style={{
              width: `${40 + i * 20}px`,
              height: `${40 + i * 20}px`,
              top: `${10 + i * 10}%`,
              left: `${5 + (i * 12) % 90}%`,
              animationDelay: `${i * 0.5}s`,
              animationDuration: `${15 + i * 3}s`,
            }}
          />
        ))}
      </div>
      <div className="film-grain" aria-hidden="true" />
    </div>
  );
}