import React from 'react';
import { PIECE_DEFS, WOOD_META } from '../data/kits';
import { PieceType } from '../types/moduwood';
import { getPolyBounds } from '../utils/geometry';

interface ProportionalBlockProps {
  type: PieceType;
  /** Exact pixels per 1-unit (3cm) physical module unit */
  unitPx?: number;
  /** Subtle internal 1-unit bevel/seam ticks for bars & cylinders without showing numbers */
  showUnitSeam?: boolean;
  /** Optional subtle volume text inside block (disabled by default in comparison games) */
  showLabel?: boolean;
  /** Zero horizontal/vertical SVG padding so blocks placed edge-to-edge align to exact pixel length */
  flush?: boolean;
  className?: string;
}

/**
 * True-scale proportional SVG wooden block renderer.
 * Every piece strictly obeys its real 3cm (1-unit) geometric dimensions so children
 * can visually compare lengths, circles, cylinders, and volumes at a glance.
 */
export const ProportionalBlock: React.FC<ProportionalBlockProps> = ({
  type,
  unitPx = 28,
  showUnitSeam = true,
  showLabel = false,
  flush = false,
  className = '',
}) => {
  const def = PIECE_DEFS[type];
  const wood = WOOD_META[def.wood];
  const b = getPolyBounds(def.poly);

  const pad = flush ? 0 : 3;
  const wPx = Math.round(b.w * unitPx);
  const hPx = Math.round(b.h * unitPx);
  const svgW = wPx + pad * 2;
  const svgH = hPx + pad * 2;

  const cx = pad + wPx / 2;
  const cy = pad + hPx / 2;
  const volLabel = def.volume === 0.5 ? '半' : `${def.volume}`;

  // 1u upright wooden cylinder (Ø3×3cm)
  if (def.shapeKind === 'circle') {
    const r = Math.max(6, Math.min(wPx, hPx) * 0.47);
    return (
      <svg
        width={svgW}
        height={svgH}
        viewBox={`0 0 ${svgW} ${svgH}`}
        className={`shrink-0 block ${className}`}
        role="img"
        aria-label={def.shortName}
      >
        <circle cx={cx + 1.2} cy={cy + 1.8} r={r} fill="#2D2118" fillOpacity={0.11} />
        <circle cx={cx} cy={cy} r={r} fill={wood.fill} stroke={wood.stroke} strokeWidth={1.6} />
        <circle
          cx={cx}
          cy={cy}
          r={Math.max(2, r - 1.4)}
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity={0.36}
          strokeWidth={0.9}
        />
        {/* Concentric natural wood growth rings */}
        <circle
          cx={cx}
          cy={cy}
          r={r * 0.62}
          fill="none"
          stroke={wood.grain}
          strokeOpacity={0.42}
          strokeWidth={0.95}
        />
        <circle
          cx={cx}
          cy={cy}
          r={r * 0.28}
          fill="none"
          stroke={wood.grain}
          strokeOpacity={0.35}
          strokeWidth={0.85}
        />
        {showLabel && (
          <text
            x={cx}
            y={cy + 4}
            textAnchor="middle"
            fontSize={Math.max(9, Math.min(11, Math.round(unitPx * 0.36)))}
            fontFamily="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
            fontWeight={700}
            fill="#2D2118"
            fillOpacity={0.88}
          >
            {volLabel}
          </text>
        )}
      </svg>
    );
  }

  // 2u wooden cylinder bar (Ø3×6cm)
  if (def.shapeKind === 'cylinder_bar') {
    const rx = Math.max(4, Math.round(hPx * 0.22));
    const ry = Math.max(6, Math.round(hPx * 0.48));
    const endRx = Math.max(3, Math.round(hPx * 0.16));
    const endRy = Math.max(5, Math.round(hPx * 0.44));
    const cols = Math.round(b.w);

    return (
      <svg
        width={svgW}
        height={svgH}
        viewBox={`0 0 ${svgW} ${svgH}`}
        className={`shrink-0 block ${className}`}
        role="img"
        aria-label={def.shortName}
      >
        <rect
          x={pad + 1.2}
          y={pad + 2.4}
          width={wPx}
          height={hPx - 1.2}
          rx={rx}
          ry={ry}
          fill="#2D2118"
          fillOpacity={0.11}
        />
        <rect
          x={pad}
          y={pad + 0.6}
          width={wPx}
          height={hPx - 1.2}
          rx={rx}
          ry={ry}
          fill={wood.fill}
          stroke={wood.stroke}
          strokeWidth={1.6}
        />
        {/* Cylindrical specular sheen band */}
        <line
          x1={pad + rx + 2}
          y1={pad + hPx * 0.28}
          x2={pad + wPx - endRx * 2 - 2}
          y2={pad + hPx * 0.28}
          stroke="#FFFFFF"
          strokeOpacity={0.52}
          strokeWidth={Math.max(1.8, hPx * 0.13)}
          strokeLinecap="round"
        />
        {/* Subtle bottom cylindrical shadow curve */}
        <line
          x1={pad + rx + 2}
          y1={pad + hPx * 0.78}
          x2={pad + wPx - endRx * 2 - 2}
          y2={pad + hPx * 0.78}
          stroke={wood.grain}
          strokeOpacity={0.32}
          strokeWidth={Math.max(1.2, hPx * 0.09)}
          strokeLinecap="round"
        />
        {/* Elliptical end-grain cap on right side */}
        <ellipse
          cx={pad + wPx - endRx - 1}
          cy={cy}
          rx={endRx}
          ry={endRy}
          fill={wood.grain}
          fillOpacity={0.18}
          stroke={wood.stroke}
          strokeOpacity={0.55}
          strokeWidth={1.1}
        />
        {showUnitSeam && cols > 1 && (
          <g stroke={wood.stroke} strokeOpacity={0.3} strokeWidth={1} strokeDasharray="2.5 2.5">
            {Array.from({ length: cols - 1 }, (_, i) => i + 1).map((c) => (
              <line
                key={`vc-${c}`}
                x1={pad + c * unitPx}
                y1={pad + 2}
                x2={pad + c * unitPx}
                y2={pad + hPx - 2}
              />
            ))}
          </g>
        )}
        {showLabel && (
          <text
            x={cx - endRx * 0.5}
            y={cy + 4}
            textAnchor="middle"
            fontSize={Math.max(9, Math.min(11, Math.round(unitPx * 0.36)))}
            fontFamily="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
            fontWeight={700}
            fill="#2D2118"
            fillOpacity={0.86}
          >
            {volLabel}
          </text>
        )}
      </svg>
    );
  }

  const inset = flush ? 0.8 : 0;
  const pts = def.poly
    .map(([px, py]) => {
      const rx = (px - b.minX) * (wPx - inset * 2) / Math.max(0.001, b.w) + pad + inset;
      const ry = (py - b.minY) * (hPx - inset * 2) / Math.max(0.001, b.h) + pad + inset;
      return `${rx.toFixed(2)},${ry.toFixed(2)}`;
    })
    .join(' ');

  const isRect = def.poly.length === 4;
  const cols = Math.round(b.w);
  const rows = Math.round(b.h);

  return (
    <svg
      width={svgW}
      height={svgH}
      viewBox={`0 0 ${svgW} ${svgH}`}
      className={`shrink-0 block ${className}`}
      role="img"
      aria-label={def.shortName}
    >
      {/* Subtle tactile ground shadow */}
      {!flush && (
        <polygon
          points={pts}
          fill="#2D2118"
          fillOpacity={0.11}
          transform="translate(1.2, 1.8)"
        />
      )}

      {/* Main natural wood polygon */}
      <polygon
        points={pts}
        fill={wood.fill}
        stroke={wood.stroke}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />

      {/* Soft top-left wood chamfer highlight */}
      <polygon
        points={pts}
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity={0.38}
        strokeWidth={0.9}
        strokeLinejoin="round"
      />

      {/* Subtle wood grain line */}
      {isRect && (
        <line
          x1={pad + 3}
          y1={pad + hPx * 0.34}
          x2={pad + wPx - 3}
          y2={pad + hPx * 0.34}
          stroke={wood.grain}
          strokeOpacity={0.35}
          strokeWidth={0.9}
        />
      )}

      {/* Very light 1u internal proportion reference ticks (no digits) for bars >= 2u */}
      {showUnitSeam && isRect && (cols > 1 || rows > 1) && (
        <g stroke={wood.stroke} strokeOpacity={0.28} strokeWidth={1} strokeDasharray="2.5 2.5">
          {Array.from({ length: cols - 1 }, (_, i) => i + 1).map((c) => (
            <line
              key={`vc-${c}`}
              x1={pad + c * unitPx}
              y1={pad + 2}
              x2={pad + c * unitPx}
              y2={pad + hPx - 2}
            />
          ))}
          {Array.from({ length: rows - 1 }, (_, i) => i + 1).map((r) => (
            <line
              key={`hr-${r}`}
              x1={pad + 2}
              y1={pad + r * unitPx}
              x2={pad + wPx - 2}
              y2={pad + r * unitPx}
            />
          ))}
        </g>
      )}

      {/* Half-height tile dashed edge cue */}
      {type === 'tile_half' && (
        <line
          x1={pad + 2}
          y1={pad + hPx - 3}
          x2={pad + wPx - 2}
          y2={pad + hPx - 3}
          stroke="#8C6538"
          strokeWidth={1.6}
          strokeDasharray="3 2"
        />
      )}

      {/* Optional centered label */}
      {showLabel && (
        <text
          x={def.poly.length === 3 ? pad + wPx * 0.33 : cx}
          y={def.poly.length === 3 ? pad + hPx * 0.48 : cy + 4}
          textAnchor="middle"
          fontSize={Math.max(9, Math.min(11, Math.round(unitPx * 0.36)))}
          fontFamily="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
          fontWeight={700}
          fill="#2D2118"
          fillOpacity={0.85}
        >
          {volLabel}
        </text>
      )}
    </svg>
  );
};

/**
 * Helper to compute a unified shared `unitPx` across a group of pieces
 * so both sides of a comparison or balance scale render at the exact same physical scale
 * while always fitting cleanly inside mobile & desktop pans.
 */
export function computeSharedUnitPx(
  pieces: PieceType[],
  options?: { maxWidthPx?: number; maxHeightPx?: number; defaultUnitPx?: number; minUnitPx?: number },
): number {
  const maxWidthPx = options?.maxWidthPx ?? 210;
  const maxHeightPx = options?.maxHeightPx ?? 96;
  const defaultUnitPx = options?.defaultUnitPx ?? 28;
  const minUnitPx = options?.minUnitPx ?? 17;

  if (pieces.length === 0) return defaultUnitPx;

  let maxSpanW = 1;
  let maxSpanH = 1;
  let totalWidthU = 0;
  for (const t of pieces) {
    const b = getPolyBounds(PIECE_DEFS[t].poly);
    if (b.w > maxSpanW) maxSpanW = b.w;
    if (b.h > maxSpanH) maxSpanH = b.h;
    totalWidthU += b.w;
  }

  // Ensure single widest and tallest piece fits comfortably inside pan bounds
  const bySingleW = Math.floor((maxWidthPx - 16) / Math.max(1, maxSpanW));
  const bySingleH = Math.floor((maxHeightPx - 12) / Math.max(1, maxSpanH));
  const byRow =
    pieces.length <= 3
      ? Math.floor((maxWidthPx - pieces.length * 14) / Math.max(1, totalWidthU))
      : defaultUnitPx;

  return Math.max(minUnitPx, Math.min(defaultUnitPx, bySingleW, bySingleH, byRow));
}
