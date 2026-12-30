# 参与贡献

欢迎修正教程、补充公式、改进代码。提交前请运行：

```bash
npm test && npm run build
```

## 改教程

课程都在 `src/content/courses.ts`。正文里用反引号包住公式，界面会自动排版。

一屏一步的傻瓜式课程在 `src/content/guides.ts`，写法约定见文件开头。没有写进这里的课会显示图文版。起始状态由公式倒推，正文里提到的颜色和方位请在 `tests/helpers.ts` 里加一条核对。

演示只需要写公式，起始状态会自动倒推。`mask` 决定哪些贴纸保持彩色，可选值见 `src/core/masks.ts`。

写给第一次碰魔方的人看：先说要找什么，再说怎么转，少用术语。

## 加公式

公式在 `src/content/algs.ts`。测试会检查它有没有破坏已复原的部分，以及是否和已有情况重复。如果测试失败，多半是公式抄错了一步。

## 改着色器

`src/render/cube.wgsl` 和 `src/render/webgl.ts` 里的 GLSL 是对应的，请同时修改，并用 `?webgl` 对比画面。
