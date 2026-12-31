import { t } from "../i18n/t";
import { stickers } from "../stage/palette";
import { useStore } from "../stage/store";

/** 与着色器里 glyph 画的符号一致：红三角、橙圆环、白留空、黄圆点、绿横杠、蓝叉 */
const SHAPES = ["M12 5l7 13H5z", "M12 4a8 8 0 1 0 .01 0zM12 8.5a3.5 3.5 0 1 1-.01 0z", "", "M12 6a6 6 0 1 0 .01 0z", "M4 9.5h16v5H4z", "M6.8 4L12 9.2 17.2 4 20 6.8 14.8 12l5.2 5.2-2.8 2.8L12 14.8 6.8 20 4 17.2 9.2 12 4 6.8z"];

/** 易分辨配色下，界面里的贴纸也带上符号 */
export const Symbol = ({ color }: { color: number }) =>
  stickers.clear && SHAPES[color] ? <svg class="symbol" viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d={SHAPES[color]} /></svg> : null;

export function StickerSwitch() {
  useStore(stickers);
  return (
    <section class="panel-block sticker-switch">
      <h2>{t("贴纸配色")}</h2>
      <div class="tray" role="group" aria-label={t("贴纸配色")}>
        <button type="button" aria-pressed={!stickers.clear} onClick={() => stickers.set(false)}>{t("标准")}</button>
        <button type="button" aria-pressed={stickers.clear} onClick={() => stickers.set(true)}>{t("易分辨")}</button>
      </div>
      <p class="note">{t("红绿或黄橙容易看混时，换成易分辨的一套：明暗差得更开，每种颜色还带一个小符号。")}</p>
    </section>
  );
}
