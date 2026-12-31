import { dailyScramble, dayOf, shiftDay } from "../core/daily";
import type { Help, Solve } from "./records";
import { Session } from "./session";
import type { Stage } from "./stage";
import { readLocal, writeLocal } from "./store";

export interface DailyResult { ms: number; moves: number; help: Help }

/** 每日挑战：每天一个三阶打乱，第一次复原算当天成绩，之后可以重练 */
export class Daily extends Session {
  /** 眼前这颗魔方是哪一天的题 */
  day = "";
  results: Record<string, DailyResult> = readLocal("daily", {});
  /** 刚刚这次就是当天成绩，不是重练 */
  first = false;

  constructor(private now: () => Date = () => new Date()) {
    super("daily");
    this.open();
  }

  get today() { return dayOf(this.now()); }
  get result(): DailyResult | undefined { return this.results[this.day]; }
  get doneToday() { return this.today in this.results; }
  override get sealed() { return !this.scrambled; }
  /** 连续几天。今天还没拧时，从昨天往回数 */
  get streak() {
    let day = this.doneToday ? this.today : shiftDay(this.today, -1), n = 0;
    for (; day in this.results; day = shiftDay(day, -1)) n++;
    return n;
  }

  /** 换到今天的题。昨天没拧完的不留 */
  private open() {
    this.day = this.today;
    if (readLocal<{ day?: string } | null>("cube-daily", null)?.day !== this.day) writeLocal("cube-daily", null);
    this.first = false;
    this.restore();
  }

  override attach(stage: Stage) {
    if (this.day !== this.today) this.open();
    super.attach(stage);
  }
  /** 页面开着过了零点，回来时换成新的一天。正在拧的让它拧完，算开始那天的 */
  wake() {
    if (this.stage && this.day !== this.today && !this.busy && this.timer !== "running") this.attach(this.stage);
  }

  override async scramble() {
    if (this.busy) return;
    this.wake();
    this.first = false;
    await super.scramble(dailyScramble(this.day));
  }

  protected override extra() { return { day: this.day }; }
  protected override onFinish(solve: Solve) {
    solve.day = this.day;
    this.first = !this.result;
    if (this.first) {
      this.results = { ...this.results, [this.day]: { ms: solve.ms, moves: solve.moves, help: solve.help } };
      writeLocal("daily", this.results);
    }
  }
}
