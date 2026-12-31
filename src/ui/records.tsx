import { useState } from "preact/hooks";
import { parseAlg } from "../core/notation";
import { t } from "../i18n/t";
import { average, counts, records, type Help, type Solve } from "../stage/records";
import type { Session } from "../stage/session";
import { useStore } from "../stage/store";
import { ShareButton, duelLink, duelText } from "./share";
import { SplitList, SplitTrends } from "./splits";
import { AlgText, formatDate, formatTime } from "./text";

export const helpText = (help: Help) => (help === 2 ? t("用过演示") : help === 1 ? t("看过提示") : "");
const shortDate = (at: number) => formatDate(new Date(at), { month: "numeric", day: "numeric", hour: "numeric", minute: "2-digit" });

const W = 340, H = 170, LEFT = 40, RIGHT = 8, TOP = 8, BOTTOM = 8, SHOWN = 100;
const STEPS = [0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1200, 3600, 7200, 21600, 86400];
/** 刻度写成 0:12；间隔不到一秒时带一位小数 */
const clock = (s: number) => (s % 1 ? s.toFixed(1) : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`);

/** 每次用时是小方块，五次平均是线 */
export function Chart({ list }: { list: Solve[] }) {
  const all = list.filter(counts);
  const from = Math.max(0, all.length - SHOWN);
  const points = all.slice(from).map((s, i) => ({ solve: s, avg: average(all.slice(0, from + i + 1), 5) }));
  const [picked, setPicked] = useState(-1);
  if (points.length < 2) return <p class="note">{t("再拧几次，这里会画出你的进步曲线。")}</p>;
  const secs = points.map((p) => p.solve.ms / 1000);
  const min = Math.min(...secs), max = Math.max(...secs);
  const step = STEPS.find((s) => (max - min) / s <= 3) ?? STEPS.at(-1)!;
  const low = Math.floor(min / step) * step, high = Math.max(low + step, Math.ceil(max / step) * step);
  const ticks = Array.from({ length: Math.round((high - low) / step) + 1 }, (_, i) => low + i * step);
  const x = (i: number) => LEFT + 6 + (i / (points.length - 1)) * (W - LEFT - RIGHT - 12);
  const y = (s: number) => TOP + ((high - s) / (high - low)) * (H - TOP - BOTTOM);
  const line = points.flatMap((p, i) => (p.avg === null ? [] : [`${x(i).toFixed(1)},${y(p.avg / 1000).toFixed(1)}`]));
  const at = Math.min(picked, points.length - 1), shown = points[at < 0 ? points.length - 1 : at];
  const size = points.length > 40 ? 5 : 8;
  const pick = (e: PointerEvent) => {
    const box = (e.currentTarget as SVGElement).getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * W;
    setPicked(Math.max(0, Math.min(points.length - 1, Math.round(((px - x(0)) / (x(points.length - 1) - x(0))) * (points.length - 1)))));
  };
  return (
    <figure class="chart">
      <figcaption>
        <span><i class="key-dot" />{at < 0 ? t("最近一次") : shortDate(shown.solve.at)} <b>{formatTime(shown.solve.ms)}</b></span>
        {line.length > 1 && <span><i class="key-line" />{t("五次平均")} <b>{shown.avg === null ? "-" : formatTime(shown.avg)}</b></span>}
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t("最近 {n} 次用时的变化，越低越快", { n: points.length })}
        onPointerDown={pick} onPointerMove={pick} onPointerLeave={() => setPicked(-1)}>
        {ticks.map((s) => <g key={s}><line class="grid" x1={LEFT} x2={W - RIGHT} y1={y(s)} y2={y(s)} /><text x={LEFT - 6} y={y(s)} dy=".35em" text-anchor="end">{clock(s)}</text></g>)}
        {at >= 0 && <line class="cross" x1={x(at)} x2={x(at)} y1={TOP} y2={H - BOTTOM} />}
        {points.map((p, i) => <rect key={p.solve.at} class={i === at ? "dot on" : "dot"} x={x(i) - size / 2} y={y(secs[i]) - size / 2} width={size} height={size} rx={size / 4} />)}
        {line.length > 1 && <polyline points={line.join(" ")} />}
      </svg>
    </figure>
  );
}

const Averages = ({ order }: { order: number }) => {
  const list = records.list(order), n = list.filter(counts).length, best = records.best(order);
  const cell = (need: number) => {
    const v = average(list, need);
    return v === null ? <dd class="todo">{t("还差 {n} 次", { n: need - n })}</dd> : <dd>{formatTime(v)}</dd>;
  };
  return (
    <dl class="stats">
      <div><dt>{t("最佳")}</dt>{best === null ? <dd class="todo">{t("还没有")}</dd> : <dd>{formatTime(best)}</dd>}</div>
      <div><dt>{t("五次平均")}</dt>{cell(5)}</div>
      <div><dt>{t("十二次平均")}</dt>{cell(12)}</div>
    </dl>
  );
};

/** 练习页上的成绩小结 */
export function RecordsBlock({ order }: { order: number }) {
  useStore(records);
  if (!records.list(order).length && records.best(order) === null) return null;
  return (
    <section class="panel-block">
      <h2>{t("{n} 阶成绩", { n: order })}</h2>
      <Averages order={order} />
      <a class="link" href="#/play/history">{t("看全部成绩")}</a>
    </section>
  );
}

export function RecordsPanel({ session, order }: { session: Session; order: number }) {
  useStore(session);
  useStore(records);
  const [limit, setLimit] = useState(20);
  const list = records.list(order), old = records.oldBest(order);
  const again = (s: Solve) => {
    location.hash = "#/play";
    session.setOrder(order);
    void session.scramble(parseAlg(s.alg, order));
  };
  return (
    <div class="panel-body records">
      <section class="panel-block">
        <a class="link" href="#/play">{t("回到练习")}</a>
        <h1>{t("{n} 阶成绩", { n: order })}</h1>
        {!list.length && old === null
          ? <p>{t("还没有成绩。打乱后自己复原一次，就会记在这里。")}</p>
          : <Averages order={order} />}
        {order === 3 && <SplitTrends list={list} />}
        {list.length > 0 && <Chart key={order} list={list} />}
        {list.length > 0 && <p class="note">{t("平均会去掉最快和最慢的各一次。用过演示的不算进最佳和平均。成绩只存在这个浏览器里。")}</p>}
      </section>
      {records.removed?.order === order && <p class="undo" role="status">{t("删掉了 {time} 这次。", { time: formatTime(records.removed.solve.ms) })}<button type="button" class="link" onClick={() => records.restore()}>{t("撤回")}</button></p>}
      {(list.length > 0 || old !== null) && (
        <section class="panel-block">
          <h2>{t("一共 {n} 次", { n: list.length })}</h2>
          <ul class="solves">
            {list.slice(-limit).reverse().map((s) => (
              <li key={s.at}>
                <details>
                  <summary>
                    <b>{formatTime(s.ms)}</b>
                    <span>{t("{n} 步", { n: s.moves })}{s.day && ` / ${t("每日挑战")}`}{s.help > 0 && ` / ${helpText(s.help)}`}</span>
                    <time dateTime={new Date(s.at).toISOString()}>{shortDate(s.at)}</time>
                  </summary>
                  {s.splits && <SplitList splits={s.splits} />}
                  <p class="note">{t("打乱")}</p>
                  <AlgText alg={s.alg} />
                  <div class="row">
                    <button type="button" class="button small quiet" disabled={session.busy} onClick={() => again(s)}>{t("用这个打乱再拧一遍")}</button>
                    <ShareButton small url={duelLink({ ...s, order })} text={duelText({ ...s, order })} label={t("发给朋友")} />
                    <button type="button" class="link" onClick={() => records.remove(order, s)}>{t("删除")}</button>
                  </div>
                </details>
              </li>
            ))}
            {old !== null && <li class="old"><b>{formatTime(old)}</b><span>{t("以前的最佳，没有详情")}</span><button type="button" class="link" onClick={() => records.forgetOld(order)}>{t("删除")}</button></li>}
          </ul>
          {list.length > limit && <button type="button" class="button small quiet" onClick={() => setLimit(limit + 50)}>{t("看更早的")}</button>}
        </section>
      )}
    </div>
  );
}
