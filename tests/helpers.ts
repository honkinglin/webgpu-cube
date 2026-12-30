import { expect } from "vitest";
import { demoStart } from "../src/content/demo";
import { GUIDES } from "../src/content/guides";

export const F = 4;
const R = 0, U = 2, GREEN = 4, ORANGE = 1, WHITE = 2, YELLOW = 3;
const at = (id: string, title: string) => {
  const s = GUIDES[id].find((x) => x.title.startsWith(title))!;
  return demoStart({ order: 3, ...s.demo });
};

/** 逐条核对正文里写死的颜色和方位 */
export function GREEN_ORANGE_CHECK() {
  const flower = at("3x3/daisy", "先拼一朵小花");
  expect(flower.colorAt([1, 2, 1], U)).toBe(YELLOW);
  for (const p of [[1, 2, 2], [1, 2, 0], [0, 2, 1], [2, 2, 1]] as [number, number, number][]) expect(flower.colorAt(p, U)).toBe(WHITE);
  expect(at("3x3/daisy", "花瓣在右边").colorAt([2, 1, 2], F)).toBe(WHITE);
  expect(at("3x3/daisy", "花瓣在左边").colorAt([0, 1, 2], F)).toBe(WHITE);
  expect(at("3x3/daisy", "花瓣在底下").colorAt([1, 0, 2], 3)).toBe(WHITE);
  expect(at("3x3/daisy", "花瓣站歪了").colorAt([1, 2, 2], F)).toBe(WHITE);
  const blocked = at("3x3/daisy", "上面已经有花瓣了");
  expect(blocked.colorAt([2, 1, 2], F)).toBe(WHITE);
  expect(blocked.colorAt([2, 2, 1], U)).toBe(WHITE);
  const aligned = at("3x3/cross", "颜色对上了");
  expect([aligned.colorAt([1, 2, 2], U), aligned.colorAt([1, 2, 2], F), aligned.colorAt([1, 1, 2], F)]).toEqual([WHITE, GREEN, GREEN]);
  const off = at("3x3/cross", "颜色没对上");
  expect([off.colorAt([2, 2, 1], U), off.colorAt([2, 2, 1], R), off.colorAt([2, 1, 1], R)]).toEqual([WHITE, GREEN, ORANGE]);
  const quiz = at("3x3/cross", "这片花瓣该怎么放");
  expect([quiz.colorAt([1, 2, 2], F), quiz.colorAt([1, 1, 2], F)]).toEqual([ORANGE, GREEN]);
  const corner = at("3x3/corners", "另外两种颜色");
  expect([corner.colorAt([2, 2, 2], R), corner.colorAt([2, 2, 2], U), corner.colorAt([2, 2, 2], F)].sort()).toEqual([ORANGE, WHITE, GREEN]);
  expect(at("3x3/corners", "一遍没好").colorAt([2, 2, 2], U)).toBe(WHITE);
  const pieces = at("basics/pieces", "这一面最后");
  expect(pieces.colorAt([1, 1, 2], F)).toBe(GREEN);
}
