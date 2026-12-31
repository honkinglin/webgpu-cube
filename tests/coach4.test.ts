import { describe, expect, it, vi } from "vitest";
import { STAGES_4, follow, nextHint } from "../src/core/coach";
import { ALG_4, asThree } from "../src/core/coach4";
import { CubeState } from "../src/core/cube";
import { invertAlg, moveToToken, parseAlg, parseToken } from "../src/core/notation";
import { scramble } from "../src/core/scramble";
import { Session } from "../src/stage/session";
import type { Stage } from "../src/stage/stage";
import { FakeStage } from "./fake-stage";

vi.hoisted(() => Object.assign(globalThis, { addEventListener: () => {}, localStorage: { getItem: () => null, setItem: () => {} } }));

const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const run = (s: CubeState, alg: string) => s.applyAll(parseAlg(alg, 4));
/** 数量可以用环境变量临时加大：COACH4=2000 FROM=1 */
const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const COUNT = Number(env.COACH4 ?? 150), FROM = Number(env.FROM ?? 1);

describe("四阶教练", () => {
  it("随机打乱都能一步步教到复原，阶段不倒退，两种特殊情况都遇到过", () => {
    let flip = 0, swap = 0, hints = 0;
    for (let seed = FROM; seed < FROM + COUNT; seed++) {
      const s = new CubeState(4).applyAll(scramble(4, rng(seed * 7919)));
      run(s, ["", "x", "z'", "x2 y"][seed % 4]);
      let stage = 0, steps = 0;
      for (;;) {
        const h = nextHint(s);
        if (h.done) break;
        expect(h.tokens.length).toBeGreaterThan(0);
        expect(h.stage, `seed ${seed}`).toBeGreaterThanOrEqual(stage);
        stage = h.stage;
        if (h.lesson) STAGES_4[h.stage].id === "ycross" ? flip++ : swap++;
        run(s, h.tokens.join(" "));
        expect(++steps, `seed ${seed}`).toBeLessThan(65);
      }
      expect(s.isSolved()).toBe(true);
      hints += steps;
    }
    expect(flip).toBeGreaterThan(COUNT / 4);
    expect(swap).toBeGreaterThan(COUNT / 4);
    expect(hints / COUNT).toBeLessThan(50);
  }, 120000);

  it("每条公式停在任何一步，从那里重新开始也教得完", () => {
    for (const alg of Object.values(ALG_4)) {
      const moves = parseAlg(alg, 4);
      for (let k = 1; k < moves.length; k++) {
        const s = run(new CubeState(4), invertAlg(alg)).applyAll(moves.slice(0, k));
        for (let steps = 0; !s.isSolved(); steps++) {
          const h = nextHint(s);
          if (h.done) break;
          run(s, h.tokens.join(" "));
          expect(steps).toBeLessThan(65);
        }
      }
    }
  });

  it("只歪了一层时，只教转回来", () => {
    for (const x of ["Rw", "Uw'", "2R2"]) {
      const h = nextHint(run(new CubeState(4), x));
      expect(!h.done && h.tokens.length).toBe(1);
    }
  });

  it("换算成三阶后，外层怎么转都一致", () => {
    const outer = scramble(3, rng(5)).filter((m) => m.from === m.to).map((m) => moveToToken(m, 3)).join(" ");
    const three = asThree(run(new CubeState(4), outer)), real = new CubeState(3).applyAll(parseAlg(outer, 3));
    for (const q of real.cubies) {
      const same = three.cubies.find((c) => String(c.home) === String(q.home))!;
      expect(three.stickers(same)).toEqual(real.stickers(q));
    }
  });

  it("宽层可以分开转，先转里层外层都行；转别的层算错", () => {
    const go = (tokens: string, ...moves: string[]) => {
      let at = { tokens: tokens.split(" "), cursor: 0 };
      for (const m of moves) { const next = follow(at.tokens, at.cursor, parseToken(m, 4), 4); if (!next) return null; at = next; }
      return at.tokens.slice(at.cursor).join(" ");
    };
    expect(go("Rw U", "Rw")).toBe("U");
    expect(go("Rw U", "R", "2R")).toBe("U");
    expect(go("Rw U", "2R", "R")).toBe("U");
    expect(go("Rw2 U", "R", "2R", "R", "2R")).toBe("U");
    expect(go("Rw' U", "R'")).toBe("2R' U");
    expect(go("Rw U", "L")).toBeNull();
    expect(go("Rw U", "U")).toBeNull();
    expect(go("x U", "R")).toBeNull();
  });
});

describe("练习里的四阶教练", () => {
  const open = () => {
    const s = new Session(), stage = new FakeStage();
    s.attach(stage as unknown as Stage);
    s.setOrder(4);
    s.state = run(new CubeState(4), invertAlg(ALG_4.pair));
    stage.load(s.state);
    s.setCoaching(true);
    return s;
  };
  const tokens = (s: Session) => (s.hint && !s.hint.done ? s.hint.tokens : []);

  it("公式中途转错，先教转回来，再接着原来的做", () => {
    const s = open(), alg = tokens(s);
    s.input(alg[0]); s.input(alg[1]);
    expect(s.cursor).toBe(2);
    s.input("D");
    expect(tokens(s)).toEqual(["D'"]);
    s.input("L");
    expect(tokens(s)).toEqual(["L'"]);
    s.input("L'");
    expect(tokens(s)).toEqual(["D'"]);
    s.input("D'");
    expect([s.cursor, tokens(s)]).toEqual([2, alg]);
  });
  it("撤销一步，提示也退一步", () => {
    const s = open(), alg = tokens(s);
    s.input(alg[0]); s.input(alg[1]);
    s.undo();
    expect([s.cursor, tokens(s)]).toEqual([1, alg]);
  });
  it("宽层全都分成两下转，也能一路跟到复原", () => {
    const s = open();
    for (let i = 0; !s.solved; i++) {
      const token = tokens(s)[s.cursor], m = parseToken(token, 4);
      if (m.to - m.from === 1) for (const layer of [m.from, m.to]) s.input(moveToToken({ ...m, from: layer, to: layer }, 4));
      else s.input(token);
      expect(i).toBeLessThan(400);
    }
    expect(s.hint?.done).toBe(true);
  });
});
