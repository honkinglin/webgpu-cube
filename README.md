# 拧一下

[English](README.en.md) | 简体中文

打开网页就能拧的 3D 魔方，和一套从零开始的复原教程。用原生 WebGPU 渲染，不依赖 3D 引擎。

在线试玩：<https://webgpu-cube.vercel.app>

## 能做什么

- **练习**：2 到 10 阶。拖拽、按键、键盘都能转，支持打乱、撤销、重做、计时和最佳成绩，进度自动保存在本机。
- **教练**（二阶、三阶）：读懂你当前的魔方，每次给出一小步并说明原因。照做会自动前进，转错了会按新状态重新给提示。
- **教程**：入门、二阶、三阶、三阶提速（CFOP）、四阶、五阶、六阶以上，共 27 课。每种情况都能在 3D 魔方上逐步播放。学会一课就在进度魔方上贴一张贴纸。入门和三阶前三课是一屏一步的跟转教程：箭头画在魔方上，亲手转对才往下走，转错会说明原因并退回。
- **公式库**：F2L 常用 12 条、OLL 57 条、PLL 21 条，以及高阶配棱和特殊情况公式。
- **中英文**：默认跟随浏览器语言，可以在右上角切换，会记住选择。
- **夜间模式和音效**：默认是黑底场景，可以切换到白底，音效可以关闭，两者都在右上角。

## 运行

需要 Node.js 20 或更高版本。

```bash
npm install
npm run dev
```

其他命令：`npm test` 跑测试，`npm run build` 生成 `dist/` 静态文件，可以放到任意静态托管。

## 发布

- **GitHub Pages**：推送到 `main` 分支后，`.github/workflows/deploy.yml` 会测试、构建并发布。首次使用要在仓库 Settings → Pages 里把 Source 设为 GitHub Actions。
- **Vercel**：导入这个仓库即可，配置已写在 `vercel.json`。在项目里打开 Web Analytics 就能看到每一页的访问量。统计不使用 Cookie，而且只有在 Vercel 上构建的站点才包含统计代码。

## 浏览器支持

优先使用 WebGPU，不可用时自动回退到 WebGL2。画面右下角会显示当前用的是哪一个。地址加上 `?webgl` 可以强制回退，方便排查问题。

## 代码结构

| 目录 | 内容 |
| --- | --- |
| `src/core` | 魔方模型、公式解析、打乱、教练。纯逻辑，不依赖浏览器 |
| `src/render` | WebGPU 和 WebGL2 两个后端，共用网格和数据布局 |
| `src/stage` | 相机、动画队列、拖拽，以及练习和播放两种模式的状态 |
| `src/content` | 课程和公式，全部是数据，改内容不用碰代码 |
| `src/i18n` | 语言切换和英文语言包 |
| `src/ui` | Preact 界面 |
| `tests` | 模型、教练、公式、课程和翻译的测试 |

几个设计决定：

- 魔方状态全部用整数坐标和朝向表示，转多少次都没有误差。
- 每个小块是一个实例，整颗魔方一次绘制调用。贴纸由着色器里的距离函数画出，任何距离下边缘都清晰。
- 只在有变化时才重绘，静止时不占用显卡。
- 演示的起始状态由公式倒推，所以课程里不会出现“图和公式对不上”。

## 参与贡献

见 [CONTRIBUTING.md](CONTRIBUTING.md)，开发计划见 [docs/ROADMAP.md](docs/ROADMAP.md)。

## 许可

代码以 [MIT](LICENSE) 许可发布。本项目与 Rubik's 品牌无关。

界面使用的字体 [Rubik](https://fonts.google.com/specimen/Rubik) 与[站酷庆科黄油体](https://fonts.google.com/specimen/ZCOOL+QingKe+HuangYou)均为 SIL OFL 许可。
