import { t } from "../i18n/t";
import { useEffect } from "preact/hooks";
import { ALL_LESSONS, COURSES } from "../content/courses";
import { describeToken } from "../core/notation";
import type { Guide } from "../stage/guide";
import { useStore } from "../stage/store";
import { Keypad } from "./play";
import { progress } from "./progress";
import { Rich, Tokens } from "./text";

/** 魔方下方：要转的公式和按键 */
export function GuideDeck({ guide }: { guide: Guide }) {
  useStore(guide);
  const s = guide.step;
  if (!s) return null;
  const secret = s.kind === "practice" && !guide.hinting && s.rounds[guide.round].type === "solve";
  const tokens = secret || s.kind === "quiz" ? [] : guide.tokens;
  const token = tokens[guide.cursor];
  return (
    <div class="deck-bottom guide-deck">
      {tokens.length > 0 && (
        <div class="guide-tokens">
          <Tokens tokens={tokens} index={guide.cursor} />
          {s.kind !== "show" && token && !guide.done && <p class="now-text"><b>{token}</b> {(s.kind === "turn" && s.notes && t(s.notes[guide.cursor])) || describeToken(token)}</p>}
        </div>
      )}
      {guide.turning && <Keypad session={guide} />}
    </div>
  );
}

const leftText = (stage: number, n: number) =>
  stage < 4 ? t("还差 {n} 块。", { n }) : n ? t("公式还要做 {n} 遍。", { n }) : t("只差把顶层转正。");

const doneLabel = (id: string) => ALL_LESSONS.findIndex((l) => l.lesson.id === id);

function Catalog({ id }: { id: string }) {
  useStore(progress);
  return (
    <details class="catalog">
      <summary>{t("全部课程")}</summary>
      {COURSES.map((c) => (
        <section key={c.id}>
          <h3>{t(c.name)}</h3>
          <ol class="lesson-nav">
            {c.lessons.map((l, i) => (
              <li key={l.id}>
                <a href={`#/learn/${l.id}`} class={progress.has(l.id) ? "learned" : ""} aria-current={l.id === id ? "step" : undefined}>
                  <span class="num">{i + 1}</span><span>{t(l.title)}</span>
                </a>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </details>
  );
}

function Finish({ guide }: { guide: Guide }) {
  const next = ALL_LESSONS[doneLabel(guide.id) + 1];
  const learned = progress.has(guide.id);
  if (learned && guide.id === "3x3/top-edges") return (
    <>
      <h1>{t("你会复原三阶魔方了")}</h1>
      <p>{t("八步全学完了。现在找一颗打乱的魔方，从头到尾自己拼一次，卡住时教练会告诉你下一步。")}</p>
      <div class="guide-nav">
        <a class="button" href="#/solve">{t("复原手上的魔方")}</a>
        <a class="button quiet" href="#/play">{t("在线拧一颗")}</a>
        <button type="button" class="button quiet" onClick={() => guide.go(0)}>{t("从头再看一遍")}</button>
      </div>
    </>
  );
  return (
    <>
      <h1>{learned ? t("这一课学会了") : t("还差最后的练习")}</h1>
      <p>{learned ? t("进度魔方上多了一张贴纸。隔一天再来练一次，会记得更牢。") : t("亲手做完三轮练习，这一课才算过关。")}</p>
      <div class="guide-nav">
        {learned && next && <a class="button" href={`#/learn/${next.lesson.id}`}>{t("下一课：{title}", { title: t(next.lesson.title) })}</a>}
        {!learned && <button type="button" class="button" onClick={() => guide.go(guide.steps.length - 1)}>{t("去练习")}</button>}
        <button type="button" class="button quiet" onClick={() => guide.go(0)}>{t("从头再看一遍")}</button>
      </div>
    </>
  );
}

export function GuidePanel({ id, guide }: { id: string; guide: Guide }) {
  useStore(guide);
  useStore(progress);
  const at = doneLabel(id);
  const { course, lesson } = ALL_LESSONS[at];
  const no = course.lessons.indexOf(lesson) + 1;

  useEffect(() => guide.open(id, progress.has(id)), [id]);
  useEffect(() => { if (guide.passed) progress.mark(guide.id, true); }, [guide.passed]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.metaKey || e.ctrlKey || e.repeat || e.key.length !== 1) return;
      const k = e.key.toLowerCase(), prime = e.shiftKey ? "'" : "";
      if ("rludfb".includes(k)) guide.input(k.toUpperCase() + prime);
      else if ("xyz".includes(k)) guide.input(k + prime);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [guide]);

  if (guide.id !== id) return null;
  const s = guide.step;
  const total = guide.steps.length;
  const practice = s?.kind === "practice" ? s : null;
  const round = practice?.rounds[guide.round];
  const moreRounds = !!practice && guide.round < practice.rounds.length - 1;
  const canHint = !guide.done && !guide.hinting && (round ? round.type !== "tap" : s?.kind === "turn" && s.arrows === false);

  return (
    <div class="panel-body guide">
      <header class="guide-head">
        <p class="note">{t("{course}第 {n} 课：{title}", { course: t(course.name), n: no, title: t(lesson.title) })}</p>
        <div class="pips" role="progressbar" aria-label={t("本课进度")} aria-valuemin={0} aria-valuemax={total} aria-valuenow={guide.at}>
          {guide.steps.map((_, i) => <span key={i} class={i < guide.at ? "past" : i === guide.at ? "here" : ""} />)}
        </div>
      </header>
      <div class="guide-body" key={`${id}-${guide.at}-${guide.round}`}>
        {!s ? <Finish guide={guide} /> : (
          <>
            <h1 class="guide-title"><Rich>{t(s.title)}</Rich></h1>
            {s.text && <p><Rich>{t(s.text)}</Rich></p>}
            {practice && round && (
              <>
                <ol class="rounds">
                  {practice.rounds.map((_, i) => <li key={i} class={i < guide.round || (i === guide.round && guide.done) ? "past" : i === guide.round ? "here" : ""}>{t("第 {n} 轮", { n: i + 1 })}</li>)}
                </ol>
                <p>{round.type === "tap" ? guide.tapText
                  : round.type === "tokens" ? t("按顺序转出魔方下面这几步。")
                  : round.type === "repeat" ? t("不看箭头，右手公式连做遍数：{n}。", { n: round.times })
                  : guide.done ? t("拼好了。")
                  : guide.midway && !guide.hinting ? t("公式做到一半，前面拼好的会暂时散开。别停，把它做完。")
                  : <>{guide.round === 0 ? t("先跟着箭头做。") : t("这次自己来，卡住了就看提示。")} {leftText(round.stage, guide.left)}</>}</p>
                {guide.hinting && guide.hintText && !guide.done && <p class="tip">{guide.hintText()}{guide.hintWhy && <><br />{guide.hintWhy()}</>}</p>}
              </>
            )}
            {s.kind === "quiz" && (
              <div class="options">
                {s.options.map((o, i) => (
                  <button type="button" key={i} disabled={guide.busy || guide.done} onClick={() => void guide.choose(i)}
                    class={i !== guide.picked ? "option" : i === s.answer ? "option good" : "option bad"}><Rich>{t(o.text)}</Rich></button>
                ))}
              </div>
            )}
          </>
        )}
      </div>
      {s && (
        <>
          <div class="guide-message" aria-live="polite">
            {guide.message && <p class={guide.message.good ? "good" : "bad"}><Rich>{guide.message.text()}</Rich></p>}
          </div>
          {!guide.done && (guide.turning || canHint) && (
            <div class="row">
              {canHint && <button type="button" class="button small quiet" disabled={guide.busy} onClick={() => guide.askHint()}>{t("给我提示")}</button>}
              {!canHint && <button type="button" class="button small quiet" disabled={guide.busy} onClick={() => guide.help()}>{t("帮我转这一步")}</button>}
              <button type="button" class="link" onClick={() => guide.restart()}>{t("重来")}</button>
            </div>
          )}
          <div class="guide-nav">
            {guide.done && moreRounds
              ? <button type="button" class="button" onClick={() => guide.nextRound()}>{t("下一轮")}</button>
              : guide.done
                ? <button type="button" class="button" onClick={() => guide.go(guide.at + 1)}>{practice ? t("完成这一课") : t("下一步")}</button>
                : <button type="button" class="button quiet" onClick={() => guide.go(guide.at + 1)}>{t("跳过")}</button>}
            {guide.at > 0 && <button type="button" class="button quiet" onClick={() => guide.go(guide.at - 1)}>{t("上一步")}</button>}
          </div>
        </>
      )}
      <footer class="guide-foot">
        <Catalog id={id} />
        <a class="link" href={`#/learn/${id}/text`}>{t("看图文版")}</a>
      </footer>
    </div>
  );
}
