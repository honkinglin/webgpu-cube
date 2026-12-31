import { CubeState, YELLOW, pieceKind, type Move } from "../core/cube";
import { invertAlg, moveToToken, parseAlg, tokenize } from "../core/notation";
import { msg } from "../i18n/t";
import type { AlgCase, AlgGroup } from "./algs";
import { DRILLS, OLL_GROUPS, PLL_GROUPS, drillDone, withTurn, type DrillSet } from "./drill";

/** 连起来练顶层：从前两层做完开始，一直做到复原 */
export type TopMode = "two" | "full";
export interface TopStep {
  /** 做完这一步，topLevel 至少是多少 */
  level: number;
  name: string;
  set: DrillSet;
  items: AlgCase[];
}

const twoOll = DRILLS.oll.starter!.items, twoPll = DRILLS.pll.starter!.items;
const all = (groups: AlgGroup[]) => groups.flatMap((g) => g.items);
export const TOP_STEPS: Record<TopMode, TopStep[]> = {
  two: [
    { level: 1, name: msg("做十字"), set: "oll", items: twoOll.filter((c) => c.step) },
    { level: 2, name: msg("翻角"), set: "oll", items: twoOll.filter((c) => !c.step) },
    { level: 3, name: msg("换角"), set: "pll", items: twoPll.filter((c) => c.step) },
    { level: 4, name: msg("换棱"), set: "pll", items: twoPll.filter((c) => !c.step) },
  ],
  full: [
    { level: 2, name: msg("顶面 OLL"), set: "oll", items: all(OLL_GROUPS) },
    { level: 4, name: msg("归位 PLL"), set: "pll", items: all(PLL_GROUPS) },
  ],
};
/** 两步法里单独练某一步，从连练的结果页进去 */
export const STEP_GROUPS: Partial<Record<DrillSet, AlgGroup[]>> = {
  oll: TOP_STEPS.two.slice(0, 2).map((s, i) => ({ id: `step-${i + 1}`, name: s.name, items: s.items })),
  pll: TOP_STEPS.two.slice(2).map((s, i) => ({ id: `step-${i + 3}`, name: s.name, items: s.items })),
};
/** 想单独练这一种时去哪里：两步法练同一步的，完整公式练同一类的 */
export function practiceLink(mode: TopMode, step: number, id?: string): string {
  const { set } = TOP_STEPS[mode][step];
  if (mode === "two") return `#/drill/${set}/step-${step + 1}`;
  const group = DRILLS[set].groups.find((g) => g.items.some((c) => c.id === id));
  return `#/drill/${set}/${group?.id ?? "all"}`;
}

const CROSS = { step: "cross" } as AlgCase, CORNERS = { step: "corners" } as AlgCase;
/** 顶层做到了哪里：-1 前两层不完整，0 还没有十字，1 有十字，2 顶面全黄，3 角也对了，4 复原 */
export function topLevel(s: CubeState): number {
  if (!drillDone("f2l", s)) return -1;
  if (!drillDone("oll", s, CROSS)) return 0;
  if (!drillDone("oll", s)) return 1;
  if (!drillDone("pll", s, CORNERS)) return 2;
  return s.isSolved() ? 4 : 3;
}

/** 黄色中心现在在哪一面 */
const top = (s: CubeState) => "RLUDFB"[s.stickers(s.cubies.find((q) => pieceKind(3, q.home) === 1 && s.hasSticker(q, YELLOW))!)[0].face];
/** 只转了顶层，或只是换了拿法，还没开始做公式 */
export const isSetup = (s: CubeState, move: Move) => /^[xyz]/.test(moveToToken(move, 3)) || new RegExp(`^${top(s)}(?!w)`).test(moveToToken(move, 3));

const UP: Record<string, string> = { U: "", D: "x2", F: "x", B: "x'", R: "z'", L: "z" };

/** 每条公式配上四种转顶层的开头。要挨个试，所以只解析一次 */
const ways = new Map<TopStep, { item: AlgCase; tokens: string[]; moves: Move[] }[]>();
const waysOf = (step: TopStep) => {
  if (!ways.has(step)) ways.set(step, step.items.flatMap((item) => ["", "U", "U2", "U'"].map((turn) => {
    const tokens = withTurn(turn, item.alg);
    return { item, tokens, moves: parseAlg(tokens.join(" "), 3) };
  })));
  return ways.get(step)!;
};

/** 眼前是哪种情况，怎么做完这一步。item 为空时只差把顶层转正 */
export function findCase(state: CubeState, step: TopStep): { item: AlgCase | null; solution: string[] } {
  const hold = UP[top(state)], pre = hold ? [hold] : [];
  const from = state.clone().applyAll(parseAlg(hold, 3));
  /** 最后一步还要转正，换过拿法的公式做完后顶层可能在别的面上 */
  const finish = (s: CubeState): string[] | null => {
    if (topLevel(s) >= step.level) return [];
    if (step.level < 4 || topLevel(s) !== 3) return null;
    const last = ["", "2", "'"].map((x) => top(s) + x).find((x) => s.clone().applyAll(parseAlg(x, 3)).isSolved());
    return last ? [last] : null;
  };
  const direct = finish(from);
  if (direct) return { item: null, solution: [...pre, ...direct] };
  let best: { item: AlgCase; solution: string[] } | null = null;
  for (const { item, tokens, moves } of waysOf(step)) {
    const last = finish(from.clone().applyAll(moves));
    if (last && (!best || pre.length + tokens.length + last.length < best.solution.length)) best = { item, solution: [...pre, ...tokens, ...last] };
  }
  if (!best) throw new Error("认不出顶层是哪种情况");
  return best;
}

const MIX = [...TOP_STEPS.two.flatMap((s) => s.items), ...all(OLL_GROUPS)].map((c) => c.alg).filter((x) => /^[RUFLDB'2 ]+$/.test(x));
/** 出一道题：前两层拼好，顶层随机。至少有一步要用到公式 */
export function topState(random: () => number = Math.random): CubeState {
  const pick = <T,>(list: T[]) => list[Math.floor(random() * list.length)];
  for (;;) {
    const s = new CubeState(3).applyAll(parseAlg(`z2 ${pick(["", "y", "y2", "y'"])}`, 3));
    for (let i = 0; i < 6; i++) s.applyAll(parseAlg(`${pick(["", "U", "U2", "U'"])} ${random() < 0.5 ? invertAlg(pick(MIX)) : pick(MIX)}`, 3));
    s.applyAll(parseAlg(pick(["", "U", "U2", "U'"]), 3));
    if (topLevel(s) < 3 || findCase(s, TOP_STEPS.two[3]).item) return s;
  }
}

/** 一共转几下，半圈算两下，因为按键要按两次 */
const quarters = (tokens: string[]) => parseAlg(tokens.join(" "), 3).reduce((n, m) => n + Math.abs(m.turns), 0);
/** 公式从第一下正经的转动数起，不算换拿法，一共转几下 */
export const effort = (alg: string) => {
  const tokens = tokenize(alg);
  return quarters(tokens.slice(tokens.findIndex((x) => !/^[Uxyz]/.test(x))).filter((x) => !/^[xyz]/.test(x)));
};
/** 公式最长要转多少。转得比这还多，前两层却没回来，多半是转乱了 */
export const LONGEST = Math.max(...[...TOP_STEPS.two, ...TOP_STEPS.full].flatMap((s) => s.items).map((c) => quarters(tokenize(c.alg))));
