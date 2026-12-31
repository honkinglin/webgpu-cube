import { useEffect, useReducer } from "preact/hooks";
import { describeToken, invertAlg, tokenize } from "../core/notation";
import type { AlgCase, Slot } from "../content/algs";
import { FACE_SLOT, SLOTS, SLOT_NAMES, goalOf, type DrillSet } from "../content/drill";
import { MASTERED } from "../core/review";
import { msg, t } from "../i18n/t";
import { WINDOW, type Drill } from "../stage/drill";
import { useStore } from "../stage/store";
import { IsoDiagram, TopDiagram } from "./diagram";
import { Message } from "./guide";
import { Keypad } from "./play";
import { AlgText, Tokens, formatTime, sayTime } from "./text";

const SETS: [DrillSet | "cross" | "top", string][] = [["cross", msg("十字")], ["f2l", msg("前两层")], ["oll", msg("顶面同色")], ["pll", msg("归位")], ["top", msg("连起来")]];

/** 练公式时的键盘：返回要转的记号，不归这里管的键返回空 */
export function turnKey(e: KeyboardEvent, extra: { wide?: boolean; slice?: boolean }): string {
  if (e.metaKey || e.ctrlKey || e.repeat || (e.altKey && !extra.wide)) return "";
  // 按住 Alt 时 key 可能变成别的字符，要看按的是哪个键；没按时跟着键盘布局走
  const k = (e.altKey ? /^Key([A-Z])$/.exec(e.code)?.[1] ?? "" : e.key.length === 1 ? e.key.toUpperCase() : "");
  const prime = e.shiftKey ? "'" : "";
  if (!k) return "";
  if ("RLUDFB".includes(k)) return (e.altKey ? k.toLowerCase() : k) + prime;
  if (e.altKey) return "";
  return "XYZ".includes(k) ? k.toLowerCase() + prime : extra.slice && k === "M" ? k + prime : "";
}

/** 每一步各练各的，最后一个把顶层连起来练 */
export const SetTabs = ({ current }: { current?: DrillSet | "cross" | "top" }) => (
  <nav class="tray" aria-label={t("公式分类")}>
    {SETS.map(([k, name]) => <a key={k} href={`#/drill/${k}`} aria-current={k === current ? "page" : undefined}>{t(name)}</a>)}
  </nav>
);

export function Clock({ drill }: { drill: { phase: string; time: number } }) {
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
  if (drill.phase === "clear") return null;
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

const diagramOf = (set: "oll" | "pll", c: AlgCase) => (c.step === "cross" || c.step === "corners" ? c.step : set);

/** 把这个槽转到右前方来画图：先在原来的拿法下倒推，再转整个魔方 */
const slotView = (c: AlgCase) => (c.slot ? `${invertAlg(FACE_SLOT[c.slot])} ${c.alg}` : c.alg);

/** 离记住还差几次 */
const Pips = ({ n }: { n: number }) => (
  <span class="skill" aria-hidden="true">{Array.from({ length: MASTERED }, (_, i) => <i key={i} class={i < n ? "on" : undefined} />)}</span>
);

function Status({ drill }: { drill: Drill }) {
  const { item, phase, tokens, helped } = drill;
  const { n, streak, best } = drill.skill(item.id);
  if (phase === "clear") return <p class="tip">{t("今天要复习的都做完了。到了日子，会再考你。")}</p>;
  if (phase === "done") return (
    <div class="tip drill-done">
      <p><strong>{item.slot ? t("{slot}槽，对应右前槽的“{name}”", { slot: t(SLOT_NAMES[item.slot]), name: t(item.name) }) : t(item.name)}</strong></p>
      <AlgText alg={tokenize(item.alg).join(" ")} />
      <p>{helped ? t("这次看了提示。下次遇到，试着自己做。")
        : <>{t("用时 {time}。", { time: sayTime(drill.time) })}{drill.record ? ` ${t("比以前都快！")}` : best !== undefined && best < drill.time ? ` ${t("最快 {time}。", { time: sayTime(best) })}` : ""}
          {drill.nextIn && streak > MASTERED ? ` ${t("还记得！{n} 天后再考你。", { n: drill.nextIn })}` : ""}
          {" "}{streak === MASTERED ? t("这一种记住了！明天再考你一次。") : streak < MASTERED ? t("再连对 {n} 次就算记住。", { n: MASTERED - streak }) : ""}</>}</p>
    </div>
  );
  if (tokens) return <p class="tip">{n ? t("跟着箭头做一遍，留意每一步把块带到了哪里。") : t("第一次见到这种，先跟着箭头做一遍。")}</p>;
  return <p>{t(goalOf(drill.set, item))}</p>;
}

export function DrillPanel({ drill }: { drill: Drill }) {
  useStore(drill);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // 焦点在按钮或链接上时，空格留给它自己
      if (e.key === " " && !e.repeat && !(e.target as Element).closest?.("a, button, summary")) {
        e.preventDefault();
        if (drill.phase === "done") drill.next();
        return;
      }
      const token = turnKey(e, { wide: drill.wide, slice: true });
      if (!token) return;
      e.preventDefault();
      drill.input(token);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [drill]);
  const { group, groups, item, phase, tokens, reviewing } = drill;
  const due = drill.due.length;
  const known = drill.known(group);
  const link = (id: string, slot = drill.slot) => `#/drill/${drill.set}/${id}${drill.set === "f2l" && slot !== "fr" ? `/${slot}` : ""}`;
  return (
    <div class="panel-body guide drill">
      <div class="scan-head">
        <h1>{reviewing ? t("今天要复习") : t("公式练习")}</h1>
        <SetTabs current={reviewing ? undefined : drill.set} />
      </div>
      <div class="guide-body">
        <Status drill={drill} />
        <Message message={drill.message} />
      </div>
      {phase === "clear" ? <div class="guide-nav"><a class="button" href="#/drill/f2l">{t("去学新的")}</a></div> : <div class="guide-nav">
        {phase === "done"
          ? <button key="next" type="button" class="button" onClick={() => drill.next()}>{reviewing && !due ? t("完成复习") : t("下一个")}</button>
          : <button key="hint" type="button" class="button" disabled={!!tokens || drill.busy} onClick={() => drill.hint()}>{tokens ? t("跟着箭头转") : t("给我提示")}</button>}
        {tokens && phase === "ready"
          ? <button key="hide" type="button" class="button quiet" onClick={() => drill.hideHint()}>{t("我会，自己来")}</button>
          : <button key="again" type="button" class="button quiet" disabled={phase === "ready"} onClick={() => drill.restart()}>{t("重来")}</button>}
      </div>}
      {(item.slot === "bl" || item.slot === "br") && phase !== "clear" && <button type="button" class="link top-skip" onClick={() => drill.peek()}>{drill.peeking ? t("转回正面") : t("槽在后面，转过去看")}</button>}
      {reviewing && due > 0 && <p class="note">{t("还剩 {n} 条。做对了隔得更久再考，忘了就重新学。", { n: due })}</p>}
      {!reviewing && due > 0 && <a class="button quiet drill-due" href="#/drill/review">{t("今天要复习 {n} 条", { n: due })}</a>}
      {!reviewing && <section class="panel-block">
        {drill.set === "f2l" && <>
          <h2>{t("练哪个槽")}</h2>
          <nav class="drill-groups" aria-label={t("练哪个槽")}>
            {([...SLOTS, "mix"] as (Slot | "mix")[]).map((s) => <a key={s} href={link(group.id, s)} aria-current={s === drill.slot ? "page" : undefined}>{t(SLOT_NAMES[s])}</a>)}
          </nav>
          {drill.slot !== "fr" && <p class="note">{t("不用转整个魔方，直接在这个槽里做。下面的图是从这个槽的方向看过去的样子。")}</p>}
        </>}
        <h2>{t("练哪些")}</h2>
        <nav class="drill-groups" aria-label={t("练哪些")}>
          {(groups.some((g) => g.id === group.id) ? groups : [group, ...groups]).map((g) => (
            <a key={g.id} href={link(g.id)} aria-current={g.id === group.id ? "page" : undefined}>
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
                  {drill.set === "f2l" ? <IsoDiagram alg={slotView(c)} order={3} /> : <TopDiagram alg={c.alg} kind={diagramOf(drill.set, c)} />}
                  <Pips n={n} />
                </button>
              </li>
            );
          })}
        </ul>
      </section>}
      <p class="note wide-only">{drill.wide ? t("键盘可以直接转，按住 Shift 反向，按住 Alt 转外面两层。空格出下一个。") : t("键盘可以直接转，按住 Shift 反向。空格出下一个。")}</p>
      {!reviewing && <a class="link" href={`#/algs/${drill.set}`}>{t("看这一套的全部公式")}</a>}
    </div>
  );
}
