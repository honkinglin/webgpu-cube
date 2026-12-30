import { describe, expect, it } from "vitest";
import { CubeState, U, YELLOW, WHITE, pieceKind, type Cubie } from "../src/core/cube";
import { invertMoves, parseAlg } from "../src/core/notation";
import { BIG, F2L, OLL, PLL } from "../src/content/algs";

/** 黄色朝上、公式执行前的情况 */
const caseState = (alg: string, n = 3) =>
  new CubeState(n).applyAll(parseAlg("z2", n)).applyAll(invertMoves(parseAlg(alg, n)));

/** 以中心为参照，小块是否归位 */
function solvedPiece(s: CubeState, q: Cubie) {
  return s.stickers(q).every(({ face, color }) => {
    const p: [number, number, number] = [1, 1, 1];
    p[face >> 1] = face & 1 ? 0 : 2;
    return s.colorAt(p, face) === color;
  });
}
const f2l = (s: CubeState) => s.cubies.filter((q) => q.home[1] !== 0);
const topPattern = (s: CubeState) =>
  s.cubies.filter((q) => q.home[1] === 0 && pieceKind(3, q.home) > 1)
    .map((q) => q.pos.join("") + s.stickers(q).find((t) => t.color === YELLOW)!.face).sort().join("|");
const permPattern = (s: CubeState) => {
  const out: string[] = [];
  for (const q of s.cubies) if (q.pos[1] === 2) for (const t of s.stickers(q)) if (t.face !== U) out.push(q.pos.join("") + t.face + t.color);
  return out.sort().join("|");
};
/** 在 AUF（以及颜色整体轮换）下的规范形 */
function canonical(s: CubeState, pattern: (s: CubeState) => string, recolor: boolean) {
  const keys: string[] = [];
  for (let i = 0; i < 4; i++) for (let j = 0; j < (recolor ? 4 : 1); j++) {
    const c = s.clone();
    c.applyAll(parseAlg(Array(i).fill("U").join(" "), 3));
    let key = pattern(c);
    if (recolor) {
      const cyc = [4, 0, 5, 1];
      key = key.split("|").map((k) => k.slice(0, -1) + cyc[(cyc.indexOf(Number(k.slice(-1))) + j) % 4]).join("|");
    }
    keys.push(key);
  }
  return keys.sort()[0];
}

describe("公式库", () => {
  it.each(OLL.map((c) => [c.name, c.alg]))("%s 只影响顶层", (_, alg) => {
    const s = caseState(alg);
    expect(f2l(s).every((q) => solvedPiece(s, q))).toBe(true);
  });
  it("OLL 57 种情况互不重复，且都未完成", () => {
    const keys = new Set(OLL.map((c) => canonical(caseState(c.alg), topPattern, false)));
    keys.add(canonical(caseState(""), topPattern, false));
    expect(keys.size).toBe(58);
  });
  it.each(PLL.map((c) => [c.name, c.alg]))("%s 只交换顶层位置", (_, alg) => {
    const s = caseState(alg);
    expect(f2l(s).every((q) => solvedPiece(s, q))).toBe(true);
    expect(s.cubies.filter((q) => q.home[1] === 0).every((q) => s.stickers(q).find((t) => t.color === YELLOW)!.face === U)).toBe(true);
  });
  it("PLL 21 种情况互不重复", () => {
    const keys = new Set(PLL.map((c) => canonical(caseState(c.alg), permPattern, true)));
    keys.add(canonical(caseState(""), permPattern, true));
    expect(keys.size).toBe(22);
  });
  it.each(F2L.map((c) => [c.name, c.alg]))("F2L %s 只动一个槽位", (_, alg) => {
    const s = caseState(alg);
    const broken = f2l(s).filter((q) => !solvedPiece(s, q));
    // 有的情况棱已经归位，只差角
    expect([1, 2]).toContain(broken.length);
    expect(new Set(broken.map((q) => `${q.home[0]}${q.home[2]}`)).size).toBe(1);
  });
  it("F2L 情况互不重复", () => {
    const keys = F2L.map((c) => {
      const s = caseState(c.alg);
      return f2l(s).filter((q) => !solvedPiece(s, q)).map((q) => q.home.join("") + q.pos.join("") + s.stickers(q).map((t) => `${t.face}${t.color}`).join("")).join("|");
    });
    expect(new Set(keys).size).toBe(F2L.length);
  });
  it.each(BIG.map((c) => [c.name, c.alg, c.order] as const))("%s 不破坏中心", (_, alg, n) => {
    const s = caseState(alg, n);
    expect(s.isSolved()).toBe(false);
    const centers = new Map<number, Set<number>>();
    for (const q of s.cubies) if (pieceKind(n, q.home) === 1) {
      const [t] = s.stickers(q);
      centers.set(t.face, (centers.get(t.face) ?? new Set()).add(t.color));
    }
    expect([...centers.values()].every((c) => c.size === 1)).toBe(true);
  });
  it("白色与黄色相对", () => expect(WHITE ^ 1).toBe(YELLOW));
});
