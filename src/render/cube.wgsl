struct Scene {
  viewProj: mat4x4f,
  eye: vec4f,               // xyz 相机位置，w 提示高亮的呼吸值
  // 0-5 六面颜色，6 淡化，7 塑料，8 地面，9 雾（与页面底色一致）
  // 10 最近四次转动距今的秒数，11.x 复原距今的秒数，11.y 是否在贴纸上画符号
  palette: array<vec4f, 12>,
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
  @location(8) colorsB: vec4f, // xy 剩余两面颜色，z 高亮，w 地面方块为 1 + 随机数，魔方为 0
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
  @location(7) @interpolate(flat) ground: vec3f, // x 是否地面，y 彩色波纹强度，z 随机数
}

fn ring(d: f32, age: f32, speed: f32, width: f32) -> f32 {
  let x = (d - age * speed) / width;
  return exp(-x * x) * exp(-age * 1.7);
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
  var world = model * vec4f(v.position, 1.0);
  out.ground = vec3f(0.0);
  if (v.colorsB.w > 0.5) {
    let c = v.m3.xyz;
    let d = length(c.xz);
    let ages = scene.palette[10];
    let win = ring(d, scene.palette[11].x, 7.0, 1.6);
    var lift = ring(d, ages.x, 9.0, 0.9) + ring(d, ages.y, 9.0, 0.9) + ring(d, ages.z, 9.0, 0.9) + ring(d, ages.w, 9.0, 0.9);
    lift = min(lift, 1.4) * 0.17 + win * 0.55;
    // 镜头降到地面以下时，地面方块收起来，不挡住魔方底面
    let show = smoothstep(-1.2, 0.2, scene.eye.y);
    world = vec4f(c + (world.xyz - c) * show + vec3f(0.0, lift, 0.0), 1.0);
    out.ground = vec3f(1.0, win, v.colorsB.w - 1.0);
  }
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

/// 贴纸上的符号，负值在图形内。红三角、橙圆环、黄圆点、绿横杠、蓝叉，白色留空
fn glyph(color: u32, p: vec2f) -> f32 {
  let r = length(p);
  switch color {
    case 0u: { return max(abs(p.x) * 0.875 + p.y * 0.485, -p.y) - 0.19; }
    case 1u: { return abs(r - 0.27) - 0.085; }
    case 3u: { return r - 0.24; }
    case 4u: { return max(abs(p.x) - 0.36, abs(p.y) - 0.11); }
    case 5u: { let q = abs(vec2f(p.x + p.y, p.x - p.y)) * 0.7071; return min(max(q.x - 0.4, q.y - 0.1), max(q.y - 0.4, q.x - 0.1)); }
    default: { return 1.0; }
  }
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
  let isGround = in.ground.x > 0.5;
  let hasSticker = in.color < 7u;
  let mask = select(0.0, 1.0 - smoothstep(-aa, aa, d), hasSticker);

  // 贴纸边缘微微鼓起，靠弯曲法线做出倒角
  let bevel = mask * smoothstep(-0.11, 0.0, d) * 0.55;
  let dir = normalize(in.uv + vec2f(1e-5));
  let n = normalize(normalize(in.normal) + (in.tangentU * dir.x + in.tangentV * dir.y) * bevel);

  let v = normalize(scene.eye.xyz - in.world);
  let l = normalize(vec3f(0.35, 0.85, 0.45));
  let h = normalize(l + v);
  let plastic = select(scene.palette[7].rgb, scene.palette[8].rgb, isGround);
  var sticker = scene.palette[min(in.color, 7u)].rgb;
  let g = glyph(in.color, in.uv);
  let gw = max(fwidth(g), 1e-4);
  if (scene.palette[11].y > 0.5 && !isGround) {
    let light = dot(sticker, vec3f(0.2126, 0.7152, 0.0722)) < 0.14;
    sticker = mix(sticker, select(vec3f(0.01), vec3f(0.9), light), (1.0 - smoothstep(-gw, gw, g)) * 0.85);
  }
  var base = mix(plastic, sticker, mask);
  let lit = in.glow * mask * scene.eye.w;
  base = mix(base, vec3f(1.0), lit * 0.13);

  let diffuse = 0.74 + 0.24 * n.y + 0.42 * max(dot(n, l), 0.0) + 0.08 * n.z;
  let fresnel = 0.04 + 0.5 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
  let spec = pow(max(dot(n, h), 0.0), 90.0) * mix(0.08, 0.35, mask);
  var color = base * diffuse + vec3f(studio(reflect(-v, n)) * fresnel + spec);
  color += base * lit * 0.5;
  if (isGround) {
    // 零星的彩色方块压暗，复原的波纹经过时整片亮起
    let far = length(in.world.xz);
    let party = scene.palette[u32(in.ground.z * 5.99)].rgb;
    color = mix(color, plastic * diffuse, mask * 0.45);
    color = mix(color, party * (diffuse + 0.25), clamp(in.ground.y * 1.6, 0.0, 0.95));
    let shade = 1.0 - smoothstep(-0.9, 1.1, roundedBox(in.world.xz, 1.0, 0.3));
    color *= 1.0 - 0.62 * shade;
    color *= 1.12 - 0.06 * far;
    color = mix(color, scene.palette[9].rgb, smoothstep(3.0, 11.5, far));
  }
  return vec4f(pow(clamp(color, vec3f(0.0), vec3f(1.0)), vec3f(1.0 / 2.2)), 1.0);
}
