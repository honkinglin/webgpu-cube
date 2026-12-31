import { msg, t } from "../i18n/t";
import { type Axis, type Move, invertMove } from "./cube";

/**
 * 公式记号：
 *   R U F L D B     外层
 *   Rw / r          外侧两层一起转；3Rw 是外侧三层
 *   2R              只转从右数第 2 层（高阶用）
 *   M E S           中层，方向分别跟随 L D F
 *   x y z           整个魔方转，方向分别跟随 R U F
 * 后缀 ' 为逆时针，2 为 180°。括号只用来分组，解析时忽略。
 */
const TOKEN = /^(\d*)([RLUDFBrludfb]w?|[MESxyz])(2?)('?)$/;

const FACE_AXIS: Record<string, { axis: Axis; positive: boolean }> = {
  R: { axis: 0, positive: true }, L: { axis: 0, positive: false },
  U: { axis: 1, positive: true }, D: { axis: 1, positive: false },
  F: { axis: 2, positive: true }, B: { axis: 2, positive: false },
};
const SLICE: Record<string, string> = { M: "L", E: "D", S: "F" };
const ROTATION: Record<string, string> = { x: "R", y: "U", z: "F" };

export function tokenize(alg: string): string[] {
  return alg.replace(/[’‘]/g, "'").replace(/[()]/g, " ").split(/\s+/).filter(Boolean);
}

export function parseToken(token: string, n: number): Move {
  const m = TOKEN.exec(token);
  if (!m) throw new Error(`看不懂的记号：${token}`);
  const [, digits, body, two, prime] = m;
  const amount = (two ? 2 : 1) * (prime ? -1 : 1);
  const build = (face: string, from: number, to: number): Move => {
    const { axis, positive } = FACE_AXIS[face];
    // from/to 是从该面往里数的层号；从正面看顺时针 = 绕正轴 -90°
    return positive
      ? { axis, from: n - 1 - to, to: n - 1 - from, turns: -amount }
      : { axis, from, to, turns: amount };
  };
  if (ROTATION[body]) return build(ROTATION[body], 0, n - 1);
  if (SLICE[body]) return build(SLICE[body], 1, n - 2);
  const wide = body.length === 2 || body !== body.toUpperCase();
  const face = body[0].toUpperCase();
  const depth = digits ? Number(digits) : wide ? 2 : 1;
  if (depth < 1 || depth > n) throw new Error(`${n} 阶魔方没有这一层：${token}`);
  return wide ? build(face, 0, depth - 1) : build(face, depth - 1, depth - 1);
}

export const parseAlg = (alg: string, n: number): Move[] => tokenize(alg).map((t) => parseToken(t, n));

export function invertToken(token: string): string {
  if (token.includes("2'") || /[A-Za-z]2$/.test(token)) return token.replace("2'", "2");
  return token.endsWith("'") ? token.slice(0, -1) : token + "'";
}
export const invertAlg = (alg: string) => tokenize(alg).reverse().map(invertToken).join(" ");
export const invertMoves = (moves: Move[]) => [...moves].reverse().map(invertMove);

/** 把一次转动写回记号，用于显示手动拖拽的步骤 */
export function moveToToken(m: Move, n: number): string {
  const t = ((m.turns % 4) + 4) % 4;
  const suffix = (positive: boolean) => (t === 2 ? "2" : (t === 3) === positive ? "" : "'");
  if (m.from === 0 && m.to === n - 1) return "xyz"[m.axis] + suffix(true);
  const upper = m.to === n - 1 || (m.from !== 0 && m.from >= (n - 1) / 2 && m.from + m.to !== n - 1)
    || (n > 3 && m.from === m.to && m.from === (n - 1) / 2);
  // 五阶以上的 M 是中间好几层一起转，只转正中间一层要写成 3R 这样
  if (n === 3 && m.from === 1 && m.to === 1)
    return "MES"[m.axis] + suffix(m.axis === 2);
  const name = (upper ? "RUF" : "LDB")[m.axis];
  const near = upper ? n - 1 - m.to : m.from;
  const far = upper ? n - 1 - m.from : m.to;
  const s = suffix(upper);
  if (near === 0) return far === 0 ? name + s : `${far > 1 ? far + 1 : ""}${name}w${s}`;
  return `${near + 1}${name}${s}`;
}

const LAYER: Record<string, string> = {
  R: msg("右层"), L: msg("左层"), U: msg("顶层"), D: msg("底层"), F: msg("前层"), B: msg("后层"),
};
const SIDE: Record<string, string> = {
  R: msg("右"), L: msg("左"), U: msg("顶"), D: msg("底"), F: msg("前"), B: msg("后"),
};
const AROUND: Record<string, string> = { x: msg("右面"), y: msg("顶面"), z: msg("前面") };
/** 依次是：不带后缀、带撇、半圈 */
const MIDDLE: Record<string, string[]> = {
  M: [msg("左右之间的中层，向下拨 90°"), msg("左右之间的中层，向上推 90°"), msg("左右之间的中层转半圈")],
  E: [msg("上下之间的中层，跟底层同方向转 90°"), msg("上下之间的中层，跟底层反方向转 90°"), msg("上下之间的中层转半圈")],
  S: [msg("前后之间的中层，跟前层同方向转 90°"), msg("前后之间的中层，跟前层反方向转 90°"), msg("前后之间的中层转半圈")],
};
/** 给新手看的白话解释 */
export function describeToken(token: string): string {
  const m = TOKEN.exec(token);
  if (!m) return token;
  const [, digits, body, two, prime] = m;
  const amount = two ? t("转半圈") : prime ? t("逆时针转 90°") : t("顺时针转 90°");
  if (ROTATION[body]) return t("整个魔方绕{face}{amount}，各层不动", { face: t(AROUND[body]), amount });
  if (MIDDLE[body]) return t(MIDDLE[body][two ? 2 : prime ? 1 : 0]);
  const face = body[0].toUpperCase();
  const wide = body.length === 2 || body !== face;
  const side = t(SIDE[face]);
  if (wide) return t("{side}侧外面 {n} 层一起{amount}", { side, n: digits || 2, amount });
  if (digits && digits !== "1") return t("从{side}侧数第 {n} 层，单独{amount}", { side, n: digits, amount });
  return t("{layer}{amount}", { layer: t(LAYER[face]), amount });
}
