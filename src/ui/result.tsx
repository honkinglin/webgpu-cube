import { t } from "../i18n/t";
import { useEffect, useRef, useState } from "preact/hooks";
import { stickers } from "../stage/palette";
import type { Daily } from "../stage/daily";
import type { Duel } from "../stage/duel";
import type { Session } from "../stage/session";
import { sound } from "../stage/sound";
import { useStore } from "../stage/store";
import { helpText } from "./records";
import { compare } from "./duel";
import { CubeState } from "../core/cube";
import { parseAlg } from "../core/notation";
import { CardButton, type Card } from "./card";
import { ShareButton, dailyLink, duelLink, duelText } from "./share";
import { SplitAdvice } from "./splits";
import { formatTime, sayTime } from "./text";

/** 贴纸形状的彩纸，落完自动停 */
export function Confetti() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!, g = canvas.getContext("2d");
    if (!g || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const dpr = Math.min(devicePixelRatio, 2), w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const bits = Array.from({ length: 90 }, (_, i) => ({
      x: w / 2, y: h * 0.55,
      vx: (Math.random() - 0.5) * w * 1.3, vy: -h * (0.7 + Math.random() * 0.9),
      size: 9 + Math.random() * 9, spin: (Math.random() - 0.5) * 12, tilt: Math.random() * 6, color: stickers.hex[i % 6],
    }));
    let raf = 0;
    const start = performance.now();
    const loop = () => {
      const sec = (performance.now() - start) / 1000;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      if (sec > 3) return;
      g.globalAlpha = Math.min(1, (3 - sec) * 2);
      for (const b of bits) {
        const drag = (1 - Math.exp(-1.6 * sec)) / 1.6;
        g.save();
        g.translate(b.x + b.vx * drag, b.y + b.vy * drag + h * 0.42 * sec * sec);
        g.rotate(b.spin * sec);
        g.scale(1, Math.cos(b.tilt + sec * 7));
        g.fillStyle = b.color;
        g.beginPath();
        g.roundRect(-b.size / 2, -b.size / 2, b.size, b.size, b.size / 4);
        g.fill();
        g.restore();
      }
      raf = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas class="confetti" ref={ref} aria-hidden="true" />;
}

/** 图上的二维码始终是这一道打乱，每日挑战过了当天也能比 */
function solveCard(session: Session, daily: boolean): Card {
  const solve = { order: session.order, alg: session.scrambled, ms: session.elapsed, help: session.help };
  return {
    title: daily ? t("每日挑战完成") : t("{n} 阶复原", { n: session.order }),
    big: sayTime(session.elapsed),
    facts: [t("{n} 步", { n: session.moveCount }), session.help ? helpText(session.help) : t("全靠自己"), ...(session.newBest ? [t("新的最佳成绩")] : [])],
    cube: new CubeState(session.order).applyAll(parseAlg(session.scrambled, session.order)),
    url: duelLink(solve), text: duelText(solve),
    invite: t("扫一扫，拧同一道打乱"), dare: t("看看谁更快"),
  };
}

export function Result({ session, daily, duel, onWin }: { session: Session; daily?: Daily; duel?: Duel; onWin: () => void }) {
  useStore(session);
  const done = session.timer === "done";
  const [open, setOpen] = useState(false);
  // 只在“刚刚复原”的一刻弹出，切换页面回来不会重复
  const was = useRef(done);
  useEffect(() => {
    if (done && !was.current) { setOpen(true); sound.win(); onWin(); }
    if (!done) setOpen(false);
    was.current = done;
  }, [done]);
  if (!open) return null;
  const solve = { order: session.order, alg: session.scrambled, ms: session.elapsed, help: session.help };
  const badges = [...(duel?.friend ? [compare(session.elapsed, duel.friend.ms)] : []), daily?.first ? t("今天的挑战完成了") : t("{n} 阶复原", { n: session.order }), ...(session.help === 2 ? [] : [session.help ? helpText(session.help) : t("全靠自己")]), ...(daily?.first ? [t("连续 {n} 天", { n: daily.streak })] : []), ...(session.newBest ? [t("新的最佳成绩")] : [])];
  return (
    <>
      <Confetti />
      <section class="result" role="status">
        <div class="result-head">
          <h2>{session.help === 2 ? t("复原了") : t("漂亮，复原了")}</h2>
          <dl class="result-stats">
            <div><dt>{t("用时")}</dt><dd>{formatTime(session.elapsed)}</dd></div>
            <div><dt>{t("步数")}</dt><dd>{session.moveCount}</dd></div>
          </dl>
        </div>
        <ul class="badges">{badges.map((b) => <li key={b}>{b}</li>)}</ul>
        {daily && !daily.first && <p class="note">{t("这次是重练，今天的成绩不变。")}</p>}
        {session.help === 2 && <p class="note">{t("用过教练演示，这次不计入最佳成绩。")}</p>}
        {session.order === 3 && session.help < 2 && (session.splits
          ? <SplitAdvice splits={session.splits} />
          : <p class="note">{t("这次分不出步骤。先拼一面的十字，再拼前两层，最后拼顶层，就能看到每一步用了多久。")}</p>)}
        <div class="row">
          <button type="button" class={daily || duel ? "button quiet" : "button"} onClick={() => void session.scramble()}>{daily || duel ? t("再拧一遍") : t("再来一把")}</button>
          {daily?.first
            ? <ShareButton url={dailyLink()} text={t("今天的每日挑战我用了 {time}，你来试试？", { time: sayTime(session.elapsed) })} label={t("发给朋友")} />
            : solve.alg && <ShareButton url={duelLink(solve)} text={duelText(solve)} label={t("发给朋友")} />}
          {solve.alg && <CardButton card={solveCard(session, !!daily?.first)} />}
          <button type="button" class="button quiet" onClick={() => setOpen(false)}>{t("关闭")}</button>
        </div>
      </section>
    </>
  );
}
