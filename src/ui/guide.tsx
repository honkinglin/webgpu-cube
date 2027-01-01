import { t } from "../i18n/t";
import { useEffect, useRef } from "preact/hooks";
import { ALL_LESSONS, COURSES } from "../content/courses";
import { describeToken } from "../core/notation";
import type { Guide } from "../stage/guide";
import { useStore } from "../stage/store";
import { turnKey } from "./drill";
import { Keypad } from "./play";
import { progress } from "./progress";
import { Rich, Tokens } from "./text";

/** 魔方下方：要转的公式和按键 */
export function GuideDeck({ guide }: { guide: Guide }) {
  useStore(guide);
  const s = guide.step;
  if (!s) return null;
  const secret = s.kind === "practice" && !guide.hinting && ["solve", "case"].includes(s.rounds[guide.round].type);
  const tokens = secret || s.kind === "quiz" ? [] : guide.tokens;
  const token = tokens[guide.cursor];
  return (
    <div class="deck-bottom guide-deck">
      {tokens.length > 0 && (
        <div class="guide-tokens">
          <Tokens tokens={tokens} index={guide.cursor} />
          {s.kind !== "show" && token && !guide.done && <p class="now-text"><b>{token}</b> {(s.kind === "turn" && s.notes?.length === tokens.length && t(s.notes[guide.cursor])) || describeToken(token)}</p>}
        </div>
      )}
      {guide.turning && <Keypad session={guide} />}
    </div>
  );
}

const leftText = (stage: number, n: number, order: number): string =>
  n < 0 ? t("这次有四阶才会遇到的情况，先认一认是哪一种。")
  : order > 3 ? (stage === 0 ? t("还差 {n} 个中心。", { n }) : stage === 1 ? t("还差 {n} 组棱。", { n }) : leftText(stage - 2, n, 3))
  : stage < 4 ? t("还差 {n} 块。", { n }) : n ? t("公式还要做 {n} 遍。", { n }) : t("只差把顶层转正。");

const doneLabel = (id: string) => ALL_LESSONS.findIndex((l) => l.lesson.id === id);

/** 转对、转错的说明。窄屏上可能被底部按钮挡住，出现时滚到看得见的位置 */
export function Message({ message }: { message: { good: boolean; text: () => string } | null }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => { if (message) el.current?.scrollIntoView({ block: "nearest" }); }, [message]);
  return (
    <div class="guide-message" aria-live="polite" ref={el}>
      {message && <p class={message.good ? "good" : "bad"}><Rich>{message.text()}</Rich></p>}
    </div>
  );
}

/** 有毕业关的课程，和它们的最后一课 */
export const GRADUATE: Record<string, string> = { "2x2": "2x2/top-corners", "3x3": "3x3/top-edges", "4x4": "4x4/parity", "5x5": "5x5/parity" };
/** 学完这一课，接着去随机练习的哪一组 */
export const DRILL_AFTER: Record<string, string> = { "cfop/f2l": "f2l/basic", "cfop/oll": "oll/two", "cfop/pll": "pll/two" };
/** 课程列表末尾的毕业关入口 */
export const GraduateLink = ({ order }: { order: number }) =>
  <a class="graduate" href={`#/graduate/${order}`}>{t("毕业关：自己复原一颗 {n} 阶", { n: order })}</a>;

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
          {c.id in GRADUATE && <GraduateLink order={c.order} />}
        </section>
      ))}
    </details>
  );
}

function Finish({ guide }: { guide: Guide }) {
  const next = ALL_LESSONS[doneLabel(guide.id) + 1];
  const learned = progress.has(guide.id);
  if (learned && Object.values(GRADUATE).includes(guide.id)) return (
    <>
      <h1>{guide.order === 5 ? t("五阶的课全学完了") : guide.order === 3 ? t("三阶的课全学完了") : guide.order === 4 ? t("四阶的课全学完了") : t("二阶的课全学完了")}</h1>
      <p>{t("最后一关：给你一颗完整打乱的魔方，从头到尾自己拼一次。卡住了可以求助，教练会告诉你下一步。")}</p>
      <div class="guide-nav">
        <a class="button" href={`#/graduate/${guide.order}`}>{t("去毕业关")}</a>
        {guide.order !== 3 && next && <a class="button quiet" href={`#/learn/${next.lesson.id}`}>{t("下一课：{title}", { title: t(next.lesson.title) })}</a>}
        <a class="button quiet" href="#/solve">{t("复原手上的魔方")}</a>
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
        {learned && guide.id in DRILL_AFTER && <a class="button quiet" href={`#/drill/${DRILL_AFTER[guide.id]}`}>{t("随机练习这几种")}</a>}
        {learned && guide.id === "cfop/pll" && <a class="button quiet" href="#/drill/top">{t("把顶层连起来练")}</a>}
        {learned && guide.id === "cfop/overview" && <a class="button quiet" href="#/drill/cross">{t("随机练底层十字")}</a>}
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
      const token = turnKey(e, guide);
      if (!token) return;
      e.preventDefault();
      guide.input(token);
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
                  : round.type === "case" ? <>{guide.round === 0 ? t("先跟着箭头做。") : t("这次自己来，卡住了就看提示。")} {guide.caseGoal}</>
                  : guide.midway && !guide.hinting ? t("公式做到一半，前面拼好的会暂时散开。别停，把它做完。")
                  : <>{guide.round === 0 ? t("先跟着箭头做。") : t("这次自己来，卡住了就看提示。")} {leftText(round.stage, guide.left, guide.order)}</>}</p>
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
          <Message message={guide.message} />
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
