import type { Splits } from "../core/splits";
import { Store, readLocal, writeLocal } from "./store";

/** 0 全靠自己，1 看过教练的提示，2 用过教练演示 */
export type Help = 0 | 1 | 2;
export interface Solve {
  /** 完成的时刻，也用来区分每一次 */
  at: number;
  ms: number;
  moves: number;
  /** 打乱，用来再拧一遍 */
  alg: string;
  help: Help;
  /** 是哪一天的每日挑战 */
  day?: string;
  /** 三阶每一步的用时，认不出拼法时没有 */
  splits?: Splits;
}

/** 每阶最多留这么多次，再多浏览器存不下 */
const KEEP = 1000;
/** 用过演示的不算最佳和平均 */
export const counts = (s: Solve) => s.help < 2;
export const fastest = (list: Solve[]) => list.filter(counts).reduce<number | null>((m, s) => (m === null || s.ms < m ? s.ms : m), null);

/** 最近 n 次去掉最快和最慢各一次再平均；不够 n 次时是 null */
export function average(list: Solve[], n: number): number | null {
  const last = list.filter(counts).slice(-n).map((s) => s.ms).sort((a, b) => a - b);
  if (last.length < n) return null;
  return last.slice(1, -1).reduce((a, b) => a + b, 0) / (n - 2);
}

/** 最近五个数的平均，和再往前五个的平均 */
export function trendOf(list: number[]): { now: number | null; before: number | null } {
  const mean = (a: number[], need: number) => (a.length < need ? null : a.reduce((x, y) => x + y, 0) / a.length);
  return { now: mean(list.slice(-5), 1), before: mean(list.slice(-10, -5), 5) };
}

/** 整颗复原里某一步的变化。只比同一种拼法的，用过演示的和跳过的不算 */
export const splitTrend = (list: Solve[], way: Splits["way"], step: number) =>
  trendOf(list.filter(counts).flatMap((s) => { const x = s.splits?.way === way ? s.splits.steps[step] : null; return x ? [x[0] + x[1]] : []; }));

/** 每阶的成绩历史，旧的在前 */
export class Records extends Store {
  private lists: Record<number, Solve[]> = {};
  /** 成绩历史上线前留下的最佳，以及超出数量被挤掉的最佳 */
  private old: Record<string, number> = readLocal("best", {});
  /** 刚删掉的那一次，可以撤回 */
  removed: { order: number; solve: Solve } | null = null;

  constructor() {
    super();
    // 另一个标签页改了成绩，这里重新读
    globalThis.addEventListener?.("storage", (e: StorageEvent) => {
      if (e.key && !/^twist:(solves-|best)/.test(e.key)) return;
      this.lists = {};
      this.old = readLocal("best", {});
      this.emit();
    });
  }

  list(order: number): Solve[] {
    if (!this.lists[order]) {
      const saved = readLocal<Solve[]>(`solves-${order}`, []);
      this.lists[order] = Array.isArray(saved) ? saved : [];
    }
    return this.lists[order];
  }
  oldBest(order: number): number | null { return this.old[order] ?? null; }
  best(order: number): number | null {
    const a = fastest(this.list(order)), b = this.oldBest(order);
    return a === null ? b : b === null ? a : Math.min(a, b);
  }

  private put(order: number, list: Solve[]) {
    const extra = list.slice(0, -KEEP), lost = fastest(extra);
    if (lost !== null && lost < (this.old[order] ?? Infinity)) this.setOld(order, lost);
    this.lists[order] = list.slice(-KEEP);
    writeLocal(`solves-${order}`, this.lists[order]);
    this.emit();
  }
  private setOld(order: number, ms: number | null) {
    const { [order]: _, ...rest } = this.old;
    this.old = ms === null ? rest : { ...rest, [order]: ms };
    writeLocal("best", this.old);
  }

  add(order: number, solve: Solve) {
    this.removed = null;
    this.put(order, [...this.list(order), solve]);
  }
  remove(order: number, solve: Solve) {
    this.removed = { order, solve };
    this.put(order, this.list(order).filter((s) => s.at !== solve.at));
  }
  restore() {
    if (!this.removed) return;
    const { order, solve } = this.removed;
    this.removed = null;
    this.put(order, [...this.list(order), solve].sort((a, b) => a.at - b.at));
  }
  forgetOld(order: number) {
    this.setOld(order, null);
    this.emit();
  }
}
export const records = new Records();
