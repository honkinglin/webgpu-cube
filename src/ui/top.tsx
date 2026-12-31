import { useEffect } from "preact/hooks";
import { describeToken } from "../core/notation";
import { CASES } from "../content/drill";
import { practiceLink, type TopMode } from "../content/top";
import { msg, t } from "../i18n/t";
import { average, type Solve } from "../stage/records";
import { useStore } from "../stage/store";
import { runHelped, stepTrend, weakest, type Mark, type Split, type TopRun } from "../stage/top";
import { Clock, SetTabs, turnKey } from "./drill";
import { Message } from "./guide";
import { Keypad } from "./play";
import { Chart } from "./records";
import { Tokens, formatTime, sayTime } from "./text";

export function TopDeck({ run }: { run: TopRun }) {
  useStore(run);
  const { tokens, cursor, phase } = run, token = tokens?.[cursor];
  return (
    <div class="deck-bottom guide-deck">
      <div class="guide-tokens drill-top">
        {tokens && token
          ? <><Tokens tokens={tokens} index={cursor} /><p class="now-text"><b>{token}</b> {describeToken(token)}</p></>
          : <><Clock drill={run} /><p class="now-text">{phase === "ready" ? t("转第一下开始计时") : phase === "done" ? t("{n} 步", { n: run.moveCount }) : t(run.steps[run.step].name)}</p></>}
      </div>
      <Keypad session={run} />
    </div>
  );
}

const caseName = (id: string) => [...CASES.oll, ...CASES.pll].find((c) => c.id === id)?.name;

function Step({ name, split, mark, now, longest }: { name: string; split?: Split | null; mark?: Mark; now: boolean; longest: number }) {
  const known = split?.id && caseName(split.id);
  const width = (ms: number) => ({ width: `${(ms / longest) * 100}%` });
  return (
    <li class={now ? "now" : undefined} aria-current={now ? "step" : undefined}>
      <div class="split-head">
        <b>{t(name)}</b>
        {split === null ? <span>{t("跳过")}</span> : split && <span>{split.help ? t("看过提示") : formatTime(split.look + split.turn)}</span>}
      </div>
      {split && !split.help && longest > 0 && <>
        <div class="split-bar" aria-hidden="true">{split.look > 0 && <i class="look" style={width(split.look)} />}<i style={width(split.turn)} /></div>
        <p class="note">{split.look > 0 ? t("看 {a}，转 {b}", { a: formatTime(split.look), b: formatTime(split.turn) }) : t("转 {b}", { b: formatTime(split.turn) })}</p>
      </>}
      {longest > 0 && split && <p class="note">{known ? t(known) : t("只差把顶层转正")}{mark === "forgot" ? ` / ${t("回到正在学")}` : mark === "reviewed" ? ` / ${t("算复习过一次")}` : ""}</p>}
    </li>
  );
}

function Advice({ run }: { run: TopRun }) {
  const weak = weakest(run.splits);
  if (!weak) return null;
  const step = run.steps[weak.step], split = run.splits[weak.step]!;
  return (
    <>
      <p>{weak.helped ? t("“{step}”这一步看了提示，先单独练熟它。", { step: t(step.name) }) : t("“{step}”停得最久，看了 {time}才开始转。", { step: t(step.name), time: sayTime(split.look) })}</p>
      <a class="button quiet" href={practiceLink(run.mode, weak.step, split.id)}>{t("单独练“{step}”", { step: t(step.name) })}</a>
    </>
  );
}

function History({ run }: { run: TopRun }) {
  const { list, best } = run;
  if (!list.length) return null;
  const solves: Solve[] = list.map((r) => ({ at: r.at, ms: r.ms, moves: r.moves, alg: "", help: runHelped(r) ? 2 : 0 }));
  const own = solves.filter((s) => !s.help).length, avg = average(solves, 5);
  return (
    <section class="panel-block">
      <h2>{t("顶层成绩")}</h2>
      <dl class="stats">
        <div><dt>{t("最佳")}</dt>{best === null ? <dd class="todo">{t("还没有")}</dd> : <dd>{formatTime(best)}</dd>}</div>
        <div><dt>{t("五次平均")}</dt>{avg === null ? <dd class="todo">{t("还差 {n} 次", { n: 5 - own })}</dd> : <dd>{formatTime(avg)}</dd>}</div>
      </dl>
      {own > 0 && <Chart key={run.mode} list={solves} />}
      {own > 0 && <table class="trend">
        <thead><tr><th scope="col">{t("每一步")}</th><th scope="col">{t("最近五次平均")}</th><th scope="col">{t("和之前比")}</th></tr></thead>
        <tbody>{run.steps.map((s, i) => {
          const { now, before } = stepTrend(list, i);
          const diff = now === null || before === null ? null : now - before;
          return (
            <tr key={s.name}>
              <th scope="row">{t(s.name)}</th>
              <td>{now === null ? "-" : formatTime(now)}</td>
              <td>{diff === null ? "-" : Math.abs(diff) < 50 ? t("差不多") : diff < 0 ? t("快了 {time}", { time: sayTime(-diff) }) : t("慢了 {time}", { time: sayTime(diff) })}</td>
            </tr>
          );
        })}</tbody>
      </table>}
      <p class="note">{t("只算没看提示的。这里的成绩和整颗魔方的分开记，只存在这个浏览器里。")}</p>
    </section>
  );
}

const MODES: [TopMode, string][] = [["two", "#/drill/top"], ["full", "#/drill/top/full"]];

export function TopPanel({ run }: { run: TopRun }) {
  useStore(run);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === " " && !e.repeat && !(e.target as Element).closest?.("a, button, summary")) {
        e.preventDefault();
        if (run.phase === "done") run.next();
        return;
      }
      const token = turnKey(e, { wide: true, slice: true });
      if (!token) return;
      e.preventDefault();
      run.input(token);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [run]);
  const { phase, splits, marks, steps, tokens } = run, done = phase === "done";
  const longest = done ? Math.max(...splits.map((s) => (s && !s.help ? s.look + s.turn : 0)), 1) : 0;
  const modeName = (m: TopMode) => (m === "two" ? t("两步法") : t("完整公式"));
  return (
    <div class="panel-body guide drill top">
      <div class="scan-head">
        <h1>{t("公式练习")}</h1>
        <SetTabs current="top" />
      </div>
      <div class="guide-body">
        {phase === "ready" && !tokens && <p>{t("前两层已经拼好，把顶层一口气做完。每一步会分开计时。")}</p>}
        {done && <p class="tip"><strong>{t("顶层做完，一共 {time}。", { time: sayTime(run.time) })}</strong>{run.record && ` ${t("比以前都快！")}`}</p>}
        {done && <Advice run={run} />}
        <ol class={done ? "splits" : "splits live"}>
          {steps.map((s, i) => <Step key={s.name} name={s.name} split={splits[i]} mark={marks[i]} now={!done && i === run.step} longest={longest} />)}
        </ol>
        {tokens && <p class="tip">{t(run.teaching?.name ?? msg("只差把顶层转正"))}</p>}
        <Message message={run.message} />
      </div>
      <div class="guide-nav">
        {done
          ? <button key="next" type="button" class="button" onClick={() => run.next()}>{t("再来一个")}</button>
          : <button key="hint" type="button" class="button" disabled={!!tokens || run.busy} onClick={() => run.hint()}>{tokens ? t("跟着箭头转") : t("给我提示")}</button>}
        {!done && <button key="back" type="button" class="button quiet" disabled={!run.canBack} onClick={() => run.back()}>{t("退回这一步")}</button>}
      </div>
      {!done && <button type="button" class="link top-skip" disabled={run.busy} onClick={() => run.next()}>{t("换一个")}</button>}
      <section class="panel-block">
        <h2>{t("用哪套公式")}</h2>
        <nav class="drill-groups" aria-label={t("用哪套公式")}>
          {MODES.map(([m, href]) => <a key={m} href={href} aria-current={m === run.mode ? "page" : undefined}>{modeName(m)} <small>{m === "two" ? 16 : 78}</small></a>)}
        </nav>
        <p class="note">{run.mode === "two" ? t("分四步做，只用提速课里的 16 条公式。") : t("分两步做，给已经背下全部 OLL 和 PLL 的人。")}</p>
      </section>
      <History run={run} />
      <p class="note wide-only">{t("键盘可以直接转，按住 Shift 反向，按住 Alt 转外面两层。空格出下一个。")}</p>
    </div>
  );
}
