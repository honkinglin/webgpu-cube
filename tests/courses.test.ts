import { describe, expect, it } from "vitest";
import { ALL_LESSONS } from "../src/content/courses";
import { demoStart } from "../src/content/demo";
import { F2L, OLL, PLL } from "../src/content/algs";
import { ALG, STAGES_2, STAGES_4 } from "../src/core/coach";
import { U, YELLOW } from "../src/core/cube";
import { MASKS } from "../src/core/masks";
import { parseAlg, tokenize } from "../src/core/notation";

const ids = ALL_LESSONS.map((l) => l.lesson.id);
const demos = ALL_LESSONS.flatMap(({ lesson }) => lesson.blocks.flatMap((b) => (b.type === "cases" ? b.items.map((c) => ({ id: `${lesson.id} ${c.name}`, demo: c.demo })) : [])));

// 这个演示就是要说明：三阶中心的相对位置不会变
const CENTERS_NEVER_MOVE = new Set(["basics/pieces 中心块，6 个，一种颜色"]);

describe("课程", () => {
  it("课程 id 唯一", () => expect(new Set(ids).size).toBe(ids.length));
  it("一共 27 课，正好贴满进度魔方看得见的三个面", () => expect(ids.length).toBe(27));
  it("教练里的阶段都有对应课程", () => {
    for (const s of [...STAGES_2, ...STAGES_4]) expect(ids).toContain(s.lesson);
  });
  it.each(demos.map((d) => [d.id, d.demo] as const))("%s 的演示能播完并得到预期结果", (_, d) => {
    const s = demoStart(d);
    s.applyAll(parseAlg(d.alg, d.order));
    if (!d.base && _ !== "basics/notation 六个外层") expect(s.isSolved()).toBe(true);
  });
  it.each(demos.filter((d) => !d.demo.fromSolved && !CENTERS_NEVER_MOVE.has(d.id)).map((d) => [d.id, d.demo] as const))("%s 开始时，看得到的贴纸确实还没拼好", (_, d) => {
    const s = demoStart(d);
    const show = MASKS[d.mask ?? "all"];
    // 与结束状态相比，可见贴纸必须有变化，否则演示没有意义
    const view = () => s.cubies.flatMap((q) => s.stickers(q).filter((t) => show(s, q, t.color)).map((t) => `${q.pos}${t.face}${t.color}`)).sort().join();
    const before = view();
    s.applyAll(parseAlg(d.alg, d.order));
    expect(view()).not.toBe(before);
  });
  it("“另一种小鱼”两遍都从黄角在左前方开始", () => {
    const { demo } = demos.find((d) => d.id.includes("另一种小鱼"))!;
    const s = demoStart(demo);
    const half = parseAlg(ALG.sune, 3);
    const ups = () => [[0, 0], [0, 2], [2, 0], [2, 2]].filter(([x, z]) => s.colorAt([x, 2, z], U) === YELLOW).map(String);
    expect(ups()).toEqual(["0,2"]);
    s.applyAll([...half, ...parseAlg("U2", 3)]);
    expect(ups()).toEqual(["0,2"]);
  });
  it("引用的公式都存在", () => {
    const known = new Set([...OLL, ...PLL, ...F2L].map((a) => a.id));
    for (const { lesson } of ALL_LESSONS) for (const b of lesson.blocks) if (b.type === "algs") for (const id of b.ids) expect(known).toContain(id);
  });
  it("正文里的记号都能解析", () => {
    for (const { lesson } of ALL_LESSONS)
      for (const m of JSON.stringify(lesson).matchAll(/`([^`]+)`/g)) for (const t of tokenize(m[1])) expect(() => parseAlg(t, 7), t).not.toThrow();
  });
});
