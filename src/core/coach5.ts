import {
  COLOR_NAMES, CubeState, D, F, L, R, U, WHITE, YELLOW, B,
  pieceKind, type Cubie, type Vec3,
} from "./cube";
import { t } from "../i18n/t";
import { nextHint, pieceName, remaining, STAGES_5, type Hint } from "./coach";
import { ALG_4, HOLDS, TURN, cost, lazy, list } from "./coach4";
import { parseToken, tokenize } from "./notation";

/**
 * 五阶教练：和四阶一样是降阶法，但有两点不同。
 * 中心有一块固定不动，配色不会放反；每组棱是三块，以中间那块为准，把两侧的并上去。
 */
export const ALG_5 = {
  pair: ALG_4.pair,
  parity: "Rw2 B2 U2 Lw U2 Rw' U2 Rw U2 F2 Rw F2 Lw' B2 Rw2",
  /** 只换过去斜角上的一块 */
  corner: "Rw U Rw' U Rw U2 Rw'",
  /** 只换过去正边上的一块。3R 只转正中间那一层 */
  side: "Rw U 3R U2 3R' U Rw'",
} as const;

const N = 5;
type Step = Extract<Hint, { done: false }>;

// —— 以贴纸为单位的置换：转完之后 i 处的贴纸，原来在 perm[i] ——

const key = (pos: Vec3, face: number) => `${pos}/${face}`;
const tables = lazy(() => {
  const solved = new CubeState(N);
  const make = (kind: number) => {
    const slots = solved.cubies.filter((q) => pieceKind(N, q.home) === kind)
      .flatMap((q) => solved.stickers(q).map((x) => ({ pos: q.home, face: x.face })));
    const index = new Map(slots.map((x, i) => [key(x.pos, x.face), i]));
    const cache = new Map<string, number[]>();
    const one = (token: string) => {
      let perm = cache.get(token);
      if (!perm) {
        perm = [];
        const s = new CubeState(N).apply(parseToken(token, N));
        for (const q of s.cubies) if (pieceKind(N, q.home) === kind)
          for (const x of s.stickers(q)) perm[index.get(key(q.pos, x.face))!] = index.get(key(q.home, x.color))!;
        cache.set(token, perm);
      }
      return perm;
    };
    const run = <T,>(items: T[], tokens: string[]) => tokens.reduce((now, token) => one(token).map((from) => now[from]), items);
    return { slots, index, one, run, whole: (tokens: string[]) => run(slots.map((_, i) => i), tokens) };
  };
  const centers = make(1), edges = make(2);
  // 每条边三块、两面，按“中间那块在前，两侧在后”排好
  const lines = new Map<string, Vec3[]>();
  for (const x of edges.slots) {
    const line = String(x.pos.map((v) => (v === 0 || v === N - 1 ? v : "-")));
    const list = lines.get(line) ?? [];
    if (!list.some((p) => String(p) === String(x.pos))) list.push(x.pos);
    lines.set(line, list);
  }
  const groups = [...lines.values()].map((ps) => {
    const mid = ps.find((p) => p.includes(2))!, faces = edges.slots.filter((x) => String(x.pos) === String(mid)).map((x) => x.face);
    return [mid, ...ps.filter((p) => p !== mid)].map((p) => faces.map((f) => edges.index.get(key(p, f))!));
  });
  return { centers, edges, groups, fixed: centers.slots.map((x) => x.pos.filter((v) => v === 2).length === 2) };
});

interface View { pieces: Cubie[]; colors: number[] }
/** 按贴纸位置取出小块和颜色 */
function view(s: CubeState, which: "centers" | "edges"): View {
  const table = tables()[which], pieces: Cubie[] = [], colors: number[] = [];
  const kind = which === "centers" ? 1 : 2;
  for (const q of s.cubies) if (pieceKind(N, q.home) === kind) for (const x of s.stickers(q)) {
    const i = table.index.get(key(q.pos, x.face))!;
    pieces[i] = q;
    colors[i] = x.color;
  }
  return { pieces, colors };
}

// —— 中心 ——

const count = (colors: number[], face: number, color: number) => {
  const { slots } = tables().centers;
  let n = 0;
  for (let i = 0; i < colors.length; i++) if (colors[i] === color && slots[i].face === face) n++;
  return n;
};
/** 六面固定中心的颜色 */
const heart = (colors: number[]) => {
  const { centers, fixed } = tables(), out: number[] = [];
  fixed.forEach((yes, i) => { if (yes) out[centers.slots[i].face] = colors[i]; });
  return out;
};
const wholeFaces = (colors: number[]) => heart(colors).filter((c, f) => count(colors, f, c) === 9).length;

type Kind = "bar" | "two" | "corner" | "side" | "lift";
interface CenterMove { tokens: string[]; kind: Kind; from: number; spin: number[]; rest: number[]; cost: number }
/** 送上去、转开、收回来。从底面送时 Rw 换成 Rw2，其他一样 */
const RECIPES: { kind: Kind; from: number; tokens: string[] }[] = [F, D].flatMap((from) => {
  const far = (x: string) => (from === D ? x.replace(/(R|w)'?$/, "$12") : x);
  return ([
    ["bar", "Rw U2 Rw'"], ["two", "Rw U Rw'"], ["two", "Rw U' Rw'"], ["corner", ALG_5.corner], ["side", ALG_5.side], ["lift", "Rw"],
  ] as [Kind, string][]).map(([kind, alg]) => ({ kind, from, tokens: tokenize(alg).map(far) }));
});
function centerMoves(spin: "y" | "x", lift: boolean): CenterMove[] {
  const { centers } = tables(), out: CenterMove[] = [];
  for (const m of RECIPES) if (lift || m.kind !== "lift")
    for (const j of [0, 1, 3, 2]) for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) {
      const turn = list(TURN(spin, j)), rest = list(TURN("U", b), TURN(m.from === F ? "F" : "D", a), ...m.tokens);
      out.push({ ...m, tokens: [...turn, ...rest], spin: centers.whole(turn), rest: centers.whole(rest), cost: cost([...turn, ...rest]) });
    }
  return out;
}
const firstMoves = lazy(() => centerMoves("y", true)), secondMoves = lazy(() => centerMoves("y", false)), ringMoves = lazy(() => centerMoves("x", false));

function centerHint(s: CubeState): Step {
  const { centers } = tables(), { pieces, colors } = view(s, "centers");
  const step = (title: () => string, why: () => string, tokens: string[], focus: Vec3[] = []): Step => ({ done: false, stage: 0, title, why, tokens, focus });
  const hold = (test: (h: number[]) => boolean) =>
    HOLDS.filter((h) => test(heart(centers.run(colors, h)))).sort((a, b) => cost(a) - cost(b))[0];

  /** 选出最划算的一步。gain 返回收获和主要拼的是哪一面，不合格返回 null */
  const pick = (moves: CenterMove[], gain: (before: number[], after: number[], m: CenterMove) => { n: number; face: number } | null) => {
    let best: { move: CenterMove; face: number; score: number } | undefined;
    for (const move of moves) {
      const before = move.spin.map((i) => colors[i]);
      const g = gain(before, move.rest.map((i) => before[i]), move);
      if (!g || g.n <= 0) continue;
      const score = move.cost - 4 * g.n;
      if (!best || score < best.score) best = { move, face: g.face, score };
    }
    if (!best) throw new Error("五阶中心搜索失败");
    return best;
  };
  const describe = ({ move: m, face }: ReturnType<typeof pick>) => {
    const from = m.rest.map((i) => m.spin[i]), before = m.spin.map((i) => colors[i]), color = heart(before)[face];
    const now = centers.slots.map((x, i) => ({ i: from[i], face: x.face })).filter((x) => x.face === face && colors[x.i] === color);
    const origin = m.spin.find((_, i) => centers.slots[i].face === face)!, home = centers.slots[origin].face;
    const moved = now.filter((x) => centers.slots[x.i].face !== home);
    const name = () => t(COLOR_NAMES[color]), up = m.from === D ? "Rw2" : "Rw";
    return step(
      () => now.length === 9 ? t("拼好{color}色中心", { color: name() }) : t("把{color}色中心凑到 {n} 块", { color: name(), n: now.length }),
      () => m.kind === "lift" ? t("先把{color}色块转到右边一列，再用 {up} 送到顶面。第一个中心随便转，不用担心弄乱别的。", { color: name(), up })
        : m.kind === "bar" ? t("送上去、转开、收回来：{up} 把右边一条送到顶面，U2 换成另一条，最后一步收回来。拼好的中心不会散。", { up })
        : m.kind === "two" ? t("送上去、转开、收回来：{up} 送到顶面，顶面只转一格，再收回来，正好换过去一块斜角和一块正边。", { up })
        : m.kind === "corner" ? t("只差斜角上的一块。这条公式连着做两次送上去、收回来，最后只换过去这一块，拼好的中心不会散。")
        : t("只差正边上的一块。3R 只转正中间那一层，做完只换过去这一块，拼好的中心不会散。"),
      m.tokens, (moved.length ? moved : now).map((x) => pieces[x.i].home));
  };

  const mid = heart(colors), has = (color: number) => count(colors, mid.indexOf(color), color);
  const white = mid.indexOf(WHITE);
  if (has(WHITE) < 9) {
    if (white !== U) return step(() => t("把白色中心转到顶面"), () => t("五阶正中间那块不会动，它是什么颜色，这一面就拼什么颜色。先从白色开始。"), hold((h) => h[U] === WHITE));
    const now = has(WHITE);
    return describe(pick(firstMoves(), (_, after) => ({ n: count(after, U, WHITE) - now, face: U })));
  }
  if (has(YELLOW) < 9) {
    if (white !== D) return step(() => t("把白色中心翻到底面"), () => t("白色拼好了。整个魔方翻过去，接着在顶面拼对面的黄色。"), hold((h) => h[D] === WHITE));
    const now = has(YELLOW);
    return describe(pick(secondMoves(), (_, after) => count(after, D, WHITE) === 9 ? { n: count(after, U, YELLOW) - now, face: U } : null));
  }
  if (white >> 1 !== R >> 1)
    return step(() => t("把白色和黄色放到左右两边"), () => t("上下两面拼好了。让它们待在左右两侧，剩下四面就都能转到眼前来拼。"), hold((h) => h[L] === WHITE));

  // 剩下四面一次只追求一面：拼完的面数优先，其次是正在拼的那面有几块
  const RING = [U, F, D, B];
  const progress = (c: number[], h: number[]) => {
    const n = RING.map((f) => count(c, f, h[f]));
    return n.filter((k) => k === 9).length * 100 + Math.max(0, ...n.filter((k) => k < 9));
  };
  const now = progress(colors, mid);
  return describe(pick(ringMoves(), (before, after, m) => {
    const h = heart(before), pair = [U, m.from];
    const old = pair.map((f) => count(before, f, h[f]));
    if (old.includes(9)) return null;
    const next = pair.map((f) => count(after, f, h[f]));
    const gains = next.map((n, i) => n - old[i]);
    if (gains[0] + gains[1] <= 0 || progress(after, h) <= now) return null;
    const i = gains[1] <= 0 || (gains[0] > 0 && next[0] >= next[1]) ? 0 : 1;
    return { n: gains[0] + gains[1], face: pair[i] };
  }));
}

// —— 配棱 ——

/** 这一组两侧各并好没有 */
const joined = (colors: number[], [mid, a, b]: number[][]) => [a, b].map((w) => w.every((i, k) => colors[i] === colors[mid[k]]));
function edgeProgress(colors: number[]) {
  let whole = 0, half = 0;
  for (const g of tables().groups) { const [a, b] = joined(colors, g); if (a && b) whole++; half += +a + +b; }
  return { whole, half };
}

/** 只转外层，把棱组带到指定位置的最省转法。from 记下这些位置上的贴纸原来在哪 */
function setups(target: number[]) {
  const { edges } = tables();
  const best = new Map([[String(target), { from: target, tokens: [] as string[], cost: 0 }]]);
  const turns = ["R", "L", "U", "D", "F", "B"].flatMap((f) => [1, 2, 3].map((k) => TURN(f, k)));
  let edge = [...best.values()];
  while (edge.length) {
    const next: typeof edge = [];
    for (const node of edge) for (const token of turns) {
      if (node.tokens[0]?.[0] === token[0]) continue;
      const perm = edges.one(token), from = node.from.map((i) => perm[i]), tokens = [token, ...node.tokens], c = cost(tokens);
      const old = best.get(String(from));
      if (old && old.cost <= c) continue;
      const item = { from, tokens, cost: c };
      best.set(String(from), item);
      next.push(item);
    }
    edge = next;
  }
  return [...best.values()];
}
const groupAt = (pos: Vec3) => tables().groups.findIndex((g) => String(tables().edges.slots[g[0][0]].pos) === String(pos));
const pairPlans = lazy(() => {
  const { edges, groups } = tables(), left = groups[groupAt([0, 2, 4])], right = groups[groupAt([4, 2, 4])];
  const perm = edges.whole(tokenize(ALG_5.pair));
  // 只有左前和右前两组会变，其余的整组搬家
  return setups([...left, ...right].flat()).map((x) => {
    const total = edges.whole(x.tokens);
    return { ...x, left: left.map((w) => w.map((i) => total[i])), right: right.map((w) => w.map((i) => total[i])), after: perm.map((i) => total[i]) };
  });
});
const parityPlans = lazy(() => setups(tables().groups[groupAt([2, 4, 4])].flat()));

function edgeHint(s: CubeState): Step {
  const { groups } = tables(), { pieces, colors } = view(s, "edges");
  const now = edgeProgress(colors), left = 12 - now.whole;
  let best: { plan: ReturnType<typeof pairPlans>[number]; after: number[]; score: number } | undefined;
  for (const plan of pairPlans()) {
    // 已经配好的不要拿来用，否则会被拆开
    if ([plan.left, plan.right].some((g) => joined(colors, g).every(Boolean))) continue;
    const after = plan.after.map((i) => colors[i]), next = edgeProgress(after);
    const whole = next.whole - now.whole, half = next.half - now.half;
    if (whole < 0 || (!whole && half <= 0)) continue;
    const score = plan.cost - 10 * whole - 6 * half;
    if (!best || score < best.score) best = { plan, after, score };
  }
  const home = (i: number) => pieces[i].home;
  const nameOf = (i: number) => pieceName(s.stickers(pieces[i]).map((x) => x.color));
  if (!best) {
    const g = groups.find((x) => !joined(colors, x).every(Boolean))!, spots = new Set(g.flat());
    const plan = parityPlans().filter((x) => x.from.every((i) => spots.has(i))).sort((a, b) => a.cost - b.cost)[0];
    return {
      done: false, stage: 1, lesson: "5x5/parity",
      title: () => t("五阶特有：把最后一组两侧翻过来"),
      why: () => `${plan.tokens.length ? t("先只转外层，把这组棱带到顶层前面。") : t("这组棱已经在顶层前面。")}${t("中间那块是对的，两侧却反了，不是你拧错了。做完这条长公式，12 组就全配好了。")}`,
      tokens: [...plan.tokens, ...tokenize(ALG_5.parity)], focus: g.map((w) => home(w[0])),
    };
  }
  const { plan, after } = best;
  // 做完以后，左前和右前哪一组新并上了
  const spots = [groupAt([0, 2, 4]), groupAt([4, 2, 4])].map((k) => ({ g: groups[k], on: joined(after, groups[k]) }));
  const news = spots.flatMap(({ g, on }) => {
    const mid = plan.after[g[0][0]], old = groups.find((x) => x[0].includes(mid))!, had = joined(colors, old);
    const wings = [0, 1].filter((k) => on[k]).map((k) => plan.after[g[k + 1][0]]);
    const fresh = wings.filter((w) => ![0, 1].some((k) => had[k] && old[k + 1].includes(w)));
    return fresh.length ? [{ mid, fresh, full: on.every(Boolean) }] : [];
  }).sort((a, b) => +b.full - +a.full);
  const main = news[0], names = () => news.map((x) => nameOf(x.mid));
  return {
    done: false, stage: 1,
    title: () => main.full ? t("配齐{piece}这组棱", { piece: names()[0] })
      : news.length > 1 ? t("给{a}和{b}各配上一块侧棱", { a: names()[0], b: names()[1] })
      : t("给{piece}配上一块侧棱", { piece: names()[0] }),
    why: () => `${plan.tokens.length
      ? t("先只转外层，把它们摆到前面的左右两侧，再做配对公式。")
      : t("它们已经在前面的左右两侧，直接做配对公式。")}${t("Uw' 让上下错开，中间一段把右前方这组翻个面，最后 Uw 转回来，同色的就并到一起。还差 {n} 组。", { n: left })}`,
    tokens: [...plan.tokens, ...tokenize(ALG_5.pair)],
    focus: [...new Set(news.flatMap((x) => [x.mid, ...x.fresh]))].map(home),
  };
}

// —— 换算成三阶 ——

const shrink = (p: Vec3) => p.map((v) => (v === 0 ? 0 : v === N - 1 ? 2 : 1)) as Vec3;
/** 只看固定中心、每组中间的棱和角，它们本来就是一颗三阶 */
export function coreOf(s: CubeState): CubeState {
  const real = s.cubies.filter((q) => q.home.every((v) => v % 2 === 0));
  return new CubeState(3, real.map((q) => ({ home: shrink(q.home), pos: shrink(q.pos), basis: [...q.basis] })));
}
const grow = (home: Vec3) => new CubeState(N).cubies.filter((q) => pieceKind(N, q.home) > 1 && String(shrink(q.home)) === String(home)).map((q) => q.home);

const INNER = ["Uw", "Rw", "Fw", "Lw", "Dw", "Bw", "2R", "2U", "2F", "2L", "2D", "2B", "3R", "3U", "3F"].flatMap((x) => [1, 3, 2].map((k) => TURN(x, k)));

/** 做到第几步，对应 STAGES_5 的下标，全部复原时是 10 */
export function stage5(s: CubeState): number {
  if (wholeFaces(view(s, "centers").colors) < 6) return 0;
  if (edgeProgress(view(s, "edges").colors).whole < 12) return 1;
  const h = nextHint(coreOf(s));
  return h.done ? STAGES_5.length : h.stage + 2;
}

/** 还差几个中心、几组棱，之后和三阶一样 */
export function left5(s: CubeState, stage: number): number {
  if (stage === 0) return 6 - wholeFaces(view(s, "centers").colors);
  if (stage === 1) return 12 - edgeProgress(view(s, "edges").colors).whole;
  return remaining(coreOf(s), stage - 2);
}

export function hint5(s: CubeState): Hint {
  if (s.isSolved()) return { done: true };
  const { centers, edges } = tables(), { colors } = view(s, "centers");
  if (wholeFaces(colors) < 6) {
    // 公式做到一半时中心是散的，只差把内层转回来
    const wings = view(s, "edges").colors;
    const back = INNER.filter((x) => wholeFaces(centers.run(colors, [x])) === 6)
      .map((x) => ({ x, n: edgeProgress(edges.run(wings, [x])).half })).sort((a, b) => b.n - a.n)[0];
    if (!back) return centerHint(s);
    return { done: false, stage: 0, title: () => t("把内层转回来"), why: () => t("中间的层还歪着。转这一下，六个中心就都齐了。"), tokens: [back.x], focus: [] };
  }
  if (edgeProgress(view(s, "edges").colors).whole < 12) return edgeHint(s);
  const h = nextHint(coreOf(s));
  if (h.done) throw new Error("五阶换算成三阶时出错");
  return { ...h, stage: h.stage + 2, focus: h.focus.flatMap(grow) };
}
