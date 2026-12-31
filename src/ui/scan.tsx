import { useEffect, useRef, useState } from "preact/hooks";
import { stagesFor } from "../core/coach";
import { B, COLOR_NAMES, D, F, L, R, U } from "../core/cube";
import { describeToken } from "../core/notation";
import { msg, t } from "../i18n/t";
import { stickers } from "../stage/palette";
import { SCAN_FACES, type Scan, type ScanOrder } from "../stage/scan";
import { sound } from "../stage/sound";
import { useStore } from "../stage/store";
import { Confetti } from "./result";
import { StickerSwitch, Symbol } from "./stickers";
import { Tokens } from "./text";

/** 每一面该怎么拿。三阶认中心颜色，二阶没有中心，只能说怎么转过去 */
const HOLD_3: Record<number, string> = {
  [F]: msg("绿色中心对着你，黄色中心朝上。"),
  [R]: msg("橙色中心对着你，黄色中心仍然朝上。"),
  [B]: msg("蓝色中心对着你，黄色中心仍然朝上。"),
  [L]: msg("红色中心对着你，黄色中心仍然朝上。"),
  [U]: msg("黄色中心对着你，绿色中心在下面。"),
  [D]: msg("白色中心对着你，绿色中心在上面。"),
};
const HOLD_2: Record<number, string> = {
  [F]: msg("随便挑一面对着自己，它就是正面。记住现在的拿法，后面都从它开始。"),
  [R]: msg("整个魔方向左转一次，让刚才的右面对着你。顶面不变。"),
  [B]: msg("再向左转一次，让背面对着你。顶面不变。"),
  [L]: msg("再向左转一次，让左面对着你。顶面不变。"),
  [U]: msg("再向左转一次，回到正面。然后把顶面往下翻到眼前，正面就到了下边。"),
  [D]: msg("先翻回正面。然后把底面往上翻到眼前，正面就到了上边。"),
};
const KEYS = "rowygb";
/** 颜色按键的顺序：先放好找的白和黄 */
const PALETTE = [U, D, F, B, R, L];

const paintOf = (c: number) => (c < 0 ? undefined : { "--sticker": stickers.hex[c], "--on-sticker": stickers.ink(c) });

function MiniFace({ scan, face }: { scan: Scan; face: number }) {
  return (
    <span class="mini-face" style={{ "--n": scan.order }} aria-hidden="true">
      {scan.grid[face].map((c, i) => <i key={i} class={c < 0 ? "blank" : undefined} style={paintOf(c)} />)}
    </span>
  );
}

function Palette({ scan }: { scan: Scan }) {
  return (
    <div class="palette" role="group" aria-label={t("选颜色")}>
      {PALETTE.map((c) => {
        const left = scan.left(c);
        return (
          <button type="button" key={c} class="sticker-key" style={paintOf(c)} disabled={scan.cursor < 0} onClick={() => { scan.paint(c); sound.turn(); }}>
            <b><Symbol color={c} />{t(COLOR_NAMES[c])}</b>
            <small>{left > 0 ? t("差 {n}", { n: left }) : left < 0 ? t("多 {n}", { n: -left }) : t("齐了")}</small>
          </button>
        );
      })}
    </div>
  );
}

function Entry({ scan }: { scan: Scan }) {
  const { face, order, problems } = scan;
  const full = scan.faceDone(face), last = scan.at === 5;
  const unfinished = SCAN_FACES.findIndex((f) => !scan.faceDone(f));
  return (
    <div class="panel-body scan">
      <div class="scan-head">
        <h1>{t("复原手上的魔方")}</h1>
        <div class="tray" role="group" aria-label={t("魔方阶数")}>
          {([2, 3] as ScanOrder[]).map((n) => <button type="button" key={n} aria-pressed={n === order} onClick={() => scan.setOrder(n)}>{t("{n} 阶", { n })}</button>)}
        </div>
      </div>
      <nav class="scan-faces" aria-label={t("六个面")}>
        {SCAN_FACES.map((f, i) => (
          <button type="button" key={f} aria-current={i === scan.at ? "step" : undefined} class={problems?.some((p) => p.cells.some((c) => c.face === f)) ? "bad" : undefined}
            aria-label={scan.faceDone(f) ? t("第 {n} 面，已填好", { n: i + 1 }) : t("第 {n} 面", { n: i + 1 })} onClick={() => scan.goFace(i)}>
            <MiniFace scan={scan} face={f} />
          </button>
        ))}
      </nav>
      {problems && (
        <section class="scan-problems" role="alert">
          <h2>{problems.length ? t("有地方对不上") : t("改好了，再检查一次")}</h2>
          <ul>
            {problems.map((p, i) => (
              <li key={i}>{p.text()} {p.cells.length > 0 && <button type="button" class="link" onClick={() => scan.visit(p)}>{t("去看这一块")}</button>}</li>
            ))}
          </ul>
        </section>
      )}
      <div class="scan-hold" aria-live="polite">
        <strong>{t("第 {n} 面，共 6 面", { n: scan.at + 1 })}</strong>
        <p>{t((order === 3 ? HOLD_3 : HOLD_2)[face])}</p>
      </div>
      <div class="scan-entry">
        <div class="scan-grid" style={{ "--n": order }} role="group" aria-label={t("这一面的颜色")}>
          {scan.grid[face].map((c, i) => (
            <button type="button" key={i} disabled={scan.locked(i)} aria-pressed={i === scan.cursor}
              class={`${c < 0 ? "blank" : ""}${scan.marked({ face, index: i }) ? " bad" : ""}`} style={paintOf(c)}
              aria-label={t("第 {r} 行第 {c} 格，{color}", { r: Math.floor(i / order) + 1, c: (i % order) + 1, color: c < 0 ? t("还没填") : t(COLOR_NAMES[c]) })}
              onClick={() => scan.pickCell({ face, index: i })}>{c >= 0 && <Symbol color={c} />}</button>
          ))}
        </div>
        <Palette scan={scan} />
      </div>
      <p class="note">{full ? t("和手上这一面比一比，一样就继续。点格子可以改。") : t("从左上角开始，看到什么颜色就点什么颜色，会自动跳到下一格。")}</p>
      <div class="scan-nav">
        {scan.filled && (last || problems)
          ? <button type="button" class="button" onClick={() => scan.check()}>{problems ? t("重新检查") : t("检查并开始复原")}</button>
          : last && full
            ? <button type="button" class="button" onClick={() => scan.goFace(unfinished)}>{t("去填第 {n} 面", { n: unfinished + 1 })}</button>
            : <button type="button" class="button" disabled={!full} onClick={() => scan.goFace(scan.at + 1)}>{t("下一面")}</button>}
        <button type="button" class="button quiet" disabled={!scan.started} onClick={() => scan.erase()}>{t("退一格")}</button>
      </div>
      <StickerSwitch />
      {scan.started && <button type="button" class="link" onClick={() => scan.clear()}>{t("全部清空")}</button>}
    </div>
  );
}

function Solve({ scan }: { scan: Scan }) {
  const stages = stagesFor(scan.order);
  const h = scan.active;
  if (!h) return (
    <div class="panel-body scan">
      <h1>{scan.steps ? t("你的魔方复原了") : t("它已经是复原的")}</h1>
      <p>{scan.steps ? t("一共转了 {n} 步。用的都是教程里教的方法，学会以后就能自己来。", { n: scan.steps }) : t("六面都是同色。打乱它，再录入一次。")}</p>
      <div class="scan-nav">
        <button type="button" class="button" onClick={() => scan.restart()}>{t("再录一颗")}</button>
        <a class="button quiet" href={`#/learn/${stages[0].lesson}`}>{t("学会自己复原")}</a>
      </div>
      {scan.canUndo && <button type="button" class="link" onClick={() => scan.back()}>{t("退回上一步")}</button>}
    </div>
  );
  const token = h.tokens[scan.step];
  return (
    <div class="panel-body scan">
      <ol class="stages">
        {stages.map((s, i) => (
          <li key={s.id} class={i < h.stage ? "done" : i === h.stage ? "now" : ""} aria-current={i === h.stage ? "step" : undefined}>
            <a href={`#/learn/${s.lesson}`}>{t(s.name)}</a>
          </li>
        ))}
      </ol>
      {!scan.steps && <p class="tip">{scan.order === 3
        ? t("拿好魔方：黄色中心朝上，绿色中心对着你，和画面一样。")
        : t("拿好魔方：回到录第一面时的拿法，和画面一样。")}</p>}
      <section class="scan-turn" aria-live="polite">
        <span class="scan-token">{token}</span>
        <p>{describeToken(token)}</p>
      </section>
      <div class="scan-nav">
        <button type="button" class="button" onClick={() => scan.next()}>{t("手上转好了")}</button>
        <button type="button" class="button quiet" disabled={!scan.canUndo} onClick={() => scan.back()}>{t("退回上一步")}</button>
      </div>
      <section class="panel-block">
        <h2>{h.title()}</h2>
        <Tokens tokens={h.tokens} index={scan.step} />
        <p>{h.why()}</p>
        {h.tokens.length - scan.step > 1 && <button type="button" class="link" onClick={() => scan.finishHint()}>{t("这一整段都转好了")}</button>}
      </section>
      <section class="panel-block">
        <p class="note">{t("每转一步，都看看手上的魔方和画面是不是一样。转错了就把手上的转回来。实在对不上，重新录入就行。")}</p>
        <button type="button" class="link" onClick={() => scan.restart()}>{t("重新录入")}</button>
      </section>
    </div>
  );
}

export function ScanDeck({ scan }: { scan: Scan }) {
  useStore(scan);
  const won = !!scan.hint?.done && scan.steps > 0;
  const [party, setParty] = useState(false);
  // 只在刚刚复原的一刻庆祝，切换页面回来不会重复
  const was = useRef(won);
  useEffect(() => {
    if (won && !was.current) { sound.win(); setParty(true); }
    if (!won) setParty(false);
    was.current = won;
  }, [won]);
  return party ? <Confetti /> : null;
}

export function ScanPanel({ scan }: { scan: Scan }) {
  useStore(scan);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.metaKey || e.ctrlKey || scan.state) return;
      const c = e.key.length === 1 ? KEYS.indexOf(e.key.toLowerCase()) : -1;
      if (c >= 0) scan.paint(c);
      else if (e.key === "Backspace") scan.erase();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [scan]);
  return scan.state ? <Solve scan={scan} /> : <Entry scan={scan} />;
}
