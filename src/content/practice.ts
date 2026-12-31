import { CubeState, F, R, U, WHITE, pieceKind, type Cubie } from "../core/cube";
import { nextHint, remaining, stepsFor } from "../core/coach";
import { ALG_4 } from "../core/coach4";
import { ALG_5 } from "../core/coach5";
import { moveToToken, parseAlg } from "../core/notation";
import { scramble } from "../core/scramble";

/** 学习时统一的拿法：黄上、白下、绿前、橙右 */
export const learnHold = (n = 3) => new CubeState(n).applyAll(parseAlg("z2", n));

/** 四阶和五阶出题的起点。直接打乱要从头拼起，太慢，所以只打乱这一步要练的部分 */
function startBig(n: number, stage: number, parity: boolean, random: () => number): CubeState {
  const s = learnHold(n), run = (alg: string) => s.applyAll(parseAlg(alg, n));
  /** 只转外层，中心和棱组都不会散 */
  const outer = (count: number) => scramble(3, random).slice(0, count).map((m) => moveToToken(m, 3)).filter((x) => /^[RLUDFB]/.test(x)).join(" ");
  if (stage === 0) return s.applyAll(scramble(n, random));
  if (stage === 1 && !parity) for (let i = 0; i < 16; i++) run(`${outer(3)} ${ALG_4.pair}`);
  else {
    if (parity) run(n === 5 ? ALG_5.parity : stage === 6 ? ALG_4.flip : ALG_4.swap);
    run(outer(99));
  }
  return s;
}

/** 随机打乱后由教练拼到第 stage 步（三阶的编号），留下 left 块给学习者完成 */
export function practiceState(stage: number, left: number, random: () => number = Math.random, n = 3, parity = false): CubeState {
  for (let attempt = 0; attempt < 500; attempt++) {
    const s = n > 3 ? startBig(n, stage, parity, random) : learnHold(n).applyAll(scramble(n, random));
    for (let i = 0; i < (n > 3 ? 80 : 40); i++) {
      const h = nextHint(s, stage === 0);
      if (h.done || stepsFor(n)[h.stage] > stage) break;
      if (n > 3) { if (h.stage === stage && (parity ? h.lesson : remaining(s, stage) === left)) return s; }
      // 二阶要先有一个白角朝下当基准，才轮到学习者
      else if (stepsFor(n)[h.stage] === stage && !/^[xz]/.test(h.tokens[0]) && remaining(s, stage) === left) return s;
      s.applyAll(parseAlg(h.tokens.join(" "), n));
    }
  }
  throw new Error("出题失败");
}

/** 记号练习：相邻两步不重复同一层 */
export function randomTokens(count: number, random: () => number = Math.random): string[] {
  const out: string[] = [];
  while (out.length < count) {
    const face = "RLUDFB"[Math.floor(random() * 6)];
    if (out.at(-1)?.[0] === face) continue;
    out.push(face + ["", "'", "2"][Math.floor(random() * 3)]);
  }
  return out;
}

export interface TapTarget { kind: number; color?: number }
export const tapMatches = (s: CubeState, q: Cubie, t: TapTarget) =>
  pieceKind(s.n, q.home) === t.kind && (t.color === undefined || s.stickers(q).some((x) => x.color === t.color));

/** 从默认视角看得见的小块里挑一个来出题 */
export function randomTap(s: CubeState, kind: number, random: () => number = Math.random): TapTarget {
  const seen = s.cubies.filter((q) => pieceKind(3, q.home) === kind)
    .flatMap((q) => s.stickers(q).filter((t) => [R, U, F].includes(t.face)).map((t) => t.color));
  return { kind, color: seen[Math.floor(random() * seen.length)] ?? WHITE };
}
