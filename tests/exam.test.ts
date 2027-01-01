import { beforeEach, describe, expect, it, vi } from "vitest";
import { stageOf } from "../src/core/coach";
import { tokenize } from "../src/core/notation";
import { Exam, examRecord, type ExamOrder } from "../src/stage/exam";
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
/** 固定随机序列，失败时可以重现 */
beforeEach(() => {
  store.clear();
  let seed = 20;
  vi.spyOn(Math, "random").mockImplementation(() => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646);
});

const idle = async (e: Exam) => { for (let i = 0; i < 300 && e.busy; i++) await new Promise((r) => setTimeout(r, 5)); };
const press = (e: Exam, alg: string) => tokenize(alg).forEach((x) => e.input(x));
const same = (a: Exam) => JSON.stringify(a.state.cubies);
function open(order: ExamOrder) {
  const e = new Exam(), stage = new FakeStage();
  e.setOrder(order);
  e.attach(stage as unknown as Stage);
  return { e, stage };
}
async function begin(order: ExamOrder) {
  const x = open(order);
  await x.e.start();
  expect(x.e.phase).toBe("running");
  return x;
}
/** 一直求助、照着提示转，最多做到 until 阶段 */
async function follow(e: Exam, until = 99) {
  for (let i = 0; i < 900 && e.phase === "running" && e.at < until; i++) {
    if (!e.plan) await e.help();
    e.input(e.plan!.tokens[e.plan!.cursor]);
  }
}

/** 正好停在第 at 个阶段。有的打乱会碰巧跳过某一步，跳过就换一颗 */
async function reach(at: number) {
  for (let k = 0; k < 20; k++) {
    const x = await begin(3);
    await follow(x.e, at);
    if (x.e.phase === "running" && x.e.at === at) return x;
  }
  throw new Error("没能停在这一步");
}

describe("毕业关", () => {
  it.each([2, 3, 4, 5] as ExamOrder[])("%i 阶：打乱后跟着提示一定能毕业，求助记在对应的步骤上", async (order) => {
    for (let k = 0; k < 4; k++) {
      const { e } = await begin(order);
      expect(e.state.isSolved()).toBe(false);
      expect(e.helped).toBe(0);
      const seen = e.rows.map(() => 0);
      while (e.phase === "running") {
        await e.help();
        seen[e.plan!.lesson?.endsWith("/parity") ? 10 : e.at]++;
        while (e.plan) e.input(e.plan.tokens[e.plan.cursor]);
      }
      expect(e.state.isSolved()).toBe(true);
      expect(e.helps).toEqual(seen);
      expect(e.helps[e.weakest]).toBe(Math.max(...seen));
      expect(e.moves).toBeGreaterThan(5);
      expect(examRecord(order)).toBe(e.helped);
    }
  }, 90000);
  it("公式做到一半求助，接着往下说，不会退回小花", async () => {
    const { e } = await reach(7);
    expect(e.plan).toBeNull();
    press(e, "R U' R");
    expect(e.midway).toBe(true);
    expect(e.at).toBe(7);
    await e.help();
    expect(e.busy).toBe(false);
    expect(e.plan!.tokens.slice(e.plan!.cursor).join(" ").endsWith("U R U R U' R' U' R2")).toBe(true);
    await follow(e);
    expect(e.phase).toBe("done");
  });
  it("转乱以后求助，退回到转乱之前，步数也退回", async () => {
    const { e } = await reach(5);
    const before = same(e), moves = e.moves;
    press(e, "L D2 B F'");
    expect(e.moves).toBe(moves + 4);
    await e.help();
    await idle(e);
    expect(same(e)).toBe(before);
    expect(e.moves).toBe(moves);
    expect(e.plan).not.toBeNull();
    await follow(e);
    expect(e.phase).toBe("done");
  });
  it("乱转太多就从眼前重新算，不整段退回", async () => {
    const { e } = await reach(4);
    press(e, Array(9).fill("L D B' F2").join(" "));
    const messy = same(e);
    await e.help();
    expect(same(e)).toBe(messy);
    await follow(e);
    expect(e.phase).toBe("done");
  });
  it("撤销会回到上一步，已完成的步骤也跟着退回", async () => {
    const { e } = await reach(3);
    const before = same(e), at = e.at, moves = e.moves;
    press(e, "R U R'");
    for (let i = 0; i < 3; i++) e.undo();
    expect(same(e)).toBe(before);
    expect([e.at, e.moves, e.midway]).toEqual([at, moves, false]);
  });
  it("跟着提示转反了会退回，不算步数", async () => {
    const { e } = await reach(2);
    await e.help();
    const want = e.plan!.tokens[e.plan!.cursor], before = same(e), moves = e.moves;
    e.input(want.endsWith("2") ? "D" : want.endsWith("'") ? want.slice(0, -1) : `${want}'`);
    expect(e.message?.good).toBe(false);
    await idle(e);
    expect(same(e)).toBe(before);
    expect(e.moves).toBe(moves);
    expect(e.plan!.tokens[e.plan!.cursor]).toBe(want);
  });
  it("关掉再打开，从原来的地方继续，做到一半的公式也认得", async () => {
    const { e } = await reach(6);
    press(e, "R' F R'");
    e.detach();
    const { e: again } = open(3);
    expect(same(again)).toBe(same(e));
    expect([again.phase, again.at, again.moves, again.midway]).toEqual(["running", 6, e.moves, true]);
    await again.help();
    expect(again.busy).toBe(false);
    await follow(again);
    expect(again.phase).toBe("done");
  });
  it("打乱、退回的动画放到一半离开，进度不会错乱", async () => {
    const { e, stage } = open(3);
    stage.hold = true;
    void e.start();
    e.detach();
    const { e: resumed } = open(3);
    expect([resumed.phase, resumed.busy]).toEqual(["running", false]);
    await follow(resumed);
    expect(resumed.phase).toBe("done");

    const { e: b, stage: sb } = await reach(5);
    const before = same(b);
    press(b, "L D2 B F'");
    sb.hold = true;
    void b.help();
    expect(b.busy).toBe(true);
    b.detach();
    const { e: c, stage: sc } = open(3);
    expect(same(c)).toBe(before);
    expect(c.midway).toBe(false);
    // 转错以后还没来得及退回就离开
    await c.help();
    sc.hold = false;
    c.input(c.plan!.tokens[0].startsWith("D") ? "L" : "D");
    c.detach();
    expect(same(open(3).e)).toBe(before);
    expect(stageOf(c.state)).toBe(5);
  });
  it.each([4, 5] as ExamOrder[])("%i 阶：配棱做到一半关掉再打开，接着往下说", async (n) => {
    const { e } = await begin(n);
    await follow(e, 1);
    expect(e.at).toBe(1);
    await e.help();
    while (e.plan!.tokens[e.plan!.cursor] !== "R") e.input(e.plan!.tokens[e.plan!.cursor]);
    e.input("R");
    const left = e.plan!.tokens.length - e.plan!.cursor;
    e.detach();
    const { e: again } = open(n);
    expect([again.phase, again.at, again.midway]).toEqual(["running", 1, true]);
    await again.help();
    expect([again.busy, again.plan!.tokens.length - again.plan!.cursor]).toEqual([false, left]);
    await follow(again);
    expect(again.phase).toBe("done");
  }, 60000);
  it("五阶：最后一组棱反了时求助，单独记一项，指回那一课", async () => {
    for (let k = 0; k < 12; k++) {
      const { e } = await begin(5);
      await follow(e, 1);
      while (e.at === 1) {
        await e.help();
        if (e.plan!.lesson === "5x5/parity") {
          expect(e.helps[10]).toBe(1);
          expect(e.rows[10].lesson).toBe("5x5/parity");
          return;
        }
        while (e.plan) e.input(e.plan.tokens[e.plan.cursor]);
      }
    }
    throw new Error("没碰到这种情况");
  }, 60000);
  it("二阶和三阶的进度分开保存", async () => {
    const { e } = await begin(3);
    press(e, "R");
    const three = same(e);
    e.setOrder(2);
    expect(e.phase).toBe("intro");
    await e.start();
    e.setOrder(3);
    expect(same(e)).toBe(three);
    expect(e.moves).toBe(1);
  });
});
