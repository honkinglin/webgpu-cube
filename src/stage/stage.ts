import {
  CubeState, faceNormal, type Axis, type Cubie, type Move, type Vec3,
} from "../core/cube";
import { MASKS, type MaskName } from "../core/masks";
import { createRenderer } from "../render";
import { cross, dot, lookAt, multiply, normalize, perspective, rotateAxis, sub, type Mat4 } from "../render/math";
import { DIMMED, INSTANCE_FLOATS, PLASTIC, RIPPLES, WIN, type Frame, type Renderer } from "../render/types";
import { SCENES, buildGround, buildPalette, hexToRgb, type SceneName } from "./palette";

const FOV = (32 * Math.PI) / 180;
const HOME_YAW = 0.62, HOME_PITCH = 0.52;
const EPS = 1e-6;
const ease = (t: number) => 1 - Math.pow(1 - t, 3);

interface Job {
  move: Move;
  duration: number;
  /** 动画起始角（拖拽松手时不是 0） */
  startAngle: number;
  start: number;
  done: (completed: boolean) => void;
}
interface Hit { cell: Vec3; face: number; point: Vec3 }
interface Drag {
  id: number;
  x: number; y: number;
  lastX: number; lastY: number;
  hit: Hit | null;
  twist?: { axis: Axis; layer: number; dir: [number, number]; pixels: number; sign: number; angle: number };
}

/**
 * 舞台：持有一颗魔方、相机、动画队列和指针交互。
 * 不知道计时、教程、教练这些事，只通过回调把“转完了一步”告诉外面。
 */
export class Stage {
  state = new CubeState(3);
  /** 允许拖拽转层；关闭时拖拽只转视角 */
  interactive = true;
  /** 每一步真正生效后触发。byUser 表示来自拖拽 */
  onMove: ((move: Move, byUser: boolean) => void) | null = null;
  /** 一层转到位时触发，用于音效；被打断而直接生效的不算 */
  onSnap: (() => void) | null = null;
  onError: ((message: string) => void) | null = null;
  onReady: ((backend: Renderer["backend"]) => void) | null = null;

  readonly canvas = document.createElement("canvas");
  readonly element = document.createElement("div");
  private labels: HTMLSpanElement[] = [];
  private renderer: Renderer | null = null;
  private palette = buildPalette("dark");
  private clear = hexToRgb(SCENES.dark.fog);
  private ground = buildGround();
  /** 最近几次波纹的开始时间 */
  private ripples = [-1e9, -1e9, -1e9, -1e9];
  private wonAt = -1e9;
  /** 画布铺满整个区域，魔方则摆在 frame 元素所在的位置 */
  private frameEl: HTMLElement | null = null;
  private view = { x: 0, y: 0, w: 0, h: 0 };
  private spinning = false;
  private lastFrame = 0;
  private instances = new Float32Array(0);
  private mask: MaskName = "all";
  private focus = new Set<string>();
  private queue: Job[] = [];
  private active: { axis: Axis; from: number; to: number; angle: number } | null = null;
  private drag: Drag | null = null;
  private yaw = HOME_YAW; private pitch = HOME_PITCH;
  private viewTween: { yaw: number; pitch: number } | null = null;
  private eye: Vec3 = [0, 0, 5];
  private basis: { right: Vec3; up: Vec3; back: Vec3 } = { right: [1, 0, 0], up: [0, 1, 0], back: [0, 0, 1] };
  private viewProj: Mat4 = new Float32Array(16);
  private raf = 0;
  private observer = new ResizeObserver(() => this.resize());
  private reduced = matchMedia("(prefers-reduced-motion: reduce)");

  constructor() {
    this.element.className = "stage";
    this.canvas.tabIndex = 0;
    this.canvas.setAttribute("role", "img");
    this.canvas.setAttribute("aria-label", "三维魔方。拖拽魔方转动一层，拖拽空白处旋转视角，方向键也能旋转视角");
    this.element.append(this.canvas);
    for (const [i, name] of ["右 R", "左 L", "上 U", "下 D", "前 F", "后 B"].entries()) {
      const span = document.createElement("span");
      span.className = "face-label";
      span.setAttribute("aria-hidden", "true");
      span.textContent = name;
      span.dataset.face = String(i);
      this.labels.push(span);
      this.element.append(span);
    }
    this.observer.observe(this.element);
    this.canvas.addEventListener("pointerdown", this.onDown);
    this.canvas.addEventListener("pointermove", this.onMovePointer);
    this.canvas.addEventListener("pointerup", this.onUp);
    this.canvas.addEventListener("pointercancel", this.onUp);
    this.canvas.addEventListener("dblclick", (e) => { if (!this.pick(e.offsetX, e.offsetY)) this.resetView(); });
    this.canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    this.canvas.addEventListener("keydown", this.onKey);
    void this.start();
  }

  private async start(retried = false) {
    const lost = () => {
      if (retried) this.onError?.("显卡连接中断了，刷新页面可以恢复。");
      else void this.start(true);
    };
    this.renderer = await createRenderer(this.canvas, lost);
    if (!this.renderer) {
      this.onError?.("这个浏览器既不支持 WebGPU 也不支持 WebGL2，看不到 3D 魔方。请换用新版 Chrome、Edge、Safari 或 Firefox。");
      return;
    }
    this.size = "";
    this.onReady?.(this.renderer.backend);
    this.resize();
  }

  // —— 对外操作 ——

  /** 指定魔方摆放的位置。换位置时镜头会滑过去 */
  setFrame(el: HTMLElement) {
    if (this.frameEl) this.observer.unobserve(this.frameEl);
    this.frameEl = el;
    this.observer.observe(el);
    this.invalidate();
  }

  setScene(name: SceneName) {
    this.palette = buildPalette(name);
    this.clear = hexToRgb(SCENES[name].fog);
    this.invalidate();
  }

  /** 标题画面里缓缓环绕 */
  setSpinning(on: boolean) {
    this.spinning = on && !this.reduced.matches;
    this.invalidate();
  }

  celebrate() {
    if (!this.reduced.matches) this.wonAt = performance.now();
    this.invalidate();
  }

  /** 换一颗魔方。未播完的动画会先立即生效 */
  load(state: CubeState, options: { mask?: MaskName; focus?: Vec3[]; interactive?: boolean } = {}) {
    this.flush();
    this.state = state;
    this.mask = options.mask ?? "all";
    this.interactive = options.interactive ?? true;
    this.setFocus(options.focus ?? []);
    this.invalidate();
  }

  setFocus(homes: Vec3[]) {
    this.focus = new Set(homes.map(String));
    this.invalidate();
  }

  get busy() { return this.queue.length > 0 || !!this.drag?.twist; }

  /** 排队转动。完成后 resolve(true)，被打断则 resolve(false) */
  turn(move: Move, duration = 260): Promise<boolean> {
    // 手还拖着某层时先放开它，避免两个动作叠在一起
    if (this.drag?.twist) this.release();
    return new Promise((done) => {
      this.queue.push({ move, duration: this.reduced.matches ? 0 : duration, startAngle: 0, start: 0, done });
      this.invalidate();
    });
  }

  /** 让排队的动作立即全部生效 */
  flush() {
    this.drag = null;
    this.active = null;
    while (this.queue.length) this.commit(this.queue.shift()!, true);
  }

  resetView() {
    // 环绕过很多圈时取最近的一圈，避免倒着转回来
    this.yaw -= Math.round((this.yaw - HOME_YAW) / (Math.PI * 2)) * Math.PI * 2;
    this.viewTween = { yaw: HOME_YAW, pitch: HOME_PITCH };
    this.invalidate();
  }

  showLabels(on: boolean) {
    this.element.classList.toggle("with-labels", on);
    this.invalidate();
  }

  invalidate() {
    if (!this.raf) this.raf = requestAnimationFrame(this.frame);
  }

  // —— 每帧 ——

  private frame = (now: number) => {
    this.raf = 0;
    if (!this.renderer) return;
    let again = this.advance(now);
    if (this.viewTween) {
      const k = this.reduced.matches ? 1 : 0.18;
      this.yaw += (this.viewTween.yaw - this.yaw) * k;
      this.pitch += (this.viewTween.pitch - this.pitch) * k;
      if (Math.abs(this.viewTween.yaw - this.yaw) + Math.abs(this.viewTween.pitch - this.pitch) < 1e-3) this.viewTween = null;
      again = true;
    }
    if (this.spinning && !this.drag) {
      this.yaw += Math.min(now - this.lastFrame, 50) * 0.00016;
      again = true;
    }
    this.lastFrame = now;
    if (this.glide()) again = true;
    this.updateCamera();
    const age = (t: number) => Math.min(99, Math.max(0, (now - t) / 1000));
    this.palette.set(this.ripples.map(age), RIPPLES * 4);
    this.palette[WIN * 4] = age(this.wonAt);
    if (this.ripples.some((t) => now - t < 2200) || now - this.wonAt < 3500) again = true;
    const count = this.writeInstances();
    const pulsing = this.focus.size > 0;
    const frame: Frame = {
      viewProj: this.viewProj, eye: this.eye, palette: this.palette, instances: this.instances, count,
      ground: this.ground, clear: this.clear,
      pulse: !pulsing ? 0 : this.reduced.matches ? 0.6 : 0.5 + 0.5 * Math.sin(now / 260),
    };
    this.renderer.draw(frame);
    this.placeLabels();
    if (again || (pulsing && !this.reduced.matches)) this.invalidate();
  };

  private advance(now: number): boolean {
    const job = this.queue[0];
    if (!job) return false;
    if (!job.start) job.start = now;
    // 积压多步时逐渐加速，快速按键不会拖沓
    const duration = job.duration / (1 + Math.max(0, this.queue.length - 2) * 0.35);
    const t = duration <= 0 ? 1 : Math.min(1, (now - job.start) / duration);
    const target = (job.move.turns * Math.PI) / 2;
    if (t < 1) {
      this.active = { axis: job.move.axis, from: job.move.from, to: job.move.to, angle: job.startAngle + (target - job.startAngle) * ease(t) };
      return true;
    }
    this.active = null;
    this.queue.shift();
    this.commit(job, false);
    return true;
  }

  private userJobs = new WeakSet<Job>();
  private commit(job: Job, interrupted: boolean) {
    if (job.move.turns % 4) {
      this.state.apply(job.move);
      if (!interrupted) {
        this.onSnap?.();
        this.ripple();
      }
      this.onMove?.(job.move, this.userJobs.has(job));
    }
    job.done(!interrupted);
  }

  private ripple() {
    if (this.reduced.matches) return;
    const now = performance.now();
    // 打乱时转得太密，隔一会儿才起一圈
    if (now - Math.max(...this.ripples) < 130) return;
    this.ripples[this.ripples.indexOf(Math.min(...this.ripples))] = now;
  }

  /** 让取景框滑向目标位置，返回是否还在移动 */
  private glide(snap = false): boolean {
    const outer = this.element.getBoundingClientRect();
    const box = (this.frameEl ?? this.element).getBoundingClientRect();
    if (!box.width || !box.height) return false;
    const goal = { x: box.left - outer.left, y: box.top - outer.top, w: box.width, h: box.height };
    const v = this.view;
    const far = Math.abs(goal.x - v.x) + Math.abs(goal.y - v.y) + Math.abs(goal.w - v.w) + Math.abs(goal.h - v.h);
    if (snap || !v.w || this.reduced.matches || far < 0.5) { this.view = goal; return false; }
    const k = 0.16;
    this.view = { x: v.x + (goal.x - v.x) * k, y: v.y + (goal.y - v.y) * k, w: v.w + (goal.w - v.w) * k, h: v.h + (goal.h - v.h) * k };
    return true;
  }

  private writeInstances(): number {
    const { n, cubies } = this.state;
    if (this.instances.length < cubies.length * INSTANCE_FLOATS)
      this.instances = new Float32Array(cubies.length * INSTANCE_FLOATS);
    const scale = 1 / n;
    const show = MASKS[this.mask];
    cubies.forEach((q, i) => {
      const o = i * INSTANCE_FLOATS;
      const a = this.active;
      const turning = a && q.pos[a.axis] >= a.from && q.pos[a.axis] <= a.to;
      const place = (v: Vec3) => (turning ? rotateAxis(v, a.axis, a.angle) : v);
      for (let c = 0; c < 3; c++) {
        const v = place(q.basis[c]);
        this.instances.set([v[0] * scale, v[1] * scale, v[2] * scale, 0], o + c * 4);
      }
      const at = (k: number) => (2 * k - (n - 1)) * scale;
      const p = place([at(q.pos[0]), at(q.pos[1]), at(q.pos[2])]);
      this.instances.set([p[0], p[1], p[2], 1], o + 12);
      for (let f = 0; f < 6; f++)
        this.instances[o + 16 + f] = !this.state.hasSticker(q, f) ? PLASTIC : show(this.state, q as Cubie, f) ? f : DIMMED;
      this.instances[o + 22] = this.focus.has(String(q.home)) ? 1 : 0;
    });
    return cubies.length;
  }

  private updateCamera() {
    const { x, y, w, h } = this.view;
    const W = Math.max(1, this.element.clientWidth), H = Math.max(1, this.element.clientHeight);
    const aspect = Math.max(w, 1) / Math.max(h, 1);
    // 让魔方的外接球连同留白始终放得下
    const fit = Math.min(1, aspect);
    const distance = 1.84 / Math.sin(Math.atan(Math.tan(FOV / 2) * fit));
    const cp = Math.cos(this.pitch);
    const back = normalize([Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp]);
    this.eye = [back[0] * distance, back[1] * distance, back[2] * distance];
    const right = normalize(cross([0, 1, 0], back));
    const up = cross(back, right);
    this.basis = { right, up, back };
    // 先按取景框投影，再把取景框摆到整张画布里的对应位置
    const place = new Float32Array([w / W, 0, 0, 0, 0, h / H, 0, 0, 0, 0, 1, 0, (2 * x + w) / W - 1, 1 - (2 * y + h) / H, 0, 1]);
    this.viewProj = multiply(place, multiply(perspective(FOV, aspect, 0.5, 60), lookAt(this.eye, right, up, back)));
  }

  private project(p: Vec3): [number, number] {
    const m = this.viewProj;
    const x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12];
    const y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13];
    const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
    return [((x / w + 1) / 2) * this.element.clientWidth, ((1 - y / w) / 2) * this.element.clientHeight];
  }

  private placeLabels() {
    if (!this.element.classList.contains("with-labels")) return;
    this.labels.forEach((el, face) => {
      const n = faceNormal(face);
      // 贴着轮廓外沿放，避免挡住贴纸：侧面放在上下边，顶面底面放在背对镜头的边
      const m: Vec3 = [0, 0, 0];
      if (n[1]) {
        const a = Math.abs(this.eye[0]) > Math.abs(this.eye[2]) ? 0 : 2;
        m[a] = this.eye[a] > 0 ? -1 : 1;
      } else m[1] = this.eye[1] > 0 ? -1 : 1;
      const p = n.map((v, i) => (v + m[i]) * 1.12) as Vec3;
      const facing = dot(n, normalize(sub(this.eye, n))) > 0.12;
      el.style.opacity = facing ? "1" : "0";
      const [x, y] = this.project(p);
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
    });
  }

  private resized = false;
  private size = "";
  private resize() {
    const { clientWidth: w, clientHeight: h } = this.element;
    if (!this.renderer || !w || !h) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const size = `${w}x${h}@${dpr}`;
    if (size !== this.size) {
      this.size = size;
      this.renderer.resize(Math.round(w * dpr), Math.round(h * dpr));
    }
    // 立刻重画，避免尺寸变化后闪一帧空白
    if (!this.resized) { this.resized = true; this.glide(true); }
    cancelAnimationFrame(this.raf);
    this.frame(performance.now());
  }

  // —— 指针交互 ——

  /** 屏幕坐标下的射线与整颗魔方求交 */
  private pick(px: number, py: number): Hit | null {
    const { x: left, y: top, w, h } = this.view;
    const t = Math.tan(FOV / 2);
    const x = (((px - left) / w) * 2 - 1) * t * (w / h), y = (1 - ((py - top) / h) * 2) * t;
    const { right, up, back } = this.basis;
    const d = normalize([0, 1, 2].map((i) => right[i] * x + up[i] * y - back[i]) as Vec3);
    let near = -Infinity, far = Infinity, axis = 0;
    for (let i = 0; i < 3; i++) {
      if (Math.abs(d[i]) < EPS) { if (Math.abs(this.eye[i]) > 1) return null; continue; }
      const a = (-1 - this.eye[i]) / d[i], b = (1 - this.eye[i]) / d[i];
      if (Math.min(a, b) > near) { near = Math.min(a, b); axis = i; }
      far = Math.min(far, Math.max(a, b));
    }
    if (near > far || near < 0) return null;
    const point = [0, 1, 2].map((i) => this.eye[i] + d[i] * near) as Vec3;
    const n = this.state.n;
    const cell = point.map((v) => Math.max(0, Math.min(n - 1, Math.floor(((v + 1) / 2) * n)))) as Vec3;
    return { cell, face: axis * 2 + (point[axis] < 0 ? 1 : 0), point };
  }

  private onDown = (e: PointerEvent) => {
    if (this.drag) return;
    this.canvas.setPointerCapture(e.pointerId);
    this.viewTween = null;
    const canTwist = this.interactive && !this.queue.length && e.button === 0;
    this.drag = {
      id: e.pointerId, x: e.offsetX, y: e.offsetY, lastX: e.offsetX, lastY: e.offsetY,
      hit: canTwist ? this.pick(e.offsetX, e.offsetY) : null,
    };
  };

  private onMovePointer = (e: PointerEvent) => {
    const g = this.drag;
    if (!g) {
      if (e.pointerType === "mouse") this.canvas.style.cursor = this.interactive && this.pick(e.offsetX, e.offsetY) ? "pointer" : "grab";
      return;
    }
    if (g.id !== e.pointerId) return;
    const dx = e.offsetX - g.x, dy = e.offsetY - g.y;
    if (!g.hit) {
      this.orbit((e.offsetX - g.lastX) * -0.008, (e.offsetY - g.lastY) * 0.008);
    } else {
      if (!g.twist) {
        if (Math.hypot(dx, dy) < 7) return;
        g.twist = this.chooseTwist(g.hit, dx, dy);
      }
      const tw = g.twist;
      // 拖过一个魔方边长约转 115°，手感接近真的拨动
      tw.angle = ((dx * tw.dir[0] + dy * tw.dir[1]) / tw.pixels) * tw.sign;
      this.active = { axis: tw.axis, from: tw.layer, to: tw.layer, angle: tw.angle };
      this.invalidate();
    }
    g.lastX = e.offsetX; g.lastY = e.offsetY;
  };

  /** 从拖拽方向判断想转哪一层：在贴纸所在平面的两个方向里选屏幕上更接近的 */
  private chooseTwist(hit: Hit, dx: number, dy: number): NonNullable<Drag["twist"]> {
    const normalAxis = hit.face >> 1;
    let best: NonNullable<Drag["twist"]> | undefined, bestFit = -1;
    for (const a of [0, 1, 2] as Axis[]) {
      if (a === normalAxis) continue;
      const step: Vec3 = [...hit.point];
      step[a] += 0.1;
      const p0 = this.project(hit.point), p1 = this.project(step);
      const vx = p1[0] - p0[0], vy = p1[1] - p0[1];
      const len = Math.hypot(vx, vy) || EPS;
      const fit = Math.abs((dx * vx + dy * vy) / len);
      if (fit <= bestFit) continue;
      bestFit = fit;
      const t: Vec3 = [0, 0, 0];
      t[a] = 1;
      const spin = cross(faceNormal(hit.face), t);
      const axis = spin.findIndex((v) => v !== 0) as Axis;
      best = { axis, layer: hit.cell[axis], dir: [vx / len, vy / len], pixels: len * 10, sign: spin[axis], angle: 0 };
    }
    return best!;
  }

  private onUp = (e: PointerEvent) => {
    if (this.drag?.id === e.pointerId) this.release();
  };

  private release() {
    const tw = this.drag?.twist;
    this.drag = null;
    if (!tw) return;
    // 超过 25° 就算转了一步，轻轻一拨也能成
    const quarter = Math.PI / 2;
    const turns = Math.sign(tw.angle) * Math.floor(Math.abs(tw.angle) / quarter + 1 - 25 / 90);
    const move: Move = { axis: tw.axis, from: tw.layer, to: tw.layer, turns: turns + 0 };
    const job: Job = { move, duration: this.reduced.matches ? 0 : 160, startAngle: tw.angle, start: 0, done: () => {} };
    this.userJobs.add(job);
    this.queue.push(job);
    this.invalidate();
  }

  private orbit(yaw: number, pitch: number) {
    this.yaw += yaw;
    this.pitch = Math.max(-1.35, Math.min(1.35, this.pitch + pitch));
    this.invalidate();
  }

  private onKey = (e: KeyboardEvent) => {
    const step: Record<string, [number, number]> = {
      ArrowLeft: [-0.2, 0], ArrowRight: [0.2, 0], ArrowUp: [0, 0.2], ArrowDown: [0, -0.2],
    };
    if (!step[e.key]) return;
    e.preventDefault();
    this.orbit(...step[e.key]);
  };
}

