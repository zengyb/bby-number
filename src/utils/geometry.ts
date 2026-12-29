import { PIECE_DEFS, TRAY_H, TRAY_W } from '../data/kits';
import {
  ChallengeCard,
  EquivalencyInsight,
  PieceType,
  PlacedPiece,
  Point2D,
} from '../types/moduwood';

export function getPieceHeightU(type: PieceType): number {
  const def = PIECE_DEFS[type];
  if (!def) return 1;
  return def.heightU;
}

export function getTransformedPoly(
  type: PieceType,
  x: number,
  y: number,
  rot = 0,
  flip = false,
): Point2D[] {
  const def = PIECE_DEFS[type];
  if (!def) return [];
  const base = def.poly;
  let bMinX = Infinity;
  let bMinY = Infinity;
  let bMaxX = -Infinity;
  let bMaxY = -Infinity;
  for (const [px, py] of base) {
    if (px < bMinX) bMinX = px;
    if (py < bMinY) bMinY = py;
    if (px > bMaxX) bMaxX = px;
    if (py > bMaxY) bMaxY = py;
  }
  const cx = (bMinX + bMaxX) / 2;
  const cy = (bMinY + bMaxY) / 2;
  const normRot = ((rot % 360) + 360) % 360;
  const rad = (normRot * Math.PI) / 180;
  const cos = Math.round(Math.cos(rad));
  const sin = Math.round(Math.sin(rad));

  const pts: Point2D[] = base.map(([px, py]) => {
    let dx = px - cx;
    const dy = py - cy;
    if (flip) dx = -dx;
    return [dx * cos - dy * sin, dx * sin + dy * cos];
  });

  let rMinX = Infinity;
  let rMinY = Infinity;
  for (const [px, py] of pts) {
    if (px < rMinX) rMinX = px;
    if (py < rMinY) rMinY = py;
  }
  return pts.map(([px, py]) => [
    Math.round((px - rMinX + x) * 1000) / 1000,
    Math.round((py - rMinY + y) * 1000) / 1000,
  ]);
}

export interface PolyBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  w: number;
  h: number;
}

export function getPolyBounds(poly: Point2D[]): PolyBounds {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of poly) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  if (!Number.isFinite(minX)) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0, w: 0, h: 0 };
  }
  return { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY };
}

export function isInsideTray(poly: Point2D[]): boolean {
  const eps = 1e-4;
  return poly.every(([x, y]) => x >= -eps && x <= TRAY_W + eps && y >= -eps && y <= TRAY_H + eps);
}

/**
 * Separating Axis Theorem (SAT) overlap test for convex polygons.
 * Shared edges / hypotenuse interlocking returns false (allowed).
 */
export function polygonsOverlap(polyA: Point2D[], polyB: Point2D[]): boolean {
  const eps = 1e-4;
  const polys = [polyA, polyB];
  for (let p = 0; p < 2; p++) {
    const poly = polys[p];
    for (let i = 0; i < poly.length; i++) {
      const [x1, y1] = poly[i];
      const [x2, y2] = poly[(i + 1) % poly.length];
      const nx = -(y2 - y1);
      const ny = x2 - x1;
      const len = Math.hypot(nx, ny);
      if (len < 1e-9) continue;
      const ax = nx / len;
      const ay = ny / len;

      let minA = Infinity;
      let maxA = -Infinity;
      for (const [vx, vy] of polyA) {
        const proj = vx * ax + vy * ay;
        if (proj < minA) minA = proj;
        if (proj > maxA) maxA = proj;
      }
      let minB = Infinity;
      let maxB = -Infinity;
      for (const [vx, vy] of polyB) {
        const proj = vx * ax + vy * ay;
        if (proj < minB) minB = proj;
        if (proj > maxB) maxB = proj;
      }
      if (maxA <= minB + eps || maxB <= minA + eps) {
        return false;
      }
    }
  }
  return true;
}

export function pointInPolygon(x: number, y: number, poly: Point2D[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    const intersect =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function canPlacePiece(
  placedPieces: PlacedPiece[],
  type: PieceType,
  x: number,
  y: number,
  rot: number,
  flip: boolean,
  ignoreUid: number | null = null,
  z = 0,
): boolean {
  const poly = getTransformedPoly(type, x, y, rot, flip);
  if (!isInsideTray(poly)) return false;
  const zA1 = z;
  const zA2 = z + getPieceHeightU(type);
  for (const other of placedPieces) {
    if (other.uid === ignoreUid) continue;
    const zB1 = other.z || 0;
    const zB2 = zB1 + getPieceHeightU(other.type);
    if (zA2 <= zB1 + 0.01 || zB2 <= zA1 + 0.01) continue;
    const otherPoly = getTransformedPoly(other.type, other.x, other.y, other.rot, other.flip);
    if (polygonsOverlap(poly, otherPoly)) return false;
  }
  return true;
}

export function findFreeSpot(
  placedPieces: PlacedPiece[],
  type: PieceType,
  rot = 0,
  flip = false,
): { x: number; y: number; rot: number; flip: boolean } | null {
  for (let y = 0; y < TRAY_H; y++) {
    for (let x = 0; x < TRAY_W; x++) {
      if (canPlacePiece(placedPieces, type, x, y, rot, flip, null, 0)) {
        return { x, y, rot, flip };
      }
    }
  }
  const altRot = (rot + 90) % 360;
  for (let y = 0; y < TRAY_H; y++) {
    for (let x = 0; x < TRAY_W; x++) {
      if (canPlacePiece(placedPieces, type, x, y, altRot, flip, null, 0)) {
        return { x, y, rot: altRot, flip };
      }
    }
  }
  return null;
}

export function packInventoryIntoTray(
  inventory: Partial<Record<PieceType, number>>,
  startUid: number,
): { pieces: PlacedPiece[]; unplaced: number; nextUid: number } {
  const sortOrder: PieceType[] = [
    'bar_3u',
    'cyl_2u',
    'bar_2u',
    'cube_1u',
    'cyl_1u',
    'wedge_1u',
    'tri_half',
    'tile_half',
  ];
  const queue: PieceType[] = [];
  for (const type of sortOrder) {
    const count = inventory[type] || 0;
    for (let i = 0; i < count; i++) queue.push(type);
  }

  const placed: PlacedPiece[] = [];
  let uid = startUid;
  let unplaced = 0;

  for (const type of queue) {
    let ok = false;
    if (type === 'tri_half' || type === 'wedge_1u') {
      for (const existing of placed) {
        if (existing.type !== type) continue;
        const compRot = (existing.rot + 180) % 360;
        if (canPlacePiece(placed, type, existing.x, existing.y, compRot, existing.flip, null, existing.z)) {
          placed.push({
            uid: uid++,
            type,
            x: existing.x,
            y: existing.y,
            rot: compRot,
            flip: existing.flip,
            z: existing.z,
          });
          ok = true;
          break;
        }
      }
    }
    if (ok) continue;

    for (const z of [0, 1]) {
      for (let y = 0; y < TRAY_H && !ok; y++) {
        for (let x = 0; x < TRAY_W && !ok; x++) {
          for (const rot of [0, 90]) {
            if (canPlacePiece(placed, type, x, y, rot, false, null, z)) {
              placed.push({ uid: uid++, type, x, y, rot, flip: false, z });
              ok = true;
              break;
            }
          }
        }
      }
      if (ok) break;
    }

    if (!ok) unplaced++;
  }

  return { pieces: placed, unplaced, nextUid: uid };
}

export function computeEquivalencyInsights(pieces: PlacedPiece[]): EquivalencyInsight[] {
  const insights: EquivalencyInsight[] = [];
  const countBy = (t: PieceType) => pieces.filter((p) => p.type === t).length;

  const triCells = new Map<string, number>();
  pieces
    .filter((p) => p.type === 'tri_half')
    .forEach((p) => {
      const key = `${p.x},${p.y},${p.z || 0}`;
      triCells.set(key, (triCells.get(key) || 0) + 1);
    });
  const pairedTris = [...triCells.values()].filter((v) => v >= 2).length;
  if (pairedTris > 0) {
    insights.push({
      tag: '几何互嵌',
      eq: `${pairedTris * 2} × 半单位三角 = ${pairedTris} × 1 单位方块`,
      desc: '对角切开的两半拼合后，面积与体积完全相等（3×3cm）。',
    });
  }

  const wedgeCells = new Map<string, number>();
  pieces
    .filter((p) => p.type === 'wedge_1u')
    .forEach((p) => {
      const key = `${p.x},${p.y},${p.z || 0}`;
      wedgeCells.set(key, (wedgeCells.get(key) || 0) + 1);
    });
  const pairedWedges = [...wedgeCells.values()].filter((v) => v >= 2).length;
  if (pairedWedges > 0) {
    insights.push({
      tag: '斜切复原',
      eq: `${pairedWedges * 2} × 1 单位斜切块 = ${pairedWedges} × 2 单位长条`,
      desc: '每块 1 单位斜切块的大小正好等于 1 个 1 单位方块。',
    });
  }

  const tileCols = new Map<string, number>();
  pieces
    .filter((p) => p.type === 'tile_half')
    .forEach((p) => {
      const key = `${p.x},${p.y}`;
      tileCols.set(key, (tileCols.get(key) || 0) + 1);
    });
  const stackedTiles = [...tileCols.values()].filter((v) => v >= 2).length;
  if (stackedTiles > 0) {
    insights.push({
      tag: '高度等分',
      eq: `${stackedTiles * 2} × 半单位薄片(1.5cm) = ${stackedTiles} × 1 单位方块(3cm)`,
      desc: '切换至 3D 视图侧看，直观理解 1/2 + 1/2 = 1。',
    });
  }

  if (countBy('cube_1u') >= 2 && countBy('bar_2u') >= 1) {
    insights.push({
      tag: '长度守恒',
      eq: '2 × 1 单位方块 = 1 × 2 单位长条',
      desc: '并排长度都是 6cm，建立 1 + 1 = 2 倍数直觉。',
    });
  }

  if (countBy('bar_3u') >= 1 && (countBy('bar_2u') >= 1 || countBy('cube_1u') >= 3)) {
    insights.push({
      tag: '三格基准',
      eq: '3 单位长条（9cm）= 2 单位 + 1 单位 = 3 × 1 单位',
      desc: '实木最长 9cm 基准条，可拆分成 2+1 或 1+1+1。',
    });
  }

  if (countBy('cyl_1u') >= 2 && countBy('cyl_2u') >= 1) {
    insights.push({
      tag: '圆柱倍长',
      eq: '2 × 1 单位圆柱（Ø3×3）= 1 × 2 单位圆柱（Ø3×6）',
      desc: '两段 3cm 圆柱接力，长度刚好等于 1 根 6cm 长圆柱！',
    });
  } else if ((countBy('cyl_1u') >= 1 || countBy('cyl_2u') >= 1) && (countBy('cube_1u') >= 1 || countBy('bar_2u') >= 1)) {
    insights.push({
      tag: '曲面与平面',
      eq: '圆柱体与长方体共享 3cm 模数',
      desc: '直径与边长均为 3cm，但圆柱有曲面会滚动、方体全平面站得稳。',
    });
  }

  const stackedCount = pieces.filter((p) => (p.z || 0) > 0).length;
  if (stackedCount > 0) {
    insights.push({
      tag: '3D 叠层',
      eq: `已有 ${stackedCount} 块叠高至上层`,
      desc: '切换「3D 立体」旋转视角查看立体结构。',
    });
  }

  return insights;
}

export interface ChallengeEvaluation {
  fillPct: number;
  hasOverflow: boolean;
  solved: boolean;
  feedbackMsg: string | null;
}

export function evaluateChallengePlacement(
  challenge: ChallengeCard,
  placedPieces: PlacedPiece[],
): ChallengeEvaluation {
  const b = getPolyBounds(challenge.targetPoly);
  const step = 0.2;
  let totalSamples = 0;
  let coveredSamples = 0;
  let hasOverflow = false;

  const basePieces = placedPieces.filter((p) => (p.z || 0) < 0.01);
  const piecePolys = basePieces.map((p) => ({
    piece: p,
    poly: getTransformedPoly(p.type, p.x, p.y, p.rot, p.flip),
  }));

  const insideSet = new Set<PlacedPiece>();

  for (let y = b.minY + 0.117; y < b.maxY; y += step) {
    for (let x = b.minX + 0.073; x < b.maxX; x += step) {
      if (pointInPolygon(x, y, challenge.targetPoly)) {
        totalSamples++;
        for (const item of piecePolys) {
          if (pointInPolygon(x, y, item.poly)) {
            coveredSamples++;
            insideSet.add(item.piece);
            break;
          }
        }
      }
    }
  }

  for (const p of insideSet) {
    const poly = getTransformedPoly(p.type, p.x, p.y, p.rot, p.flip);
    const pb = getPolyBounds(poly);
    for (let y = pb.minY + 0.117; y < pb.maxY; y += step) {
      for (let x = pb.minX + 0.073; x < pb.maxX; x += step) {
        if (pointInPolygon(x, y, poly) && !pointInPolygon(x, y, challenge.targetPoly)) {
          hasOverflow = true;
        }
      }
    }
  }

  const fillPct = totalSamples > 0 ? Math.round((coveredSamples / totalSamples) * 100) : 0;

  if (fillPct >= 98 && !hasOverflow) {
    const extra = challenge.checkExtra(Array.from(insideSet));
    return {
      fillPct,
      hasOverflow,
      solved: extra.ok,
      feedbackMsg: extra.msg,
    };
  }

  return {
    fillPct,
    hasOverflow,
    solved: false,
    feedbackMsg: null,
  };
}
