import { describeToken } from "../core/notation";
import type { Player, Speed } from "../stage/player";
import { useStore } from "../stage/store";
import { Tokens } from "./text";

const SPEEDS: [Speed, string][] = [["slow", "慢"], ["normal", "中"], ["fast", "快"]];

export function PlayerDeck({ player }: { player: Player }) {
  useStore(player);
  if (!player.key) return null;
  const { index, tokens, playing } = player;
  const end = index >= tokens.length;
  return (
    <div class="player">
      <div class="player-head">
        <strong>{player.title}</strong>
        <div class="depths tray" role="group" aria-label="播放速度">
          {SPEEDS.map(([k, name]) => (
            <button type="button" key={k} aria-pressed={player.speed === k} aria-label={`${name}速`} onClick={() => player.setSpeed(k)}>{name}</button>
          ))}
        </div>
      </div>
      <Tokens tokens={tokens} index={index} onPick={(i) => player.seek(i)} />
      <p class="now-text">{end ? "演示完了。可以重播，也可以点上面任意一格回到那一步。" : <><b>{tokens[index]}</b> {describeToken(tokens[index])}</>}</p>
      <div class="row">
        <button type="button" class="button" onClick={() => (playing ? player.pause() : void player.play())}>{playing ? "暂停" : end ? "重播" : "播放"}</button>
        <button type="button" class="button quiet" disabled={index === 0} onClick={() => player.step(-1)}>上一步</button>
        <button type="button" class="button quiet" disabled={end} onClick={() => player.step(1)}>下一步</button>
      </div>
    </div>
  );
}
