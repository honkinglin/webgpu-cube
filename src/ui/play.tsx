import { useEffect, useReducer, useState } from "preact/hooks";
import { COLOR_NAMES, type Vec3 } from "../core/cube";
import { describeToken } from "../core/notation";
import { stagesFor } from "../core/coach";
import { ORDERS, type Session } from "../stage/session";
import { STICKER_HEX } from "../stage/palette";
import { readLocal, useStore, writeLocal } from "../stage/store";
import { ProgressCube } from "./progress";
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
  const best = session.best[session.order];
  return (
    <div class="timer">
      <output class="timer-value" aria-label="用时">{formatTime(session.time)}</output>
      <p class="timer-meta">
        {session.moveCount} 步{best ? `，${session.order} 阶最佳 ${formatTime(best)}` : ""}
      </p>
    </div>
  );
}

const FACES = [
  { key: "L", face: 1 }, { key: "R", face: 0 }, { key: "U", face: 2 },
  { key: "D", face: 3 }, { key: "F", face: 4 }, { key: "B", face: 5 },
];

function Keypad({ session }: { session: Session }) {
  const [depth, setDepth] = useState(1);
  const n = session.order;
  const depths = Math.floor(n / 2);
  const layer = Math.min(depth, depths);
  // 奇数阶用当前中心的颜色给按键上色，整体转动后颜色也跟着变
  const colorOf = (face: number) => {
    if (n % 2 === 0) return null;
    const mid = (n - 1) / 2;
    const p: Vec3 = [mid, mid, mid];
    p[face >> 1] = face & 1 ? 0 : n - 1;
    return session.state.colorAt(p, face);
  };
  return (
    <div class="keypad-wrap">
      <div class="row">
      <div class="depths" role="group" aria-label="整体转动">
        <span>整体转</span>
        {["x", "x'", "y", "y'", "z", "z'"].map((t) => (
          <button type="button" key={t} disabled={session.busy} title={describeToken(t)} aria-label={`${t}，${describeToken(t)}`} onClick={() => session.input(t)}>{t}</button>
        ))}
      </div>
      {depths > 1 && (
        <div class="depths" role="group" aria-label="转第几层">
          <span>转第几层</span>
          {Array.from({ length: depths }, (_, i) => i + 1).map((d) => (
            <button type="button" key={d} aria-pressed={d === layer} onClick={() => setDepth(d)}>{d}</button>
          ))}
        </div>
      )}
      </div>
      <div class="keypad" role="group" aria-label="转动按键">
        {["", "'"].map((prime) => FACES.map(({ key, face }) => {
          const token = `${layer > 1 ? layer : ""}${key}${prime}`;
          const c = colorOf(face);
          return (
            <button
              type="button" key={token} class="sticker-key" disabled={session.busy}
              style={{ "--sticker": c === null ? "#fff" : STICKER_HEX[c], "--on-sticker": c !== null && [0, 4, 5].includes(c) ? "#fff" : "#1a171c" }}
              title={describeToken(token)}
              aria-label={`${token}，${describeToken(token)}${c === null ? "" : `，${COLOR_NAMES[c]}色中心`}`}
              onClick={() => session.input(token)}
            >{key}{prime}</button>
          );
        }))}
      </div>
    </div>
  );
}

function Coach({ session }: { session: Session }) {
  const stages = stagesFor(session.order);
  if (!session.canCoach)
    return (
      <section class="panel-block">
        <h2>{session.order} 阶怎么复原？</h2>
        <p>教练目前会教二阶和三阶。更高阶用降阶法：拼中心，配棱，再当成三阶来拧。</p>
        <a class="button" href={session.order === 4 ? "#/learn/4x4/centers" : session.order === 5 ? "#/learn/5x5/centers" : "#/learn/nxn/method"}>看{session.order > 5 ? "高阶" : ` ${session.order} 阶`}教程</a>
      </section>
    );
  if (!session.coaching)
    return (
      <section class="panel-block">
        <h2>不知道下一步？</h2>
        <p>教练会看懂你现在的魔方，每次只告诉你一小步，用的都是教程里教过的方法。</p>
        <button type="button" class="button" disabled={session.busy} onClick={() => session.setCoaching(true)}>教我复原</button>
      </section>
    );
  const hint = session.hint;
  const current = !hint ? -1 : hint.done ? stages.length : hint.stage;
  return (
    <section class="panel-block coach" aria-live="polite">
      <ol class="stages">
        {stages.map((s, i) => (
          <li key={s.id} class={i < current ? "done" : i === current ? "now" : ""} aria-current={i === current ? "step" : undefined}>
            <a href={`#/learn/${s.lesson}`}>{s.name}</a>
          </li>
        ))}
      </ol>
      {!hint ? <p>正在打乱……</p> : hint.done ? (
        <>
          <h2>已经复原了</h2>
          <p>打乱一次，再跟着走一遍，会越来越熟。</p>
        </>
      ) : (
        <>
          <h2>{hint.title}</h2>
          <p>{hint.why}{session.focusHidden && " 这一块现在在背面，拖动空白处转过去就能看到它在闪。"}</p>
          <Tokens tokens={hint.tokens} index={session.cursor} />
          <p class="now-text">现在做 <b>{hint.tokens[session.cursor]}</b>：{describeToken(hint.tokens[session.cursor])}</p>
          <div class="row">
            {session.autoplay
              ? <button type="button" class="button" onClick={() => session.stopDemo()}>停下</button>
              : <>
                  <button type="button" class="button" onClick={() => void session.demonstrate()}>演示这一步</button>
                  <button type="button" class="button quiet" onClick={() => void session.demonstrate(true)}>一直演示到复原</button>
                </>}
            <a class="link" href={`#/learn/${stages[hint.stage].lesson}`}>看这一课</a>
          </div>
        </>
      )}
      <button type="button" class="link" onClick={() => session.setCoaching(false)}>关闭教练</button>
    </section>
  );
}

export function PlayDeck({ session }: { session: Session }) {
  useStore(session);
  return (
    <>
      <div class="deck-top">
        <div class="orders" role="group" aria-label="魔方阶数">
          {ORDERS.map((n) => (
            <button type="button" key={n} aria-pressed={n === session.order} aria-label={`${n} 阶`} disabled={session.busy}
              onClick={() => session.setOrder(n)}>{n}</button>
          ))}
          <span>阶</span>
        </div>
        <Timer session={session} />
        <button type="button" class="button small narrow-only" disabled={session.busy} onClick={() => void session.scramble()}>{session.busy ? "正在打乱" : "打乱"}</button>
      </div>
      <div class="deck-bottom">
        {session.hint && !session.hint.done && (
          <div class="deck-hint narrow-only">
            <strong>{session.hint.title}</strong>
            <Tokens tokens={session.hint.tokens} index={session.cursor} />
          </div>
        )}
        <Keypad session={session} />
      </div>
    </>
  );
}

export function PlayPanel({ session }: { session: Session }) {
  useStore(session);
  const [welcome, setWelcome] = useState(() => !readLocal("welcomed", false));
  const dismiss = () => { writeLocal("welcomed", true); setWelcome(false); };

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

  return (
    <div class="panel-body">
      {welcome && !session.coaching && (
        <section class="panel-block">
          <h1>人人都能拧好一个魔方</h1>
          <p>拖动魔方试试手感。没拧过也没关系，教程从认识魔方开始，一步一步带你复原。</p>
          <div class="row">
            <a class="button" href="#/learn/basics/pieces" onClick={dismiss}>从零开始学</a>
            <button type="button" class="link" onClick={dismiss}>先自己玩</button>
          </div>
        </section>
      )}
      {!welcome && !session.coaching && <ProgressCube />}
      <section class="panel-block">
        <div class="row">
          <button type="button" class="button" disabled={session.busy} onClick={() => void session.scramble()}>{session.busy ? "正在打乱" : "打乱"}</button>
          <button type="button" class="button quiet" disabled={!session.history.length || session.busy} onClick={() => session.undo()}>撤销</button>
          <button type="button" class="button quiet" disabled={!session.redoStack.length || session.busy} onClick={() => session.redo()}>重做</button>
          <button type="button" class="button quiet" disabled={session.busy || (session.solved && !session.history.length)} onClick={() => session.reset()}>重置</button>
        </div>
        <p class="note">{session.timer === "ready" ? "准备好了，转第一下就开始计时。" : "打乱后，从你转的第一下开始计时。"}</p>
      </section>
      <Coach session={session} />
      <section class="panel-block">
        <h2>怎么操作</h2>
        <dl class="keys">
          <dt>拖动魔方</dt><dd>转动碰到的那一层</dd>
          <dt>拖动空白处</dt><dd>换个角度看，双击空白处回正</dd>
          <dt>键盘 R L U D F B</dt><dd>转对应的外层，按住 Shift 反向</dd>
          <dt>键盘 X Y Z</dt><dd>整个魔方换个朝向</dd>
          {session.order === 3 && <><dt>键盘 M E S</dt><dd>转中间层</dd></>}
        </dl>
      </section>
    </div>
  );
}
