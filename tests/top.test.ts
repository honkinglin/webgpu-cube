import { beforeEach, describe, expect, it, vi } from "vitest";
import { TOP_STEPS, LONGEST, STEP_GROUPS, findCase, practiceLink, topLevel, topState, type TopMode } from "../src/content/top";
import { CASES } from "../src/content/drill";
import { CubeState } from "../src/core/cube";
import { parseAlg, parseToken, invertAlg } from "../src/core/notation";
import type { Skill } from "../src/core/review";
import { Drill } from "../src/stage/drill";
import type { Stage } from "../src/stage/stage";
import { TopRun, runHelped, stepTrend, weakest, type Run } from "../src/stage/top";
import { FakeStage } from "./fake-stage";

const store = vi.hoisted(() => {
  const data = new Map<string, string>();
  Object.assign(globalThis, {
    addEventListener: () => {},
    localStorage: { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) },
  });
  return data;
});
// 发布用的机器慢几倍
vi.setConfig({ testTimeout: 60000 });
beforeEach(() => store.clear());
const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const MODES: TopMode[] = ["two", "full"];
const today = "2026-12-31";
const setup = (mode: TopMode = "two", seed = 5) => {
  let now = 1000;
  const stage = new FakeStage(), drill = new Drill(() => new Date(2026, 11, 31, 12)), run = new TopRun(drill, () => now);
  run.open(mode);
  run.attach(stage as unknown as Stage);
  run.next(topState(rng(seed)));
  return { stage, drill, run, pass: (ms: number) => { now += ms; } };
};
const saved = () => JSON.parse(store.get("twist:top")!) as Record<TopMode, Run[]>;
const skills = () => JSON.parse(store.get("twist:drill") ?? "{}") as Record<string, Skill>;
/** 不看提示，自己把这一步做完 */
const own = (run: TopRun, pass: (ms: number) => void, look = 0, each = 100) => {
  const step = run.step, { solution } = findCase(run.state, run.steps[step]);
  pass(look);
  // 半圈在按键上要按两下
  const keys = solution.flatMap((x) => (x[1] === "2" ? [x[0], x[0]] : [x]));
  keys.forEach((x, i) => { if (i) pass(each); if (run.step === step) run.input(x); });
  if (run.step === step && run.phase !== "done") throw new Error(`没做完：${solution.join(" ")}`);
};

describe("连起来练顶层", () => {
  it.each(MODES)("%s：随机顶层逐步都认得出，公式正好在最后一下做完这一步", (mode) => {
    const random = rng(11), seen = new Set<string>();
    for (let n = 0; n < 500; n++) {
      const s = topState(random);
      expect(topLevel(s)).toBeGreaterThanOrEqual(0);
      for (const step of TOP_STEPS[mode]) {
        if (topLevel(s) >= step.level) continue;
        const { item, solution } = findCase(s, step);
        if (item) seen.add(item.id);
        // 有的公式最后只是把魔方转正，那时已经做完了
        while (/^[xyz]/.test(solution.at(-1)!)) solution.pop();
        solution.forEach((x, i) => {
          s.apply(parseToken(x, 3));
          if (topLevel(s) >= step.level !== (i === solution.length - 1)) throw new Error(`${item?.id} ${solution.join(" ")} @${i}`);
        });
      }
      expect(s.isSolved()).toBe(true);
    }
    expect(seen.size).toBeGreaterThan(mode === "two" ? 15 : 70);
  });
  it("每条公式单独出题都认得出；整个魔方拿歪了，会先转回黄色朝上", () => {
    for (const mode of MODES) for (const step of TOP_STEPS[mode]) for (const item of step.items) for (const hold of ["", "x", "x'", "z", "z'", "x2 y"]) {
      const s = new CubeState(3).applyAll(parseAlg(`z2 ${invertAlg(item.alg)} ${hold}`, 3));
      const { solution } = findCase(s, step);
      expect(topLevel(s.applyAll(parseAlg(solution.join(" "), 3))), item.id).toBeGreaterThanOrEqual(step.level);
    }
  });

  it.each(MODES)("%s：分步不漏不重，加起来等于总时间", (mode) => {
    for (let seed = 1; seed <= 60; seed++) {
      const { run, pass } = setup(mode, seed);
      while (run.phase !== "done") own(run, pass, 700);
      const [r] = saved()[mode].slice(-1);
      expect(r.steps.length).toBe(TOP_STEPS[mode].length);
      expect(r.steps.reduce((n, s) => n + (s ? s.look + s.turn : 0), 0)).toBe(r.ms);
      const real = r.steps.filter(Boolean);
      expect(real[0]!.look).toBe(0);
      for (const s of real.slice(1)) expect(s!.look).toBeGreaterThanOrEqual(700);
      expect(runHelped(r)).toBe(false);
      store.clear();
    }
  });
  it.each(MODES)("%s：全程跟着提示能复原，转错会退回，成绩不算数", async (mode) => {
    for (let seed = 1; seed <= 40; seed++) {
      const { run } = setup(mode, seed);
      run.hint();
      run.input(run.tokens![0][0] === "D" ? "L" : "D");
      expect(run.message?.good).toBe(false);
      if (seed < 3) { await new Promise((r) => setTimeout(r, 330)); expect(run.busy).toBe(false); } else run.next();
      for (let i = 0; i < 200 && run.phase !== "done"; i++) { if (!run.tokens) run.hint(); run.input(run.tokens![run.cursor]); }
      expect(run.phase).toBe("done");
      expect(run.best).toBe(null);
      expect(run.splits.every((s) => !s || s.help)).toBe(true);
    }
  });

  it("公式做到一半求助：退回公式开始前，再带着做完", () => {
    const { run } = setup("two", 3), before = JSON.stringify(run.state.cubies);
    run.input("R");
    expect(topLevel(run.state)).toBe(-1);
    run.hint();
    expect(JSON.stringify(run.state.cubies)).toBe(before);
    expect(run.message?.good).toBe(true);
    const step = run.step;
    while (run.step === step && run.phase !== "done") run.input(run.tokens![run.cursor]);
    expect(run.tokens).toBe(null);
    expect(run.splits[step]!.help).toBe(true);
  });
  it("转乱前两层会提醒，能退回这一步开始的样子", () => {
    const { run, pass } = setup("two", 3);
    own(run, pass);
    const start = JSON.stringify(run.state.cubies), done = run.splits.length;
    expect(run.canBack).toBe(false);
    for (let i = 0; i < LONGEST && !run.message; i++) run.input(i % 2 ? "R" : "F");
    for (let i = 0; i < 20 && !run.message; i++) run.input(i % 2 ? "L" : "D");
    expect(run.message?.good).toBe(false);
    run.back();
    expect(JSON.stringify(run.state.cubies)).toBe(start);
    expect([run.splits.length, run.phase, run.message]).toEqual([done, "running", null]);
  });
  it("正常做最长的公式时，不会说转乱了", () => {
    for (let seed = 1; seed <= 80; seed++) {
      const { run, stage } = setup("full", seed);
      while (run.phase !== "done") for (const x of findCase(run.state, run.steps[run.step]).solution) {
        // 半圈按两下
        const m = parseToken(x, 3), one = Math.abs(m.turns) === 2 ? [{ ...m, turns: m.turns / 2 }, { ...m, turns: m.turns / 2 }] : [m];
        for (const y of one) { void stage.turn(y); expect(run.message).toBe(null); }
      }
    }
  });

  describe("接上隔天复习", () => {
    const known = (due: string): Skill => ({ n: 5, streak: 3, best: 3000, level: 0, due });
    const seedAll = (due: string) => store.set("twist:drill", JSON.stringify(Object.fromEntries([...CASES.oll, ...CASES.pll].map((c) => [c.id, known(due)]))));
    it("到日子、自己做对的算复习过；没到日子的不变", () => {
      seedAll(today);
      const { run, pass } = setup("two", 78);
      while (run.phase !== "done") own(run, pass, 500);
      const ids = run.splits.flatMap((s) => (s?.id ? [s.id] : []));
      run.splits.forEach((s, i) => expect(run.marks[i], s?.id).toBe(s?.id && !(i < 3 && run.splits[i + 1] === null) ? "reviewed" : null));
      run.splits.forEach((s, i) => {
        if (run.marks[i] === "reviewed") expect(skills()[s!.id!]).toEqual({ n: 6, streak: 4, best: 3000, level: 1, due: "2027-01-03" });
      });
      expect(Object.entries(skills()).filter(([id, s]) => s.n !== 5 && !ids.includes(id))).toEqual([]);

      seedAll("2027-01-05");
      const before = store.get("twist:drill"), again = setup("two", 3);
      while (again.run.phase !== "done") own(again.run, again.pass, 500);
      expect(store.get("twist:drill")).toBe(before);
    });
    it("每条公式按规矩做完，都算复习过", () => {
      for (const step of TOP_STEPS.full.concat(TOP_STEPS.two)) for (const item of step.items) {
        seedAll(today);
        const { run, pass } = setup(TOP_STEPS.two.includes(step) ? "two" : "full");
        run.next(new CubeState(3).applyAll(parseAlg(`z2 ${invertAlg(item.alg)} U'`, 3)));
        const at = run.step;
        if (!findCase(run.state, run.steps[at]).item) continue;
        own(run, pass);
        expect(run.splits[at]!.id && run.marks[at], item.id).toBe(run.splits[at + 1] === null ? null : "reviewed");
      }
    });
    it("看过提示的回到正在学；退回重做的不算复习", () => {
      seedAll(today);
      const { run, pass } = setup("two", 3);
      const id = findCase(run.state, run.steps[run.step]).item!.id;
      run.hint();
      while (!run.splits.some(Boolean)) run.input(run.tokens![run.cursor]);
      expect(skills()[id]).toEqual({ n: 6, streak: 0, best: 3000 });
      expect(run.marks.at(-1) ?? run.marks[run.splits.findIndex(Boolean)]).toBe("forgot");
      const next = findCase(run.state, run.steps[run.step]).item, at = run.step;
      run.input("R");
      run.back();
      own(run, pass);
      expect(run.marks[at]).toBe(null);
      if (next) expect(skills()[next.id]).toEqual(known(today));
    });
    it("用老办法多做几遍的，不算会这条公式", () => {
      seedAll(today);
      const { run } = setup("two");
      run.next(new CubeState(3).applyAll(parseAlg(`z2 ${invertAlg("F U R U' R' F'")}`, 3)));
      expect(findCase(run.state, run.steps[0]).item!.id).toBe("two-angle");
      for (let i = 0; i < 12 && run.step === 0; i++) {
        for (const x of "F R U R' U' F'".split(" ")) if (run.step === 0) run.input(x);
        if (run.step === 0 && i === 0) run.input("U");
      }
      if (run.marks.length) expect(run.marks[0]).toBe(null);
      expect(skills()["two-angle"].n).toBe(5);
    });
  });

  it("成绩：看过提示的不进最佳，坏存档不影响使用，两种难度分开", () => {
    const { run, pass } = setup("two", 3);
    while (run.phase !== "done") own(run, pass, 900);
    const best = run.best;
    expect(best).toBe(run.time);
    expect(run.record).toBe(false);
    run.next(topState(rng(3)));
    while (run.phase !== "done") own(run, pass, 100);
    expect([run.record, run.best! < best!, run.list.length]).toEqual([true, true, 2]);
    run.open("full");
    expect([run.list.length, run.best]).toEqual([0, null]);
    expect(store.has("twist:solves-3")).toBe(false);
  });
  it("找出该单独练的一步，并带到对的地方", () => {
    const s = (look: number, id = "x", help?: boolean) => ({ look, turn: 500, id, ...(help ? { help } : {}) });
    expect(weakest([s(0), s(900), s(2500), null])).toEqual({ step: 2, helped: false });
    expect(weakest([s(0), s(9000), s(20, "y", true), null])).toEqual({ step: 2, helped: true });
    expect(weakest([null, null, null, s(0)])).toBe(null);
    expect(practiceLink("two", 2)).toBe("#/drill/pll/step-3");
    expect(practiceLink("full", 1, "pll-Y")).toBe("#/drill/pll/diagonal");
    expect(Object.values(STEP_GROUPS).flat().map((g) => g.items.length)).toEqual([3, 7, 2, 4]);
    const drill = new Drill();
    drill.open("pll", "step-3");
    expect(drill.group.items.map((c) => c.id)).toEqual(["two-T", "two-Y"]);
  });
  it("每一步的变化：最近五次和再往前五次比", () => {
    const run = (ms: number, help = false): Run => ({ at: 1, ms, moves: 1, steps: [{ look: 0, turn: ms, id: "a", ...(help ? { help } : {}) }] });
    expect(stepTrend([], 0)).toEqual({ now: null, before: null });
    expect(stepTrend([1, 2, 3].map((n) => run(n)), 0)).toEqual({ now: 2, before: null });
    expect(stepTrend([...Array(5).fill(run(20)), run(9999, true), ...Array(5).fill(run(10))], 0)).toEqual({ now: 10, before: 20 });
  });
});
