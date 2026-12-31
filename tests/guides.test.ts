import { describe, expect, it } from "vitest";
import { ALL_LESSONS } from "../src/content/courses";
import { OLL, PLL } from "../src/content/algs";
import { demoStart } from "../src/content/demo";
import { GUIDES, guideOrder } from "../src/content/guides";
import { practiceState, randomTap, tapMatches } from "../src/content/practice";
import { ALG_4, left4, stage4 } from "../src/core/coach4";
import { ALG_5 } from "../src/core/coach5";
import { ALG, followAll, nextHint, remaining, stageOf, stagesFor, stepsFor } from "../src/core/coach";
import { drillDone, type DrillSet } from "../src/content/drill";
import { F, CFOP_CHECK, CUBE2_CHECK, CUBE4_CHECK, CUBE5_CHECK, GREEN_ORANGE_CHECK, TOP_LAYER_CHECK } from "./helpers";
import { parseAlg, tokenize } from "../src/core/notation";
import { scramble } from "../src/core/scramble";
import { MASKS } from "../src/core/masks";
import type { CubeState } from "../src/core/cube";

/** 固定随机序列，失败时可以重现 */
const seeded = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const steps = Object.entries(GUIDES).flatMap(([id, list]) => list.map((s, i) => ({ name: `${id} 第 ${i + 1} 屏 ${s.title}`, id, s })));
const orderOf = guideOrder;
const start = (s: (typeof steps)[number]["s"], id = "") => demoStart({ order: orderOf(id), ...s.demo });
const view = (c: CubeState, mask: keyof typeof MASKS = "all") =>
  c.cubies.flatMap((q) => c.stickers(q).filter((t) => MASKS[mask](c, q, t.color)).map((t) => `${q.pos}${t.face}${t.color}`)).sort().join();

describe("傻瓜式课程", () => {
  it("每门课都存在，并以三轮练习结尾", () => {
    for (const [id, list] of Object.entries(GUIDES)) {
      expect(ALL_LESSONS.some((l) => l.lesson.id === id), id).toBe(true);
      const last = list.at(-1)!;
      expect(last.kind === "practice" && last.rounds.length, id).toBe(3);
    }
  });
  it.each(steps.map((x) => [x.name, x.s, x.id] as const))("%s 文字短、记号都能解析", (_, s, id) => {
    expect(s.text.length).toBeLessThanOrEqual(75);
    for (const m of JSON.stringify(s).matchAll(/`([^`]+)`/g)) for (const t of tokenize(m[1])) expect(() => parseAlg(t, orderOf(id))).not.toThrow();
    if (s.kind === "turn" && s.notes) expect(s.notes.length).toBe(tokenize(s.demo.alg).length);
  });
  it.each(steps.filter((x) => x.s.kind === "turn" && /^[23]x/.test(x.id)).map((x) => [x.name, x.s, x.id] as const))("%s 开始时没拼好，做完就到位", (_, s, id) => {
    const n = orderOf(id), c = start(s, id);
    const stage = stepsFor(n)[stagesFor(n).findIndex((x) => x.lesson === id)];
    // 二阶第一屏跟转只是换拿法
    if (s.demo.alg === "x'") return;
    if (stage >= 3) {
      // 有 base 的是分段练习或只做一步，下面单独核对
      if (s.demo.base) return;
      if (stage < 7) expect(stageOf(c)).toBeLessThanOrEqual(stage);
      expect(c.isSolved()).toBe(false);
      expect(stageOf(c.applyAll(parseAlg(s.demo.alg, n)))).toBeGreaterThan(stage);
      return;
    }
    expect(remaining(c, stage)).toBeGreaterThan(0);
    c.applyAll(parseAlg(s.demo.alg, n));
    expect(remaining(c, stage)).toBe(0);
  });
  it.each(steps.filter((x) => x.s.kind === "quiz").map((x) => [x.name, x.s, x.id] as const))("%s 只有正确选项能得到想要的结果", (_, s, id) => {
    if (s.kind !== "quiz" || !s.options.some((o) => o.alg)) return;
    // U' R 之后还差一步 U 才回正，所以小花那题按“花瓣数”判断；其余直接比对结果
    const daisy = !!s.demo.base && s.demo.mask === "whiteEdges";
    const after = s.options.map((o) => start(s, id).applyAll(parseAlg(o.alg ?? "", orderOf(id))));
    if (s.title.startsWith("顶层没有白角")) {
      // 正确做法是把角带到顶层，而不是一步到位
      return;
    }
    const goal = start(s, id).applyAll(parseAlg(s.demo.alg, orderOf(id)));
    after.forEach((c, i) => {
      const good = daisy ? remaining(c, 0) === 0 : view(c, s.demo.mask) === view(goal, s.demo.mask);
      expect(good, s.options[i].text).toBe(i === s.answer);
    });
  });
  it.each([[0, 1], [0, 2], [0, 4], [1, 2], [1, 3], [1, 4], [2, 1], [2, 2], [2, 4],
    [3, 1], [3, 2], [3, 4], [4, 1], [4, 2], [4, 3], [5, 1], [5, 2], [6, 1], [6, 2], [7, 1], [7, 2]])("练习 阶段 %i 差 %i 块：出题正确，跟着提示一定能完成", (stage, left) => {
    const random = seeded(stage * 100 + left + 1);
    for (let i = 0; i < 40; i++) {
      const c = practiceState(stage, left, random);
      expect(stageOf(c, stage === 0)).toBe(stage);
      expect(remaining(c, stage)).toBe(left);
      let guard = 0;
      while (stageOf(c, stage === 0) === stage) {
        const h = nextHint(c, stage === 0);
        if (h.done || ++guard > 20) throw new Error("提示没有把这一阶段做完");
        c.applyAll(parseAlg(h.tokens.join(" "), 3));
      }
      expect(remaining(c, stage)).toBe(0);
    }
  });
  it.each([[2, 1], [2, 2], [2, 3], [5, 1], [5, 2], [6, 1], [6, 2]])("二阶练习 第 %i 步 差 %i：出题正确，跟着提示一定能完成", (step, left) => {
    const random = seeded(step * 100 + left + 7);
    for (let i = 0; i < 40; i++) {
      const c = practiceState(step, left, random, 2);
      expect(stageOf(c)).toBe(step);
      expect(remaining(c, step)).toBe(left);
      let guard = 0;
      while (stageOf(c) === step) {
        const h = nextHint(c);
        if (h.done || ++guard > 20) throw new Error("提示没有把这一阶段做完");
        c.applyAll(parseAlg(h.tokens.join(" "), 2));
      }
    }
  });
  it.each([[0, 2, false], [0, 4, false], [0, 6, false], [1, 2, false], [1, 3, false], [1, 5, false], [3, 3, false], [5, 2, false], [7, 1, false], [6, -1, true], [9, -1, true]])("四阶练习 第 %i 步 差 %i 特殊 %s：出题正确，跟着提示一定能完成", (step, left, parity) => {
    const random = seeded(step * 100 + left + 7);
    for (let i = 0; i < 12; i++) {
      const c = practiceState(step, left, random, 4, parity);
      expect([stage4(c), left4(c, step)]).toEqual([step, left]);
      for (let guard = 0; stage4(c) <= step; guard++) {
        const h = nextHint(c);
        if (h.done || guard > 30) throw new Error("提示没有把这一阶段做完");
        c.applyAll(parseAlg(h.tokens.join(" "), 4));
      }
    }
  });
  it.each([[0, 2, false], [0, 3, false], [0, 5, false], [1, 2, false], [1, 3, false], [1, 4, false], [1, 1, true]])("五阶练习 第 %i 步 差 %i 特殊 %s：出题正确，跟着提示一定能完成", (step, left, parity) => {
    const random = seeded(step * 100 + left + 7);
    for (let i = 0; i < 8; i++) {
      const c = practiceState(step, left, random, 5, parity);
      expect([stageOf(c), remaining(c, step)]).toEqual([step, left]);
      for (let guard = 0; stageOf(c) <= step; guard++) {
        const h = nextHint(c);
        if (h.done || guard > 50) throw new Error("提示没有把这一阶段做完");
        // 配棱那课还没教特殊情况，不能冒出来
        expect(!!h.lesson).toBe(parity);
        c.applyAll(parseAlg(h.tokens.join(" "), 5));
      }
    }
  }, 60000);
  it("四阶和五阶的跟转做完，都得到想要的结果", () => {
    for (const { id, s, name } of steps) {
      if (!/^[45]x/.test(id) || s.kind !== "turn" || s.demo.fromSolved || s.demo.base) continue;
      const c = start(s, id), seen = view(c, s.demo.mask);
      c.applyAll(parseAlg(s.demo.alg, orderOf(id)));
      expect(c.isSolved(), name).toBe(true);
      expect(view(c, s.demo.mask), name).not.toBe(seen);
    }
  });
  it("点一点的题目，正面看得见的小块里一定有答案", () => {
    const random = seeded(9);
    for (let i = 0; i < 60; i++) {
      const c = demoStart({ order: 3, alg: "", fromSolved: true }).applyAll(scramble(3, random));
      const t = randomTap(c, 1 + (i % 3), random);
      expect(c.cubies.some((q) => tapMatches(c, q, t) && c.stickers(q).some((x) => [0, 2, F].includes(x.face) && x.color === t.color))).toBe(true);
    }
  });
  it("正文提到的颜色与画面一致", () => GREEN_ORANGE_CHECK());
  it("后五课写到的图案与画面一致", () => TOP_LAYER_CHECK());
  it("二阶三课写到的图案与画面一致", () => CUBE2_CHECK());
  it("四阶四课写到的图案与画面一致", () => CUBE4_CHECK());
  it("五阶三课写到的图案与画面一致", () => CUBE5_CHECK());
  it("提速四课写到的图案与画面一致", () => CFOP_CHECK());
  it("提速四课的跟转开始时没做完，做完就到位", () => {
    for (const { id, s, name } of steps) {
      if (!id.startsWith("cfop") || s.kind !== "turn" || s.demo.fromSolved || s.demo.base) continue;
      const c = start(s, id), before = view(c, s.demo.mask);
      c.applyAll(parseAlg(s.demo.alg, 3));
      const set = ({ "cfop/overview": "f2l", "cfop/f2l": "f2l", "cfop/oll": "oll", "cfop/pll": "pll" } as Record<string, DrillSet>)[id];
      expect(drillDone(set, c), name).toBe(true);
      expect(view(c, s.demo.mask), name).not.toBe(before);
    }
  });
  it("提速课里分开学的两段，接起来就是整条公式", () => {
    const alg = (id: string, t: string) => GUIDES[id].find((s) => s.title.startsWith(t))!.demo;
    for (const [id, a, b, whole] of [["cfop/pll", "有眼睛，前一半", "有眼睛，后一半", "有眼睛，连起来"], ["cfop/f2l", "先拆开", "再从右边放", "别的情况"]]) {
      expect(`${alg(id, a).alg} ${alg(id, b).alg}`).toBe(alg(id, whole).alg);
      expect(view(demoStart({ order: 3, ...alg(id, a) }))).toBe(view(demoStart({ order: 3, ...alg(id, whole) })));
    }
    expect(`${alg("cfop/pll", "没有眼睛，前一半").alg} ${alg("cfop/pll", "没有眼睛，后一半").alg}`).toBe(PLL.find((c) => c.id === "pll-Y")!.alg);
    expect(tokenize(OLL.find((c) => c.id === "oll-25")!.alg).slice(1)).toEqual(tokenize(OLL.find((c) => c.id === "oll-24")!.alg).slice(0, -1));
  });
  it("分段练习首尾相接，接起来就是整条公式", () => {
    for (const [id, alg] of [["3x3/middle", ALG.midRight], ["3x3/yellow-face", ALG.sune], ["3x3/top-corners", ALG.corners], ["3x3/top-edges", ALG.edges], ["4x4/edges", ALG_4.pair], ["4x4/parity", ALG_4.flip], ["5x5/edges", ALG_5.pair], ["5x5/parity", ALG_5.parity]]) {
      const n = orderOf(id), parts = GUIDES[id].filter((s) => /半段：|第.段：/.test(s.title));
      expect(parts.map((s) => s.demo.alg).join(" "), id).toBe(alg);
      const all = parts.map((s) => s.demo);
      all.slice(1).forEach((d, i) => expect(view(demoStart({ order: n, ...d }))).toBe(view(demoStart({ order: n, ...all[i] }).applyAll(parseAlg(all[i].alg, n)))));
    }
  });
  it("公式做到一半也认得出接下来该转哪一步", () => {
    const tokens = tokenize(ALG.edges);
    const at = followAll(tokens, parseAlg("R U' R U R", 3), 3)!;
    expect(at.cursor).toBe(5);
    expect(followAll(tokens, parseAlg("R U", 3), 3)).toBeNull();
    expect(followAll(tokens, parseAlg(ALG.edges, 3), 3)).toBeNull();
    // 半圈拆成两下，转了一下时剩下另一下
    expect(followAll(["U2", "R"], parseAlg("U", 3), 3)).toEqual({ tokens: ["U", "R"], cursor: 0 });
  });
});
