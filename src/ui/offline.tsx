import { t } from "../i18n/t";
import { Store, useStore } from "../stage/store";

interface InstallEvent extends Event { prompt(): Promise<{ outcome: string }> }

/** 离线使用：登记 sw.js，记下能不能装到桌面 */
class Offline extends Store {
  ready = false;
  installer: InstallEvent | null = null;
  /** 已经是从桌面图标打开的 */
  readonly standalone = matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
  /** 苹果手机和平板没有安装按钮，只能从分享菜单添加 */
  readonly apple = /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

  async start() {
    if (!("serviceWorker" in navigator)) return;
    addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); this.installer = e as InstallEvent; this.emit(); });
    addEventListener("appinstalled", () => { this.installer = null; this.emit(); });
    try {
      await navigator.serviceWorker.register("./sw.js");
      const { active } = await navigator.serviceWorker.ready;
      this.ready = true;
      this.emit();
      await document.fonts.ready;
      active?.postMessage({ type: "fonts", urls: performance.getEntriesByType("resource").map((r) => r.name).filter((u) => u.includes(".woff2")) });
    } catch { /* 隐私模式等情况下不能离线，照常联网使用 */ }
  }
  async install() {
    const e = this.installer;
    this.installer = null;
    this.emit();
    await e?.prompt();
  }
}
export const offline = new Offline();

export function OfflineNote() {
  useStore(offline);
  if (!offline.ready || offline.standalone) return null;
  return (
    <p class="note offline">
      {t("已经存到本机，断网也能打开。")}
      {offline.installer && <button type="button" class="link" onClick={() => void offline.install()}>{t("装到桌面")}</button>}
      {offline.apple && <> {t("在浏览器的分享菜单里选“添加到主屏幕”，就能像应用一样打开。进度会和浏览器里的分开存。")}</>}
    </p>
  );
}
