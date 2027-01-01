import { CubeState, B, D, F, L, R, U, invertMove, type Cubie, type Move, type Vec3 } from "../core/cube";
import { nextHint, type Hint } from "../core/coach";
import { cellAt, cellPos, checkCells, type CellRef, type Cells, type Problem } from "../core/facelets";
import { parseToken } from "../core/notation";
import { learnHold } from "../content/practice";
import { DIMMED } from "../render/types";
import type { Stage } from "./stage";
import { Store, readLocal, writeLocal } from "./store";

/** 录入顺序：先绕着四个侧面转一圈，再看顶面和底面 */
export const SCAN_FACES = [F, R, B, L, U, D];
export type ScanOrder = 2 | 3 | 4 | 5;
export const SCAN_ORDERS: ScanOrder[] = [2, 3, 4, 5];
type ActiveHint = Extract<Hint, { done: false }>;
interface Saved { order: ScanOrder; cells: Record<ScanOrder, Cells>; at: number; solving: Cubie[] | null; steps: number;
  /** 正在做的这一小步是从什么样子开始的，做到了第几下 */
  base?: Cubie[]; step?: number }

const CENTERS = [0, 1, 2, 3, 4, 5].map((f) => learnHold().colorAt([1, 1, 1].map((v, i) => (i === f >> 1 ? (f & 1 ? 0 : 2) : v)) as Vec3, f));
/** 奇数阶每面正中间那一格；偶数阶没有，是 -1 */
const middle = (n: number) => (n % 2 ? (n * n - 1) / 2 : -1);
/** 三阶和五阶的正中心由拿法决定，先替用户填好 */
const emptyCells = (n: ScanOrder): Cells =>
  CENTERS.map((c) => Array.from({ length: n * n }, (_, i) => (i === middle(n) ? c : -1)));
const validCells = (n: number, c: unknown): c is Cells =>
  Array.isArray(c) && c.length === 6 && c.every((f) => Array.isArray(f) && f.length === n * n && f.every((x) => Number.isInteger(x) && x >= -1 && x < 6));

/** 复原手上的魔方：先逐面录入颜色，检查通过后由教练一步步带着转实物 */
export class Scan extends Store {
  order: ScanOrder = 3;
  cells: Record<ScanOrder, Cells> = { 2: emptyCells(2), 3: emptyCells(3), 4: emptyCells(4), 5: emptyCells(5) };
  /** 正在录第几面，对应 SCAN_FACES */
  at = 0;
  /** 正在填的格子，-1 表示这一面填满了 */
  cursor = 0;
  problems: Problem[] | null = null;

  /** 不为空时处于复原阶段 */
  state: CubeState | null = null;
  hint: Hint | null = null;
  step = 0;
  /** 已经转了多少步 */
  steps = 0;
  private past: { hint: ActiveHint; step: number; move: Move; base: CubeState | null }[] = [];
  private base: CubeState | null = null;
  private undoing = new WeakSet<Move>();
  private stage: Stage | null = null;

  constructor() {
    super();
    const saved = readLocal<Saved | null>("scan", null);
    const kept = (n: ScanOrder) => (validCells(n, saved?.cells[n]) ? saved!.cells[n] : emptyCells(n));
    if (saved && SCAN_ORDERS.includes(saved.order) && validCells(2, saved.cells?.[2]) && validCells(3, saved.cells?.[3])) {
      this.order = saved.order;
      // 以前存的没有四阶和五阶
      this.cells = { ...saved.cells, 4: kept(4), 5: kept(5) };
      this.at = saved.at in SCAN_FACES ? saved.at : 0;
      if (saved.solving?.length === new CubeState(saved.order).cubies.length) {
        this.state = new CubeState(saved.order, saved.solving);
        this.plan();
        this.resume(saved);
        this.steps = saved.steps;
      }
    }
    this.cursor = this.firstEmpty();
  }

  /** 公式做到一半关掉过：接着原来那一小步，不从散开的样子重新算 */
  private resume({ base, step }: Saved) {
    if (!base || !step || base.length !== this.state!.cubies.length) return;
    const from = new CubeState(this.order, base), hint = nextHint(from);
    if (hint.done || step >= hint.tokens.length) return;
    const now = from.clone().applyAll(hint.tokens.slice(0, step).map((x) => parseToken(x, this.order)));
    if (JSON.stringify(now.cubies) !== JSON.stringify(this.state!.cubies)) return;
    this.hint = hint;
    this.step = step;
    this.base = from;
  }

  private save() {
    const data: Saved = { base: this.state ? this.base?.cubies : undefined, step: this.step, order: this.order, cells: this.cells, at: this.at, solving: this.state?.cubies ?? null, steps: this.steps };
    writeLocal("scan", data);
  }

  attach(stage: Stage) {
    this.stage = stage;
    stage.onMove = (move) => this.onMove(move);
    stage.onTap = (home, face) => {
      // 录入时画的是一颗复原状态的魔方，小块的 home 就是位置
      if (!this.state) this.pickCell({ face, index: cellAt(this.order, face, home) });
    };
    this.show(true);
    this.emit();
  }

  detach() {
    if (!this.stage) return;
    this.stage.flush();
    this.stage.onMove = null;
    this.stage.onTap = null;
    this.stage.setArrow(null);
    this.stage = null;
    this.save();
  }

  // —— 录入 ——

  get face() { return SCAN_FACES[this.at]; }
  get grid() { return this.cells[this.order]; }
  get filled() { return this.grid.every((f) => f.every((c) => c >= 0)); }
  /** 这种颜色还差几格，负数是多了 */
  left(color: number) { return this.order ** 2 - this.grid.flat().filter((c) => c === color).length; }
  faceDone(face: number) { return this.grid[face].every((c) => c >= 0); }
  locked(index: number) { return index === middle(this.order); }
  marked(ref: CellRef) { return !!this.problems?.some((p) => p.cells.some((c) => c.face === ref.face && c.index === ref.index)); }
  get started() { return this.grid.flat().filter((c) => c >= 0).length > (this.order % 2 ? 6 : 0); }

  private firstEmpty(from = 0) {
    const f = this.grid[this.face];
    for (let k = 0; k < f.length; k++) if (f[(from + k) % f.length] < 0) return (from + k) % f.length;
    return -1;
  }

  private changed() {
    this.show();
    this.save();
    this.emit();
  }

  setOrder(order: ScanOrder) {
    if (order === this.order) return;
    this.order = order;
    this.at = 0;
    this.problems = null;
    this.cursor = this.firstEmpty();
    this.show(true);
    this.save();
    this.emit();
  }

  goFace(at: number) {
    this.at = Math.max(0, Math.min(5, at));
    this.cursor = this.firstEmpty();
    this.show(true);
    this.save();
    this.emit();
  }

  pickCell(ref: CellRef) {
    const at = SCAN_FACES.indexOf(ref.face), moved = at !== this.at;
    this.at = at;
    if (!this.locked(ref.index)) this.cursor = ref.index;
    this.show(moved);
    this.emit();
  }

  paint(color: number) {
    if (this.cursor < 0) return;
    this.grid[this.face][this.cursor] = color;
    // 改过的地方不再算作有问题，等下一次检查
    this.problems = this.problems?.filter((p) => p.cells.length && !p.cells.some((c) => c.face === this.face && c.index === this.cursor)) ?? null;
    this.cursor = this.firstEmpty(this.cursor);
    this.changed();
  }

  /** 退一格：清掉刚填的 */
  erase() {
    const f = this.grid[this.face];
    let i = this.cursor < 0 ? f.length - 1 : this.cursor;
    if (this.cursor >= 0 && f[i] < 0) i--;
    if (this.locked(i)) i--;
    if (i < 0) return;
    f[i] = -1;
    this.cursor = i;
    this.changed();
  }

  clear() {
    this.cells = { ...this.cells, [this.order]: emptyCells(this.order) };
    this.at = 0;
    this.cursor = 0;
    this.problems = null;
    this.show(true);
    this.save();
    this.emit();
  }

  check() {
    if (!this.filled) return;
    const r = checkCells(this.order, this.grid);
    if (!r.ok) {
      this.problems = r.problems;
      const first = r.problems.find((p) => p.cells.length);
      if (first) return this.visit(first);
      return this.changed();
    }
    this.problems = null;
    this.state = r.state;
    this.steps = 0;
    this.past = [];
    this.plan();
    this.show(true);
    this.save();
    this.emit();
  }

  /** 跳到有问题的格子，好对照实物。连点时轮流看相关的每一格 */
  visit(p: Problem) {
    const here = p.cells.findIndex((c) => c.face === this.face && c.index === this.cursor);
    const ref = p.cells[(here + 1) % p.cells.length];
    this.at = SCAN_FACES.indexOf(ref.face);
    this.cursor = ref.index;
    this.show(true);
    this.save();
    this.emit();
  }

  // —— 带着实物复原 ——

  get active(): ActiveHint | null { return this.hint && !this.hint.done ? this.hint : null; }
  get canUndo() { return this.past.length > 0; }

  private plan() {
    this.hint = nextHint(this.state!);
    this.step = 0;
    this.base = this.state!.clone();
  }

  private push(token: string, duration: number) {
    void this.stage?.turn({ ...parseToken(token, this.order) }, duration);
  }

  /** 手上转好了一步，画面跟着转。连点时先把上一步的动画走完 */
  next() {
    this.stage?.flush();
    if (this.active) this.push(this.active.tokens[this.step], 320);
  }
  /** 这一小步剩下的都转好了 */
  finishHint() {
    this.stage?.flush();
    for (const x of this.active?.tokens.slice(this.step) ?? []) this.push(x, 260);
  }
  back() {
    this.stage?.flush();
    const last = this.past.at(-1);
    if (!last) return;
    const move = invertMove(last.move);
    this.undoing.add(move);
    void this.stage?.turn(move, 320);
  }

  private onMove(move: Move) {
    if (this.undoing.has(move)) {
      const last = this.past.pop()!;
      this.hint = last.hint;
      this.step = last.step;
      this.base = last.base;
      this.steps--;
    } else if (this.active) {
      this.past.push({ hint: this.active, step: this.step, move, base: this.base });
      this.steps++;
      if (++this.step >= this.active.tokens.length) this.plan();
      if (this.hint?.done) this.stage?.celebrate();
    }
    this.refresh();
    this.save();
    this.emit();
  }

  /** 画面和实物对不上，或者换了一颗魔方：从头录入 */
  restart() {
    this.stage?.flush();
    this.state = null;
    this.hint = null;
    this.past = [];
    this.clear();
  }

  // —— 画面 ——

  private show(turnView = false) {
    const stage = this.stage;
    if (!stage) return;
    if (this.state) {
      if (stage.state !== this.state) stage.load(this.state, { interactive: false });
      if (turnView) stage.resetView();
      return this.refresh();
    }
    const n = this.order;
    if (turnView || stage.state.n !== n) stage.load(new CubeState(n), { interactive: false });
    stage.setArrow(null);
    stage.setPaint((q, face) => {
      const c = this.grid[face][cellAt(n, face, q.pos)];
      return c < 0 ? DIMMED : c;
    });
    // 只闪有问题的那一块；平时不闪，免得空格闪亮时像是填了白色
    stage.setFocus(this.cursor >= 0 && this.marked({ face: this.face, index: this.cursor }) ? [cellPos(n, this.face, this.cursor)] : []);
    if (turnView) stage.lookAtFace(this.face);
  }

  private refresh() {
    const h = this.active;
    this.stage?.setFocus(h?.focus.length === 1 ? h.focus : []);
    this.stage?.setArrow(h ? parseToken(h.tokens[this.step], this.order) : null);
  }
}
