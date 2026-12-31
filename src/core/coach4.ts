import {
  B, COLOR_NAMES, CubeState, D, F, L, R, U, WHITE, YELLOW,
  faceNormal, faceOf, pieceKind, type Cubie, type Vec3,
} from "./cube";
import { t } from "../i18n/t";
import { nextHint, parityOf, pieceName, remaining, STAGES_4, type Hint } from "./coach";
import { parseAlg, parseToken, tokenize } from "./notation";

/**
 * 四阶教练：降阶法。先拼六个中心，再把棱两两配对，之后换算成一颗三阶交给三阶教练。
 * 和三阶教练一样只看当前状态，每一小步都让某个进度变大，所以一定走得到头。
 */

export const ALG_4 = {
  pair: "Uw' R U R' F R' F' R Uw",
  flip: "Rw U2 x Rw U2 Rw U2 Rw' U2 Lw U2 Rw' U2 Rw U2 Rw' U2 Rw'",
  swap: "2R2 U2 2R2 Uw2 2R2 Uw2",
} as const;

const N = 4;
/** 用到时才算，只算一次：不拧四阶的人不用等 */
export const lazy = <T,>(make: () => T) => { let value: T | undefined; return () => (value ??= make()); };
type Step = Extract<Hint, { done: false }>;

// —— 把转动变成下标置换，搜索时不用搬动小块：转完之后 i 处的东西，原来在 perm[i] ——

const solved = new CubeState(N);
const slots = (kind: number) => solved.cubies.filter((q) => pieceKind(N, q.home) === kind).map((q) => q.home);
const CENTER = slots(1), WING = slots(2);
const centerFace = CENTER.map((p) => [0, 1, 2].flatMap((a) => (p[a] === 0 ? [a * 2 + 1] : p[a] === N - 1 ? [a * 2] : []))[0]);

function permTable(homes: Vec3[]) {
  const index = new Map(homes.map((p, i) => [String(p), i]));
  const cache = new Map<string, number[]>();
  const one = (token: string) => {
    let perm = cache.get(token);
    if (!perm) {
      perm = [];
      for (const q of new CubeState(N).apply(parseToken(token, N)).cubies) {
        const to = index.get(String(q.pos));
        if (to !== undefined) perm[to] = index.get(String(q.home))!;
      }
      cache.set(token, perm);
    }
    return perm;
  };
  const run = <T,>(items: T[], tokens: string[]) => tokens.reduce((now, token) => one(token).map((from) => now[from]), items);
  return { one, run };
}
const centers = permTable(CENTER), wings = permTable(WING);

/** 按位置取出小块，顺序与 homes 一致 */
function at(s: CubeState, homes: Vec3[]): Cubie[] {
  const byPos = new Map(s.cubies.map((q) => [String(q.pos), q]));
  return homes.map((p) => byPos.get(String(p))!);
}

export const TURN = (name: string, k: number) => ["", name, `${name}2`, `${name}'`][k];
export const list = (...tokens: string[]) => tokens.filter(Boolean);
export const cost = (tokens: string[]) => tokens.reduce((sum, x) => sum + ("xyz".includes(x[0]) ? 0.6 : "BD".includes(x[0]) ? 1.3 : 1), 0);

/** 从头到尾只差一次整体转动的 24 种拿法 */
export const HOLDS = ["", "x", "x'", "x2", "z", "z'"].flatMap((a) => ["", "y", "y'", "y2"].map((b) => list(a, b)));
/** 复原后的六面配色，24 种拿法各一份 */
const SCHEMES = HOLDS.map((h) => {
  const faces = centers.run(centerFace, h);
  return [0, 1, 2, 3, 4, 5].map((f) => faces[centerFace.indexOf(f)]);
});

// —— 中心 ——

const count = (colors: number[], face: number, color: number) => colors.reduce((n, c, i) => n + (c === color && centerFace[i] === face ? 1 : 0), 0);
const centersDone = (colors: number[]) => SCHEMES.some((g) => colors.every((c, i) => c === g[centerFace[i]]));

/** 送上去、转开、收回来。只会动到顶面和来源那一面 */
const SWAPS = [2, 1, 3].flatMap((k) => [
  { from: F, half: k === 2, tokens: ["Rw", TURN("U", k), "Rw'"] },
  { from: D, half: k === 2, tokens: ["Rw2", TURN("U", k), "Rw2"] },
]);
/** 拼第一个中心时没有要保护的东西，直接送上去就行 */
const LIFTS = [{ from: F, tokens: ["Rw"] }, { from: D, tokens: ["Rw2"] }];

interface CenterMove { tokens: string[]; half: boolean; lift: boolean; from: number }
function centerMoves(spin: "y" | "x", lift: boolean): CenterMove[] {
  const out: CenterMove[] = [];
  const kinds = [...SWAPS.map((m) => ({ ...m, lift: false })), ...(lift ? LIFTS.map((m) => ({ ...m, half: true, lift: true })) : [])];
  for (const j of [0, 1, 3, 2]) for (const m of kinds) for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++)
    out.push({ ...m, tokens: list(TURN(spin, j), TURN("U", b), TURN(m.from === F ? "F" : "D", a), ...m.tokens) });
  return out;
}
const firstMoves = lazy(() => centerMoves("y", true)), secondMoves = lazy(() => centerMoves("y", false)), ringMoves = lazy(() => centerMoves("x", false));

function centerHint(s: CubeState): Step {
  const pieces = at(s, CENTER);
  const colors = pieces.map((q) => s.stickers(q)[0].color);
  const step = (title: () => string, why: () => string, tokens: string[], focus: Vec3[] = []): Step => ({ done: false, stage: 0, title, why, tokens, focus });
  const hold = (test: (c: number[]) => boolean) =>
    HOLDS.filter((h) => test(centers.run(colors, h))).sort((a, b) => cost(a) - cost(b))[0];

  /** 选出最划算的一步。gain 返回这一步的收获，不合格返回 0 */
  const pick = (moves: CenterMove[], pre: string[][], gain: (before: number[], after: number[], m: CenterMove) => number) => {
    let best: { tokens: string[]; move: CenterMove; score: number } | undefined;
    for (const p of pre) for (const move of moves) {
      const tokens = [...p, ...move.tokens];
      const turned = tokens.slice(0, "xyz".includes(move.tokens[0][0]) ? p.length + 1 : p.length);
      const before = centers.run(colors, turned);
      const g = gain(before, centers.run(before, tokens.slice(turned.length)), move);
      if (g <= 0) continue;
      const score = cost(tokens) - 4 * g;
      if (!best || score < best.score) best = { tokens, move, score };
    }
    if (!best) throw new Error("中心搜索失败");
    return best;
  };
  const describe = (found: ReturnType<typeof pick>, color: number, face: number) => {
    const after = centers.run(pieces, found.tokens);
    const home = (i: number) => centers.run(pieces.map((_, k) => centerFace[k]), found.tokens)[i];
    // 找出原来不在一起、这一步被送进目标面的色块
    const same = after.map((q, i) => ({ q, from: home(i), color: s.stickers(q)[0].color, face: centerFace[i] })).filter((x) => x.face === face && x.color === color);
    const main = [0, 1, 2, 3, 4, 5].sort((a, b) => count(colors, b, color) - count(colors, a, color))[0];
    const moved = same.filter((x) => x.from !== main);
    const total = same.length, name = () => t(COLOR_NAMES[color]);
    const m = found.move, up = m.from === D ? "Rw2" : "Rw";
    return step(
      () => total === 4 ? t("拼好{color}色中心", { color: name() }) : t("把{color}色中心凑到 {n} 块", { color: name(), n: total }),
      () => m.lift
        ? t("先把{color}色块转到右边一列，再用 {up} 送到顶面。第一个中心随便转，不用担心弄乱别的。", { color: name(), up })
        : m.half
          ? t("先把{color}色块摆好，然后送上去、转开、收回来：{up} 把一条送到顶面，U2 换成另一条，最后一步收回来。拼好的中心不会散。", { color: name(), up })
          : t("先把{color}色块摆好，然后送上去、转开、收回来：{up} 送到顶面，顶面只转一格，最后一步收回来，正好换过去一块。拼好的中心不会散。", { color: name(), up }),
      found.tokens, (moved.length ? moved : same).map((x) => x.q.home));
  };

  const whole = (color: number) => [0, 1, 2, 3, 4, 5].find((f) => count(colors, f, color) === 4);
  const white = whole(WHITE);
  if (white === undefined) {
    const most = Math.max(...[0, 1, 2, 3, 4, 5].map((f) => count(colors, f, WHITE)));
    const pre = ["", "x", "x'", "x2", "z", "z'"].map((r) => list(r)).filter((r) => count(centers.run(colors, r), U, WHITE) === most);
    return describe(pick(firstMoves(), pre, (_, after) => count(after, U, WHITE) - most), WHITE, U);
  }
  if (whole(YELLOW) !== (white ^ 1)) {
    if (white !== D) return step(() => t("把白色中心翻到底面"), () => t("白色拼好了。整个魔方翻过去，接着在顶面拼对面的黄色。"), hold((c) => count(c, D, WHITE) === 4));
    const have = count(colors, U, YELLOW);
    return describe(pick(secondMoves(), [[]], (_, after) => count(after, D, WHITE) === 4 ? count(after, U, YELLOW) - have : 0), YELLOW, U);
  }
  if (white >> 1 !== R >> 1)
    return step(() => t("把白色和黄色放到左右两边"), () => t("上下两面拼好了。让它们待在左右两侧，剩下四面就都能转到眼前来拼。"), hold((c) => count(c, L, WHITE) === 4));

  // 剩下四面：选一种已经拼得最多的配色，一次只追求一个中心
  const RING = [U, F, D, B];
  const progress = (c: number[], g: number[]) => {
    const n = RING.map((f) => count(c, f, g[f]));
    return n.filter((k) => k === 4).length * 10 + Math.max(0, ...n.filter((k) => k < 4));
  };
  const schemes = SCHEMES.filter((g) => g[white] === WHITE && g[white ^ 1] === YELLOW);
  const now = Math.max(...schemes.map((g) => progress(colors, g)));
  let target = { color: 0, face: U };
  let bestScore = Infinity, bestTarget = target;
  const found = pick(ringMoves(), [[]], (before, after, m) => {
    let best = 0;
    for (const g of schemes) {
      if (progress(before, g) !== now) continue;
      if ([U, m.from].some((f) => count(before, f, g[f]) === 4)) continue;
      const next = progress(after, g);
      if (next <= now) continue;
      const gains = [U, m.from].map((f) => ({ f, gain: count(after, f, g[f]) - count(before, f, g[f]), n: count(after, f, g[f]) }));
      const sum = gains.reduce((a, x) => a + x.gain, 0);
      if (sum <= best) continue;
      best = sum;
      const face = gains.filter((x) => x.gain > 0).sort((a, b) => b.n - a.n)[0].f;
      target = { color: g[face], face };
    }
    const score = best ? cost(m.tokens) - 4 * best : Infinity;
    if (score < bestScore) { bestScore = score; bestTarget = target; }
    return best;
  });
  return describe(found, bestTarget.color, bestTarget.face);
}

// —— 配棱 ——

const mirror = (i: number) => WING.findIndex((p, j) => j !== i && p.every((v, a) => v === WING[i][a] || (v !== 0 && v !== N - 1 && WING[i][a] === N - 1 - v)));
const MATE = WING.map((_, i) => mirror(i));
const wingAt = (p: Vec3) => WING.findIndex((w) => String(w) === String(p));
/** 做配对公式之前，左前和右前这四块的位置 */
const FRONT = [wingAt([0, 1, 3]), wingAt([0, 2, 3]), wingAt([3, 1, 3]), wingAt([3, 2, 3])];

/** 做完配对公式后，FRONT 里哪两块会凑到一起 */
const JOINS = (() => {
  const from = wings.run(WING.map((_, i) => i), tokenize(ALG_4.pair));
  return FRONT.flatMap((a, i) => FRONT.flatMap((b, j) => {
    if (j <= i || MATE[a] === b) return [];
    return MATE[from.indexOf(a)] === from.indexOf(b) ? [[i, j]] : [];
  }));
})();

/** 只转外层，把任意两组棱送到左前和右前的最省转法：共 528 种摆法 */
const SETUPS = lazy(() => {
  const best = new Map<string, { from: number[]; tokens: string[]; cost: number }>([[String(FRONT), { from: FRONT, tokens: [], cost: 0 }]]);
  const turns = ["R", "L", "U", "D", "F", "B"].flatMap((f) => [1, 2, 3].map((k) => TURN(f, k)));
  let edge = [...best.values()];
  while (edge.length) {
    const next: typeof edge = [];
    for (const node of edge) for (const token of turns) {
      if (node.tokens[0]?.[0] === token[0]) continue;
      const perm = wings.one(token), from = node.from.map((i) => perm[i]);
      const tokens = [token, ...node.tokens], c = cost(tokens), old = best.get(String(from));
      if (old && old.cost <= c) continue;
      const item = { from, tokens, cost: c };
      best.set(String(from), item);
      next.push(item);
    }
    edge = next;
  }
  return [...best.values()];
});

const edgeIds = (s: CubeState, qs: Cubie[]) => qs.map((q) => s.stickers(q).map((x) => x.color).sort().join());
const paired = (ids: string[]) => ids.filter((id, i) => ids[MATE[i]] === id).length / 2;

function edgeHint(s: CubeState, pieces: Cubie[], ids: string[]): Step {
  let best: { tokens: string[]; score: number; joins: number[][] } | undefined;
  for (const { from, tokens, cost: c } of SETUPS()) {
    const id = from.map((i) => ids[i]);
    // 已经配好的不要拿来用，否则会被拆开
    if (id[0] === id[1] || id[2] === id[3]) continue;
    const joins = JOINS.filter(([a, b]) => id[a] === id[b]).map((j) => j.map((k) => from[k]));
    if (!joins.length) continue;
    const score = c - 8 * joins.length;
    if (!best || score < best.score) best = { tokens, score, joins };
  }
  if (!best) throw new Error("配棱搜索失败");
  const { tokens, joins } = best;
  const names = () => joins.map(([a]) => pieceName(s.stickers(pieces[a]).map((x) => x.color)));
  const left = 12 - paired(ids);
  return {
    done: false, stage: 1,
    title: () => joins.length > 1 ? t("一次配好{a}和{b}两组棱", { a: names()[0], b: names()[1] }) : t("把两块{piece}棱配成一组", { piece: names()[0] }),
    why: () => `${tokens.length
      ? t("先只转外层，把它们摆到前面的左右两侧，再做配对公式。")
      : t("它们已经在前面的左右两侧，直接做配对公式。")}${t("Uw' 让上下错开，中间一段把右前方这组翻个面，最后 Uw 转回来，同色的就并到一起。还差 {n} 组。", { n: left })}`,
    tokens: [...tokens, ...tokenize(ALG_4.pair)],
    focus: joins.flat().map((i) => pieces[i].home),
  };
}

// —— 换算成三阶 ——

const shrink = (p: Vec3) => p.map((v) => (v === 0 ? 0 : v === N - 1 ? 2 : 1)) as Vec3;

/** 中心和棱都配好后，把四阶看成三阶 */
export function asThree(s: CubeState): CubeState {
  const faceNow: number[] = [];
  for (const q of at(s, CENTER)) { const x = s.stickers(q)[0]; faceNow[x.color] = x.face; }
  const basis = [R, U, F].map((c) => faceNormal(faceNow[c])) as Cubie["basis"];
  const three = new CubeState(3);
  const byHome = new Map(s.cubies.filter((q) => pieceKind(N, q.home) > 1).map((q) => [String(shrink(q.home)), q]));
  three.cubies = three.cubies.map((c) => {
    const q = byHome.get(String(c.home));
    if (q) return { home: c.home, pos: shrink(q.pos), basis: [...q.basis] };
    const color = faceOf(c.home.map((v) => v - 1) as Vec3);
    return { home: c.home, pos: faceNormal(faceNow[color]).map((v) => v + 1) as Vec3, basis: [...basis] };
  });
  return three;
}

/** 三阶小块对应四阶上的哪几块 */
const grow = (home: Vec3) => solved.cubies.filter((q) => pieceKind(N, q.home) > 1 && String(shrink(q.home)) === String(home)).map((q) => q.home);

const INNER = ["Uw", "Rw", "Fw", "Lw", "Dw", "Bw", "2R", "2U", "2F", "2L", "2D", "2B"].flatMap((x) => [1, 3, 2].map((k) => TURN(x, k)));

const centerColors = (s: CubeState) => at(s, CENTER).map((q) => s.stickers(q)[0].color);

/**
 * 做到第几步，对应 STAGES_4 的下标，全部复原时是 10。
 * 只差把内层转回来时算中心没拼好：学习者眼里那一步还没做完。
 */
export function stage4(s: CubeState): number {
  if (!centersDone(centerColors(s))) return 0;
  const h = hint4(s);
  return h.done ? STAGES_4.length : h.stage;
}

/** 还差几个中心、几组棱，之后和三阶一样。遇到四阶特有的两种局面时是 -1 */
export function left4(s: CubeState, stage: number): number {
  if (stage === 0) {
    const colors = centerColors(s);
    return 6 - Math.max(...SCHEMES.map((g) => g.filter((c, f) => count(colors, f, c) === 4).length));
  }
  if (stage === 1) return 12 - paired(edgeIds(s, at(s, WING)));
  const three = asThree(s);
  return parityOf(three) ? -1 : remaining(three, stage - 2);
}

export function hint4(s: CubeState): Hint {
  if (s.isSolved()) return { done: true };
  const colors = centerColors(s);
  const pieces = at(s, WING), ids = edgeIds(s, pieces);
  if (!centersDone(colors)) {
    // 公式做到一半时中心是散的，只差把内层转回来
    const back = INNER.filter((x) => centersDone(centers.run(colors, [x])))
      .map((x) => ({ x, n: paired(wings.run(ids, [x])) })).sort((a, b) => b.n - a.n)[0];
    if (!back) return centerHint(s);
    return { done: false, stage: 1, title: () => t("把内层转回来"), why: () => t("中间的层还歪着。转这一下，六个中心就都齐了。"), tokens: [back.x], focus: [] };
  }
  if (paired(ids) < 12) return edgeHint(s, pieces, ids);

  const three = asThree(s), odd = parityOf(three);
  if (odd) {
    const flip = odd === "flip";
    // 先转顶层，让公式做完后离目标最近：翻棱看黄棱朝上几组，对调看能不能直接收尾
    const auf = [0, 1, 3, 2].map((k) => {
      const tokens = [...list(TURN("U", k)), ...tokenize(flip ? ALG_4.flip : ALG_4.swap)];
      const after = s.clone().applyAll(parseAlg(tokens.join(" "), N));
      const good = flip
        ? after.cubies.filter((q) => pieceKind(N, q.home) === 2 && after.stickers(q).some((x) => x.face === U && x.color === YELLOW)).length
        : [0, 1, 2, 3].some((j) => after.clone().applyAll(parseAlg(TURN("U", j), N)).isSolved()) ? 1 : 0;
      return { tokens, good };
    }).sort((a, b) => b.good - a.good || a.tokens.length - b.tokens.length)[0];
    return {
      done: false, stage: STAGES_4.findIndex((x) => x.id === (flip ? "ycross" : "tedges")), lesson: "4x4/parity",
      title: () => flip ? t("四阶特有：翻转一组棱") : t("四阶特有：对调两组棱"),
      why: () => flip
        ? t("顶面有一组或三组黄棱，三阶上不会这样，不是你拧错了。做完这条长公式就恢复正常，每隔一步都是 U2，慢慢来。")
        : t("只剩棱没归位，而且三阶的公式解不开，不是你拧错了。2R2 只转从右数第二层，做完就恢复正常。"),
      tokens: auf.tokens,
      focus: s.cubies.filter((q) => pieceKind(N, q.home) === 2 && s.stickers(q).some((x) => x.color === YELLOW)).map((q) => q.home),
    };
  }
  const h = nextHint(three);
  if (h.done) throw new Error("四阶换算成三阶时出错");
  return { ...h, stage: h.stage + 2, focus: h.focus.flatMap(grow) };
}
