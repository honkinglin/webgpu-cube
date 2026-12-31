import { useEffect } from "preact/hooks";
import { describeToken } from "../core/notation";
import { t } from "../i18n/t";
import { CROSS_LEVELS, type CrossDrill } from "../stage/cross";
import { useStore } from "../stage/store";
import { Clock, SetTabs, turnKey } from "./drill";
import { Message } from "./guide";
import { Keypad } from "./play";
import { AlgText, Tokens, formatTime, sayTime } from "./text";

export function CrossDeck({ cross }: { cross: CrossDrill }) {
  useStore(cross);
  const { tokens, cursor, phase } = cross, token = tokens?.[cursor];
  return (
    <div class="deck-bottom guide-deck">
      <div class="guide-tokens drill-top">
        {tokens && token
          ? <><Tokens tokens={tokens} index={cursor} /><p class="now-text"><b>{token}</b> {describeToken(token)}</p></>
          : <><Clock drill={cross} /><p class="now-text">{phase === "ready" ? t("先想好再转，转第一下开始计时") : t("{n} 步", { n: cross.steps })}</p></>}
      </div>
      <Keypad session={cross} />
    </div>
  );
}

function Status({ cross }: { cross: CrossDrill }) {
  const { phase, tokens, best, steps, helped, shortest } = cross;
  if (phase === "done") return (
    <div class="tip drill-done">
      <p><strong>{helped ? t("十字拼好了。") : steps <= best ? t("{n} 步，已经是最短的了！", { n: steps }) : t("你转了 {n} 步，最短 {m} 步。", { n: steps, m: best })}</strong> {t("用时 {time}。", { time: sayTime(cross.time) })}</p>
      {(helped || steps > best) && <><p>{t("一种最短做法：")}</p><AlgText alg={shortest.join(" ")} /></>}
      {cross.replay && <p>{t("同一题重做，不记成绩。")}</p>}
    </div>
  );
  if (tokens) return <p class="tip">{t("跟着箭头走，留意每条白棱是怎么到底面的。")}</p>;
  return (
    <>
      <p>{t("白色中心在底下。把四条白棱送到底面，侧面的颜色也要和中心对上。")}</p>
      <p><strong>{t("这一题最短 {n} 步。", { n: best })}</strong></p>
    </>
  );
}

export function CrossPanel({ cross }: { cross: CrossDrill }) {
  useStore(cross);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === " " && !e.repeat && !(e.target as Element).closest?.("a, button, summary")) {
        e.preventDefault();
        if (cross.phase === "done") cross.next();
        return;
      }
      const token = turnKey(e, {});
      if (!token) return;
      e.preventDefault();
      cross.input(token);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [cross]);
  const { phase, tokens, stats } = cross, done = phase === "done";
  const more = (n: number) => t("{n} 步", { n: n.toFixed(1) });
  return (
    <div class="panel-body guide drill">
      <div class="scan-head">
        <h1>{t("公式练习")}</h1>
        <SetTabs current="cross" />
      </div>
      <div class="guide-body">
        <Status cross={cross} />
        <Message message={cross.message} />
      </div>
      <div class="guide-nav">
        {done
          ? <button key="next" type="button" class="button" onClick={() => cross.next()}>{t("下一个")}</button>
          : <button key="hint" type="button" class="button" disabled={!!tokens || cross.busy} onClick={() => cross.hint()}>{tokens ? t("跟着箭头转") : t("给我提示")}</button>}
        {done
          ? <button key="show" type="button" class="button quiet" onClick={() => cross.again(true)}>{t("跟着最短做法转")}</button>
          : <button key="again" type="button" class="button quiet" disabled={phase === "ready"} onClick={() => cross.again()}>{t("重来")}</button>}
      </div>
      <button type="button" class="link top-skip" onClick={() => cross.peek()}>{cross.peeking ? t("转回正面") : t("看看底下")}</button>
      <section class="panel-block">
        <h2>{t("练多难的")}</h2>
        <nav class="drill-groups" aria-label={t("练多难的")}>
          {CROSS_LEVELS.map((l) => <a key={l.id} href={`#/drill/cross/${l.id}`} aria-current={l === cross.level ? "page" : undefined}>{t(l.name)}</a>)}
        </nav>
        <p class="note">{t("任何打乱最多 8 步就能拼好十字。同一层连着转算一步，半圈也算一步。")}</p>
      </section>
      {stats.n > 0 && <section class="panel-block">
        <h2>{t("十字成绩")}</h2>
        <dl class="stats">
          <div><dt>{t("平均多转")}</dt><dd>{more(stats.extra.now!)}</dd></div>
          <div><dt>{t("五次平均")}</dt><dd>{formatTime(stats.ms.now!)}</dd></div>
          <div><dt>{t("做到最短")}</dt><dd>{t("{a}/{b} 次", { a: stats.perfect, b: stats.n })}</dd></div>
        </dl>
        {stats.extra.before !== null && <p class="note">{t("再往前五次，平均多转 {n} 步，用时 {time}。", { n: stats.extra.before.toFixed(1), time: sayTime(stats.ms.before!) })}</p>}
        <p class="note">{t("平均只看最近五次没看提示的。成绩只存在这个浏览器里。")}</p>
      </section>}
      <p class="note wide-only">{t("键盘可以直接转，按住 Shift 反向。空格出下一个。")}</p>
    </div>
  );
}
