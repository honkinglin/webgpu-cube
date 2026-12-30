import { CubeState } from "../core/cube";
import { invertMoves, parseAlg } from "../core/notation";
import type { Demo } from "./courses";

/** 演示的起始状态：由结束状态倒推 */
export function demoStart(d: Demo): CubeState {
  const s = new CubeState(d.order).applyAll(parseAlg(d.hold ?? "z2", d.order));
  if (d.base) s.applyAll(parseAlg(d.base, d.order));
  return d.fromSolved ? s : s.applyAll(invertMoves(parseAlg(d.alg, d.order)));
}
