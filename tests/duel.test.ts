import { beforeEach, describe, expect, it, vi } from "vitest";
import { CubeState } from "../src/core/cube";
import { invertMoves, moveToToken, parseAlg } from "../src/core/notation";
import { scramble } from "../src/core/scramble";
import { decodeChallenge, encodeChallenge } from "../src/core/share";
import { Duel } from "../src/stage/duel";
import { records } from "../src/stage/records";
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
let clock = 0;
beforeEach(() => {
  store.clear();
  clock = 1000;
  vi.spyOn(performance, "now").mockImplementation(() => clock);
});
const LINK = "3/R.U-.F2/100", OTHER = "2/R.U.R-/5000h";
function open(link: string) {
  const d = new Duel(), stage = new FakeStage();
  d.open(link);
  d.attach(stage as unknown as Stage);
  return d;
}
function solve(d: Duel, each: number) {
  for (const m of invertMoves(parseAlg(d.scrambled, d.order))) { clock += each; d.input(moveToToken(m, d.order)); }
}

describe("打乱链接", () => {
  it("2 到 10 阶写进链接再读回来，是同一颗、同一个成绩", () => {
    for (let n = 2; n <= 10; n++) for (let k = 0; k < 20; k++) {
      const moves = scramble(n), c = { order: n, alg: moves.map((m) => moveToToken(m, n)).join(" "), ms: 83450, help: (k % 3) as 0 | 1 | 2 };
      const link = encodeChallenge(c);
      expect(link).toMatch(/^[\w./-]*\w$/);
      expect(link.length).toBeLessThan(800);
      const back = decodeChallenge(link)!;
      expect(back).toEqual(c);
      expect(JSON.stringify(new CubeState(n).applyAll(parseAlg(back.alg, n)).cubies)).toBe(JSON.stringify(new CubeState(n).applyAll(moves).cubies));
    }
  });
  it("截断、改过、乱写的都不认", () => {
    expect(decodeChallenge(LINK)).toBeTruthy();
    for (const bad of ["", "3", "3/R.U-", "3/R.U-/", "1/R/100", "11/R/100", "3/Q.U/100", "3/R..U/100", "3/5R/100", "3/R.R-/100", "3/R/0", "3/R/99999999", "3/R/100x", "3/<b>/100", `3/${"R.".repeat(300)}U/100`])
      expect(decodeChallenge(bad), bad).toBeNull();
  });
});

describe("和朋友比", () => {
  it("拿到同一个打乱，只记最快的一次，也进成绩历史", async () => {
    const d = open(LINK);
    d.input("R");
    expect(d.state.isSolved()).toBe(true);
    await d.scramble();
    expect(d.scrambled).toBe("R U' F2");
    solve(d, 400);
    expect(d.mine).toEqual({ ms: 800, help: 0 });
    await d.scramble();
    solve(d, 600);
    expect(d.mine!.ms).toBe(800);
    expect(records.list(3).slice(-2).map((s) => s.alg)).toEqual(["R U' F2", "R U' F2"]);
  });
  it("刷新接着拧；换一个链接重新开始，阶数跟着变", async () => {
    const d = open(LINK);
    await d.scramble();
    clock += 100;
    d.input("F2");
    d.detach();
    const again = open(LINK);
    expect([again.timer, again.scrambled, again.history.length]).toEqual(["ready", "R U' F2", 1]);
    again.open(OTHER);
    expect([again.order, again.sealed, again.mine, again.state.n]).toEqual([2, true, null, 2]);
    await again.scramble();
    solve(again, 10);
    expect(again.mine).toBeTruthy();
  });
  it("链接坏了什么都不能转，也不动存着的进度", async () => {
    const d = open(LINK);
    await d.scramble();
    d.detach();
    const before = store.get("twist:cube-duel");
    const bad = open("3/R.U");
    await bad.scramble();
    bad.input("R");
    bad.detach();
    expect([bad.friend, bad.sealed, bad.state.isSolved()]).toEqual([null, true, true]);
    expect(store.get("twist:cube-duel")).toBe(before);
    expect(open(LINK).timer).toBe("ready");
  });
});
