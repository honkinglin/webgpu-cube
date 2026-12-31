import { roundedCube } from "./mesh";
import { INSTANCE_FLOATS, UNIFORM_FLOATS, packUniforms, type Renderer } from "./types";

/** WebGL2 回退。着色与 cube.wgsl 逐行对应，改一处时请同步另一处。 */
const HEAD = `#version 300 es
precision highp float;
precision highp int;
layout(std140) uniform Scene { mat4 viewProj; vec4 eye; vec4 palette[12]; };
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
flat out int vColor; flat out float vGlow; flat out vec3 vTu; flat out vec3 vTv; flat out vec3 vGround;
float ring(float d, float age, float speed, float width) {
  float x = (d - age * speed) / width;
  return exp(-x * x) * exp(-age * 1.7);
}
void main() {
  mat4 model = mat4(m0, m1, m2, m3);
  int f = int(face + 0.5);
  int axis = f / 2, a = (axis + 1) % 3, b = (axis + 2) % 3;
  float colors[6] = float[6](colorsA.x, colorsA.y, colorsA.z, colorsA.w, colorsB.x, colorsB.y);
  vec3 ea = vec3(0.0); ea[a] = 1.0;
  vec3 eb = vec3(0.0); eb[b] = 1.0;
  vec4 world = model * vec4(position, 1.0);
  vGround = vec3(0.0);
  if (colorsB.w > 0.5) {
    vec3 c = m3.xyz;
    float d = length(c.xz);
    vec4 ages = palette[10];
    float win = ring(d, palette[11].x, 7.0, 1.6);
    float lift = ring(d, ages.x, 9.0, 0.9) + ring(d, ages.y, 9.0, 0.9) + ring(d, ages.z, 9.0, 0.9) + ring(d, ages.w, 9.0, 0.9);
    lift = min(lift, 1.4) * 0.17 + win * 0.55;
    float show = smoothstep(-1.2, 0.2, eye.y);
    world = vec4(c + (world.xyz - c) * show + vec3(0.0, lift, 0.0), 1.0);
    vGround = vec3(1.0, win, colorsB.w - 1.0);
  }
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
flat in int vColor; flat in float vGlow; flat in vec3 vTu; flat in vec3 vTv; flat in vec3 vGround;
out vec4 outColor;
float glyph(int color, vec2 p) {
  float r = length(p);
  if (color == 0) return max(abs(p.x) * 0.875 + p.y * 0.485, -p.y) - 0.19;
  if (color == 1) return abs(r - 0.27) - 0.085;
  if (color == 3) return r - 0.24;
  if (color == 4) return max(abs(p.x) - 0.36, abs(p.y) - 0.11);
  if (color == 5) { vec2 q = abs(vec2(p.x + p.y, p.x - p.y)) * 0.7071; return min(max(q.x - 0.4, q.y - 0.1), max(q.y - 0.4, q.x - 0.1)); }
  return 1.0;
}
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
  bool isGround = vGround.x > 0.5;
  vec3 plastic = isGround ? palette[8].rgb : palette[7].rgb;
  vec3 sticker = palette[min(vColor, 7)].rgb;
  float g = glyph(vColor, vUv);
  float gw = max(fwidth(g), 1e-4);
  if (palette[11].y > 0.5 && !isGround) {
    bool light = dot(sticker, vec3(0.2126, 0.7152, 0.0722)) < 0.14;
    sticker = mix(sticker, light ? vec3(0.9) : vec3(0.01), (1.0 - smoothstep(-gw, gw, g)) * 0.85);
  }
  vec3 base = mix(plastic, sticker, mask);
  float lit = vGlow * mask * eye.w;
  base = mix(base, vec3(1.0), lit * 0.13);
  float diffuse = 0.74 + 0.24 * n.y + 0.42 * max(dot(n, l), 0.0) + 0.08 * n.z;
  float fresnel = 0.04 + 0.5 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
  float spec = pow(max(dot(n, h), 0.0), 90.0) * mix(0.08, 0.35, mask);
  vec3 color = base * diffuse + vec3(studio(reflect(-v, n)) * fresnel + spec);
  color += base * lit * 0.5;
  if (isGround) {
    float far = length(vWorld.xz);
    vec3 party = palette[int(vGround.z * 5.99)].rgb;
    color = mix(color, plastic * diffuse, mask * 0.45);
    color = mix(color, party * (diffuse + 0.25), clamp(vGround.y * 1.6, 0.0, 0.95));
    float shade = 1.0 - smoothstep(-0.9, 1.1, roundedBox(vWorld.xz, 1.0, 0.3));
    color *= 1.0 - 0.62 * shade;
    color *= 1.12 - 0.06 * far;
    color = mix(color, palette[9].rgb, smoothstep(3.0, 11.5, far));
  }
  outColor = vec4(pow(clamp(color, vec3(0.0), vec3(1.0)), vec3(1.0 / 2.2)), 1.0);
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

  /** 一份网格加一个实例缓冲，魔方和地面各用一套 */
  const batch = (mesh: ReturnType<typeof roundedCube>) => {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW);
    [[0, 3, 0], [1, 3, 12], [2, 1, 24]].forEach(([loc, size, offset]) => {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 28, offset);
    });
    const instances = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, instances);
    for (let i = 0; i < 6; i++) {
      gl.enableVertexAttribArray(3 + i);
      gl.vertexAttribPointer(3 + i, 4, gl.FLOAT, false, INSTANCE_FLOATS * 4, i * 16);
      gl.vertexAttribDivisor(3 + i, 1);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
    return { vao, instances, indexCount: mesh.indices.length };
  };
  const cubies = batch(roundedCube());
  const ground = batch(roundedCube(0.12, 1));
  let groundCount = 0;

  const uniforms = new Float32Array(UNIFORM_FLOATS);
  const ubo = gl.createBuffer();
  gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, ubo);
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);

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
      gl.bindBuffer(gl.ARRAY_BUFFER, cubies.instances);
      gl.bufferData(gl.ARRAY_BUFFER, frame.instances.subarray(0, frame.count * INSTANCE_FLOATS), gl.DYNAMIC_DRAW);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(...frame.clear, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(cube);
      gl.bindVertexArray(cubies.vao);
      gl.drawElementsInstanced(gl.TRIANGLES, cubies.indexCount, gl.UNSIGNED_SHORT, 0, frame.count);
      if (!groundCount) {
        groundCount = frame.ground.length / INSTANCE_FLOATS;
        gl.bindBuffer(gl.ARRAY_BUFFER, ground.instances);
        gl.bufferData(gl.ARRAY_BUFFER, frame.ground, gl.STATIC_DRAW);
      }
      gl.bindVertexArray(ground.vao);
      gl.drawElementsInstanced(gl.TRIANGLES, ground.indexCount, gl.UNSIGNED_SHORT, 0, groundCount);
    },
    destroy() {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
