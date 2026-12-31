import { DIMMED, FOG, GROUND, INSTANCE_FLOATS, PALETTE_SIZE, PLASTIC, WIN } from "../render/types";
import { Store, readLocal, writeLocal } from "./store";

/** 下标就是颜色编号（红 橙 白 黄 绿 蓝）。叫法不变，教程里说的颜色在两套配色里都对得上 */
const STANDARD = ["#d3162f", "#ff7a1a", "#ffffff", "#ffd60a", "#0a9f4c", "#1257c9"];
/** 色弱友好：红变深、橙黄变亮、绿偏青，靠明暗也能分开。改动前先用色弱模拟检查，任意两色都要拉得开 */
const CLEAR = ["#a3122a", "#ff9e2c", "#ffffff", "#ffe94a", "#17a88b", "#1f4fd8"];

/** 贴纸配色，界面和 3D 魔方共用。clear 模式下贴纸上还会画小符号 */
class Stickers extends Store {
  clear = readLocal<string>("stickers", "") === "clear";
  get hex() { return this.clear ? CLEAR : STANDARD; }
  /** 贴纸上的字用深色还是浅色 */
  ink(c: number) { return (this.clear ? [0, 5] : [0, 4, 5]).includes(c) ? "#fff" : "#16181d"; }
  set(clear: boolean) {
    this.clear = clear;
    writeLocal("stickers", clear ? "clear" : "");
    this.emit();
  }
}
export const stickers = new Stickers();
export const PLASTIC_HEX = "#16181d";
export const DIMMED_HEX = "#5a6170";

/** 场景配色取自真实魔方的两种底色：黑底和白底。fog 要与 CSS 的 --scene 一致 */
export const SCENES = {
  dark: { ground: "#2c323f", fog: "#0f1218" },
  light: { ground: "#f1f4f8", fog: "#c3cbd7" },
} as const;
export type SceneName = keyof typeof SCENES;

export function hexToRgb(hex: string): [number, number, number] {
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
}

export function buildPalette(scene: SceneName): Float32Array {
  const out = new Float32Array(PALETTE_SIZE * 4);
  const set = (i: number, hex: string) => out.set([...hexToRgb(hex).map((c) => Math.pow(c, 2.2)), 1], i * 4);
  stickers.hex.forEach((hex, i) => set(i, hex));
  out[WIN * 4 + 1] = stickers.clear ? 1 : 0;
  set(DIMMED, DIMMED_HEX);
  set(PLASTIC, PLASTIC_HEX);
  set(GROUND, SCENES[scene].ground);
  set(FOG, SCENES[scene].fog);
  return out;
}

/** 由塑料方块铺成的圆形地面，少数方块带贴纸 */
export function buildGround(): Float32Array {
  const pitch = 0.82, half = 0.395, reach = 14;
  // 固定随机序列：每次打开地面都一样
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const out: number[] = [];
  for (let i = -reach; i <= reach; i++)
    for (let j = -reach; j <= reach; j++) {
      const x = i * pitch, z = j * pitch, d = Math.hypot(x, z);
      const a = random(), b = random(), c = random();
      if (d > reach * pitch) continue;
      const top = d > 3.4 && a < 0.09 ? Math.floor(b * 6) : PLASTIC;
      out.push(
        half, 0, 0, 0, 0, half, 0, 0, 0, 0, half, 0,
        x, -1.95 - c * 0.16, z, 1,
        PLASTIC, PLASTIC, top, PLASTIC, PLASTIC, PLASTIC, 0, 1 + b * 0.999,
      );
    }
  if (out.length % INSTANCE_FLOATS) throw new Error("地面实例布局有误");
  return new Float32Array(out);
}
