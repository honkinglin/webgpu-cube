import { useEffect, useRef, useState } from "preact/hooks";
import { CubeState } from "../core/cube";
import { describeToken } from "../core/notation";
import { t } from "../i18n/t";
import { EXAM_ORDERS, examRecord, type Exam } from "../stage/exam";
import { useStore } from "../stage/store";
import { CardButton } from "./card";
import { graduateLink } from "./share";
import { Message } from "./guide";
import { Keypad } from "./play";
import { Confetti } from "./result";
import { Tokens } from "./text";

export function ExamDeck({ exam }: { exam: Exam }) {
  useStore(exam);
  const done = exam.phase === "done";
  const [party, setParty] = useState(false);
  // 只在刚刚复原的一刻庆祝，切换页面回来不会重复
  const was = useRef(done);
  useEffect(() => {
    if (done && !was.current) setParty(true);
    if (!done) setParty(false);
    was.current = done;
  }, [done]);
  const { plan } = exam, token = plan?.tokens[plan.cursor];
  return (
    <>
      {party && <Confetti />}
      <div class="deck-bottom guide-deck">
        {plan && token && (
          <div class="guide-tokens">
            <Tokens tokens={plan.tokens} index={plan.cursor} />
            <p class="now-text"><b>{token}</b> {describeToken(token)}</p>
          </div>
        )}
        {exam.phase === "running" && <Keypad session={exam} />}
      </div>
    </>
  );
}

function Orders({ exam }: { exam: Exam }) {
  return (
    <div class="tray" role="group" aria-label={t("魔方阶数")}>
      {EXAM_ORDERS.map((n) => <a key={n} href={`#/graduate/${n}`} aria-current={n === exam.order ? "page" : undefined}>{t("{n} 阶", { n })}</a>)}
    </div>
  );
}

function Intro({ exam }: { exam: Exam }) {
  const last = examRecord(exam.order);
  return (
    <>
      <div class="scan-head"><h1>{t("毕业关")}</h1><Orders exam={exam} /></div>
      <p>{t("给你一颗完整打乱的魔方，从头到尾自己复原。不计时，转错可以撤销，卡住了就叫教练。")}</p>
      <p>{t("复原以后，会告诉你哪一步求助最多，回去补哪一课。")}</p>
      {last !== null && <p class="tip">{last ? t("你已经毕业了，上次求助了 {n} 次。看看这次能不能更少。", { n: last }) : t("你已经毕业了，上次一次都没求助。")}</p>}
      <div class="guide-nav"><button type="button" class="button" onClick={() => void exam.start()}>{t("打乱，开始")}</button></div>
      <p class="note">{t("还没学完也没关系，")}<a class="link" href={`#/learn/${exam.stages[0].lesson}`}>{t("先去上课")}</a></p>
    </>
  );
}

function Running({ exam }: { exam: Exam }) {
  const [asking, setAsking] = useState(false);
  const { plan, at } = exam;
  return (
    <>
      <div class="scan-head"><h1>{t("毕业关")}</h1><span class="note">{t("已求助 {n} 次", { n: exam.helped })}</span></div>
      <ol class="stages">
        {exam.stages.map((s, i) => (
          <li key={s.id} class={i < at ? "done" : i === at ? "now" : ""} aria-current={i === at ? "step" : undefined}><span>{t(s.name)}</span></li>
        ))}
      </ol>
      <div class="guide-body">
        {at < 0 ? <p>{t("正在打乱……")}</p> : plan
          ? <p class="tip">{plan.title()}{plan.why && <><br />{plan.why()}</>}</p>
          : <p>{exam.midway ? t("公式做到一半，前面拼好的会暂时散开。别停，把它做完。") : t("现在做到：{name}。", { name: t(exam.stages[at].name) })}</p>}
      </div>
      <Message message={exam.message} />
      <div class="guide-nav">
        <button type="button" class="button" disabled={exam.busy || !!plan} onClick={() => void exam.help()}>{plan ? t("跟着箭头转") : t("给我提示")}</button>
        <button type="button" class="button quiet" disabled={!exam.canUndo} onClick={() => exam.undo()}>{t("撤销")}</button>
      </div>
      {asking
        ? <div class="row">
            <span class="note">{t("现在的进度会清空，确定吗？")}</span>
            <button type="button" class="button small quiet" onClick={() => { setAsking(false); void exam.start(); }}>{t("重新打乱")}</button>
            <button type="button" class="link" onClick={() => setAsking(false)}>{t("继续拼")}</button>
          </div>
        : <button type="button" class="link exam-again" disabled={exam.busy} onClick={() => setAsking(true)}>{t("换一颗，重新开始")}</button>}
    </>
  );
}

function Done({ exam }: { exam: Exam }) {
  const { rows: stages, helps, helped, weakest, previous } = exam;
  const most = Math.max(...helps);
  const weak = stages[weakest];
  return (
    <>
      <div class="scan-head"><h1>{helped ? t("毕业了") : t("满分毕业")}</h1><Orders exam={exam} /></div>
      <p>{helped ? t("你从打乱到复原走完了全程，一共 {moves} 步，求助 {n} 次。", { moves: exam.moves, n: helped }) : t("你从打乱到复原走完了全程，一共 {moves} 步，一次都没求助。", { moves: exam.moves })}
        {previous !== null && helped < previous && ` ${t("比上次少求助了 {n} 次。", { n: previous - helped })}`}</p>
      {helped > 0 && (
        <>
          <h2>{t("求助最多：{name}", { name: stages.filter((_, i) => helps[i] === most).map((s) => t(s.name)).join(" / ") })}</h2>
          <ul class="helps">
            {stages.map((s, i) => (
              <li key={s.id} class={helps[i] === most ? "most" : undefined}>
                <a href={`#/learn/${s.lesson}`}>{t(s.name)}</a>
                <span class="bar"><i style={{ width: `${(helps[i] / most) * 100}%` }} /></span>
                <b aria-label={t("求助 {n} 次", { n: helps[i] })}>{helps[i]}</b>
              </li>
            ))}
          </ul>
        </>
      )}
      <div class="guide-body"><div class="guide-nav">
        {weak && <a class="button" href={`#/learn/${weak.lesson}`}>{t("再学一遍：{name}", { name: t(weak.name) })}</a>}
        <button type="button" class={weak ? "button quiet" : "button"} onClick={() => void exam.start()}>{t("再来一颗")}</button>
        <CardButton card={{
          title: helped ? t("毕业了") : t("满分毕业"), big: t("{n} 阶", { n: exam.order }),
          facts: [t("{n} 步", { n: exam.moves }), helped ? t("求助 {n} 次", { n: helped }) : t("全靠自己")],
          cube: new CubeState(exam.order), url: graduateLink(exam.order),
          text: t("我自己复原了一颗完整打乱的 {n} 阶魔方，你也来试试？", { n: exam.order }),
          invite: t("扫一扫，来闯毕业关"), dare: t("从打乱到复原，自己拼一次"),
        }} />
        <a class="button quiet" href="#/solve">{t("复原手上的魔方")}</a>
      </div></div>
    </>
  );
}

export function ExamPanel({ exam }: { exam: Exam }) {
  useStore(exam);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if ((e.metaKey || e.ctrlKey) && k === "z") { e.preventDefault(); return exam.undo(); }
      if (e.altKey || e.metaKey || e.ctrlKey || e.repeat || k.length !== 1) return;
      const prime = e.shiftKey ? "'" : "";
      if ("rludfb".includes(k)) exam.input(k.toUpperCase() + prime);
      else if ("xyz".includes(k)) exam.input(k + prime);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [exam]);
  return (
    <div class="panel-body guide exam">
      {exam.phase === "intro" ? <Intro exam={exam} /> : exam.phase === "done" ? <Done exam={exam} /> : <Running exam={exam} />}
    </div>
  );
}
