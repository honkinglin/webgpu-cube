import { beforeEach, describe, expect, it, vi } from "vitest";
import { CASES, DRILLS, drillDone, drillState, withTurn, type DrillSet } from "../src/content/drill";
import { invertMove } from "../src/core/cube";
import { parseToken } from "../src/core/notation";
import { Drill, MASTERED, WINDOW, chooseCase, type Skill } from "../src/stage/drill";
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
const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const setup = (set: DrillSet = "f2l", group = "") => {
  const stage = new FakeStage(), drill = new Drill();
  drill.open(set, group);
  drill.attach(stage as unknown as Stage);
  return { stage, drill };
};
const saved = (): Record<string, Skill> => JSON.parse(store.get("twist:drill") ?? "{}");
/** 照着提示一直做到完成 */
const follow = async (drill: Drill) => {
  for (let i = 0; drill.phase !== "done" && i < 60; i++) drill.input(drill.tokens![drill.cursor]);
  await Promise.resolve();
};
/** 不看提示，自己做对 */
const solo = (drill: Drill, stage: FakeStage) => {
  drill.hint();
  const tokens = [...drill.tokens!];
  drill.helped = false;
  drill.tokens = null;
  for (const x of tokens) if (drill.phase !== "done") void stage.turn(parseToken(x, 3));
};
beforeEach(() => store.clear());

describe("公式随机练习出题", () => {
  it.each(Object.keys(DRILLS) as DrillSet[])("%s 每种情况都没做完，照公式能做完", (set) => {
    const random = rng(7);
    for (const item of CASES[set]) for (let i = 0; i < 25; i++) {
      const { state, solution } = drillState(set, item, random);
      expect(drillDone(set, state), item.id).toBe(false);
      for (const x of solution) state.apply(parseToken(x, 3));
      expect(drillDone(set, state), item.id).toBe(true);
    }
  });
  it("公式里的每一步都有对应的按键", () => {
    for (const set of Object.keys(DRILLS) as DrillSet[]) {
      const { rotations, wide, slice } = DRILLS[set].keys;
      const allowed = new RegExp(`^([RLUDFB]${rotations ? "|[xyz]" : ""}${wide ? "|[rludfb]" : ""}${slice ? "|M" : ""})[2']*$`);
      for (const c of CASES[set]) for (const x of withTurn("", c.alg)) expect(x, c.id).toMatch(allowed);
    }
  });
  it("公式从转顶层开始时，和前面那一步合成一步", () => {
    expect(withTurn("U", "R U'")).toEqual(["U", "R", "U'"]);
    expect(withTurn("U", "U R")).toEqual(["U2", "R"]);
    expect(withTurn("U'", "U R")).toEqual(["R"]);
  });
  it("先只出几种，记住了才加新的，也不会连着出同一种", () => {
    const items = CASES.pll, random = rng(5), skills: Record<string, Skill> = {};
    const skill = (id: string) => skills[id] ?? { n: 0, streak: 0 };
    let last: string | null = null;
    const draw = (n: number) => new Set(Array.from({ length: n }, () => {
      const c = chooseCase(items, skill, last, random);
      expect(c.id).not.toBe(last);
      return (last = c.id);
    }));
    expect([...draw(60)].sort()).toEqual(items.slice(0, WINDOW).map((c) => c.id).sort());
    skills[items[0].id] = { n: 9, streak: MASTERED };
    expect([...draw(200)].sort()).toEqual(items.slice(0, WINDOW + 1).map((c) => c.id).sort());
    for (const c of items) skills[c.id] = { n: 9, streak: MASTERED };
    expect(draw(800).size).toBe(items.length);
  });
});

describe("公式随机练习", () => {
  it("第一次见直接带着做，算看过提示；收起提示自己做对才算数", async () => {
    const { stage, drill } = setup();
    const { id } = drill.item;
    expect(drill.tokens).not.toBeNull();
    await follow(drill);
    expect(drill.phase).toBe("done");
    expect(saved()[id]).toEqual({ n: 1, streak: 0 });
    for (let i = 1; i <= MASTERED; i++) {
      drill.next(id);
      expect(drill.tokens).toBeNull();
      solo(drill, stage);
      expect(saved()[id].streak).toBe(i);
    }
    expect(drill.known(drill.group)).toBe(1);
    drill.next(id);
    drill.hint();
    await follow(drill);
    expect(saved()[id].streak).toBe(0);
  });
  it("第一次见但本来就会，收起提示不算看过", () => {
    const { drill } = setup("pll");
    drill.hideHint();
    expect([drill.helped, drill.tokens]).toEqual([false, null]);
  });
  it("转到一半看提示，会先回到开头", async () => {
    const { drill } = setup("oll");
    drill.hideHint();
    for (const x of ["R", "r", "M'", "F"]) drill.input(x);
    expect(drill.moveCount).toBe(4);
    drill.hint();
    expect(drill.moveCount).toBe(0);
    await follow(drill);
    expect(drill.phase).toBe("done");
  });
  it("跟着提示转错会退回来，等的时候换题也不会乱", async () => {
    vi.useFakeTimers();
    const { stage, drill } = setup();
    const before = JSON.stringify(drill.state), wrong = invertMove(parseToken(drill.tokens![0].replace("2", ""), 3));
    const bad = drill.tokens![0].includes("2") ? parseToken("D", 3) : wrong;
    void stage.turn(bad);
    expect(drill.message?.good).toBe(false);
    await vi.advanceTimersByTimeAsync(300);
    expect(drill.busy).toBe(false);
    expect(JSON.stringify(drill.state.cubies.map((q) => [q.home, q.pos]))).toBe(JSON.stringify(JSON.parse(before).cubies.map((q: { home: number[]; pos: number[] }) => [q.home, q.pos])));
    void stage.turn(parseToken("D", 3));
    drill.next();
    const fresh = JSON.stringify(drill.state);
    await vi.advanceTimersByTimeAsync(300);
    expect(JSON.stringify(drill.state)).toBe(fresh);
    vi.useRealTimers();
    await follow(drill);
    expect(drill.phase).toBe("done");
  });
  it("网址里的范围写错时用第一组", () => {
    expect(setup("pll", "nope").drill.group.id).toBe("edges");
    expect(setup("oll", "all").drill.group.items.length).toBe(57);
  });
});
