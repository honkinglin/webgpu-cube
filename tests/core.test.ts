import { describe, expect, it } from "vitest";
import { CubeState } from "../src/core/cube";
import { invertAlg, invertMoves, moveToToken, parseAlg, parseToken, tokenize } from "../src/core/notation";
import { scramble } from "../src/core/scramble";
import { nextHint, stagesFor } from "../src/core/coach";

/** 固定种子，失败可复现 */
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pose = (s: CubeState) => JSON.stringify(s);
const run = (alg: string, n = 3) => new CubeState(n).applyAll(parseAlg(alg, n));

describe("魔方模型", () => {
  it("小块数量", () => {
    expect([2, 3, 4, 10].map((n) => new CubeState(n).cubies.length)).toEqual([8, 26, 56, 488]);
  });
  it("R 把前面的贴纸带到顶面", () => {
    expect(run("R").colorAt([2, 2, 1], 2)).toBe(4);
    expect(run("U").colorAt([0, 2, 1], 1)).toBe(4);
    expect(run("F").colorAt([2, 1, 2], 0)).toBe(2);
  });
  it("(R U R' U')6 回到原状", () => {
    expect(run("R U R' U' ".repeat(6)).isSolved()).toBe(true);
    expect(run("R U R' U'").isSolved()).toBe(false);
  });
  it("整体旋转不影响复原判断", () => expect(run("x y z'").isSolved()).toBe(true));
  it("中层与外层的关系", () => {
    expect(pose(run("M"))).toBe(pose(run("x' R L'")));
    expect(pose(run("E"))).toBe(pose(run("y' U D'")));
    expect(pose(run("S"))).toBe(pose(run("z F' B")));
  });
  it.each([2, 3, 4, 5, 6, 7, 10])("%i 阶：打乱再倒放会复原", (n) => {
    const m = scramble(n, rng(n));
    const s = new CubeState(n).applyAll(m);
    expect(s.isSolved()).toBe(false);
    expect(pose(s.applyAll(invertMoves(m)))).toBe(pose(new CubeState(n)));
  });
});

describe("记号", () => {
  it("支持括号与弯引号", () => expect(tokenize("(R U R’ U’)")).toEqual(["R", "U", "R'", "U'"]));
  it("逆公式", () => expect(invertAlg("R U2 F' Rw2")).toBe("Rw2 F U2 R'"));
  it("不认识的记号会报错", () => {
    expect(() => parseToken("Q", 3)).toThrow();
    expect(() => parseToken("5R", 3)).toThrow();
  });
  it.each([3, 4, 5, 6, 7])("%i 阶：转动与记号可以互转", (n) => {
    const names = ["R", "L'", "U2", "D", "F'", "B", "Rw", "Lw'", "Uw2", "x", "y'", "z2", "2R", "2L'", "2U", "2B", ...(n % 2 ? ["2D'"] : []), ...(n === 3 ? ["M", "E'", "S"] : [])];
    for (const t of names) {
      const m = parseToken(t, n);
      const back = parseToken(moveToToken(m, n), n);
      expect(pose(new CubeState(n).apply(back)), t).toBe(pose(new CubeState(n).apply(m)));
    }
  });
});

describe("教练", () => {
  it.each([[3, 400], [2, 400]])("%i 阶：%i 个随机打乱都能一步步教到复原，且阶段不倒退", (n, count) => {
    let longest = 0;
    for (let seed = 0; seed < count; seed++) {
      const random = rng(seed * 7 + n);
      const s = new CubeState(n).applyAll(scramble(n, random));
      s.applyAll(parseAlg(["", "x", "z'", "x2 y"][seed % 4], n));
      let stage = 0, steps = 0, moves = 0;
      for (;;) {
        const h = nextHint(s);
        if (h.done) break;
        expect(h.tokens.length).toBeGreaterThan(0);
        expect(h.stage).toBeGreaterThanOrEqual(stage);
        stage = h.stage;
        moves += h.tokens.length;
        s.applyAll(parseAlg(h.tokens.join(" "), n));
        expect(++steps, `seed ${seed}`).toBeLessThan(40);
      }
      expect(s.isSolved()).toBe(true);
      longest = Math.max(longest, moves);
    }
    expect(longest).toBeLessThan(260);
  }, 60000);
  it("六阶以上没有教练", () => expect(stagesFor(6)).toEqual([]));
});
