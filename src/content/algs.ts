/**
 * 公式库。新增或修改公式后跑一次 `npm test`：
 * 测试会验证每条公式不破坏已复原的部分，且同一套里没有重复情况。
 */
export interface AlgCase {
  id: string;
  name: string;
  alg: string;
  note?: string;
  /** 只做到一半就算完成：bottom 白色十字，cross 黄色十字，corners 顶角换好。不写就是做完整步 */
  step?: "bottom" | "cross" | "corners";
  /** 前两层要放进哪个槽，不写就是右前方 */
  slot?: Slot;
}
/** 前两层的四个槽：右前、左前、左后、右后 */
export type Slot = "fr" | "fl" | "bl" | "br";

/** 公式页的分组，也是随机练习的范围 */
export interface AlgGroup { id: string; name: string; items: AlgCase[] }

export const OLL: AlgCase[] = ([
  [1, "R U2 R2 F R F' U2 R' F R F'"],
  [2, "F R U R' U' F' f R U R' U' f'"],
  [3, "f R U R' U' f' U' F R U R' U' F'"],
  [4, "f R U R' U' f' U F R U R' U' F'"],
  [5, "r' U2 R U R' U r"],
  [6, "r U2 R' U' R U' r'"],
  [7, "r U R' U R U2 r'"],
  [8, "r' U' R U' R' U2 r"],
  [9, "R U R' U' R' F R2 U R' U' F'"],
  [10, "R U R' U R' F R F' R U2 R'"],
  [11, "r U R' U R' F R F' R U2 r'"],
  [12, "M' R' U' R U' R' U2 R U' R r'"],
  [13, "F U R U' R2 F' R U R U' R'"],
  [14, "R' F R U R' F' R F U' F'"],
  [15, "r' U' r R' U' R U r' U r"],
  [16, "r U r' R U R' U' r U' r'"],
  [17, "R U R' U R' F R F' U2 R' F R F'"],
  [18, "r U R' U R U2 r2 U' R U' R' U2 r"],
  [19, "r' R U R U R' U' M' R' F R F'"],
  [20, "r U R' U' M2 U R U' R' U' M'"],
  [21, "R U2 R' U' R U R' U' R U' R'"],
  [22, "R U2 R2 U' R2 U' R2 U2 R"],
  [23, "R2 D' R U2 R' D R U2 R"],
  [24, "r U R' U' r' F R F'"],
  [25, "F' r U R' U' r' F R"],
  [26, "R U2 R' U' R U' R'"],
  [27, "R U R' U R U2 R'"],
  [28, "r U R' U' M U R U' R'"],
  [29, "R U R' U' R U' R' F' U' F R U R'"],
  [30, "F R' F R2 U' R' U' R U R' F2"],
  [31, "R' U' F U R U' R' F' R"],
  [32, "L U F' U' L' U L F L'"],
  [33, "R U R' U' R' F R F'"],
  [34, "R U R2 U' R' F R U R U' F'"],
  [35, "R U2 R2 F R F' R U2 R'"],
  [36, "L' U' L U' L' U L U L F' L' F"],
  [37, "F R' F' R U R U' R'"],
  [38, "R U R' U R U' R' U' R' F R F'"],
  [39, "L F' L' U' L U F U' L'"],
  [40, "R' F R U R' U' F' U R"],
  [41, "R U R' U R U2 R' F R U R' U' F'"],
  [42, "R' U' R U' R' U2 R F R U R' U' F'"],
  [43, "F' U' L' U L F"],
  [44, "F U R U' R' F'"],
  [45, "F R U R' U' F'"],
  [46, "R' U' R' F R F' U R"],
  [47, "R' U' R' F R F' R' F R F' U R"],
  [48, "F R U R' U' R U R' U' F'"],
  [49, "r U' r2 U r2 U r2 U' r"],
  [50, "r' U r2 U' r2 U' r2 U r'"],
  [51, "f R U R' U' R U R' U' f'"],
  [52, "R U R' U R U' B U' B' R'"],
  [53, "r' U' R U' R' U R U' R' U2 r"],
  [54, "r U R' U R U' R' U R U2 r'"],
  [55, "R' F R U R U' R2 F' R2 U' R' U R U R'"],
  [56, "r U r' U R U' R' U R U' R' r U' r'"],
  [57, "R U R' U' M' U R U' r'"],
] as [number, string][]).map(([n, alg]) => ({ id: `oll-${n}`, name: `OLL ${n}`, alg }));

export const PLL: AlgCase[] = ([
  ["Aa", "x R' U R' D2 R U' R' D2 R2 x'"],
  ["Ab", "x R2 D2 R U R' D2 R U' R x'"],
  ["E", "x' R U' R' D R U R' D' R U R' D R U' R' D' x"],
  ["F", "R' U' F' R U R' U' R' F R2 U' R' U' R U R' U R"],
  ["Ga", "R2 U R' U R' U' R U' R2 U' D R' U R D'"],
  ["Gb", "R' U' R U D' R2 U R' U R U' R U' R2 D"],
  ["Gc", "R2 U' R U' R U R' U R2 U D' R U' R' D"],
  ["Gd", "R U R' U' D R2 U' R U' R' U R' U R2 D'"],
  ["H", "M2 U M2 U2 M2 U M2"],
  ["Ja", "R' U L' U2 R U' R' U2 R L"],
  ["Jb", "R U R' F' R U R' U' R' F R2 U' R'"],
  ["Na", "R U R' U R U R' F' R U R' U' R' F R2 U' R' U2 R U' R'"],
  ["Nb", "R' U R U' R' F' U' F R U R' F R' F' R U' R"],
  ["Ra", "R U' R' U' R U R D R' U' R D' R' U2 R'"],
  ["Rb", "R' U2 R U2 R' F R U R' U' R' F' R2"],
  ["T", "R U R' U' R' F R2 U' R' U' R U R' F'"],
  ["Ua", "M2 U M U2 M' U M2"],
  ["Ub", "M2 U' M U2 M' U' M2"],
  ["V", "R' U R' U' y R' F' R2 U' R' U R' F R F"],
  ["Y", "F R U' R' U' R U R' F' R U R' U' R' F R F'"],
  ["Z", "M' U M2 U M2 U M' U2 M2"],
] as [string, string][]).map(([n, alg]) => ({ id: `pll-${n}`, name: `${n} perm`, alg }));

/**
 * F2L 全部 41 种情况，槽位都在右前方，按“黄上绿前”的拿法描述。
 * 解法只用 R U R' 和 F' U F 这类三步小公式拼成，不求最快，求好记。
 */
export const F2L_GROUPS: AlgGroup[] = [
  { id: "basic", name: "先学这 4 种", items: [
    { id: "f2l-1", name: "白朝前，棱在右，绿朝上", alg: "U R U' R'", note: "最基本的插入，朝右开口" },
    { id: "f2l-2", name: "白朝右，棱在前，橙朝上", alg: "U' F' U F", note: "上一条的镜像，朝前开口" },
    { id: "f2l-3", name: "白朝右，棱在后，绿朝上", alg: "R U R'", note: "三步就能放进去" },
    { id: "f2l-4", name: "白朝前，棱在左，橙朝上", alg: "F' U' F", note: "上一条的镜像" },
  ] },
  { id: "front", name: "角在顶层，白朝前", items: [
    { id: "f2l-9", name: "白朝前，棱在前，橙朝上", alg: "U F' U F U' F' U' F" },
    { id: "f2l-11", name: "白朝前，棱在后，橙朝上", alg: "U F' U' F U' F' U' F" },
    { id: "f2l-15", name: "白朝前，棱在后，绿朝上", alg: "U' R U R' U2 R U' R'" },
    { id: "f2l-16", name: "白朝前，棱在左，绿朝上", alg: "U' R U2 R' U2 R U' R'" },
    { id: "f2l-14", name: "白朝前，棱在前，绿朝上", alg: "F' U F U2 R U R'" },
    { id: "f2l-13", name: "白朝前，棱在右，橙朝上", alg: "U' R U2 R' U F' U' F" },
  ] },
  { id: "right", name: "角在顶层，白朝右", items: [
    { id: "f2l-8", name: "白朝右，棱在右，绿朝上", alg: "U' R U' R' U R U R'" },
    { id: "f2l-10", name: "白朝右，棱在左，绿朝上", alg: "U' R U R' U R U R'" },
    { id: "f2l-20", name: "白朝右，棱在左，橙朝上", alg: "U F' U' F U2 F' U F" },
    { id: "f2l-19", name: "白朝右，棱在后，橙朝上", alg: "U F' U2 F U2 F' U F" },
    { id: "f2l-18", name: "白朝右，棱在右，橙朝上", alg: "R U' R' U2 F' U' F" },
    { id: "f2l-17", name: "白朝右，棱在前，绿朝上", alg: "U F' U2 F U' R U R'" },
  ] },
  { id: "up", name: "角在顶层，白朝上", items: [
    { id: "f2l-6", name: "白朝上，棱在右，绿朝上", alg: "R U2 R' U' R U R'" },
    { id: "f2l-7", name: "白朝上，棱在前，橙朝上", alg: "F' U2 F U F' U' F", note: "上一条的镜像" },
    { id: "f2l-25", name: "白朝上，棱在左，绿朝上", alg: "R U' R' U2 R U R'" },
    { id: "f2l-24", name: "白朝上，棱在后，橙朝上", alg: "U2 R U R' F' U' F" },
    { id: "f2l-23", name: "白朝上，棱在后，绿朝上", alg: "U R U2 R' U R U' R'" },
    { id: "f2l-26", name: "白朝上，棱在左，橙朝上", alg: "U' F' U2 F U' F' U F", note: "上一条的镜像" },
    { id: "f2l-22", name: "白朝上，棱在前，绿朝上", alg: "R U R' F' U F R U R'", note: "三个小公式连着做" },
    { id: "f2l-21", name: "白朝上，棱在右，橙朝上", alg: "F' U' F R U' R' F' U' F", note: "上一条的镜像" },
  ] },
  { id: "edge", name: "角在顶层，棱在槽里", items: [
    { id: "f2l-5", name: "白朝上，棱已归位", alg: "R U R' U' R U R' U' R U R'", note: "连做三遍右手公式，最后一个 U' 可以省掉" },
    { id: "f2l-12", name: "白朝上，棱在槽里但反了", alg: "R U' R' U F' U F", note: "先把棱带出来，再和角一起放回去" },
    { id: "f2l-27", name: "白朝前，棱已归位", alg: "U' R U' R' U2 R U' R'" },
    { id: "f2l-29", name: "白朝右，棱已归位", alg: "U R U R' U2 R U R'" },
    { id: "f2l-28", name: "白朝前，棱在槽里但反了", alg: "U' R U R' U F' U' F" },
    { id: "f2l-30", name: "白朝右，棱在槽里但反了", alg: "U F' U' F U' R U R'", note: "上一条的镜像" },
  ] },
  { id: "corner", name: "角在槽里，棱在顶层", items: [
    { id: "f2l-33", name: "角在槽里白朝前，绿朝上", alg: "R U' R' U R U' R'" },
    { id: "f2l-35", name: "角在槽里白朝右，绿朝上", alg: "R U R' U' R U R'" },
    { id: "f2l-31", name: "角已归位，绿朝上", alg: "U' F' U' F U R U R'" },
    { id: "f2l-32", name: "角已归位，橙朝上", alg: "R U2 R' U2 F' U' F" },
    { id: "f2l-34", name: "角在槽里白朝前，橙朝上", alg: "U' R U' R' F' U' F" },
    { id: "f2l-36", name: "角在槽里白朝右，橙朝上", alg: "U R U2 R' F' U2 F" },
  ] },
  { id: "both", name: "角和棱都在槽里", items: [
    { id: "f2l-38", name: "白朝前，棱没反", alg: "R U R' U' R U2 R' U' R U R'" },
    { id: "f2l-40", name: "白朝右，棱没反", alg: "R U' R' U R U2 R' U R U' R'" },
    { id: "f2l-39", name: "白朝前，棱也反了", alg: "F' U F R U' R' U2 R U R'" },
    { id: "f2l-41", name: "白朝右，棱也反了", alg: "R U' R' U2 R U R' F' U' F" },
    { id: "f2l-37", name: "角对了，只有棱反了", alg: "R U R' U2 R U2 R' U F' U' F" },
  ] },
];
export const F2L: AlgCase[] = F2L_GROUPS.flatMap((g) => g.items);

export interface BigAlg extends AlgCase { order: number; solvesTo: "reduced" | "solved" }
/** 高阶专用公式 */
export const BIG: BigAlg[] = [
  { id: "big-pair", order: 4, solvesTo: "reduced", name: "四阶合棱", alg: "Uw' R U R' F R' F' R Uw", note: "前层左右两侧，同色的两块在同一高度时使用" },
  { id: "big-oll", order: 4, solvesTo: "reduced", name: "四阶特殊情况一：单组棱翻色", alg: "Rw U2 x Rw U2 Rw U2 Rw' U2 Lw U2 Rw' U2 Rw U2 Rw' U2 Rw'", note: "也叫 OLL parity，三阶上不会出现" },
  { id: "big-pll", order: 4, solvesTo: "reduced", name: "四阶特殊情况二：两组棱对调", alg: "2R2 U2 2R2 Uw2 2R2 Uw2", note: "也叫 PLL parity，只转内层的 R" },
  { id: "big-5edge", order: 5, solvesTo: "reduced", name: "五阶最后一组棱翻色", alg: "Rw2 B2 U2 Lw U2 Rw' U2 Rw U2 F2 Rw F2 Lw' B2 Rw2", note: "两侧的棱块反了、中间的是对的" },
  { id: "big-6oll-out", order: 6, solvesTo: "reduced", name: "六阶：外侧一对棱翻色", alg: "Rw2 B2 U2 Lw U2 Rw' U2 Rw U2 F2 Rw F2 Lw' B2 Rw2", note: "一组四块里，靠外的两块反了" },
  { id: "big-6oll", order: 6, solvesTo: "reduced", name: "六阶：整组棱翻色", alg: "3Rw2 B2 U2 3Lw U2 3Rw' U2 3Rw U2 F2 3Rw F2 3Lw' B2 3Rw2", note: "同一条公式，把两层换成三层一起转" },
  { id: "big-6pll", order: 6, solvesTo: "reduced", name: "六阶：两组棱对调", alg: "3Rw2 R2 U2 3Rw2 R2 3Uw2 3Rw2 R2 3Uw2", note: "3Rw2 R2 合起来就是只转里面两层" },
];
