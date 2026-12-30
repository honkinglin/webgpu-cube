struct Scene {
  viewProj: mat4x4f,
  eye: vec4f,               // xyz 相机位置，w 提示高亮的呼吸值
  palette: array<vec4f, 8>, // 0-5 六面颜色，6 淡化，7 塑料
}
@group(0) @binding(0) var<uniform> scene: Scene;

struct VertexIn {
  @location(0) position: vec3f,
  @location(1) normal: vec3f,
  @location(2) face: f32,
  @location(3) m0: vec4f,
  @location(4) m1: vec4f,
  @location(5) m2: vec4f,
  @location(6) m3: vec4f,
  @location(7) colorsA: vec4f,
  @location(8) colorsB: vec4f, // xy 剩余两面颜色，z 高亮
}

struct VertexOut {
  @builtin(position) clip: vec4f,
  @location(0) world: vec3f,
  @location(1) normal: vec3f,
  @location(2) uv: vec2f,
  @location(3) @interpolate(flat) color: u32,
  @location(4) @interpolate(flat) glow: f32,
  @location(5) @interpolate(flat) tangentU: vec3f,
  @location(6) @interpolate(flat) tangentV: vec3f,
}

@vertex
fn vsCube(v: VertexIn) -> VertexOut {
  let model = mat4x4f(v.m0, v.m1, v.m2, v.m3);
  let face = u32(v.face + 0.5);
  let axis = face / 2u;
  var colors = array<f32, 6>(v.colorsA.x, v.colorsA.y, v.colorsA.z, v.colorsA.w, v.colorsB.x, v.colorsB.y);
  let a = (axis + 1u) % 3u;
  let b = (axis + 2u) % 3u;
  var ea = vec3f(0.0); ea[a] = 1.0;
  var eb = vec3f(0.0); eb[b] = 1.0;

  var out: VertexOut;
  let world = model * vec4f(v.position, 1.0);
  out.clip = scene.viewProj * world;
  out.world = world.xyz;
  out.normal = (model * vec4f(v.normal, 0.0)).xyz;
  out.uv = vec2f(v.position[a], v.position[b]);
  out.color = u32(colors[face] + 0.5);
  out.glow = v.colorsB.z;
  out.tangentU = normalize((model * vec4f(ea, 0.0)).xyz);
  out.tangentV = normalize((model * vec4f(eb, 0.0)).xyz);
  return out;
}

fn roundedBox(p: vec2f, extent: f32, r: f32) -> f32 {
  let q = abs(p) - vec2f(extent - r);
  return length(max(q, vec2f(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

/// 摄影棚环境：顶上一块柔光箱，加上下渐变
fn studio(d: vec3f) -> f32 {
  let box = smoothstep(0.62, 0.92, dot(d, normalize(vec3f(0.35, 0.85, 0.45))));
  let strip = smoothstep(0.80, 0.97, dot(d, normalize(vec3f(-0.9, 0.25, 0.4))));
  return 0.10 + 0.22 * smoothstep(-0.4, 1.0, d.y) + 0.95 * box + 0.45 * strip;
}

@fragment
fn fsCube(in: VertexOut) -> @location(0) vec4f {
  let d = roundedBox(in.uv, 0.86, 0.24);
  let aa = max(fwidth(d), 1e-4);
  let hasSticker = in.color < 7u;
  let mask = select(0.0, 1.0 - smoothstep(-aa, aa, d), hasSticker);

  // 贴纸边缘微微鼓起，靠弯曲法线做出倒角
  let bevel = mask * smoothstep(-0.11, 0.0, d) * 0.55;
  let dir = normalize(in.uv + vec2f(1e-5));
  let n = normalize(normalize(in.normal) + (in.tangentU * dir.x + in.tangentV * dir.y) * bevel);

  let v = normalize(scene.eye.xyz - in.world);
  let l = normalize(vec3f(0.35, 0.85, 0.45));
  let h = normalize(l + v);
  let plastic = scene.palette[7].rgb;
  var base = mix(plastic, scene.palette[min(in.color, 7u)].rgb, mask);
  let lit = in.glow * mask * scene.eye.w;
  base = mix(base, vec3f(1.0), lit * 0.45);

  let diffuse = 0.74 + 0.24 * n.y + 0.42 * max(dot(n, l), 0.0) + 0.08 * n.z;
  let fresnel = 0.04 + 0.5 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
  let spec = pow(max(dot(n, h), 0.0), 90.0) * mix(0.08, 0.35, mask);
  var color = base * diffuse + vec3f(studio(reflect(-v, n)) * fresnel + spec);
  color += base * lit * 0.5;
  return vec4f(pow(clamp(color, vec3f(0.0), vec3f(1.0)), vec3f(1.0 / 2.2)), 1.0);
}

struct ShadowOut {
  @builtin(position) clip: vec4f,
  @location(0) p: vec2f,
}

@vertex
fn vsShadow(@builtin(vertex_index) i: u32) -> ShadowOut {
  let p = vec2f(f32(i & 1u) * 2.0 - 1.0, f32(i >> 1u) * 2.0 - 1.0) * 2.4;
  var out: ShadowOut;
  // 从下往上看时阴影平面会挡在魔方前面，直接收成一个点
  let q = select(p, vec2f(0.0), scene.eye.y < -1.32);
  out.clip = scene.viewProj * vec4f(q.x, -1.32, q.y, 1.0);
  out.p = p;
  return out;
}

@fragment
fn fsShadow(in: ShadowOut) -> @location(0) vec4f {
  let d = roundedBox(in.p, 0.95, 0.2);
  // 输出为预乘 alpha 的黑色
  return vec4f(0.0, 0.0, 0.0, 0.30 * pow(1.0 - smoothstep(-0.75, 0.6, d), 1.6));
}
