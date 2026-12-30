import type { Mat4 } from "./math";
import type { Vec3 } from "../core/cube";

/** 每个小块：mat4(16) + 六面颜色编号(6) + 高亮(1) + 对齐占位(1) */
export const INSTANCE_FLOATS = 24;
/** 调色板：0-5 六面颜色，6 淡化的贴纸，7 塑料本体 */
export const PALETTE_SIZE = 8;
export const DIMMED = 6, PLASTIC = 7;

export interface Frame {
  viewProj: Mat4;
  eye: Vec3;
  /** 0..1 的呼吸值，用于提示高亮 */
  pulse: number;
  /** 线性空间颜色，PALETTE_SIZE * 4 */
  palette: Float32Array;
  instances: Float32Array;
  count: number;
}

export interface Renderer {
  readonly backend: "WebGPU" | "WebGL2";
  resize(width: number, height: number): void;
  draw(frame: Frame): void;
  destroy(): void;
}

/** 两个后端共用的 uniform 布局：mat4 + eye.xyz,pulse + palette */
export const UNIFORM_FLOATS = 16 + 4 + PALETTE_SIZE * 4;
export function packUniforms(f: Frame, out: Float32Array) {
  out.set(f.viewProj, 0);
  out.set(f.eye, 16);
  out[19] = f.pulse;
  out.set(f.palette, 20);
}
