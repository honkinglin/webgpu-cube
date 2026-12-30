import { roundedCube } from "./mesh";
import { INSTANCE_FLOATS, UNIFORM_FLOATS, packUniforms, type Renderer } from "./types";

/** WebGL2 回退。着色与 cube.wgsl 逐行对应，改一处时请同步另一处。 */
const HEAD = `#version 300 es
precision highp float;
precision highp int;
layout(std140) uniform Scene { mat4 viewProj; vec4 eye; vec4 palette[8]; };
float roundedBox(vec2 p, float h, float r) {
  vec2 q = abs(p) - vec2(h - r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}
`;
const CUBE_VS = HEAD + `
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in float face;
layout(location=3) in vec4 m0;
layout(location=4) in vec4 m1;
layout(location=5) in vec4 m2;
layout(location=6) in vec4 m3;
layout(location=7) in vec4 colorsA;
layout(location=8) in vec4 colorsB;
out vec3 vWorld; out vec3 vNormal; out vec2 vUv;
flat out int vColor; flat out float vGlow; flat out vec3 vTu; flat out vec3 vTv;
void main() {
  mat4 model = mat4(m0, m1, m2, m3);
  int f = int(face + 0.5);
  int axis = f / 2, a = (axis + 1) % 3, b = (axis + 2) % 3;
  float colors[6] = float[6](colorsA.x, colorsA.y, colorsA.z, colorsA.w, colorsB.x, colorsB.y);
  vec3 ea = vec3(0.0); ea[a] = 1.0;
  vec3 eb = vec3(0.0); eb[b] = 1.0;
  vec4 world = model * vec4(position, 1.0);
  gl_Position = viewProj * world;
  vWorld = world.xyz;
  vNormal = (model * vec4(normal, 0.0)).xyz;
  vUv = vec2(position[a], position[b]);
  vColor = int(colors[f] + 0.5);
  vGlow = colorsB.z;
  vTu = normalize((model * vec4(ea, 0.0)).xyz);
  vTv = normalize((model * vec4(eb, 0.0)).xyz);
}`;
const CUBE_FS = HEAD + `
in vec3 vWorld; in vec3 vNormal; in vec2 vUv;
flat in int vColor; flat in float vGlow; flat in vec3 vTu; flat in vec3 vTv;
out vec4 outColor;
float studio(vec3 d) {
  float box = smoothstep(0.62, 0.92, dot(d, normalize(vec3(0.35, 0.85, 0.45))));
  float strip = smoothstep(0.80, 0.97, dot(d, normalize(vec3(-0.9, 0.25, 0.4))));
  return 0.10 + 0.22 * smoothstep(-0.4, 1.0, d.y) + 0.95 * box + 0.45 * strip;
}
void main() {
  float d = roundedBox(vUv, 0.86, 0.24);
  float aa = max(fwidth(d), 1e-4);
  float mask = vColor < 7 ? 1.0 - smoothstep(-aa, aa, d) : 0.0;
  float bevel = mask * smoothstep(-0.11, 0.0, d) * 0.55;
  vec2 dir = normalize(vUv + vec2(1e-5));
  vec3 n = normalize(normalize(vNormal) + (vTu * dir.x + vTv * dir.y) * bevel);
  vec3 v = normalize(eye.xyz - vWorld);
  vec3 l = normalize(vec3(0.35, 0.85, 0.45));
  vec3 h = normalize(l + v);
  vec3 base = mix(palette[7].rgb, palette[min(vColor, 7)].rgb, mask);
  float lit = vGlow * mask * eye.w;
  base = mix(base, vec3(1.0), lit * 0.45);
  float diffuse = 0.74 + 0.24 * n.y + 0.42 * max(dot(n, l), 0.0) + 0.08 * n.z;
  float fresnel = 0.04 + 0.5 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
  float spec = pow(max(dot(n, h), 0.0), 90.0) * mix(0.08, 0.35, mask);
  vec3 color = base * diffuse + vec3(studio(reflect(-v, n)) * fresnel + spec);
  color += base * lit * 0.5;
  outColor = vec4(pow(clamp(color, vec3(0.0), vec3(1.0)), vec3(1.0 / 2.2)), 1.0);
}`;
const SHADOW_VS = HEAD + `
out vec2 vP;
void main() {
  vP = vec2(float(gl_VertexID & 1) * 2.0 - 1.0, float(gl_VertexID >> 1) * 2.0 - 1.0) * 2.4;
  vec2 q = eye.y < -1.32 ? vec2(0.0) : vP;
  gl_Position = viewProj * vec4(q.x, -1.32, q.y, 1.0);
}`;
const SHADOW_FS = HEAD + `
in vec2 vP;
out vec4 outColor;
void main() {
  float d = roundedBox(vP, 0.95, 0.2);
  outColor = vec4(0.0, 0.0, 0.0, 0.30 * pow(1.0 - smoothstep(-0.75, 0.6, d), 1.6));
}`;

export function createWebGL(canvas: HTMLCanvasElement): Renderer | null {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: true });
  if (!gl) return null;

  const program = (vs: string, fs: string) => {
    const p = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "着色器编译失败");
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "着色器链接失败");
    gl.uniformBlockBinding(p, gl.getUniformBlockIndex(p, "Scene"), 0);
    return p;
  };
  const cube = program(CUBE_VS, CUBE_FS);
  const shadow = program(SHADOW_VS, SHADOW_FS);

  const mesh = roundedCube();
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW);
  [[0, 3, 0], [1, 3, 12], [2, 1, 24]].forEach(([loc, size, offset]) => {
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 28, offset);
  });
  const instanceBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer);
  for (let i = 0; i < 6; i++) {
    gl.enableVertexAttribArray(3 + i);
    gl.vertexAttribPointer(3 + i, 4, gl.FLOAT, false, INSTANCE_FLOATS * 4, i * 16);
    gl.vertexAttribDivisor(3 + i, 1);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
  const emptyVao = gl.createVertexArray();

  const uniforms = new Float32Array(UNIFORM_FLOATS);
  const ubo = gl.createBuffer();
  gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, ubo);
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  return {
    backend: "WebGL2",
    resize(width, height) {
      canvas.width = Math.max(1, width);
      canvas.height = Math.max(1, height);
    },
    draw(frame) {
      packUniforms(frame, uniforms);
      gl.bindBuffer(gl.UNIFORM_BUFFER, ubo);
      gl.bufferData(gl.UNIFORM_BUFFER, uniforms, gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, frame.instances.subarray(0, frame.count * INSTANCE_FLOATS), gl.DYNAMIC_DRAW);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.depthMask(true);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(cube);
      gl.bindVertexArray(vao);
      gl.drawElementsInstanced(gl.TRIANGLES, mesh.indices.length, gl.UNSIGNED_SHORT, 0, frame.count);
      gl.useProgram(shadow);
      gl.bindVertexArray(emptyVao);
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND);
      gl.depthMask(false);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.disable(gl.BLEND);
      gl.enable(gl.CULL_FACE);
    },
    destroy() {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
