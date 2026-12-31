import { afterEach, describe, expect, it } from "vitest";
import { practiceState } from "../src/content/practice";
import { CubeState } from "../src/core/cube";
import { nextHint } from "../src/core/coach";
import { describeToken, parseAlg } from "../src/core/notation";
import { scramble } from "../src/core/scramble";
import { en } from "../src/i18n/en";
import { setDict, t } from "../src/i18n/t";
import { CHINESE, allStrings, unwrapped } from "./strings";

const sorted = (s: string, re: RegExp) => [...s.matchAll(re)].map((m) => m[0]).sort();
const seeded = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
afterEach(() => setDict(null));

describe("中英文", () => {
  it("每句中文都有英文", () => expect(allStrings.filter((s) => CHINESE.test(s) && !en[s])).toEqual([]));
  it("英文包里没有已经不用的条目", () => {
    const used = new Set(allStrings);
    expect(Object.keys(en).filter((k) => !used.has(k))).toEqual([]);
  });
  it("英文里没有混入中文字或全角标点", () => expect(Object.values(en).filter((v) => CHINESE.test(v))).toEqual([]));
  it("公式和变量与原文一致", () => {
    for (const [zh, text] of Object.entries(en)) {
      expect(sorted(text, /`[^`]+`/g), zh).toEqual(sorted(zh, /`[^`]+`/g));
      expect([...new Set(sorted(text, /\{\w+\}/g))], zh).toEqual([...new Set(sorted(zh, /\{\w+\}/g))]);
    }
  });
  it("界面代码里的中文都接入了翻译", () => {
    // 抛给开发者看的报错不翻译
    expect(unwrapped.filter((l) => !/new Error\(/.test(l))).toEqual([]);
  });
  it("替换变量", () => {
    expect(t("第 {n} 轮", { n: 2 })).toBe("第 2 轮");
    setDict(en);
    expect(t("第 {n} 轮", { n: 2 })).toBe("Round 2");
  });
  it("英文下，教练提示和记号说明里没有中文，也没有漏掉的变量", () => {
    setDict(en);
    const random = seeded(3);
    const check = (s: string) => { expect(s).not.toMatch(CHINESE); expect(s).not.toMatch(/[{}]/); };
    for (const n of [2, 3, 4, 5]) for (let i = 0; i < (n === 5 ? 8 : 30); i++) {
      const s = new CubeState(n).applyAll(scramble(n, random));
      for (let h = nextHint(s); !h.done; h = nextHint(s)) {
        check(h.title()); check(h.why());
        s.applyAll(parseAlg(h.tokens.join(" "), n));
      }
    }
    const hint = nextHint(practiceState(0, 1, random), true);
    if (!hint.done) check(hint.title());
    for (const f of ["R", "L", "U", "D", "F", "B", "r", "Rw", "3Rw", "2R", "M", "E", "S", "x", "y", "z"]) for (const k of ["", "'", "2"]) check(describeToken(f + k));
  });
});
