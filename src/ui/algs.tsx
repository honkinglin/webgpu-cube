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
          <span class="alg-name">{item.name}</span>
          <AlgText alg={item.alg} />
          {item.note && <span class="alg-note">{item.note}</span>}
        </span>
      </button>
    </li>
  );
}

/** 按顶面黄色棱块的形状给 OLL 分组，不用手工标注 */
const OLL_GROUPS = (() => {
  const groups: Record<string, AlgCase[]> = { "十字已经有了": [], "拐角": [], "一字": [], "只有一个点": [] };
  for (const item of OLL) {
    const s = demoStart({ order: 3, alg: item.alg });
    const up = s.cubies.filter((q) => pieceKind(3, q.home) === 2 && s.stickers(q).some((t) => t.color === YELLOW && t.face === U));
    const line = up.length === 2 && up[0].pos[0] + up[1].pos[0] === 2 && up[0].pos[2] + up[1].pos[2] === 2;
    groups[up.length === 4 ? "十字已经有了" : up.length === 0 ? "只有一个点" : line ? "一字" : "拐角"].push(item);
  }
  return Object.entries(groups);
})();

const SETS: Record<SetId, { name: string; title: string; intro: string; groups: [string, AlgCase[]][] }> = {
  f2l: { name: "前两层", title: "前两层 F2L", intro: "常用的 12 种情况，槽位都在右前方。先看懂再练快。", groups: [["", F2L]] },
  oll: { name: "顶面 OLL", title: "顶面同色 OLL", intro: "57 种情况，一条公式让顶面全黄。先从“十字已经有了”那一组开始。", groups: OLL_GROUPS },
  pll: { name: "归位 PLL", title: "顶层归位 PLL", intro: "21 种情况，顶面已经全黄，一条公式完成复原。", groups: [["", PLL]] },
  big: {
    name: "高阶", title: "四阶以上", intro: "配棱公式，以及只有高阶才会出现的特殊情况。",
    groups: [4, 5, 6].map((n) => [`${"四五六"[n - 4]}阶`, BIG.filter((b) => b.order === n)] as [string, AlgCase[]]),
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
      <nav class="tabs tray" aria-label="公式分类">
        {Object.entries(SETS).map(([k, s]) => <a key={k} href={`#/algs/${k}`} aria-current={k === key ? "page" : undefined}>{s.name}</a>)}
      </nav>
      <h1>{set.title}</h1>
      <p>{set.intro}</p>
      {set.groups.map(([name, items]) => (
        <section key={name} class="alg-group">
          {name && <h2>{name}</h2>}
          <ul class="alg-list">{items.map((a) => <AlgRow key={a.id} item={a} set={key} order={orderOf(a)} player={player} />)}</ul>
        </section>
      ))}
    </div>
  );
}
