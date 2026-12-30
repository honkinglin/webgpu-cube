import { CubeState, F, R, U, invertMove, isRotation, type Cubie, type Move } from "../core/cube";
import { nextHint, stagesFor, type Hint } from "../core/coach";
import { moveToToken, parseAlg, parseToken } from "../core/notation";
import { scramble } from "../core/scramble";
import type { Stage } from "./stage";
import { Store, readLocal, writeLocal } from "./store";

type Source = "user" | "scramble" | "undo" | "redo" | "demo";
export type TimerState = "idle" | "ready" | "running" | "done";
type ActiveHint = Extract<Hint, { done: false }>;
interface Saved { cubies: Cubie[]; history: Move[]; assisted: boolean }

const mod4 = (t: number) => ((t % 4) + 4) % 4;
export const ORDERS = [2, 3, 4, 5, 6, 7, 8, 9, 10];

/** 练习模式：当前魔方、撤销重做、计时、成绩和教练进度 */
export class Session extends Store {
  order = readLocal("order", 3);
  state = new CubeState(3);
  history: Move[] = [];
  redoStack: Move[] = [];
  timer: TimerState = "idle";
  startedAt = 0;
  elapsed = 0;
  /** 用过教练演示的不计入最佳成绩 */
  assisted = false;
  newBest = false;
  best: Record<string, number> = readLocal("best", {});
  coaching = false;
  hint: Hint | null = null;
  /** 当前提示里已经做完几步 */
  cursor = 0;
  autoplay = false;

  private stage: Stage | null = null;
  private sources = new WeakMap<Move, Source>();
  private scrambling = 0;

  constructor() {
    super();
    if (!ORDERS.includes(this.order)) this.order = 3;
    this.restore();
  }

  private restore() {
    const saved = readLocal<Saved | null>(`cube-${this.order}`, null);
    const expected = new CubeState(this.order);
    const ok = saved?.cubies?.length === expected.cubies.length;
    this.state = ok ? new CubeState(this.order, saved.cubies) : expected;
    this.history = ok ? saved.history : [];
    this.assisted = ok ? saved.assisted : false;
    this.redoStack = [];
    // 上次没拧完的不续计时，时间已经不准了
    this.timer = "idle";
    this.elapsed = 0;
    this.newBest = false;
  }

  private save() {
    const data: Saved = { cubies: this.state.cubies, history: this.history, assisted: this.assisted };
    writeLocal(`cube-${this.order}`, data);
  }

  attach(stage: Stage) {
    this.stage = stage;
    stage.load(this.state);
    stage.onMove = (move, byUser) => this.onMove(move, byUser ? "user" : this.sources.get(move) ?? "user");
    this.refreshHint();
    this.emit();
  }

  detach() {
    this.autoplay = false;
    if (!this.stage) return;
    this.stage.flush();
    this.stage.onMove = null;
    this.stage = null;
    this.save();
  }

  get solved() { return this.state.isSolved(); }
  get canCoach() { return stagesFor(this.order).length > 0; }
  get busy() { return this.scrambling > 0; }
  /** 统计步数时不算整体转动 */
  get moveCount() { return this.history.filter((m) => !isRotation(m, this.order)).length; }
  get time() { return this.timer === "running" ? performance.now() - this.startedAt : this.elapsed; }

  private turn(move: Move, source: Source, duration?: number) {
    const m = { ...move };
    this.sources.set(m, source);
    return this.stage?.turn(m, duration) ?? Promise.resolve(false);
  }

  setOrder(order: number) {
    if (order === this.order || this.busy) return;
    this.autoplay = false;
    this.stage?.flush();
    this.save();
    this.order = order;
    writeLocal("order", order);
    this.restore();
    if (!this.canCoach) this.coaching = false;
    this.stage?.load(this.state);
    this.refreshHint();
    this.emit();
  }

  /** 界面按键或键盘输入 */
  input(token: string) {
    if (this.busy) return;
    this.autoplay = false;
    void this.turn(parseToken(token, this.order), "user", 180);
  }

  async scramble() {
    if (this.busy || !this.stage) return;
    this.autoplay = false;
    this.stage.flush();
    // 每次都从复原状态、标准朝向开始打乱，拿法一致
    this.state = new CubeState(this.order);
    this.history = [];
    this.stage.load(this.state);
    const moves = scramble(this.order);
    this.scrambling = moves.length;
    this.timer = "idle";
    this.elapsed = 0;
    this.newBest = false;
    this.assisted = false;
    this.stage.interactive = false;
    this.stage.setFocus([]);
    this.emit();
    // 不管多少阶，打乱动画都控制在两秒左右
    const each = Math.max(12, 2000 / moves.length);
    await Promise.all(moves.map((m) => this.turn(m, "scramble", each * 3)));
    this.scrambling = 0;
    this.history = [];
    this.redoStack = [];
    this.timer = "ready";
    if (this.stage) this.stage.interactive = true;
    this.save();
    this.refreshHint();
    this.emit();
  }

  reset() {
    if (this.busy) return;
    this.autoplay = false;
    this.stage?.flush();
    this.state = new CubeState(this.order);
    this.history = [];
    this.redoStack = [];
    this.timer = "idle";
    this.elapsed = 0;
    this.assisted = false;
    this.newBest = false;
    this.stage?.load(this.state);
    this.save();
    this.refreshHint();
    this.emit();
  }

  undo() {
    if (this.busy || this.stage?.busy) return;
    const last = this.history.at(-1);
    if (last) void this.turn(invertMove(last), "undo", 180);
  }
  redo() {
    if (this.busy || this.stage?.busy) return;
    const next = this.redoStack.at(-1);
    if (next) void this.turn(next, "redo", 180);
  }

  private onMove(move: Move, source: Source) {
    if (source === "scramble") return;
    if (source === "undo") this.redoStack.push(this.history.pop()!);
    else {
      if (source === "redo") this.redoStack.pop();
      else this.redoStack = [];
      this.history.push(move);
    }
    if (source === "demo") this.assisted = true;
    if (this.timer === "ready" && !isRotation(move, this.order)) {
      this.timer = "running";
      this.startedAt = performance.now();
    }
    if (this.timer === "running" && this.solved) this.finish();
    else if (this.timer === "done" && !this.solved) this.timer = "idle";
    this.trackHint(move);
    this.save();
    this.emit();
  }

  private finish() {
    this.elapsed = performance.now() - this.startedAt;
    this.timer = "done";
    const best = this.best[this.order];
    this.newBest = !this.assisted && (!best || this.elapsed < best);
    if (this.newBest) {
      this.best = { ...this.best, [this.order]: this.elapsed };
      writeLocal("best", this.best);
    }
  }

  // —— 教练 ——

  /** 要找的那一块在默认视角下是否完全看不到（没有贴纸朝右、上、前） */
  get focusHidden() {
    if (!this.hint || this.hint.done || this.hint.focus.length !== 1) return false;
    const key = String(this.hint.focus[0]);
    const q = this.state.cubies.find((c) => String(c.home) === key);
    return !!q && this.state.stickers(q).every((t) => t.face !== R && t.face !== U && t.face !== F);
  }

  setCoaching(on: boolean) {
    this.coaching = on && this.canCoach;
    this.autoplay = false;
    this.refreshHint();
    this.emit();
  }

  private refreshHint() {
    this.cursor = 0;
    this.hint = this.coaching && !this.busy ? nextHint(this.state) : null;
    this.stage?.setFocus(this.hint && !this.hint.done ? this.hint.focus : []);
  }

  /** 学习者照做就往前推进一格；转错了就按新状态重新给提示 */
  private trackHint(move: Move) {
    if (!this.coaching) return;
    const hint = this.hint;
    if (!hint || hint.done) return this.refreshHint();
    const want = parseToken(hint.tokens[this.cursor], this.order);
    if (want.axis !== move.axis || want.from !== move.from || want.to !== move.to) return this.refreshHint();
    const rest = mod4(want.turns - move.turns);
    if (rest) {
      // 例如 U2 只转了一半：把这一格改成剩下的部分
      const tokens = [...hint.tokens];
      tokens[this.cursor] = moveToToken({ ...want, turns: rest }, this.order);
      this.hint = { ...hint, tokens };
    } else if (++this.cursor >= hint.tokens.length) this.refreshHint();
  }

  /** 由教练代做当前这一小步剩下的动作 */
  async demonstrate(all = false) {
    if (this.busy || this.autoplay || !this.stage) return;
    this.autoplay = true;
    this.emit();
    do {
      const hint = this.hint as ActiveHint | null;
      if (!hint || hint.done) break;
      const moves = parseAlg(hint.tokens.slice(this.cursor).join(" "), this.order);
      for (const m of moves) {
        if (!this.autoplay) break;
        await this.turn(m, "demo", all ? 240 : 420);
      }
      if (all && this.autoplay) await new Promise((r) => setTimeout(r, 350));
    } while (all && this.autoplay && this.stage);
    this.autoplay = false;
    this.emit();
  }

  stopDemo() {
    this.autoplay = false;
    this.emit();
  }
}
