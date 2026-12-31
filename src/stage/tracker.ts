import { CubeState, isRotation, type Move, type Vec3 } from "../core/cube";
import { baseStep, followAll, nextHint, remaining, stageAlgs, stageOf } from "../core/coach";
import { ALG_4 } from "../core/coach4";
import { ALG_5 } from "../core/coach5";
import { tokenize } from "../core/notation";
import { msg, t } from "../i18n/t";

export interface Plan { tokens: string[]; cursor: number; focus: Vec3[]; title: () => string; why: (() => string) | null; lesson?: string }
export interface Safe { state: CubeState; moves: Move[] }

/**
 * 看着学习者自己拼，随时能接着给提示。
 *
 * 公式做到一半时前面拼好的会暂时散开，不能拿那时的样子来判断下一步。
 * 所以记下前面成果都完好的那些时刻，以及从那时起转过的每一步，提示从那里算起。
 */
export class Tracker {
  safe: Safe[];
  /** 正在做第几步，见 coach 的 stageOf */
  step: number;

  /** fullFlower：小花要求四瓣都朝上 */
  constructor(state: CubeState, private fullFlower = false) {
    this.step = stageOf(state, fullFlower);
    this.safe = [{ state: state.clone(), moves: [] }];
  }

  get last() { return this.safe.at(-1)!; }
  /** 公式做到一半，前面拼好的暂时散开了 */
  get midway() { return this.last.moves.length > 0; }
  get left() { return remaining(this.last.state, this.step); }

  push(move: Move, state: CubeState) {
    for (const s of this.safe) s.moves.push(move);
    const now = stageOf(state, this.fullFlower);
    const fresh = { state: state.clone(), moves: [] };
    const base = baseStep(state.n);
    // 小花和十字没有要背的公式，转成什么样都从眼前重新算
    if (now > this.step || (now < this.step && now >= base && this.step < base + 2)) {
      this.step = now;
      this.safe = [fresh];
    } else if (now === this.step && !(state.n === 2 && now === 2 && remaining(state, 2) > this.left))
      // 二阶没有中心，底层拼到一半时认不出散没散，用拼好的块数来判断
      this.safe = [...this.safe.slice(state.n === 5 ? -20 : state.n === 4 ? -9 : state.n === 2 ? -30 : -5), fresh];
    // 公式转到一半时，拼好的块数可能碰巧更多。整条做完以后，以眼前的样子为准
    else if (state.n === 2 && now === 2 && this.safe.some((s) => this.finished(s))) this.safe = [fresh];
  }

  /** 从那一刻的提示开始，刚好整条做完 */
  private finished({ state, moves }: Safe) {
    const h = nextHint(state, this.fullFlower);
    // 末尾多放一步，用来分清是做完了还是对不上
    return !h.done && followAll([...h.tokens, "x"], moves, state.n)?.cursor === h.tokens.length;
  }

  /** 接下来该怎么转。已经在做公式就接着做，认不出在做什么时返回 null */
  plan(): Plan | null {
    const n = this.last.state.n, part = this.step - baseStep(n);
    const fromHint = ({ state, moves }: Safe): Plan | null => {
      const h = nextHint(state, this.fullFlower);
      const at = h.done ? null : followAll(h.tokens, moves, n);
      return h.done || !at ? null : { ...at, focus: h.focus, title: h.title, why: part < 0 || part >= 3 ? h.why : null, lesson: h.lesson };
    };
    const fromAlg = ({ moves }: Safe): Plan | null => {
      for (const alg of moves.length ? stageAlgs(this.step, n) : []) {
        const at = followAll(tokenize(alg), moves, n);
        if (at) return { ...at, focus: [], title: () => t("你正在做这条公式，接着做完就行。"), why: null, lesson: alg === ALG_4.flip || alg === ALG_4.swap ? "4x4/parity" : alg === ALG_5.parity ? "5x5/parity" : undefined };
      }
      return null;
    };
    const first = (list: Safe[], f: (s: Safe) => Plan | null) => list.reduce<Plan | null>((found, s) => found ?? f(s), null);
    // 右手公式做到一半时底层可能看着完好，所以先认公式，再从眼前重新算
    return part === 2
      ? first(this.safe.slice(0, -1), fromHint) ?? first(this.safe, fromAlg) ?? fromHint(this.last)
      : first(this.safe, fromHint) ?? first(this.safe, fromAlg);
  }

  /** 已经退回到最近一次完好的时候 */
  rolledBack() {
    this.safe = [{ state: this.last.state, moves: [] }];
  }
}

const MID = msg("中间那层");
const LAYERS = [[msg("左层"), MID, msg("右层")], [msg("底层"), MID, msg("顶层")], [msg("后层"), MID, msg("前层")]];
/** 四阶以上分得更细：外面两层一起转，或者只转里面一层 */
const WIDE = [[msg("左边两层"), msg("右边两层")], [msg("下面两层"), msg("上面两层")], [msg("后面两层"), msg("前面两层")]];
const INNER = [[msg("左数第二层"), msg("右数第二层")], [msg("下数第二层"), msg("上数第二层")], [msg("后数第二层"), msg("前数第二层")]];
function layerName(m: Move, n: number) {
  if (isRotation(m, n)) return t("整个魔方");
  const high = m.from + m.to >= n ? 1 : 0;
  if (m.to > m.from) return t(WIDE[m.axis][high]);
  if (n > 3 && m.from > 0 && m.to < n - 1 && m.from * 2 !== n - 1) return t(INNER[m.axis][high]);
  return t(LAYERS[m.axis][m.from === 0 ? 0 : m.from === n - 1 ? 2 : 1]);
}

/** 该转 want，却转了 got：说清楚错在哪 */
export function explainTurn(want: Move, got: Move, key: string, n: number): string {
  const layer = layerName(want, n);
  if (want.axis !== got.axis || want.from !== got.from || want.to !== got.to) return isRotation(want, n)
    ? t("这一步要把整个魔方转过来，刚才只转了{got}。请点下面的 {key} 键。", { got: layerName(got, n), key })
    : t("刚才转的是{got}，这一步要转{layer}。", { got: layerName(got, n), layer });
  return Math.abs(got.turns % 4) === 2 ? t("转多了，{layer}只要转一下。", { layer }) : t("{layer}没错，方向反了。", { layer });
}
