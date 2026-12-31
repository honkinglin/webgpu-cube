import { beforeEach, describe, expect, it, vi } from "vitest";
import { nextHint } from "../src/core/coach";
import { CubeState } from "../src/core/cube";
import { dailyScramble, dayOf, shiftDay } from "../src/core/daily";
import { invertMoves, moveToToken, parseAlg } from "../src/core/notation";
import { scramble } from "../src/core/scramble";
import { Daily } from "../src/stage/daily";
import { Records, average, records, type Solve } from "../src/stage/records";
import { Session } from "../src/stage/session";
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
  (records as unknown as { lists: object; old: object }).lists = {};
  (records as unknown as { lists: object; old: object }).old = {};
  clock = 1000;
  vi.spyOn(performance, "now").mockImplementation(() => clock);
});

const text = (day: string) => dailyScramble(day).map((m) => moveToToken(m, 3)).join(" ");
const solve = (ms: number, more: Partial<Solve> = {}): Solve => ({ at: ms, ms, moves: 1, alg: "R", help: 0, ...more });
let now = new Date(2026, 11, 30, 12);
function open() {
  const d = new Daily(() => now), stage = new FakeStage();
  d.attach(stage as unknown as Stage);
  return { d, stage };
}
/** 照着打乱倒回去；每转一下过 100 毫秒 */
function finish(s: Session, skip = 0) {
  for (const m of invertMoves(parseAlg(s.scrambled, s.order)).slice(skip)) { clock += 100; s.input(moveToToken(m, s.order)); }
}

describe("每日打乱", () => {
  it("上线后不能变：固定几天的题", () => expect(["2026-12-30", "2026-12-31", "2027-01-01"].map(text)).toMatchInlineSnapshot(`
    [
      "U R' F' U L B2 U' R2 U R2 U R2 D2 B U2 L F2 D2 L U2 F' U'",
      "U R U2 F' U L U B L' D2 L F R' U2 B U2 B L' D L B' R2",
      "D L D' R' D2 R' D R' B' D' B2 L F D2 R' F U' L2 F L' U2 B2",
    ]
  `));
  it("一整年每天都不一样，也没有同一个轴连着转", () => {
    const seen = new Set<string>();
    for (let i = 0, day = "2027-01-01"; i < 365; i++, day = shiftDay(day, 1)) {
      const moves = dailyScramble(day);
      expect(moves.every((m, k) => !k || m.axis !== moves[k - 1].axis)).toBe(true);
      expect(new CubeState(3).applyAll(moves).isSolved()).toBe(false);
      seen.add(text(day));
    }
    expect(seen.size).toBe(365);
  });
  it("跨月跨年数日子", () => {
    expect(shiftDay("2027-01-01", -1)).toBe("2026-12-31");
    expect(shiftDay("2028-02-28", 1)).toBe("2028-02-29");
    expect(dayOf(new Date(2027, 2, 5, 23, 59))).toBe("2027-03-05");
  });
});

describe("每日挑战", () => {
  beforeEach(() => { now = new Date(2026, 11, 30, 12); });
  it("开始前不能转；第一次复原算当天成绩，重练不覆盖", async () => {
    const { d } = open();
    d.input("R");
    expect(d.state.isSolved()).toBe(true);
    await d.scramble();
    expect(d.scrambled).toBe(text("2026-12-30"));
    finish(d);
    expect(d.result).toEqual({ ms: 2100, moves: 22, help: 0 });
    expect([d.first, d.doneToday, d.streak]).toEqual([true, true, 1]);
    await d.scramble();
    clock += 5000;
    d.input("U"); d.undo();
    finish(d);
    expect(d.result!.ms).toBe(2100);
    expect(d.first).toBe(false);
    expect(records.list(3).map((s) => s.day)).toEqual(["2026-12-30", "2026-12-30"]);
  });
  it("离开时暂停计时，刷新后接着计", async () => {
    const { d } = open();
    await d.scramble();
    const back = invertMoves(parseAlg(d.scrambled, 3)).map((m) => moveToToken(m, 3));
    for (const x of back.slice(0, 10)) { clock += 100; d.input(x); }
    d.detach();
    clock += 1e6;
    const { d: again } = open();
    expect([again.timer, again.elapsed]).toEqual(["ready", 900]);
    for (const x of back.slice(10)) { clock += 100; again.input(x); }
    expect(again.result).toEqual({ ms: 900 + 1100, moves: 22, help: 0 });
  });
  it("看过提示、用过演示都会标明", async () => {
    const { d } = open();
    await d.scramble();
    d.setCoaching(true);
    d.setCoaching(false);
    finish(d);
    expect(d.result!.help).toBe(1);
    now = new Date(2026, 11, 31, 8);
    d.wake();
    await d.scramble();
    d.setCoaching(true);
    for (let i = 0; i < 200 && !d.solved; i++) await d.demonstrate();
    expect(d.result!.help).toBe(2);
    expect(d.streak).toBe(2);
    expect(average(records.list(3), 5)).toBeNull();
  });
  it("过了零点：没开始就换新题，正在拧的算开始那天", async () => {
    now = new Date(2026, 11, 30, 23, 59);
    const { d } = open();
    await d.scramble();
    d.input("R");
    now = new Date(2026, 11, 31, 0, 1);
    d.wake();
    expect(d.day).toBe("2026-12-30");
    d.undo();
    finish(d);
    expect(d.results["2026-12-30"]).toBeTruthy();
    expect([d.doneToday, d.streak]).toEqual([false, 1]);
    d.wake();
    expect([d.day, d.sealed, d.result]).toEqual(["2026-12-31", true, undefined]);
    now = new Date(2027, 0, 2);
    expect(d.streak).toBe(0);
  });
  it("打乱动画放到一半离开，回来是打乱好的", async () => {
    const { d, stage } = open();
    stage.hold = true;
    const p = d.scramble();
    d.detach();
    await p;
    const { d: again } = open();
    expect([again.timer, again.sealed]).toEqual(["ready", false]);
    finish(again);
    expect(again.doneToday).toBe(true);
  });
  it("和自由练习的魔方互不影响", async () => {
    const free = new Session();
    free.attach(new FakeStage() as unknown as Stage);
    await free.scramble();
    const before = JSON.stringify(free.state.cubies);
    await open().d.scramble();
    expect(JSON.stringify(new Session().state.cubies)).toBe(before);
  });
});

describe("成绩", () => {
  it("平均去掉最快和最慢，用过演示的不算", () => {
    const list = [9000, 1000, 5000, 6000, 7000, 8000].map((ms) => solve(ms));
    expect(average(list, 5)).toBe(6000);
    expect(average([...list, solve(1, { help: 2 })], 5)).toBe(6000);
    expect(average(list.slice(0, 4), 5)).toBeNull();
    expect(average(Array.from({ length: 12 }, (_, i) => solve(i + 1)), 12)).toBe(6.5);
  });
  it("保留旧版本的最佳；删除能撤回", () => {
    store.set("twist:best", '{"3":4000}');
    const r = new Records();
    expect(r.best(3)).toBe(4000);
    r.add(3, solve(3000));
    r.add(3, solve(2000, { help: 2 }));
    expect(r.best(3)).toBe(3000);
    r.remove(3, r.list(3)[0]);
    expect(r.best(3)).toBe(4000);
    r.restore();
    expect(r.list(3).map((s) => s.ms)).toEqual([2000, 3000]);
    r.forgetOld(3);
    expect(new Records().best(3)).toBe(3000);
    expect(r.best(4)).toBeNull();
  });
  it("超过一千次时挤掉最早的，但最佳还在", () => {
    store.set("twist:solves-3", JSON.stringify(Array.from({ length: 1000 }, (_, i) => solve(i + 500))));
    const r = new Records();
    r.add(3, solve(9000));
    expect(r.list(3).length).toBe(1000);
    expect(r.best(3)).toBe(500);
  });
  it("各阶打乱写成公式再读回来，还是同一颗", () => {
    for (let n = 2; n <= 10; n++) for (let k = 0; k < 20; k++) {
      const moves = scramble(n), again = parseAlg(moves.map((m) => moveToToken(m, n)).join(" "), n);
      expect(JSON.stringify(new CubeState(n).applyAll(again).cubies)).toBe(JSON.stringify(new CubeState(n).applyAll(moves).cubies));
    }
  });
  it("自由练习复原后记一笔，能用同一个打乱再来；打乱后刷新照常计时", async () => {
    store.set("twist:order", "2");
    const s = new Session();
    s.attach(new FakeStage() as unknown as Stage);
    await s.scramble();
    const alg = s.scrambled;
    const fresh = new Session();
    fresh.attach(new FakeStage() as unknown as Stage);
    expect(fresh.timer).toBe("ready");
    finish(fresh);
    expect(records.list(2)).toMatchObject([{ alg, help: 0, ms: 900 }]);
    await fresh.scramble(parseAlg(alg, 2));
    expect(fresh.scrambled).toBe(alg);
  });
  /** 照着教练的提示自己转，教练没有打开 */
  const layers = (s: Session, stopAt = Infinity) => {
    let n = 0;
    for (let h = nextHint(s.state); !h.done && s.timer !== "done" && n < stopAt; h = nextHint(s.state))
      for (const x of h.tokens) { clock += 100; s.input(x); n++; }
  };
  const sum = (x: Solve) => x.splits!.steps.reduce((n, p) => n + (p ? p[0] + p[1] : 0), 0);

  it("三阶每一步的用时跟着成绩存下来，加起来正好等于成绩；转错再撤销也一样", async () => {
    const s = new Session();
    s.attach(new FakeStage() as unknown as Stage);
    await s.scramble(dailyScramble("2026-12-30"));
    s.input("y");
    layers(s, 5);
    clock += 70; s.input("R");
    clock += 70; s.undo();
    layers(s);
    const [done] = records.list(3);
    expect(done.splits?.way).toBe("layers");
    expect(sum(done)).toBe(done.ms);
    expect(s.splits).toEqual(done.splits);
    await s.scramble(dailyScramble("2026-12-31"));
    expect(s.splits).toBeNull();
    // 照打乱倒回去的，分不出来，成绩照记
    finish(s);
    expect(records.list(3).length).toBe(2);
    expect(records.list(3)[1].splits).toBeUndefined();
  });

  it("每日挑战中途离开再回来，分步接得上；用过演示的不分步；旧版本没拧完的也能拧完", async () => {
    const { d } = open();
    await d.scramble();
    layers(d, 20);
    d.detach();
    clock += 60000;
    const again = open().d;
    layers(again);
    const [first] = records.list(3);
    expect(sum(first)).toBe(first.ms);
    expect(first.ms).toBeLessThan(60000);

    await again.scramble();
    layers(again, 20);
    again.detach();
    const old = JSON.parse(store.get("twist:cube-daily")!);
    delete old.log;
    store.set("twist:cube-daily", JSON.stringify(old));
    const third = open().d;
    layers(third);
    expect(third.timer).toBe("done");
    expect(records.list(3)[1].splits).toBeUndefined();

    await third.scramble();
    third.setCoaching(true);
    await third.demonstrate();
    layers(third);
    expect([third.help, third.splits]).toEqual([2, null]);
  });
});
