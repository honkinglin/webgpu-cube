import { describe, expect, it, vi } from "vitest";
import { nextHint, stageOf } from "../src/core/coach";
import { ALG_5, coreOf } from "../src/core/coach5";
import { CubeState, pieceKind } from "../src/core/cube";
import { invertAlg, moveToToken, parseAlg, parseToken } from "../src/core/notation";
import { scramble } from "../src/core/scramble";
import { Session } from "../src/stage/session";
import type { Stage } from "../src/stage/stage";
import { FakeStage } from "./fake-stage";

vi.hoisted(() => Object.assign(globalThis, { addEventListener: () => {}, localStorage: { getItem: () => null, setItem: () => {} } }));

const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const run = (s: CubeState, alg: string) => s.applyAll(parseAlg(alg, 5));
/** 数量可以用环境变量临时加大：COACH5=2000 FROM=1 */
const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const COUNT = Number(env.COACH5 ?? 60), FROM = Number(env.FROM ?? 1);

describe("五阶教练", () => {
  it("随机打乱都能一步步教到复原，阶段不倒退，特殊情况约一半会遇到", () => {
    let parity = 0, hints = 0, turns = 0, most = 0;
    for (let seed = FROM; seed < FROM + COUNT; seed++) {
      const s = new CubeState(5).applyAll(scramble(5, rng(seed * 7919)));
      run(s, ["", "x", "z'", "x2 y"][seed % 4]);
      let stage = 0, steps = 0;
      for (;;) {
        const h = nextHint(s);
        if (h.done) break;
        expect(h.tokens.length, `seed ${seed}`).toBeGreaterThan(0);
        expect(h.stage, `seed ${seed}`).toBeGreaterThanOrEqual(stage);
        expect(h.stage).toBe(stageOf(s));
        expect([h.title(), h.why()].join()).not.toMatch(/undefined|NaN|[{}]/);
        stage = h.stage;
        if (h.lesson) parity++;
        turns += h.tokens.length;
        run(s, h.tokens.join(" "));
        expect(++steps, `seed ${seed}`).toBeLessThan(110);
      }
      expect(s.isSolved()).toBe(true);
      hints += steps;
      most = Math.max(most, steps);
    }
    if (env.COACH5) console.log({ COUNT, hints: hints / COUNT, turns: turns / COUNT, most, parity: parity / COUNT });
    expect(parity).toBeGreaterThan(COUNT / 4);
    expect(parity).toBeLessThan(COUNT * 0.75);
  }, 300000);

  it("每条公式停在任何一步，从那里重新开始也教得完", () => {
    for (const alg of Object.values(ALG_5)) {
      const moves = parseAlg(alg, 5);
      for (let k = 1; k < moves.length; k++) {
        const s = run(new CubeState(5), invertAlg(alg)).applyAll(moves.slice(0, k));
        for (let steps = 0; !s.isSolved(); steps++) {
          const h = nextHint(s);
          if (h.done) break;
          run(s, h.tokens.join(" "));
          expect(steps).toBeLessThan(110);
        }
      }
    }
  }, 60000);

  it("只歪了一层时，只教转回来", () => {
    for (const x of ["Rw", "Uw'", "2R2", "3F"]) {
      const h = nextHint(run(new CubeState(5), x));
      expect(!h.done && h.tokens.length).toBe(1);
    }
  });

  it("换单独一块的两条公式，只换过去说好的那一块", () => {
    for (const [alg, side] of [[ALG_5.corner, 0], [ALG_5.side, 1]] as const) {
      const s = run(new CubeState(5), alg);
      const moved = s.cubies.filter((q) => pieceKind(5, q.home) === 1 && s.stickers(q)[0].face !== s.stickers(q)[0].color);
      expect(moved).toHaveLength(2);
      for (const q of moved) expect(q.home.filter((v) => v === 2)).toHaveLength(side);
      expect(moved.map((q) => s.stickers(q)[0].color).sort()).toEqual([2, 4]);
    }
  });

  it("抽出的三阶，外层怎么转都一致", () => {
    const outer = scramble(3, rng(5)).filter((m) => m.from === m.to).map((m) => moveToToken(m, 3)).filter((x) => /^[RLUDFB]/.test(x)).join(" ");
    const three = coreOf(run(new CubeState(5), outer)), real = new CubeState(3).applyAll(parseAlg(outer, 3));
    for (const q of real.cubies) {
      const same = three.cubies.find((c) => String(c.home) === String(q.home))!;
      expect(three.stickers(same)).toEqual(real.stickers(q));
    }
  });

  it("只转正中间一层，写回记号再读出来还是这一层", () => {
    for (const n of [5, 7, 9]) for (const axis of [0, 1, 2] as const) for (let layer = 0; layer < n; layer++) for (const turns of [1, 2, 3]) {
      const token = moveToToken({ axis, from: layer, to: layer, turns }, n), m = parseToken(token, n);
      expect([m.axis, m.from, m.to, ((m.turns % 4) + 4) % 4], token).toEqual([axis, layer, layer, turns]);
    }
  });
});

describe("练习里的五阶教练", () => {
  const open = (alg: string) => {
    const s = new Session(), stage = new FakeStage();
    s.attach(stage as unknown as Stage);
    s.setOrder(5);
    s.state = run(new CubeState(5), invertAlg(alg));
    stage.load(s.state);
    s.setCoaching(true);
    return s;
  };
  const tokens = (s: Session) => (s.hint && !s.hint.done ? s.hint.tokens : []);
  it("公式中途转错，先教转回来，再接着原来的做", () => {
    const s = open(ALG_5.parity), alg = tokens(s);
    s.input(alg[0]); s.input(alg[1]);
    const at = s.cursor;
    s.input("L");
    expect(tokens(s)).toEqual(["L'"]);
    s.input("L'");
    expect([s.cursor, tokens(s)]).toEqual([at, alg]);
  });
  it.each(Object.entries(ALG_5))("%s：宽层全都分成两下转，也能一路跟到复原", (_, alg) => {
    const s = open(alg);
    for (let i = 0; !s.solved; i++) {
      const token = tokens(s)[s.cursor], m = parseToken(token, 5);
      if (m.to - m.from === 1) for (const layer of [m.from, m.to]) s.input(moveToToken({ ...m, from: layer, to: layer }, 5));
      else s.input(token);
      expect(i).toBeLessThan(600);
    }
    expect(s.hint?.done).toBe(true);
  });
});
