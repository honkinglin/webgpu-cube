<div align="center">

<img src="public/icon.svg" width="72" alt="">

# 拧一下

**打开网页就能拧的 3D 魔方，和一套从零教你复原的教程。**

[在线试玩](https://webgpu-cube.vercel.app) · [开始学习](https://webgpu-cube.vercel.app/#/learn/basics/pieces) · [开发计划](docs/ROADMAP.md) · [参与贡献](CONTRIBUTING.md)

[![测试并发布](https://github.com/honkinglin/webgpu-cube/actions/workflows/deploy.yml/badge.svg)](https://github.com/honkinglin/webgpu-cube/actions/workflows/deploy.yml)
[![许可：MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

[English](README.md) | 简体中文

<img src="docs/images/lesson-zh.webp" width="800" alt="教程画面：箭头画在魔方上，每一步都转对就过关">

</div>

没拧过魔方也没关系。每一屏只讲一小步，箭头直接画在魔方上，由你亲手转。转错了会告诉你原因，再帮你退回来。

不用安装，不用注册，完全免费。打开过一次就能离线使用，支持中文和英文。

## 功能

### 学

- **27 课教程**，从怎么拿魔方一直到六阶以上。入门、二阶、三阶、四阶、五阶和三阶提速（CFOP）全部亲手跟着转；六阶以上的每种情况都能在 3D 魔方上逐步播放。
- **教练**（二阶到五阶）：读懂你当前的魔方，每次给出一小步，并说明原因。
- **复原手上的魔方**（二阶到五阶）：把实物的颜色点进来，网站会检查有没有填错，再一步步带你复原。
- **毕业关**（二阶到五阶）：自己复原一颗完整打乱的魔方，结束后告诉你哪一步求助最多，该回去补哪一课。

### 练

- **公式库**：F2L 41 条、OLL 57 条、PLL 21 条，以及高阶的特殊情况。
- **随机练习**：先学 3 种，记住了再加新的，并在 1、3、7、14、30 天后再考你。
- **两步法**：只用 16 条公式，就能应付三阶的任何顶层。
- **顶层连起来练**：一口气做完，再看每一步花了多久认图案、多久转动。
- **看清慢在哪**：三阶复原后，自动把用时分到每一步，告诉你最该练哪一步。
- **底层十字**：随机出题，做完和最短做法比一比。

### 玩

- **2 到 10 阶**，拖拽、按键、键盘都能转。
- **每日挑战**：每天一个三阶打乱，所有人都一样。
- **成绩历史**：五次和十二次平均、进步曲线，还能用同一个打乱再拧一遍。
- **花样图案**：跟着箭头拧出棋盘、方块套方块等 9 种图案，再原路转回复原。
- **成绩图**：复原后生成一张图，扫上面的二维码就是同一道打乱。
- **发给朋友**：对方打开链接就是同一个打乱，拧完能看到谁更快。

还可以切换夜间和白天模式、关闭音效。红绿或黄橙容易看混时，可以换成易分辨的配色。

## 截图

| | |
| --- | --- |
| ![首页](docs/images/home-zh.webp) | ![录入实物魔方的颜色](docs/images/solve-zh.webp) |
| 首页 | 复原手上的魔方 |
| ![公式随机练习](docs/images/drill-zh.webp) | ![每日挑战和日历](docs/images/daily-zh.webp) |
| 公式练习 | 每日挑战 |

## 操作

| 操作 | 效果 |
| --- | --- |
| 拖动魔方 | 转动碰到的那一层 |
| 拖动空白处，或按方向键 | 换个角度看，双击空白处回正 |
| `R` `L` `U` `D` `F` `B` | 转对应的外层，按住 `Shift` 反向 |
| `M` `E` `S` | 转中间层（三阶） |
| `X` `Y` `Z` | 整个魔方换个朝向 |
| `Ctrl`/`Cmd` + `Z` | 撤销，加按 `Shift` 重做 |

## 浏览器支持

优先使用 WebGPU，不可用时自动换成 WebGL2，画面角落会显示当前用的是哪一个。在网址的 `#` 前面加上 `?webgl` 可以强制使用 WebGL2。

## 本地运行

需要 [Node.js](https://nodejs.org) 20 或更高版本。

```bash
git clone https://github.com/honkinglin/webgpu-cube.git
cd webgpu-cube
npm install
npm run dev
```

| 命令 | 作用 |
| --- | --- |
| `npm run dev` | 启动开发服务器 |
| `npm test` | 跑全部测试 |
| `npm run build` | 检查类型，并在 `dist/` 生成静态网站 |
| `npm run preview` | 预览构建后的网站，包括离线功能 |

## 实现方式

用 TypeScript 和原生 WebGPU 写成，不依赖 3D 引擎。界面用 [Preact](https://preactjs.com)，构建用 [Vite](https://vite.dev)。

- **转多少次都没有误差**：魔方状态全部用整数坐标和朝向表示。
- **整颗魔方一次绘制调用**：每个小块是一个实例，贴纸由着色器里的距离函数画出，远近都清晰。
- **静止时几乎不占显卡**：只在有变化时才重绘。
- **图和公式对得上**：演示的起始状态由公式倒推，并有测试核对。

| 目录 | 内容 |
| --- | --- |
| `src/core` | 魔方模型、公式解析、打乱、教练。纯逻辑，不依赖浏览器 |
| `src/render` | WebGPU 和 WebGL2 两个后端 |
| `src/stage` | 相机、动画、拖拽，以及各个模式的状态 |
| `src/content` | 课程和公式 |
| `src/i18n` | 语言切换和英文语言包 |
| `src/ui` | Preact 界面 |
| `tests` | 魔方模型、教练、课程、公式、各练习模式和翻译的测试 |

## 部署自己的一份

- **Vercel**：导入仓库即可，配置已写在 `vercel.json`。访问统计可选，不使用 Cookie，而且只有在 Vercel 上构建的站点才包含统计代码。
- **GitHub Pages**：在 Settings → Pages 里把 Source 设为 GitHub Actions，之后每次推送到 `main` 都会测试、构建并发布。
- **其他地方**：运行 `npm run build`，把 `dist/` 放到任意静态托管。

## 参与贡献

欢迎反馈问题、改进教程和代码。

- 遇到问题，或者哪一步没看懂：[提一个 issue](https://github.com/honkinglin/webgpu-cube/issues)，说明是哪一课或哪个页面。
- 想改代码、课程或翻译：先看[贡献指南](CONTRIBUTING.md)，提交前运行 `npm test && npm run build`。

## 许可

代码以 [MIT](LICENSE) 许可发布。界面使用的字体 [Rubik](https://fonts.google.com/specimen/Rubik) 与[站酷庆科黄油体](https://fonts.google.com/specimen/ZCOOL+QingKe+HuangYou)均为 SIL OFL 许可。

本项目与 Rubik's 品牌无关。
