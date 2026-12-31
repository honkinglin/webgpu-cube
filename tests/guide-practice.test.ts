import { describe, expect, it, vi } from "vitest";
import { stageAlgs, stageOf } from "../src/core/coach";
import { ALG_4 } from "../src/core/coach4";
import { parseAlg, tokenize } from "../src/core/notation";
import { GUIDES } from "../src/content/guides";
import { Guide } from "../src/stage/guide";
import type { Stage } from "../src/stage/stage";
import { FakeStage } from "./fake-stage";

// 音效模块一加载就要监听浏览器事件
vi.hoisted(() => { (globalThis as { addEventListener?: unknown }).addEventListener ??= () => {}; });

const LESSONS = ["3x3/corners", "3x3/middle", "3x3/yellow-cross", "3x3/yellow-face", "3x3/top-corners", "3x3/top-edges", "2x2/first-layer", "2x2/yellow-face", "2x2/top-corners", "4x4/centers", "4x4/edges", "4x4/reduce", "4x4/parity", "5x5/centers", "5x5/edges", "5x5/parity"];
const STEP: Record<string, number> = { "3x3/corners": 2, "3x3/middle": 3, "3x3/yellow-cross": 4, "3x3/yellow-face": 5, "3x3/top-corners": 6, "3x3/top-edges": 7, "2x2/first-layer": 2, "2x2/yellow-face": 5, "2x2/top-corners": 6 };
const idle = async (g: Guide) => { for (let i = 0; i < 200 && g.busy; i++) await new Promise((r) => setTimeout(r, 10)); };
const press = (g: Guide, alg: string) => tokenize(alg).forEach((x) => g.input(x));
function practice(id: string, round = 0) {
  const g = new Guide(), stage = new FakeStage();
  g.attach(stage as unknown as Stage);
  g.open(id, true);
  g.go(GUIDES[id].length - 1);
  for (let i = 0; i < round; i++) g.nextRound();
  return { g, stage: STEP[id] };
}
function finish(g: Guide) {
  for (let i = 0; i < 400 && !g.done; i++) { if (!g.hinting) g.askHint(); g.help(); }
  expect(g.done).toBe(true);
}

describe("随机练习", () => {
  it.each(LESSONS)("%s 三轮跟着提示都能做完，做完才算过关", (id) => {
    const { g } = practice(id);
    for (let r = 0; r < 3; r++) {
      expect(g.passed).toBe(false);
      finish(g);
      if (r < 2) g.nextRound();
    }
    expect(g.passed).toBe(true);
  });
  // 右手公式的前三步不会弄散白色十字，所以底层角块没有“做到一半”
  it.each(LESSONS.filter((x) => STEP[x] > 2 && !/^[45]x/.test(x)))("%s 自己做到一半再要提示，会接着往下说", (id) => {
    const { g, stage } = practice(id, 1);
    const alg = stageAlgs(stage)[0], first = tokenize(alg).slice(0, 3).join(" ");
    const left = g.left;
    press(g, first);
    expect(g.midway).toBe(true);
    expect(g.left).toBe(left);
    g.askHint();
    expect(g.busy).toBe(false);
    expect(g.tokens.slice(g.cursor).join(" ").endsWith(tokenize(alg).slice(3).join(" "))).toBe(true);
    finish(g);
  });
  // 二阶底层没有中心可参照，怎么转都算“还在拼底层”，不需要退回
  it.each(LESSONS.filter((x) => x !== "2x2/first-layer" && !/^[45]x/.test(x)))("%s 乱转之后要提示，会退回到乱转之前", async (id) => {
    const { g, stage } = practice(id, 1);
    press(g, "L D2 B F'");
    expect(stageOf(g.state)).toBeLessThan(stage);
    g.askHint();
    await idle(g);
    expect(stageOf(g.state)).toBe(stage);
    expect(g.hinting).toBe(true);
    finish(g);
  });
  it.each(LESSONS)("%s 跟着箭头时转反了会退回来", async (id) => {
    const { g } = practice(id);
    const before = JSON.stringify(g.state.cubies), want = g.tokens[g.cursor];
    const wrong = want.endsWith("2") ? (want.startsWith("D") ? "L" : "D") : want.endsWith("'") ? want.slice(0, -1) : `${want}'`;
    g.input(wrong);
    expect(g.message?.good).toBe(false);
    await idle(g);
    expect(JSON.stringify(g.state.cubies)).toBe(before);
    expect(g.tokens[g.cursor]).toBe(want);
    finish(g);
  });
  it("四阶：配棱做到一半再要提示，会接着往下说；乱转会退回", async () => {
    const { g } = practice("4x4/edges", 1);
    // 先照提示摆好，再自己做公式的前几步
    g.askHint();
    while (g.tokens[g.cursor] !== "Uw'") g.help();
    press(g, "Uw' R U");
    expect([g.midway, g.busy, g.tokens[g.cursor]]).toEqual([true, false, "R'"]);
    finish(g);
    const { g: h } = practice("4x4/edges", 1), before = JSON.stringify(h.state.cubies);
    press(h, "Rw F Uw2 L");
    h.askHint();
    await idle(h);
    expect(JSON.stringify(h.state.cubies)).toBe(before);
    finish(h);
  });
  it("四阶：特殊情况的长公式做到一半，也接着往下说", () => {
    const { g } = practice("4x4/parity");
    g.nextRound();
    const alg = tokenize(ALG_4.swap);
    press(g, alg.slice(0, 3).join(" "));
    expect([g.midway, g.done]).toEqual([true, false]);
    g.askHint();
    expect(g.tokens.slice(g.cursor)).toEqual(alg.slice(3));
    finish(g);
  });
  it("四阶：宽层拆成两下转也算对，拆开转反了会退回", async () => {
    const { g } = practice("4x4/centers");
    g.go(GUIDES["4x4/centers"].findIndex((s) => s.title.startsWith("再拼黄色")));
    g.input("R'");
    expect(g.message?.good).toBe(false);
    await idle(g);
    press(g, "R 2R U U 2R' R'");
    expect(g.done).toBe(true);
    expect(g.state.isSolved()).toBe(true);
  });
  it("五阶：长公式做到一半再要提示，会接着往下说；转 3R 时拖正中间那层也算对", () => {
    const { g } = practice("5x5/parity", 1);
    g.askHint();
    while (!g.tokens.slice(g.cursor).join(" ").startsWith("Lw U2 Rw'")) g.help();
    g.hinting = false;
    press(g, "Lw U2");
    expect([g.midway, g.done]).toEqual([true, false]);
    g.askHint();
    expect(g.tokens.slice(g.cursor).join(" ")).toBe("Rw' U2 Rw U2 F2 Rw F2 Lw' B2 Rw2");
    finish(g);
    const { g: h } = practice("5x5/centers");
    h.go(GUIDES["5x5/centers"].findIndex((s) => s.title === "只差一块正边"));
    press(h, "R 2R U 3L' U U 3L U 2R' R'");
    expect([h.done, h.state.isSolved()]).toEqual([true, true]);
  });
  it("半圈可以分两下转", () => {
    const { g } = practice("3x3/top-edges", 1);
    press(g, "R U' R U R U R U' R' U' R R");
    expect(g.midway).toBe(false);
    expect(parseAlg("R2", 3)).toHaveLength(1);
  });
  it.each(["cfop/overview", "cfop/f2l", "cfop/oll", "cfop/pll"])("%s 三轮都能做完；转到一半要提示会从头来，转错会退回", async (id) => {
    for (let run = 0; run < 12; run++) {
      const { g } = practice(id);
      expect(g.hinting).toBe(true);
      for (let r = 0; r < 3; r++) {
        if (r === 1) {
          // 不看提示随便转不会被拦
          press(g, "R U F");
          const free = g.done;
          if (!free) {
            g.askHint();
            expect(g.cursor).toBe(0);
            const want = g.tokens[0], before = JSON.stringify(g.state.cubies.map((q) => [q.home, q.pos]));
            g.input(want.startsWith("D") ? "L" : "D");
            expect(g.message?.good).toBe(false);
            if (run === 0) { await idle(g); expect(JSON.stringify(g.state.cubies.map((q) => [q.home, q.pos]))).toBe(before); }
            else { g.restart(); }
          }
        }
        for (let i = 0; i < 80 && !g.done; i++) { if (!g.hinting) g.askHint(); g.help(); }
        expect(g.done).toBe(true);
        if (r < 2) g.nextRound();
      }
      expect(g.passed).toBe(true);
    }
  });
  it("二阶底层：公式中途碰巧多拼好一块，做完整条也不会被当成转乱", () => {
    const random = Math.random;
    try {
      // 这几局在修复前都会卡住；后六局的公式特别长
      for (const game of [10, 19, 289, 529, 200104, 200155, 400050, 400058]) {
        let seed = game * 7919;
        Math.random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
        const { g } = practice("2x2/first-layer");
        for (let r = 0; r < 3; r++) {
          for (let i = 0; i < 120 && !g.done; i++) { if (!g.hinting) g.askHint(); expect(g.busy).toBe(false); g.help(); }
          expect(g.done).toBe(true);
          if (r < 2) g.nextRound();
        }
      }
    } finally { Math.random = random; }
  });
});
