import { describe, expect, it, vi } from "vitest";
import { CASES, drillDone } from "../src/content/drill";
import { TOP_STEPS, findCase, topLevel, type TopMode } from "../src/content/top";
import { nextHint, stageOf } from "../src/core/coach";
import { solveCross } from "../src/core/cross";
import { CubeState, WHITE, YELLOW, isRotation, pieceKind, rotateFace, type Axis, type Move } from "../src/core/cube";
import { invertMoves, moveToToken, parseAlg, parseToken } from "../src/core/notation";
import { scramble } from "../src/core/scramble";
import { slowest, splitSolve, type Splits, type Timed } from "../src/core/splits";
import { splitTrend, type Solve } from "../src/stage/records";

vi.setConfig({ testTimeout: 60000 });
// 想多跑一些：SPLITS=1000 FROM=1 npx vitest run tests/splits.test.ts
const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const ROUNDS = Number(env.SPLITS ?? 60), FROM = Number(env.FROM ?? 1);
const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const Z2 = parseAlg("z2", 3)[0];
const total = (s: Splits) => s.steps.reduce((n, x) => n + (x ? x[0] + x[1] : 0), 0);

/** 白底时拼好了几组，和被测代码分开写 */
function pairsDone(s: CubeState): number {
  const center: number[] = [];
  for (const q of s.cubies) if (pieceKind(3, q.home) === 1) center[s.stickers(q)[0].face] = s.stickers(q)[0].color;
  const good = (cs: number[]) => {
    const q = s.cubies.find((x) => { const y = s.stickers(x).map((z) => z.color); return y.length === cs.length && cs.every((c) => y.includes(c)); })!;
    return s.stickers(q).every((x) => center[x.face] === x.color);
  };
  return [[0, 4], [0, 5], [1, 4], [1, 5]].filter((p) => good(p) && good([...p, WHITE])).length;
}

/** 模拟提速选手：十字，四组角棱，顶层。每一步先看一会儿再转 */
function speed(mode: TopMode, random: () => number) {
  const pick = <T,>(list: T[]) => list[Math.floor(random() * list.length)];
  const mix = scramble(3, random), s = new CubeState(3).applyAll(mix), log: Timed[] = [];
  let at = 0;
  const go = (tokens: string[]) => { for (const x of tokens) { if (log.length && s.isSolved()) return; const m = parseToken(x, 3); s.apply(m); log.push([m, (at += 50 + Math.floor(random() * 200))]); } };
  const crossed = () => drillDone("f2l", s, { id: "", name: "", alg: "", step: "bottom" });
  s.apply(Z2);
  log.push([Z2, 0]);
  go(solveCross(s));
  let have = pairsDone(s);
  const early = have;
  while (have < 4) {
    at += Math.floor(random() * 3000);
    let done = false;
    const auf = ["", "U", "U2", "U'"];
    search: for (const c of CASES.f2l) for (const u of auf) {
      const tokens = [...(u ? [u] : []), ...c.alg.split(" ")], x = s.clone().applyAll(parseAlg(tokens.join(" "), 3));
      if (pairsDone(x) === have + 1 && drillDone("f2l", x, { id: "", name: "", alg: "", step: "bottom" })) { go(tokens); done = true; break search; }
    }
    // 要的块卡在别的槽里，先带出来，不能弄坏拼好的
    if (!done) {
      const free = ["R U R'", "L' U' L", "R' U' R", "L U L'"].filter((a) => pairsDone(s.clone().applyAll(parseAlg(a, 3))) >= have);
      go([...pick(free).split(" "), pick(["U", "U2", "U'"])]);
    }
    if (!crossed()) throw new Error("十字坏了");
    have = pairsDone(s);
  }
  for (const step of TOP_STEPS[mode]) {
    if (topLevel(s) < step.level) { at += Math.floor(random() * 3000); go(findCase(s, step).solution); }
  }
  // 从头再放一遍，记下每一步第一次做到的时刻
  const x = new CubeState(3).applyAll(mix), ends: number[] = [];
  for (const [m, t] of log) {
    x.apply(m);
    const crossOk = drillDone("f2l", x, { id: "", name: "", alg: "", step: "bottom" }), n = crossOk ? pairsDone(x) : -1, top = n === 4 ? topLevel(x) : -1;
    [crossOk, n >= 1, n >= 2, n >= 3, n >= 4, top >= 2, top >= 4].forEach((ok, i) => { if (ok) ends[i] ??= t; });
  }
  return { mix, log, early, ends, s };
}

/** 把整个过程换一种拿法，底面就换了颜色 */
const turned = (m: Move, axis: Axis, k: number): Move => {
  const face = rotateFace(m.axis * 2, axis, k), flip = face & 1;
  return { axis: (face >> 1) as Axis, from: flip ? 2 - m.to : m.from, to: flip ? 2 - m.from : m.to, turns: flip ? -m.turns : m.turns };
};

describe("整颗分步用时", () => {
  it.each(["two", "full"] as TopMode[])("提速拼法（%s）：每一步不漏不重，加起来等于总时间", (mode) => {
    const random = rng(FROM * 7919 + (mode === "two" ? 1 : 2));
    let sure = 0;
    for (let n = 0; n < ROUNDS; n++) {
      const run = speed(mode, random), start = new CubeState(3).applyAll(run.mix);
      const got = splitSolve(start, run.log), end = run.log.at(-1)![1];
      expect(run.s.isSolved()).toBe(true);
      if (run.early > 1) continue;
      if (!got) continue; // 十字拼好时碰巧已有三个角到位，不硬分
      expect(total(got)).toBe(end);
      // 碰巧有角或棱一开始就在位，两种拼法会很像，只允许极少数
      if (got.way !== "pairs") continue;
      sure++;
      expect(got.steps.length).toBe(7);
      // 按累计用时核对每一步结束的时刻
      let sum = 0;
      const ends = got.steps.map((x) => (sum += x ? x[0] + x[1] : 0));
      expect(ends).toEqual(run.ends);
      for (const x of got.steps) if (x) expect(Math.min(...x)).toBeGreaterThanOrEqual(0);
    }
    if (env.SPLITS) console.info(`认对 ${sure}/${ROUNDS}`);
    expect(sure).toBeGreaterThan(ROUNDS * 0.95);
  });

  it("换别的颜色作底，分出来一样", () => {
    const random = rng(FROM * 31);
    for (let n = 0; n < 15; n++) {
      const run = speed("two", random), base = splitSolve(new CubeState(3).applyAll(run.mix), run.log);
      for (const [axis, k] of [[0, 1], [0, 2], [2, 1], [2, 3], [1, 1]] as [Axis, number][]) {
        const mix = run.mix.map((m) => turned(m, axis, k)), log = run.log.map(([m, at]): Timed => [turned(m, axis, k), at]);
        expect(splitSolve(new CubeState(3).applyAll(mix), log)).toEqual(base);
      }
    }
  });

  it("入门的拼法：跟着教练一层层拼，每一步结束的时刻和教练的阶段对得上", () => {
    const random = rng(FROM * 101);
    let n = 0, sure = 0;
    for (; n < ROUNDS; n++) {
      const mix = scramble(3, random), start = new CubeState(3).applyAll(mix), s = start.clone(), log: Timed[] = [];
      let at = 0;
      const reach: number[] = [], stages = [2, 3, 4, 6, 8];
      for (let h = nextHint(s); !h.done; h = nextHint(s)) for (const x of h.tokens) {
        const m = parseToken(x, 3);
        s.apply(m);
        log.push([m, (at += 100 + Math.floor(random() * 900))]);
        const now = s.isSolved() ? 8 : stageOf(s);
        stages.forEach((k, i) => { if (now >= k && reach[i] === undefined) reach[i] = at; });
      }
      const got = splitSolve(start, log);
      if (!got) continue;
      expect(total(got)).toBe(at);
      if (got.way !== "layers") continue;
      sure++;
      let sum = 0;
      expect(got.steps.map((x) => (sum += x ? x[0] + x[1] : 0))).toEqual(reach);
      expect(sum).toBe(at);
    }
    if (env.SPLITS) console.info(`认对 ${sure}/${ROUNDS}`);
    expect(sure).toBeGreaterThan(n * 0.95);
  });

  it("不是先拼十字的，不硬分：照原路转回去、没有复原的", () => {
    const random = rng(FROM * 77);
    let wrong = 0;
    for (let n = 0; n < ROUNDS * 5; n++) {
      const mix = scramble(3, random), back = invertMoves(mix);
      if (splitSolve(new CubeState(3).applyAll(mix), back.map((m, i) => [m, i * 100]))) wrong++;
    }
    expect(wrong).toBeLessThanOrEqual(ROUNDS * 5 * 0.004);
    // 没有复原的、没有记下过程的，也没有
    expect(splitSolve(new CubeState(3).applyAll(scramble(3)), [])).toBeNull();
    expect(splitSolve(new CubeState(3).applyAll(parseAlg("R U F", 3)), [[parseAlg("F'", 3)[0], 1]])).toBeNull();
  });

  it("看和转分得开：停下来和转顶层算看，动手以后算转", () => {
    const start = new CubeState(3).applyAll(parseAlg("z2 R U' R' U' F2", 3)), tokens = ["F2", "U", "R", "U", "R'"];
    const at = [100, 1100, 2100, 2200, 2300];
    const got = splitSolve(start, tokens.map((x, i) => [parseToken(x, 3), at[i]]));
    // 前三组本来就好了，不是先拼十字的样子
    expect(got).toBeNull();
    const random = rng(5);
    for (let n = 0; n < 10; n++) {
      const run = speed("full", random);
      // 每一下之间固定 100 毫秒，只有顶面同色开始前停 5 秒
      let now = 0, level = -1, paused = false;
      const s = new CubeState(3).applyAll(run.mix), log: Timed[] = run.log.map(([m]) => {
        s.apply(m);
        now += !paused && level === 0 ? ((paused = true), 5000) : 100;
        level = Math.max(level, topLevel(s));
        return [m, now];
      });
      const x = splitSolve(new CubeState(3).applyAll(run.mix), log);
      if (!paused || !x?.steps[5]) continue;
      expect(x.steps[5]![0]).toBeGreaterThanOrEqual(5000);
      expect(slowest(x)).toEqual({ step: 5, look: true });
    }
  });

  it("建议：十字占得太多先练十字，不然是看得最久的那步", () => {
    expect(slowest({ way: "pairs", steps: [[0, 9000], [500, 500], null, [900, 100], [1, 1], [2, 2], [3, 3]] })).toEqual({ step: 0, look: false });
    expect(slowest({ way: "pairs", steps: [[0, 1000], [500, 500], null, [900, 100], [1, 1], [2, 2], [3, 3]] })).toEqual({ step: 3, look: true });
    expect(slowest({ way: "layers", steps: [null, null, null, null, [0, 100]] })).toBeNull();
  });

  it("趋势只比同一种拼法，跳过的和用过演示的不算", () => {
    const solve = (way: Splits["way"], ms: number | null, help: 0 | 2 = 0): Solve => ({ at: 0, ms: 1, moves: 1, alg: "", help, splits: { way, steps: [ms === null ? null : [0, ms]] } });
    const old: Solve = { at: 0, ms: 1, moves: 1, alg: "", help: 0 };
    const list = [old, ...Array.from({ length: 5 }, () => solve("pairs", 2000)), solve("layers", 9), solve("pairs", null), solve("pairs", 7, 2), ...Array.from({ length: 5 }, () => solve("pairs", 1000))];
    expect(splitTrend(list, "pairs", 0)).toEqual({ now: 1000, before: 2000 });
    expect(splitTrend([old], "pairs", 0)).toEqual({ now: null, before: null });
  });

  it("每一下写成记号存起来，读回来还是同一下", () => {
    for (const x of ["R", "U'", "F2", "M", "E'", "S2", "Rw", "y", "x'", "z2"]) {
      const m = parseToken(x, 3), back = parseToken(moveToToken(m, 3), 3);
      expect([back.axis, back.from, back.to, (((back.turns - m.turns) % 4) + 4) % 4, isRotation(back, 3)]).toEqual([m.axis, m.from, m.to, 0, isRotation(m, 3)]);
    }
    expect(YELLOW).toBe(WHITE ^ 1);
  });
});
