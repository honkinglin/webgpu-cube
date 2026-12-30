import { DIMMED, PALETTE_SIZE, PLASTIC } from "../render/types";

/** 下标就是颜色编号（红 橙 白 黄 绿 蓝）。界面里的贴纸按键与 3D 魔方共用这一份。 */
export const STICKER_HEX = ["#d3162f", "#ff7a1a", "#ffffff", "#ffd60a", "#0a9f4c", "#1257c9"];

export function hexToLinear(hex: string): [number, number, number] {
  const v = parseInt(hex.slice(1), 16);
  return [v >> 16, (v >> 8) & 255, v & 255].map((c) => Math.pow(c / 255, 2.2)) as [number, number, number];
}

export function buildPalette(): Float32Array {
  const out = new Float32Array(PALETTE_SIZE * 4);
  const set = (i: number, hex: string) => out.set([...hexToLinear(hex), 1], i * 4);
  STICKER_HEX.forEach((hex, i) => set(i, hex));
  set(DIMMED, "#625a60");
  set(PLASTIC, "#1c191d");
  return out;
}
