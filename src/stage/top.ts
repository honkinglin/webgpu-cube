import { CubeState, invertMove, isRotation, type Move } from "../core/cube";
import { followStrict } from "../core/coach";
import { parseToken } from "../core/notation";
import { isDue } from "../core/review";
import type { AlgCase } from "../content/algs";
import { LONGEST, TOP_STEPS, effort, findCase, isSetup, topLevel, topState, type TopMode } from "../content/top";
import { t } from "../i18n/t";
import type { Drill } from "./drill";
import { sound } from "./sound";
import type { Stage } from "./stage";
import { Store, readLocal, writeLocal } from "./store";
import { explainTurn } from "./tracker";

/**
 * 一步花的时间，毫秒。look 是上一步做完到开始做公式，认图案和转顶层都算；turn 是做公式。
 * id 是哪种情况，只差转正顶层时没有。跳过的步骤整个是 null。
 */
export interface Split { look: number; turn: number; help?: boolean; id?: string }
export interface Run { at: number; ms: number; moves: number; steps: (Split | null)[] }
/** 做完一步后，这条公式的复习有没有变化 */
export type Mark = "reviewed" | "forgot" | null;

const KEEP = 200;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
export const runHelped = (r: Run) => r.steps.some((s) => s?.help);

/** 某一步最近五次的平均，和再往前五次的平均。看过提示和跳过的不算 */
export function stepTrend(runs: Run[], step: number): { now: number | null; before: number | null } {
  const list = runs.flatMap((r) => { const s = r.steps[step]; return s && !s.help && s.id ? [s.look + s.turn] : []; });
  const mean = (a: number[], need: number) => (a.length < need ? null : a.reduce((x, y) => x + y, 0) / a.length);
  return { now: mean(list.slice(-5), 1), before: mean(list.slice(-10, -5), 5) };
}

/** 该单独练哪一步：先看提示过的，再看停得最久的 */
export function weakest(steps: (Split | null)[]): { step: number; helped: boolean } | null {
  const helped = steps.findIndex((s) => s?.help && s.id);
  if (helped >= 0) return { step: helped, helped: true };
  const looks = steps.map((s) => (s?.id ? s.look : 0)), most = Math.max(...looks);
  return most > 0 ? { step: looks.indexOf(most), helped: false } : null;
}

/** 顶层连起来练：从前两层做完开始，一直做到复原，每一步分开计时 */
export class TopRun extends Store {
  readonly order = 3;
  mode: TopMode = "two";
  state = new CubeState(3);
  phase: "ready" | "running" | "done" = "ready";
  moveCount = 0;
  /** 正在做第几步 */
  step = 0;
  /** 做完的步骤，跳过的是 null */
  splits: (Split | null)[] = [];
  marks: Mark[] = [];
  tokens: string[] | null = null;
  cursor = 0;
  /** 提示正在教的是哪种情况 */
  teaching: AlgCase | null = null;
  /** 刚刚破了自己的纪录 */
  record = false;
  message: { good: boolean; text: () => string } | null = null;

  private runs: Record<TopMode, Run[]> = readLocal("top", { two: [], full: [] });
  private stage: Stage | null = null;
  private bouncing = false;
  private auto = new WeakSet<Move>();
  private startedAt = 0;
  private elapsed = 0;
  /** 这一步开始的样子、时刻和情况 */
  private start!: { state: CubeState; at: number; item: AlgCase | null };
  /** 最近一次前两层完整时的样子，求助从这里接着做 */
  private anchor = new CubeState(3);
  /** 从那以后转了多少下 */
  private loose = 0;
  private turnAt: number | null = null;
  /** 从开始做公式起转了几下 */
  private effort = 0;
  private helped = false;
  /** 退回过这一步的开头 */
  private redone = false;
  private hinted = new Set<string>();

  constructor(private drill: Drill, private clock: () => number = () => performance.now()) { super(); }

  readonly wide = true;
  readonly slice = true;
  get rotations() { return this.mode === "full"; }
  get busy() { return this.bouncing; }
  get sealed() { return this.phase === "done"; }
  get expected() { return this.tokens?.[this.cursor]?.replace(/2'?$/, ""); }
  get time() { return this.phase === "running" ? this.clock() - this.startedAt : this.elapsed; }
  get steps() { return TOP_STEPS[this.mode]; }
  get list(): Run[] { return this.runs[this.mode] ?? []; }
  get best(): number | null { return this.list.reduce<number | null>((m, r) => (runHelped(r) || (m !== null && m <= r.ms) ? m : r.ms), null); }
  /** 这一步转过了，可以退回开头 */
  get canBack() { return this.phase === "running" && !this.bouncing && (this.turnAt !== null || this.loose > 0); }

  attach(stage: Stage) {
    this.stage = stage;
    this.runs = readLocal("top", this.runs);
    stage.onMove = (m) => this.onMove(m);
    stage.onTap = null;
    this.next();
  }
  detach() {
    const stage = this.stage;
    if (!stage) return;
    this.bouncing = false;
    stage.flush();
    stage.onMove = null;
    stage.setArrow(null);
    this.stage = null;
  }
  open(mode: TopMode) {
    if (mode === this.mode) return;
    this.mode = mode;
    if (this.stage) this.next();
  }

  next(state = topState()) {
    this.bouncing = false;
    this.phase = "ready";
    this.moveCount = this.elapsed = this.step = 0;
    this.splits = [];
    this.marks = [];
    this.record = false;
    this.message = null;
    this.show(state);
    this.skipTo(topLevel(state));
    this.begin(0);
    this.refresh();
  }

  private show(state: CubeState) {
    this.stage?.flush();
    this.state = state.clone();
    this.anchor = state.clone();
    this.loose = 0;
    this.tokens = null;
    this.cursor = 0;
    this.stage?.load(this.state);
  }
  /** 碰巧已经好了的步骤 */
  private skipTo(level: number) {
    while (this.step < this.steps.length - 1 && this.steps[this.step].level <= level) {
      this.splits.push(null);
      this.marks.push(null);
      this.step++;
    }
  }
  private begin(at: number) {
    this.start = { state: this.state.clone(), at, item: findCase(this.state, this.steps[this.step]).item };
    this.turnAt = null;
    this.effort = 0;
    this.helped = this.redone = false;
    this.hinted.clear();
  }

  /** 看提示：认出眼前的情况，箭头带着做完这一步。公式做到一半的，先退回它开始前 */
  hint() {
    if (this.sealed || this.bouncing) return;
    const back = this.loose > 0;
    if (back) this.show(this.anchor);
    this.message = back ? { good: true, text: () => t("已经退回到这条公式开始前，跟着箭头做。") } : null;
    this.helped = true;
    this.plan();
    this.refresh();
  }
  private plan() {
    const level = topLevel(this.state);
    // 做错过公式时，眼前可能比记录的还早一步，从眼前的教起
    const { item, solution } = findCase(this.state, this.steps.find((s) => s.level > level)!);
    if (item) this.hinted.add(item.id);
    this.teaching = item;
    this.tokens = solution;
    this.cursor = 0;
  }

  /** 退回这一步开始的样子，时间照算 */
  back() {
    if (!this.canBack) return;
    this.redone = true;
    this.message = null;
    this.show(this.start.state);
    if (this.helped) this.plan();
    this.refresh();
  }

  input(token: string) {
    if (this.sealed || this.bouncing || this.stage?.busy) return;
    void this.stage?.turn(parseToken(token, 3), 180);
  }

  private refresh() {
    if (this.stage) {
      this.stage.interactive = !this.sealed && !this.bouncing;
      const token = this.bouncing ? undefined : this.tokens?.[this.cursor];
      this.stage.setArrow(token ? parseToken(token, 3) : null);
    }
    this.emit();
  }

  private onMove(move: Move) {
    if (this.auto.has(move) || this.sealed || this.bouncing) return;
    this.message = null;
    if (this.phase === "ready") {
      this.phase = "running";
      this.startedAt = this.clock();
    }
    const now = Math.round(this.clock() - this.startedAt);
    if (this.tokens) {
      const next = followStrict(this.tokens, this.cursor, move, 3);
      if (!next) return void this.bounce(move, this.tokens[this.cursor]);
      this.tokens = next.tokens;
      this.cursor = next.cursor;
    }
    if (!isSetup(this.state, move)) this.turnAt ??= now;
    if (!isRotation(move, 3)) {
      this.moveCount++;
      if (this.turnAt !== null) this.effort += Math.abs(move.turns);
    }
    this.loose += Math.abs(move.turns);
    const level = topLevel(this.state);
    if (level >= 0) {
      this.anchor = this.state.clone();
      this.loose = 0;
      if (level >= this.steps[this.step].level) return this.pass(level, now);
    } else if (!this.tokens && this.loose > LONGEST + 4) {
      this.message = { good: false, text: () => t("前两层好像转乱了，可以退回这一步重来。") };
    }
    // 跟着做完一条还没过这一步，接着带
    if (this.tokens && this.cursor >= this.tokens.length) this.plan();
    this.refresh();
  }

  /** 做完了一步，也可能一次做完几步 */
  private pass(level: number, now: number) {
    const { at, item } = this.start, turnAt = this.turnAt ?? now;
    // 第一步在转第一下之前不计时，转顶层对位置的时间也归到“转”里
    const look = at === 0 && !this.splits.some(Boolean) ? 0 : turnAt - at;
    this.splits.push({ look, turn: now - at - look, ...(this.helped ? { help: true } : {}), ...(item ? { id: item.id } : {}) });
    this.marks.push(this.grade(level, now - turnAt));
    this.tokens = null;
    this.cursor = 0;
    if (level === 4) {
      while (this.splits.length < this.steps.length) { this.splits.push(null); this.marks.push(null); }
      return this.finish(now);
    }
    this.step++;
    this.skipTo(level);
    this.begin(now);
    sound.right();
    this.refresh();
  }

  /** 看过提示的回到正在学；到了日子、自己一次做对的，算复习过 */
  private grade(level: number, ms: number): Mark {
    if (this.helped) {
      for (const id of this.hinted) this.drill.grade(id, true, ms);
      return this.hinted.size ? "forgot" : null;
    }
    const { item } = this.start, next = this.steps[this.step + 1];
    if (!item || this.redone || (next && level >= next.level) || this.effort > effort(item.alg) + 3) return null;
    const skill = this.drill.skill(item.id);
    if (!isDue(skill, this.drill.today)) return null;
    this.drill.grade(item.id, false, skill.best ?? ms);
    return "reviewed";
  }

  private async bounce(move: Move, key: string) {
    const state = this.state;
    this.bouncing = true;
    this.message = { good: false, text: () => t("{why}已经帮你退回来了。", { why: explainTurn(parseToken(key, 3), move, key, 3) }) };
    sound.wrong();
    this.refresh();
    await wait(280);
    if (this.state !== state || !this.bouncing) return;
    const back = invertMove(move);
    this.auto.add(back);
    await this.stage?.turn(back, 220);
    if (this.state !== state || !this.bouncing) return;
    this.bouncing = false;
    this.refresh();
  }

  private finish(ms: number) {
    this.elapsed = ms;
    this.phase = "done";
    // 另一个标签页可能也在练
    this.runs = readLocal("top", this.runs);
    const run: Run = { at: Date.now(), ms, moves: this.moveCount, steps: this.splits }, best = this.best;
    this.record = !runHelped(run) && best !== null && ms < best;
    this.runs = { ...this.runs, [this.mode]: [...this.list, run].slice(-KEEP) };
    writeLocal("top", this.runs);
    sound.win();
    this.stage?.celebrate();
    this.refresh();
  }
}
