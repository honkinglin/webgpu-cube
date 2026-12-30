import shader from "./cube.wgsl?raw";
import { roundedCube } from "./mesh";
import { INSTANCE_FLOATS, UNIFORM_FLOATS, packUniforms, type Frame, type Renderer } from "./types";

const SAMPLES = 4;

export async function createWebGPU(canvas: HTMLCanvasElement, onLost: () => void): Promise<Renderer | null> {
  if (!navigator.gpu) return null;
  // 必须先确认拿得到设备再碰 canvas：一旦取了 webgpu 上下文，就不能再回退到 WebGL2
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) return null;
  const device = await adapter.requestDevice();
  const context = canvas.getContext("webgpu");
  if (!context) return null;

  const format = navigator.gpu.getPreferredCanvasFormat();
  context.configure({ device, format, alphaMode: "premultiplied" });

  let destroyed = false;
  void device.lost.then(() => { if (!destroyed) onLost(); });

  const mesh = roundedCube();
  const upload = (data: Float32Array | Uint16Array, usage: number) => {
    const buffer = device.createBuffer({ size: Math.ceil(data.byteLength / 4) * 4, usage, mappedAtCreation: true });
    new Uint8Array(buffer.getMappedRange()).set(new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
    buffer.unmap();
    return buffer;
  };
  const vertexBuffer = upload(mesh.vertices, GPUBufferUsage.VERTEX);
  const indexBuffer = upload(mesh.indices, GPUBufferUsage.INDEX);
  const uniforms = new Float32Array(UNIFORM_FLOATS);
  const uniformBuffer = device.createBuffer({
    size: uniforms.byteLength, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  let instanceBuffer: GPUBuffer | null = null;

  const module = device.createShaderModule({ code: shader });
  const bindLayout = device.createBindGroupLayout({
    entries: [{ binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: {} }],
  });
  const layout = device.createPipelineLayout({ bindGroupLayouts: [bindLayout] });
  const bindGroup = device.createBindGroup({
    layout: bindLayout, entries: [{ binding: 0, resource: { buffer: uniformBuffer } }],
  });

  const vec4 = (shaderLocation: number, i: number): GPUVertexAttribute =>
    ({ shaderLocation, offset: i * 16, format: "float32x4" });
  const cubePipeline = device.createRenderPipeline({
    layout,
    vertex: {
      module, entryPoint: "vsCube",
      buffers: [
        {
          arrayStride: 28,
          attributes: [
            { shaderLocation: 0, offset: 0, format: "float32x3" },
            { shaderLocation: 1, offset: 12, format: "float32x3" },
            { shaderLocation: 2, offset: 24, format: "float32" },
          ],
        },
        {
          arrayStride: INSTANCE_FLOATS * 4, stepMode: "instance",
          attributes: [vec4(3, 0), vec4(4, 1), vec4(5, 2), vec4(6, 3), vec4(7, 4), vec4(8, 5)],
        },
      ],
    },
    fragment: { module, entryPoint: "fsCube", targets: [{ format }] },
    primitive: { topology: "triangle-list", cullMode: "back" },
    depthStencil: { format: "depth24plus", depthWriteEnabled: true, depthCompare: "less" },
    multisample: { count: SAMPLES },
  });
  const over: GPUBlendComponent = { srcFactor: "one", dstFactor: "one-minus-src-alpha" };
  const shadowPipeline = device.createRenderPipeline({
    layout,
    vertex: { module, entryPoint: "vsShadow" },
    fragment: { module, entryPoint: "fsShadow", targets: [{ format, blend: { color: over, alpha: over } }] },
    primitive: { topology: "triangle-strip" },
    depthStencil: { format: "depth24plus", depthWriteEnabled: false, depthCompare: "less" },
    multisample: { count: SAMPLES },
  });

  let color: GPUTexture | null = null;
  let depth: GPUTexture | null = null;

  return {
    backend: "WebGPU",
    resize(width, height) {
      const max = device.limits.maxTextureDimension2D;
      canvas.width = Math.max(1, Math.min(width, max));
      canvas.height = Math.max(1, Math.min(height, max));
      color?.destroy();
      depth?.destroy();
      const size = [canvas.width, canvas.height];
      const usage = GPUTextureUsage.RENDER_ATTACHMENT;
      color = device.createTexture({ size, format, sampleCount: SAMPLES, usage });
      depth = device.createTexture({ size, format: "depth24plus", sampleCount: SAMPLES, usage });
    },
    draw(frame: Frame) {
      if (!color || !depth || destroyed) return;
      const bytes = frame.count * INSTANCE_FLOATS * 4;
      if (!instanceBuffer || instanceBuffer.size < bytes) {
        instanceBuffer?.destroy();
        instanceBuffer = device.createBuffer({ size: bytes, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST });
      }
      device.queue.writeBuffer(instanceBuffer, 0, frame.instances.buffer, frame.instances.byteOffset, bytes);
      packUniforms(frame, uniforms);
      device.queue.writeBuffer(uniformBuffer, 0, uniforms);

      const encoder = device.createCommandEncoder();
      const pass = encoder.beginRenderPass({
        colorAttachments: [{
          view: color.createView(), resolveTarget: context.getCurrentTexture().createView(),
          clearValue: [0, 0, 0, 0], loadOp: "clear", storeOp: "discard",
        }],
        depthStencilAttachment: {
          view: depth.createView(), depthClearValue: 1, depthLoadOp: "clear", depthStoreOp: "discard",
        },
      });
      pass.setBindGroup(0, bindGroup);
      pass.setPipeline(cubePipeline);
      pass.setVertexBuffer(0, vertexBuffer);
      pass.setVertexBuffer(1, instanceBuffer);
      pass.setIndexBuffer(indexBuffer, "uint16");
      pass.drawIndexed(mesh.indices.length, frame.count);
      pass.setPipeline(shadowPipeline);
      pass.draw(4);
      pass.end();
      device.queue.submit([encoder.finish()]);
    },
    destroy() {
      destroyed = true;
      device.destroy();
    },
  };
}
