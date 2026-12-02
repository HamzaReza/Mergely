// Pure screen layout: where the HUD, jar and booster bar go, and the mapping
// between world units (jar interior 300 x 420) and screen points.

import { JAR_H, JAR_W } from '@shared/sim';

export const HUD_HEIGHT = 96;
export const BAR_HEIGHT = 88;
export const SIDE_MARGIN = 16;
/** Size of the HUD's next-fruit slot (dp). */
export const NEXT_SLOT = 60;
/** Rim drawn around the jar interior, in world units. */
export const JAR_RIM = 7;

export interface Insets {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface Layout {
  width: number;
  height: number;
  /** Screen points per world unit. */
  scale: number;
  /** Screen position of the jar interior's top-left corner. */
  boardX: number;
  boardY: number;
  boardW: number;
  boardH: number;
  hudTop: number;
  barTop: number;
  /** Centre of the next-fruit preview, in screen points. */
  nextX: number;
  nextY: number;
  nextSize: number;
}

export function computeLayout(width: number, height: number, insets: Insets): Layout {
  const hudTop = insets.top;
  const availTop = hudTop + HUD_HEIGHT;
  const availBottom = height - insets.bottom - BAR_HEIGHT;
  const rimPad = JAR_RIM * 2;
  const availW = width - insets.left - insets.right - SIDE_MARGIN * 2;
  const availH = Math.max(availBottom - availTop - 8, 100);
  const scale = Math.min(availW / (JAR_W + rimPad), availH / (JAR_H + rimPad));
  const boardW = JAR_W * scale;
  const boardH = JAR_H * scale;
  const boardX = insets.left + (width - insets.left - insets.right - boardW) / 2;
  const boardY = availTop + (availH - boardH) / 2 + JAR_RIM * scale;
  const nextSize = 44;
  return {
    width,
    height,
    scale,
    boardX,
    boardY,
    boardW,
    boardH,
    hudTop,
    barTop: height - insets.bottom - BAR_HEIGHT,
    // Centre of the HUD's 60 dp next-fruit slot (right-aligned in the HUD row).
    nextX: width - insets.right - SIDE_MARGIN - NEXT_SLOT / 2,
    nextY: hudTop + HUD_HEIGHT / 2,
    nextSize,
  };
}

export function worldToScreenX(l: Layout, x: number): number {
  'worklet';
  return l.boardX + x * l.scale;
}

export function worldToScreenY(l: Layout, y: number): number {
  'worklet';
  return l.boardY + y * l.scale;
}

export function screenToWorldX(l: Layout, sx: number): number {
  'worklet';
  return (sx - l.boardX) / l.scale;
}

export function screenToWorldY(l: Layout, sy: number): number {
  'worklet';
  return (sy - l.boardY) / l.scale;
}
