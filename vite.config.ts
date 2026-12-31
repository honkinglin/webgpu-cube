import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { defineConfig, loadEnv, type Plugin } from "vite";

/** 构建完把文件清单填进 tools/sw.js，写成 dist/sw.js。清单里任何文件变了，版本号就会变 */
const offline = (): Plugin => ({
  name: "offline",
  apply: "build",
  writeBundle({ dir }, bundle) {
    // 字体太多，不进清单，由页面按用到的补存
    const files = [...Object.keys(bundle).filter((f) => /\.(js|css)$/.test(f)).sort(), "icon.svg", "icon-192.png", "icon-512.png", "manifest.webmanifest"];
    const source = readFileSync("tools/sw.js", "utf8");
    const hash = createHash("sha256").update(source);
    for (const f of ["index.html", ...files]) hash.update(f).update(readFileSync(join(dir!, f)));
    writeFileSync(join(dir!, "sw.js"), source.replace("__VERSION__", hash.digest("hex").slice(0, 10)).replace("__FILES__", JSON.stringify(["./", ...files])));
  },
});

// 相对路径，GitHub Pages 的子目录和 Vercel 的根目录都能用
export default defineConfig({
  base: "./",
  esbuild: { jsx: "automatic", jsxImportSource: "preact" },
  plugins: [offline()],
  // Vercel 构建时会带上 VERCEL=1，其他地方构建出来的站点不含统计代码
  define: { __VERCEL__: JSON.stringify(loadEnv("", ".", "VERCEL").VERCEL === "1") },
});
