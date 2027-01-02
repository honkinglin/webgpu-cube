import { useEffect, useMemo } from "preact/hooks";
import { PATTERNS } from "../content/patterns";
import { CubeState } from "../core/cube";
import { describeToken, parseAlg, tokenize } from "../core/notation";
import { t } from "../i18n/t";
import type { PatternRun } from "../stage/pattern";
import { useStore } from "../stage/store";
import { CubeDiagram } from "./diagram";
import { turnKey } from "./drill";
import { Message } from "./guide";
import { Keypad } from "./play";
import { ShareButton, patternLink } from "./share";
import { Tokens } from "./text";

export function PatternDeck({ run }: { run: PatternRun }) {
  useStore(run);
  const { token, tokens, cursor } = run;
  return (
    <div class="deck-bottom guide-deck">
      {token && (
        <div class="guide-tokens">
          <Tokens tokens={tokens} index={cursor} />
          <p class="now-text"><b>{token}</b> {describeToken(token)}</p>
        </div>
      )}
      {!run.sealed && <Keypad session={run} />}
    </div>
  );
}

function Gallery({ run }: { run: PatternRun }) {
  const states = useMemo(() => PATTERNS.map((p) => new CubeState(3).applyAll(parseAlg(p.alg, 3))), []);
  return (
    <ul class="pattern-list">
      {PATTERNS.map((p, i) => (
        <li key={p.id}>
          <a href={`#/patterns/${p.id}`} aria-current={p === run.pattern ? "page" : undefined}>
            <CubeDiagram state={states[i]} />
            <b>{t(p.name)}</b>
            <small>{run.done.includes(p.id) ? t("拧出来过") : t("{n} 步", { n: tokenize(p.alg).length })}</small>
          </a>
        </li>
      ))}
    </ul>
  );
}

export function PatternPanel({ run }: { run: PatternRun }) {
  useStore(run);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const token = turnKey(e, {});
      if (!token) return;
      e.preventDefault();
      run.input(token);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [run]);
  const { pattern, phase, watching } = run;
  const next = PATTERNS[(PATTERNS.indexOf(pattern) + 1) % PATTERNS.length];
  return (
    <div class="panel-body guide pattern">
      <h1>{t("花样图案")}</h1>
      <div class="guide-body">
        <h2>{t(pattern.name)}</h2>
        {phase === "made" ? <p class="tip">{t("拧出来了！拖动空白处，把六面都看一看。")}</p>
          : phase === "home" ? <p class="tip">{t("又变回复原的样子了。")}</p>
          : phase === "back" ? <p>{t("把刚才的步骤倒着做一遍，就变回去了。")}</p>
          : <p>{t(pattern.note)}</p>}
        {phase === "make" && run.cursor === 0 && <p class="note">{t("从复原好的魔方开始，跟着箭头转。手上有复原好的三阶，也可以一起转。")}</p>}
        <Message message={run.message} />
      </div>
      <div class="guide-nav">
        {phase === "made" ? <button key="back" type="button" class="button" onClick={() => run.back()}>{t("再转回复原")}</button>
          : phase === "home" ? <a key="next" class="button" href={`#/patterns/${next.id}`}>{t("下一个：{name}", { name: t(next.name) })}</a>
          : <button key="watch" type="button" class="button quiet" onClick={() => (watching ? run.pause() : void run.watch())}>{watching ? t("停下来，我自己转") : t("自动转给我看")}</button>}
        {phase === "made" ? <ShareButton url={patternLink(pattern.id)} text={t("我拧出了“{name}”，跟着箭头你也可以。", { name: t(pattern.name) })} label={t("发给朋友")} />
          : <button key="again" type="button" class="button quiet" disabled={phase === "make" && !run.cursor} onClick={() => run.restart()}>{t("重来")}</button>}
      </div>
      {phase === "made" && <a class="link" href={`#/patterns/${next.id}`}>{t("下一个：{name}", { name: t(next.name) })}</a>}
      <section class="panel-block">
        <h2>{t("挑一个图案")}</h2>
        <Gallery run={run} />
      </section>
      {phase === "made" && <section class="panel-block">
        <p class="note">{t("想学会从打乱拼回复原？从第一课开始，不用先背公式。")}</p>
        <a class="button quiet" href="#/learn/basics/pieces">{t("从零开始学")}</a>
      </section>}
    </div>
  );
}
