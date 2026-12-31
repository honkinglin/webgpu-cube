import { CubeState } from "./cube";
import { parseAlg, tokenize } from "./notation";

/** 写在链接里的一次成绩：阶数、打乱、用时，以及有没有用教练 */
export interface Challenge { order: number; alg: string; ms: number; help: 0 | 1 | 2 }

const HELP = ["", "h", "d"];
/** 比一天还久的不是正常成绩 */
const LONGEST = 86_400_00;

/**
 * 写成 3/U.R-.F2/8345h：撇号换成减号，步与步之间用点，用时以百分之一秒计。
 * 只用聊天软件不会截断的字符，结尾总是字母或数字。
 */
export const encodeChallenge = (c: Challenge) =>
  `${c.order}/${tokenize(c.alg).join(".").replaceAll("'", "-")}/${Math.max(1, Math.min(LONGEST, Math.floor(c.ms / 10)))}${HELP[c.help]}`;

/** 链接可能被截断或改过，看不懂时返回 null */
export function decodeChallenge(text: string): Challenge | null {
  if (text.length > 1000) return null;
  const m = /^([2-9]|10)\/((?:\w+-?\.)*\w+-?)\/(\d{1,7})([hd]?)$/.exec(text);
  if (!m) return null;
  const order = Number(m[1]), tokens = m[2].replaceAll("-", "'").split("."), cs = Number(m[3]);
  if (cs < 1 || cs > LONGEST || tokens.length > 200) return null;
  try {
    const alg = tokens.join(" ");
    if (new CubeState(order).applyAll(parseAlg(alg, order)).isSolved()) return null;
    return { order, alg, ms: cs * 10, help: HELP.indexOf(m[4]) as Challenge["help"] };
  } catch { return null; }
}
