import { DIMMED, FOG, GROUND, INSTANCE_FLOATS, PALETTE_SIZE, PLASTIC } from "../render/types";

/** 下标就是颜色编号（红 橙 白 黄 绿 蓝）。界面里的贴纸按键与 3D 魔方共用这一份。 */
export const STICKER_HEX = ["#d3162f", "#ff7a1a", "#ffffff", "#ffd60a", "#0a9f4c", "#1257c9"];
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
  STICKER_HEX.forEach((hex, i) => set(i, hex));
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
