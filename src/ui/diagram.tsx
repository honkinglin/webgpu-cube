import { useMemo } from "preact/hooks";
import { B, F, L, R, U, YELLOW, type CubeState, type Vec3 } from "../core/cube";
import { demoStart } from "../content/demo";
import { stickers } from "../stage/palette";

const GREY = "#5a6170";

/** 俯视图：顶面九格加四条侧边，OLL 和 PLL 用 */
export function TopDiagram({ alg, kind }: { alg: string; kind: "oll" | "pll" | /** 两步法的第一步，不用看的变灰 */ "cross" | "corners" }) {
  const cells = useMemo(() => {
    const s = demoStart({ order: 3, alg });
    /** mid 是棱所在的那几格 */
    const paint = (color: number, mid: boolean) => (kind === "cross" && !mid) || (kind === "corners" && mid) ? GREY : (kind === "oll" || kind === "cross" ? (color === YELLOW ? stickers.hex[YELLOW] : GREY) : stickers.hex[color]);
    const out: { x: number; y: number; w: number; h: number; fill: string }[] = [];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      const p: Vec3 = [i, 2, j];
      out.push({ x: 12 + i * 21, y: 12 + j * 21, w: 19, h: 19, fill: paint(s.colorAt(p, U), kind === "cross" && (i === 1 || j === 1)) });
    }
    for (let i = 0; i < 3; i++) {
      out.push({ x: 12 + i * 21, y: 3, w: 19, h: 6, fill: paint(s.colorAt([i, 2, 0], B), i === 1) });
      out.push({ x: 12 + i * 21, y: 76, w: 19, h: 6, fill: paint(s.colorAt([i, 2, 2], F), i === 1) });
      out.push({ x: 3, y: 12 + i * 21, w: 6, h: 19, fill: paint(s.colorAt([0, 2, i], L), i === 1) });
      out.push({ x: 76, y: 12 + i * 21, w: 6, h: 19, fill: paint(s.colorAt([2, 2, i], R), i === 1) });
    }
    return out;
  }, [alg, kind, stickers.clear]);
  return (
    <svg class="diagram" viewBox="0 0 85 85" aria-hidden="true">
      <rect width="85" height="85" rx="9" fill="#16181d" />
      {cells.map((c, i) => <rect key={i} x={c.x} y={c.y} width={c.w} height={c.h} rx={Math.min(c.w, c.h) / 4} fill={c.fill} />)}
    </svg>
  );
}

/** 斜视图的外壳，画在 85×90 的框里 */
export const ISO_SHELL = [[42.5, 3], [80, 23.5], [80, 65], [42.5, 86], [5, 65], [5, 23.5]];
/** 斜视图的每一格：上、前、右三面。网页和成绩图共用 */
export function isoCells(s: CubeState): { points: number[][]; color: number }[] {
  const n = s.n, out: { points: number[][]; color: number }[] = [];
  const flat = (x: number, y: number, z: number) => [42.5 + (x - z) * 36, 44 + (x + z) * 19 - y * 41 + 2];
  const quad = (c: number[][]) => {
    const cx = c.reduce((a, p) => a + p[0], 0) / 4, cy = c.reduce((a, p) => a + p[1], 0) / 4;
    return c.map(([x, y]) => [cx + (x - cx) * 0.88, cy + (y - cy) * 0.88]);
  };
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const a = i / n, b = (i + 1) / n, c = j / n, d = (j + 1) / n;
    out.push({ points: quad([flat(a, 1, c), flat(b, 1, c), flat(b, 1, d), flat(a, 1, d)]), color: s.colorAt([i, n - 1, j], U) });
    out.push({ points: quad([flat(a, c, 1), flat(b, c, 1), flat(b, d, 1), flat(a, d, 1)]), color: s.colorAt([i, j, n - 1], F) });
    out.push({ points: quad([flat(1, c, a), flat(1, c, b), flat(1, d, b), flat(1, d, a)]), color: s.colorAt([n - 1, j, i], R) });
  }
  return out;
}

const join = (points: number[][]) => points.map((p) => p.map((v) => v.toFixed(1)).join()).join(" ");
export function CubeDiagram({ state }: { state: CubeState }) {
  const cells = useMemo(() => isoCells(state), [state]);
  return (
    <svg class="diagram" viewBox="0 0 85 90" aria-hidden="true">
      <polygon points={join(ISO_SHELL)} fill="#16181d" stroke="#16181d" stroke-width="4" stroke-linejoin="round" />
      {cells.map((c, i) => <polygon key={i} points={join(c.points)} fill={stickers.hex[c.color]} />)}
    </svg>
  );
}
/** 公式开始前的样子，F2L 和高阶用 */
export function IsoDiagram({ alg, order }: { alg: string; order: number }) {
  return <CubeDiagram state={useMemo(() => demoStart({ order, alg }), [alg, order])} />;
}
