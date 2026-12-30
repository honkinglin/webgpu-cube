import { createWebGL } from "./webgl";
import { createWebGPU } from "./webgpu";
import type { Renderer } from "./types";

/** 优先 WebGPU，不可用时回退 WebGL2。地址加 ?webgl 可强制回退，方便对比和排错。 */
export async function createRenderer(canvas: HTMLCanvasElement, onLost: () => void): Promise<Renderer | null> {
  if (!new URLSearchParams(location.search).has("webgl")) {
    try {
      const gpu = await createWebGPU(canvas, onLost);
      if (gpu) return gpu;
    } catch (e) {
      console.warn("WebGPU 初始化失败，改用 WebGL2", e);
    }
  }
  return createWebGL(canvas);
}
