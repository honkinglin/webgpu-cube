/**
 * 花样图案：从复原好的三阶开始，照着转就能拼出来。
 * 全部只转外层，屏幕上的按键和手上的实物都能直接做。改动后跑 npm test，会核对每一面的样子。
 */
export interface Pattern { id: string; name: string; note: string; alg: string }

export const PATTERNS: Pattern[] = [
  { id: "checker", name: "棋盘", note: "六面都变成两色相间的格子。每一步都是转半圈，往哪边转都一样。", alg: "R2 L2 U2 D2 F2 B2" },
  { id: "h", name: "字母 H", note: "前后两面会出现字母 H，也只用转半圈。", alg: "R2 L2 U2 R2 L2 D2" },
  { id: "dots", name: "六个圆点", note: "每一面只剩中间一格是原来的颜色。", alg: "U D' R L' F B' U D'" },
  { id: "tetris", name: "俄罗斯方块", note: "每一面都是两块拐角，围着中间一格。", alg: "L R F B U' D' L' R'" },
  { id: "plus", name: "十字", note: "每一面中间是一个完整的十字，四个角换成另一种颜色。", alg: "U F B' L2 U2 L2 F' B U2 L2 U" },
  { id: "snake", name: "小蛇", note: "一条彩带绕着魔方转一圈。", alg: "L U B' U' R L' B R' F B' D R D' F'" },
  { id: "cube", name: "方块套方块", note: "大魔方的角上藏着一颗小魔方。", alg: "F L F U' R U F2 L2 U' L' B D' B' L2 U" },
  { id: "nest", name: "三层方块", note: "小魔方里面还有一颗更小的，一共三层。", alg: "U' L' U' F' R2 B' R F U B2 U B' L U' F U R F'" },
  { id: "flip", name: "全部翻面", note: "12 块棱都在原位，却全翻了面。这是最难的打乱之一，任何三阶打乱最多 20 步就能复原，它正好要 20 步。", alg: "U R2 F B R B2 R U2 L B2 R U' D' R2 F R' L B2 U2 F2" },
];
