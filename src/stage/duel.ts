import { parseAlg } from "../core/notation";
import { decodeChallenge, type Challenge } from "../core/share";
import type { Help, Solve } from "./records";
import { Session } from "./session";
import { readLocal, writeLocal } from "./store";

interface Mine { ms: number; help: Help }

/** 朋友发来的链接：同一个打乱，比谁快 */
export class Duel extends Session {
  /** 链接里的内容，看不懂时是 null */
  friend: Challenge | null = null;
  /** 我在这个链接上最快的一次 */
  mine: Mine | null = null;
  private link = "";

  constructor() { super("duel"); }

  override get sealed() { return !this.scrambled; }

  /** 打开一个链接。和上次是同一个就接着拧，否则重新开始 */
  open(link: string) {
    if (link === this.link) return;
    const stage = this.stage;
    this.detach();
    this.link = link;
    this.friend = decodeChallenge(link);
    this.order = this.friend?.order ?? 3;
    const saved = readLocal<{ link?: string; mine?: Mine | null } | null>("cube-duel", null);
    const same = !!this.friend && saved?.link === link;
    this.mine = (same && saved?.mine) || null;
    // 链接坏了不动存着的进度，也不拿它来显示
    if (this.friend && !same) writeLocal("cube-duel", null);
    this.restore();
    if (!this.canCoach) this.coaching = false;
    if (stage) this.attach(stage);
  }

  override async scramble() {
    if (this.busy || !this.friend) return;
    await super.scramble(parseAlg(this.friend.alg, this.order));
  }

  protected override restore() {
    if (this.friend) return super.restore();
    this.blank();
  }
  protected override save() { if (this.friend) super.save(); }
  protected override extra() { return { link: this.link, mine: this.mine }; }
  protected override onFinish(solve: Solve) {
    if (!this.mine || solve.ms < this.mine.ms) this.mine = { ms: solve.ms, help: solve.help };
  }
}
