import { msg, t } from "../i18n/t";
import { useEffect } from "preact/hooks";
import { BIG, F2L_GROUPS, type AlgCase, type AlgGroup } from "../content/algs";
import { OLL_GROUPS, PLL_GROUPS } from "../content/drill";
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

const sections = (groups: AlgGroup[]) => groups.map((g): [string, AlgCase[]] => [g.name, g.items]);

const SETS: Record<SetId, { name: string; title: string; intro: string; groups: [string, AlgCase[]][] }> = {
  f2l: { name: msg("前两层"), title: msg("前两层 F2L"), intro: msg("全部 41 种情况，槽位都在右前方。先学会前 4 种，其余的大多是先转成这 4 种再放进去。"), groups: sections(F2L_GROUPS) },
  oll: { name: msg("顶面 OLL"), title: msg("顶面同色 OLL"), intro: msg("57 种情况，一条公式让顶面全黄。先从“十字已经有了”那一组开始。"), groups: sections(OLL_GROUPS) },
  pll: { name: msg("归位 PLL"), title: msg("顶层归位 PLL"), intro: msg("21 种情况，顶面已经全黄，一条公式完成复原。"), groups: sections(PLL_GROUPS) },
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
      {key !== "big" && <a class="button" href={`#/drill/${key}`}>{t("随机练习")}</a>}
      {set.groups.map(([name, items]) => (
        <section key={name} class="alg-group">
          {name && <h2>{t(name)}</h2>}
          <ul class="alg-list">{items.map((a) => <AlgRow key={a.id} item={a} set={key} order={orderOf(a)} player={player} />)}</ul>
        </section>
      ))}
    </div>
  );
}
