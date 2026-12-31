import { COLOR_NAMES, CubeState, WHITE, invertMove, isRotation, pieceKind, type Move, type Vec3 } from "../core/cube";
import { follow, followAll, followStrict, nextHint, remaining, stageAlgs, stageOf } from "../core/coach";
import { invertMoves, parseAlg, parseToken, tokenize } from "../core/notation";
import { msg, t } from "../i18n/t";
import { demoStart } from "../content/demo";
import { GUIDES, type GuideStep, type Option } from "../content/guides";
import type { MaskName } from "../core/masks";
import { learnHold, practiceState, randomTap, randomTokens, tapMatches, type TapTarget } from "../content/practice";
import { scramble } from "../core/scramble";
import { sound } from "./sound";
import type { Stage } from "./stage";
import { Store, readLocal, writeLocal } from "./store";

/** 随机练习里每个阶段只亮出该看的贴纸 */
const PRACTICE_MASK: MaskName[] = ["whiteEdges", "whiteEdges", "firstLayer", "twoLayers", "yellowEdges", "yellow", "all", "all"];
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const KIND = ["", msg("中心块"), msg("棱块"), msg("角块")];
const IS = ["", msg("这是中心块。"), msg("这是棱块。"), msg("这是角块。")];
const WHERE = ["", msg("中心块在一面的正中间，只有一种颜色。"), msg("棱块夹在两个面中间，有两种颜色。"), msg("角块在顶点上，有三种颜色。")];
const MID = msg("中间那层");
const LAYERS = [[msg("左层"), MID, msg("右层")], [msg("底层"), MID, msg("顶层")], [msg("后层"), MID, msg("前层")]];
const layerName = (m: Move) => t(isRotation(m, 3) ? msg("整个魔方") : LAYERS[m.axis][m.from]);

/** 傻瓜式课程：一屏一步，学习者亲手转，转错退回 */
export class Guide extends Store {
  readonly order = 3;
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
  /**
   * 随机练习里，前面的成果都完好的那些时刻，以及从那时起转过的每一步。
   * 公式做到一半时前面拼好的会暂时散开，提示要从公式开始前的样子算起。
   */
  private safe: { state: CubeState; moves: Move[] }[] = [];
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
    return g?.type === "solve" ? g.stage === 2 || g.stage === 3 : this.tokens.some((t) => /^[xyz]/.test(t));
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
    return g?.type === "solve" && !this.done ? remaining(this.safe.at(-1)?.state ?? this.state, g.stage) : 0;
  }
  /** 公式做到一半，前面拼好的暂时散开了 */
  get midway() { return !this.done && !!this.safe.at(-1)?.moves.length; }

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
    this.safe = [];
    if (!s) {
      this.done = true;
      this.load(learnHold());
      if (this.passed) this.stage?.celebrate();
    } else if (s.kind === "practice") this.startRound();
    else {
      const demo = { order: 3, ...s.demo };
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
    this.safe = [];
    if (g.type === "tap") {
      this.load(learnHold().applyAll(scramble(3)));
      this.tap = randomTap(this.state, g.kind);
    } else if (g.type === "tokens") {
      this.load(learnHold());
      this.tokens = randomTokens(g.count);
    } else if (g.type === "repeat") {
      if (this.round === 0) this.load(learnHold());
      this.tokens = tokenize(Array(g.times).fill(g.alg).join(" "));
    } else {
      this.load(practiceState(g.stage, g.left), PRACTICE_MASK[g.stage]);
      if (g.stage >= 2) this.safe = [{ state: this.state.clone(), moves: [] }];
      // 第一轮带着做，后两轮自己来
      if (this.round === 0) this.askHint();
    }
  }

  /** 更新箭头、能不能拖动，并通知界面 */
  private refresh() {
    if (this.stage) {
      this.stage.interactive = this.turning && !this.locked && !this.done;
      this.stage.setArrow(this.arrow ? parseToken(this.tokens[this.cursor], 3) : null);
    }
    this.emit();
  }

  private async loop(run: number, start: CubeState, alg: string, s: GuideStep) {
    const moves = parseAlg(alg, 3);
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
    void this.stage?.turn(parseToken(token, 3), 200);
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
      const plan = this.plan(g.stage);
      if (!plan) return void this.rollback();
      this.tokens = plan.tokens;
      this.cursor = plan.cursor;
      this.hintText = plan.title;
      this.hintWhy = g.stage >= 3 ? plan.why : null;
      this.stage?.setFocus(plan.focus);
    }
    this.hinting = true;
    this.refresh();
  }

  /** 接下来该怎么转。已经在做公式就接着做，认不出在做什么时返回 null */
  private plan(stage: number) {
    if (stage < 2) {
      const h = nextHint(this.state, stage === 0);
      return h.done ? null : { ...h, cursor: 0 };
    }
    for (const { state, moves } of this.safe) {
      const h = nextHint(state);
      const at = !h.done && h.stage === stage && followAll(h.tokens, moves, 3);
      if (at) return { ...h, ...at };
    }
    // 没按提示的摆法开始，但确实在做这一课的公式。公式的第一步可能只转了顶层，所以每个时刻都要试
    for (const { moves } of this.safe) for (const alg of moves.length ? stageAlgs(stage) : []) {
      const at = followAll(tokenize(alg), moves, 3);
      if (at) return { ...at, focus: [], title: () => t("你正在做这条公式，接着做完就行。"), why: null };
    }
    return null;
  }

  /** 转乱了：退回到公式开始前，再给提示 */
  private async rollback() {
    const last = this.safe.at(-1);
    if (!last || this.locked) return;
    const run = this.run;
    this.locked = true;
    this.message = { good: false, text: () => t("刚才这几步和公式对不上，先退回到公式开始前。") };
    this.refresh();
    await this.play(invertMoves(last.moves), 180);
    if (run !== this.run) return;
    last.moves = [];
    this.locked = false;
    this.askHint();
  }

  private onMove(move: Move) {
    if (this.auto.has(move)) return;
    this.message = null;
    const s = this.step;
    const g = this.goal;
    if (g?.type === "solve") return this.onFreeMove(move, g.stage);
    if (!this.tokens[this.cursor] || !s) return;
    const next = followStrict(this.tokens, this.cursor, move, 3);
    if (!next) return void this.bounce(move, this.explain(parseToken(this.tokens[this.cursor], 3), move));
    this.tokens = next.tokens;
    this.cursor = next.cursor;
    if (s.kind === "practice") this.hinting = false;
    if (this.cursor >= this.tokens.length) this.succeed(s.kind === "turn" ? s.done : "");
    this.refresh();
  }

  private onFreeMove(move: Move, stage: number) {
    if (!isRotation(move, 3) && move.from === 1) return void this.bounce(move, () => t("这一课用不到中间那层，请从边上的层开始拖。"));
    if (stage >= 2) {
      // 跟着箭头时转错就退回，免得把前面拼好的弄乱
      if (this.hinting && !followStrict(this.tokens, this.cursor, move, 3)) return void this.bounce(move, this.explain(parseToken(this.tokens[this.cursor], 3), move));
      for (const x of this.safe) x.moves.push(move);
      if (stageOf(this.state) === stage) this.safe = [...this.safe.slice(-5), { state: this.state.clone(), moves: [] }];
    }
    if (stageOf(this.state, stage === 0) > stage) {
      this.succeed("");
      return this.refresh();
    }
    if (this.hinting) {
      const next = follow(this.tokens, this.cursor, move, 3);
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

  private explain(want: Move, got: Move): () => string {
    const key = this.tokens[this.cursor];
    const same = want.axis === got.axis && want.from === got.from && want.to === got.to;
    return () => {
      const layer = layerName(want);
      if (!same) return isRotation(want, 3)
        ? t("这一步要把整个魔方转过来，刚才只转了{got}。请点下面的 {key} 键。", { got: layerName(got), key })
        : t("刚才转的是{got}，这一步要转{layer}。", { got: layerName(got), layer });
      return Math.abs(got.turns % 4) === 2 ? t("转多了，{layer}只要转一下。", { layer }) : t("{layer}没错，方向反了。", { layer });
    };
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
    const kind = pieceKind(3, home);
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
      const moves = parseAlg(option.alg, 3);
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
