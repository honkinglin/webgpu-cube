import { msg, t } from "../i18n/t";
import { useEffect } from "preact/hooks";
import { BIG, F2L, OLL, PLL, type AlgCase } from "../content/algs";
import { U, YELLOW, pieceKind } from "../core/cube";
import { demoStart } from "../content/demo";
import type { Player } from "../stage/player";
import { useStore } from "../stage/store";
import { IsoDiagram, TopDiagram } from "./diagram";
import { AlgText } from "./text";

type SetId = "f2l" | "oll" | "pll" | "big";

export function AlgRow({ item, set, order, player }: { item: AlgCase; set: SetId; order: number; player: Player }) {
  return (
    <li>
      <button type="button" class="alg-row" aria-pressed={player.key === item.id}
        onClick={() => player.open(item.id, item.name, { order, alg: item.alg, mask: set === "oll" ? "yellow" : "all" }, true)}>
        {set === "oll" || set === "pll" ? <TopDiagram alg={item.alg} kind={set} /> : <IsoDiagram alg={item.alg} order={order} />}
        <span class="alg-info">
          <span class="alg-name">{t(item.name)}</span>
          <AlgText alg={item.alg} />
          {item.note && <span class="alg-note">{t(item.note)}</span>}
        </span>
      </button>
    </li>
  );
}

const CROSS = msg("十字已经有了"), CORNER = msg("拐角"), LINE = msg("一字"), DOT = msg("只有一个点");
/** 按顶面黄色棱块的形状给 OLL 分组，不用手工标注 */
const OLL_GROUPS = (() => {
  const groups: Record<string, AlgCase[]> = { [CROSS]: [], [CORNER]: [], [LINE]: [], [DOT]: [] };
  for (const item of OLL) {
    const s = demoStart({ order: 3, alg: item.alg });
    const up = s.cubies.filter((q) => pieceKind(3, q.home) === 2 && s.stickers(q).some((x) => x.color === YELLOW && x.face === U));
    const line = up.length === 2 && up[0].pos[0] + up[1].pos[0] === 2 && up[0].pos[2] + up[1].pos[2] === 2;
    groups[up.length === 4 ? CROSS : up.length === 0 ? DOT : line ? LINE : CORNER].push(item);
  }
  return Object.entries(groups);
})();

const SETS: Record<SetId, { name: string; title: string; intro: string; groups: [string, AlgCase[]][] }> = {
  f2l: { name: msg("前两层"), title: msg("前两层 F2L"), intro: msg("常用的 12 种情况，槽位都在右前方。先看懂再练快。"), groups: [["", F2L]] },
  oll: { name: msg("顶面 OLL"), title: msg("顶面同色 OLL"), intro: msg("57 种情况，一条公式让顶面全黄。先从“十字已经有了”那一组开始。"), groups: OLL_GROUPS },
  pll: { name: msg("归位 PLL"), title: msg("顶层归位 PLL"), intro: msg("21 种情况，顶面已经全黄，一条公式完成复原。"), groups: [["", PLL]] },
  big: {
    name: msg("高阶"), title: msg("四阶以上"), intro: msg("配棱公式，以及只有高阶才会出现的特殊情况。"),
    groups: [4, 5, 6].map((n) => [[msg("四阶"), msg("五阶"), msg("六阶")][n - 4], BIG.filter((b) => b.order === n)] as [string, AlgCase[]]),
  },
};

export function AlgsPanel({ id, player }: { id: string; player: Player }) {
  useStore(player);
  const key = (id in SETS ? id : "f2l") as SetId;
  const set = SETS[key];
  const orderOf = (a: AlgCase) => ("order" in a ? (a.order as number) : 3);
  useEffect(() => {
    const first = set.groups[0][1][0];
    player.open(first.id, first.name, { order: orderOf(first), alg: first.alg, mask: key === "oll" ? "yellow" : "all" });
  }, [key]);
  return (
    <div class="panel-body">
      <nav class="tabs tray" aria-label={t("公式分类")}>
        {Object.entries(SETS).map(([k, s]) => <a key={k} href={`#/algs/${k}`} aria-current={k === key ? "page" : undefined}>{t(s.name)}</a>)}
      </nav>
      <h1>{t(set.title)}</h1>
      <p>{t(set.intro)}</p>
      {set.groups.map(([name, items]) => (
        <section key={name} class="alg-group">
          {name && <h2>{t(name)}</h2>}
          <ul class="alg-list">{items.map((a) => <AlgRow key={a.id} item={a} set={key} order={orderOf(a)} player={player} />)}</ul>
        </section>
      ))}
    </div>
  );
}
