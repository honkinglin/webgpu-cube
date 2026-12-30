/** 圆角方块：每个顶点 position(3) + normal(3) + 所属面(1)，边长为 2 */
export function roundedCube(radius = 0.16, segments = 4) {
  const inner = 1 - radius;
  const stops: number[] = [];
  for (let i = 0; i <= segments; i++) stops.push(-1 + radius * (1 - Math.cos((i / segments) * Math.PI * 0.5)) );
  const line = [...stops, ...stops.map((v) => -v).reverse()];
  const size = line.length;
  const vertices: number[] = [];
  const indices: number[] = [];
  for (let face = 0; face < 6; face++) {
    const axis = face >> 1, sign = face & 1 ? -1 : 1;
    const a = (axis + 1) % 3, b = (axis + 2) % 3;
    const base = vertices.length / 7;
    for (const v of line)
      for (const u of line) {
        const p = [0, 0, 0];
        p[axis] = sign; p[a] = u; p[b] = v;
        const core = p.map((k) => Math.max(-inner, Math.min(inner, k)));
        const d = p.map((k, i) => k - core[i]);
        const len = Math.hypot(...d);
        const n = d.map((k) => k / len);
        vertices.push(...core.map((k, i) => k + n[i] * radius), ...n, face);
      }
    for (let j = 0; j < size - 1; j++)
      for (let i = 0; i < size - 1; i++) {
        const q = base + j * size + i;
        const quad = [q, q + 1, q + size + 1, q, q + size + 1, q + size];
        indices.push(...(sign > 0 ? quad : quad.reverse()));
      }
  }
  return { vertices: new Float32Array(vertices), indices: new Uint16Array(indices) };
}
