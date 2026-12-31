import { shiftDay } from "./daily";

/**
 * n 做过几次，streak 连续几次没看提示，best 没看提示时的最快用时。
 * 记住以后才有 level 和 due：第几档间隔，哪一天该复习。
 */
export interface Skill { n: number; streak: number; best?: number; level?: number; due?: string }
/** 连续这么多次不看提示做对，就算记住了 */
export const MASTERED = 3;
/** 记住以后隔几天再考。每次按时做对就换到下一档 */
export const INTERVALS = [1, 3, 7, 14, 30];

export const isKnown = (s: Skill) => s.streak >= MASTERED;
/** 该复习了。没有安排过日子的是这个功能上线前记住的，也先考一次 */
export const isDue = (s: Skill, today: string) => isKnown(s) && (!s.due || s.due <= today);

/** 做完一次之后的记录 */
export function practiced(s: Skill, helped: boolean, ms: number, today: string): Skill {
  // 看了提示就是忘了，回到正在学
  if (helped) return { n: s.n + 1, streak: 0, ...(s.best === undefined ? {} : { best: s.best }) };
  const next: Skill = { ...s, n: s.n + 1, streak: s.streak + 1, best: Math.min(s.best ?? Infinity, ms) };
  // 没到日子多练几次，不会把下次复习往后推
  if (isKnown(next) && (!isKnown(s) || isDue(s, today))) {
    next.level = Math.min((s.level ?? -1) + 1, INTERVALS.length - 1);
    next.due = shiftDay(today, INTERVALS[next.level]);
  }
  return next;
}
