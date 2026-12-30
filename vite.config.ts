import { defineConfig, loadEnv } from "vite";

// 相对路径，GitHub Pages 的子目录和 Vercel 的根目录都能用
export default defineConfig({
  base: "./",
  esbuild: { jsx: "automatic", jsxImportSource: "preact" },
  // Vercel 构建时会带上 VERCEL=1，其他地方构建出来的站点不含统计代码
  define: { __VERCEL__: JSON.stringify(loadEnv("", ".", "VERCEL").VERCEL === "1") },
});
