/**
 * 翻译以中文原文为键：代码和课程直接写中文，英文放在 en.ts。
 * 这个文件不依赖浏览器，核心逻辑和测试都能用。
 */
export type Dict = Record<string, string>;
let dict: Dict | null = null;
export const setDict = (d: Dict | null) => { dict = d; };

/** 取当前语言的文字，{name} 换成 vars 里的值。变量若是文字，要由调用方先翻译 */
export function t(zh: string, vars?: Record<string, string | number>): string {
  const text = dict?.[zh] ?? zh;
  return vars ? text.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : text;
}

/** 只标记“这句需要翻译”，原样返回；用在模块顶层的常量里，显示时再用 t() */
export const msg = <T extends string>(zh: T): T => zh;
