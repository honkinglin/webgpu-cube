import { B, CubeState, F, L, R, WHITE, pieceKind, rotateFace, type Axis } from "./cube";

/**
 * 白色十字的最短做法。
 *
 * 只看四条白棱，一共十九万种样子，从拼好的往外搜一遍，记下每种离拼好几步。
 * 面用中心的颜色来称呼，所以魔方怎么拿都一样。半圈算一步。
 */
const SIDES = [R, L, F, B];
/** 一条棱的位置和朝向：白色在哪一面，另一种颜色在哪一面 */
const SLOTS: [number, number][] = [];
for (let w = 0; w < 6; w++) for (let o = 0; o < 6; o++) if (w >> 1 !== o >> 1) SLOTS.push([w, o]);
const slotOf = (w: number, o: number) => SLOTS.findIndex((x) => x[0] === w && x[1] === o);

interface Turn { face: number; amount: number; to: number[] }
const TURNS: Turn[] = [0, 1, 2, 3, 4, 5].flatMap((face) => [1, 2, 3].map((amount) => {
  const spin = (f: number) => rotateFace(f, (face >> 1) as Axis, face & 1 ? amount : -amount);
  return { face, amount, to: SLOTS.map(([w, o]) => (w === face || o === face ? slotOf(spin(w), spin(o)) : slotOf(w, o))) };
}));
const index = (e: number[]) => ((e[0] * 24 + e[1]) * 24 + e[2]) * 24 + e[3];
const unpack = (i: number) => [Math.floor(i / 13824), Math.floor(i / 576) % 24, Math.floor(i / 24) % 24, i % 24];

let table: Int8Array | null = null;
function depths(): Int8Array {
  if (table) return table;
  const out = new Int8Array(24 ** 4).fill(-1);
  let layer = [index(SIDES.map((c) => slotOf(WHITE, c)))];
  out[layer[0]] = 0;
  for (let d = 1; layer.length; d++) {
    const next: number[] = [];
    for (const i of layer) {
      const [a, b, c, e] = unpack(i);
      for (const { to } of TURNS) {
        const j = ((to[a] * 24 + to[b]) * 24 + to[c]) * 24 + to[e];
        if (out[j] < 0) { out[j] = d; next.push(j); }
      }
    }
    layer = next;
  }
  return (table = out);
}

function read(s: CubeState): { edges: number[]; center: number[] } {
  const center: number[] = [], edges: number[] = [];
  for (const q of s.cubies) if (pieceKind(3, q.home) === 1) for (const x of s.stickers(q)) center[x.face] = x.color;
  for (const q of s.cubies) {
    if (pieceKind(3, q.home) !== 2 || !s.hasSticker(q, WHITE)) continue;
    const [a, b] = s.stickers(q), [w, o] = a.color === WHITE ? [a, b] : [b, a];
    edges[SIDES.indexOf(o.color)] = slotOf(center[w.face], center[o.face]);
  }
  return { edges, center };
}

/** 离拼好白色十字最少几步，最多八步 */
export const crossDepth = (s: CubeState) => depths()[index(read(s).edges)];

/** 一种最短做法，按现在的拿法写成记号 */
export function solveCross(s: CubeState): string[] {
  const far = depths(), { center } = read(s), out: string[] = [];
  let { edges } = read(s);
  for (let d = far[index(edges)]; d > 0; d--) {
    const turn = TURNS.find(({ to }) => far[index(edges.map((e) => to[e]))] === d - 1)!;
    edges = edges.map((e) => turn.to[e]);
    out.push("RLUDFB"[center.indexOf(turn.face)] + ["", "", "2", "'"][turn.amount]);
  }
  return out;
}
