import { CubeState, U, YELLOW, pieceKind } from "../core/cube";
import type { MaskName } from "../core/masks";
import { invertAlg, invertToken, parseAlg, tokenize } from "../core/notation";
import { msg } from "../i18n/t";
import { F2L, F2L_GROUPS, OLL, PLL, type AlgCase, type AlgGroup } from "./algs";
import { demoStart } from "./demo";

export type DrillSet = "f2l" | "oll" | "pll";

/** 按顶面黄色棱块的形状给 OLL 分组，不用手工标注 */
export const OLL_GROUPS: AlgGroup[] = (() => {
  const groups: AlgGroup[] = [
    { id: "cross", name: msg("十字已经有了"), items: [] }, { id: "corner", name: msg("拐角"), items: [] },
    { id: "line", name: msg("一字"), items: [] }, { id: "dot", name: msg("只有一个点"), items: [] },
  ];
  for (const item of OLL) {
    const s = demoStart({ order: 3, alg: item.alg });
    const up = s.cubies.filter((q) => pieceKind(3, q.home) === 2 && s.stickers(q).some((x) => x.color === YELLOW && x.face === U));
    const line = up.length === 2 && up[0].pos[0] + up[1].pos[0] === 2 && up[0].pos[2] + up[1].pos[2] === 2;
    groups[up.length === 4 ? 0 : up.length === 0 ? 3 : line ? 2 : 1].items.push(item);
  }
  return groups;
})();

const pll = (...names: string[]) => names.map((n) => PLL.find((c) => c.id === `pll-${n}`)!);
export const PLL_GROUPS: AlgGroup[] = [
  { id: "edges", name: msg("只换棱"), items: pll("Ua", "Ub", "H", "Z") },
  { id: "corners", name: msg("只换角"), items: pll("Aa", "Ab", "E") },
  { id: "adjacent", name: msg("换相邻两角和两棱"), items: pll("T", "Ja", "Jb", "Ra", "Rb", "F", "Ga", "Gb", "Gc", "Gd") },
  { id: "diagonal", name: msg("换对角两角和两棱"), items: pll("Y", "V", "Na", "Nb") },
];

export interface DrillInfo {
  groups: AlgGroup[];
  mask: MaskName;
  /** 这套公式除了外层还会用到哪些按键 */
  keys: { rotations?: boolean; wide?: boolean; slice?: boolean };
}
export const DRILLS: Record<DrillSet, DrillInfo> = {
  f2l: { groups: F2L_GROUPS, mask: "twoLayers", keys: {} },
  oll: { groups: OLL_GROUPS, mask: "yellow", keys: { wide: true, slice: true } },
  pll: { groups: PLL_GROUPS, mask: "all", keys: { rotations: true, slice: true } },
};

const TURNS = ["", "U", "U2", "U'"];
const amount = (token: string) => Math.max(0, TURNS.indexOf(token));
/** 公式前面加上转顶层的一步。公式本来就从转顶层开始时合成一步 */
export function withTurn(turn: string, alg: string): string[] {
  const tokens = tokenize(alg);
  if (tokens[0]?.[0] !== "U") return [...(turn ? [turn] : []), ...tokens];
  const sum = TURNS[(amount(turn) + amount(tokens[0])) % 4];
  return [...(sum ? [sum] : []), ...tokens.slice(1)];
}

/** 出一道题：顶层随机转过，不考的部分随机打乱。solution 从眼前的样子一直做到这一步完成 */
export function drillState(set: DrillSet, item: AlgCase, random: () => number = Math.random): { state: CubeState; solution: string[] } {
  const pick = <T,>(list: T[]) => list[Math.floor(random() * list.length)];
  const s = new CubeState(3).applyAll(parseAlg("z2", 3));
  const run = (alg: string) => s.applyAll(parseAlg(alg, 3));
  if (set === "pll") run(pick(["", "y", "y2", "y'"]));
  else {
    // 含整体转动的公式做完后拿法不一定还原，挑不带的来打乱
    run(invertAlg(pick(PLL.filter((c) => !/[xyz]/.test(c.alg))).alg));
    if (set === "f2l") run(`${pick(TURNS)} ${invertAlg(pick(OLL.filter((c) => /^[RUFLDB'2 ]+$/.test(c.alg))).alg)}`);
  }
  run(invertAlg(item.alg));
  const turn = pick(TURNS);
  run(turn);
  return { state: s, solution: withTurn(turn && invertToken(turn), item.alg) };
}

/** 这一步做完没有。用中心的颜色作参照，整体转动过也认得出 */
export function drillDone(set: DrillSet, s: CubeState): boolean {
  if (set === "pll") return s.isSolved();
  const center: number[] = [];
  for (const q of s.cubies) if (pieceKind(3, q.home) === 1) for (const x of s.stickers(q)) center[x.face] = x.color;
  return s.cubies.every((q) => {
    const top = s.hasSticker(q, YELLOW);
    if (top && set === "f2l") return true;
    return s.stickers(q).every((x) => (top && x.color !== YELLOW) || center[x.face] === x.color);
  });
}

/** 所有情况，按 id 查 */
export const CASES: Record<DrillSet, AlgCase[]> = { f2l: F2L, oll: OLL, pll: PLL };
