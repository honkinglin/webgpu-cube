import { useEffect, useReducer } from "preact/hooks";
import { describeToken, tokenize } from "../core/notation";
import type { DrillSet } from "../content/drill";
import { msg, t } from "../i18n/t";
import { MASTERED, WINDOW, type Drill } from "../stage/drill";
import { useStore } from "../stage/store";
import { IsoDiagram, TopDiagram } from "./diagram";
import { Message } from "./guide";
import { Keypad } from "./play";
import { AlgText, Tokens, formatTime, sayTime } from "./text";

const SETS: [DrillSet, string][] = [["f2l", msg("前两层")], ["oll", msg("顶面 OLL")], ["pll", msg("归位 PLL")]];
const GOAL: Record<DrillSet, string> = {
  f2l: msg("把没放好的角和棱一起放进右前方的槽里。灰色的不用管。"),
  oll: msg("让顶面全部变黄，侧面先不管。"),
  pll: msg("顶面已经全黄，把整颗魔方复原。"),
};

function Clock({ drill }: { drill: Drill }) {
  const [, tick] = useReducer((n: number) => n + 1, 0);
  const running = drill.phase === "running";
  useEffect(() => {
    if (!running) return;
    let id = 0;
    const loop = () => { tick(undefined as never); id = requestAnimationFrame(loop); };
    loop();
    return () => cancelAnimationFrame(id);
  }, [running]);
  return <output class="timer-value" aria-label={t("用时")}>{formatTime(drill.time)}</output>;
}

export function DrillDeck({ drill }: { drill: Drill }) {
  useStore(drill);
  const { tokens, cursor } = drill, token = tokens?.[cursor];
  return (
    <div class="deck-bottom guide-deck">
      <div class="guide-tokens drill-top">
        {tokens && token
          ? <><Tokens tokens={tokens} index={cursor} /><p class="now-text"><b>{token}</b> {describeToken(token)}</p></>
          : <><Clock drill={drill} /><p class="now-text">{drill.phase === "ready" ? t("转第一下开始计时") : t("{n} 步", { n: drill.moveCount })}</p></>}
      </div>
      <Keypad session={drill} />
    </div>
  );
}

/** 离记住还差几次 */
const Pips = ({ n }: { n: number }) => (
  <span class="skill" aria-hidden="true">{Array.from({ length: MASTERED }, (_, i) => <i key={i} class={i < n ? "on" : undefined} />)}</span>
);

function Status({ drill }: { drill: Drill }) {
  const { item, phase, tokens, helped } = drill;
  const { n, streak, best } = drill.skill(item.id);
  if (phase === "done") return (
    <div class="tip drill-done">
      <p><strong>{t(item.name)}</strong></p>
      <AlgText alg={tokenize(item.alg).join(" ")} />
      <p>{helped ? t("这次看了提示。下次遇到，试着自己做。")
        : <>{t("用时 {time}。", { time: sayTime(drill.time) })}{drill.record ? ` ${t("比以前都快！")}` : best !== undefined && best < drill.time ? ` ${t("最快 {time}。", { time: sayTime(best) })}` : ""}
          {" "}{streak === MASTERED ? t("这一种记住了！") : streak < MASTERED ? t("再连对 {n} 次就算记住。", { n: MASTERED - streak }) : ""}</>}</p>
    </div>
  );
  if (tokens) return <p class="tip">{n ? t("跟着箭头做一遍，留意每一步把块带到了哪里。") : t("第一次见到这种，先跟着箭头做一遍。")}</p>;
  return <p>{t(GOAL[drill.set])}</p>;
}

export function DrillPanel({ drill }: { drill: Drill }) {
  useStore(drill);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.repeat) return;
      // 焦点在按钮或链接上时，空格留给它自己
      if (e.key === " " && !(e.target as Element).closest?.("a, button, summary")) {
        e.preventDefault();
        if (drill.phase === "done") drill.next();
        return;
      }
      // 按住 Alt 时 key 可能变成别的字符，要看按的是哪个键
      const k = /^Key([A-Z])$/.exec(e.code)?.[1] ?? "", prime = e.shiftKey ? "'" : "";
      if (!k || (e.altKey && !drill.wide)) return;
      if ("RLUDFB".includes(k)) drill.input((e.altKey ? k.toLowerCase() : k) + prime);
      else if (e.altKey) return;
      else if ("MES".includes(k)) drill.input(k + prime);
      else if ("XYZ".includes(k)) drill.input(k.toLowerCase() + prime);
      else return;
      e.preventDefault();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [drill]);
  const { group, groups, item, phase, tokens } = drill;
  const known = drill.known(group);
  return (
    <div class="panel-body guide drill">
      <div class="scan-head">
        <h1>{t("公式练习")}</h1>
        <nav class="tray" aria-label={t("公式分类")}>
          {SETS.map(([k, name]) => <a key={k} href={`#/drill/${k}`} aria-current={k === drill.set ? "page" : undefined}>{t(name)}</a>)}
        </nav>
      </div>
      <div class="guide-body">
        <Status drill={drill} />
        <Message message={drill.message} />
      </div>
      <div class="guide-nav">
        {phase === "done"
          ? <button key="next" type="button" class="button" onClick={() => drill.next()}>{t("下一个")}</button>
          : <button key="hint" type="button" class="button" disabled={!!tokens || drill.busy} onClick={() => drill.hint()}>{tokens ? t("跟着箭头转") : t("给我提示")}</button>}
        {tokens && phase === "ready"
          ? <button key="hide" type="button" class="button quiet" onClick={() => drill.hideHint()}>{t("我会，自己来")}</button>
          : <button key="again" type="button" class="button quiet" disabled={phase === "ready"} onClick={() => drill.restart()}>{t("重来")}</button>}
      </div>
      <section class="panel-block">
        <h2>{t("练哪些")}</h2>
        <nav class="drill-groups" aria-label={t("练哪些")}>
          {groups.map((g) => (
            <a key={g.id} href={`#/drill/${drill.set}/${g.id}`} aria-current={g.id === group.id ? "page" : undefined}>
              {t(g.name)} <small>{drill.known(g)}/{g.items.length}</small>
            </a>
          ))}
        </nav>
        <p class="note">{known === group.items.length
          ? t("这一组全记住了，现在随机复习。")
          : t("先只出 {n} 种，连续 {m} 次不看提示做对算记住，再加新的。点图可以指定练哪一种。", { n: Math.min(WINDOW, group.items.length), m: MASTERED })}</p>
        <ul class="drill-cases">
          {group.items.map((c) => {
            const { streak } = drill.skill(c.id), n = Math.min(streak, MASTERED);
            return (
              <li key={c.id}>
                <button type="button" title={t(c.name)} aria-label={`${t(c.name)}, ${n === MASTERED ? t("已记住") : t("连对 {n} 次", { n })}`}
                  aria-current={c.id === item.id && phase === "done" ? "true" : undefined} onClick={() => drill.next(c.id)}>
                  {drill.set === "f2l" ? <IsoDiagram alg={c.alg} order={3} /> : <TopDiagram alg={c.alg} kind={drill.set} />}
                  <Pips n={n} />
                </button>
              </li>
            );
          })}
        </ul>
      </section>
      <p class="note wide-only">{drill.wide ? t("键盘可以直接转，按住 Shift 反向，按住 Alt 转外面两层。空格出下一个。") : t("键盘可以直接转，按住 Shift 反向。空格出下一个。")}</p>
      <a class="link" href={`#/algs/${drill.set}`}>{t("看这一套的全部公式")}</a>
    </div>
  );
}
