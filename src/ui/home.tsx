import { CubeState } from "../core/cube";
import { invertMoves } from "../core/notation";
import { scramble } from "../core/scramble";
import { ALL_LESSONS } from "../content/courses";
import type { Stage } from "../stage/stage";
import { useStore } from "../stage/store";
import { ProgressCube, progress } from "./progress";

/** 标题画面的自动表演：慢慢打乱，再原路拧回来 */
export class Attract {
  private stage: Stage | null = null;
  private run = 0;

  attach(stage: Stage) {
    this.stage = stage;
    stage.onMove = null;
    stage.load(new CubeState(3), { interactive: false });
    stage.setSpinning(true);
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) void this.loop(++this.run);
  }
  detach() {
    this.run++;
    this.stage?.setSpinning(false);
    this.stage?.flush();
    this.stage = null;
  }
  private async loop(run: number) {
    const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
    await pause(900);
    while (run === this.run) {
      const moves = scramble(3).slice(0, 9);
      for (const m of [...moves, ...invertMoves(moves)]) {
        if (run !== this.run || !this.stage) return;
        await this.stage.turn(m, 420);
        await pause(260);
      }
      await pause(2200);
    }
  }
}

export function Home() {
  useStore(progress);
  const next = ALL_LESSONS.find((l) => !progress.has(l.lesson.id));
  const started = progress.learned.length > 0;
  return (
    <div class="title">
      <h1>拧一下</h1>
      <p>一颗能在网页里拧的魔方，和一套教会你复原它的教程。</p>
      <nav class="menu" aria-label="开始菜单">
        <a class="button" href={`#/learn/${(next ?? ALL_LESSONS[0]).lesson.id}`}>
          {started ? "继续学习" : "从零开始学"}{started && next && <span>{next.course.name}</span>}
        </a>
        <a class="button quiet" href="#/play">自由练习<span>2 到 10 阶</span></a>
        <a class="button quiet" href="#/algs/f2l">公式图鉴<span>前两层到高阶</span></a>
      </nav>
      {started && <ProgressCube />}
    </div>
  );
}
