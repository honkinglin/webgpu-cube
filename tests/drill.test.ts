import { beforeEach, describe, expect, it, vi } from "vitest";
import { BOTTOM, CASES, DRILLS, DRILL_SETS, FACE_SLOT, SLOTS, drillDone, drillState, withTurn, type DrillSet } from "../src/content/drill";
import type { AlgCase } from "../src/content/algs";
import { CubeState, invertMove } from "../src/core/cube";
import { invertAlg, parseAlg, parseToken } from "../src/core/notation";
import { INTERVALS, MASTERED, isDue, practiced, type Skill } from "../src/core/review";
import { shiftDay } from "../src/core/daily";
import { Drill, WINDOW, chooseCase } from "../src/stage/drill";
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
const setup = (set: DrillSet = "f2l", group = "", now?: () => Date) => {
  const stage = new FakeStage(), drill = new Drill(now);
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
    for (const item of [...CASES[set], ...(set === "f2l" ? BOTTOM : [])]) for (let i = 0; i < 25; i++) {
      const { state, solution } = drillState(set, item, random);
      expect(drillDone(set, state, item), item.id).toBe(false);
      for (const x of solution) state.apply(parseToken(x, 3));
      expect(drillDone(set, state, item), item.id).toBe(true);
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
    expect(setup("pll", "nope").drill.group.id).toBe("two");
    expect(setup("oll", "all").drill.group.items.length).toBe(57);
  });
});

describe("两步法", () => {
  /** 先判断用哪条：转顶层试一遍，看谁能做完这一步 */
  const solveStep = (set: DrillSet, state: CubeState, items: AlgCase[]) => {
    for (const item of items) for (const turn of ["", "U", "U2", "U'"]) {
      const c = state.clone().applyAll(parseAlg(`${turn} ${item.alg}`, 3));
      for (const last of ["", "U", "U2", "U'"]) {
        const d = c.clone().applyAll(parseAlg(last, 3));
        if (drillDone(set, d, item)) return d;
      }
    }
    return null;
  };
  it("只用这 16 条，随便什么顶层都能复原", () => {
    const random = rng(21), [oll, pll] = [DRILLS.oll.starter!.items, DRILLS.pll.starter!.items];
    expect([oll.length, pll.length]).toEqual([10, 6]);
    const { items } = { items: CASES.oll.filter((c) => c.id.startsWith("oll-")) };
    for (const item of items) for (let i = 0; i < 4; i++) {
      let s = drillState("oll", item, random).state;
      const cross = (c: CubeState) => drillDone("oll", c, oll[0]);
      const corners = (c: CubeState) => drillDone("pll", c, pll[0]);
      if (!cross(s)) s = solveStep("oll", s, oll.filter((c) => c.step))!;
      if (!drillDone("oll", s)) s = solveStep("oll", s, oll.filter((c) => !c.step))!;
      if (!corners(s)) s = solveStep("pll", s, pll.filter((c) => c.step))!;
      const turned = ["", "U", "U2", "U'"].map((x) => s.clone().applyAll(parseAlg(x, 3)));
      expect(turned.some((c) => c.isSolved()) || !!solveStep("pll", s, pll.filter((c) => !c.step)), item.id).toBe(true);
    }
  });
  it("只做到一半的题，不会一开始就算做完，也不要求多做", () => {
    const { drill } = setup("oll", "two");
    expect(drill.group.items.filter((c) => c.step === "cross").length).toBe(3);
    // 全部里只有 57 条，不会把两步法的重复算进去
    expect(drill.groups.at(-1)!.items.length).toBe(57);
  });
});

describe("隔天复习", () => {
  const day = "2026-12-31", ms = 5000;
  const known = (): Skill => [1, 2, 3].reduce<Skill>((s) => practiced(s, false, ms, day), { n: 0, streak: 0 });
  it("记住以后第二天再考，按时做对就越隔越久，最多三十天", () => {
    let s = known(), today = day;
    expect([s.streak, s.due]).toEqual([3, "2027-01-01"]);
    for (const gap of [3, 7, 14, 30, 30]) {
      today = s.due!;
      expect([isDue(s, shiftDay(today, -1)), isDue(s, today)]).toEqual([false, true]);
      s = practiced(s, false, ms, today);
      expect(s.due).toBe(shiftDay(today, gap));
    }
    expect(INTERVALS.at(-1)).toBe(30);
  });
  it("没到日子多练不会推后；晚几天来从来的那天算起；忘了就重新学", () => {
    const s = known();
    expect(practiced(s, false, ms, day).due).toBe(s.due);
    expect(practiced(s, false, ms, "2027-01-10").due).toBe("2027-01-13");
    const lost = practiced(s, true, ms, "2027-01-01");
    expect([lost.streak, lost.due, lost.level, lost.best]).toEqual([0, undefined, undefined, ms]);
  });
  it("上线前记住的进度还在，先考一次再排日子", () => {
    const old: Skill = { n: 5, streak: 4, best: 3000 };
    expect(isDue(old, day)).toBe(true);
    expect(practiced(old, false, ms, day)).toEqual({ n: 6, streak: 5, best: 3000, level: 0, due: "2027-01-01" });
  });
  it("过了一天，几套里该复习的都会出现，做完就清空", async () => {
    let now = new Date(2026, 11, 31, 22);
    store.set("twist:drill", JSON.stringify({ "f2l-3": known(), "two-T": known(), "oll-27": known(), "pll-H": { n: 2, streak: 1 } }));
    const { stage, drill } = setup("f2l", "", () => now);
    expect(drill.due).toEqual([]);
    drill.open("f2l", "review");
    expect(drill.phase).toBe("clear");
    drill.input("R");
    expect(drill.state.isSolved()).toBe(true);
    now = new Date(2027, 0, 1, 7);
    expect(drill.due.map((c) => c.id).sort()).toEqual(["f2l-3", "oll-27", "two-T"]);
    drill.next();
    const seen: string[] = [];
    while (drill.phase !== "clear") {
      expect(CASES[drill.set]).toContain(drill.item);
      seen.push(drill.item.id);
      if (drill.item.id === "oll-27") { drill.hint(); await follow(drill); }
      else solo(drill, stage);
      expect(drill.nextIn).toBe(seen.at(-1) === "oll-27" ? null : 3);
      drill.next();
    }
    expect(seen.sort()).toEqual(["f2l-3", "oll-27", "two-T"]);
    expect([saved()["oll-27"].streak, saved()["f2l-3"].due]).toEqual([0, "2027-01-04"]);
    // 离开复习，回到普通练习
    drill.open("oll", "two");
    expect([drill.reviewing, drill.phase, drill.set]).toEqual([false, "ready", "oll"]);
  });
  it("复习里的每种情况都找得到是哪一套", () => {
    const all = DRILL_SETS.flatMap((s) => CASES[s].map((c) => c.id));
    expect(new Set(all).size).toBe(all.length);
  });

  it("其他三个槽：只动那个槽和顶层，四个槽各有 41 种，进度分开记", () => {
    const base = parseAlg("z2", 3);
    for (const slot of SLOTS) {
      const items = CASES.f2l.filter((c) => (c.slot ?? "fr") === slot);
      expect(items.length).toBe(41);
      // 右前、左前、左后、右后的角
      const corner = { fr: [2, 0, 2], fl: [0, 0, 2], bl: [0, 0, 0], br: [2, 0, 0] }[slot];
      for (const c of items) {
        const s = new CubeState(3).applyAll(base).applyAll(parseAlg(invertAlg(c.alg), 3)), home = new CubeState(3).applyAll(base);
        for (const q of s.cubies) {
          const [x, y, z] = q.pos, same = JSON.stringify(q) === JSON.stringify(home.cubies.find((h) => String(h.home) === String(q.home)));
          if (y < 2 && !(x === corner[0] && z === corner[2]) && !same) throw new Error(`${c.id} 动了别的块`);
        }
        // 转整个魔方让这个槽到右前方，要放的角就是右前方那个
        const seen = home.clone().applyAll(parseAlg(FACE_SLOT[slot], 3)).cubies.find((q) => String(q.pos) === "2,0,2")!;
        expect(String(home.cubies.find((q) => String(q.pos) === String(corner))!.home)).toBe(String(seen.home));
      }
    }
    expect(new Set(CASES.f2l.map((c) => c.id)).size).toBe(164);
  });

  it("换槽练：默认还是右前方，换过去进度从头算，混着来四个槽都会出", () => {
    localStorage.setItem("twist:drill", JSON.stringify(Object.fromEntries(CASES.f2l.filter((c) => !c.slot).map((c) => [c.id, { n: 3, streak: 3 }]))));
    const drill = new Drill();
    drill.open("f2l", "basic");
    drill.attach(new FakeStage() as unknown as Stage);
    expect([drill.item.slot, drill.known(drill.group)]).toEqual([undefined, 4]);
    drill.open("f2l", "basic", "bl");
    expect([drill.item.slot, drill.known(drill.group), drill.group.items.length]).toEqual(["bl", 0, 4]);
    drill.open("f2l", "basic", "mix");
    expect(new Set(drill.group.items.map((c) => c.slot ?? "fr"))).toEqual(new Set(SLOTS));
    drill.open("oll", "two");
    expect(drill.group.items.length).toBe(10);
    drill.open("f2l", "basic");
    expect(drill.item.slot).toBeUndefined();
  });
});
