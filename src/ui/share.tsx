import { useEffect, useState } from "preact/hooks";
import { encodeChallenge, type Challenge } from "../core/share";
import { t } from "../i18n/t";
import { sayTime } from "./text";

const site = () => location.origin + location.pathname;
export const duelLink = (c: Challenge) => `${site()}#/duel/${encodeChallenge(c)}`;
export const patternLink = (id: string) => `${site()}#/patterns/${id}`;
export const graduateLink = (order: number) => `${site()}#/graduate/${order}`;
export const dailyLink = () => `${site()}#/daily`;
export const duelText = (c: Challenge) => t("这颗 {n} 阶魔方我用了 {time}，你来试试？", { n: c.order, time: sayTime(c.ms) });

/** 手机上打开系统的分享菜单，电脑上复制链接；都不行就显示出来手动复制 */
export function ShareButton({ url, text, label, small = false }: { url: string; text: string; label: string; small?: boolean }) {
  const [state, setState] = useState<"" | "copied" | "manual">("");
  useEffect(() => setState(""), [url]);
  const send = async () => {
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      try { return await navigator.share({ text, url }); }
      catch (e) { if ((e as Error).name === "AbortError") return; }
    }
    try {
      await navigator.clipboard.writeText(`${text} ${url}`);
      setState("copied");
    } catch { setState("manual"); }
  };
  if (state === "manual") return <input class="share-link" readOnly value={url} aria-label={t("链接，请手动复制")} onFocus={(e) => e.currentTarget.select()} />;
  return <button type="button" class={small ? "button small quiet" : "button quiet"} onClick={() => void send()}><span aria-live="polite">{state ? t("链接已复制") : label}</span></button>;
}
