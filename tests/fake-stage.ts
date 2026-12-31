import type { CubeState, Move } from "../src/core/cube";

/** 不画画面的舞台。默认转动立即生效；hold 为真时先排队，直到 flush */
export class FakeStage {
  state!: CubeState;
  busy = false;
  interactive = false;
  hold = false;
  onMove: ((m: Move) => void) | null = null;
  onTap = null;
  private queue: { m: Move; done: (ok: boolean) => void }[] = [];
  load(state: CubeState) { this.flush(); this.state = state; }
  setFocus() {}
  setArrow() {}
  celebrate() {}
  lookAtFace() {}
  resetView() {}
  flush() { while (this.queue.length) { const { m, done } = this.queue.shift()!; this.commit(m); done(true); } }
  async turn(m: Move) {
    if (this.hold) return new Promise<boolean>((done) => this.queue.push({ m, done }));
    this.commit(m);
    return true;
  }
  private commit(m: Move) { this.state.apply(m); this.onMove?.(m); }
}
