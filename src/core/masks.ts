import { YELLOW, WHITE, pieceKind, type CubeState, type Cubie } from "./cube";

/** 教学遮罩：返回 true 的贴纸正常显示，其余变灰，让学习者只看该看的 */
export type MaskName = "all" | "whiteEdges" | "firstLayer" | "twoLayers" | "yellowEdges" | "yellow" | "centers" | "centersEdges" | "whiteCorners" | "edges" | "corners";

const has = (s: CubeState, q: Cubie, color: number) => s.hasSticker(q, color);

export const MASKS: Record<MaskName, (s: CubeState, q: Cubie, color: number) => boolean> = {
  all: () => true,
  whiteEdges: (s, q) => pieceKind(s.n, q.home) === 1 || (pieceKind(s.n, q.home) === 2 && has(s, q, WHITE)),
  firstLayer: (s, q) => pieceKind(s.n, q.home) === 1 || has(s, q, WHITE),
  whiteCorners: (s, q) => pieceKind(s.n, q.home) === 3 && has(s, q, WHITE),
  twoLayers: (s, q) => pieceKind(s.n, q.home) === 1 || !has(s, q, YELLOW),
  yellowEdges: (s, q, color) => !has(s, q, YELLOW) || (color === YELLOW && pieceKind(s.n, q.home) < 3),
  yellow: (s, q, color) => !has(s, q, YELLOW) || color === YELLOW,
  centers: (s, q) => pieceKind(s.n, q.home) === 1,
  edges: (s, q) => pieceKind(s.n, q.home) === 2,
  corners: (s, q) => pieceKind(s.n, q.home) === 3,
  centersEdges: (s, q) => pieceKind(s.n, q.home) < 3,
};
