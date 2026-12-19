import { useId } from "react";

interface BullionIllustrationProps {
  metal: "gold" | "silver";
}

export function BullionIllustration({ metal }: BullionIllustrationProps) {
  const uid = useId();
  const isGold = metal === "gold";

  const topId = `${uid}-top`;
  const sideId = `${uid}-side`;
  const frontId = `${uid}-front`;

  const palette = isGold
    ? {
        topStart: "#fff5b8",
        topEnd: "#f4bd3f",
        sideStart: "#f5c44d",
        sideEnd: "#b67814",
        frontStart: "#dca128",
        frontEnd: "#8a5607",
        stroke: "#ffe896",
      }
    : {
        topStart: "#ffffff",
        topEnd: "#cfd6de",
        sideStart: "#dde3ea",
        sideEnd: "#8a94a0",
        frontStart: "#aeb7c2",
        frontEnd: "#68727d",
        stroke: "#f4f7fa",
      };

  const renderBar = (x: number, y: number) => (
    <g transform={`translate(${x}, ${y})`}>
      {/* Top face */}
      <polygon
        points="6,0 32,0 36,6 2,6"
        fill={`url(#${topId})`}
        stroke={palette.stroke}
        strokeWidth="0.6"
      />
      {/* Front face */}
      <polygon
        points="2,6 36,6 38,16 0,16"
        fill={`url(#${sideId})`}
        stroke={palette.stroke}
        strokeWidth="0.5"
      />
      {/* Right bevel */}
      <polygon
        points="32,0 36,6 38,16 34,11"
        fill={`url(#${frontId})`}
      />
    </g>
  );

  return (
    <svg
      viewBox="0 0 76 52"
      className="h-11 w-14 shrink-0 drop-shadow-[0_3px_5px_rgba(0,0,0,0.22)] sm:h-12 sm:w-16"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={topId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={palette.topStart} />
          <stop offset="100%" stopColor={palette.topEnd} />
        </linearGradient>
        <linearGradient id={sideId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={palette.sideStart} />
          <stop offset="100%" stopColor={palette.sideEnd} />
        </linearGradient>
        <linearGradient id={frontId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={palette.frontStart} />
          <stop offset="100%" stopColor={palette.frontEnd} />
        </linearGradient>
      </defs>
      {/* Bottom row (2 bars) */}
      {renderBar(2, 30)}
      {renderBar(36, 30)}
      {/* Top stacked bar */}
      {renderBar(19, 14)}
    </svg>
  );
}
