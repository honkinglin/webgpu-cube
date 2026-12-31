import { i18n } from "../i18n";
import { t } from "../i18n/t";
import { Fragment } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { describeToken, tokenize } from "../core/notation";

/** 正文里用反引号包住的部分排成公式 */
export function Rich({ children }: { children: string }) {
  return <>{children.split("`").map((part, i) => (i % 2 ? <code class="alg-inline" key={i}>{part}</code> : part))}</>;
}

export function Tokens({ tokens, index, onPick }: { tokens: string[]; index: number; onPick?: (i: number) => void }) {
  const list = useRef<HTMLOListElement>(null);
  // 公式比容器长时，让当前这一格保持可见；只滚动列表自己，不动页面
  useEffect(() => {
    const el = list.current, cur = el?.children[Math.min(index, tokens.length - 1)] as HTMLElement | undefined;
    if (!el || !cur) return;
    el.scrollLeft = cur.offsetLeft - el.offsetLeft - el.clientWidth / 2;
    el.scrollTop = cur.offsetTop - el.offsetTop - el.clientHeight / 2;
  }, [index, tokens]);
  return (
    <ol class="tokens" ref={list}>
      {tokens.map((x, i) => {
        const cls = i < index ? "token done" : i === index ? "token now" : "token";
        const label = t("第 {n} 步 {token}，{text}", { n: i + 1, token: x, text: describeToken(x) });
        return (
          <li key={i}>
            {onPick
              ? <button type="button" class={cls} aria-label={label} title={describeToken(x)} onClick={() => onPick(i)}>{x}</button>
              : <span class={cls} title={describeToken(x)}>{x}</span>}
          </li>
        );
      })}
    </ol>
  );
}

export const AlgText = ({ alg }: { alg: string }) => (
  <span class="alg-text">{tokenize(alg).map((x, i) => <Fragment key={i}><span>{x}</span>{" "}</Fragment>)}</span>
);

/** 日期跟随当前语言 */
export const formatDate = (d: Date, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(i18n.lang === "zh" ? "zh-CN" : "en", options).format(d);

/** 写在句子里的用时，不到一分钟的带上单位 */
export const sayTime = (ms: number) => (ms < 60000 ? t("{n} 秒", { n: formatTime(ms) }) : formatTime(ms));

export function formatTime(ms: number) {
  const cs = Math.floor(ms / 10);
  const m = Math.floor(cs / 6000), s = Math.floor(cs / 100) % 60, c = cs % 100;
  const tail = `${String(s).padStart(m ? 2 : 1, "0")}.${String(c).padStart(2, "0")}`;
  return m ? `${m}:${tail}` : tail;
}
