import type { Axis, Move } from "./cube";

/** 本地日期，写成 2026-12-30 */
export const dayOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** 前后第几天。按日历走，不受夏令时影响 */
export function shiftDay(day: string, by: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return dayOf(new Date(y, m - 1, d + by));
}

/**
 * 每日挑战的三阶打乱，只由日期决定，所有人当天拿到的都一样。
 *
 * 上线后不能再改，哪怕只动一行，当天的题就会变。所以不和普通打乱共用代码。
 */
export function dailyScramble(day: string): Move[] {
  let seed = 2166136261;
  for (const c of `twist-daily-1:${day}`) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  // mulberry32：只用整数运算，各种设备结果一致
  const pick = (k: number) => {
    seed = (seed + 0x6d2b79f5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) % k;
  };
  const out: Move[] = [];
  let last = -1;
  while (out.length < 22) {
    const axis = pick(3) as Axis;
    if (axis === last) continue;
    last = axis;
    const layer = pick(2) * 2;
    out.push({ axis, from: layer, to: layer, turns: [1, 2, -1][pick(3)] });
  }
  return out;
}
