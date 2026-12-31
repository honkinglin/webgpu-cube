import { t } from "../i18n/t";
import type { Duel } from "../stage/duel";
import { useStore } from "../stage/store";
import { Coach, useTurnKeys } from "./play";
import { helpText } from "./records";
import { ShareButton, duelLink, duelText } from "./share";
import { formatTime, sayTime } from "./text";

/** 我和朋友差多少 */
export function compare(mine: number, friend: number) {
  // 链接里只精确到百分之一秒
  const gap = Math.floor(mine / 10) * 10 - friend;
  return gap === 0 ? t("和朋友一样快") : gap < 0 ? t("比朋友快 {time}", { time: sayTime(-gap) }) : t("比朋友慢 {time}", { time: sayTime(gap) });
}

export function DuelPanel({ duel }: { duel: Duel }) {
  useStore(duel);
  useTurnKeys(duel);
  const { friend, mine, sealed, busy } = duel;
  if (!friend) return (
    <div class="panel-body">
      <section class="panel-block">
        <h1>{t("这个链接不完整")}</h1>
        <p>{t("可能是复制时少了一段，请朋友再发一次。")}</p>
        <a class="button" href="#/play">{t("自己拧一颗")}</a>
      </section>
    </div>
  );
  const back = mine && { order: friend.order, alg: friend.alg, ...mine };
  return (
    <div class="panel-body">
      <section class="panel-block">
        <h1>{t("朋友的 {n} 阶打乱", { n: friend.order })}</h1>
        <dl class="stats">
          <div><dt>{t("朋友用时")}</dt><dd>{formatTime(friend.ms)}</dd>{friend.help > 0 && <dd class="help">{helpText(friend.help)}</dd>}</div>
          {mine && <div><dt>{t("我最快")}</dt><dd>{formatTime(mine.ms)}</dd>{mine.help > 0 && <dd class="help">{helpText(mine.help)}</dd>}</div>}
        </dl>
        <p>{mine ? t("你{result}。", { result: compare(mine.ms, friend.ms) }) : t("你会拿到完全一样的打乱，看看谁更快。")}</p>
        <div class="row">
          {(sealed || mine) && <button type="button" class={mine ? "button quiet" : "button"} disabled={busy} onClick={() => void duel.scramble()}>{busy ? t("正在打乱") : mine ? t("再拧一遍") : t("开始")}</button>}
          {back && <ShareButton url={duelLink(back)} text={duelText(back)} label={t("把我的成绩发回去")} />}
          {!sealed && <button type="button" class="button quiet" disabled={busy || !duel.history.length} onClick={() => duel.undo()}>{t("撤销")}</button>}
          {!sealed && <button type="button" class="button quiet" disabled={busy || !duel.redoStack.length} onClick={() => duel.redo()}>{t("重做")}</button>}
        </div>
        {duel.timer === "ready" && <p class="note">{duel.elapsed ? t("计时暂停了，转下一下就接着计。") : t("准备好了，转第一下就开始计时。")}</p>}
        <p class="note">{t("朋友的用时写在链接里，网站没有核对过。")}</p>
      </section>
      {!sealed && duel.timer !== "done" && <Coach session={duel} full={false} />}
    </div>
  );
}
