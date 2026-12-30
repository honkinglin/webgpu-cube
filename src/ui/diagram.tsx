import { useMemo } from "preact/hooks";
import { B, F, L, R, U, YELLOW, type Vec3 } from "../core/cube";
import { demoStart } from "../content/demo";
import { STICKER_HEX } from "../stage/palette";

const GREY = "#625a60";

/** 俯视图：顶面九格加四条侧边，OLL 和 PLL 用 */
export function TopDiagram({ alg, kind }: { alg: string; kind: "oll" | "pll" }) {
  const cells = useMemo(() => {
    const s = demoStart({ order: 3, alg });
    const paint = (color: number) => (kind === "oll" ? (color === YELLOW ? STICKER_HEX[YELLOW] : GREY) : STICKER_HEX[color]);
    const out: { x: number; y: number; w: number; h: number; fill: string }[] = [];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      const p: Vec3 = [i, 2, j];
      out.push({ x: 12 + i * 21, y: 12 + j * 21, w: 19, h: 19, fill: paint(s.colorAt(p, U)) });
    }
    for (let i = 0; i < 3; i++) {
      out.push({ x: 12 + i * 21, y: 3, w: 19, h: 6, fill: paint(s.colorAt([i, 2, 0], B)) });
      out.push({ x: 12 + i * 21, y: 76, w: 19, h: 6, fill: paint(s.colorAt([i, 2, 2], F)) });
      out.push({ x: 3, y: 12 + i * 21, w: 6, h: 19, fill: paint(s.colorAt([0, 2, i], L)) });
      out.push({ x: 76, y: 12 + i * 21, w: 6, h: 19, fill: paint(s.colorAt([2, 2, i], R)) });
    }
    return out;
  }, [alg, kind]);
  return (
    <svg class="diagram" viewBox="0 0 85 85" aria-hidden="true">
      <rect width="85" height="85" rx="9" fill="#1a171c" />
      {cells.map((c, i) => <rect key={i} x={c.x} y={c.y} width={c.w} height={c.h} rx={Math.min(c.w, c.h) / 4} fill={c.fill} />)}
    </svg>
  );
}

/** 斜视图：上、前、右三面，F2L 和高阶用 */
export function IsoDiagram({ alg, order }: { alg: string; order: number }) {
  const cells = useMemo(() => {
    const s = demoStart({ order, alg });
    const n = order, out: { points: string; fill: string }[] = [];
    const flat = (x: number, y: number, z: number) => [42.5 + (x - z) * 36, 44 + (x + z) * 19 - y * 41 + 2];
    const quad = (c: number[][]) => {
      const cx = c.reduce((a, p) => a + p[0], 0) / 4, cy = c.reduce((a, p) => a + p[1], 0) / 4;
      return c.map(([x, y]) => `${(cx + (x - cx) * 0.88).toFixed(1)},${(cy + (y - cy) * 0.88).toFixed(1)}`).join(" ");
    };
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const a = i / n, b = (i + 1) / n, c = j / n, d = (j + 1) / n;
      out.push({ points: quad([flat(a, 1, c), flat(b, 1, c), flat(b, 1, d), flat(a, 1, d)]), fill: STICKER_HEX[s.colorAt([i, n - 1, j], U)] });
      out.push({ points: quad([flat(a, c, 1), flat(b, c, 1), flat(b, d, 1), flat(a, d, 1)]), fill: STICKER_HEX[s.colorAt([i, j, n - 1], F)] });
      out.push({ points: quad([flat(1, c, a), flat(1, c, b), flat(1, d, b), flat(1, d, a)]), fill: STICKER_HEX[s.colorAt([n - 1, j, i], R)] });
    }
    return out;
  }, [alg, order]);
  return (
    <svg class="diagram" viewBox="0 0 85 90" aria-hidden="true">
      <polygon points="42.5,3 80,23.5 80,65 42.5,86 5,65 5,23.5" fill="#1a171c" stroke="#1a171c" stroke-width="4" stroke-linejoin="round" />
      {cells.map((c, i) => <polygon key={i} points={c.points} fill={c.fill} />)}
    </svg>
  );
}
