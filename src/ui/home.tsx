import { t } from "../i18n/t";
import { CubeState } from "../core/cube";
import { invertMoves } from "../core/notation";
import { scramble } from "../core/scramble";
import { ALL_LESSONS } from "../content/courses";
import type { Daily } from "../stage/daily";
import type { Stage } from "../stage/stage";
import { useStore } from "../stage/store";
import { OfflineNote } from "./offline";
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

export function Home({ daily, due }: { daily: Daily; /** 今天有几条公式要复习 */ due: number }) {
  useStore(progress);
  const next = ALL_LESSONS.find((l) => !progress.has(l.lesson.id));
  const started = progress.learned.length > 0;
  // 学完一门就可以去毕业关，先推荐阶数高的
  const ready = progress.has("5x5/parity") ? 5 : progress.has("4x4/parity") ? 4 : progress.has("3x3/top-edges") ? 3 : progress.has("2x2/top-corners") ? 2 : 0;
  return (
    <div class="title">
      <h1>{t("拧一下")}</h1>
      <p>{t("一颗能在网页里拧的魔方，和一套教会你复原它的教程。")}</p>
      <nav class="menu" aria-label={t("开始菜单")}>
        <a class="button" href={`#/learn/${(next ?? ALL_LESSONS[0]).lesson.id}`}>
          {started ? t("继续学习") : t("从零开始学")}{started && next && <span>{t(next.course.name)}</span>}
        </a>
        {ready > 0 && <a class="button quiet" href={`#/graduate/${ready}`}>{t("毕业关")}<span>{t("{n} 阶", { n: ready })}</span></a>}
        <a class="button quiet" href="#/daily">{t("每日挑战")}<span>{daily.doneToday ? t("今天已完成") : daily.streak ? t("连续 {n} 天", { n: daily.streak }) : t("每天一题")}</span></a>
        <a class="button quiet" href="#/solve">{t("复原手上的魔方")}<span>{t("二阶到五阶")}</span></a>
        <a class="button quiet" href="#/play">{t("自由练习")}<span>{t("2 到 10 阶")}</span></a>
        {/* 图鉴从顶部导航也能进，有要复习的就让出位置，菜单不变长 */}
        {due > 0
          ? <a class="button quiet" href="#/drill/review">{t("复习公式")}<span>{t("今天 {n} 条", { n: due })}</span></a>
          : <a class="button quiet" href="#/algs/f2l">{t("公式图鉴")}<span>{t("前两层到高阶")}</span></a>}
      </nav>
      {started && <ProgressCube />}
      <OfflineNote />
    </div>
  );
}
