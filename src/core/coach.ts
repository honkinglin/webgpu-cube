import {
  B, COLOR_NAMES, CubeState, D, F, L, R, U, WHITE, YELLOW,
  isRotation, pieceKind, rotateFace, type Cubie, type Move, type Vec3,
} from "./cube";
import { msg, t } from "../i18n/t";
import { ALG_4, hint4, left4, stage4 } from "./coach4";
import { ALG_5, hint5, left5, stage5 } from "./coach5";
import { moveToToken, parseAlg, parseToken, tokenize } from "./notation";

/**
 * 教练：看懂当前这颗魔方，按教程里的层先法给出“下一步”。
 *
 * 它不追求最少步数，只用课程里教过的公式，让学习者能跟着做、看得懂。
 * 每次只规划一小步，做完再从新状态重新判断，所以中途转错也没关系。
 */

export interface Stage { id: string; name: string; lesson: string }

export const STAGES_3: Stage[] = [
  { id: "daisy", name: msg("小花"), lesson: "3x3/daisy" },
  { id: "cross", name: msg("白色十字"), lesson: "3x3/cross" },
  { id: "corners", name: msg("底层角块"), lesson: "3x3/corners" },
  { id: "middle", name: msg("中层棱块"), lesson: "3x3/middle" },
  { id: "ycross", name: msg("黄色十字"), lesson: "3x3/yellow-cross" },
  { id: "yface", name: msg("黄色顶面"), lesson: "3x3/yellow-face" },
  { id: "tcorners", name: msg("顶层角块"), lesson: "3x3/top-corners" },
  { id: "tedges", name: msg("顶层棱块"), lesson: "3x3/top-edges" },
];
/** 四阶先拼成三阶的样子，后面的步骤完全一样 */
export const STAGES_4: Stage[] = [
  { id: "centers", name: msg("六个中心"), lesson: "4x4/centers" },
  { id: "edges", name: msg("棱块配对"), lesson: "4x4/edges" },
  ...STAGES_3,
];
/** 五阶也一样，特殊情况出在配棱的最后 */
export const STAGES_5: Stage[] = [
  { id: "centers", name: msg("六个中心"), lesson: "5x5/centers" },
  { id: "edges", name: msg("棱块配对"), lesson: "5x5/edges" },
  ...STAGES_3,
];
export const STAGES_2: Stage[] = [
  { id: "corners", name: msg("白色底层"), lesson: "2x2/first-layer" },
  { id: "yface", name: msg("黄色顶面"), lesson: "2x2/yellow-face" },
  { id: "tcorners", name: msg("顶层角块"), lesson: "2x2/top-corners" },
];

export type Hint =
  | { done: true }
  | {
      done: false;
      /** 阶段在 stagesFor(n) 里的下标 */
      stage: number;
      /** 用函数是为了切换语言后能立即换成新语言 */
      title: () => string;
      why: () => string;
      tokens: string[];
      /** 这一步要关注的小块（home 坐标） */
      focus: Vec3[];
      /** 这一步对应的课和阶段默认的不一样时才有 */
      lesson?: string;
    };

export const ALG = {
  trigger: "R U R' U'",
  midRight: "U R U' R' U' F' U F",
  midLeft: "U' L' U L U F U' F'",
  yellowCross: "F R U R' U' F'",
  sune: "R U R' U R U2 R'",
  corners: "R' F R' B2 R F' R' B2 R2",
  edges: "R U' R U R U R U' R' U' R2",
} as const;

export const stagesFor = (n: number) => (n === 2 ? STAGES_2 : n === 3 ? STAGES_3 : n === 4 ? STAGES_4 : n === 5 ? STAGES_5 : []);

/** 每个世界方向“应该”是什么颜色。三阶由中心块决定，二阶由已拼好的角推断。 */
type Colors = number[];

class Ctx {
  constructor(readonly s: CubeState, readonly colors: Colors) {}
  static readonly cache = new Map<string, ReturnType<typeof parseAlg>>();

  after(alg: string): Ctx {
    const key = `${this.s.n}:${alg}`;
    let moves = Ctx.cache.get(key);
    if (!moves) Ctx.cache.set(key, (moves = parseAlg(alg, this.s.n)));
    const s = this.s.clone();
    let colors = this.colors;
    for (const m of moves) {
      s.apply(m);
      if (isRotation(m, s.n)) {
        const next: Colors = [];
        colors.forEach((c, face) => (next[rotateFace(face, m.axis, m.turns)] = c));
        colors = next;
      }
    }
    return new Ctx(s, colors);
  }

  solved(q: Cubie) {
    return this.s.stickers(q).every((t) => this.colors[t.face] === t.color);
  }
  /** 某颜色贴纸当前朝哪个面 */
  faceOfColor(q: Cubie, color: number) {
    return this.s.stickers(q).find((t) => t.color === color)!.face;
  }
  /** 小块的目标位置所在的面 */
  targetFaces(q: Cubie) {
    return this.s.stickers(q).map((t) => this.colors.indexOf(t.color));
  }
  has(q: Cubie, color: number) {
    return this.s.stickers(q).some((t) => t.color === color);
  }
  faces(q: Cubie) {
    return this.s.stickers(q).map((t) => t.face);
  }
  pieces(kind: number) {
    return this.s.cubies.filter((q) => pieceKind(this.s.n, q.home) === kind);
  }
  get edges() { return this.pieces(2); }
  get corners() { return this.pieces(3); }
}

const TURN = (face: string, k: number) => ["", face, `${face}2`, `${face}'`][k];
const ORDER = [0, 1, 3, 2];
const join = (...parts: string[]) => parts.filter(Boolean).join(" ");
const cost = (alg: string) => tokenize(alg).length;
/** 小块的叫法，例如“白绿” */
export const pieceName = (colors: number[]) => colors.map((c) => t(COLOR_NAMES[c])).reduce((a, b) => t("{a}{b}", { a, b }));
const nameOf = (ctx: Ctx, q: Cubie) => pieceName(ctx.s.stickers(q).map((x) => x.color));

/** 从白底标准朝向推出六面配色，再绕竖轴转 j 次 */
function whiteDown(j: number): Colors {
  // z2：白绿朝向变成 黄上、白下、绿前、红左、橙右
  let c: Colors = [];
  c[R] = L; c[L] = R; c[U] = YELLOW; c[D] = WHITE; c[F] = F; c[B] = B;
  for (let i = 0; i < j; i++) {
    const next: Colors = [];
    c.forEach((color, face) => (next[rotateFace(face, 1, -1)] = color));
    c = next;
  }
  return c;
}

const WHOLE = ["", "z2", "x", "x'", "z", "z'"];

/** 确认朝向：返回上下文，以及需要先做的整体旋转 */
function orient(s: CubeState): { ctx: Ctx; pre: string } {
  if (s.n % 2) {
    const mid = (s.n - 1) / 2;
    const colors: Colors = [];
    for (let f = 0; f < 6; f++) {
      const p: Vec3 = [mid, mid, mid];
      p[f >> 1] = f & 1 ? 0 : s.n - 1;
      colors[f] = s.colorAt(p, f);
    }
    const base = new Ctx(s, colors);
    const pre = WHOLE.find((r) => base.after(r).colors[D] === WHITE)!;
    return { ctx: base.after(pre), pre };
  }
  // 二阶没有中心：找一个朝向，让尽可能多的白角在底面互相对得上
  let best: { ctx: Ctx; pre: string; score: number } | undefined;
  for (const pre of WHOLE) {
    const t = s.clone().applyAll(parseAlg(pre, s.n));
    for (let j = 0; j < 4; j++) {
      const ctx = new Ctx(t, whiteDown(j));
      const placed = ctx.corners.filter((q) => ctx.has(q, WHITE) && ctx.solved(q)).length;
      if (placed > (best?.score ?? 0)) best = { ctx, pre, score: placed };
    }
    if (best && pre === "") break; // 已经有白角在底面，就不折腾学习者重新拿魔方
  }
  return best!;
}

// —— 各阶段完成条件 ——
const isWhiteEdge = (c: Ctx, q: Cubie) => c.has(q, WHITE);
const petal = (c: Ctx, q: Cubie) => c.faceOfColor(q, WHITE) === U;
const flower = (c: Ctx) => c.edges.filter((q) => isWhiteEdge(c, q)).every((q) => petal(c, q) || c.solved(q));
const cross = (c: Ctx) => c.edges.filter((q) => isWhiteEdge(c, q)).every((q) => c.solved(q));
const firstLayer = (c: Ctx) => cross(c) && c.corners.filter((q) => c.has(q, WHITE)).every((q) => c.solved(q));
const twoLayers = (c: Ctx) => firstLayer(c) && c.edges.every((q) => c.has(q, YELLOW) || c.solved(q));
const yellowUp = (c: Ctx, qs: Cubie[]) => qs.filter((q) => c.has(q, YELLOW)).every((q) => c.faceOfColor(q, YELLOW) === U);
const yellowCross = (c: Ctx) => twoLayers(c) && yellowUp(c, c.edges);
const yellowFace = (c: Ctx) => yellowCross(c) && yellowUp(c, c.corners);
const upToAuf = (test: (c: Ctx) => boolean) => (c: Ctx) => ORDER.some((k) => test(c.after(TURN("U", k))));
const topCorners = (c: Ctx) => yellowFace(c) && upToAuf((x) => x.corners.every((q) => x.solved(q)))(c);
const allSolved = (c: Ctx) => c.s.isSolved();

/** 在“转顶层 + 固定公式”里找最短组合，返回第一段的顶层调整量和总共要做几遍 */
function repeatAlg(ctx: Ctx, alg: string, goal: (c: Ctx) => boolean, limit = 4) {
  let layer = [{ ctx, first: -1 }];
  for (let depth = 1; depth <= limit; depth++) {
    const next: typeof layer = [];
    for (const node of layer)
      for (const k of ORDER) {
        const c = node.ctx.after(join(TURN("U", k), alg));
        const first = node.first < 0 ? k : node.first;
        if (goal(c)) return { auf: TURN("U", first), times: depth };
        next.push({ ctx: c, first });
      }
    layer = next;
  }
  throw new Error("教练在当前状态下找不到解法");
}

// —— 小花：对四个白棱做广度优先搜索 ——
const DAISY_MOVES = [R, L, U, F, B].flatMap((face) =>
  [1, 2, 3].map((k) => ({ face, k, token: TURN("RLUDFB"[face], k) })));

function daisyStep(ctx: Ctx, full: boolean): { tokens: string[]; target: Cubie } {
  const whites = ctx.edges.filter((q) => isWhiteEdge(ctx, q));
  const others = whites.map((q) => ctx.s.stickers(q).find((t) => t.color !== WHITE)!.color);
  const start = whites.map((q, i) => ctx.faceOfColor(q, WHITE) * 6 + ctx.faceOfColor(q, others[i]));
  const done = (id: number, i: number) => {
    const w = Math.floor(id / 6), o = id % 6;
    return w === U || (!full && w === D && ctx.colors[o] === others[i]);
  };
  const count = (st: number[]) => st.filter(done).length;
  const want = count(start) + 1;
  const seen = new Set([start.join()]);
  let layer = [{ st: start, path: [] as string[], face: -1 }];
  while (layer.length) {
    const next: typeof layer = [];
    for (const node of layer)
      for (const m of DAISY_MOVES) {
        if (m.face === node.face) continue;
        const axis = (m.face >> 1) as 0 | 1 | 2;
        const turns = m.face & 1 ? m.k : -m.k;
        const st = node.st.map((id) => {
          const w = Math.floor(id / 6), o = id % 6;
          return w === m.face || o === m.face ? rotateFace(w, axis, turns) * 6 + rotateFace(o, axis, turns) : id;
        });
        const key = st.join();
        if (seen.has(key)) continue;
        seen.add(key);
        const path = [...node.path, m.token];
        if (count(st) >= want) {
          const target = whites.find((_, i) => !done(start[i], i) && done(st[i], i))!;
          return { tokens: path, target };
        }
        next.push({ st, path, face: m.face });
      }
    layer = next;
  }
  throw new Error("小花搜索失败");
}

function cornerStep(ctx: Ctx) {
  const whites = ctx.corners.filter((q) => ctx.has(q, WHITE) && !ctx.solved(q));
  const at = (c: Ctx, home: Vec3) => c.s.cubies.find((q) => q.home === home)!;
  const inFR = (faces: number[]) => faces.includes(R) && faces.includes(F);
  let best: { alg: string; q: Cubie; times: number } | undefined;
  for (const q of whites) {
    if (!ctx.faces(q).includes(U)) continue;
    for (const j of ORDER) {
      const turned = ctx.after(TURN("y", j));
      if (!inFR(turned.targetFaces(at(turned, q.home)))) continue;
      for (const k of ORDER) {
        const above = turned.after(TURN("U", k));
        if (!inFR(above.faces(at(above, q.home)))) continue;
        let c = above;
        for (let times = 1; times <= 5; times++) {
          c = c.after(ALG.trigger);
          if (!c.solved(at(c, q.home))) continue;
          const alg = join(TURN("y", j), TURN("U", k), ...Array(times).fill(ALG.trigger));
          if (!best || cost(alg) < cost(best.alg)) best = { alg, q, times };
          break;
        }
      }
    }
  }
  if (best) return best;
  // 剩下的白角都卡在底层：先挑一个顶出来
  for (const j of ORDER) {
    const c = ctx.after(TURN("y", j));
    const q = whites.find((w) => inFR(c.faces(at(c, w.home))));
    if (q) return { alg: join(TURN("y", j), ALG.trigger), q, times: 0 };
  }
  throw new Error("找不到白角");
}

function middleStep(ctx: Ctx) {
  const at = (c: Ctx, home: Vec3) => c.s.cubies.find((q) => q.home === home)!;
  const todo = ctx.edges.filter((q) => !ctx.has(q, YELLOW) && !ctx.solved(q));
  let best: { alg: string; q: Cubie; side: string } | undefined;
  for (const q of todo) {
    if (!ctx.faces(q).includes(U)) continue;
    for (const j of ORDER) for (const k of ORDER) {
      const pre = join(TURN("y", j), TURN("U", k));
      const c = ctx.after(pre);
      const p = at(c, q.home);
      const front = c.s.stickers(p).find((t) => t.face === F);
      if (!front || front.color !== c.colors[F]) continue;
      const right = c.targetFaces(p).includes(R);
      const alg = join(pre, right ? ALG.midRight : ALG.midLeft);
      if (!best || cost(alg) < cost(best.alg)) best = { alg, q, side: right ? msg("右") : msg("左") };
    }
  }
  if (best) return best;
  for (const j of ORDER) {
    const c = ctx.after(TURN("y", j));
    const q = todo.find((e) => { const f = c.faces(at(c, e.home)); return f.includes(R) && f.includes(F); });
    if (q) return { alg: join(TURN("y", j), ALG.midRight), q, side: "" };
  }
  throw new Error("找不到中层棱块");
}

/**
 * 四阶换算成三阶后才会出现的两种局面，三阶的公式解不开：
 * flip 是顶面黄棱翻了奇数组，swap 是只剩棱的位置不对而且差一次对调。
 */
export function parityOf(s: CubeState): "flip" | "swap" | null {
  const { ctx, pre } = orient(s);
  if (pre || !twoLayers(ctx)) return null;
  if (ctx.edges.filter((q) => ctx.has(q, YELLOW) && ctx.faceOfColor(q, YELLOW) === U).length % 2) return "flip";
  if (!topCorners(ctx)) return null;
  // 角块对齐后，数一数顶层棱块要对调几次
  const c = ORDER.map((k) => ctx.after(TURN("U", k))).find((x) => x.corners.every((q) => x.solved(q)))!;
  const goal = new Map(c.edges.filter((q) => c.has(q, YELLOW)).map((q) => [c.faces(q).find((f) => f !== U)!, c.targetFaces(q).find((f) => f !== U)!]));
  let swaps = 0;
  const seen = new Set<number>();
  for (const f of goal.keys()) for (let at = f, n = 0; !seen.has(at); at = goal.get(at)!, n++) { seen.add(at); if (n) swaps++; }
  return swaps % 2 ? "swap" : null;
}

/** 二阶的三个阶段，对应三阶的哪几步。做法相同，跟转课和毕业关统一用三阶的编号 */
const STEPS_2 = [2, 5, 6];
export const stepsFor = (n: number) => (n === 2 ? STEPS_2 : stagesFor(n).map((_, i) => i));
/** 四阶和五阶前面多了中心和棱两步，之后的编号比三阶大 2 */
export const baseStep = (n: number) => (n > 3 ? 2 : 0);

/** 当前做到第几步。二阶用三阶的编号，四阶用自己的；全部复原时比最后一步大 1 */
export function stageOf(s: CubeState, fullFlower = false): number {
  if (s.n === 4) return stage4(s);
  if (s.n === 5) return stage5(s);
  const h = nextHint(s, fullFlower);
  return h.done ? STAGES_3.length : stepsFor(s.n)[h.stage];
}

/** 最后四步各自反复使用的公式和完成条件 */
const TOP_STAGES: Record<number, { alg: string; goal: (c: Ctx) => boolean }> = {
  4: { alg: ALG.yellowCross, goal: yellowCross },
  5: { alg: ALG.sune, goal: yellowFace },
  6: { alg: ALG.corners, goal: topCorners },
  7: { alg: ALG.edges, goal: upToAuf(allSolved) },
};
/** 每一步会用到的公式 */
export const stageAlgs = (stage: number, n = 3): string[] =>
  n === 4 ? (stage === 0 ? [] : stage === 1 ? [ALG_4.pair] : [...stageAlgs(stage - 2), ...(stage === 6 ? [ALG_4.flip] : stage === 9 ? [ALG_4.swap] : [])])
  : n === 5 ? (stage === 0 ? [] : stage === 1 ? [ALG_5.pair, ALG_5.parity] : stageAlgs(stage - 2))
  : stage === 2 ? [ALG.trigger] : stage === 3 ? [ALG.midRight, ALG.midLeft] : TOP_STAGES[stage] ? [TOP_STAGES[stage].alg] : [];

/**
 * 某一步还差多少：前四个阶段是没放好的块数（小花要求四瓣都朝上），
 * 之后的阶段是公式还要做几遍。公式做到一半时没有意义，要用做之前的状态来算。
 * 四阶先数中心和棱组，遇到特有的两种局面时返回 -1。
 */
export function remaining(s: CubeState, stage: number): number {
  if (s.n === 4) return left4(s, stage);
  if (s.n === 5) return left5(s, stage);
  const { ctx } = orient(s);
  const top = TOP_STAGES[stage];
  if (top) return top.goal(ctx) ? 0 : repeatAlg(ctx, top.alg, top.goal).times;
  if (stage === 3) return ctx.edges.filter((q) => !ctx.has(q, YELLOW) && !ctx.solved(q)).length;
  const pieces = (stage < 2 ? ctx.edges : ctx.corners).filter((q) => ctx.has(q, WHITE));
  return pieces.filter((q) => !(stage === 0 ? petal(ctx, q) : ctx.solved(q))).length;
}

/**
 * 学习者转了一步之后，公式推进到哪里。转错返回 null。
 * U2 只转了一半时，把这一格换成剩下的部分。
 */
export function follow(tokens: string[], cursor: number, move: Move, n: number): { tokens: string[]; cursor: number } | null {
  if (n > 3) return followWide(tokens, cursor, move, n);
  const want = parseToken(tokens[cursor], n);
  if (want.axis !== move.axis || want.from !== move.from || want.to !== move.to) return null;
  const rest = (((want.turns - move.turns) % 4) + 4) % 4;
  if (!rest) return { tokens, cursor: cursor + 1 };
  const next = [...tokens];
  next[cursor] = moveToToken({ ...want, turns: rest }, n);
  return { tokens: next, cursor };
}

/**
 * 四阶以上：同一方向上的几层互不影响，先转哪层都算对；
 * 宽层也可以拆开，比如 Rw 先转 R 再转 2R，拖动魔方时只能这样转。
 */
function followWide(tokens: string[], cursor: number, move: Move, n: number, strict = false) {
  for (let i = cursor; i < tokens.length; i++) {
    const want = parseToken(tokens[i], n);
    if (want.axis !== move.axis) return null;
    const whole = want.from === move.from && want.to === move.to;
    if (!whole && (isRotation(want, n) || move.from < want.from || move.to > want.to)) {
      if (isRotation(want, n) || isRotation(move, n)) return null;
      continue;
    }
    const rest = (((want.turns - move.turns) % 4) + 4) % 4;
    if (strict && rest && Math.abs(want.turns) !== 2) return null;
    const others = [...tokens.slice(cursor, i), ...tokens.slice(i + 1)];
    const token = (m: Move) => moveToToken(m, n);
    if (whole) return rest
      ? { tokens: [...tokens.slice(0, cursor), token({ ...want, turns: rest }), ...others], cursor }
      : { tokens: [...tokens.slice(0, cursor), tokens[i], ...others], cursor: cursor + 1 };
    const left = [
      ...(rest ? [token({ ...move, turns: rest })] : []),
      ...(move.from > want.from ? [token({ ...want, to: move.from - 1 })] : []),
      ...(move.to < want.to ? [token({ ...want, from: move.to + 1 })] : []),
    ];
    return { tokens: [...tokens.slice(0, cursor), token(move), ...left, ...others], cursor: cursor + 1 };
  }
  return null;
}

/** 同 follow，但只有半圈可以分两下转；90° 的转反了算转错 */
export function followStrict(tokens: string[], cursor: number, move: Move, n: number) {
  if (n > 3) return followWide(tokens, cursor, move, n, true);
  const next = follow(tokens, cursor, move, n);
  return next && next.cursor === cursor && Math.abs(parseToken(tokens[cursor], n).turns) !== 2 ? null : next;
}

/** 从 tokens 开头开始，已经转过的 moves 走到了哪里；对不上或已经做完时返回 null */
export function followAll(tokens: string[], moves: Move[], n: number): { tokens: string[]; cursor: number } | null {
  let at = { tokens, cursor: 0 };
  for (const m of moves) {
    const next = at.cursor < at.tokens.length ? followStrict(at.tokens, at.cursor, m, n) : null;
    if (!next) return null;
    at = next;
  }
  return at.cursor < at.tokens.length ? at : null;
}

/**
 * fullFlower：小花必须四瓣都朝上。平时如果白棱已经直接落在底面的正确位置就不再折腾它，
 * 但在专门学小花的课里，学习者看到的花要是完整的。
 */
export function nextHint(s: CubeState, fullFlower = false): Hint {
  if (s.n === 4) return hint4(s);
  if (s.n === 5) return hint5(s);
  if (s.isSolved()) return { done: true };
  const stages = stagesFor(s.n);
  if (!stages.length) throw new Error(`教练暂不支持 ${s.n} 阶`);
  const { ctx, pre } = orient(s);
  const hint = (id: string, title: () => string, why: () => string, alg: string, focus: Cubie[] = []): Hint => ({
    done: false, stage: stages.findIndex((x) => x.id === id), title, why,
    tokens: tokenize(alg), focus: focus.map((q) => q.home),
  });

  if (pre) {
    const first = s.n === 3 && !cross(ctx) ? "daisy" : "corners";
    return hint(first, () => t("先把白色放到底面"), () => s.n === 3
      ? t("接下来一直让白色中心朝下、黄色中心朝上。整个魔方翻过去就行，各层都不用动。")
      : t("二阶没有中心块，我们选一个白色角块当基准，把它的白色转到底面。"), pre);
  }

  const wantFlower = s.n === 3 && fullFlower && remaining(s, 0) > 0;
  if (wantFlower || (s.n === 3 && !cross(ctx))) {
    if (wantFlower || !flower(ctx)) {
      const { tokens, target } = daisyStep(ctx, fullFlower);
      return hint("daisy", () => t("把{piece}棱块送到顶面", { piece: nameOf(ctx, target) }),
        () => t("让白色贴纸朝上，挨着黄色中心。四块白棱都到位，就像一朵黄心白瓣的小花。"), tokens.join(" "), [target]);
    }
    let best: { alg: string; q: Cubie } | undefined;
    for (const q of ctx.edges.filter((e) => isWhiteEdge(ctx, e) && petal(ctx, e)))
      for (const k of ORDER) {
        const c = ctx.after(TURN("U", k));
        const p = c.s.cubies.find((x) => x.home === q.home)!;
        const side = c.s.stickers(p).find((t) => t.face !== U)!;
        if (c.colors[side.face] !== side.color) continue;
        const alg = join(TURN("U", k), `${"RLUDFB"[side.face]}2`);
        if (!best || cost(alg) < cost(best.alg)) best = { alg, q };
      }
    return hint("cross", () => t("把{piece}棱块放到底面", { piece: nameOf(ctx, best!.q) }),
      () => t("先转顶层，让花瓣侧面的颜色和侧面中心对上，再把那一面转半圈，白色就到底面了。"), best!.alg, [best!.q]);
  }

  if (!firstLayer(ctx)) {
    const { alg, q, times } = cornerStep(ctx);
    return times
      ? hint("corners", () => t("把{piece}角块放进底层", { piece: nameOf(ctx, q) }),
        () => t("让角块停在它目标位置的正上方（右前方），重复右手公式 {alg}，直到归位。这次要做 {n} 遍。", { alg: ALG.trigger, n: times }), alg, [q])
      : hint("corners", () => t("把{piece}角块顶出来", { piece: nameOf(ctx, q) }),
        () => t("它在底层，但位置或方向不对。做一遍右手公式把它换到顶层，再重新放。"), alg, [q]);
  }
  if (!twoLayers(ctx)) {
    const { alg, q, side } = middleStep(ctx);
    return side
      ? hint("middle", () => t("把{piece}棱块插进中层", { piece: nameOf(ctx, q) }),
        () => t("棱块侧面颜色已和前面中心对上，它要去{side}边：先让它向反方向躲开，再连角带棱一起放回去。", { side: t(side) }), alg, [q])
      : hint("middle", () => t("把{piece}棱块换出来", { piece: nameOf(ctx, q) }),
        () => t("它在中层，但位置或方向不对。对着它做一遍插入公式，它就会跑到顶层。"), alg, [q]);
  }
  if (!yellowCross(ctx)) {
    const up = ctx.edges.filter((q) => ctx.has(q, YELLOW) && ctx.faceOfColor(q, YELLOW) === U).length;
    const { auf, times } = repeatAlg(ctx, ALG.yellowCross, yellowCross);
    return hint("ycross", () => t("拼出黄色十字"),
      () => t("{now}不用管角块，做这条公式，每做一遍都会更接近十字。{rest}", {
        now: up === 0 ? t("顶面现在是一个黄点。") : t("顶面现在是两块黄棱。"),
        rest: times > 1 ? t("还需要 {n} 遍。", { n: times }) : t("做完就是十字。"),
      }),
      join(auf, ALG.yellowCross), ctx.edges.filter((q) => ctx.has(q, YELLOW)));
  }
  if (!yellowFace(ctx)) {
    const { auf, times } = repeatAlg(ctx, ALG.sune, yellowFace);
    return hint("yface", () => t("把顶面全部变黄"),
      () => times > 1
        ? t("这条公式只翻顶层角块。摆好位置后做一遍，再重新观察，还需要 {n} 遍。", { n: times })
        : t("这条公式只翻顶层角块。摆好位置后做一遍，顶面就全黄了。"),
      join(auf, ALG.sune), ctx.corners.filter((q) => ctx.has(q, YELLOW)));
  }
  const last = s.n === 3 ? "tedges" : "tcorners";
  const finish = ORDER.find((k) => k && allSolved(ctx.after(TURN("U", k))));
  if (finish) return hint(last, () => t("最后转一下顶层"), () => t("所有小块都排好了，把顶层转正就复原了。"), TURN("U", finish));
  if (!topCorners(ctx)) {
    const { auf, times } = repeatAlg(ctx, ALG.corners, topCorners);
    return hint("tcorners", () => t("给顶层角块换位"),
      () => times > 1
        ? t("在侧面找一对颜色相同的角（像一双眼睛），有的话放到背面。这条公式会轮换另外三个角。没有眼睛就任选一面先做一遍，一共 {n} 遍。", { n: times })
        : t("在侧面找一对颜色相同的角（像一双眼睛），有的话放到背面。这条公式会轮换另外三个角。做一遍就好。"),
      join(auf, ALG.corners), ctx.corners.filter((q) => ctx.has(q, YELLOW)));
  }
  const { auf, times } = repeatAlg(ctx, ALG.edges, upToAuf(allSolved));
  return hint("tedges", () => t("给顶层棱块换位"),
    () => times > 1
      ? t("把已经拼好的那一侧放到背面，这条公式会轮换另外三块棱。现在没有拼好的侧面，先做一遍就会出现，一共要两遍。")
      : t("把已经拼好的那一侧放到背面，这条公式会轮换另外三块棱。做一遍就好。"),
    join(auf, ALG.edges), ctx.edges.filter((q) => ctx.has(q, YELLOW)));
}
