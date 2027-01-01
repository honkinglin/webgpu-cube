import { describe, expect, it, vi } from "vitest";
import { learnHold } from "../src/content/practice";
import { CubeState } from "../src/core/cube";
import { readCells } from "../src/core/facelets";
import { scramble } from "../src/core/scramble";
import { SCAN_FACES, Scan, type ScanOrder } from "../src/stage/scan";
import type { Stage } from "../src/stage/stage";
import { FakeStage } from "./fake-stage";

const store = vi.hoisted(() => {
  const data = new Map<string, string>();
  Object.assign(globalThis, {
    addEventListener: () => {},
    localStorage: { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) },
  });
  return data;
});
class ScanStage extends FakeStage { resetView() {} lookAtFace() {} setPaint() {} }
const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const open = () => { const s = new Scan(); s.attach(new ScanStage() as unknown as Stage); return s; };

describe("复原手上的四阶和五阶", () => {
  it.each([4, 5] as ScanOrder[])("%i 阶：逐格录入、公式做到一半关掉再打开，都能接着做到复原", (n) => {
    store.clear();
    let scan = open();
    scan.setOrder(n);
    const cells = readCells((n === 5 ? learnHold(5) : new CubeState(n)).applyAll(scramble(n, rng(11))));
    SCAN_FACES.forEach((face, i) => { scan.goFace(i); cells[face].forEach((c, k) => { if (!scan.locked(k)) scan.paint(c); }); });
    scan.check();
    expect(scan.problems).toBeNull();
    for (let i = 0; scan.active; i++) {
      const { tokens } = scan.active, step = scan.step;
      if (i % 7 === 3) {
        scan.detach();
        scan = open();
        expect([scan.active!.tokens, scan.step]).toEqual([tokens, step]);
      }
      scan.next();
      expect(i).toBeLessThan(900);
    }
    expect(scan.state!.isSolved()).toBe(true);
  }, 60000);
  it("五阶的正中心先填好，不能改；退格会跳过它", () => {
    store.clear();
    const scan = open();
    scan.setOrder(5);
    expect(scan.grid.flat().filter((c) => c >= 0)).toHaveLength(6);
    expect(scan.started).toBe(false);
    const middle = scan.grid[scan.face][12];
    for (let i = 0; i < 13; i++) scan.paint(1);
    expect([scan.grid[scan.face][12], scan.cursor]).toEqual([middle, 14]);
    scan.erase(); scan.erase();
    expect([scan.grid[scan.face][12], scan.cursor]).toEqual([middle, 11]);
  });
  it("以前只存了二阶和三阶的记录还能用", () => {
    store.clear();
    const old = new Scan();
    old.paint(2);
    const cells = { 2: old.cells[2], 3: old.cells[3] };
    store.set("twist:scan", JSON.stringify({ order: 3, cells, at: 0, solving: null, steps: 0 }));
    const scan = new Scan();
    expect(scan.grid[SCAN_FACES[0]][0]).toBe(2);
    scan.setOrder(4);
    expect(scan.grid.flat()).toEqual(Array(96).fill(-1));
    scan.setOrder(5);
    expect(scan.grid.flat().filter((c) => c < 0)).toHaveLength(144);
  });
});
