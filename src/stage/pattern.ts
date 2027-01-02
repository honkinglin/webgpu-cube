import { followStrict } from "../core/coach";
import { CubeState, invertMove, type Move } from "../core/cube";
import { invertAlg, parseAlg, parseToken, tokenize } from "../core/notation";
import { PATTERNS } from "../content/patterns";
import { t } from "../i18n/t";
import { sound } from "./sound";
import type { Stage } from "./stage";
import { Store, readLocal, writeLocal } from "./store";
import { explainTurn } from "./tracker";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** 花样图案：从复原好的魔方开始，跟着箭头拧出图案，再原路转回去 */
export class PatternRun extends Store {
  readonly order = 3;
  readonly rotations = false;
  pattern = PATTERNS[0];
  state = new CubeState(3);
  /** make 正在拧图案，made 拧好了，back 正在转回去，home 又复原了 */
  phase: "make" | "made" | "back" | "home" = "make";
  tokens: string[] = tokenize(PATTERNS[0].alg);
  cursor = 0;
  /** 正在自动演示 */
  watching = false;
  message: { good: boolean; text: () => string } | null = null;
  /** 拧出来过的图案 */
  done: string[] = readLocal("patterns", []);

  private stage: Stage | null = null;
  private bouncing = false;
  /** 每次开始演示加一，停下又马上重开时，旧的那一轮就不再转 */
  private round = 0;
  private auto = new WeakSet<Move>();

  get sealed() { return this.phase === "made" || this.phase === "home"; }
  get busy() { return this.bouncing || this.watching; }
  get token() { return this.sealed ? undefined : this.tokens[this.cursor]; }
  get expected() { return this.token?.replace(/2'?$/, ""); }

  attach(stage: Stage) {
    this.stage = stage;
    stage.onMove = (m) => this.onMove(m);
    stage.onTap = null;
    this.restart();
  }
  detach() {
    const stage = this.stage;
    if (!stage) return;
    this.stage = null;
    stage.onMove = null;
    stage.flush();
    stage.setArrow(null);
    this.bouncing = this.watching = false;
  }

  open(id: string) {
    const next = PATTERNS.find((p) => p.id === id) ?? PATTERNS[0];
    if (next === this.pattern) return;
    this.pattern = next;
    this.restart();
  }

  /** 从复原好的样子重新开始 */
  restart() { this.begin("make", new CubeState(3)); }
  /** 原路转回复原 */
  back() {
    if (this.phase === "made") this.begin("back", new CubeState(3).applyAll(parseAlg(this.pattern.alg, 3)));
  }

  private begin(phase: "make" | "back", state: CubeState) {
    // 换新的一颗，还没做完的动画和退回都不再算数
    const stage = this.stage;
    if (stage) { stage.onMove = null; stage.flush(); stage.onMove = (m) => this.onMove(m); }
    this.phase = phase;
    this.state = state;
    this.tokens = tokenize(phase === "make" ? this.pattern.alg : invertAlg(this.pattern.alg));
    this.cursor = 0;
    this.bouncing = this.watching = false;
    this.message = null;
    stage?.load(state);
    this.refresh();
  }

  input(token: string) {
    if (this.sealed || this.busy || this.stage?.busy) return;
    void this.stage?.turn(parseToken(token, 3), 200);
  }

  /** 剩下的都自动转完 */
  async watch() {
    if (this.sealed || this.busy || !this.stage) return;
    const { state } = this, round = ++this.round;
    this.watching = true;
    this.message = null;
    this.refresh();
    while (this.state === state && this.round === round && this.watching && this.token) {
      await this.stage?.turn(parseToken(this.token, 3), 420);
      await wait(120);
    }
  }
  /** 停下来自己转 */
  pause() {
    this.watching = false;
    this.refresh();
  }

  private refresh() {
    if (this.stage) {
      this.stage.interactive = !this.sealed && !this.busy;
      this.stage.setArrow(this.token && !this.busy ? parseToken(this.token, 3) : null);
    }
    this.emit();
  }

  private onMove(move: Move) {
    if (this.auto.has(move) || this.sealed) return;
    this.message = null;
    const next = followStrict(this.tokens, this.cursor, move, 3);
    if (!next) return void this.bounce(move, this.tokens[this.cursor]);
    this.tokens = next.tokens;
    this.cursor = next.cursor;
    if (this.cursor >= this.tokens.length) return this.finish();
    this.refresh();
  }

  private async bounce(move: Move, key: string) {
    const { state } = this;
    this.bouncing = true;
    this.message = { good: false, text: () => t("{why}已经帮你退回来了。", { why: explainTurn(parseToken(key, 3), move, key, 3) }) };
    sound.wrong();
    this.refresh();
    await wait(280);
    if (this.state !== state || !this.bouncing) return;
    const undo = invertMove(move);
    this.auto.add(undo);
    await this.stage?.turn(undo, 220);
    if (this.state !== state || !this.bouncing) return;
    this.bouncing = false;
    this.refresh();
  }

  private finish() {
    const made = this.phase === "make";
    this.phase = made ? "made" : "home";
    this.watching = false;
    if (made) {
      // 另一个标签页可能也拧过
      this.done = [...new Set([...readLocal<string[]>("patterns", []), this.pattern.id])];
      writeLocal("patterns", this.done);
      this.stage?.celebrate();
      sound.win();
    } else sound.right();
    this.refresh();
  }
}
