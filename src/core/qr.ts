import qrcode from "qrcode-generator";

/** 格子再多，印在成绩图上手机就不容易扫出来了 */
export const QR_MAX = 69;

/** 二维码的每一格，true 是黑。内容太长、扫起来吃力时返回 null */
export function qrCells(text: string): boolean[][] | null {
  // 中等纠错扫得更稳，放不下再用低纠错
  for (const level of ["M", "L"] as const) {
    try {
      const qr = qrcode(0, level);
      qr.addData(text);
      qr.make();
      const n = qr.getModuleCount();
      if (n <= QR_MAX) return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => qr.isDark(r, c)));
    } catch { /* 超出二维码能装下的长度 */ }
  }
  return null;
}
