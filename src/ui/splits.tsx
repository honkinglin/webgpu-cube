import { slowest, type Splits, type Way } from "../core/splits";
import { msg, t } from "../i18n/t";
import { counts, splitTrend, type Solve } from "../stage/records";
import { formatTime, sayTime } from "./text";

/** 每一步叫什么，去哪里练 */
const STEPS: Record<Way, { name: string; href: string }[]> = {
  pairs: [
    { name: msg("底层十字"), href: "#/drill/cross" },
    ...[msg("前两层第 1 组"), msg("前两层第 2 组"), msg("前两层第 3 组"), msg("前两层第 4 组")].map((name) => ({ name, href: "#/drill/f2l" })),
    { name: msg("顶面同色"), href: "#/drill/oll" },
    { name: msg("归位"), href: "#/drill/pll" },
  ],
  layers: [
    { name: msg("底层十字"), href: "#/learn/3x3/cross" },
    { name: msg("底层角块"), href: "#/learn/3x3/corners" },
    { name: msg("中层棱块"), href: "#/learn/3x3/middle" },
    { name: msg("黄色顶面"), href: "#/learn/3x3/yellow-face" },
    { name: msg("顶层归位"), href: "#/learn/3x3/top-corners" },
  ],
};

/** 复原后的一句话：哪一步最该练 */
export function SplitAdvice({ splits }: { splits: Splits }) {
  const slow = slowest(splits);
  const step = slow && STEPS[splits.way][slow.step], [look, turn] = (slow && splits.steps[slow.step]) || [0, 0];
  return (
    <div class="split-advice">
      {step && <p>{slow.look
        ? t("“{step}”想得最久，停下来看了 {time}。", { step: t(step.name), time: sayTime(look) })
        : t("“{step}”用了 {time}，占得最多。", { step: t(step.name), time: sayTime(look + turn) })}</p>}
      <p class="row">
        {step && <a class="link" href={step.href}>{t("去练“{step}”", { step: t(step.name) })}</a>}
        <a class="link" href="#/play/history/3">{t("看每一步用时")}</a>
      </p>
    </div>
  );
}

/** 每一步的用时条：深色是看，另一段是转 */
export function SplitList({ splits }: { splits: Splits }) {
  const longest = Math.max(...splits.steps.map((s) => (s ? s[0] + s[1] : 0)), 1);
  const width = (ms: number) => ({ width: `${(ms / longest) * 100}%` });
  return (
    <ol class="splits">
      {splits.steps.map((s, i) => (
        <li key={i}>
          <div class="split-head"><b>{t(STEPS[splits.way][i].name)}</b><span>{s ? formatTime(s[0] + s[1]) : t("跳过")}</span></div>
          {s && <>
            <div class="split-bar" aria-hidden="true">{s[0] > 0 && <i class="look" style={width(s[0])} />}<i style={width(s[1])} /></div>
            <p class="note">{s[0] > 0 ? t("看 {a}，转 {b}", { a: formatTime(s[0]), b: formatTime(s[1]) }) : t("转 {b}", { b: formatTime(s[1]) })}</p>
          </>}
        </li>
      ))}
    </ol>
  );
}

/** 最近一次的每一步，和每一步比以前快了还是慢了 */
export function SplitTrends({ list }: { list: Solve[] }) {
  const last = list.filter((s) => counts(s) && s.splits).at(-1)?.splits;
  if (!last) return list.length ? <p class="note">{t("三阶复原后，这里会列出每一步用了多久。以前的成绩没有记下过程，补不出来。")}</p> : null;
  return (
    <>
      <h2>{t("最近一次的每一步")}</h2>
      <SplitList splits={last} />
      <table class="trend">
        <thead><tr><th scope="col">{t("每一步")}</th><th scope="col">{t("最近五次平均")}</th><th scope="col">{t("和之前比")}</th></tr></thead>
        <tbody>{STEPS[last.way].map(({ name }, i) => <TrendRow key={name} name={t(name)} {...splitTrend(list, last.way, i)} />)}</tbody>
      </table>
    </>
  );
}

export function TrendRow({ name, now, before }: { name: string; now: number | null; before: number | null }) {
  const diff = now === null || before === null ? null : now - before;
  return (
    <tr>
      <th scope="row">{name}</th>
      <td>{now === null ? "-" : formatTime(now)}</td>
      <td>{diff === null ? "-" : Math.abs(diff) < 50 ? t("差不多") : diff < 0 ? t("快了 {time}", { time: sayTime(-diff) }) : t("慢了 {time}", { time: sayTime(diff) })}</td>
    </tr>
  );
}
