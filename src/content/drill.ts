import { CubeState, U, WHITE, YELLOW, pieceKind, type Cubie } from "../core/cube";
import type { MaskName } from "../core/masks";
import { invertAlg, invertToken, parseAlg, tokenize } from "../core/notation";
import { msg } from "../i18n/t";
import { F2L, F2L_GROUPS, OLL, PLL, type AlgCase, type AlgGroup, type Slot } from "./algs";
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

const named = (list: AlgCase[], id: string, name: string): AlgCase => ({ ...list.find((c) => c.id === id)!, name });
/** 顶面分两步做，十条公式应付所有情况 */
const TWO_OLL: AlgGroup = { id: "two", name: msg("两步法"), items: [
  { id: "two-line", name: msg("做十字：一字横着放"), alg: "F R U R' U' F'", step: "cross" },
  { id: "two-angle", name: msg("做十字：拐角放在后面和左面"), alg: "F U R U' R' F'", step: "cross" },
  { id: "two-dot", name: msg("做十字：只有一个点"), alg: "F R U R' U' F' f R U R' U' f'", step: "cross" },
  named(OLL, "oll-27", msg("小鱼，鱼头在左前方")), named(OLL, "oll-26", msg("小鱼，鱼头在右后方")),
  named(OLL, "oll-21", msg("没有黄角，前后各有一对")), named(OLL, "oll-22", msg("没有黄角，左面有一对")),
  named(OLL, "oll-23", msg("两个黄角在前排")), named(OLL, "oll-24", msg("两个黄角在右边")), named(OLL, "oll-25", msg("两个黄角在对角")),
] };
/** 归位也分两步：先换角，再换棱，六条公式 */
const TWO_PLL: AlgGroup = { id: "two", name: msg("两步法"), items: [
  { id: "two-T", name: msg("换角：眼睛放在左面"), alg: PLL.find((c) => c.id === "pll-T")!.alg, step: "corners" },
  { id: "two-Y", name: msg("换角：哪一面都没有眼睛"), alg: PLL.find((c) => c.id === "pll-Y")!.alg, step: "corners" },
  named(PLL, "pll-Ua", msg("换三条棱，前面那条去右面")), named(PLL, "pll-Ub", msg("换三条棱，前面那条去左面")),
  named(PLL, "pll-H", msg("四条棱都和对面换")), named(PLL, "pll-Z", msg("四条棱都和旁边换")),
] };

export interface DrillInfo {
  /** 先学的一小组，公式少，学会就能用。里面有的情况和 groups 重复 */
  starter?: AlgGroup;
  groups: AlgGroup[];
  mask: MaskName;
  /** 这套公式除了外层还会用到哪些按键 */
  keys: { rotations?: boolean; wide?: boolean; slice?: boolean };
}
export const DRILLS: Record<DrillSet, DrillInfo> = {
  f2l: { groups: F2L_GROUPS, mask: "twoLayers", keys: {} },
  oll: { starter: TWO_OLL, groups: OLL_GROUPS, mask: "yellow", keys: { wide: true, slice: true } },
  pll: { starter: TWO_PLL, groups: PLL_GROUPS, mask: "all", keys: { rotations: true, slice: true } },
};

export const SLOTS: Slot[] = ["fr", "fl", "bl", "br"];
export const SLOT_NAMES: Record<Slot | "mix", string> = { fr: msg("右前"), fl: msg("左前"), bl: msg("左后"), br: msg("右后"), mix: msg("混着来") };
/** 换到别的槽：左右对称、转半圈、前后对称。对称的转动方向要反过来 */
const FACES_AT: Record<Slot, string> = { fr: "RLFB", fl: "LRFB", bl: "LRBF", br: "RLBF" };
const toSlot = (alg: string, slot: Slot) => tokenize(alg).map((x) => {
  const i = "RLFB".indexOf(x[0]), y = (i < 0 ? x[0] : FACES_AT[slot][i]) + x.slice(1);
  return slot === "fl" || slot === "br" ? invertToken(y) : y;
}).join(" ");
const AT = new Map(F2L.map((c) => [c.id, Object.fromEntries(SLOTS.map((slot) =>
  [slot, slot === "fr" ? c : { id: `${c.id}@${slot}`, name: c.name, alg: toSlot(c.alg, slot), slot }])) as Record<Slot, AlgCase>]));
/** 同一组情况，换个槽来练。mix 是四个槽轮着来 */
export const groupAt = (g: AlgGroup, slot: Slot | "mix"): AlgGroup => ({ ...g, items: g.items.flatMap((c) => (slot === "mix" ? SLOTS : [slot]).map((x) => AT.get(c.id)![x])) });
/** 转到让这个槽在右前方，要怎么转整个魔方 */
export const FACE_SLOT: Record<Slot, string> = { fr: "", fl: "y'", bl: "y2", br: "y" };

export const DRILL_SETS = Object.keys(DRILLS) as DrillSet[];
/** 每套的所有情况，不重复 */
export const CASES: Record<DrillSet, AlgCase[]> = (() => {
  const all = (set: DrillSet) => [...new Map([...DRILLS[set].groups.flatMap((g) => g.items), ...(DRILLS[set].starter?.items ?? [])].map((c) => [c.id, c])).values()];
  return { f2l: SLOTS.flatMap((slot) => F2L.map((c) => AT.get(c.id)![slot])), oll: all("oll"), pll: all("pll") };
})();

/** 不拼小花，直接把一条白棱送到底面。只在课里练 */
export const BOTTOM: AlgCase[] = [
  { id: "bottom-top", name: msg("白棱在顶层，白色朝上"), alg: "F2", step: "bottom" },
  { id: "bottom-right", name: msg("白棱在中层，白色朝右"), alg: "F", step: "bottom" },
  { id: "bottom-left", name: msg("白棱在中层，白色朝左"), alg: "F'", step: "bottom" },
  { id: "bottom-facing", name: msg("白棱在顶层，白色朝着你"), alg: "U' R' F R", step: "bottom" },
  { id: "bottom-front", name: msg("白棱在中层，白色朝着你"), alg: "R U R' F2", step: "bottom" },
];

export const maskOf = (set: DrillSet, item: AlgCase): MaskName =>
  item.step === "bottom" ? "whiteEdges" : item.step === "cross" ? "yellowEdges" : DRILLS[set].mask;
/** 这道题要做成什么样 */
export const goalOf = (set: DrillSet, item: AlgCase): string =>
  item.step === "bottom" ? msg("把还没到位的白棱直接送到底面，拼完白色十字。")
  : item.step === "cross" ? msg("让四条黄棱都朝上，拼出黄色十字。角先不管。")
  : item.step === "corners" ? msg("让每一面顶上的两个角颜色相同。棱先不管，顶层也不用转正。")
  : { f2l: { fr: msg("把没放好的角和棱一起放进右前方的槽里。灰色的不用管。"), fl: msg("把没放好的角和棱一起放进左前方的槽里。灰色的不用管。"),
      bl: msg("把没放好的角和棱一起放进左后方的槽里。灰色的不用管。"), br: msg("把没放好的角和棱一起放进右后方的槽里。灰色的不用管。") }[item.slot ?? "fr"], oll: msg("让顶面全部变黄，侧面先不管。"), pll: msg("顶面已经全黄，把整颗魔方复原。") }[set];

const TURNS = ["", "U", "U2", "U'"];
const amount = (token: string) => Math.max(0, TURNS.indexOf(token));
/** 公式前面加上转顶层的一步。公式本来就从转顶层开始时合成一步 */
export function withTurn(turn: string, alg: string): string[] {
  const tokens = tokenize(alg);
  if (tokens[0]?.[0] !== "U") return [...(turn ? [turn] : []), ...tokens];
  const sum = TURNS[(amount(turn) + amount(tokens[0])) % 4];
  return [...(sum ? [sum] : []), ...tokens.slice(1)];
}

/** 打乱不考的部分时用的公式。含整体转动的做完后拿法不一定还原，不用 */
const MIX_PLL = PLL.filter((c) => !/[xyz]/.test(c.alg)).map((c) => c.alg);
const MIX_OLL = OLL.filter((c) => /^[RUFLDB'2 ]+$/.test(c.alg)).map((c) => c.alg);
const MIX_CORNERS = ["", ...OLL_GROUPS[0].items.map((c) => c.alg)];
const MIX_EDGES = ["", ...PLL_GROUPS[0].items.map((c) => c.alg)];

/** 出一道题：顶层随机转过，不考的部分随机打乱。solution 从眼前的样子一直做到这一步完成 */
export function drillState(set: DrillSet, item: AlgCase, random: () => number = Math.random): { state: CubeState; solution: string[] } {
  const pick = <T,>(list: T[]) => list[Math.floor(random() * list.length)];
  const s = new CubeState(3).applyAll(parseAlg("z2", 3));
  const run = (alg: string) => s.applyAll(parseAlg(alg, 3));
  if (set === "pll" || item.step === "bottom") run(pick(["", "y", "y2", "y'"]));
  if (item.step === "bottom") {
    // 打乱四个槽和顶层，白色十字不动
    for (const slot of ["R U R'", "L' U' L", "R' U' R", "L U L'"]) run(`${pick(TURNS)} ${slot} ${pick(TURNS)}`);
    run(pick(MIX_OLL));
  } else if (item.step === "corners") run(`${invertAlg(pick(MIX_EDGES))} ${pick(TURNS)}`);
  else if (set !== "pll") {
    run(`${invertAlg(pick(MIX_PLL))} ${pick(TURNS)}`);
    if (set === "f2l") run(`${invertAlg(pick(MIX_OLL))} ${pick(TURNS)}`);
    if (item.step === "cross") run(`${invertAlg(pick(MIX_CORNERS))} ${pick(TURNS)}`);
  }
  run(invertAlg(item.alg));
  const turn = pick(TURNS);
  run(turn);
  // 要放的块不在顶层时，顶层怎么转都不影响，不用先转回来
  const direct = drillDone(set, s.clone().applyAll(parseAlg(item.alg, 3)), item);
  return { state: s, solution: direct ? tokenize(item.alg) : withTurn(turn && invertToken(turn), item.alg) };
}

/** 这一步做完没有。用中心的颜色作参照，整体转动过也认得出 */
export function drillDone(set: DrillSet, s: CubeState, item?: AlgCase): boolean {
  const center: number[] = [];
  for (const q of s.cubies) if (pieceKind(3, q.home) === 1) for (const x of s.stickers(q)) center[x.face] = x.color;
  const home = (c: CubeState, q: Cubie) => c.stickers(q).every((x) => center[x.face] === x.color);
  const top = (q: Cubie) => s.hasSticker(q, YELLOW);
  const edge = (q: Cubie) => pieceKind(3, q.home) === 2;
  if (item?.step === "bottom") return s.cubies.every((q) => !edge(q) || !s.hasSticker(q, WHITE) || home(s, q));
  if (set === "pll" && !item?.step) return s.isSolved();
  if (!s.cubies.every((q) => top(q) || home(s, q))) return false;
  if (set === "f2l") return true;
  const up = s.cubies.every((q) => !top(q) || (item?.step === "cross" && !edge(q)) || s.stickers(q).every((x) => x.color !== YELLOW || center[x.face] === YELLOW));
  if (!up || item?.step !== "corners") return up;
  return TURNS.some((turn) => {
    const c = s.clone().applyAll(parseAlg(turn, 3));
    return c.cubies.every((q) => pieceKind(3, q.home) < 3 || home(c, q));
  });
}
