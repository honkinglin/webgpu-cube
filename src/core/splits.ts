import { CubeState, isRotation, pieceKind, type Move } from "./cube";

/**
 * 复原后回头看整个过程，把用时分到每一步。
 *
 * 认两种拼法：pairs 是提速的角棱一起放，layers 是入门课教的先角后棱。
 * 从哪种颜色的底开始都行。别的拼法分不出来，返回 null，不硬凑。
 */
export type Way = "pairs" | "layers";
/** 每一步 [看, 转]，毫秒。碰巧已经好了的是 null */
export interface Splits { way: Way; steps: ([number, number] | null)[] }
/** 每一下转动，和转完时的用时 */
export type Timed = [Move, number];

/** 每一步做完时的分数，见 score */
const GOALS: Record<Way, number[]> = { pairs: [1, 2, 3, 4, 5, 7, 9], layers: [1, 5, 9, 11, 13] };

/** 以某种颜色作底时拼到了哪里 */
interface Progress { cross: boolean; corners: number; edges: number; pairs: number; top: number }

/** 六种颜色各作底一次。颜色 c 的对面是 c ^ 1 */
function look(s: CubeState): { center: number[]; by: Progress[] } {
  const center: number[] = [], parts: { kind: number; at: [number, number][]; home: boolean }[] = [];
  for (const q of s.cubies) {
    const kind = pieceKind(3, q.home), at = s.stickers(q).map((x): [number, number] => [x.face, x.color]);
    if (kind === 1) center[at[0][0]] = at[0][1];
    else if (kind) parts.push({ kind, at, home: false });
  }
  for (const p of parts) p.home = p.at.every(([face, color]) => center[face] === color);
  const has = (p: (typeof parts)[number], c: number) => p.at.some((x) => x[1] === c);
  const by = [0, 1, 2, 3, 4, 5].map((c): Progress => {
    const o = c ^ 1, bottom = parts.filter((p) => has(p, c)), side = parts.filter((p) => p.kind === 2 && !has(p, c) && !has(p, o));
    const cross = bottom.every((p) => p.kind === 3 || p.home);
    const corners = bottom.filter((p) => p.kind === 3 && p.home), edges = side.filter((p) => p.home);
    const pairs = edges.filter((e) => corners.some((k) => e.at.every(([, color]) => has(k, color)))).length;
    return { cross, corners: corners.length, edges: edges.length, pairs, top: cross && pairs === 4 ? topOf(parts.filter((p) => has(p, o)), center, o) : 0 };
  });
  return { center, by };
}

/** 顶层：0 还没有十字，1 有十字，2 同色，3 角也对了，4 复原 */
function topOf(top: { kind: number; at: [number, number][]; home: boolean }[], center: number[], o: number): number {
  const up = (p: (typeof top)[number]) => p.at.some(([face, color]) => color === o && center[face] === o);
  if (!top.every((p) => p.kind === 3 || up(p))) return 0;
  if (!top.every(up)) return 1;
  // 每一侧的两个角颜色相同，就是只差把顶层转正
  const sides: number[][] = [];
  for (const p of top) if (p.kind === 3) for (const [face, color] of p.at) if (color !== o) (sides[face] ??= []).push(color);
  if (!sides.every((x) => x[0] === x[1])) return 2;
  return top.every((p) => p.home) ? 4 : 3;
}

function score(p: Progress, way: Way): number {
  if (!p.cross) return 0;
  if (way === "pairs") return p.pairs < 4 ? 1 + p.pairs : 5 + p.top;
  return p.corners < 4 ? 1 + p.corners : p.edges < 4 ? 5 + p.edges : 9 + p.top;
}

export function splitSolve(start: CubeState, log: Timed[]): Splits | null {
  if (start.n !== 3 || !log.length) return null;
  const s = start.clone();
  const frames = [{ at: 0, turned: -1, by: look(s).by }];
  for (const [move, at] of log) {
    // 转的是哪种颜色中心的那一层；换拿法算 6，中层和两层一起转算 -1
    const outer = move.from === move.to && (move.from === 0 || move.from === 2);
    const before = outer ? look(s).center[move.axis * 2 + (move.from === 0 ? 1 : 0)] : -1;
    s.apply(move);
    frames.push({ at, turned: isRotation(move, 3) ? 6 : before, by: look(s).by });
  }
  if (!s.isSolved()) return null;

  const first = (test: (p: Progress) => boolean, c: number) => frames.findIndex((f) => test(f.by[c]));
  // 最早拼完前两层的那种颜色，就是底面
  const base = [0, 1, 2, 3, 4, 5].map((c) => ({ c, two: first((p) => p.cross && p.pairs === 4, c), cross: first((p) => p.cross, c) }))
    .reduce((a, b) => (b.two < a.two || (b.two === a.two && b.cross < a.cross) ? b : a));
  const from = frames[base.cross].by[base.c];
  // 十字拼好时别的已经好了一大半，说明不是先拼十字的
  if (from.pairs > 1 || from.corners > 2) return null;
  // 每组至少要转三下。更快的是碰巧，比如照着打乱倒回去
  if (frames.slice(base.cross + 1, base.two + 1).filter((f) => f.turned !== 6).length < 3 * (4 - from.pairs)) return null;
  // 拼好第二组时四个角已经全好了，是先放角的；角棱一起放的这时多半只好了两个角
  const second = frames[first((p) => p.cross && p.pairs >= 2, base.c)].by[base.c];
  const way: Way = second.corners === 4 ? "layers" : "pairs";

  const goals = GOALS[way], steps: Splits["steps"] = [];
  let best = 0, began = 0, mark = 0, paused = 0, working = false;
  const pass = (at: number) => {
    // 一次做完几步时，时间算在前一步，后面的是跳过
    let own = true;
    while (steps.length < goals.length && best >= goals[steps.length]) {
      steps.push(own ? [paused, at - began - paused] : null);
      own = false;
    }
    if (!own) { began = at; paused = 0; }
  };
  best = score(frames[0].by[base.c], way);
  while (steps.length < goals.length && best >= goals[steps.length]) steps.push(null);
  for (const f of frames.slice(1)) {
    // 十字从第一下就开始做；后面每放好一块，到再次动手之前都算在看，转顶层找位置也算
    if (!working && (best === 0 || (f.turned !== 6 && f.turned !== (base.c ^ 1)))) {
      working = true;
      if (best > 0 && mark > 0) paused += f.at - mark;
    }
    const now = score(f.by[base.c], way);
    if (now > best) {
      best = now;
      pass(f.at);
      mark = f.at;
      working = false;
    }
  }
  return { way, steps };
}

/** 最该练哪一步。十字占得太多就先练十字，不然是看得最久的那一步 */
export function slowest({ steps }: Splits): { step: number; look: boolean } | null {
  const sum = (x: [number, number] | null) => (x ? x[0] + x[1] : 0);
  const total = steps.reduce((n, x) => n + sum(x), 0);
  if (sum(steps[0]) > total * 0.4) return { step: 0, look: false };
  const looks = steps.map((x) => (x ? x[0] : 0)), most = Math.max(...looks);
  return most > 0 ? { step: looks.indexOf(most), look: true } : null;
}
