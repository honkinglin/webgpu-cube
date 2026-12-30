import { defineConfig } from "vite";

// 相对路径，部署到 GitHub Pages 的任意子目录都能用
export default defineConfig({
  base: "./",
  esbuild: { jsx: "automatic", jsxImportSource: "preact" },
});
