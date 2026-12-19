import { useId } from "react";

interface ShopCrestProps {
  monogram: string;
  crestBg: string;
}

export function ShopCrest({ monogram, crestBg }: ShopCrestProps) {
  const uid = useId();
  const goldGradId = `${uid}-gold`;

  return (
    <div className="relative mx-auto flex h-32 w-32 items-center justify-center sm:h-40 sm:w-40">
      <svg
        viewBox="0 0 120 120"
        className="h-full w-full drop-shadow-[0_6px_12px_rgba(32,4,8,0.28)]"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={goldGradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fff3b8" />
            <stop offset="50%" stopColor="#e5b344" />
            <stop offset="100%" stopColor="#a76e14" />
          </linearGradient>
        </defs>

        {/* Outer gold crest frame */}
        <path
          d="M60 6 L104 24 L104 72 C104 92 84 106 60 114 C36 106 16 92 16 72 L16 24 Z"
          fill={crestBg}
          stroke={`url(#${goldGradId})`}
          strokeWidth="3.5"
        />

        {/* Inner hairline gold border */}
        <path
          d="M60 12 L98 28 L98 71 C98 88 81 100 60 107 C39 100 22 88 22 71 L22 28 Z"
          fill="none"
          stroke={`url(#${goldGradId})`}
          strokeOpacity="0.55"
          strokeWidth="1"
        />

        {/* Top diamond crown emblem */}
        <g transform="translate(60, 24)" fill="none" stroke={`url(#${goldGradId})`} strokeWidth="1.2">
          <polygon points="-8,-2 8,-2 11,2 0,10 -11,2" fill="#f7d57a" fillOpacity="0.22" />
          <line x1="-11" y1="2" x2="11" y2="2" />
          <line x1="-8" y1="-2" x2="-4" y2="2" />
          <line x1="8" y1="-2" x2="4" y2="2" />
          <line x1="-4" y1="2" x2="0" y2="10" />
          <line x1="4" y1="2" x2="0" y2="10" />
        </g>

        {/* Bottom filigree flourish */}
        <g
          transform="translate(60, 88)"
          fill="none"
          stroke={`url(#${goldGradId})`}
          strokeWidth="1.4"
          strokeLinecap="round"
        >
          <path d="M-22,0 C-15,-5 -8,-4 -3,0 C-8,4 -13,4 -16,1" />
          <path d="M22,0 C15,-5 8,-4 3,0 C8,4 13,4 16,1" />
          <circle cx="0" cy="0" r="2" fill="#f7d57a" stroke="none" />
        </g>
      </svg>

      {/* Monogram */}
      <span
        className="pointer-events-none absolute inset-0 flex items-center justify-center pt-1 font-display text-4xl font-bold tracking-wider sm:text-5xl gold-gradient-text"
        aria-hidden="true"
      >
        {monogram}
      </span>
    </div>
  );
}
