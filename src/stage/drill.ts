import { B, CubeState, L, R, invertMove, isRotation, type Move } from "../core/cube";
import { followStrict } from "../core/coach";
import { parseToken } from "../core/notation";
import type { AlgCase, AlgGroup, Slot } from "../content/algs";
import { CASES, DRILLS, DRILL_SETS, drillDone, drillState, groupAt, maskOf, type DrillSet } from "../content/drill";
import { dayOf } from "../core/daily";
import { INTERVALS, isDue, isKnown, practiced, type Skill } from "../core/review";
import { STEP_GROUPS } from "../content/top";
import { learnHold } from "../content/practice";
import { msg, t } from "../i18n/t";
import { sound } from "./sound";
import type { Stage } from "./stage";
import { Store, readLocal, writeLocal } from "./store";
import { explainTurn } from "./tracker";

/** 同时学几种，记住了才加新的 */
export const WINDOW = 3;
const ALL = msg("全部"), REVIEW: AlgGroup = { id: "review", name: msg("今天要复习"), items: [] };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** 下一道出哪种：多数时候出正在学的那几种，偶尔复习记住了的，到日子的优先 */
export function chooseCase(items: AlgCase[], skill: (id: string) => Skill, last: string | null, random: () => number = Math.random, today = ""): AlgCase {
  const known = items.filter((c) => isKnown(skill(c.id))), due = known.filter((c) => isDue(skill(c.id), today));
  const learning = items.filter((c) => !isKnown(skill(c.id))).slice(0, WINDOW);
  const fresh = (list: AlgCase[]) => list.filter((c) => c.id !== last);
  const a = fresh(learning), b = fresh(due).length ? fresh(due) : fresh(known);
  const pool = a.length && (!b.length || random() < 0.8) ? a : b.length ? b : items;
  return pool[Math.floor(random() * pool.length)];
}

/** 公式随机练习：随机出一种情况，自己认、自己转，记不起来再看箭头 */
export class Drill extends Store {
  readonly order = 3;
  set: DrillSet = "f2l";
  /** 前两层练哪个槽 */
  slot: Slot | "mix" = "fr";
  group: AlgGroup = DRILLS.f2l.groups[0];
  item: AlgCase = this.group.items[0];
  state = new CubeState(3);
  /** clear 是今天要复习的都做完了 */
  phase: "ready" | "running" | "done" | "clear" = "ready";
  moveCount = 0;
  /** 正在跟着箭头转 */
  tokens: string[] | null = null;
  cursor = 0;
  /** 这一次看过提示 */
  helped = false;
  /** 刚刚破了自己的纪录 */
  record = false;
  /** 刚刚安排好几天后复习 */
  nextIn: number | null = null;
  /** 正从要练的那个槽的方向看 */
  peeking = false;
  message: { good: boolean; text: () => string } | null = null;

  private skills: Record<string, Skill> = readLocal("drill", {});
  private stage: Stage | null = null;
  private initial = new CubeState(3);
  private solution: string[] = [];
  private startedAt = 0;
  private elapsed = 0;
  private bouncing = false;
  private auto = new WeakSet<Move>();

  constructor(private now: () => Date = () => new Date()) { super(); }

  get busy() { return this.bouncing; }
  get sealed() { return this.phase === "done" || this.phase === "clear"; }
  get reviewing() { return this.group.id === REVIEW.id; }
  get today() { return dayOf(this.now()); }
  /** 今天该复习的，几套一起算 */
  get due(): AlgCase[] { return DRILL_SETS.flatMap((s) => CASES[s]).filter((c) => isDue(this.skill(c.id), this.today)); }
  get rotations() { return !!DRILLS[this.set].keys.rotations; }
  get wide() { return !!DRILLS[this.set].keys.wide; }
  get slice() { return !!DRILLS[this.set].keys.slice; }
  get expected() { return this.tokens?.[this.cursor]?.replace(/2'?$/, ""); }
  get time() { return this.phase === "running" ? performance.now() - this.startedAt : this.elapsed; }
  /** 可以练的范围，有两步法的放在最前，最后一个是全部 */
  get groups(): AlgGroup[] {
    const { starter, groups } = DRILLS[this.set];
    const list = [...(starter ? [starter] : []), ...groups, { id: "all", name: ALL, items: groups.flatMap((g) => g.items) }];
    return this.set === "f2l" && this.slot !== "fr" ? list.map((g) => groupAt(g, this.slot)) : list;
  }
  skill = (id: string): Skill => this.skills[id] ?? { n: 0, streak: 0 };
  known(group: AlgGroup) { return group.items.filter((c) => isKnown(this.skill(c.id))).length; }

  attach(stage: Stage) {
    this.stage = stage;
    this.skills = readLocal("drill", this.skills);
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
  open(set: DrillSet, group: string, slot: Slot | "mix" = "fr") {
    const changed = set !== this.set || slot !== this.slot;
    this.set = set;
    this.slot = slot;
    const next = group === REVIEW.id ? REVIEW : [...this.groups, ...(STEP_GROUPS[set] ?? [])].find((g) => g.id === group) ?? this.groups[0];
    if (!changed && next.id === this.group.id) return;
    this.group = next;
    if (this.stage) this.next();
  }

  /** 出下一道。id 指定练哪一种 */
  next(id?: string) {
    if (this.reviewing) {
      const due = this.due;
      if (!due.length) return this.clear();
      const rest = due.filter((c) => c.id !== this.item.id), pool = rest.length ? rest : due;
      this.item = pool[Math.floor(Math.random() * pool.length)];
      this.set = DRILL_SETS.find((s) => CASES[s].includes(this.item))!;
    } else this.item = this.group.items.find((c) => c.id === id) ?? chooseCase(this.group.items, this.skill, this.item.id, Math.random, this.today);
    const { state, solution } = drillState(this.set, this.item);
    this.initial = state;
    this.solution = solution;
    this.helped = false;
    this.deal();
    // 第一次见，直接带着做一遍
    if (!this.skill(this.item.id).n) this.hint();
  }

  /** 复习完了，摆一颗拼好的 */
  private clear() {
    this.initial = learnHold();
    this.deal();
    this.phase = "clear";
    this.refresh();
  }

  /** 回到这道题开始的样子 */
  restart() {
    this.deal();
    if (this.helped) this.hint();
  }

  /** 换到能看清那个槽的角度，再点一次转回来 */
  peek() {
    this.peeking = !this.peeking;
    if (this.peeking) this.stage?.lookAtFace({ fr: R, fl: L, bl: B, br: R }[this.item.slot ?? "fr"]);
    else this.stage?.resetView();
    this.emit();
  }

  private deal() {
    if (this.peeking) this.peek();
    this.bouncing = false;
    this.stage?.flush();
    this.state = this.initial.clone();
    this.stage?.load(this.state, { mask: maskOf(this.set, this.item) });
    this.phase = "ready";
    this.elapsed = this.moveCount = this.cursor = 0;
    this.tokens = this.message = null;
    this.record = false;
    this.nextIn = null;
    this.refresh();
  }

  /** 看提示：公式要从头做，转过的先还原 */
  hint() {
    if (this.sealed || this.bouncing) return;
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
      this.startedAt = performance.now();
    }
    if (this.tokens) {
      const next = followStrict(this.tokens, this.cursor, move, 3);
      if (!next) return void this.bounce(move, this.tokens[this.cursor]);
      this.tokens = next.tokens;
      this.cursor = next.cursor;
    }
    if (!isRotation(move, 3)) this.moveCount++;
    if (drillDone(this.set, this.state, this.item)) return this.finish();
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
    const { before, after } = this.grade(this.item.id, this.helped, this.elapsed);
    this.record = !this.helped && before.best !== undefined && this.elapsed < before.best;
    this.nextIn = after.due !== undefined && after.due !== before.due ? INTERVALS[after.level!] : null;
    sound.right();
    this.refresh();
  }

  /** 记下一次练习，连练顶层时也用 */
  grade(id: string, helped: boolean, ms: number) {
    // 另一个标签页可能也在练
    this.skills = readLocal("drill", this.skills);
    const before = this.skill(id), after = practiced(before, helped, ms, this.today);
    this.skills = { ...this.skills, [id]: after };
    writeLocal("drill", this.skills);
    return { before, after };
  }
}
