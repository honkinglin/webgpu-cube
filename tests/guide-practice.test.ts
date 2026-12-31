import { describe, expect, it, vi } from "vitest";
import { stageAlgs, stageOf } from "../src/core/coach";
import type { CubeState, Move } from "../src/core/cube";
import { parseAlg, tokenize } from "../src/core/notation";
import { GUIDES } from "../src/content/guides";
import { Guide } from "../src/stage/guide";
import type { Stage } from "../src/stage/stage";

// 音效模块一加载就要监听浏览器事件
vi.hoisted(() => { (globalThis as { addEventListener?: unknown }).addEventListener ??= () => {}; });

/** 不画画面的舞台：转动立即生效 */
class FakeStage {
  state!: CubeState;
  busy = false;
  interactive = false;
  onMove: ((m: Move) => void) | null = null;
  onTap = null;
  load(state: CubeState) { this.state = state; }
  setFocus() {}
  setArrow() {}
  flush() {}
  celebrate() {}
  async turn(m: Move) { this.state.apply(m); this.onMove?.(m); return true; }
}
const LESSONS = ["3x3/corners", "3x3/middle", "3x3/yellow-cross", "3x3/yellow-face", "3x3/top-corners", "3x3/top-edges"];
const idle = async (g: Guide) => { for (let i = 0; i < 200 && g.busy; i++) await new Promise((r) => setTimeout(r, 10)); };
const press = (g: Guide, alg: string) => tokenize(alg).forEach((x) => g.input(x));
function practice(id: string, round = 0) {
  const g = new Guide(), stage = new FakeStage();
  g.attach(stage as unknown as Stage);
  g.open(id, true);
  g.go(GUIDES[id].length - 1);
  for (let i = 0; i < round; i++) g.nextRound();
  return { g, stage: LESSONS.indexOf(id) + 2 };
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
  it.each(LESSONS.slice(1))("%s 自己做到一半再要提示，会接着往下说", (id) => {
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
  it.each(LESSONS)("%s 乱转之后要提示，会退回到乱转之前", async (id) => {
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
    const wrong = want.endsWith("2") ? "D" : want.endsWith("'") ? want.slice(0, -1) : `${want}'`;
    g.input(wrong);
    expect(g.message?.good).toBe(false);
    await idle(g);
    expect(JSON.stringify(g.state.cubies)).toBe(before);
    expect(g.tokens[g.cursor]).toBe(want);
    finish(g);
  });
  it("半圈可以分两下转", () => {
    const { g } = practice("3x3/top-edges", 1);
    press(g, "R U' R U R U R U' R' U' R R");
    expect(g.midway).toBe(false);
    expect(parseAlg("R2", 3)).toHaveLength(1);
  });
});
