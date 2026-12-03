import React, { useState } from 'react';
import { Pause, Play } from 'lucide-react';

/**
 * Monochrome 3D spatial portrait showcase featuring a photorealistic
 * black-and-white brand ambassador with pointer-tracked perspective depth.
 */
export function HumanBrandModel() {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [motionPaused, setMotionPaused] = useState(false);

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (motionPaused) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((-py * 6).toFixed(2)),
      ry: Number((px * 8).toFixed(2)),
    });
  }

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setTilt({ rx: 0, ry: 0 })}
      className="relative mx-auto w-full max-w-[440px]"
      style={{ perspective: '1100px' }}
    >
      <div
        className="relative overflow-hidden rounded-3xl border border-[#292929] bg-[#0B0B0B] shadow-[0_30px_90px_rgba(0,0,0,0.95)] transition-transform duration-300 ease-out"
        style={{
          transform: motionPaused
            ? 'none'
            : `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
          transformStyle: 'preserve-3d',
        }}
      >
        {/* Subtle studio rim light */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-tr from-black/70 via-transparent to-white/[0.06]"
        />

        <div className="aspect-[4/5] w-full overflow-hidden bg-black">
          <img
            src="/assets/leadpilot-ambassador.jpg"
            alt="LeadPilot Executive Advisor in monochrome studio lighting"
            className={`h-full w-full object-cover object-top grayscale contrast-110 transition-transform duration-700 ${
              motionPaused ? '' : 'lp-studio-motion'
            }`}
          />
        </div>

        {/* Minimal editorial bottom plate */}
        <div className="relative z-20 border-t border-[#292929] bg-[#111111]/95 px-5 py-4 backdrop-blur-md">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#A1A1A1]">
                Human-Centered Governance
              </p>
              <p className="mt-0.5 text-sm font-medium text-white">
                AI Prepares. Advisors Decide.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setMotionPaused((p) => !p);
                setTilt({ rx: 0, ry: 0 });
              }}
              aria-label={motionPaused ? 'Play subtle portrait motion' : 'Pause subtle portrait motion'}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[#292929] bg-black text-white hover:border-white transition"
            >
              {motionPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
