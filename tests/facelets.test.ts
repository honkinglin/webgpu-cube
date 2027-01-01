import { describe, expect, it } from "vitest";
import { learnHold } from "../src/content/practice";
import { nextHint } from "../src/core/coach";
import { CubeState, F, R, U, pieceKind } from "../src/core/cube";
import { cellAt, checkCells, readCells, type Cells, type Checked } from "../src/core/facelets";
import { parseAlg } from "../src/core/notation";
import { scramble } from "../src/core/scramble";

const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const start = (n: number) => (n % 2 ? learnHold(n) : new CubeState(n));
const texts = (c: Checked) => (c.ok ? [] : c.problems.map((p) => p.text()));
/** 把一块上的贴纸按顺序轮换 */
function cycle(s: CubeState, cells: Cells, pos: [number, number, number], faces: number[]) {
  const at = faces.map((f) => [f, cellAt(s.n, f, pos)] as const);
  const old = at.map(([f, i]) => cells[f][i]);
  at.forEach(([f, i], k) => { cells[f][i] = old[(k + old.length - 1) % old.length]; });
  return cells;
}

describe("录入实物颜色", () => {
  it("每一面的格子按正对着看的方向排", () => {
    const s = learnHold().applyAll(parseAlg("R U F", 3));
    // F 之后前面仍是一整面，左上角的贴纸同时属于左、上、前
    expect(cellAt(3, F, [0, 2, 2])).toBe(0);
    expect(cellAt(3, R, [2, 2, 2])).toBe(0);
    expect(cellAt(3, U, [0, 2, 2])).toBe(6);
    expect(cellAt(3, 3, [0, 0, 2])).toBe(0);
    expect(cellAt(3, 5, [2, 2, 0])).toBe(0);
    expect(cellAt(3, 1, [0, 2, 0])).toBe(0);
    expect(readCells(s)[F][0]).toBe(s.colorAt([0, 2, 2], F));
  });

  it.each([2, 3, 4, 5])("%i 阶：任意打乱都能认出来，且教练能带到复原", (n) => {
    for (let seed = 1; seed <= (n > 3 ? 25 : 120); seed++) {
      const s = start(n).applyAll(scramble(n, rng(seed * 31 + n)));
      const cells = readCells(s);
      const r = checkCells(n, cells);
      if (!r.ok) throw new Error(`seed ${seed}: ${texts(r)}`);
      expect(readCells(r.state)).toEqual(cells);
      for (let i = 0; i < 100; i++) {
        const h = nextHint(r.state);
        if (h.done) break;
        r.state.applyAll(parseAlg(h.tokens.join(" "), n));
      }
      expect(r.state.isSolved()).toBe(true);
    }
  }, 90000);

  it("二阶怎么拿都认得出来", () => {
    for (const turn of ["", "x", "y", "z", "x y", "z2 y'"])
      expect(checkCells(2, readCells(new CubeState(2).applyAll(parseAlg(`${turn} R U F2 R'`, 2)))).ok).toBe(true);
  });

  it("填错任意一格都会发现，并标出包含这一格的小块", () => {
    const s = learnHold().applyAll(scramble(3, rng(5)));
    const good = readCells(s);
    for (let face = 0; face < 6; face++) for (let i = 0; i < 9; i++) {
      if (i === 4) continue;
      for (let c = 0; c < 6; c++) {
        if (c === good[face][i]) continue;
        const cells = good.map((f) => [...f]);
        cells[face][i] = c;
        const r = checkCells(3, cells);
        expect(r.ok).toBe(false);
        if (!r.ok) expect(r.problems.some((p) => p.cells.some((x) => x.face === face && x.index === i)), `${face} ${i} ${c}`).toBe(true);
      }
    }
  });

  it.each([4, 5])("%i 阶：填错任意一格都会发现，并标出这一格", (n) => {
    const good = readCells(start(n).applyAll(scramble(n, rng(8))));
    for (let face = 0; face < 6; face++) for (let i = 0; i < n * n; i++) for (let c = 0; c < 6; c++) {
      // 五阶的正中心是锁住的
      if (c === good[face][i] || (n === 5 && i === 12)) continue;
      const cells = good.map((f) => [...f]);
      cells[face][i] = c;
      const r = checkCells(n, cells);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.problems.some((p) => p.cells.some((x) => x.face === face && x.index === i)), `${face} ${i} ${c}`).toBe(true);
    }
  }, 60000);
  it("四阶：棱填反了、中心放多了，都说得清楚", () => {
    const s = start(4), flip = cycle(s, readCells(s), [1, 3, 3], [U, F]);
    expect(texts(checkCells(4, flip))).toEqual([expect.stringMatching(/两块.*棱里，有一块的两格颜色填反了/)]);
    const cells = readCells(s);
    cells[F][5] = 2;
    expect(texts(checkCells(4, cells)).join()).toMatch(/正好 16 格.*白色的中心有 5 格，应该正好 4 格/);
  });
  it("五阶：中间棱块、侧棱、两类中心分开说", () => {
    const s = start(5), fresh = () => readCells(s);
    expect(texts(checkCells(5, cycle(s, fresh(), [2, 4, 4], [U, F])))).toEqual([expect.stringContaining("中间棱块的两种颜色反了")]);
    expect(texts(checkCells(5, cycle(s, fresh(), [1, 4, 4], [U, F])))).toEqual([expect.stringMatching(/^两块.*侧棱里，有一块/)]);
    // 前上与右上的侧面颜色互换：只换正中间的一对不可能，侧棱互换则真的转得出来
    const swap = (i: number, j: number) => { const c = fresh(); [c[F][i], c[R][j]] = [c[R][j], c[F][i]]; return checkCells(5, c); };
    expect(texts(swap(2, 2))).toEqual([expect.stringMatching(/位置互换.*中间棱块/)]);
    expect(swap(1, 1).ok).toBe(true);
    const mid = fresh(); mid[F][2] = mid[R][2];
    expect(texts(checkCells(5, mid)).join()).toMatch(/中间棱块出现了 2 次.*还缺.*中间棱块/);
    // 总数没错，但斜角和正边填串了
    const mixed = fresh(); mixed[F][6] = mixed[R][7]; mixed[R][7] = fresh()[F][6];
    const all = texts(checkCells(5, mixed)).join();
    expect(all).toMatch(/斜角上有 5 格/);
    expect(all).toMatch(/正边上有 5 格/);
  });
  it("说得出是哪一种错", () => {
    const s = learnHold();
    const fresh = () => readCells(s);
    expect(texts(checkCells(3, cycle(s, fresh(), [1, 2, 2], [U, F])))).toEqual([expect.stringContaining("棱块的两种颜色反了")]);
    // 前右上角：正对角尖看，U→R→F 是顺时针
    expect(texts(checkCells(3, cycle(s, fresh(), [2, 2, 2], [U, R, F])))).toEqual([expect.stringMatching(/角块被原地拧歪.*，逆时针/)]);
    expect(texts(checkCells(3, cycle(s, fresh(), [2, 2, 2], [U, F, R])))).toEqual([expect.stringMatching(/角块被原地拧歪.*，顺时针/)]);
    expect(texts(checkCells(3, cycle(s, fresh(), [2, 2, 2], [U, F])))).toEqual([expect.stringContaining("顺序反了"), expect.stringContaining("还缺")]);
    // 前上棱与右上棱的侧面颜色互换，等于两块棱对调
    const swapped = fresh();
    [swapped[F][1], swapped[R][1]] = [swapped[R][1], swapped[F][1]];
    expect(texts(checkCells(3, swapped))).toEqual([expect.stringContaining("位置互换")]);
    const dup = fresh();
    dup[F][1] = dup[R][1];
    expect(texts(checkCells(3, dup)).join()).toMatch(/正好 9 格.*出现了 2 次.*还缺/);
    const opposite = fresh();
    opposite[F][1] = 2;
    expect(texts(checkCells(3, opposite)).join()).toMatch(/黄色和白色|白色和黄色/);
  });

  it.each([2, 3, 4, 5])("%i 阶：把任意一个角拧歪都会发现，照提示拧回来就好", (n) => {
    for (let seed = 1; seed < 20; seed++) {
      const s = start(n).applyAll(scramble(n, rng(seed)));
      const q = s.cubies.filter((c) => pieceKind(n, c.home) === 3)[seed % 8];
      const f = (k: number) => k * 2 + (q.pos[k] ? 0 : 1);
      const even = q.pos.filter((v) => !v).length % 2 === 0;
      const clockwise = even ? [f(1), f(0), f(2)] : [f(1), f(2), f(0)];
      const cells = cycle(s, readCells(s), q.pos, clockwise);
      expect(texts(checkCells(n, cells))).toEqual([expect.stringMatching(/，逆时针/)]);
      expect(checkCells(n, cycle(s, cells, q.pos, [...clockwise].reverse())).ok).toBe(true);
    }
  });
});
