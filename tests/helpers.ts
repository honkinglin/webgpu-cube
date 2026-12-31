import { expect } from "vitest";
import { demoStart } from "../src/content/demo";
import { GUIDES, guideOrder } from "../src/content/guides";
import { cellPos } from "../src/core/facelets";

export const F = 4;
const R = 0, U = 2, GREEN = 4, ORANGE = 1, WHITE = 2, YELLOW = 3;
const at = (id: string, title: string) => {
  const s = GUIDES[id].find((x) => x.title.startsWith(title))!;
  return demoStart({ order: guideOrder(id), ...s.demo });
};

/** 逐条核对正文里写死的颜色和方位 */
export function GREEN_ORANGE_CHECK() {
  const flower = at("3x3/daisy", "先拼一朵小花");
  expect(flower.colorAt([1, 2, 1], U)).toBe(YELLOW);
  for (const p of [[1, 2, 2], [1, 2, 0], [0, 2, 1], [2, 2, 1]] as [number, number, number][]) expect(flower.colorAt(p, U)).toBe(WHITE);
  expect(at("3x3/daisy", "花瓣在右边").colorAt([2, 1, 2], F)).toBe(WHITE);
  expect(at("3x3/daisy", "花瓣在左边").colorAt([0, 1, 2], F)).toBe(WHITE);
  expect(at("3x3/daisy", "花瓣在底下").colorAt([1, 0, 2], 3)).toBe(WHITE);
  expect(at("3x3/daisy", "花瓣站歪了").colorAt([1, 2, 2], F)).toBe(WHITE);
  const blocked = at("3x3/daisy", "上面已经有花瓣了");
  expect(blocked.colorAt([2, 1, 2], F)).toBe(WHITE);
  expect(blocked.colorAt([2, 2, 1], U)).toBe(WHITE);
  const aligned = at("3x3/cross", "颜色对上了");
  expect([aligned.colorAt([1, 2, 2], U), aligned.colorAt([1, 2, 2], F), aligned.colorAt([1, 1, 2], F)]).toEqual([WHITE, GREEN, GREEN]);
  const off = at("3x3/cross", "颜色没对上");
  expect([off.colorAt([2, 2, 1], U), off.colorAt([2, 2, 1], R), off.colorAt([2, 1, 1], R)]).toEqual([WHITE, GREEN, ORANGE]);
  const quiz = at("3x3/cross", "这片花瓣该怎么放");
  expect([quiz.colorAt([1, 2, 2], F), quiz.colorAt([1, 1, 2], F)]).toEqual([ORANGE, GREEN]);
  const corner = at("3x3/corners", "另外两种颜色");
  expect([corner.colorAt([2, 2, 2], R), corner.colorAt([2, 2, 2], U), corner.colorAt([2, 2, 2], F)].sort()).toEqual([ORANGE, WHITE, GREEN]);
  expect(at("3x3/corners", "一遍没好").colorAt([2, 2, 2], U)).toBe(WHITE);
  const pieces = at("basics/pieces", "这一面最后");
  expect(pieces.colorAt([1, 1, 2], F)).toBe(GREEN);
}

/** 中层和顶层五课：核对正文描述的位置、颜色和图案 */
export function TOP_LAYER_CHECK() {
  type P = [number, number, number];
  const L = 1, B = 5, RED = 0, BLUE = 5;
  const m = (t: string) => at("3x3/middle", t);
  const edge = (t: string) => [m(t).colorAt([1, 2, 2], F), m(t).colorAt([1, 2, 2], U)];
  for (const t of ["在顶层找", "它该往左插", "往右插，前半段", "连起来", "不看箭头"]) expect(edge(t), t).toEqual([GREEN, ORANGE]);
  expect(edge("往左插")).toEqual([GREEN, RED]);
  expect(m("先对颜色").colorAt([2, 2, 1], R)).toBe(GREEN);
  expect(m("往左插").colorAt([0, 1, 1], L)).toBe(RED);
  const held = m("棱对在别的面上");
  expect([held.colorAt([2, 2, 1], R), held.colorAt([2, 1, 1], R)]).toEqual([GREEN, GREEN]);
  const stuck = m("顶层的棱都带黄色");
  expect([stuck.colorAt([2, 1, 2], F), stuck.colorAt([2, 1, 2], R)]).toEqual([ORANGE, GREEN]);
  for (const [p, f] of [[[1, 2, 2], F], [[1, 2, 0], B], [[0, 2, 1], L], [[2, 2, 1], R]] as [P, number][])
    expect([stuck.colorAt(p, U), stuck.colorAt(p, f)]).toContain(YELLOW);

  // 顶面黄棱朝上的方位，顺序为后、右、前、左
  const cross = (t: string) => ([[1, 2, 0], [2, 2, 1], [1, 2, 2], [0, 2, 1]] as P[]).map((p) => (at("3x3/yellow-cross", t).colorAt(p, U) === YELLOW ? 1 : 0)).join("");
  expect(cross("第一种样子")).toBe("0101");
  expect(cross("一字要横着放")).toBe("1010");
  expect(cross("第二种样子")).toBe("1001");
  expect(cross("拐角：放在后面和左面")).toBe("1001");
  expect(cross("拐角没摆好")).toBe("0110");
  expect(cross("第三种样子")).toBe("0000");
  expect(cross("一个点")).toBe("0000");
  expect(["1100", "0110", "0011", "1001"]).toContain(cross("这是哪种样子"));

  const corners: P[] = [[0, 2, 2], [2, 2, 2], [2, 2, 0], [0, 2, 0]];
  const fish = (t: string) => { const c = at("3x3/yellow-face", t); return { up: corners.map((p) => c.colorAt(p, U) === YELLOW), c }; };
  expect(fish("数一数").up).toEqual([true, false, false, false]);
  expect(fish("1 个：").up).toEqual([false, true, false, false]);
  expect(fish("做完还是一条鱼").up).toEqual([false, false, true, false]);
  for (const t of ["1 个都没有", "左前角该怎么摆"]) {
    expect(fish(t).up.filter(Boolean).length).toBe(0);
    expect(fish(t).c.colorAt([0, 2, 2], L)).toBe(YELLOW);
  }
  expect(fish("有 2 个").up.filter(Boolean).length).toBe(2);
  expect(fish("有 2 个").c.colorAt([0, 2, 2], F)).toBe(YELLOW);

  // 每一面最上面一排：前、右、后、左
  const rows: [number, P[]][] = [[F, [[0, 2, 2], [1, 2, 2], [2, 2, 2]]], [R, [[2, 2, 2], [2, 2, 1], [2, 2, 0]]], [B, [[2, 2, 0], [1, 2, 0], [0, 2, 0]]], [L, [[0, 2, 0], [0, 2, 1], [0, 2, 2]]]];
  const row = (id: string, t: string) => rows.map(([f, ps]) => ps.map((p) => at(id, t).colorAt(p, f)));
  const eyes = (t: string) => row("3x3/top-corners", t).map((r) => r[0] === r[2]);
  const bars = (t: string) => row("3x3/top-edges", t).map((r) => new Set(r).size === 1);
  expect(eyes("找一双眼睛")).toEqual([true, false, false, false]);
  expect(row("3x3/top-corners", "找一双眼睛")[0][0]).toBe(ORANGE);
  expect(eyes("把眼睛放到背面")).toEqual([true, false, false, false]);
  for (const t of ["连起来", "不看箭头"]) { expect(eyes(t)).toEqual([false, false, true, false]); expect(bars(t)).toEqual([false, false, true, false]); }
  expect(eyes("眼睛在右面")).toEqual([false, true, false, false]);
  expect(eyes("哪一面都没有眼睛")).toEqual([false, false, false, false]);
  expect(bars("找三格同色")).toEqual([true, false, false, false]);
  expect(row("3x3/top-edges", "找三格同色")[0]).toEqual([BLUE, BLUE, BLUE]);
  expect(bars("把这一排放到背面")).toEqual([true, false, false, false]);
  expect(bars("同色的一排在右面")).toEqual([false, true, false, false]);
  expect(bars("哪一面都没有同色")).toEqual([false, false, false, false]);
  expect(bars("最后，把顶层转正")).toEqual([true, true, true, true]);
}

/** 二阶三课 */
export function CUBE2_CHECK() {
  type P = [number, number, number];
  const L = 1, D = 3, B = 5;
  const first = (t: string) => at("2x2/first-layer", t);
  const ref = first("第一个角");
  expect(ref.colorAt([0, 1, 1], F)).toBe(WHITE);
  const home = first("看颜色");
  expect([R, U, F].map((f) => home.colorAt([1, 1, 1], f)).sort()).toEqual([ORANGE, WHITE, GREEN]);
  expect([home.colorAt([0, 0, 1], F), home.colorAt([1, 0, 0], R)]).toEqual([GREEN, ORANGE]);
  expect(first("一遍没好").colorAt([1, 1, 1], U)).toBe(WHITE);
  const wrong = first("底面全白了");
  const ring: [P, P, number][] = [[[0, 0, 1], [1, 0, 1], F], [[1, 0, 1], [1, 0, 0], R], [[1, 0, 0], [0, 0, 0], B], [[0, 0, 0], [0, 0, 1], L]];
  for (const [a, b] of ring) expect([wrong.colorAt(a, D), wrong.colorAt(b, D)]).toEqual([WHITE, WHITE]);
  expect(ring.every(([a, b, f]) => wrong.colorAt(a, f) === wrong.colorAt(b, f))).toBe(false);
  // 这个错位从默认角度就看得见
  expect(ring.slice(0, 2).some(([a, b, f]) => wrong.colorAt(a, f) !== wrong.colorAt(b, f))).toBe(true);

  const corners: P[] = [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]];
  const face = (t: string) => { const c = at("2x2/yellow-face", t); return { up: corners.map((p) => c.colorAt(p, U) === YELLOW), c }; };
  expect(face("数一数").up).toEqual([true, false, false, false]);
  expect(face("1 个：").up).toEqual([false, true, false, false]);
  expect(face("做完还是只有").up).toEqual([false, false, true, false]);
  for (const t of ["1 个都没有", "左前角该怎么摆"]) {
    expect(face(t).up.some(Boolean)).toBe(false);
    expect(face(t).c.colorAt([0, 1, 1], L)).toBe(YELLOW);
  }
  expect(face("有 2 个").up.filter(Boolean).length).toBe(2);
  expect(face("有 2 个").c.colorAt([0, 1, 1], F)).toBe(YELLOW);

  const top: [number, P, P][] = [[F, [0, 1, 1], [1, 1, 1]], [R, [1, 1, 1], [1, 1, 0]], [B, [1, 1, 0], [0, 1, 0]], [L, [0, 1, 0], [0, 1, 1]]];
  const eyes = (t: string) => { const c = at("2x2/top-corners", t); return top.map(([f, a, b]) => c.colorAt(a, f) === c.colorAt(b, f)); };
  expect(eyes("找一双眼睛")).toEqual([true, false, false, false]);
  expect(at("2x2/top-corners", "找一双眼睛").colorAt([0, 1, 1], F)).toBe(ORANGE);
  expect(eyes("把眼睛放到背面")).toEqual([true, false, false, false]);
  for (const t of ["连起来", "不看箭头"]) expect(eyes(t)).toEqual([false, false, true, false]);
  expect(eyes("眼睛在右面")).toEqual([false, true, false, false]);
  expect(eyes("哪一面都没有眼睛")).toEqual([false, false, false, false]);
  expect(eyes("最后，把顶层转正")).toEqual([true, true, true, true]);
}

/** 四阶四课 */
export function CUBE4_CHECK() {
  type P = [number, number, number];
  const L = 1, D = 3, B = 5, RED = 0, BLUE = 5;
  const mid = (id: string, t: string, f: number) => { const c = at(id, t); return [5, 6, 9, 10].map((i) => c.colorAt(cellPos(4, f, i), f)); };
  const C = (t: string, f: number) => mid("4x4/centers", t, f);
  // 每面中间四格：左上、右上、左下、右下
  expect(C("先拼白色", U)).toEqual([WHITE, BLUE, WHITE, BLUE]);
  expect(C("先拼白色", F)).toEqual([GREEN, WHITE, GREEN, WHITE]);
  expect(C("白色横着", F)).toEqual([WHITE, WHITE, GREEN, GREEN]);
  for (const t of ["再拼黄色", "不看箭头"]) {
    expect(C(t, F)).toEqual([GREEN, YELLOW, GREEN, YELLOW]);
    expect(C(t, D)).toEqual([WHITE, WHITE, WHITE, WHITE]);
  }
  expect(C("只差一块", U).filter((c) => c === YELLOW).length).toBe(3);
  expect(C("只差一块", F)).toEqual([GREEN, GREEN, GREEN, YELLOW]);
  const all = (c: number) => [c, c, c, c];
  expect([U, D, F, L, R].map((f) => C("记住颜色的顺序", f))).toEqual([RED, ORANGE, GREEN, WHITE, YELLOW].map(all));
  expect([C("顶面该拼什么颜色", F), C("顶面该拼什么颜色", L)]).toEqual([all(GREEN), all(WHITE)]);
  expect(C("顶面该拼什么颜色", U).sort()).toEqual([RED, RED, BLUE, BLUE]);
  expect(C("要的颜色在底面", D).filter((c) => c === RED).length).toBe(2);

  const same = (t: string, a: P, b: P) => {
    const c = at("4x4/edges", t), of = (p: P) => c.stickers(c.cubies.find((q) => String(q.pos) === String(p))!).map((x) => x.color).sort().join();
    return of(a) === of(b);
  };
  const low: P = [0, 1, 3];
  for (const t of ["找到颜色相同", "连起来", "不看箭头"]) expect(same(t, low, [3, 1, 3]), t).toBe(true);
  expect(same("不在前面", low, [3, 2, 0])).toBe(true);
  expect(same("高度不一样", low, [3, 2, 3])).toBe(true);
  const found = at("4x4/edges", "找到颜色相同");
  expect([found.colorAt(low, F), found.colorAt(low, L)]).toEqual([GREEN, RED]);

  const ups = (id: string, t: string) => { const c = at(id, t); return ([[[1, 3, 0], [2, 3, 0]], [[3, 3, 1], [3, 3, 2]], [[1, 3, 3], [2, 3, 3]], [[0, 3, 1], [0, 3, 2]]] as P[][]).map((g) => g.filter((p) => c.colorAt(p, U) === YELLOW).length / 2).join(""); };
  expect(ups("4x4/reduce", "有时会冒出")).toBe("1101");
  expect(ups("4x4/parity", "第一种")).toBe("1101");
  expect(ups("4x4/parity", "这是特殊情况吗").replace(/0/g, "")).toBe("1");
  expect(ups("4x4/reduce", "黄色十字")).toBe("0101");
  const mr = at("4x4/reduce", "中间一层");
  expect([mr.colorAt([1, 3, 3], F), mr.colorAt([1, 3, 3], U)]).toEqual([GREEN, ORANGE]);
  const petal = at("4x4/reduce", "白色十字");
  expect([petal.colorAt([3, 3, 1], U), petal.colorAt([3, 3, 1], R)]).toEqual([WHITE, GREEN]);
  for (const t of ["第二种", "对调前后"]) {
    const c = at("4x4/parity", t);
    expect([c.colorAt([1, 3, 3], F), c.colorAt([1, 3, 0], B), c.colorAt([0, 3, 1], L)]).toEqual([BLUE, GREEN, RED]);
  }
}
