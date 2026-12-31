// client-entry.ts — Main client-side initialization
// Lenis smooth scroll, GSAP ScrollTrigger, Magnetic Cursor, WebGL detection

import '@/styles/global.css';
import { createRoot } from 'react-dom/client';
import { MagneticCursor } from '@/components/ui/MagneticCursor';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

// Register GSAP plugins
gsap.registerPlugin(ScrollTrigger);

// ============================================================================
// GPU TIER DETECTION
// ============================================================================
function detectGPUTier(): 'high' | 'low' {
  if (typeof window === 'undefined') return 'high';

  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
  if (!gl) return 'low';

  const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
  const renderer = debugInfo ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) : '';
  const vendor = debugInfo ? gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL) : '';

  // Low-tier indicators
  const lowTierKeywords = [
    'intel', 'hd graphics', 'uhd graphics', 'iris', 'mali', 'adreno',
    'powervr', 'videocore', 'llvmpipe', 'swiftshader', 'angle'
  ];

  const isLowTier = lowTierKeywords.some(kw =>
    renderer.toLowerCase().includes(kw) || vendor.toLowerCase().includes(kw)
  );

  // Mobile check
  const isMobile = /Mobi|Android/i.test(navigator.userAgent);
  const isLowEndMobile = isMobile && (navigator.hardwareConcurrency || 4) <= 4;

  // prefers-reduced-motion
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  return (isLowTier || isLowEndMobile || prefersReducedMotion) ? 'low' : 'high';
}

const gpuTier = detectGPUTier();
document.documentElement.dataset.gpuTier = gpuTier;
console.log(`[ACU] GPU Tier: ${gpuTier}`);

// ============================================================================
// LENIS SMOOTH SCROLL
// ============================================================================
const lenis = new Lenis({
  duration: 1.2,
  easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), // easeOutExpo
  direction: 'vertical',
  gestureDirection: 'vertical',
  smooth: true,
  mouseMultiplier: 1,
  smoothTouch: false,
  touchMultiplier: 2,
  infinite: false,
});

// Sync Lenis with GSAP ScrollTrigger
function raf(time: number) {
  lenis.raf(time);
  ScrollTrigger.update();
  requestAnimationFrame(raf);
}
requestAnimationFrame(raf);

// Expose lenis globally for components
(window as any).lenis = lenis;

// ============================================================================
// SCROLL TRIGGER DEFAULTS
// ============================================================================
ScrollTrigger.defaults({
  scroller: document.documentElement,
});

ScrollTrigger.config({
  limitCallbacks: true,
  ignoreMobileResize: true,
});

// ============================================================================
// MAGNETIC CURSOR INITIALIZATION
// ============================================================================
const cursorRoot = document.getElementById('magnetic-cursor-root');
if (cursorRoot && gpuTier === 'high') {
  const cursorContainer = document.createElement('div');
  cursorRoot.appendChild(cursorContainer);

  // Vanilla magnetic cursor fallback for immediate interactivity
  initVanillaCursor();
} else if (cursorRoot) {
  cursorRoot.style.display = 'none';
}

function initVanillaCursor() {
  const outer = document.createElement('div');
  outer.className = 'magnetic-cursor';
  outer.style.cssText = 'position:fixed;top:0;left:0;pointer-events:none;z-index:60;mix-blend-mode:difference;transition:transform 0.1s ease-out,width 0.2s cubic-bezier(0.34,1.56,0.64,1),height 0.2s cubic-bezier(0.34,1.56,0.64,1);display:flex;';
  outer.innerHTML = `
    <div class="magnetic-cursor__outer" style="width:48px;height:48px;border-radius:50%;border:1px solid #fafafa;display:flex;align-items:center;justify-content:center;transform:translate(-50%,-50%);">
      <div class="magnetic-cursor__inner" style="width:8px;height:8px;border-radius:50%;background:#eab308;transform:translate(-50%,-50%);opacity:0;transition:opacity 0.2s,width 0.2s,height 0.2s;"></div>
    </div>
    <span class="magnetic-cursor__label" style="position:absolute;bottom:100%;left:50%;transform:translateX(-50%) translateY(-8px);font-family:'DM Sans',system-ui;font-size:0.65rem;font-weight:500;letter-spacing:0.08em;text-transform:uppercase;color:#eab308;white-space:nowrap;opacity:0;pointer-events:none;transition:opacity 0.2s,transform 0.2s;"></span>
  `;
  document.body.appendChild(outer);

  const inner = outer.querySelector('.magnetic-cursor__inner') as HTMLElement;
  const labelEl = outer.querySelector('.magnetic-cursor__label') as HTMLElement;

  let mouseX = 0, mouseY = 0;
  let targetX = 0, targetY = 0;
  let currentLabel = '';

  const magneticTargets = new Set<HTMLElement>();

  // Expose registration
  (window as any).__magneticCursor = {
    registerTarget: (el: HTMLElement) => magneticTargets.add(el),
    unregisterTarget: (el: HTMLElement) => magneticTargets.delete(el),
  };

  function animate() {
    const ease = 0.15;
    mouseX += (targetX - mouseX) * ease;
    mouseY += (targetY - mouseY) * ease;
    outer.style.transform = `translate(${mouseX}px, ${mouseY}px)`;
    requestAnimationFrame(animate);
  }
  animate();

  window.addEventListener('mousemove', (e) => {
    targetX = e.clientX;
    targetY = e.clientY;

    // Magnetic attraction
    let closest: HTMLElement | null = null;
    let closestDist = 80;

    magneticTargets.forEach(el => {
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dist = Math.hypot(e.clientX - cx, e.clientY - cy);
      if (dist < closestDist) {
        closestDist = dist;
        closest = el;
      }
    });

    if (closest) {
      const rect = closest.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const strength = 0.3;
      targetX += (cx - targetX) * strength;
      targetY += (cy - targetY) * strength;

      const magneticLabel = closest.dataset.magneticLabel;
      const labels: Record<string, string> = {
        play: 'PLAY REEL', watch: 'WATCH FILM', inspect: 'INSPECT',
        drag: 'DRAG', next: 'NEXT', prev: 'PREV', close: 'CLOSE',
        expand: 'EXPAND', external: 'OPEN LINK', default: 'EXPLORE'
      };
      const newLabel = magneticLabel ? labels[magneticLabel] : '';
      if (newLabel !== currentLabel) {
        currentLabel = newLabel;
        labelEl.textContent = newLabel;
        outer.classList.toggle('magnetic-cursor--label-visible', !!newLabel);
      }
    } else if (currentLabel) {
      currentLabel = '';
      labelEl.textContent = '';
      outer.classList.remove('magnetic-cursor--label-visible');
    }
  });

  window.addEventListener('mousedown', () => outer.classList.add('magnetic-cursor--click'));
  window.addEventListener('mouseup', () => outer.classList.remove('magnetic-cursor--click'));

  document.addEventListener('mouseleave', () => outer.style.opacity = '0');
  document.addEventListener('mouseenter', () => outer.style.opacity = '1');
}

// ============================================================================
// FILM GAUGE SCROLL INDICATOR
// ============================================================================
function initFilmGauge() {
  const gauge = document.querySelector('.film-gauge');
  const progress = document.querySelector('.film-gauge__progress');
  const marker = document.querySelector('.film-gauge__marker');

  if (!gauge || !progress || !marker) return;

  lenis.on('scroll', ({ scroll, limit }) => {
    const pct = (scroll / limit) * 100;
    (progress as HTMLElement).style.height = `${pct}%`;
    (marker as HTMLElement).style.top = `${pct}%`;
  });
}

initFilmGauge();

// ============================================================================
// VIEW TRANSITIONS HELPERS
// ============================================================================
function handleViewTransition() {
  if (!document.startViewTransition) return;

  document.addEventListener('click', (e) => {
    const link = (e.target as HTMLElement).closest('a[href^="/"]:not([target="_blank"])');
    if (!link) return;

    const href = link.getAttribute('href');
    if (!href) return;

    e.preventDefault();

    document.startViewTransition(async () => {
      window.location.href = href;
    });
  });
}

handleViewTransition();

// ============================================================================
// IMAGE LAZY LOADING ENHANCEMENT
// ============================================================================
if ('IntersectionObserver' in window) {
  const imgObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const img = entry.target as HTMLImageElement;
        if (img.dataset.src) {
          img.src = img.dataset.src;
          img.removeAttribute('data-src');
          imgObserver.unobserve(img);
        }
      }
    });
  }, { rootMargin: '100px' });

  document.querySelectorAll('img[data-src]').forEach(img => imgObserver.observe(img));
}

// ============================================================================
// PERFORMANCE MONITORING
// ============================================================================
if ('performance' in window && 'PerformanceObserver' in window) {
  try {
    const lcpObserver = new PerformanceObserver((list) => {
      const entries = list.getEntries();
      const lastEntry = entries[entries.length - 1];
      console.log(`[ACU] LCP: ${lastEntry.startTime.toFixed(0)}ms`);
    });
    lcpObserver.observe({ type: 'largest-contentful-paint', buffered: true });
  } catch {}
}

// ============================================================================
// HOME PAGE INITIALIZATION
// ============================================================================
function initHomePage() {
  // Wait for React islands to hydrate, then initialize animations
  const initAnimations = () => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.querySelectorAll('[data-split]').forEach(el => el.style.opacity = '1');
      return;
    }

    // Dynamic import SplitType
    import('split-type').then(({ default: SplitType }) => {
      // Animate lines
      document.querySelectorAll('[data-split="lines"]').forEach(el => {
        try {
          new SplitType(el, { types: 'lines', lineClass: 'split-line' });
          const lines = el.querySelectorAll('.split-line .line-inner');
          if (lines.length > 0) {
            gsap.fromTo(lines, { yPercent: 100 }, { yPercent: 0, duration: 1, ease: 'expo.out', stagger: 0.1, scrollTrigger: { trigger: el, start: 'top 85%' } });
          }
        } catch (e) {
          console.warn('[ACU] SplitType lines animation failed:', e);
        }
      });

      // Animate chars
      document.querySelectorAll('[data-split="chars"]').forEach(el => {
        try {
          new SplitType(el, { types: 'chars', charClass: 'split-char' });
          const chars = el.querySelectorAll('.split-char');
          if (chars.length > 0) {
            gsap.fromTo(chars, { yPercent: 100, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.6, ease: 'expo.out', stagger: 0.02, scrollTrigger: { trigger: el, start: 'top 85%' } });
          }
        } catch (e) {
          console.warn('[ACU] SplitType chars animation failed:', e);
        }
      });
    }).catch(e => console.warn('[ACU] SplitType import failed:', e));
  };

  // Wait for React islands to hydrate, then initialize animations
  if (document.readyState === 'complete') {
    initAnimations();
  } else {
    window.addEventListener('load', initAnimations);
  }

  // Showreel modal trigger
  document.querySelector('[data-showreel-trigger]')?.addEventListener('click', () => {
    console.log('Open showreel modal');
  });

  // Velocity-skewed featured strip
  const strip = document.querySelector('[data-scroll-velocity]');
  if (strip && window.gsap) {
    let velocity = 0;
    let lastX = 0;
    strip.addEventListener('scroll', () => {
      velocity = strip.scrollLeft - lastX;
      lastX = strip.scrollLeft;
      const skew = gsap.utils.clamp(-3, 3, velocity * 0.15);
      strip.style.transform = `skewX(${skew}deg)`;
    }, { passive: true });
  }

  // Marquee pause on hover
  const marquee = document.querySelector('[data-awards-marquee] .animate-marquee');
  if (marquee) {
    marquee.addEventListener('mouseenter', () => marquee.style.animationPlayState = 'paused');
    marquee.addEventListener('mouseleave', () => marquee.style.animationPlayState = 'running');
  }

  // Process cards scroll reveal
  if (window.gsap && window.ScrollTrigger) {
    gsap.utils.toArray('[data-process-card]').forEach((card, i) => {
      gsap.fromTo(card, { y: 60, opacity: 0 }, {
        y: 0, opacity: 1, duration: 0.8, ease: 'expo.out', delay: i * 0.1,
        scrollTrigger: { trigger: card, start: 'top 85%' }
      });
    });
  }
}

// Initialize home page if on home route
if (window.location.pathname === '/') {
  initHomePage();
}

console.log('[ACU] Client entry initialized');

// ============================================================================
// ACCESSIBILITY IMPROVEMENTS
// ============================================================================

// Skip to main content link (inserted at top of body)
if (typeof document !== 'undefined') {
  const skipLink = document.createElement('a');
  skipLink.href = '#main-content';
  skipLink.className = 'sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 z-[100] bg-gold text-bg px-4 py-2 rounded font-medium';
  skipLink.textContent = 'Skip to main content';
  document.body.insertBefore(skipLink, document.body.firstChild);
}

// Focus management for modals
function trapFocus(element: HTMLElement) {
  const focusableElements = element.querySelectorAll(
    'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
  );
  const firstElement = focusableElements[0] as HTMLElement;
  const lastElement = focusableElements[focusableElements.length - 1] as HTMLElement;

  element.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    
    if (e.shiftKey) {
      if (document.activeElement === firstElement) {
        e.preventDefault();
        lastElement.focus();
      }
    } else {
      if (document.activeElement === lastElement) {
        e.preventDefault();
        firstElement.focus();
      }
    }
  });
  
  firstElement?.focus();
  
  return () => {
    // Cleanup if needed
  };
}

// Apply focus trap to modals when they open
const modalObserver = new MutationObserver((mutations) => {
  mutations.forEach((mutation) => {
    mutation.addedNodes.forEach((node) => {
      if (node.nodeType === Node.ELEMENT_NODE) {
        const element = node as HTMLElement;
        if (element.classList.contains('fixed') && element.getAttribute('role') === 'dialog') {
          trapFocus(element);
        }
      }
    });
  });
});

if (typeof document !== 'undefined') {
  modalObserver.observe(document.body, { childList: true, subtree: true });
}

// Keyboard navigation for video players
document.addEventListener('keydown', (e) => {
  const video = document.querySelector('video:focus, video:hover') as HTMLVideoElement;
  if (!video) return;
  
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
  
  switch (e.code) {
    case 'Space':
      e.preventDefault();
      video.paused ? video.play() : video.pause();
      break;
    case 'ArrowRight':
      e.preventDefault();
      video.currentTime = Math.min(video.currentTime + (e.shiftKey ? 30 : 10), video.duration);
      break;
    case 'ArrowLeft':
      e.preventDefault();
      video.currentTime = Math.max(video.currentTime - (e.shiftKey ? 30 : 10), 0);
      break;
    case 'ArrowUp':
      e.preventDefault();
      video.volume = Math.min(video.volume + 0.1, 1);
      break;
    case 'ArrowDown':
      e.preventDefault();
      video.volume = Math.max(video.volume - 0.1, 0);
      break;
    case 'KeyF':
      e.preventDefault();
      video.requestFullscreen?.();
      break;
    case 'KeyM':
      e.preventDefault();
      video.muted = !video.muted;
      break;
    case 'KeyP':
      e.preventDefault();
      video.requestPictureInPicture?.();
      break;
    case 'KeyT':
      e.preventDefault();
      document.body.classList.toggle('theater-mode');
      break;
  }
});

// Respect prefers-reduced-motion for all animations
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const handleReducedMotionChange = (e: MediaQueryListEvent) => {
  document.documentElement.classList.toggle('reduce-motion', e.matches);
  if (e.matches) {
    lenis.stop();
    ScrollTrigger.getAll().forEach(t => t.disable());
  } else {
    lenis.start();
    ScrollTrigger.getAll().forEach(t => t.enable());
  }
};

prefersReducedMotion.addEventListener('change', handleReducedMotionChange);

// Initialize reduced motion state
if (prefersReducedMotion.matches) {
  document.documentElement.classList.add('reduce-motion');
}

// Smooth scroll anchor links
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
  anchor.addEventListener('click', function (e) {
    const targetId = this.getAttribute('href');
    if (targetId === '#') return;
    
    const target = document.querySelector(targetId);
    if (target) {
      e.preventDefault();
      lenis.scrollTo(target, { offset: -80 });
      target.focus({ preventScroll: true });
    }
  });
});

// Announce page changes for screen readers (View Transitions)
let lastPath = window.location.pathname;
const observer = new MutationObserver(() => {
  const currentPath = window.location.pathname;
  if (currentPath !== lastPath) {
    const announcement = document.createElement('div');
    announcement.setAttribute('role', 'status');
    announcement.setAttribute('aria-live', 'polite');
    announcement.className = 'sr-only';
    announcement.textContent = `Page changed to ${document.title}`;
    document.body.appendChild(announcement);
    setTimeout(() => announcement.remove(), 1000);
    lastPath = currentPath;
  }
});

// Observe document head for title changes (document.title is not a Node)
const head = document.head || document.getElementsByTagName('head')[0];
if (head) {
  observer.observe(head, { characterData: true, childList: true, subtree: true });
}

console.log('[ACU] Accessibility enhancements loaded');