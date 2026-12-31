import { followStrict } from "../core/coach";
import { crossDepth, solveCross } from "../core/cross";
import { CubeState, D, invertMove, isRotation, type Move } from "../core/cube";
import { parseAlg, parseToken } from "../core/notation";
import { scramble } from "../core/scramble";
import { BOTTOM, drillState } from "../content/drill";
import { msg, t } from "../i18n/t";
import { trendOf } from "./records";
import { sound } from "./sound";
import type { Stage } from "./stage";
import { Store, readLocal, writeLocal } from "./store";
import { explainTurn } from "./tracker";

/** 难度按最短要几步来分 */
export interface CrossLevel { id: string; name: string; min: number; max: number }
export const CROSS_LEVELS: CrossLevel[] = [
  { id: "3", name: msg("3 步以内"), min: 2, max: 3 },
  { id: "5", name: msg("4 到 5 步"), min: 4, max: 5 },
  { id: "all", name: msg("随机打乱"), min: 1, max: 8 },
];
export interface CrossRun { at: number; ms: number; moves: number; best: number; help?: boolean }

const KEEP = 200;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** 出一道题：白色在底下，别的块随机打乱 */
export function crossState(level: CrossLevel, random: () => number = Math.random): CubeState {
  const pick = <T,>(list: T[]) => list[Math.floor(random() * list.length)];
  for (;;) {
    // 难度低的从拼好的十字往回转几步，其他块先用不动十字的公式打乱
    const s = level.id === "all"
      ? new CubeState(3).applyAll([...scramble(3, random), ...parseAlg("z2", 3)])
      : drillState("f2l", { ...BOTTOM[0], alg: "" }, random).state;
    if (level.id !== "all") for (let i = 0; i < level.max; i++) s.applyAll(parseAlg(pick([..."RLUDFB"]) + pick(["", "'", "2"]), 3));
    const d = crossDepth(s);
    if (d >= level.min && d <= level.max) return s;
  }
}

/** 连着转同一层算一步，转回来就不算 */
export function countSteps(moves: Move[]): number {
  const out: Move[] = [];
  for (const m of moves) {
    if (isRotation(m, 3)) continue;
    const last = out.at(-1);
    if (!last || last.axis !== m.axis || last.from !== m.from || last.to !== m.to) { out.push({ ...m }); continue; }
    last.turns += m.turns;
    if (last.turns % 4 === 0) out.pop();
  }
  return out.length;
}

/** 底层十字练习：想好再转，做完和最短做法比一比 */
export class CrossDrill extends Store {
  readonly order = 3;
  readonly rotations = false;
  level = CROSS_LEVELS[0];
  state = new CubeState(3);
  phase: "ready" | "running" | "done" = "ready";
  tokens: string[] | null = null;
  cursor = 0;
  helped = false;
  /** 同一题再做一遍，答案已经看过，不记成绩 */
  replay = false;
  /** 这道题的一种最短做法 */
  shortest: string[] = [];
  /** 正从底下往上看 */
  peeking = false;
  message: { good: boolean; text: () => string } | null = null;

  private runs: Record<string, CrossRun[]> = readLocal("cross", {});
  private stage: Stage | null = null;
  private initial = new CubeState(3);
  private moves: Move[] = [];
  private startedAt = 0;
  private elapsed = 0;
  private bouncing = false;
  private auto = new WeakSet<Move>();

  get busy() { return this.bouncing; }
  get sealed() { return this.phase === "done"; }
  get expected() { return this.tokens?.[this.cursor]?.replace(/2'?$/, ""); }
  get time() { return this.phase === "running" ? performance.now() - this.startedAt : this.elapsed; }
  get steps() { return countSteps(this.moves); }
  get best() { return this.shortest.length; }
  get list(): CrossRun[] { return this.runs[this.level.id] ?? []; }
  /** 平均比最短多转几步，和平均用时。看过提示的不算 */
  get stats() {
    const own = this.list.filter((r) => !r.help);
    return { n: own.length, extra: trendOf(own.map((r) => r.moves - r.best)), ms: trendOf(own.map((r) => r.ms)), perfect: own.filter((r) => r.moves <= r.best).length };
  }

  attach(stage: Stage) {
    this.stage = stage;
    this.runs = readLocal("cross", this.runs);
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
  open(id: string) {
    const level = CROSS_LEVELS.find((l) => l.id === id) ?? CROSS_LEVELS[0];
    if (level === this.level) return;
    this.level = level;
    if (this.stage) this.next();
  }

  next(state = crossState(this.level)) {
    this.initial = state;
    this.shortest = solveCross(state);
    this.helped = this.replay = false;
    this.deal();
  }
  /** 同一题再试一次，或者跟着最短做法转一遍 */
  again(show = false) {
    this.replay = this.phase === "done" || this.replay;
    this.deal();
    if (show) this.hint();
  }

  /** 看看底下，再点一次转回来 */
  peek() {
    this.peeking = !this.peeking;
    if (this.peeking) this.stage?.lookAtFace(D);
    else this.stage?.resetView();
    this.emit();
  }

  private deal() {
    if (this.peeking) this.peek();
    this.bouncing = false;
    this.stage?.flush();
    this.state = this.initial.clone();
    this.stage?.load(this.state, { mask: "whiteEdges" });
    this.phase = "ready";
    this.moves = [];
    this.elapsed = this.cursor = 0;
    this.tokens = this.message = null;
    this.refresh();
  }

  /** 从眼前的样子给出最短做法，不用退回去 */
  hint() {
    if (this.sealed || this.bouncing) return;
    this.tokens = solveCross(this.state);
    this.cursor = 0;
    this.helped = true;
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
    if (this.phase === "ready" && !isRotation(move, 3)) {
      this.phase = "running";
      this.startedAt = performance.now();
    }
    if (this.tokens) {
      const next = followStrict(this.tokens, this.cursor, move, 3);
      if (!next) return void this.bounce(move, this.tokens[this.cursor]);
      this.tokens = next.tokens;
      this.cursor = next.cursor;
    }
    this.moves.push(move);
    if (crossDepth(this.state) === 0) return this.finish();
    this.refresh();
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

  private finish() {
    this.elapsed = performance.now() - this.startedAt;
    this.phase = "done";
    this.tokens = null;
    if (!this.replay) {
      // 另一个标签页可能也在练
      this.runs = readLocal("cross", this.runs);
      const run: CrossRun = { at: Date.now(), ms: Math.round(this.elapsed), moves: this.steps, best: this.best, ...(this.helped ? { help: true } : {}) };
      this.runs = { ...this.runs, [this.level.id]: [...this.list, run].slice(-KEEP) };
      writeLocal("cross", this.runs);
    }
    sound.right();
    this.refresh();
  }
}
