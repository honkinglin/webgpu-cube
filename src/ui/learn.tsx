import { msg, t } from "../i18n/t";
import { useEffect } from "preact/hooks";
import { ALL_LESSONS, COURSES, type Block, type Lesson } from "../content/courses";
import { F2L, OLL, PLL } from "../content/algs";
import type { Player } from "../stage/player";
import { useStore } from "../stage/store";
import { GUIDES } from "../content/guides";
import { AlgRow } from "./algs";
import { GraduateLink } from "./guide";
import { ProgressCube, progress } from "./progress";
import { AlgText, Rich } from "./text";

const SETS = { oll: OLL, pll: PLL, f2l: F2L };

function BlockView({ block, lesson, player }: { block: Block; lesson: Lesson; player: Player }) {
  switch (block.type) {
    case "text": return <p><Rich>{t(block.text)}</Rich></p>;
    case "tip": return <aside class="tip"><p><Rich>{t(block.text)}</Rich></p></aside>;
    case "steps": return <ol class="steps">{block.items.map((x, i) => <li key={i}><Rich>{t(x)}</Rich></li>)}</ol>;
    case "cases":
      return (
        <ul class="cases">
          {block.items.map((c) => {
            const key = `${lesson.id}/${c.name}`;
            return (
              <li key={key} class={player.key === key ? "case on" : "case"}>
                <h3>{t(c.name)}</h3>
                <p><Rich>{t(c.text)}</Rich></p>
                <AlgText alg={c.demo.alg} />
                <button type="button" class="button small" onClick={() => player.open(key, c.name, c.demo, true)}>{t("看演示")}</button>
              </li>
            );
          })}
        </ul>
      );
    case "algs":
      return <ul class="alg-list">{block.ids.map((id) => {
        const item = SETS[block.set].find((a) => a.id === id)!;
        return <AlgRow key={id} item={item} set={block.set} order={3} player={player} />;
      })}</ul>;
  }
}

/** 一课打开时，先把第一个演示摆到魔方上（不自动播放） */
function openFirst(lesson: Lesson, player: Player) {
  for (const b of lesson.blocks) {
    if (b.type === "cases") return player.open(`${lesson.id}/${b.items[0].name}`, b.items[0].name, b.items[0].demo);
    if (b.type === "algs") {
      const a = SETS[b.set].find((x) => x.id === b.ids[0])!;
      return player.open(a.id, a.name, { order: 3, alg: a.alg });
    }
  }
  player.open(lesson.id, msg("右手公式"), { order: 3, alg: "R U R' U'", fromSolved: true });
}

export function LearnPanel({ id, player }: { id: string; player: Player }) {
  useStore(player);
  useStore(progress);
  const at = Math.max(0, ALL_LESSONS.findIndex((l) => l.lesson.id === id));
  const { course, lesson } = ALL_LESSONS[at];
  const next = ALL_LESSONS[at + 1];
  const done = progress.has(lesson.id);

  useEffect(() => openFirst(lesson, player), [lesson.id]);

  const mark = (on: boolean) => progress.mark(lesson.id, on);

  return (
    <div class="panel-body">
      <ProgressCube />
      <nav class="tabs tray" aria-label={t("课程")}>
        {COURSES.map((c) => (
          <a key={c.id} href={`#/learn/${c.lessons[0].id}`} aria-current={c.id === course.id ? "page" : undefined}>{t(c.name)}</a>
        ))}
      </nav>
      <p class="note">{t(course.intro)}</p>
      <ol class="lesson-nav">
        {course.lessons.map((l, i) => (
          <li key={l.id}>
            <a href={`#/learn/${l.id}`} class={progress.has(l.id) ? "learned" : ""} aria-current={l.id === lesson.id ? "step" : undefined}
              aria-label={t(progress.has(l.id) ? msg("第 {n} 课，{title}，已学会") : msg("第 {n} 课，{title}"), { n: i + 1, title: t(l.title) })}>
              <span class="num">{i + 1}</span><span>{t(l.title)}</span>
            </a>
          </li>
        ))}
      </ol>
      {(course.id === "2x2" || course.id === "3x3") && <GraduateLink order={course.order} />}
      <article class="lesson">
        <h1>{t(lesson.title)}</h1>
        {lesson.id in GUIDES && <a class="button" href={`#/learn/${lesson.id}`}>{t("一步一步跟着学")}</a>}
        <p class="goal"><b>{t("目标：")}</b><Rich>{t(lesson.goal)}</Rich></p>
        {lesson.blocks.map((b, i) => <BlockView key={`${lesson.id}-${i}`} block={b} lesson={lesson} player={player} />)}
        <footer class="row">
          {next
            ? <a class="button" href={`#/learn/${next.lesson.id}`} onClick={() => mark(true)}>{t("学会了，下一课：{title}", { title: t(next.lesson.title) })}</a>
            : <a class="button" href="#/play" onClick={() => mark(true)}>{t("学会了，去练习")}</a>}
          {done && <button type="button" class="link" onClick={() => mark(false)}>{t("标记为没学会")}</button>}
        </footer>
      </article>
    </div>
  );
}
