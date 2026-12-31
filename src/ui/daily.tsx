import { useEffect, useState } from "preact/hooks";
import { dayOf } from "../core/daily";
import { t } from "../i18n/t";
import type { Daily } from "../stage/daily";
import { STICKER_HEX } from "../stage/palette";
import { useStore } from "../stage/store";
import { Coach, useTurnKeys } from "./play";
import { helpText } from "./records";
import { formatDate, formatTime } from "./text";

const dateOf = (day: string) => { const [y, m, d] = day.split("-").map(Number); return new Date(y, m - 1, d); };
/** 黄色只留给“今天该拧了”，贴纸用另外五色轮着贴 */
const COLORS = [0, 1, 2, 4, 5];

/** 每拧一天贴一张贴纸的月历 */
function Calendar({ daily }: { daily: Daily }) {
  const [back, setBack] = useState(0);
  const [picked, setPicked] = useState("");
  const today = daily.today, now = dateOf(today);
  const first = new Date(now.getFullYear(), now.getMonth() - back, 1);
  const total = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const month = dayOf(first).slice(0, 7);
  const earliest = Object.keys(daily.results).sort()[0]?.slice(0, 7) ?? month;
  // 每行从星期一开始
  const lead = (first.getDay() + 6) % 7;
  const result = daily.results[picked];
  const move = (by: number) => { setBack(back + by); setPicked(""); };
  return (
    <section class="panel-block calendar">
      <div class="calendar-head">
        <h2>{formatDate(first, { year: "numeric", month: "long" })}</h2>
        <div class="tray">
          <button type="button" aria-label={t("上个月")} disabled={month <= earliest} onClick={() => move(1)}>‹</button>
          <button type="button" aria-label={t("下个月")} disabled={back === 0} onClick={() => move(-1)}>›</button>
        </div>
      </div>
      <div class="calendar-grid">
        {Array.from({ length: 7 }, (_, i) => <span class="weekday" key={`w${i}`} aria-hidden="true">{formatDate(new Date(2024, 0, 1 + i), { weekday: "narrow" })}</span>)}
        {Array.from({ length: total }, (_, i) => {
          const day = `${month}-${String(i + 1).padStart(2, "0")}`, r = daily.results[day];
          const name = formatDate(dateOf(day), { month: "long", day: "numeric" });
          const place = i ? undefined : { gridColumnStart: lead + 1 };
          if (!r) return <span key={day} class={day === today ? "day today" : "day"} style={place} aria-label={day === today ? t("{date}，今天还没拧", { date: name }) : undefined}>{i + 1}</span>;
          const c = COLORS[i % COLORS.length];
          return (
            <button type="button" key={day} class="day done" aria-pressed={day === picked} style={{ ...place, "--sticker": STICKER_HEX[c], "--on-sticker": c === 1 || c === 2 ? "#16181d" : "#fff" }}
              aria-label={t("{date}，用时 {time}", { date: name, time: formatTime(r.ms) })} onClick={() => setPicked(day === picked ? "" : day)}>{i + 1}</button>
          );
        })}
      </div>
      <p class="note" aria-live="polite">{result
        ? <>{formatDate(dateOf(picked), { month: "long", day: "numeric" })} <b>{formatTime(result.ms)}</b> {t("{n} 步", { n: result.moves })} {helpText(result.help)}</>
        : t("每拧一天贴一张贴纸，点贴纸看那天的成绩。")}</p>
    </section>
  );
}

export function DailyPanel({ daily }: { daily: Daily }) {
  useStore(daily);
  useTurnKeys(daily);
  useEffect(() => {
    const onShow = () => { if (!document.hidden) daily.wake(); };
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, [daily]);
  const { result, sealed, busy, streak } = daily;
  return (
    <div class="panel-body daily">
      <section class="panel-block">
        <h1>{t("每日挑战")}</h1>
        {result ? (
          <>
            <dl class="stats">
              <div><dt>{t("今天的成绩")}</dt><dd>{formatTime(result.ms)}</dd></div>
              <div><dt>{t("步数")}</dt><dd>{result.moves}</dd></div>
              <div><dt>{t("连续天数")}</dt><dd>{streak}</dd></div>
            </dl>
            {result.help > 0 && <p class="note">{helpText(result.help)}</p>}
            <p>{t("今天的贴纸贴好了，明天会有新的打乱。想再拧几遍也行，不会改今天的成绩。")}</p>
          </>
        ) : (
          <>
            <p>{t("每天一个三阶打乱，同一天所有人拧的都一样。第一次复原的用时就是当天成绩。")}</p>
            {streak > 0 && <p>{t("已经连续 {n} 天，今天拧完就再加一天。", { n: streak })}</p>}
          </>
        )}
        <div class="row">
          {(sealed || result) && <button type="button" class={result ? "button quiet" : "button"} disabled={busy} onClick={() => void daily.scramble()}>
            {busy ? t("正在打乱") : result ? t("再拧一遍") : t("开始今天的挑战")}</button>}
          {!sealed && <button type="button" class="button quiet" disabled={busy || !daily.history.length} onClick={() => daily.undo()}>{t("撤销")}</button>}
          {!sealed && <button type="button" class="button quiet" disabled={busy || !daily.redoStack.length} onClick={() => daily.redo()}>{t("重做")}</button>}
        </div>
        {daily.timer === "ready" && <p class="note">{daily.elapsed ? t("计时暂停了，转下一下就接着计。") : t("准备好了，转第一下就开始计时。")}</p>}
      </section>
      {!sealed && daily.timer !== "done" && <Coach session={daily} full={false} />}
      <Calendar daily={daily} />
      <p><a class="link" href="#/play/history">{t("看全部成绩")}</a></p>
    </div>
  );
}
