import {
  B, COLOR_NAMES, CubeState, D, F, L, R, U, faceNormal, faceOf, pieceKind, rotateVec,
  type Axis, type Cubie, type Sticker, type Vec3,
} from "./cube";
import { pieceName } from "./coach";
import { msg, t } from "../i18n/t";

/**
 * 从贴纸颜色还原魔方状态，并检查这颗魔方是否真的存在。
 *
 * cells[面][格] 是颜色编号，-1 表示还没填。每一面都按“正对着看”从左到右、从上到下排：
 * 侧面看过去时顶面在上；看顶面时前面在下；看底面时前面在上。
 */
export type Cells = number[][];
export interface CellRef { face: number; index: number }
export interface Problem { text: () => string; cells: CellRef[] }
export type Checked = { ok: true; state: CubeState } | { ok: false; problems: Problem[] };

export function cellPos(n: number, face: number, index: number): Vec3 {
  const r = Math.floor(index / n), c = index % n, m = n - 1;
  switch (face) {
    case F: return [c, m - r, m];
    case R: return [m, m - r, m - c];
    case B: return [m - c, m - r, 0];
    case L: return [0, m - r, c];
    case U: return [c, m, r];
    default: return [c, 0, m - r];
  }
}

const allCells = (n: number): CellRef[] =>
  [R, L, U, D, F, B].flatMap((face) => Array.from({ length: n * n }, (_, index) => ({ face, index })));

export const cellAt = (n: number, face: number, pos: Vec3) =>
  Array.from({ length: n * n }, (_, i) => i).find((i) => String(cellPos(n, face, i)) === String(pos))!;

export const readCells = (s: CubeState): Cells =>
  [R, L, U, D, F, B].map((face) => Array.from({ length: s.n ** 2 }, (_, i) => s.colorAt(cellPos(s.n, face, i), face)));

/** 24 种整体朝向 */
const BASES: Cubie["basis"][] = [];
{
  const seen = new Set<string>();
  const visit = (b: Cubie["basis"]) => {
    if (seen.has(String(b))) return;
    seen.add(String(b));
    BASES.push(b);
    for (const axis of [0, 1] as Axis[]) visit(b.map((v) => rotateVec(v, axis, 1)) as Cubie["basis"]);
  };
  visit([[1, 0, 0], [0, 1, 0], [0, 0, 1]]);
}
const turnBy = (b: Cubie["basis"], v: Vec3): Vec3 => [0, 1, 2].map((i) => b[0][i] * v[0] + b[1][i] * v[1] + b[2][i] * v[2] + 0) as Vec3;

interface Piece { pos: Vec3; kind: number; stickers: Sticker[]; cells: CellRef[] }

function piecesOf(n: number, cells: Cells): Piece[] {
  const map = new Map<string, Piece>();
  for (const ref of allCells(n)) {
    const pos = cellPos(n, ref.face, ref.index), key = String(pos);
    if (!map.has(key)) map.set(key, { pos, kind: pieceKind(n, pos), stickers: [], cells: [] });
    const p = map.get(key)!;
    p.stickers.push({ face: ref.face, color: cells[ref.face][ref.index] });
    p.cells.push(ref);
  }
  return [...map.values()];
}

/** 找出真实魔方上的哪一块、以什么朝向放在这里，会呈现这些颜色 */
function identify(blank: CubeState, p: Piece, used?: Set<string>): Cubie | null {
  const c = (blank.n - 1) / 2;
  for (const q of blank.cubies) {
    if (pieceKind(blank.n, q.home) !== p.kind || !p.stickers.every((s) => blank.hasSticker(q, s.color))) continue;
    if (used?.has(String(q.home))) continue;
    if (new Set(p.stickers.map((s) => s.color)).size !== p.kind) continue;
    for (const basis of BASES) {
      const at = turnBy(basis, [q.home[0] - c, q.home[1] - c, q.home[2] - c]);
      if (at.some((v, i) => v + c !== p.pos[i])) continue;
      if (p.stickers.every((s) => faceOf(turnBy(basis, faceNormal(s.color))) === s.face)) return { home: q.home, pos: p.pos, basis: [...basis] };
    }
  }
  return null;
}

const kindName = (kind: number) => t(kind === 3 ? msg("角块") : msg("棱块"));
const color = (c: number) => t(COLOR_NAMES[c]);
const name = (colors: number[]) => pieceName(colors);

function whyImpossible(p: Piece): () => string {
  const colors = p.stickers.map((s) => s.color);
  const twice = colors.find((c, i) => colors.indexOf(c) !== i);
  if (twice !== undefined) return () => t("这个{kind}上有两格都是{color}色。同一块上的颜色不会重复。", { kind: kindName(p.kind), color: color(twice) });
  const a = colors.find((c) => colors.includes(c ^ 1));
  if (a !== undefined) return () => t("这个{kind}同时有{a}色和{b}色。这两种颜色在相对的两面，不会出现在同一块上。", { kind: kindName(p.kind), a: color(a), b: color(a ^ 1) });
  return () => t("这个角块的三种颜色没错，但顺序反了，多半是其中两格填反了。");
}

/** 参考贴纸：有顶底色就看顶底色，否则看前后色。朝向的奇偶都以它为准 */
const main = (faces: number[]) => faces.find((f) => f === U || f === D) ?? faces.find((f) => f === F || f === B)!;

/** 角块被顺时针拧了几下（0、1、2） */
export function twistOf(s: CubeState, q: Cubie): number {
  const st = s.stickers(q);
  const [x, y, z] = [R, U, F].map((f) => st.find((k) => k.face >> 1 === f >> 1)!);
  // 正对角尖看，从顶底面开始顺时针数一圈
  const right = [x, y, z].filter((k) => k.face & 1).length % 2 === 0;
  return (right ? [y, x, z] : [y, z, x]).findIndex((k) => k.color === U || k.color === D);
}

function oddPermutation(qs: Cubie[]): boolean {
  const at = new Map(qs.map((q) => [String(q.pos), String(q.home)]));
  let odd = false;
  const seen = new Set<string>();
  for (const start of at.keys())
    for (let p = start, len = 0; !seen.has(p); p = at.get(p)!, len++) { seen.add(p); if (len) odd = !odd; }
  return odd;
}

/** 每一块都存在，但整体不可能由转动得到：说明有一处填错，或者实物被拧歪、拆装过 */
function unreachable(s: CubeState): Problem[] {
  const out: Problem[] = [];
  const edges = s.cubies.filter((q) => pieceKind(s.n, q.home) === 2 && s.n === 3);
  const corners = s.cubies.filter((q) => pieceKind(s.n, q.home) === 3);
  const flips = edges.filter((q) => {
    const st = s.stickers(q);
    return st.find((k) => k.face === main(st.map((x) => x.face)))!.color !== main(st.map((x) => x.color));
  }).length;
  if (flips % 2) out.push({ cells: [], text: () => t("有一个棱块的两种颜色反了。请对照实物检查每个棱块。如果都没填错，说明这颗魔方拆装过，要把任意一个棱块取下来，翻个面再装回去。") });
  const twist = corners.reduce((sum, q) => sum + twistOf(s, q), 0) % 3;
  if (twist) out.push({ cells: [], text: () => t("有一个角块被原地拧歪了。请对照实物检查每个角块。如果都没填错，捏住任意一个角块，{amount}拧一下，再把它改过来。", { amount: t(twist === 1 ? msg("逆时针") : msg("顺时针")) }) });
  // 二阶没有中心和棱，角块怎么交换都转得出来
  if (s.n === 3 && oddPermutation(corners) !== oddPermutation(edges))
    out.push({ cells: [], text: () => t("有两块的位置互换了。请对照实物再检查一遍。如果都没填错，说明这颗魔方拆装时装错了，要拆下任意两个棱块互换位置。") });
  return out;
}

/** 六面都填完后调用 */
export function checkCells(n: number, cells: Cells): Checked {
  const blank = new CubeState(n);
  const pieces = piecesOf(n, cells);
  const problems: Problem[] = [];
  const counts = COLOR_NAMES.map((_, c) => cells.flat().filter((x) => x === c).length);
  if (counts.some((k) => k !== n * n)) problems.push({ cells: [], text: () => t("每种颜色应该正好 {n} 格。颜色按键上标着多了或少了几格。", { n: n * n }) });

  const found: Cubie[] = [];
  const placed = new Map<string, Piece[]>();
  // 四阶每面有四个一样的中心，谁放哪都行，依次认领
  const used = new Set<string>(), crowded = new Set<number>();
  for (const p of pieces) {
    const loose = n > 3 && p.kind === 1;
    const q = identify(blank, p, loose ? used : undefined);
    if (loose) {
      if (q) { used.add(String(q.home)); found.push(q); } else crowded.add(p.stickers[0].color);
      continue;
    }
    if (!q) { problems.push({ cells: p.cells, text: whyImpossible(p) }); continue; }
    found.push(q);
    placed.set(String(q.home), [...(placed.get(String(q.home)) ?? []), p]);
  }
  for (const c of crowded) {
    const cells = pieces.filter((p) => p.kind === 1 && p.stickers[0].color === c).flatMap((p) => p.cells);
    problems.push({ cells, text: () => t("{color}色的中心有 {n} 格，应该正好 {max} 格，其中有填错的。", { color: color(c), n: cells.length, max: (n - 2) ** 2 }) });
  }
  // 四阶同样颜色的棱有两块，放在同一个位置时朝向总是相反，所以填反了会认成另一块
  const flipped = new Set<string>();
  if (n > 3) {
    const pairs = new Map<string, Piece[]>();
    for (const p of [...placed.values()].flat()) if (p.kind === 2) {
      const key = p.stickers.map((s) => s.color).sort().join();
      pairs.set(key, [...(pairs.get(key) ?? []), p]);
    }
    for (const [key, same] of pairs) {
      const piece = () => name(same[0].stickers.map((s) => s.color)), cells = same.flatMap((p) => p.cells);
      if (same.length > 2) problems.push({ cells, text: () => t("{piece}棱块出现了 {n} 次，但四阶上只有两块，其中有填错的。", { piece: piece(), n: same.length }) });
      else if (same.length === 2 && [...placed.values()].some((x) => x.includes(same[0]) && x.includes(same[1]))) {
        flipped.add(key);
        problems.push({ cells, text: () => t("两块{piece}棱里，有一块的两格颜色填反了。", { piece: piece() }) });
      }
    }
  }
  for (const same of placed.values())
    if (same.length > 1 && (n < 4 || same[0].kind === 3)) problems.push({
      cells: same.flatMap((p) => p.cells),
      text: () => t("{piece}{kind}出现了 {n} 次，但真正的魔方上只有一个，其中有填错的。", { piece: name(same[0].stickers.map((s) => s.color)), kind: kindName(same[0].kind), n: same.length }),
    });
  const missing = blank.cubies.filter((q) => !placed.has(String(q.home)) && !(n > 3 && pieceKind(n, q.home) === 1)
    && !flipped.has(blank.stickers(q).map((s) => s.color).sort().join()));
  if (missing.length === 1) {
    const colors = blank.stickers(missing[0]).map((s) => s.color);
    problems.push({ cells: [], text: () => t("还缺{piece}{kind}，填错的那一块应该就是它。", { piece: name(colors), kind: kindName(colors.length) }) });
  }
  if (problems.length) return { ok: false, problems };
  const state = new CubeState(n, found);
  const bad = unreachable(state);
  return bad.length ? { ok: false, problems: bad } : { ok: true, state };
}
