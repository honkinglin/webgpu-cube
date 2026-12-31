import { describe, expect, it, vi } from "vitest";
import { CubeState } from "../src/core/cube";
import { readCells } from "../src/core/facelets";
import { scramble } from "../src/core/scramble";
import { SCAN_FACES, Scan } from "../src/stage/scan";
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

describe("复原手上的四阶", () => {
  it("逐格录入、公式做到一半关掉再打开，都能接着做到复原", () => {
    store.clear();
    let scan = open();
    scan.setOrder(4);
    const cells = readCells(new CubeState(4).applyAll(scramble(4, rng(11))));
    SCAN_FACES.forEach((face, i) => { scan.goFace(i); for (const c of cells[face]) scan.paint(c); });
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
      expect(i).toBeLessThan(600);
    }
    expect(scan.state!.isSolved()).toBe(true);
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
  });
});
