import { beforeEach, describe, expect, it, vi } from "vitest";
import { PATTERNS } from "../src/content/patterns";
import { CubeState } from "../src/core/cube";
import { readCells } from "../src/core/facelets";
import { invertAlg, moveToToken, parseAlg, tokenize } from "../src/core/notation";
import { QR_MAX, qrCells } from "../src/core/qr";
import { scramble } from "../src/core/scramble";
import { decodeChallenge, encodeChallenge } from "../src/core/share";
import { PatternRun } from "../src/stage/pattern";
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
beforeEach(() => store.clear());

const made = (alg: string) => new CubeState(3).applyAll(parseAlg(alg, 3));
/** 每一面写成九个字符，# 是和中心同色的格子 */
const shapes = (alg: string) => readCells(made(alg)).map((f) => f.map((c) => (c === f[4] ? "#" : ".")).join(""));
const colors = (alg: string) => readCells(made(alg)).map((f) => new Set(f).size);

describe("花样图案", () => {
  it.each(PATTERNS)("$name：只转外层，倒着做回到复原", ({ alg }) => {
    expect(tokenize(alg).every((x) => /^[RLUDFB][2']?$/.test(x))).toBe(true);
    expect(made(alg).isSolved()).toBe(false);
    expect(made(`${alg} ${invertAlg(alg)}`).isSolved()).toBe(true);
  });
  it("拼出来的样子和名字对得上", () => {
    const alg = (id: string) => PATTERNS.find((p) => p.id === id)!.alg;
    const all = (s: string) => Array(6).fill(s);
    expect(shapes(alg("checker"))).toEqual(all("#.#.#.#.#"));
    expect(shapes(alg("dots"))).toEqual(all("....#...."));
    expect(shapes(alg("plus"))).toEqual(all(".#.###.#."));
    expect(shapes(alg("flip"))).toEqual(all("#.#.#.#.#"));
    // 顺序是 右 左 上 下 前 后
    expect(shapes(alg("h")).slice(4)).toEqual(["#.#####.#", "#.#####.#"]);
    for (const id of ["checker", "dots", "plus", "snake", "cube"]) expect(colors(alg(id)), id).toEqual(Array(6).fill(2));
    for (const id of ["nest", "tetris"]) expect(colors(alg(id)), id).toEqual(Array(6).fill(3));
    // 全部翻面：角都没动，棱都在原位
    for (const q of made(alg("flip")).cubies) expect(q.pos).toEqual(q.home);
  });
  it("编号和公式都不重复", () => {
    expect(new Set(PATTERNS.map((p) => p.id)).size).toBe(PATTERNS.length);
    expect(new Set(PATTERNS.map((p) => JSON.stringify(readCells(made(p.alg))))).size).toBe(PATTERNS.length);
  });

  const open = (id: string) => {
    const run = new PatternRun(), stage = new FakeStage();
    run.open(id);
    run.attach(stage as unknown as Stage);
    return { run, stage };
  };
  const follow = (run: PatternRun) => { for (let i = 0; i < 60 && run.token; i++) run.input(run.expected!); };

  it.each(PATTERNS)("$name：跟着按键做完，再转回去", ({ id, alg }) => {
    const { run } = open(id);
    follow(run);
    expect(run.phase).toBe("made");
    expect(readCells(run.state)).toEqual(readCells(made(alg)));
    expect(run.done).toEqual([id]);
    run.back();
    follow(run);
    expect(run.phase).toBe("home");
    expect(run.state.isSolved()).toBe(true);
    expect(new PatternRun().done).toEqual([id]);
  });
  it("转错会说明原因并退回，不影响继续", async () => {
    const { run } = open("dots");
    run.input("F");
    expect([run.busy, run.message?.good]).toEqual([true, false]);
    await vi.waitFor(() => expect(run.busy).toBe(false));
    expect([run.cursor, run.state.isSolved()]).toEqual([0, true]);
    follow(run);
    expect(run.phase).toBe("made");
  });
  it("自动演示能停下来自己转；停下马上再开也不会多转", async () => {
    const { run } = open("dots");
    const end = run.watch();
    await vi.waitFor(() => expect(run.cursor).toBe(2));
    run.pause();
    const at = run.cursor;
    const again = run.watch();
    await Promise.all([end, again]);
    expect(at).toBe(2);
    expect(run.phase).toBe("made");
    expect(readCells(run.state)).toEqual(readCells(made(run.pattern.alg)));
  });
  it("做到一半换图案或离开，都从头开始", async () => {
    const { run, stage } = open("dots");
    void run.watch();
    run.open("plus");
    expect([run.cursor, run.watching, run.state.isSolved()]).toEqual([0, false, true]);
    run.input("U");
    run.detach();
    expect(stage.onMove).toBeNull();
    run.attach(stage as unknown as Stage);
    await new Promise((r) => setTimeout(r, 200));
    expect([run.cursor, run.state.isSolved()]).toEqual([0, true]);
  });
  it("网址写错时打开第一个", () => expect(open("没有这个").run.pattern).toBe(PATTERNS[0]));
});

describe("成绩图上的二维码", () => {
  const link = (n: number) => {
    const c = { order: n, alg: scramble(n).map((m) => moveToToken(m, n)).join(" "), ms: 65430, help: 0 as const };
    expect(decodeChallenge(encodeChallenge(c))).toEqual(c);
    return `https://honkinglin.github.io/webgpu-cube/#/duel/${encodeChallenge(c)}`;
  };
  it.each([2, 3, 4, 5])("%i 阶的链接放得下", (n) => {
    const cells = qrCells(link(n))!;
    expect(cells.length).toBeLessThanOrEqual(QR_MAX);
    expect(cells.every((r) => r.length === cells.length)).toBe(true);
  });
  it("太长就不画，免得扫不出来", () => expect([qrCells("x".repeat(1000)), qrCells("x".repeat(9000))]).toEqual([null, null]));
});
