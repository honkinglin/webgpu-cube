import { COLOR_NAMES, CubeState, WHITE, invertMove, isRotation, pieceKind, type Move, type Vec3 } from "../core/cube";
import { follow, followStrict } from "../core/coach";
import { invertMoves, parseAlg, parseToken, tokenize } from "../core/notation";
import { msg, t } from "../i18n/t";
import type { AlgCase } from "../content/algs";
import { demoStart } from "../content/demo";
import { drillDone, drillState, goalOf, maskOf, type DrillSet } from "../content/drill";
import { GUIDES, guideOrder, type GuideStep, type Option } from "../content/guides";
import type { MaskName } from "../core/masks";
import { learnHold, practiceState, randomTap, randomTokens, tapMatches, type TapTarget } from "../content/practice";
import { scramble } from "../core/scramble";
import { sound } from "./sound";
import type { Stage } from "./stage";
import { Store, readLocal, writeLocal } from "./store";
import { Tracker, explainTurn } from "./tracker";

/** 随机练习里每个阶段只亮出该看的贴纸 */
const PRACTICE_MASK: MaskName[] = ["whiteEdges", "whiteEdges", "firstLayer", "twoLayers", "yellowEdges", "yellow", "all", "all"];
const PRACTICE_MASK_BIG: MaskName[] = ["centers", "centersEdges", ...PRACTICE_MASK];
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const KIND = ["", msg("中心块"), msg("棱块"), msg("角块")];
const IS = ["", msg("这是中心块。"), msg("这是棱块。"), msg("这是角块。")];
const WHERE = ["", msg("中心块在一面的正中间，只有一种颜色。"), msg("棱块夹在两个面中间，有两种颜色。"), msg("角块在顶点上，有三种颜色。")];
/** 傻瓜式课程：一屏一步，学习者亲手转，转错退回 */
export class Guide extends Store {
  order = 3;
  id = "";
  steps: GuideStep[] = [];
  /** 等于 steps.length 时是过关画面 */
  at = 0;
  state = new CubeState(3);
  tokens: string[] = [];
  cursor = 0;
  /** 这一屏的任务完成了，可以往下走 */
  done = false;
  /** 文字用函数保存，切换语言后能立即更新 */
  message: { good: boolean; text: () => string } | null = null;
  /** 选择题选中的那一项 */
  picked = -1;
  round = 0;
  tap: TapTarget | null = null;
  /** 练习里是否正在显示提示 */
  hinting = false;
  hintText: (() => string) | null = null;
  hintWhy: (() => string) | null = null;
  /** 三轮练习都亲手做完 */
  passed = false;

  private stage: Stage | null = null;
  /** 换屏时 +1，让旧的演示和延时自行退出 */
  private run = 0;
  private auto = new WeakSet<Move>();
  private locked = false;
  /** 随机练习里记着做到哪了 */
  private tracker: Tracker | null = null;
  /** 公式题：考哪种情况、开始的样子和做法 */
  private deal: { item: AlgCase; start: CubeState; solution: string[]; moved: boolean } | null = null;
  private places: Record<string, number> = readLocal("guide", {});

  get step(): GuideStep | undefined { return this.steps[this.at]; }
  get busy() { return this.locked; }
  /** 当前这一屏需要学习者转魔方 */
  get turning() {
    const s = this.step;
    return !!s && (s.kind === "turn" || (s.kind === "practice" && !this.tap));
  }
  /** 有箭头时，对应的按键也一起高亮；半圈按两下同一个键 */
  get expected() {
    const t = this.tokens[this.cursor];
    return this.arrow && t ? t.replace(/2'?$/, "") : undefined;
  }
  /** 只有要换拿法的课才需要整体转动 */
  get rotations() {
    const g = this.goal;
    if (g?.type === "solve" && this.order > 3) return (g.parity && this.order === 4) || [0, 4, 5].includes(g.stage);
    return g?.type === "solve" ? g.stage === 2 || g.stage === 3 : this.tokens.some((t) => /^[xyz]/.test(t));
  }
  /** 提速课的公式要用到的按键 */
  get wide() { return this.id === "cfop/oll"; }
  get slice() { return this.id === "cfop/pll"; }
  /** 公式题要做成什么样 */
  get caseGoal() {
    const g = this.goal;
    return g?.type === "case" && this.deal ? t(goalOf(g.set, this.deal.item)) : "";
  }
  private get arrow() {
    const s = this.step;
    return !this.done && this.cursor < this.tokens.length
      && (s?.kind === "turn" ? s.arrows !== false || this.hinting : s?.kind === "practice" && this.hinting);
  }
  private get goal() {
    const s = this.step;
    return s?.kind === "practice" ? s.rounds[this.round] : undefined;
  }
  /** 随机局面还差几块；黄色十字以后是公式还要做几遍 */
  get left() {
    const g = this.goal;
    return g?.type === "solve" && !this.done ? this.tracker!.left : 0;
  }
  /** 公式做到一半，前面拼好的暂时散开了 */
  get midway() { return !this.done && !!this.tracker?.midway; }

  attach(stage: Stage) {
    this.stage = stage;
    stage.onMove = (m) => this.onMove(m);
    stage.onTap = (home) => this.onTap(home);
  }
  detach() {
    this.run++;
    this.id = "";
    if (!this.stage) return;
    this.stage.onMove = this.stage.onTap = null;
    this.stage.setArrow(null);
    this.stage.flush();
    this.stage = null;
  }

  open(id: string, fresh = false) {
    this.id = id;
    this.order = guideOrder(id);
    this.steps = GUIDES[id];
    this.passed = false;
    this.go(fresh ? 0 : Math.min(this.places[id] ?? 0, this.steps.length - 1));
  }

  go(at: number) {
    this.at = Math.max(0, Math.min(this.steps.length, at));
    this.places = { ...this.places, [this.id]: this.at === this.steps.length ? 0 : this.at };
    writeLocal("guide", this.places);
    this.round = 0;
    this.enter();
  }

  /** 摆好这一屏的魔方 */
  private enter() {
    const run = ++this.run;
    const s = this.step;
    this.locked = false;
    this.done = false;
    this.message = null;
    this.picked = -1;
    this.tokens = [];
    this.cursor = 0;
    this.tap = null;
    this.hinting = false;
    this.hintText = null;
    this.hintWhy = null;
    this.tracker = null;
    if (!s) {
      this.done = true;
      this.load(learnHold(this.order));
      if (this.passed) this.stage?.celebrate();
    } else if (s.kind === "practice") this.startRound();
    else {
      const demo = { order: this.order, ...s.demo };
      this.load(demoStart(demo), demo.mask, s.focus);
      if (s.kind === "show") {
        this.done = true;
        this.tokens = tokenize(demo.alg);
        if (demo.alg) void this.loop(run, demoStart(demo), demo.alg, s);
      } else if (s.kind === "turn") this.tokens = tokenize(demo.alg);
      else if (s.kind === "tap") this.tap = s.target;
    }
    this.refresh();
  }

  private load(state: CubeState, mask?: GuideStep["demo"]["mask"], focus: Vec3[] | "whiteEdges" = []) {
    this.state = state;
    const homes = focus === "whiteEdges"
      ? state.cubies.filter((q) => pieceKind(3, q.home) === 2 && state.hasSticker(q, WHITE)).map((q) => q.home)
      : focus.map((p) => state.cubies.find((q) => String(q.pos) === String(p))!.home);
    this.stage?.setArrow(null);
    this.stage?.load(state, { mask, focus: homes });
  }

  private startRound() {
    const g = this.goal!;
    this.done = false;
    this.message = null;
    this.tokens = [];
    this.cursor = 0;
    this.tap = null;
    this.hinting = false;
    this.hintText = null;
    this.hintWhy = null;
    this.tracker = null;
    this.deal = null;
    if (g.type === "tap") {
      this.load(learnHold().applyAll(scramble(3)));
      this.tap = randomTap(this.state, g.kind);
    } else if (g.type === "tokens") {
      this.load(learnHold());
      this.tokens = randomTokens(g.count);
    } else if (g.type === "repeat") {
      if (this.round === 0) this.load(learnHold());
      this.tokens = tokenize(Array(g.times).fill(g.alg).join(" "));
    } else if (g.type === "case") {
      const item = g.items[Math.floor(Math.random() * g.items.length)];
      const { state, solution } = drillState(g.set, item);
      this.deal = { item, start: state.clone(), solution, moved: false };
      this.load(state, maskOf(g.set, item));
      if (this.round === 0) this.askHint();
    } else {
      this.load(practiceState(g.stage, g.left, Math.random, this.order, g.parity), (this.order > 3 ? PRACTICE_MASK_BIG : PRACTICE_MASK)[g.stage]);
      this.tracker = new Tracker(this.state, this.order === 3 && g.stage === 0);
      // 第一轮带着做，后两轮自己来
      if (this.round === 0) this.askHint();
    }
  }

  /** 更新箭头、能不能拖动，并通知界面 */
  private refresh() {
    if (this.stage) {
      this.stage.interactive = this.turning && !this.locked && !this.done;
      this.stage.setArrow(this.arrow ? parseToken(this.tokens[this.cursor], this.order) : null);
    }
    this.emit();
  }

  private async loop(run: number, start: CubeState, alg: string, s: GuideStep) {
    const moves = parseAlg(alg, this.order);
    const pace = moves.length > 12 ? 240 : 560;
    for (let first = true; run === this.run; first = false) {
      if (!first) {
        this.load(start.clone(), s.demo.mask, s.focus);
        this.cursor = 0;
        this.refresh();
      }
      await wait(900);
      for (const m of moves) {
        if (run !== this.run) return;
        await this.play([m], pace);
        if (run !== this.run) return;
        this.cursor++;
        this.emit();
        await wait(pace * 0.35);
      }
      await wait(1800);
    }
  }

  /** 由程序来转，不算学习者的动作 */
  private async play(moves: Move[], duration = 300) {
    for (const m of moves) {
      const copy = { ...m };
      this.auto.add(copy);
      if (!(await this.stage?.turn(copy, duration))) return;
    }
  }

  input(token: string) {
    if (!this.turning || this.locked || this.done || this.stage?.busy) return;
    void this.stage?.turn(parseToken(token, this.order), 200);
  }

  /** 替学习者转这一步 */
  help() {
    const t = this.tokens[this.cursor];
    if (t) this.input(t);
  }

  /** 练习中看提示；没有箭头的跟转步骤也可以要提示 */
  askHint() {
    const g = this.goal;
    if (g?.type === "solve") {
      const plan = this.tracker!.plan();
      if (!plan) return void this.rollback();
      this.tokens = plan.tokens;
      this.cursor = plan.cursor;
      this.hintText = plan.title;
      this.hintWhy = plan.why;
      this.stage?.setFocus(plan.focus);
    } else if (g?.type === "case") {
      const deal = this.deal!;
      // 公式要从头做，转过的先还原
      if (deal.moved) this.load(deal.start.clone(), maskOf(g.set, deal.item));
      deal.moved = false;
      this.tokens = deal.solution;
      this.cursor = 0;
      this.hintText = () => t(deal.item.name);
      this.message = null;
    }
    this.hinting = true;
    this.refresh();
  }

  /** 转乱了：退回到公式开始前，再给提示 */
  private async rollback() {
    if (this.locked) return;
    const run = this.run, tracker = this.tracker!;
    this.locked = true;
    this.message = { good: false, text: () => t("刚才这几步和公式对不上，先退回到公式开始前。") };
    this.refresh();
    await this.play(invertMoves(tracker.last.moves), 180);
    if (run !== this.run) return;
    tracker.rolledBack();
    this.locked = false;
    this.askHint();
  }

  private onMove(move: Move) {
    if (this.auto.has(move)) return;
    this.message = null;
    const s = this.step;
    const g = this.goal;
    if (g?.type === "solve") return this.onFreeMove(move, g.stage);
    if (g?.type === "case") return this.onCaseMove(move, g.set);
    if (!this.tokens[this.cursor] || !s) return;
    const next = followStrict(this.tokens, this.cursor, move, this.order);
    if (!next) return void this.bounce(move, this.explain(move));
    this.tokens = next.tokens;
    this.cursor = next.cursor;
    if (s.kind === "practice") this.hinting = false;
    if (this.cursor >= this.tokens.length) this.succeed(s.kind === "turn" ? s.done : "");
    this.refresh();
  }

  private onFreeMove(move: Move, stage: number) {
    if (this.order === 3 && !isRotation(move, 3) && move.from === 1) return void this.bounce(move, () => t("这一课用不到中间那层，请从边上的层开始拖。"));
    // 跟着箭头时转错就退回，免得把前面拼好的弄乱
    if ((stage >= 2 || this.order > 3) && this.hinting && !followStrict(this.tokens, this.cursor, move, this.order)) return void this.bounce(move, this.explain(move));
    const tracker = this.tracker!;
    tracker.push(move, this.state);
    if (tracker.step > stage) {
      this.succeed("");
      return this.refresh();
    }
    if (this.hinting) {
      const next = follow(this.tokens, this.cursor, move, this.order);
      if (next && next.cursor < next.tokens.length) {
        this.tokens = next.tokens;
        this.cursor = next.cursor;
      } else if (this.round === 0 || !next) this.askHint();
      else {
        this.hinting = false;
        this.tokens = [];
        this.stage?.setFocus([]);
      }
    }
    this.refresh();
  }

  /** 公式题：不看提示时随便转，只看最后有没有做成 */
  private onCaseMove(move: Move, set: DrillSet) {
    if (this.hinting) {
      const next = followStrict(this.tokens, this.cursor, move, 3);
      if (!next) return void this.bounce(move, this.explain(move));
      this.tokens = next.tokens;
      this.cursor = next.cursor;
    }
    this.deal!.moved = true;
    if (drillDone(set, this.state, this.deal!.item)) {
      this.hinting = false;
      this.tokens = [];
      this.succeed("");
    }
    this.refresh();
  }

  private explain(got: Move): () => string {
    const key = this.tokens[this.cursor], n = this.order;
    return () => explainTurn(parseToken(key, n), got, key, n);
  }

  /** 转错了：说清楚错在哪，再退回去 */
  private async bounce(move: Move, text: () => string) {
    const run = this.run;
    this.locked = true;
    this.message = { good: false, text: () => t("{why}已经帮你退回来了。", { why: text() }) };
    sound.wrong();
    this.refresh();
    await wait(280);
    if (run !== this.run) return;
    await this.play([invertMove(move)], 260);
    if (run !== this.run) return;
    this.locked = false;
    this.refresh();
  }

  private succeed(text: string) {
    this.done = true;
    this.stage?.setFocus([]);
    sound.right();
    const s = this.step;
    if (s?.kind === "practice" && this.round === s.rounds.length - 1) this.passed = true;
    const { passed, round } = this;
    this.message = { good: true, text: () => text ? t(text) : passed ? t("三轮都完成了。") : t("第 {n} 轮完成。", { n: round + 1 }) };
  }

  nextRound() {
    this.round++;
    this.startRound();
    this.refresh();
  }

  /** 学习者想重来这一屏或这一轮 */
  restart() {
    this.run++;
    if (this.step?.kind !== "practice") return this.enter();
    // 右手公式的三轮是接着做的，重来就从第一轮开始
    if (this.goal?.type === "repeat") this.round = 0;
    this.locked = false;
    this.startRound();
    this.refresh();
  }

  private onTap(home: Vec3) {
    if (!this.tap || this.done) return;
    const q = this.state.cubies.find((c) => String(c.home) === String(home))!;
    const kind = pieceKind(this.order, home);
    this.stage?.setFocus([home]);
    if (tapMatches(this.state, q, this.tap)) this.succeed(this.step?.kind === "tap" ? this.step.done : "");
    else {
      sound.wrong();
      const tap = this.tap;
      this.message = {
        good: false,
        text: () => kind !== tap.kind
          ? t("{is}{where}", { is: t(IS[kind]), where: t(WHERE[tap.kind]) })
          : t("这是{kind}，但上面没有{color}色。", { kind: t(KIND[kind]), color: t(COLOR_NAMES[tap.color!]) }),
      };
    }
    this.refresh();
  }
  get tapText() {
    return this.tap?.color === undefined ? "" : t("点一个带{color}色的{kind}。", { color: t(COLOR_NAMES[this.tap.color]), kind: t(KIND[this.tap.kind]) });
  }

  async choose(i: number) {
    const s = this.step;
    if (s?.kind !== "quiz" || this.locked || this.done) return;
    const run = this.run;
    const option: Option = s.options[i];
    const good = i === s.answer;
    this.picked = i;
    this.message = { good, text: () => t(option.why) };
    good ? sound.right() : sound.wrong();
    if (good) this.done = true;
    this.locked = true;
    this.refresh();
    if (option.alg) {
      const moves = parseAlg(option.alg, this.order);
      await this.play(moves, 380);
      if (!good) {
        await wait(1400);
        if (run !== this.run) return;
        await this.play(invertMoves(moves), 260);
      }
    }
    if (run !== this.run) return;
    this.locked = false;
    this.refresh();
  }
}
