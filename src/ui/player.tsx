import { msg, t } from "../i18n/t";
import { describeToken } from "../core/notation";
import type { Player, Speed } from "../stage/player";
import { useStore } from "../stage/store";
import { Tokens } from "./text";

const SPEEDS: [Speed, string][] = [["slow", msg("慢")], ["normal", msg("中")], ["fast", msg("快")]];

export function PlayerDeck({ player }: { player: Player }) {
  useStore(player);
  if (!player.key) return null;
  const { index, tokens, playing } = player;
  const end = index >= tokens.length;
  return (
    <div class="player">
      <div class="player-head">
        <strong>{t(player.title)}</strong>
        <div class="depths tray" role="group" aria-label={t("播放速度")}>
          {SPEEDS.map(([k, name]) => (
            <button type="button" key={k} aria-pressed={player.speed === k}  onClick={() => player.setSpeed(k)}>{t(name)}</button>
          ))}
        </div>
      </div>
      <Tokens tokens={tokens} index={index} onPick={(i) => player.seek(i)} />
      <p class="now-text">{end ? t("演示完了。可以重播，也可以点上面任意一格回到那一步。") : <><b>{tokens[index]}</b> {describeToken(tokens[index])}</>}</p>
      <div class="row">
        <button type="button" class="button" onClick={() => (playing ? player.pause() : void player.play())}>{playing ? t("暂停") : end ? t("重播") : t("播放")}</button>
        <button type="button" class="button quiet" disabled={index === 0} onClick={() => player.step(-1)}>{t("上一步")}</button>
        <button type="button" class="button quiet" disabled={end} onClick={() => player.step(1)}>{t("下一步")}</button>
      </div>
    </div>
  );
}
