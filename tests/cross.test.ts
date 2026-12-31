import { beforeEach, describe, expect, it, vi } from "vitest";
import { drillDone } from "../src/content/drill";
import { crossDepth, solveCross } from "../src/core/cross";
import { CubeState } from "../src/core/cube";
import { parseAlg, parseToken } from "../src/core/notation";
import { scramble } from "../src/core/scramble";
import { CROSS_LEVELS, CrossDrill, countSteps, crossState, type CrossRun } from "../src/stage/cross";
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
vi.setConfig({ testTimeout: 60000 });
beforeEach(() => store.clear());
const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const BOTTOM = { id: "", name: "", alg: "", step: "bottom" } as const;
const OUTER = [..."RLUDFB"].flatMap((f) => ["", "'", "2"].map((x) => f + x));

describe("底层十字", () => {
  it("两千个随机打乱，怎么拿都行：照着做刚好拼好，而且不超过 8 步", () => {
    const random = rng(3), holds = ["", "z2", "x", "x' y", "z y2", "z' y'"];
    for (let n = 0; n < 2000; n++) {
      const s = new CubeState(3).applyAll([...scramble(3, random), ...parseAlg(holds[n % 6], 3)]), depth = crossDepth(s), tokens = solveCross(s);
      expect(tokens.length).toBe(depth);
      expect(depth).toBeLessThanOrEqual(8);
      tokens.forEach((x, i) => { if (drillDone("f2l", s, BOTTOM)) throw new Error(`第 ${i} 步前就好了`); s.apply(parseToken(x, 3)); });
      expect(drillDone("f2l", s, BOTTOM)).toBe(true);
    }
  });

  it("确实最短：不看答案，挨个试三步以内的所有转法核对", () => {
    const random = rng(9);
    const reach = (s: CubeState, left: number): boolean => drillDone("f2l", s, BOTTOM) || (left > 0 && OUTER.some((x) => reach(s.clone().apply(parseToken(x, 3)), left - 1)));
    for (let n = 0; n < 6; n++) {
      const s = crossState(CROSS_LEVELS[0], random), d = crossDepth(s);
      expect(reach(s, d - 1)).toBe(false);
      expect(reach(s, d)).toBe(true);
    }
  });

  it.each(CROSS_LEVELS)("$name：出的题都在范围里", (level) => {
    const random = rng(21);
    for (let n = 0; n < 200; n++) {
      const d = crossDepth(crossState(level, random));
      expect(d).toBeGreaterThanOrEqual(level.min);
      expect(d).toBeLessThanOrEqual(level.max);
    }
  });

  it("数步数：同一层连着转算一步，转回来不算，换拿法不算", () =>
    expect(["R R", "R R'", "R L R", "y R2", "R U U' R", "F F F"].map((x) => countSteps(parseAlg(x, 3)))).toEqual([1, 0, 3, 1, 1, 1]));

  const open = () => {
    const stage = new FakeStage(), cross = new CrossDrill();
    cross.attach(stage as unknown as Stage);
    return { stage, cross, saved: () => (JSON.parse(store.get("twist:cross") ?? "{}") as Record<string, CrossRun[]>)["3"] ?? [] };
  };
  const play = (cross: CrossDrill, tokens = solveCross(cross.state)) => { for (const x of tokens) cross.input(x); };

  it("自己做对记成绩；重做同一题不记；看过提示的不算进平均", () => {
    const { cross, saved } = open();
    play(cross);
    expect(cross.phase).toBe("done");
    expect(cross.steps).toBe(cross.best);
    expect(saved().length).toBe(1);
    cross.again(true);
    expect(cross.tokens?.length).toBe(cross.best);
    play(cross);
    expect([cross.phase, cross.replay, saved().length]).toEqual(["done", true, 1]);
    cross.next();
    expect(cross.replay).toBe(false);
    cross.hint();
    play(cross);
    expect(saved().map((r) => !!r.help)).toEqual([false, true]);
    expect(cross.stats).toMatchObject({ n: 1, perfect: 1, extra: { now: 0 } });
  });

  it("转到一半求助，从眼前接着教；多转的步数照实记", () => {
    const { cross, saved } = open();
    const best = cross.best;
    cross.input("U");
    cross.input("D");
    cross.hint();
    expect(cross.tokens).toEqual(solveCross(cross.state));
    play(cross);
    expect(cross.phase).toBe("done");
    expect(saved()[0].best).toBe(best);
    expect(saved()[0].moves).toBeGreaterThanOrEqual(best);
  });

  it("跟着提示转错会退回来，做到一半能重来，重来还是同一题", async () => {
    const { cross } = open();
    const before = JSON.stringify(cross.state);
    cross.hint();
    cross.input(OUTER.find((x) => x[0] !== cross.tokens![0][0])!);
    expect(cross.message?.good).toBe(false);
    await vi.waitFor(() => expect(cross.busy).toBe(false));
    expect(JSON.stringify(cross.state)).toBe(before);
    cross.input(cross.tokens![0]);
    cross.again();
    expect(JSON.stringify(cross.state)).toBe(before);
    expect(cross.phase).toBe("ready");
  });
});
