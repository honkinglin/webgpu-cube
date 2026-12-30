import { type Axis, type Move } from "./cube";

const LENGTH: Record<number, number> = { 2: 10, 3: 22, 4: 40, 5: 60, 6: 80, 7: 100 };

export function scramble(n: number, random: () => number = Math.random): Move[] {
  const pick = (k: number) => Math.floor(random() * k);
  const out: Move[] = [];
  let last = -1;
  const length = LENGTH[n] ?? 100;
  while (out.length < length) {
    const axis = pick(3) as Axis;
    if (axis === last) continue;
    last = axis;
    const depth = pick(Math.max(1, Math.floor(n / 2)));
    const positive = random() < 0.5;
    out.push({
      axis,
      from: positive ? n - 1 - depth : 0,
      to: positive ? n - 1 : depth,
      turns: [1, 2, -1][pick(3)],
    });
  }
  return out;
}
