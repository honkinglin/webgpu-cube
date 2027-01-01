import { CubeState, invertMove, isRotation, type Cubie, type Move } from "../core/cube";
import { followStrict, stagesFor, stepsFor, type Stage as Step } from "../core/coach";
import { invertMoves, parseToken } from "../core/notation";
import { scramble } from "../core/scramble";
import { learnHold } from "../content/practice";
import { msg, t } from "../i18n/t";
import { sound } from "./sound";
import type { Stage } from "./stage";
import { Store, readLocal, writeLocal } from "./store";
import { Tracker, explainTurn, type Plan, type Safe } from "./tracker";

export type ExamOrder = 2 | 3 | 4 | 5;
export const EXAM_ORDERS: ExamOrder[] = [2, 3, 4, 5];
/** 四阶和五阶的特殊情况单独记，好让人知道该回去补哪一课 */
const PARITY: Partial<Record<ExamOrder, Step>> = {
  4: { id: "parity", name: msg("两种特殊情况"), lesson: "4x4/parity" },
  5: { id: "parity", name: msg("最后一组棱反了"), lesson: "5x5/parity" },
};
export type ExamPhase = "intro" | "running" | "done";
interface SavedSafe { cubies: Cubie[]; moves: Move[] }
interface Saved { phase: ExamPhase; cubies: Cubie[]; safe: SavedSafe; moves: number; helps: number[]; previous: number | null }
interface Undo { move: Move; safe: Safe[]; step: number }

/** 乱转得太多时不再整段退回，直接从眼前的样子重新算 */
const FAR = 30;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** 各次通关的求助次数，用来和上次比较 */
export const examRecord = (order: ExamOrder): number | null => readLocal<Record<string, number>>("graduated", {})[order] ?? null;

/** 毕业关：一颗完整打乱的魔方，自己复原，卡住了再求助，最后告诉你哪一步求助最多 */
export class Exam extends Store {
  order: ExamOrder = 3;
  phase: ExamPhase = "intro";
  state = new CubeState(3);
  /** 每个阶段求助了几次，对应 rows */
  helps: number[] = [];
  moves = 0;
  /** 上一次通关的求助次数 */
  previous: number | null = null;
  plan: Plan | null = null;
  message: { good: boolean; text: () => string } | null = null;

  private tracker: Tracker | null = null;
  private stage: Stage | null = null;
  private auto = new WeakSet<Move>();
  private undoing = new WeakSet<Move>();
  private past: Undo[] = [];
  private locked = false;
  /** 动画放完后要做的收尾。中途离开时立即补上，保证存下来的进度是对的 */
  private pending: (() => void) | null = null;

  get busy() { return this.locked; }
  get stages() { return stagesFor(this.order); }
  /** 统计求助时的分类 */
  get rows() { const extra = PARITY[this.order]; return extra ? [...this.stages, extra] : this.stages; }
  /** 正在做第几个阶段；全部完成时等于阶段总数 */
  get at() {
    if (this.phase === "done") return this.stages.length;
    return this.tracker ? stepsFor(this.order).indexOf(this.tracker.step) : -1;
  }
  get midway() { return !!this.tracker?.midway; }
  get canUndo() { return this.past.length > 0 && !this.locked; }
  get helped() { return this.helps.reduce((a, b) => a + b, 0); }
  /** 求助最多的阶段；没求助过时是 -1 */
  get weakest() { return this.helped ? this.helps.indexOf(Math.max(...this.helps)) : -1; }
  get expected() { return this.plan ? this.plan.tokens[this.plan.cursor].replace(/2'?$/, "") : undefined; }

  attach(stage: Stage) {
    this.stage = stage;
    stage.onMove = (m) => this.onMove(m);
    stage.onTap = null;
    this.restore();
  }

  detach() {
    const stage = this.stage;
    if (!stage) return;
    this.settle();
    this.save();
    stage.onMove = null;
    stage.setArrow(null);
    this.stage = null;
  }

  setOrder(order: ExamOrder) {
    if (order === this.order) return;
    this.settle();
    if (this.stage) this.save();
    this.order = order;
    this.restore();
  }

  /** 把正在放的动画立即走完并收尾 */
  private settle() {
    this.stage?.flush();
    this.complete(this.pending);
  }
  private complete(job: (() => void) | null) {
    // 已经提前收过尾，或者换成了别的动画
    if (!job || this.pending !== job) return;
    this.pending = null;
    job();
  }

  private restore() {
    const saved = readLocal<Saved | null>(`exam-${this.order}`, null);
    const size = new CubeState(this.order).cubies.length;
    const ok = saved?.cubies?.length === size && saved.safe?.cubies?.length === size && saved.helps?.length === this.rows.length;
    this.locked = false;
    this.plan = this.message = this.tracker = null;
    this.past = [];
    this.phase = ok ? saved.phase : "intro";
    this.state = ok ? new CubeState(this.order, saved.cubies) : learnHold(this.order);
    this.helps = ok ? saved.helps : this.rows.map(() => 0);
    this.moves = ok ? saved.moves : 0;
    this.previous = ok ? saved.previous : null;
    if (ok && this.phase === "running") {
      this.tracker = new Tracker(new CubeState(this.order, saved.safe.cubies));
      this.tracker.last.moves = saved.safe.moves;
    }
    this.stage?.load(this.state);
    this.refresh();
  }

  private save() {
    const last = this.tracker?.last;
    const data: Saved = {
      phase: this.phase, cubies: this.state.cubies, moves: this.moves, helps: this.helps, previous: this.previous,
      safe: last ? { cubies: last.state.cubies, moves: last.moves } : { cubies: this.state.cubies, moves: [] },
    };
    // 没开始就不用记
    writeLocal(`exam-${this.order}`, this.phase === "intro" ? null : data);
  }

  private refresh() {
    if (this.stage) {
      this.stage.interactive = this.phase === "running" && !this.locked;
      this.stage.setArrow(this.plan && !this.locked ? parseToken(this.plan.tokens[this.plan.cursor], this.order) : null);
      this.stage.setFocus(this.plan?.focus ?? []);
    }
    this.emit();
  }

  /** 打乱并开始 */
  async start() {
    if (this.locked || !this.stage) return;
    this.stage.flush();
    this.state = learnHold(this.order);
    this.stage.load(this.state);
    this.previous = examRecord(this.order);
    this.phase = "running";
    this.tracker = this.plan = this.message = null;
    this.locked = true;
    const job = (this.pending = () => this.begin());
    this.refresh();
    // 偶尔会打乱出差一两步就好的样子，换一组
    let moves = scramble(this.order);
    while (new Tracker(learnHold(this.order).applyAll(moves)).step > 2) moves = scramble(this.order);
    const each = 2000 / moves.length;
    await Promise.all(moves.map((m) => this.play(m, each * 1.6)));
    this.complete(job);
  }

  private begin() {
    this.locked = false;
    this.helps = this.rows.map(() => 0);
    this.moves = 0;
    this.past = [];
    this.tracker = new Tracker(this.state);
    this.save();
    this.refresh();
  }

  private play(move: Move, duration: number) {
    const m = { ...move };
    this.auto.add(m);
    return this.stage?.turn(m, duration) ?? Promise.resolve(false);
  }

  input(token: string) {
    if (this.phase !== "running" || this.locked || this.stage?.busy) return;
    void this.stage?.turn(parseToken(token, this.order), 200);
  }

  undo() {
    const last = this.past.at(-1);
    if (!last || this.locked || this.stage?.busy) return;
    const move = invertMove(last.move);
    this.undoing.add(move);
    void this.stage?.turn(move, 200);
  }

  private onMove(move: Move) {
    if (this.auto.has(move) || this.phase !== "running" || !this.tracker) return;
    const tracker = this.tracker;
    this.message = null;
    if (this.undoing.has(move)) {
      const last = this.past.pop()!;
      tracker.safe = last.safe;
      tracker.step = last.step;
      this.plan = null;
      if (!isRotation(move, this.order)) this.moves--;
      this.save();
      return this.refresh();
    }
    const plan = this.plan;
    if (plan) {
      const next = followStrict(plan.tokens, plan.cursor, move, this.order);
      if (!next) return void this.bounce(move, plan.tokens[plan.cursor]);
      this.plan = next.cursor < next.tokens.length ? { ...plan, ...next } : null;
    }
    this.past.push({ move, step: tracker.step, safe: tracker.safe.map((s) => ({ state: s.state, moves: [...s.moves] })) });
    if (!isRotation(move, this.order)) this.moves++;
    const before = tracker.step;
    tracker.push(move, this.state);
    if (this.state.isSolved()) return this.finish();
    if (tracker.step > before) {
      // 公式还剩一两步顶层转动时这一步可能已经完成，剩下的不用做了
      this.plan = null;
      const name = this.stages[this.at - 1].name;
      this.message = { good: true, text: () => t("{name}，完成。", { name: t(name) }) };
      sound.right();
    }
    this.save();
    this.refresh();
  }

  /** 跟着提示时转错了：说明原因并退回 */
  private async bounce(move: Move, key: string) {
    const n = this.order, back = invertMove(move);
    let queued = false;
    const job = (this.pending = () => {
      if (!queued) this.state.apply(back);
      this.locked = false;
      this.refresh();
    });
    this.locked = true;
    this.message = { good: false, text: () => t("{why}已经帮你退回来了。", { why: explainTurn(parseToken(key, n), move, key, n) }) };
    sound.wrong();
    this.refresh();
    await wait(280);
    if (this.pending !== job) return;
    queued = true;
    await this.play(back, 260);
    this.complete(job);
  }

  /** 求助：说明这一步要做什么，并在魔方上画箭头 */
  async help() {
    if (this.phase !== "running" || this.locked || this.plan || this.stage?.busy || !this.tracker) return;
    const tracker = this.tracker;
    this.message = null;
    this.plan = tracker.plan();
    const row = this.plan?.lesson && this.plan.lesson === PARITY[this.order]?.lesson ? this.stages.length : this.at;
    this.helps = this.helps.map((n, i) => (i === row ? n + 1 : n));
    if (!this.plan) {
      const { moves } = tracker.last;
      if (moves.length > FAR) {
        this.tracker = new Tracker(this.state);
        this.past = [];
      } else {
        this.locked = true;
        this.message = { good: false, text: () => t("刚才这几步和公式对不上，先退回到公式开始前。") };
        this.refresh();
        const job = (this.pending = () => {
          this.moves -= moves.filter((m) => !isRotation(m, this.order)).length;
          this.past = this.past.slice(0, Math.max(0, this.past.length - moves.length));
          tracker.rolledBack();
          this.plan = tracker.plan();
          this.locked = false;
          this.save();
          this.refresh();
        });
        await Promise.all(invertMoves(moves).map((m) => this.play(m, Math.min(180, 2400 / moves.length))));
        return this.complete(job);
      }
      this.plan = this.tracker.plan();
    }
    this.save();
    this.refresh();
  }

  private finish() {
    this.phase = "done";
    this.plan = this.message = this.tracker = null;
    this.past = [];
    writeLocal("graduated", { ...readLocal<Record<string, number>>("graduated", {}), [this.order]: this.helped });
    this.save();
    this.stage?.celebrate();
    sound.win();
    this.refresh();
  }
}
