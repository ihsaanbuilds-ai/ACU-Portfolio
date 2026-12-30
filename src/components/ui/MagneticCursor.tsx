// MagneticCursor.tsx — Unseen-style magnetic cursor with context labels
'use client';

import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';

interface CursorLabel {
  label: string;
  active: boolean;
}

const LABELS: Record<string, string> = {
  'play': 'PLAY REEL',
  'watch': 'WATCH FILM',
  'inspect': 'INSPECT',
  'drag': 'DRAG',
  'next': 'NEXT',
  'prev': 'PREV',
  'close': 'CLOSE',
  'expand': 'EXPAND',
  'external': 'OPEN LINK',
  'default': 'EXPLORE',
};

export function MagneticCursor() {
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [targetPosition, setTargetPosition] = useState({ x: 0, y: 0 });
  const [label, setLabel] = useState<CursorLabel>({ label: '', active: false });
  const [isClicking, setIsClicking] = useState(false);
  const [isVisible, setIsVisible] = useState(true);
  const rafRef = useRef<number>();
  const magneticTargetsRef = useRef<HTMLElement[]>([]);

  // Smooth follow animation
  useEffect(() => {
    const animate = () => {
      const ease = 0.15;
      setPosition(prev => ({
        x: prev.x + (targetPosition.x - prev.x) * ease,
        y: prev.y + (targetPosition.y - prev.y) * ease,
      }));
      rafRef.current = requestAnimationFrame(animate);
    };
    animate();
    return () => rafRef.current && cancelAnimationFrame(rafRef.current);
  }, [targetPosition]);

  // Apply transform
  useEffect(() => {
    if (outerRef.current) {
      outerRef.current.style.transform = `translate(${position.x}px, ${position.y}px)`;
    }
  }, [position]);

  // Magnetic attraction to targets
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const { clientX, clientY } = e;
      setTargetPosition({ x: clientX, y: clientY });

      // Check magnetic targets
      let closestTarget: HTMLElement | null = null;
      let closestDist = 80; // magnetic radius

      magneticTargetsRef.current.forEach(el => {
        const rect = el.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        const dist = Math.hypot(clientX - centerX, clientY - centerY);

        if (dist < closestDist) {
          closestDist = dist;
          closestTarget = el;
        }
      });

      if (closestTarget) {
        const rect = closestTarget.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        const strength = 0.3;
        setTargetPosition(prev => ({
          x: prev.x + (centerX - prev.x) * strength,
          y: prev.y + (centerY - prev.y) * strength,
        }));

        // Update label based on target
        const magneticLabel = closestTarget.dataset.magneticLabel;
        if (magneticLabel) {
          setLabel({ label: LABELS[magneticLabel] || LABELS.default, active: true });
        }
      } else {
        setLabel({ label: '', active: false });
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  // Click animation
  useEffect(() => {
    const handleMouseDown = () => {
      setIsClicking(true);
      outerRef.current?.classList.add('magnetic-cursor--click');
    };
    const handleMouseUp = () => {
      setIsClicking(false);
      outerRef.current?.classList.remove('magnetic-cursor--click');
    };
    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  // Visibility on mouse leave/enter
  useEffect(() => {
    const handleMouseLeave = () => setIsVisible(false);
    const handleMouseEnter = () => setIsVisible(true);
    document.addEventListener('mouseleave', handleMouseLeave);
    document.addEventListener('mouseenter', handleMouseEnter);
    return () => {
      document.removeEventListener('mouseleave', handleMouseLeave);
      document.removeEventListener('mouseenter', handleMouseEnter);
    };
  }, []);

  // Register magnetic targets
  const registerTarget = (el: HTMLElement | null) => {
    if (el) magneticTargetsRef.current.push(el);
  };
  const unregisterTarget = (el: HTMLElement | null) => {
    if (el) magneticTargetsRef.current = magneticTargetsRef.current.filter(t => t !== el);
  };

  // Expose register functions globally for other components
  useEffect(() => {
    (window as any).__magneticCursor = { registerTarget, unregisterTarget };
    return () => { delete (window as any).__magneticCursor; };
  }, []);

  if (typeof window === 'undefined' || window.matchMedia('(pointer: coarse)').matches) {
    return null;
  }

  return (
    <div
      ref={outerRef}
      className={`magnetic-cursor ${isVisible ? '' : 'opacity-0 pointer-events-none'} ${label.active ? 'magnetic-cursor--label-visible' : ''}`}
      aria-hidden="true"
      style={{ display: isVisible ? 'flex' : 'none' }}
    >
      <div className="magnetic-cursor__outer" aria-hidden="true">
        <div ref={innerRef} className="magnetic-cursor__inner" aria-hidden="true" />
      </div>
      <span ref={labelRef} className="magnetic-cursor__label" aria-hidden="true">
        {label.label}
      </span>
    </div>
  );
}

// Hook for components to register as magnetic targets
export function useMagneticTarget(label: keyof typeof LABELS = 'default') {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el) {
      el.dataset.magneticLabel = label;
      (window as any).__magneticCursor?.registerTarget?.(el);
    }
    return () => {
      if (el) (window as any).__magneticCursor?.unregisterTarget?.(el);
    };
  }, [label]);
  return ref;
}