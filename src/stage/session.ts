import { CubeState, F, R, U, invertMove, isRotation, type Cubie, type Move } from "../core/cube";
import { follow, nextHint, stagesFor, type Hint } from "../core/coach";
import { moveToToken, parseAlg, parseToken } from "../core/notation";
import { scramble } from "../core/scramble";
import { splitSolve, type Splits } from "../core/splits";
import { t } from "../i18n/t";
import { records, type Help, type Solve } from "./records";
import type { Stage } from "./stage";
import { Store, readLocal, writeLocal } from "./store";

type Source = "user" | "scramble" | "undo" | "redo" | "demo";
export type TimerState = "idle" | "ready" | "running" | "done";
type ActiveHint = Extract<Hint, { done: false }>;
interface Saved {
  cubies: Cubie[]; history: Move[]; help: Help; scrambled: string; timer: TimerState; elapsed: number;
  /** 三阶每一下转动和当时的用时，复原后用来分步 */
  log?: [string, number][];
  /** 旧版本存的 */
  assisted?: boolean;
}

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
  help: Help = 0;
  /** 眼前这颗是怎么打乱的 */
  scrambled = "";
  newBest = false;
  /** 刚复原的这次每一步的用时，分不出来是 null */
  splits: Splits | null = null;
  private log: [string, number][] = [];
  coaching = false;
  hint: Hint | null = null;
  /** 当前提示里已经做完几步 */
  cursor = 0;
  autoplay = false;
  /** 四阶公式长，中途转错时先教人转回来，这里记着原来做到哪 */
  private detour: { hint: ActiveHint; cursor: number }[] = [];

  protected stage: Stage | null = null;
  private sources = new WeakMap<Move, Source>();
  private scrambling = 0;

  /** slot：单独存一份进度，离开时暂停计时，回来接着计 */
  constructor(private slot = "") {
    super();
    if (slot) this.order = 3;
    if (!ORDERS.includes(this.order)) this.order = 3;
    this.restore();
  }

  private get key() { return `cube-${this.slot || this.order}`; }

  protected restore() {
    const saved = readLocal<Saved | null>(this.key, null);
    const expected = new CubeState(this.order);
    const ok = saved?.cubies?.length === expected.cubies.length;
    this.state = ok ? new CubeState(this.order, saved.cubies) : expected;
    this.history = ok ? saved.history : [];
    this.help = ok ? saved.help ?? (saved.assisted ? 2 : 0) : 0;
    this.scrambled = ok ? saved.scrambled ?? "" : "";
    this.log = (ok && saved.log) || [];
    this.splits = null;
    this.redoStack = [];
    // 自由练习上次没拧完的不续计时，时间已经不准了；打乱后还没动过的照常计时
    this.timer = "idle";
    this.elapsed = 0;
    if (ok && this.slot) {
      this.timer = saved.timer === "running" ? "ready" : saved.timer;
      this.elapsed = saved.elapsed;
    } else if (ok && saved.timer === "ready") this.timer = "ready";
    this.newBest = false;
  }

  /** 回到复原好、什么都没做过的样子 */
  protected blank() {
    this.state = new CubeState(this.order);
    this.history = [];
    this.redoStack = [];
    this.help = 0;
    this.scrambled = "";
    this.timer = "idle";
    this.elapsed = 0;
    this.newBest = false;
    this.log = [];
    this.splits = null;
  }

  protected save() {
    const data: Saved = { cubies: this.state.cubies, history: this.history, help: this.help, scrambled: this.scrambled, timer: this.timer, elapsed: this.time, ...(this.log.length && this.timer !== "done" ? { log: this.log } : {}) };
    writeLocal(this.key, { ...data, ...this.extra() });
  }
  /** 子类要一起存的内容 */
  protected extra(): object { return {}; }
  protected onFinish(_solve: Solve) {}

  attach(stage: Stage) {
    this.stage = stage;
    stage.load(this.state, { interactive: !this.sealed });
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
    if (this.slot && this.timer === "running") {
      this.elapsed = this.time;
      this.timer = "ready";
    }
    this.save();
  }

  get solved() { return this.state.isSolved(); }
  get canCoach() { return stagesFor(this.order).length > 0; }
  get busy() { return this.scrambling > 0; }
  /** 还不能转 */
  get sealed() { return false; }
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
    if (this.busy || this.sealed) return;
    this.autoplay = false;
    void this.turn(parseToken(token, this.order), "user", 180);
  }

  /** 不传就随机打乱 */
  async scramble(moves = scramble(this.order)) {
    if (this.busy || !this.stage) return;
    this.autoplay = false;
    this.stage.flush();
    // 每次都从复原状态、标准朝向开始打乱，拿法一致
    this.state = new CubeState(this.order);
    this.history = [];
    this.stage.load(this.state);
    this.scrambled = moves.map((m) => moveToToken(m, this.order)).join(" ");
    this.scrambling = moves.length;
    this.timer = "idle";
    this.elapsed = 0;
    this.newBest = false;
    this.log = [];
    this.splits = null;
    this.help = 0;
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
    this.help = 0;
    this.scrambled = "";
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
    if (this.timer === "ready" && !isRotation(move, this.order)) {
      this.timer = "running";
      this.startedAt = performance.now() - this.elapsed;
    }
    if (this.order === 3 && (this.timer === "ready" || this.timer === "running")) this.log.push([moveToToken(move, 3), Math.round(this.time)]);
    if (source === "demo") this.help = 2;
    else if (this.coaching && this.timer === "running") this.help = Math.max(this.help, 1) as Help;
    if (this.timer === "running" && this.solved) this.finish();
    else if (this.timer === "done" && !this.solved) this.timer = "idle";
    this.trackHint(move);
    this.save();
    this.emit();
  }

  private finish() {
    this.elapsed = performance.now() - this.startedAt;
    this.timer = "done";
    const best = records.best(this.order);
    this.newBest = this.help < 2 && (best === null || this.elapsed < best);
    const ms = Math.round(this.elapsed);
    // 用过演示的不是自己拧的，不分步
    this.splits = this.order === 3 && this.help < 2 ? this.split(ms) : null;
    const solve: Solve = { at: Date.now(), ms, moves: this.moveCount, alg: this.scrambled, help: this.help, ...(this.splits ? { splits: this.splits } : {}) };
    this.onFinish(solve);
    records.add(this.order, solve);
  }

  private split(ms: number): Splits | null {
    if (this.log.length) this.log.at(-1)![1] = ms;
    return splitSolve(new CubeState(3).applyAll(parseAlg(this.scrambled, 3)), this.log.map(([token, at]) => [parseToken(token, 3), at]));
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
    // 拧到一半打开教练，看一眼就关掉也算看过
    if (this.coaching && (this.timer === "ready" || this.timer === "running")) this.help = Math.max(this.help, 1) as Help;
    this.autoplay = false;
    this.refreshHint();
    this.emit();
  }

  private refreshHint() {
    this.detour = [];
    this.cursor = 0;
    this.hint = this.coaching && !this.busy ? nextHint(this.state) : null;
    this.stage?.setFocus(this.hint && !this.hint.done ? this.hint.focus : []);
  }

  /** 学习者照做就往前推进一格；转错了就按新状态重新给提示 */
  private trackHint(move: Move) {
    if (!this.coaching) return;
    const hint = this.hint;
    if (!hint || hint.done) return this.refreshHint();
    const next = follow(hint.tokens, this.cursor, move, this.order);
    if (!next && this.order > 3 && (this.cursor > 0 || this.detour.length)) return this.turnBack(hint, move);
    if (next && next.cursor >= next.tokens.length && this.detour.length) {
      const back = this.detour.pop()!;
      this.hint = back.hint;
      this.cursor = back.cursor;
      return;
    }
    if (!next || next.cursor >= next.tokens.length) return this.refreshHint();
    this.cursor = next.cursor;
    this.hint = { ...hint, tokens: next.tokens };
  }

  /** 公式做到一半：退了一步就跟着退，转错了就先转回来，不从头算 */
  private turnBack(hint: ActiveHint, move: Move) {
    const undo = invertMove(move), n = this.order;
    if (this.cursor > 0) {
      const last = parseToken(hint.tokens[this.cursor - 1], n);
      if (last.axis === undo.axis && last.from === undo.from && last.to === undo.to && (last.turns - undo.turns) % 4 === 0) {
        this.cursor--;
        return;
      }
    }
    if (this.detour.length > 3) return this.refreshHint();
    this.detour.push({ hint, cursor: this.cursor });
    this.hint = { ...hint, title: () => t("这一步转错了，先转回来"), why: () => t("转回来就能接着刚才的公式做，前面的不用重来。"), tokens: [moveToToken(undo, n)] };
    this.cursor = 0;
  }

  /** 教练在等的那个按键。二阶三阶按公式找键就行，四阶要先选层，所以标出来 */
  get expected() {
    return this.order > 3 && this.hint && !this.hint.done ? this.hint.tokens[this.cursor].replace(/2'?$/, "") : undefined;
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
