import { BIG, OLL, PLL } from "../src/content/algs";
import { BOTTOM, CASES, DRILLS, DRILL_SETS, SLOT_NAMES, goalOf } from "../src/content/drill";
import { TOP_STEPS } from "../src/content/top";
import { PATTERNS } from "../src/content/patterns";
import { COURSES } from "../src/content/courses";
import { GUIDES } from "../src/content/guides";

export const CHINESE = /[\u3400-\u9fff\u3000-\u303f\uff00-\uffef]/;
const files = import.meta.glob<string>("../src/**/*.{ts,tsx}", { query: "?raw", import: "default", eager: true });

const CALL = /\b(?:t|msg)\(\s*"((?:[^"\\\n]|\\.)*)"/g;
// content 由下面直接遍历数据；render 里只有开发者看的报错
const sources = Object.entries(files).filter(([f]) => !/\/(content|render)\/|i18n\/en\.ts$/.test(f))
  .map(([f, code]) => ({ file: f.replace("../src/", ""), code: code.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, "") }));

/** 代码里用 t("…") 或 msg("…") 包住的文字 */
export const codeStrings = sources.flatMap(({ code }) => [...code.matchAll(CALL)].map((m) => m[1]));

/** 代码里没有包住、会直接露出中文的地方 */
export const unwrapped = sources.flatMap(({ file, code }) =>
  code.replace(CALL, "").split("\n").filter((l) => CHINESE.test(l)).map((l) => `${file}: ${l.trim()}`));

const walk = (v: unknown): string[] =>
  typeof v === "string" ? (CHINESE.test(v) ? [v] : []) : v && typeof v === "object" ? Object.values(v).flatMap(walk) : [];
export const contentStrings = walk([PATTERNS, COURSES, GUIDES, OLL, PLL, BIG, DRILLS, BOTTOM, TOP_STEPS, SLOT_NAMES, DRILL_SETS.flatMap((s) => [...CASES[s], ...BOTTOM].map((c) => goalOf(s, c)))]);
export const allStrings = [...new Set([...codeStrings, ...contentStrings])];
