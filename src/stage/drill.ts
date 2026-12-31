import { CubeState, invertMove, isRotation, type Move } from "../core/cube";
import { followStrict } from "../core/coach";
import { parseToken } from "../core/notation";
import type { AlgCase, AlgGroup } from "../content/algs";
import { DRILLS, drillDone, drillState, type DrillSet } from "../content/drill";
import { msg, t } from "../i18n/t";
import { sound } from "./sound";
import type { Stage } from "./stage";
import { Store, readLocal, writeLocal } from "./store";
import { explainTurn } from "./tracker";

/** n 做过几次，streak 连续几次没看提示，best 没看提示时的最快用时 */
export interface Skill { n: number; streak: number; best?: number }
/** 连续这么多次不看提示做对，就算记住了 */
export const MASTERED = 3;
/** 同时学几种，记住了才加新的 */
export const WINDOW = 3;
const ALL = msg("全部");
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** 下一道出哪种：多数时候出正在学的那几种，偶尔复习记住了的 */
export function chooseCase(items: AlgCase[], skill: (id: string) => Skill, last: string | null, random: () => number = Math.random): AlgCase {
  const known = items.filter((c) => skill(c.id).streak >= MASTERED);
  const learning = items.filter((c) => skill(c.id).streak < MASTERED).slice(0, WINDOW);
  const fresh = (list: AlgCase[]) => list.filter((c) => c.id !== last);
  const a = fresh(learning), b = fresh(known);
  const pool = a.length && (!b.length || random() < 0.8) ? a : b.length ? b : items;
  return pool[Math.floor(random() * pool.length)];
}

/** 公式随机练习：随机出一种情况，自己认、自己转，记不起来再看箭头 */
export class Drill extends Store {
  readonly order = 3;
  set: DrillSet = "f2l";
  group: AlgGroup = DRILLS.f2l.groups[0];
  item: AlgCase = this.group.items[0];
  state = new CubeState(3);
  phase: "ready" | "running" | "done" = "ready";
  moveCount = 0;
  /** 正在跟着箭头转 */
  tokens: string[] | null = null;
  cursor = 0;
  /** 这一次看过提示 */
  helped = false;
  /** 刚刚破了自己的纪录 */
  record = false;
  message: { good: boolean; text: () => string } | null = null;

  private skills: Record<string, Skill> = readLocal("drill", {});
  private stage: Stage | null = null;
  private initial = new CubeState(3);
  private solution: string[] = [];
  private startedAt = 0;
  private elapsed = 0;
  private bouncing = false;
  private auto = new WeakSet<Move>();

  get busy() { return this.bouncing; }
  get sealed() { return this.phase === "done"; }
  get rotations() { return !!DRILLS[this.set].keys.rotations; }
  get wide() { return !!DRILLS[this.set].keys.wide; }
  get slice() { return !!DRILLS[this.set].keys.slice; }
  get expected() { return this.tokens?.[this.cursor]?.replace(/2'?$/, ""); }
  get time() { return this.phase === "running" ? performance.now() - this.startedAt : this.elapsed; }
  /** 可以练的范围，最后一个是全部 */
  get groups(): AlgGroup[] {
    const { groups } = DRILLS[this.set];
    return [...groups, { id: "all", name: ALL, items: groups.flatMap((g) => g.items) }];
  }
  skill = (id: string): Skill => this.skills[id] ?? { n: 0, streak: 0 };
  known(group: AlgGroup) { return group.items.filter((c) => this.skill(c.id).streak >= MASTERED).length; }

  attach(stage: Stage) {
    this.stage = stage;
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

  /** 换练习范围，网址里写错时用第一组 */
  open(set: DrillSet, group: string) {
    const changed = set !== this.set;
    this.set = set;
    const next = this.groups.find((g) => g.id === group) ?? this.groups[0];
    if (!changed && next.id === this.group.id) return;
    this.group = next;
    if (this.stage) this.next();
  }

  /** 出下一道。id 指定练哪一种 */
  next(id?: string) {
    this.item = this.group.items.find((c) => c.id === id) ?? chooseCase(this.group.items, this.skill, this.item.id);
    const { state, solution } = drillState(this.set, this.item);
    this.initial = state;
    this.solution = solution;
    this.helped = false;
    this.deal();
    // 第一次见，直接带着做一遍
    if (!this.skill(this.item.id).n) this.hint();
  }

  /** 回到这道题开始的样子 */
  restart() {
    this.deal();
    if (this.helped) this.hint();
  }

  private deal() {
    this.bouncing = false;
    this.stage?.flush();
    this.state = this.initial.clone();
    this.stage?.load(this.state, { mask: DRILLS[this.set].mask });
    this.phase = "ready";
    this.elapsed = this.moveCount = this.cursor = 0;
    this.tokens = this.message = null;
    this.record = false;
    this.refresh();
  }

  /** 看提示：公式要从头做，转过的先还原 */
  hint() {
    if (this.phase === "done" || this.bouncing) return;
    if (this.moveCount) this.deal();
    this.tokens = this.solution;
    this.cursor = 0;
    this.helped = true;
    this.refresh();
  }
  /** 还没开始转就收起提示，不算看过 */
  hideHint() {
    if (this.phase !== "ready") return;
    this.tokens = null;
    this.helped = false;
    this.refresh();
  }

  input(token: string) {
    if (this.phase === "done" || this.bouncing || this.stage?.busy) return;
    void this.stage?.turn(parseToken(token, 3), 180);
  }

  private refresh() {
    if (this.stage) {
      this.stage.interactive = this.phase !== "done" && !this.bouncing;
      const token = this.bouncing ? undefined : this.tokens?.[this.cursor];
      this.stage.setArrow(token ? parseToken(token, 3) : null);
    }
    this.emit();
  }

  private onMove(move: Move) {
    if (this.auto.has(move) || this.phase === "done" || this.bouncing) return;
    this.message = null;
    if (this.phase === "ready") {
      this.phase = "running";
      this.startedAt = performance.now();
    }
    if (this.tokens) {
      const next = followStrict(this.tokens, this.cursor, move, 3);
      if (!next) return void this.bounce(move, this.tokens[this.cursor]);
      this.tokens = next.tokens;
      this.cursor = next.cursor;
    }
    if (!isRotation(move, 3)) this.moveCount++;
    if (drillDone(this.set, this.state)) return this.finish();
    this.refresh();
  }

  /** 跟着提示时转错了：说明原因并退回 */
  private async bounce(move: Move, key: string) {
    const state = this.state;
    this.bouncing = true;
    this.message = { good: false, text: () => t("{why}已经帮你退回来了。", { why: explainTurn(parseToken(key, 3), move, key, 3) }) };
    sound.wrong();
    this.refresh();
    await wait(280);
    // 等的时候换了题或离开了页面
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
    // 另一个标签页可能也在练
    this.skills = readLocal("drill", this.skills);
    const { n, streak, best } = this.skill(this.item.id);
    this.record = !this.helped && best !== undefined && this.elapsed < best;
    this.skills = { ...this.skills, [this.item.id]: {
      n: n + 1, streak: this.helped ? 0 : streak + 1,
      best: this.helped ? best : Math.min(best ?? Infinity, this.elapsed),
    } };
    writeLocal("drill", this.skills);
    sound.right();
    this.refresh();
  }
}
