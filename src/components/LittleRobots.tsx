import { useEffect, useRef } from 'react';

interface MiniWalkerSvgProps {
  bodyColor: string;
  antennaColor: string;
  visorColor: string;
  flipX?: boolean;
}

function MiniWalkerSvg({
  bodyColor,
  antennaColor,
  visorColor,
  flipX = false,
}: MiniWalkerSvgProps) {
  return (
    <svg
      viewBox="0 0 44 44"
      width="42"
      height="42"
      style={flipX ? { transform: 'scaleX(-1)' } : undefined}
    >
      {/* Antenna */}
      <line x1="22" y1="3" x2="22" y2="10" stroke="#64748b" strokeWidth="2" />
      <circle cx="22" cy="3" r="2.6" fill={antennaColor} />
      {/* Head */}
      <rect x="9" y="10" width="26" height="17" rx="5" fill={bodyColor} />
      {/* Visor & Eyes */}
      <rect x="13" y="14" width="18" height="8" rx="3" fill={visorColor} />
      <circle cx="18" cy="18" r="1.9" fill="#0f172a" />
      <circle cx="26" cy="18" r="1.9" fill="#0f172a" />
      {/* Body & Little Wheels */}
      <rect x="13" y="28" width="18" height="9" rx="3" fill={bodyColor} />
      <circle cx="17" cy="39" r="3" fill="#180f48" />
      <circle cx="27" cy="39" r="3" fill="#180f48" />
    </svg>
  );
}

export function LittleRobots() {
  const followerRef = useRef<HTMLDivElement>(null);
  const leftPupilRef = useRef<SVGCircleElement>(null);
  const rightPupilRef = useRef<SVGCircleElement>(null);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let x = 28;
    let y = 84;
    let tx = 28;
    let ty = 84;
    let rafId = 0;

    const handleMouseMove = (e: MouseEvent) => {
      tx = e.clientX + 20;
      ty = e.clientY + 20;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches[0]) {
        tx = e.touches[0].clientX + 20;
        ty = e.touches[0].clientY + 20;
      }
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });

    const loop = () => {
      const dx = tx - x;
      const dy = ty - y;
      x += dx * 0.08;
      y += dy * 0.08;

      if (followerRef.current) {
        followerRef.current.style.transform = `translate(${x}px, ${y}px)`;
      }

      // Subtle pupil tracking toward movement target
      const dist = Math.hypot(dx, dy) || 1;
      const ox = Math.max(-1.6, Math.min(1.6, (dx / dist) * 1.6));
      const oy = Math.max(-1.6, Math.min(1.6, (dy / dist) * 1.6));

      if (leftPupilRef.current && rightPupilRef.current) {
        leftPupilRef.current.setAttribute('cx', String(14 + ox));
        leftPupilRef.current.setAttribute('cy', String(19 + oy));
        rightPupilRef.current.setAttribute('cx', String(26 + ox));
        rightPupilRef.current.setAttribute('cy', String(19 + oy));
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('touchmove', handleTouchMove);
    };
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none select-none">
      {/* Cursor/touch follower robot from the blog's HTML3 widget */}
      <div
        ref={followerRef}
        className="fixed left-0 top-0 z-40 w-9 h-9 pointer-events-none drop-shadow-[0_2px_6px_rgba(24,15,72,0.28)]"
        style={{ transform: 'translate(28px, 84px)' }}
      >
        <svg viewBox="0 0 40 40" width="36" height="36">
          <line x1="20" y1="3" x2="20" y2="9" stroke="#64748b" strokeWidth="2" />
          <circle cx="20" cy="3" r="2.5" fill="#ef4444" />
          <rect x="6" y="9" width="28" height="22" rx="6" fill="#3b82f6" />
          <circle cx="14" cy="19" r="4" fill="#ffffff" />
          <circle cx="26" cy="19" r="4" fill="#ffffff" />
          <circle ref={leftPupilRef} cx="14" cy="19" r="1.8" fill="#0f172a" />
          <circle ref={rightPupilRef} cx="26" cy="19" r="1.8" fill="#0f172a" />
        </svg>
      </div>

      {/* Crossing & bobbing little robots matching the blog's HTML2 widget */}
      <div className="bot bot1 drop-shadow-[0_2px_4px_rgba(24,15,72,0.22)]">
        <MiniWalkerSvg bodyColor="#1e7898" antennaColor="#ef4444" visorColor="#e0f2fe" />
      </div>
      <div className="bot bot2 drop-shadow-[0_2px_4px_rgba(24,15,72,0.22)]">
        <MiniWalkerSvg bodyColor="#2b167a" antennaColor="#f59e0b" visorColor="#d6eaf8" />
      </div>
      <div className="bot bot3 drop-shadow-[0_2px_4px_rgba(24,15,72,0.22)]">
        <MiniWalkerSvg
          bodyColor="#3b82f6"
          antennaColor="#10b981"
          visorColor="#ffffff"
          flipX
        />
      </div>
    </div>
  );
}
