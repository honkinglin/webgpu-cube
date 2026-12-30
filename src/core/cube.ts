/**
 * N 阶魔方的纯逻辑模型，不依赖渲染。
 *
 * 坐标系：+x 右、+y 上、+z 朝向观察者。每个小块存位置和朝向（都是整数），
 * 转动就是把一层小块绕轴做 90° 整数旋转，因此永远不会有浮点误差累积。
 */

import { msg } from "../i18n/t";

export type Vec3 = [number, number, number];
export type Axis = 0 | 1 | 2;

/** 面编号 = 轴 * 2 + (负方向 ? 1 : 0)。颜色也用同一套编号：颜色 i 就是复原状态下 i 面的颜色。 */
export const R = 0, L = 1, U = 2, D = 3, F = 4, B = 5;
export const FACE_NAMES = ["R", "L", "U", "D", "F", "B"] as const;
export const COLOR_NAMES = [msg("红"), msg("橙"), msg("白"), msg("黄"), msg("绿"), msg("蓝")];
export const WHITE = U, YELLOW = D;

export interface Move {
  axis: Axis;
  /** 参与转动的层区间，0 是轴的负方向一侧，包含两端 */
  from: number;
  to: number;
  /** 转了几个 90°，按右手定则绕正轴为正 */
  turns: number;
}

export interface Cubie {
  /** 复原状态下的位置，每维 0..n-1，同时是小块的唯一身份 */
  home: Vec3;
  /** 当前位置，每维 0..n-1 */
  pos: Vec3;
  /** 小块自身 x/y/z 轴当前指向的世界方向 */
  basis: [Vec3, Vec3, Vec3];
}

export interface Sticker { face: number; color: number }

export function faceNormal(face: number): Vec3 {
  const v: Vec3 = [0, 0, 0];
  v[face >> 1] = face & 1 ? -1 : 1;
  return v;
}

export function faceOf(v: Vec3): number {
  const axis = v[0] ? 0 : v[1] ? 1 : 2;
  return axis * 2 + (v[axis] < 0 ? 1 : 0);
}

const mod4 = (t: number) => ((t % 4) + 4) % 4;

export function rotateVec([x, y, z]: Vec3, axis: Axis, turns: number): Vec3 {
  for (let i = mod4(turns); i > 0; i--) {
    if (axis === 0) [y, z] = [-z, y];
    else if (axis === 1) [x, z] = [z, -x];
    else [x, y] = [-y, x];
  }
  // `+ 0` 把 -0 归一成 0
  return [x + 0, y + 0, z + 0];
}

export const rotateFace = (face: number, axis: Axis, turns: number) =>
  faceOf(rotateVec(faceNormal(face), axis, turns));

export const invertMove = (m: Move): Move => ({ ...m, turns: -m.turns });
export const isRotation = (m: Move, n: number) => m.from === 0 && m.to === n - 1;

export class CubeState {
  readonly n: number;
  cubies: Cubie[];

  constructor(n: number, cubies?: Cubie[]) {
    this.n = n;
    this.cubies = cubies ?? CubeState.solvedCubies(n);
  }

  private static solvedCubies(n: number): Cubie[] {
    const out: Cubie[] = [];
    const outer = (i: number) => i === 0 || i === n - 1;
    for (let x = 0; x < n; x++)
      for (let y = 0; y < n; y++)
        for (let z = 0; z < n; z++)
          if (outer(x) || outer(y) || outer(z))
            out.push({ home: [x, y, z], pos: [x, y, z], basis: [[1, 0, 0], [0, 1, 0], [0, 0, 1]] });
    return out;
  }

  clone(): CubeState {
    return new CubeState(this.n, this.cubies.map((c) => ({ home: c.home, pos: c.pos, basis: [...c.basis] })));
  }

  apply(move: Move): this {
    const turns = mod4(move.turns);
    if (!turns) return this;
    const c = (this.n - 1) / 2;
    for (const q of this.cubies) {
      const layer = q.pos[move.axis];
      if (layer < move.from || layer > move.to) continue;
      const p = rotateVec([q.pos[0] - c, q.pos[1] - c, q.pos[2] - c], move.axis, turns);
      q.pos = [p[0] + c, p[1] + c, p[2] + c];
      q.basis = [
        rotateVec(q.basis[0], move.axis, turns),
        rotateVec(q.basis[1], move.axis, turns),
        rotateVec(q.basis[2], move.axis, turns),
      ];
    }
    return this;
  }

  applyAll(moves: Move[]): this {
    for (const m of moves) this.apply(m);
    return this;
  }

  /** 小块自身的 face 面有没有贴纸 */
  hasSticker(q: Cubie, localFace: number): boolean {
    return q.home[localFace >> 1] === (localFace & 1 ? 0 : this.n - 1);
  }

  /** 小块上所有贴纸：当前朝向哪个面、是什么颜色 */
  stickers(q: Cubie): Sticker[] {
    const out: Sticker[] = [];
    for (let f = 0; f < 6; f++) {
      if (!this.hasSticker(q, f)) continue;
      const b = q.basis[f >> 1];
      const s = f & 1 ? -1 : 1;
      out.push({ face: faceOf([b[0] * s, b[1] * s, b[2] * s]), color: f });
    }
    return out;
  }

  colorAt(pos: Vec3, face: number): number {
    const q = this.cubies.find((c) => c.pos[0] === pos[0] && c.pos[1] === pos[1] && c.pos[2] === pos[2])!;
    return this.stickers(q).find((s) => s.face === face)!.color;
  }

  /** 六个面各自同色即为复原，与整体朝向无关 */
  isSolved(): boolean {
    const seen = [-1, -1, -1, -1, -1, -1];
    for (const q of this.cubies)
      for (const { face, color } of this.stickers(q)) {
        if (seen[face] === -1) seen[face] = color;
        else if (seen[face] !== color) return false;
      }
    return true;
  }

  toJSON() {
    return { n: this.n, cubies: this.cubies };
  }
}

/** 贴纸数：3 角块，2 棱块，1 中心块 */
export const pieceKind = (n: number, home: Vec3) =>
  home.reduce((k, i) => k + (i === 0 || i === n - 1 ? 1 : 0), 0);
