import { t } from "../i18n/t";
import { useEffect, useReducer, useState } from "preact/hooks";
import { COLOR_NAMES, type CubeState, type Vec3 } from "../core/cube";
import { describeToken } from "../core/notation";
import { stagesFor } from "../core/coach";
import type { Daily } from "../stage/daily";
import { records } from "../stage/records";
import { ORDERS, type Session } from "../stage/session";
import { stickers } from "../stage/palette";
import { useStore } from "../stage/store";
import { ProgressCube } from "./progress";
import { RecordsBlock } from "./records";
import { StickerSwitch } from "./stickers";
import { Tokens, formatTime } from "./text";

function Timer({ session }: { session: Session }) {
  const [, tick] = useReducer((n: number) => n + 1, 0);
  const running = session.timer === "running";
  useEffect(() => {
    if (!running) return;
    let id = 0;
    const loop = () => { tick(undefined as never); id = requestAnimationFrame(loop); };
    loop();
    return () => cancelAnimationFrame(id);
  }, [running]);
  useStore(records);
  const best = records.best(session.order);
  return (
    <div class="timer">
      <output class="timer-value" aria-label={t("用时")}>{formatTime(session.time)}</output>
      <p class="timer-meta">
        {best ? t("{n} 步，{order} 阶最佳 {time}", { n: session.moveCount, order: session.order, time: formatTime(best) }) : t("{n} 步", { n: session.moveCount })}
      </p>
    </div>
  );
}

const FACES = [
  { key: "L", face: 1 }, { key: "R", face: 0 }, { key: "U", face: 2 },
  { key: "D", face: 3 }, { key: "F", face: 4 }, { key: "B", face: 5 },
];

/** 能用贴纸按键来转的对象：练习和跟转课程共用 */
export interface Turnable { order: number; state: CubeState; busy: boolean; sealed?: boolean; input(token: string): void;
  /** 接下来该按的键，会高亮 */
  expected?: string;
  /** 用不到整体转动时可以不显示 */
  rotations?: boolean;
  /** 三阶的公式练习才需要：外面两层一起转，和中间那层 */
  wide?: boolean; slice?: boolean }

export function Keypad({ session }: { session: Turnable }) {
  const [depth, setDepth] = useState<number | "w">(1);
  const n = session.order, off = session.busy || session.sealed;
  // 奇数阶五阶以上，正中间那一层也能单独转
  const depths = n > 3 ? Math.ceil(n / 2) : 1;
  // "w" 是外面两层一起转
  const layer = depth === "w" ? (depths > 1 || session.wide ? depth : 1) : Math.min(depth, depths);
  const { expected } = session;
  // 教练要转哪一层，就先帮忙切到那一层
  useEffect(() => {
    if (!expected || (depths < 2 && !session.wide) || "xyzM".includes(expected[0])) return;
    setDepth(/w|^[a-z]/.test(expected) ? "w" : Number(/^\d/.exec(expected)?.[0] ?? 1));
  }, [expected, depths]);
  // 奇数阶用当前中心的颜色给按键上色，整体转动后颜色也跟着变
  const colorOf = (face: number) => {
    if (n % 2 === 0) return null;
    const mid = (n - 1) / 2;
    const p: Vec3 = [mid, mid, mid];
    p[face >> 1] = face & 1 ? 0 : n - 1;
    return session.state.colorAt(p, face);
  };
  return (
    <div class={session.sealed ? "keypad-wrap sealed" : "keypad-wrap"} data-want={depths > 1 && expected ? ("xyz".includes(expected[0]) ? "spin" : "layer") : undefined}>
      <div class="row">
      {session.rotations !== false && <div class="depths spins tray" role="group" aria-label={t("整体转动")}>
        <span>{t("整体转")}</span>
        {["x", "x'", "y", "y'", "z", "z'"].map((r) => (
          <button type="button" key={r} class={r === session.expected ? "wanted" : undefined} disabled={off} title={describeToken(r)} aria-label={`${r}, ${describeToken(r)}`} onClick={() => session.input(r)}>{r}</button>
        ))}
      </div>}
      {(depths > 1 || session.wide) && (
        <div class="depths layers tray" role="group" aria-label={t("转第几层")}>
          <span>{t("转第几层")}</span>
          {Array.from({ length: depths }, (_, i) => i + 1).map((d) => (
            <button type="button" key={d} aria-pressed={d === layer} onClick={() => setDepth(d)}>{d}</button>
          ))}
          <button type="button" aria-pressed={layer === "w"} onClick={() => setDepth("w")}>{t("外两层")}</button>
        </div>
      )}
      {session.slice && <div class="depths tray" role="group" aria-label={t("中间那层")}>
        <span>{t("中层")}</span>
        {["M", "M'"].map((m) => (
          <button type="button" key={m} class={m === expected ? "wanted" : undefined} disabled={off} title={describeToken(m)} aria-label={`${m}, ${describeToken(m)}`} onClick={() => session.input(m)}>{m}</button>
        ))}
      </div>}
      </div>
      <div class="keypad" role="group" aria-label={t("转动按键")}>
        {["", "'"].map((prime) => FACES.map(({ key, face }) => {
          const token = layer === "w" ? `${n === 3 ? key.toLowerCase() : `${key}w`}${prime}` : `${layer > 1 ? layer : ""}${key}${prime}`;
          const c = colorOf(face);
          return (
            <button
              type="button" key={token} class={token === session.expected ? "sticker-key wanted" : "sticker-key"} disabled={off}
              style={{ "--sticker": c === null ? "#fff" : stickers.hex[c], "--on-sticker": c === null ? "#16181d" : stickers.ink(c) }}
              title={describeToken(token)}
              aria-label={`${token}, ${describeToken(token)}${c === null ? "" : `, ${t("{color}色中心", { color: t(COLOR_NAMES[c]) })}`}`}
              onClick={() => session.input(token)}
            >{token}</button>
          );
        }))}
      </div>
    </div>
  );
}

/** full：可以让教练一路演示到复原 */
export function Coach({ session, full = true }: { session: Session; full?: boolean }) {
  const stages = stagesFor(session.order);
  if (!session.canCoach)
    return (
      <section class="panel-block">
        <h2>{t("{n} 阶怎么复原？", { n: session.order })}</h2>
        <p>{t("教练目前会教二阶到五阶。更高阶用降阶法：拼中心，配棱，再当成三阶来拧。")}</p>
        <a class="button" href="#/learn/nxn/method">{t("看高阶教程")}</a>
      </section>
    );
  if (!session.coaching)
    return (
      <section class="panel-block">
        <h2>{t("不知道下一步？")}</h2>
        <p>{t("教练会看懂你现在的魔方，每次只告诉你一小步，用的都是教程里教过的方法。")}</p>
        <button type="button" class="button" disabled={session.busy} onClick={() => session.setCoaching(true)}>{t("教我复原")}</button>
      </section>
    );
  const hint = session.hint;
  const current = !hint ? -1 : hint.done ? stages.length : hint.stage;
  return (
    <section class="panel-block coach" aria-live="polite">
      <ol class="stages">
        {stages.map((s, i) => (
          <li key={s.id} class={i < current ? "done" : i === current ? "now" : ""} aria-current={i === current ? "step" : undefined}>
            <a href={`#/learn/${s.lesson}`}>{t(s.name)}</a>
          </li>
        ))}
      </ol>
      {!hint ? <p>{t("正在打乱……")}</p> : hint.done ? (
        <>
          <h2>{t("已经复原了")}</h2>
          <p>{t("打乱一次，再跟着走一遍，会越来越熟。")}</p>
        </>
      ) : (
        <>
          <h2>{hint.title()}</h2>
          <p>{hint.why()}{session.focusHidden && ` ${t("这一块现在在背面，拖动空白处转过去就能看到它在闪。")}`}</p>
          <Tokens tokens={hint.tokens} index={session.cursor} />
          <p class="now-text"><b>{hint.tokens[session.cursor]}</b> {describeToken(hint.tokens[session.cursor])}</p>
          <div class="row">
            {session.autoplay
              ? <button type="button" class="button" onClick={() => session.stopDemo()}>{t("停下")}</button>
              : <>
                  <button type="button" class="button" onClick={() => void session.demonstrate()}>{t("演示这一步")}</button>
                  {full && <button type="button" class="button quiet" onClick={() => void session.demonstrate(true)}>{t("一直演示到复原")}</button>}
                </>}
            <a class="link" href={`#/learn/${hint.lesson ?? stages[hint.stage].lesson}`}>{t("看这一课")}</a>
          </div>
        </>
      )}
      <button type="button" class="link" onClick={() => session.setCoaching(false)}>{t("关闭教练")}</button>
    </section>
  );
}

export function PlayDeck({ session, challenge }: { session: Session; /** 打乱是指定好的：不能换阶数，做完才能重来 */ challenge?: { title: string; done: boolean } }) {
  useStore(session);
  return (
    <>
      <div class="deck-top">
        {challenge ? <strong class="daily-date">{challenge.title}</strong> : <div class="orders tray" role="group" aria-label={t("魔方阶数")}>
          {ORDERS.map((n) => (
            <button type="button" key={n} aria-pressed={n === session.order} aria-label={t("{n} 阶", { n })} disabled={session.busy}
              onClick={() => session.setOrder(n)}>{n}</button>
          ))}
          <span>{t("阶")}</span>
        </div>}
        <Timer session={session} />
        {(!challenge || session.sealed || challenge.done) && <button type="button" class={challenge?.done ? "button quiet small narrow-only" : "button small narrow-only"} disabled={session.busy} onClick={() => void session.scramble()}>{session.busy ? t("正在打乱") : !challenge ? t("打乱") : challenge.done ? t("再拧一遍") : t("开始")}</button>}
      </div>
      <div class="deck-bottom">
        {session.hint && !session.hint.done && (
          <div class="deck-hint narrow-only">
            <strong>{session.hint.title()}</strong>
            <Tokens tokens={session.hint.tokens} index={session.cursor} />
          </div>
        )}
        <Keypad session={session} />
      </div>
    </>
  );
}

/** 键盘转动、撤销和重做 */
export function useTurnKeys(session: Session) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.target instanceof HTMLInputElement) return;
      const k = e.key.toLowerCase();
      if (e.metaKey || e.ctrlKey) {
        if (k === "z") { e.preventDefault(); e.shiftKey ? session.redo() : session.undo(); }
        return;
      }
      if (e.repeat) return;
      const prime = e.shiftKey ? "'" : "";
      if ("rludfb".includes(k) && k.length === 1) session.input(k.toUpperCase() + prime);
      else if ("xyz".includes(k) && k.length === 1) session.input(k + prime);
      else if ("mes".includes(k) && k.length === 1 && session.order % 2 && session.order === 3) session.input(k.toUpperCase() + prime);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [session]);
}

export function PlayPanel({ session, daily }: { session: Session; daily: Daily }) {
  useStore(session);
  useTurnKeys(session);

  return (
    <div class="panel-body">
      {!session.coaching && <ProgressCube />}
      <section class="panel-block">
        <div class="row">
          <button type="button" class="button" disabled={session.busy} onClick={() => void session.scramble()}>{session.busy ? t("正在打乱") : t("打乱")}</button>
          <button type="button" class="button quiet" disabled={!session.history.length || session.busy} onClick={() => session.undo()}>{t("撤销")}</button>
          <button type="button" class="button quiet" disabled={!session.redoStack.length || session.busy} onClick={() => session.redo()}>{t("重做")}</button>
          <button type="button" class="button quiet" disabled={session.busy || (session.solved && !session.history.length)} onClick={() => session.reset()}>{t("重置")}</button>
        </div>
        <p class="note">{session.timer === "ready" ? t("准备好了，转第一下就开始计时。") : t("打乱后，从你转的第一下开始计时。")}</p>
      </section>
      <Coach session={session} />
      {!session.coaching && <StickerSwitch />}
      {!session.coaching && <RecordsBlock order={session.order} />}
      {!session.coaching && <section class="panel-block">
        <h2>{t("每日挑战")}</h2>
        <p>{daily.doneToday ? t("今天的已经拧完了，连续 {n} 天。", { n: daily.streak }) : t("今天的三阶打乱还没拧，同一天所有人都一样。")}</p>
        <a class="button quiet" href="#/daily">{daily.doneToday ? t("看日历") : t("去拧今天的")}</a>
      </section>}
      {!session.coaching && <section class="panel-block">
        <h2>{t("花样图案")}</h2>
        <p>{t("棋盘、十字、方块套方块，跟着箭头几步就能拧出来。")}</p>
        <a class="button quiet" href="#/patterns">{t("去拧图案")}</a>
      </section>}
      {!session.coaching && <section class="panel-block">
        <h2>{t("手上有一颗打乱的魔方？")}</h2>
        <p>{t("把它的颜色点进来，教练会一步步带你复原它。")}</p>
        <a class="button quiet" href="#/solve">{t("复原手上的魔方")}</a>
      </section>}
      <section class="panel-block">
        <h2>{t("怎么操作")}</h2>
        <dl class="keys">
          <dt>{t("拖动魔方")}</dt><dd>{t("转动碰到的那一层")}</dd>
          <dt>{t("拖动空白处")}</dt><dd>{t("换个角度看，双击空白处回正")}</dd>
          <dt>{t("键盘 R L U D F B")}</dt><dd>{t("转对应的外层，按住 Shift 反向")}</dd>
          <dt>{t("键盘 X Y Z")}</dt><dd>{t("整个魔方换个朝向")}</dd>
          {session.order === 3 && <><dt>{t("键盘 M E S")}</dt><dd>{t("转中间层")}</dd></>}
        </dl>
      </section>
    </div>
  );
}
