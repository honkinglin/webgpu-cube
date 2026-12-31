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

/** 五阶三课 */
export function CUBE5_CHECK() {
  type P = [number, number, number];
  const D = 3;
  const mid = (t: string, f: number) => { const c = at("5x5/centers", t); return [6, 7, 8, 11, 12, 13, 16, 17, 18].map((i) => c.colorAt(cellPos(5, f, i), f)); };
  const many = (t: string, f: number, c: number) => mid(t, f).filter((x) => x === c).length;
  // 每面中间九格，从左上到右下
  const G = GREEN, Y = YELLOW, W = WHITE;
  expect([many("这样的顶面", U, G), many("这样的顶面", U, Y), mid("这样的顶面", U)[4]]).toEqual([6, 3, Y]);
  expect([2, 5, 8].map((i) => mid("先拼白色", U)[i] === W)).toEqual([false, false, false]);
  expect(many("先拼白色", U, W)).toBe(6);
  expect(mid("先拼白色", F)).toEqual([G, G, W, G, G, W, G, G, W]);
  expect(mid("再拼黄色", F)).toEqual([G, G, Y, G, G, Y, G, G, Y]);
  expect(mid("差两块", F)).toEqual([G, G, G, G, G, Y, G, G, Y]);
  for (const t of ["只差一块斜角", "不看箭头"]) expect(mid(t, F)).toEqual([G, G, Y, G, G, G, G, G, G]);
  for (const t of ["只差一块正边", "这时候该用"]) expect(mid(t, F)).toEqual([G, G, G, G, G, Y, G, G, G]);
  for (const [t, n] of [["再拼黄色", 6], ["差两块", 7], ["只差一块斜角", 8], ["只差一块正边", 8], ["这时候该用", 8]] as const) {
    expect(many(t, U, Y), t).toBe(n);
    expect(many(t, D, W), t).toBe(9);
  }
  // 缺的那格是正边还是斜角
  expect(mid("只差一块斜角", U).findIndex((c) => c !== Y) % 2).toBe(0);
  expect(mid("只差一块正边", U).findIndex((c) => c !== Y) % 2).toBe(1);

  const E = (t: string) => at("5x5/edges", t);
  const of = (t: string, p: P) => { const c = E(t); return c.stickers(c.cubies.find((q) => String(q.pos) === String(p))!).map((x) => x.color).sort().join(); };
  const GO = [ORANGE, GREEN].sort().join();
  for (const t of ["找到同色", "第一段", "连起来", "不看箭头"]) expect([of(t, [0, 3, 4]), of(t, [4, 2, 4])], t).toEqual([GO, GO]);
  expect([of("不在前面", [0, 3, 4]), of("不在前面", [4, 2, 0])]).toEqual([GO, GO]);
  const half = "已经配好一边";
  expect(new Set([of(half, [0, 1, 4]), of(half, [0, 2, 4]), of(half, [4, 1, 4])]).size).toBe(1);
  expect(of(half, [0, 3, 4])).not.toBe(of(half, [0, 2, 4]));
  // 错开之后，右前方上面那块和中间那块对没对上
  const over = (c: ReturnType<typeof at>) => [F, R].map((f) => c.colorAt([4, 3, 4], f) === c.colorAt([4, 2, 4], f));
  expect(over(E("第二段"))).toEqual([true, true]);
  const wrong = E("错开以后");
  expect([over(wrong), of("错开以后", [4, 3, 4]) === of("错开以后", [4, 2, 4])]).toEqual([[false, false], true]);

  for (const t of ["最后一组", "还能用", "连起来", "不看箭头"]) {
    const c = at("5x5/parity", t), row = (f: number, ps: P[]) => ps.map((p) => c.colorAt(p, f));
    expect(row(U, [[1, 4, 4], [2, 4, 4], [3, 4, 4]]), t).toEqual([G, Y, G]);
    expect(row(F, [[1, 4, 4], [2, 4, 4], [3, 4, 4]]), t).toEqual([Y, G, Y]);
  }
  const side = at("5x5/parity", "不在顶层前面");
  expect([1, 2, 3].map((y) => side.colorAt([4, y, 4], F) === side.colorAt([4, 2, 4], F))).toEqual([false, true, false]);
}

/** 提速四课：核对正文描述的位置、颜色和图案 */
export function CFOP_CHECK() {
  type P = [number, number, number];
  const L = 1, B = 5, RED = 0, BLUE = 5;
  const first = (t: string) => at("cfop/overview", t);
  expect([first("白色朝上").colorAt([1, 2, 2], U), first("白色朝上").colorAt([1, 2, 2], F)]).toEqual([WHITE, GREEN]);
  expect([first("在中层，白色朝右").colorAt([2, 1, 2], R), first("在中层，白色朝右").colorAt([2, 1, 2], F)]).toEqual([WHITE, GREEN]);
  for (const t of ["在中层，白色朝左", "这块白棱"]) expect([first(t).colorAt([0, 1, 2], L), first(t).colorAt([0, 1, 2], F)]).toEqual([WHITE, GREEN]);
  expect(first("在顶层，白色朝着你").colorAt([1, 2, 2], F)).toBe(WHITE);
  expect(first("在中层，白色朝着你").colorAt([2, 1, 2], F)).toBe(WHITE);

  // 角的白色朝哪面，棱在哪里、顶上什么颜色
  const pair = (t: string, white: number, edge: P, up?: number) => {
    const c = at("cfop/f2l", t), q = c.cubies.find((x) => String(x.pos) === String(edge))!;
    expect(c.colorAt([2, 2, 2], white), t).toBe(WHITE);
    expect(c.stickers(q).map((x) => x.color).sort(), t).toEqual([ORANGE, GREEN]);
    if (up !== undefined) expect(c.colorAt(edge, U), t).toBe(up);
  };
  pair("第一种", R, [1, 2, 0]); pair("第二种", F, [0, 2, 1]);
  pair("第三种", F, [2, 2, 1], GREEN); pair("第四种", R, [1, 2, 2], ORANGE);
  pair("不看箭头", F, [2, 2, 1], GREEN);
  pair("这是哪一种", R, [1, 2, 0], GREEN);
  for (const t of ["别的情况", "先拆开"]) pair(t, R, [2, 2, 1], GREEN);
  pair("再从右边放", R, [1, 2, 0], GREEN);
  pair("白色朝上", U, [2, 2, 1]); pair("卡在槽里", U, [2, 1, 2]);

  const O = (t: string) => at("cfop/oll", t);
  const cross = (t: string) => ([[1, 2, 0], [2, 2, 1], [1, 2, 2], [0, 2, 1]] as P[]).map((p) => (O(t).colorAt(p, U) === YELLOW ? 1 : 0)).join("");
  expect(cross("一字")).toBe("0101");
  for (const t of ["拐角", "该用哪一条"]) expect(cross(t)).toBe("1001");
  expect(cross("一个点")).toBe("0000");
  // 四个角的黄色朝哪面：左前、右前、右后、左后
  const faces = (t: string) => ([[0, 2, 2], [2, 2, 2], [2, 2, 0], [0, 2, 0]] as P[]).map((p) => {
    const c = O(t);
    return "RLUDFB"[c.stickers(c.cubies.find((q) => String(q.pos) === String(p))!).find((x) => x.color === YELLOW)!.face];
  }).join("");
  expect(faces("小鱼一").slice(0, 2)).toBe("UF");
  expect(faces("鱼头该放在哪").slice(0, 2)).toBe("UF");
  expect([faces("小鱼二")[2], faces("小鱼二")[0]]).toEqual(["U", "F"]);
  for (const t of ["小鱼一", "小鱼二"]) expect(faces(t).match(/U/g)!.length).toBe(1);
  expect(faces("没有黄角，前后")).toBe("FFBB");
  const left = faces("没有黄角，左面");
  expect([left[0], left[3], left.includes("U"), left[1] === left[2]]).toEqual(["L", "L", false, false]);
  expect(faces("两个黄角在前排")).toBe("UUBB");
  expect(faces("两个黄角在右边")).toBe("FUUB");
  expect(faces("两个黄角在对角").slice(0, 3)).toBe("UFU");

  const rows: [number, P[]][] = [[F, [[0, 2, 2], [1, 2, 2], [2, 2, 2]]], [R, [[2, 2, 2], [2, 2, 1], [2, 2, 0]]], [B, [[2, 2, 0], [1, 2, 0], [0, 2, 0]]], [L, [[0, 2, 0], [0, 2, 1], [0, 2, 2]]]];
  const row = (t: string) => rows.map(([f, ps]) => ps.map((p) => at("cfop/pll", t).colorAt(p, f)));
  const eyes = (t: string) => row(t).map((r) => r[0] === r[2]);
  for (const t of ["先找眼睛", "有眼睛，前一半", "有眼睛，连起来", "该用哪一条换角"]) expect(eyes(t), t).toEqual([false, false, false, true]);
  expect(row("该用哪一条换角")[3][0]).toBe(RED);
  expect(eyes("没有眼睛，前一半")).toEqual([false, false, false, false]);
  const bars = (t: string) => row(t).map((r) => new Set(r).size === 1);
  for (const [t, mid] of [["三条棱轮换，去右面", ORANGE], ["三条棱轮换，去左面", RED], ["前面那块该去哪", RED]] as const) {
    expect(bars(t), t).toEqual([false, false, true, false]);
    expect(row(t)[0], t).toEqual([GREEN, mid, GREEN]);
    expect([row(t)[1][0], row(t)[3][0]]).toEqual([ORANGE, RED]);
  }
  const across = row("没有拼好的面：都和对面换"), beside = row("没有拼好的面：都和旁边换");
  expect([across[0][1], bars("没有拼好的面：都和对面换").some(Boolean)]).toEqual([BLUE, false]);
  expect(across.map((r, i) => r[1] === across[(i + 2) % 4][0])).toEqual([true, true, true, true]);
  expect([beside[0][1] === beside[3][0], beside[3][1] === beside[0][0], beside[1][1] === beside[2][0], beside[2][1] === beside[1][0]]).toEqual([true, true, true, true]);
}
