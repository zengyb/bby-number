import React from 'react';
import { PIECE_DEFS, WOOD_META } from '../data/kits';
import { PieceType } from '../types/moduwood';
import { getPolyBounds } from '../utils/geometry';

interface PieceGlyphProps {
  type: PieceType;
  className?: string;
}

export const PieceGlyph: React.FC<PieceGlyphProps> = ({ type, className = 'w-11 h-8' }) => {
  const def = PIECE_DEFS[type];
  const wood = WOOD_META[def.wood];
  const b = getPolyBounds(def.poly);
  const pad = 0.24;
  const vw = Math.max(2.2, b.w + pad * 2);
  const vh = Math.max(1.5, b.h + pad * 2);
  const ox = (vw - b.w) / 2;
  const oy = (vh - b.h) / 2;
  const cx = ox + b.w / 2;
  const cy = oy + b.h / 2;
  const pts = def.poly.map(([px, py]) => `${px + ox},${py + oy}`).join(' ');

  if (def.shapeKind === 'circle') {
    const r = Math.min(b.w, b.h) * 0.47;
    return (
      <svg viewBox={`0 0 ${vw} ${vh}`} className={`shrink-0 ${className}`} aria-hidden="true">
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill={wood.fill}
          stroke={wood.stroke}
          strokeWidth={0.12}
        />
        <circle
          cx={cx}
          cy={cy}
          r={r * 0.56}
          fill="none"
          stroke={wood.grain}
          strokeOpacity={0.55}
          strokeWidth={0.08}
        />
        <circle cx={cx} cy={cy} r={r * 0.16} fill={wood.grain} fillOpacity={0.55} />
      </svg>
    );
  }

  if (def.shapeKind === 'cylinder_bar') {
    const rx = 0.2;
    const ry = b.h * 0.46;
    const endRx = 0.16;
    const endRy = b.h * 0.44;
    return (
      <svg viewBox={`0 0 ${vw} ${vh}`} className={`shrink-0 ${className}`} aria-hidden="true">
        <rect
          x={ox}
          y={oy + 0.04}
          width={b.w}
          height={b.h - 0.08}
          rx={rx}
          ry={ry}
          fill={wood.fill}
          stroke={wood.stroke}
          strokeWidth={0.12}
        />
        {/* Cylindrical highlight band */}
        <line
          x1={ox + 0.22}
          y1={oy + b.h * 0.3}
          x2={ox + b.w - 0.36}
          y2={oy + b.h * 0.3}
          stroke="#FFFFFF"
          strokeOpacity={0.55}
          strokeWidth={0.12}
          strokeLinecap="round"
        />
        {/* Subtle end-grain oval cue */}
        <ellipse
          cx={ox + b.w - 0.18}
          cy={cy}
          rx={endRx}
          ry={endRy}
          fill={wood.grain}
          fillOpacity={0.22}
          stroke={wood.stroke}
          strokeOpacity={0.55}
          strokeWidth={0.08}
        />
      </svg>
    );
  }

  return (
    <svg viewBox={`0 0 ${vw} ${vh}`} className={`shrink-0 ${className}`} aria-hidden="true">
      <polygon
        points={pts}
        fill={wood.fill}
        stroke={wood.stroke}
        strokeWidth={0.12}
        strokeLinejoin="round"
      />
      {type === 'tile_half' && (
        <line
          x1={ox}
          y1={oy + b.h}
          x2={ox + b.w}
          y2={oy + b.h}
          stroke="#2D2118"
          strokeWidth={0.15}
          strokeDasharray="0.22 0.14"
        />
      )}
    </svg>
  );
};
