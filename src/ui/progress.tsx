import { t } from "../i18n/t";
import { ALL_LESSONS } from "../content/courses";
import { STICKER_HEX } from "../stage/palette";
import { sound } from "../stage/sound";
import { Store, readLocal, useStore, writeLocal } from "../stage/store";

/** 学会的课程。每学会一课，进度魔方上就多一张贴纸 */
class Progress extends Store {
  learned: string[] = readLocal("learned", []);
  /** 刚学会的那一课，用来播放贴上去的动画 */
  fresh = "";

  has(id: string) { return this.learned.includes(id); }
  mark(id: string, on: boolean) {
    if (this.has(id) === on) return;
    this.learned = on ? [...this.learned, id] : this.learned.filter((x) => x !== id);
    this.fresh = on ? id : "";
    if (on) sound.sticker();
    writeLocal("learned", this.learned);
    this.emit();
  }
}
export const progress = new Progress();

/** 前、右、上三面各 9 格，正好 27 课 */
const CELLS = (() => {
  const flat = (x: number, y: number, z: number) => [50 + (x - z) * 43, 52 + (x + z) * 22 - y * 48];
  const out: { points: string; fill: string }[] = [];
  const add = (corners: number[][], fill: string) => {
    const cx = corners.reduce((a, p) => a + p[0], 0) / 4, cy = corners.reduce((a, p) => a + p[1], 0) / 4;
    out.push({ fill, points: corners.map(([x, y]) => `${(cx + (x - cx) * 0.86).toFixed(1)},${(cy + (y - cy) * 0.86).toFixed(1)}`).join(" ") });
  };
  const third = (i: number) => i / 3;
  for (const face of ["F", "R", "U"]) for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++) {
    const a = third(col), b = third(col + 1), c = third(row), d = third(row + 1);
    if (face === "F") add([flat(a, c, 1), flat(b, c, 1), flat(b, d, 1), flat(a, d, 1)], STICKER_HEX[4]);
    if (face === "R") add([flat(1, c, 1 - a), flat(1, c, 1 - b), flat(1, d, 1 - b), flat(1, d, 1 - a)], STICKER_HEX[0]);
    if (face === "U") add([flat(a, 1, 1 - c), flat(b, 1, 1 - c), flat(b, 1, 1 - d), flat(a, 1, 1 - d)], STICKER_HEX[2]);
  }
  return out;
})();

export function ProgressCube() {
  useStore(progress);
  const total = ALL_LESSONS.length;
  const count = ALL_LESSONS.filter((l) => progress.has(l.lesson.id)).length;
  const next = ALL_LESSONS.find((l) => !progress.has(l.lesson.id));
  return (
    <div class="progress">
      <svg viewBox="0 0 100 104" aria-hidden="true">
        <polygon points="50,4 93,26 93,74 50,96 7,74 7,26" fill="#16181d" stroke="#16181d" stroke-width="7" stroke-linejoin="round" />
        {CELLS.map((c, i) => <polygon key={`e${i}`} points={c.points} fill="#3a4150" />)}
        {CELLS.map((c, i) => {
          const id = ALL_LESSONS[i]?.lesson.id;
          return id && progress.has(id) ? <polygon key={id} points={c.points} fill={c.fill} class={id === progress.fresh ? "fresh" : undefined} /> : null;
        })}
      </svg>
      <div>
        <strong>{t("{n} / {total} 张贴纸", { n: count, total })}</strong>
        <p>{count === 0 ? t("每学会一课就贴上一张，把这颗魔方贴满。") : next ? <>{t("下一张：")}<a href={`#/learn/${next.lesson.id}`}>{t(next.lesson.title)}</a></> : t("全部贴满，你已经是会拧魔方的人了。")}</p>
      </div>
    </div>
  );
}
