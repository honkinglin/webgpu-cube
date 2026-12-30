import { Store, readLocal, writeLocal } from "../stage/store";
import { setDict, t } from "./t";

export type Lang = "zh" | "en";

/** 没手动选过就跟随浏览器；中文浏览器显示中文，其余显示英文 */
class I18n extends Store {
  lang: Lang = "zh";

  /** 首次渲染前调用。英文包按需下载，中文用户不用多载 */
  async start() {
    const chosen = readLocal<string | null>("lang", null);
    const lang = chosen === "zh" || chosen === "en" ? chosen : /^zh\b/i.test(navigator.language) ? "zh" : "en";
    await this.apply(lang);
  }
  async toggle() {
    const next = this.lang === "zh" ? "en" : "zh";
    if (await this.apply(next)) writeLocal("lang", next);
  }
  private async apply(lang: Lang): Promise<boolean> {
    try {
      setDict(lang === "en" ? (await import("./en")).en : null);
    } catch {
      return false; // 断网等原因下载失败时保持原来的语言
    }
    this.lang = lang;
    document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
    document.title = t("拧一下：在线魔方与复原教程");
    document.querySelector('meta[name="description"]')?.setAttribute("content",
      t("打开网页就能拧的 3D 魔方，2 到 10 阶。从零开始的复原教程、经过验证的公式库，还有一步步带你复原的教练。"));
    this.emit();
    return true;
  }
}
export const i18n = new I18n();
