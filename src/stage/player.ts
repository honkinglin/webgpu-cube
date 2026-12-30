import { invertMove, type CubeState, type Move } from "../core/cube";
import { parseAlg, tokenize } from "../core/notation";
import type { Demo } from "../content/courses";
import { demoStart } from "../content/demo";
import type { Stage } from "./stage";
import { Store } from "./store";

const SPEEDS = { slow: 900, normal: 520, fast: 260 } as const;
export type Speed = keyof typeof SPEEDS;

/** 公式播放器：逐步、连播、拖回任意一步 */
export class Player extends Store {
  key = "";
  title = "";
  tokens: string[] = [];
  index = 0;
  playing = false;
  speed: Speed = "normal";

  private demo: Demo | null = null;
  private moves: Move[] = [];
  private states: CubeState[] = [];
  private stage: Stage | null = null;
  /** 每次换演示或暂停都 +1，让旧的播放循环自行退出 */
  private run = 0;

  attach(stage: Stage) {
    this.stage = stage;
    stage.onMove = null;
  }
  detach() {
    this.run++;
    this.playing = false;
    this.stage?.flush();
    this.stage = null;
    this.key = "";
  }

  open(key: string, title: string, demo: Demo, autoplay = false) {
    this.key = key;
    this.title = title;
    this.demo = demo;
    this.tokens = tokenize(demo.alg);
    this.moves = parseAlg(demo.alg, demo.order);
    this.states = [demoStart(demo)];
    for (const m of this.moves) this.states.push(this.states.at(-1)!.clone().apply(m));
    this.seek(0);
    if (autoplay) void this.play();
  }

  seek(index: number) {
    this.run++;
    this.playing = false;
    this.index = Math.max(0, Math.min(this.moves.length, index));
    if (this.demo) this.stage?.load(this.states[this.index].clone(), { mask: this.demo.mask, interactive: false });
    this.emit();
  }

  setSpeed(speed: Speed) { this.speed = speed; this.emit(); }

  async play() {
    if (this.playing || !this.stage) return;
    if (this.index >= this.moves.length) this.seek(0);
    const run = ++this.run;
    this.playing = true;
    this.emit();
    await new Promise((r) => setTimeout(r, 250));
    while (run === this.run && this.index < this.moves.length) {
      const ms = SPEEDS[this.speed];
      await this.advance(1, ms * 0.72);
      if (run !== this.run) return;
      await new Promise((r) => setTimeout(r, ms * 0.28));
    }
    if (run === this.run) { this.playing = false; this.emit(); }
  }

  pause() { this.run++; this.playing = false; this.emit(); }

  step(dir: 1 | -1) {
    if (this.playing) this.pause();
    void this.advance(dir, 300);
  }

  private async advance(dir: 1 | -1, duration: number) {
    const move = dir > 0 ? this.moves[this.index] : this.moves[this.index - 1];
    if (!move || !this.stage) return;
    this.index += dir;
    this.emit();
    await this.stage.turn(dir > 0 ? { ...move } : invertMove(move), duration);
  }
}
