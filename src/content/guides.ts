import { ALG } from "../core/coach";
import { ALG_4 } from "../core/coach4";
import { ALG_5 } from "../core/coach5";
import { invertAlg } from "../core/notation";
import type { Vec3 } from "../core/cube";
import type { Demo } from "./courses";
import type { TapTarget } from "./practice";
import type { AlgCase } from "./algs";
import { BOTTOM, CASES, type DrillSet } from "./drill";

/**
 * 傻瓜式课程。写法约定：
 * - 一屏只讲一件事，正文不超过两三句，第一次出现的词当场解释。
 * - 起始状态由 demo 倒推：做完 demo.alg 正好是想要的结果。
 * - 默认拿法：黄上、白下、绿前、橙右。正文里提到颜色时要对得上。
 */
export interface Option {
  text: string;
  /** 选中后在魔方上做给学习者看；选错会再退回来 */
  alg?: string;
  why: string;
}
interface Base { title: string; text: string; demo: Omit<Demo, "order">; /** 起始时要闪烁的小块所在位置 */ focus?: Vec3[] | "whiteEdges" }
export type GuideStep =
  /** 看：有公式就循环演示 */
  | (Base & { kind: "show" })
  /** 点一点：在魔方上找出某种小块 */
  | (Base & { kind: "tap"; target: TapTarget; done: string })
  /** 跟着转：arrows 为 false 时不画箭头。notes 是每一步的说明 */
  | (Base & { kind: "turn"; arrows?: boolean; notes?: string[]; done: string })
  /** 选一选 */
  | (Base & { kind: "quiz"; options: Option[]; answer: number })
  | (Base & { kind: "practice"; rounds: Round[] });
export type Round =
  | { type: "tap"; kind: number }
  | { type: "tokens"; count: number }
  /** 接着上一轮的魔方，不看箭头做 times 遍 */
  | { type: "repeat"; alg: string; times: number }
  /** 公式题：从这几种情况里随机出一种 */
  | { type: "case"; set: DrillSet; items: AlgCase[] }
  /** 随机局面：把教练的第 stage 阶段做完，开始时还差 left 块 */
  | { type: "solve"; stage: number; left: number; /** 出四阶或五阶才有的特殊情况 */ parity?: boolean };

const solved = { alg: "", fromSolved: true };
const FLOWER = "F2 R2 B2 L2";
const T = ALG.trigger;
const times = (n: number) => Array(n).fill(T).join(" ");
/** 公式做之前的样子 */
const undo = invertAlg;
const { midRight: MR, midLeft: ML, yellowCross: YC, sune: S, corners: TC, edges: TE } = ALG;
const MR_NOTES = ["顶层往左，先躲开", "右层往上", "顶层往右", "右层往下", "顶层往右", "前层逆时针", "顶层往左", "前层顺时针"];
const YC_NOTES = ["前层顺时针，打开", "上", "左", "下", "右", "前层逆时针，关上"];
const S_NOTES = ["右层往上", "顶层往左", "右层往下", "顶层往左", "右层往上", "顶层转半圈", "右层往下"];
const TC_NOTES = ["右层往下", "前层顺时针", "右层往下", "后层转半圈", "右层往上", "前层逆时针", "右层往下", "后层转半圈", "右层转半圈"];
const TE_NOTES = ["右层往上", "顶层往右", "右层往上", "顶层往左", "右层往上", "顶层往左", "右层往上", "顶层往右", "右层往下", "顶层往右", "右层转半圈"];
const MIXED = "R U F' L2 D B' R2 U'";

const BASICS_AND_3: Record<string, GuideStep[]> = {
  "basics/pieces": [
    { kind: "show", title: "先转着看一圈", text: "这就是三阶魔方，六个面，每面九格。按住旁边空白的地方拖动，可以从各个角度看它。", demo: solved },
    { kind: "show", title: "中心块：每面正中间那一格", text: "一共 6 个，每个只有一种颜色。看，外面怎么转，中心块都待在原来的位置。", demo: { alg: "R U F' L2 D B'", mask: "centers", fromSolved: true } },
    { kind: "tap", title: "点一点：中心块", text: "在魔方上点任意一个中心块。", demo: { alg: "", fromSolved: true, base: MIXED }, target: { kind: 1 }, done: "对，它在一面的正中间，只有一种颜色。" },
    { kind: "quiz", title: "这一面最后是什么颜色？", text: "魔方打乱了，但正对你的这一面，中心块是绿色。等复原以后，这一面会是什么颜色？", demo: { alg: "", fromSolved: true, base: MIXED }, focus: [[1, 1, 2]], options: [
      { text: "绿色", why: "对。中心块不会换位置，所以中心是什么颜色，这一面最后就是什么颜色。" },
      { text: "看运气，哪种都有可能", why: "不会变来变去。中心块的位置是固定的，整面都要跟着它的颜色走。" },
    ], answer: 0 },
    { kind: "show", title: "棱块：夹在两个面中间", text: "一共 12 个，每个有两种颜色。“棱”就是两个面相接的那条边。", demo: { ...solved, mask: "edges" } },
    { kind: "tap", title: "点一点：棱块", text: "点任意一个棱块。它在边的中间，不在顶点上。", demo: { alg: "", fromSolved: true, base: MIXED }, target: { kind: 2 }, done: "对，这是棱块，它有两种颜色。" },
    { kind: "show", title: "角块：在八个顶点上", text: "一共 8 个，每个有三种颜色。", demo: { ...solved, mask: "corners" } },
    { kind: "tap", title: "点一点：角块", text: "点任意一个角块。", demo: { alg: "", fromSolved: true, base: MIXED }, target: { kind: 3 }, done: "对，这是角块，它有三种颜色。" },
    { kind: "show", title: "拼的是“块”，不是“颜色”", text: "一个小块上的颜色是连在一起的，转到哪都不会分开。复原魔方，就是把每一块送回它自己的家。", demo: { alg: "R U R' U'", fromSolved: true }, focus: [[2, 2, 2]] },
    { kind: "practice", title: "找三次，就过关", text: "", demo: solved, rounds: [{ type: "tap", kind: 1 }, { type: "tap", kind: 2 }, { type: "tap", kind: 3 }] },
  ],

  "basics/notation": [
    { kind: "show", title: "一个字母，就是转一层", text: "教程用字母告诉你转哪一层。比如 `R` 是英文 Right，右边，看到它就转右层。", demo: { alg: "R", fromSolved: true } },
    { kind: "turn", title: "轮到你了：`R`", text: "按住箭头开头的那一格，顺着箭头拖。也可以直接点下面的 R 键。", demo: { alg: "R", fromSolved: true }, done: "这就是 `R`，右层顺时针转一下。" },
    { kind: "turn", title: "带一撇，就反着转", text: "`R'` 读作“R 撇”。还是右层，方向和刚才相反。", demo: { alg: "R'", base: "R", fromSolved: true }, done: "转回来了。带撇和不带撇，正好互相抵消。" },
    { kind: "turn", title: "`U` 是顶层", text: "`U` 是 Up，上面。先转 `U`，再用 `U'` 转回来。", demo: { alg: "U U'", fromSolved: true }, done: "右层和顶层是用得最多的两层。" },
    { kind: "turn", title: "`F` 是前层", text: "`F` 是 Front，前面，就是正对着你的这一面。", demo: { alg: "F F'", fromSolved: true }, done: "`F` 像钟表指针那样转，`F'` 反过来。" },
    { kind: "show", title: "顺时针，是正对那一面看的", text: "字母不带撇都是顺时针。想象你走到那一面的正前方，像看钟一样看着它，指针走的方向就是。", demo: { alg: "R U F", fromSolved: true } },
    { kind: "turn", title: "还有三层：`L` `D` `B`", text: "`L` 左层，`D` 底层，`B` 后层。它们背对着你，方向容易搞反，跟着箭头转就行。", demo: { alg: "L D B", fromSolved: true }, done: "六个字母都认识了。" },
    { kind: "turn", title: "数字 2，就是连转两下", text: "`R2` 是右层转半圈。朝哪边转都一样，结果相同。", demo: { alg: "R2", fromSolved: true }, done: "转两下，正好半圈。" },
    { kind: "quiz", title: "`R'` 该怎么转？", text: "选一个，魔方会转给你看。", demo: { alg: "R'", fromSolved: true, base: "R" }, options: [
      { text: "右层往上推", alg: "R", why: "这是 `R`。带撇要反过来。" },
      { text: "右层往下拨", alg: "R'", why: "对。`R` 往上，`R'` 就往下。" },
      { text: "左层往下拨", alg: "L", why: "这是 `L`，左层。R 说的是右层。" },
    ], answer: 1 },
    { kind: "practice", title: "看着字母自己转", text: "", demo: solved, rounds: [{ type: "tokens", count: 2 }, { type: "tokens", count: 3 }, { type: "tokens", count: 4 }] },
  ],

  "basics/trigger": [
    { kind: "show", title: "只有四步，但到处用得上", text: "`R U R' U'`，大家叫它“右手公式”。后面放角块、拼黄色十字，都要靠它。", demo: { alg: T, fromSolved: true } },
    { kind: "turn", title: "跟着箭头做一遍", text: "不用急，一步一步来。", demo: { alg: T, fromSolved: true }, notes: ["右层往上", "顶层往左", "右层往下", "顶层往右"], done: "做完了一遍。" },
    { kind: "turn", title: "再来一遍，边做边念", text: "念出声更容易记住：上，左，下，右。", demo: { alg: T, base: T, fromSolved: true }, notes: ["上", "左", "下", "右"], done: "上，左，下，右。就这么简单。" },
    { kind: "quiz", title: "下一步是什么？", text: "已经做了 `R U R'`，还差最后一步。", demo: { alg: "U'", base: T, fromSolved: true }, options: [
      { text: "`U`，顶层往左", alg: "U", why: "方向反了。前面做过 `U`，最后要用 `U'` 转回来。" },
      { text: "`R`，右层往上", alg: "R", why: "这样会把刚才的 `R'` 抵消掉。右层动完，该顶层了。" },
      { text: "`U'`，顶层往右", alg: "U'", why: "对。右层一上一下，顶层一左一右。" },
    ], answer: 2 },
    { kind: "turn", title: "这次没有箭头", text: "凭刚才的口诀做一遍。转错了也没事，会自动退回来。", demo: { alg: T, base: times(2), fromSolved: true }, arrows: false, done: "你已经记住它了。" },
    { kind: "show", title: "连做六遍，魔方会变回原样", text: "看着越来越乱，第六遍做完却全好了。所以练习时不怕弄乱。", demo: { alg: times(6), fromSolved: true } },
    { kind: "practice", title: "亲手做满六遍", text: "", demo: solved, rounds: [{ type: "repeat", alg: T, times: 1 }, { type: "repeat", alg: T, times: 2 }, { type: "repeat", alg: T, times: 3 }] },
  ],

  "3x3/daisy": [
    { kind: "show", title: "先拼一朵小花", text: "黄色在中间，四片白色花瓣围着它。这一课只拼这朵花，其他颜色都不用管。", demo: { alg: "", base: FLOWER, mask: "whiteEdges" } },
    { kind: "show", title: "花瓣，就是带白色的棱块", text: "棱块是夹在两个面中间的小块。带白色的一共 4 个，正在闪的就是，有的藏在背面。其他小块都先变灰了。", demo: { alg: "", fromSolved: true, base: `${FLOWER} R U F D' L`, mask: "whiteEdges" }, focus: "whiteEdges" },
    { kind: "turn", title: "花瓣在右边：往上推", text: "白色正对着你，就在右边这一列。把右层往上推，它就到顶面了。", demo: { alg: "R", base: FLOWER, mask: "whiteEdges" }, focus: [[2, 1, 2]], done: "花瓣上去了，白色朝上。" },
    { kind: "turn", title: "花瓣在左边：也往上推", text: "一样的道理，只是换成左层。", demo: { alg: "L'", base: FLOWER, mask: "whiteEdges" }, focus: [[0, 1, 2]], done: "左边往上推是 `L'`，右边往上推是 `R`。" },
    { kind: "turn", title: "花瓣在底下：转半圈", text: "白色朝着地面，你现在看不见它。把前层转半圈，它就从底下翻到了顶上。", demo: { alg: "F2", base: FLOWER, mask: "whiteEdges" }, focus: [[1, 0, 2]], done: "半圈，从最下面到最上面。" },
    { kind: "turn", title: "花瓣站歪了：先带下来，再送上去", text: "它已经在顶层，可是白色朝着你，没有朝上。", demo: { alg: "F U' R U", base: FLOWER, mask: "whiteEdges" }, focus: [[1, 2, 2]], notes: ["先把它带到右边", "把顶面的空位也转到右边", "往上推，和刚才学的一样", "把顶层转回来"], done: "站歪的花瓣，也是先变成“在右边”，再往上推。" },
    { kind: "quiz", title: "上面已经有花瓣了，怎么办？", text: "前面这片花瓣要往上推，可是它要去的位置已经有一片了。", demo: { alg: "U' R U", base: FLOWER, mask: "whiteEdges" }, focus: [[2, 1, 2]], options: [
      { text: "不管，直接推上去", alg: "R", why: "上去了一片，原来那片却被挤下来了，等于白做。" },
      { text: "先转顶层，把空位挪过来，再推", alg: "U' R", why: "对。推上去之前先看一眼，有花瓣就转顶层让开。" },
    ], answer: 1 },
    { kind: "practice", title: "自己拼三朵小花", text: "", demo: solved, rounds: [{ type: "solve", stage: 0, left: 1 }, { type: "solve", stage: 0, left: 2 }, { type: "solve", stage: 0, left: 4 }] },
  ],

  "3x3/cross": [
    { kind: "show", title: "把花瓣翻到底面", text: "四片花瓣依次翻下去，底面就会出现一个白色十字。拖动空白处，可以从下面看。", demo: { alg: "L2 B2 R2 F2", mask: "whiteEdges" } },
    { kind: "show", title: "花瓣还有第二种颜色", text: "看前面这片花瓣：白色朝上，朝着你的这一格是绿色。翻下去之前，要先看清这个颜色。", demo: { alg: "F2", mask: "whiteEdges" }, focus: [[1, 2, 2]] },
    { kind: "turn", title: "颜色对上了：转半圈", text: "花瓣的绿色，正好在绿色中心上面，连成了一条。这时把前层转半圈，白色就到底面了。", demo: { alg: "F2", mask: "whiteEdges" }, focus: [[1, 2, 2]], done: "翻下去以后，绿色还是挨着绿色。" },
    { kind: "turn", title: "颜色没对上：先转顶层", text: "右边这片花瓣，侧面是绿色，下面的中心却是橙色。先转顶层，把它带到绿色中心上面。", demo: { alg: "U F2", mask: "whiteEdges" }, focus: [[2, 2, 1]], notes: ["让绿色去找绿色", "对上了，转半圈"], done: "先对颜色，再转半圈。这一课就这两步。" },
    { kind: "quiz", title: "这片花瓣该怎么放？", text: "前面这片花瓣，侧面是橙色，下面的中心是绿色。", demo: { alg: "U' R2", mask: "whiteEdges" }, focus: [[1, 2, 2]], options: [
      { text: "直接把前层转半圈", alg: "F2", why: "白色到了底面，可橙色挨着绿色，位置是错的，后面会拼不下去。" },
      { text: "转顶层，让橙色对着橙色，再把那一面转半圈", alg: "U' R2", why: "对。谁的颜色对上了，就转谁那一面。" },
    ], answer: 1 },
    { kind: "practice", title: "自己拼三次白色十字", text: "", demo: solved, rounds: [{ type: "solve", stage: 1, left: 2 }, { type: "solve", stage: 1, left: 3 }, { type: "solve", stage: 1, left: 4 }] },
  ],

  "3x3/corners": [
    { kind: "show", title: "目标：白色底层全拼好", text: "底面全白，侧面最下面一圈的颜色也和各自的中心一样。现在只差四个角。", demo: { alg: "", mask: "firstLayer" } },
    { kind: "show", title: "在顶层找一个带白色的角", text: "角块在顶点上，有三种颜色。正在闪的这个就带白色。", demo: { alg: T, mask: "firstLayer" }, focus: [[2, 2, 2]] },
    { kind: "show", title: "另外两种颜色，就是它的家", text: "这个角除了白色，还有绿色和橙色。所以它的家在绿色面和橙色面的中间，也就是正下方。", demo: { alg: T, mask: "firstLayer" }, focus: [[2, 2, 2]] },
    { kind: "turn", title: "用右手公式放进去", text: "它就在家的正上方，做一遍右手公式就能放进去。", demo: { alg: T, mask: "firstLayer" }, focus: [[2, 2, 2]], notes: ["上", "左", "下", "右"], done: "角块到家了，白色朝下。" },
    { kind: "turn", title: "一遍没好，就接着做", text: "这次白色朝上，要做三遍。中间看着没好也别停，一直做到它归位。", demo: { alg: times(3), mask: "firstLayer" }, focus: [[2, 2, 2]], done: "不用记几遍，看到归位就停。最多五遍。" },
    { kind: "turn", title: "不在家的上方：先转顶层", text: "这个角的家还在右前方，可它自己跑到后面去了。先转顶层，把它带过来。", demo: { alg: `U ${T}`, mask: "firstLayer" }, focus: [[2, 2, 0]], notes: ["把角块带到右前方", "上", "左", "下", "右"], done: "先到家的正上方，再做右手公式。" },
    { kind: "turn", title: "家不在右前方：换个拿法", text: "右手公式只管右前方。家在别处时，就把整个魔方转过来。", demo: { alg: `y ${T}`, mask: "firstLayer" }, focus: [[2, 2, 0]], notes: ["整个魔方一起转，点下面的 y 键", "上", "左", "下", "右"], done: "`y` 只是换个拿法，每一层都没有动。" },
    { kind: "quiz", title: "顶层没有白角了，底层却没好", text: "右前方这个角在底层，但是方向歪了，怎么办？", demo: { alg: times(4), mask: "firstLayer" }, focus: [[2, 0, 2]], options: [
      { text: "转一下底层", alg: "D", why: "底层一转，下面拼好的全错位了。" },
      { text: "对着它做右手公式，先让它上来", alg: T, why: "对。做一遍它就回到顶层，接着做，直到归位。" },
    ], answer: 1 },
    { kind: "practice", title: "自己拼三次白色底层", text: "", demo: solved, rounds: [{ type: "solve", stage: 2, left: 1 }, { type: "solve", stage: 2, left: 2 }, { type: "solve", stage: 2, left: 4 }] },
  ],

  "3x3/middle": [
    { kind: "show", title: "目标：拼好中间一层", text: "底层已经好了。中间一层只差四个竖着的棱块，放好它们，下面两层就全部完成。", demo: { alg: "", mask: "twoLayers" } },
    { kind: "show", title: "在顶层找一块不带黄色的棱", text: "带黄色的棱属于顶层，都变灰了。正在闪的这块是绿色和橙色，它的家在中间一层。", demo: { alg: "", base: undo(MR), mask: "twoLayers" }, focus: [[1, 2, 2]] },
    { kind: "turn", title: "先对颜色：转顶层", text: "看它侧面那一格：绿色。转顶层，让绿色停在绿色中心上面，连成一条竖线。", demo: { alg: "U", base: undo(MR), mask: "twoLayers" }, focus: [[2, 2, 1]], done: "绿色连成一条了，和拼白色十字时一样。" },
    { kind: "quiz", title: "它该往左插，还是往右插？", text: "竖线对好了，再看它朝上的那一格：是橙色。橙色中心在右边。", demo: { alg: MR, mask: "twoLayers" }, focus: [[1, 2, 2]], options: [
      { text: "往左插", alg: ML, why: "左边是红色中心，橙色放过去就错了。" },
      { text: "往右插", alg: MR, why: "对。朝上那格的颜色在哪边，就往哪边插。" },
    ], answer: 1 },
    { kind: "turn", title: "往右插，前半段：躲开，带出来", text: "先让棱往左躲开，再把右前方的角从底层带上来。", demo: { alg: "U R U' R'", base: undo("U' F' U F"), mask: "twoLayers" }, focus: [[1, 2, 2]], notes: MR_NOTES.slice(0, 4), done: "底层缺了一个角，这是正常的，马上就放回去。" },
    { kind: "turn", title: "往右插，后半段：一起放回去", text: "现在角和棱都在顶层。这四步让它们凑成一对，再一起回家。", demo: { alg: "U' F' U F", mask: "twoLayers" }, notes: MR_NOTES.slice(4), done: "角回来了，棱也插进去了。" },
    { kind: "turn", title: "连起来做一遍", text: "记法：前四步动右层和顶层，后四步动前层和顶层。", demo: { alg: MR, mask: "twoLayers" }, focus: [[1, 2, 2]], notes: MR_NOTES, done: "这就是往右插，一共八步。" },
    { kind: "turn", title: "往左插：左右反过来", text: "这次朝上的是红色，红色中心在左边。做法和往右插一样，只是换成左手。", demo: { alg: ML, mask: "twoLayers" }, focus: [[1, 2, 2]], notes: ["顶层往右，先躲开", "左层往上", "顶层往左", "左层往下", "顶层往左", "前层顺时针", "顶层往右", "前层逆时针"], done: "往右插的镜子版。先躲开的方向，总是和要去的方向相反。" },
    { kind: "turn", title: "棱对在别的面上：换个拿法", text: "这块棱已经和右边的绿色中心连成一条。把整个魔方转过来，让它正对着你，再开始插。", demo: { alg: "y", base: undo(MR), mask: "twoLayers" }, focus: [[2, 2, 1]], notes: ["整个魔方一起转，点下面的 y 键"], done: "现在它在你面前了，接着判断往左还是往右。" },
    { kind: "quiz", title: "顶层的棱都带黄色，中层却没好", text: "右前方这块棱装反了：绿色挨着橙色，橙色挨着绿色。怎么办？", demo: { alg: MR, base: `${undo(MR)} U' y ${ML} y' ${MR}`, mask: "twoLayers" }, focus: [[2, 1, 2]], options: [
      { text: "继续转顶层，再找找别的棱", alg: "U", why: "顶层剩下的棱都带黄色，怎么转都没有能用的。" },
      { text: "对着它做一遍往右插，把它换出来", alg: MR, why: "对。它会跑到顶层，然后照平常的办法重新插。" },
    ], answer: 1 },
    { kind: "turn", title: "不看箭头，插一次", text: "往右插。忘了就点“给我提示”，转错会自动退回来。", demo: { alg: MR, mask: "twoLayers" }, focus: [[1, 2, 2]], arrows: false, done: "记住了。中间一层就靠这一招。" },
    { kind: "practice", title: "自己拼三次中间一层", text: "", demo: solved, rounds: [{ type: "solve", stage: 3, left: 1 }, { type: "solve", stage: 3, left: 2 }, { type: "solve", stage: 3, left: 4 }] },
  ],

  "3x3/yellow-cross": [
    { kind: "show", title: "目标：顶面的黄色十字", text: "下面两层好了，轮到顶层。这一课只要四块黄棱朝上，角块和侧面的颜色都不用管。", demo: { alg: "", mask: "yellowEdges" } },
    { kind: "show", title: "第一种样子：一字", text: "黄色中心和两块黄棱连成一条直线。", demo: { alg: "", base: undo(YC), mask: "yellowEdges" } },
    { kind: "show", title: "第二种样子：拐角", text: "黄色中心和两块黄棱拼成一个直角，像钟表的指针指着九点整。", demo: { alg: "", base: undo(`${YC} ${YC}`), mask: "yellowEdges" } },
    { kind: "show", title: "第三种样子：一个点", text: "只有中心是黄色，四块黄棱都没有朝上。", demo: { alg: "", base: undo(`${YC} U2 ${YC} ${YC}`), mask: "yellowEdges" } },
    { kind: "quiz", title: "这是哪种样子？", text: "只看顶面的黄色。", demo: { alg: "", base: undo(`U2 ${YC} ${YC}`), mask: "yellowEdges" }, options: [
      { text: "一个点", why: "除了中心，还有两块黄棱朝上，不止一个点。" },
      { text: "一字", why: "一字的两块黄棱面对面。这两块是挨着的。" },
      { text: "拐角", why: "对。两块黄棱挨着，拼成直角。朝哪边都算拐角。" },
    ], answer: 2 },
    { kind: "turn", title: "三种样子，都用这一条公式", text: "它就是把右手公式夹在中间：先转 `F` 打开，做一遍右手公式，再用 `F'` 关上。", demo: { alg: YC, mask: "yellowEdges" }, notes: YC_NOTES, done: "一字做一遍，就成了十字。" },
    { kind: "quiz", title: "一字要横着放", text: "现在这个一字是竖着的，从你面前指向后面。怎么做？", demo: { alg: `U ${YC}`, mask: "yellowEdges" }, options: [
      { text: "直接做公式", alg: YC, why: "竖着做，拼不出十字。" },
      { text: "先转顶层，让它横过来，再做公式", alg: `U ${YC}`, why: "对。一字要像横着写的“一”，从左到右。" },
    ], answer: 1 },
    { kind: "turn", title: "拐角：放在后面和左面", text: "两块黄棱一块在后，一块在左，像九点整。摆好后做一遍公式。", demo: { alg: YC, base: undo(YC), mask: "yellowEdges" }, notes: YC_NOTES, done: "变成横着的一字了。再做一遍就是十字。" },
    { kind: "turn", title: "拐角没摆好：先转顶层", text: "现在两块黄棱在前面和右面。先把它们转到后面和左面，再做公式。", demo: { alg: `U2 ${YC}`, base: undo(YC), mask: "yellowEdges" }, notes: ["转半圈，摆成九点整", ...YC_NOTES], done: "先摆好，再做公式。顶层怎么转都不会弄坏下面。" },
    { kind: "turn", title: "一个点：随便拿，先做一遍", text: "一个点没有方向，不用摆。做一遍就会变成拐角。", demo: { alg: YC, base: undo(`U2 ${YC} ${YC}`), mask: "yellowEdges" }, notes: YC_NOTES, done: "点变拐角，拐角变一字，一字变十字。最多三遍。" },
    { kind: "turn", title: "不看箭头，做一遍", text: "打开，右手公式，关上。", demo: { alg: YC, mask: "yellowEdges" }, arrows: false, done: "公式没有增加多少，只是多了一开一关。" },
    { kind: "practice", title: "自己拼三次黄色十字", text: "", demo: solved, rounds: [{ type: "solve", stage: 4, left: 1 }, { type: "solve", stage: 4, left: 2 }, { type: "solve", stage: 4, left: 3 }] },
  ],

  "3x3/yellow-face": [
    { kind: "show", title: "目标：顶面九格全黄", text: "黄色十字已经有了，还差四个角。这一课只把角的黄色翻到上面，侧面颜色先不管。", demo: { alg: "", mask: "yellow" } },
    { kind: "show", title: "做到一半会乱，这是正常的", text: "看这条公式：下面两层会暂时散开，最后一步全都回来。所以开始了就要做完，别停在半路。", demo: { alg: S, mask: "yellow" } },
    { kind: "turn", title: "前半段：上，左，下，左", text: "和右手公式很像，只有第四步不同：顶层继续往左。", demo: { alg: "R U R' U", base: undo("R U2 R'"), mask: "yellow" }, notes: ["上", "左", "下", "还是往左"], done: "前三步和右手公式一样，第四步别往回转。" },
    { kind: "turn", title: "后半段：上，半圈，下", text: "右层上去，顶层转半圈，右层下来。", demo: { alg: "R U2 R'", mask: "yellow" }, notes: ["上", "顶层转半圈", "下"], done: "顶面全黄，下面两层也都回来了。" },
    { kind: "turn", title: "连起来做一遍", text: "念着做：上，左，下，左，上，半圈，下。", demo: { alg: S, mask: "yellow" }, notes: S_NOTES, done: "七步，一条公式就能翻好所有的角。" },
    { kind: "show", title: "数一数：几个角的黄色朝上？", text: "十字不算，只数四个角。这里只有 1 个，加上十字像一条小鱼，这个角就是鱼头。", demo: { alg: "", base: undo(S), mask: "yellow" }, focus: [[0, 2, 2]] },
    { kind: "quiz", title: "1 个：鱼头放在左前方", text: "现在鱼头在右前方，怎么做？", demo: { alg: `U ${S}`, mask: "yellow" }, focus: [[2, 2, 2]], options: [
      { text: "直接做公式", alg: S, why: "鱼头没放对，做完还是没有全黄。" },
      { text: "先转顶层，把鱼头带到左前方，再做公式", alg: `U ${S}`, why: "对。开始之前，鱼头总在左前方。" },
    ], answer: 1 },
    { kind: "turn", title: "做完还是一条鱼？", text: "鱼有两种，长得很像。这一种做一遍还是鱼，照样把鱼头放在左前方，再做一遍就好。", demo: { alg: `U2 ${S}`, mask: "yellow" }, focus: [[2, 2, 0]], notes: ["把鱼头转到左前方", ...S_NOTES], done: "还是同样的做法：摆好，做一遍，再看。" },
    { kind: "turn", title: "1 个都没有：看左前角的侧面", text: "转动顶层，直到左前角的黄色朝着左面。这里已经摆好了，拖动空白处可以从左边看看。", demo: { alg: S, base: undo(S), mask: "yellow" }, focus: [[0, 2, 2]], notes: S_NOTES, done: "出现一条小鱼，接下来就会了。" },
    { kind: "turn", title: "有 2 个：左前角的黄色朝着你", text: "转动顶层，直到左前角的黄色朝着前面，也就是朝着你。这里已经摆好了。", demo: { alg: S, base: undo(`${S} U2 ${S}`), mask: "yellow" }, focus: [[0, 2, 2]], notes: S_NOTES, done: "又变成了小鱼。不管哪种开头，最多三遍。" },
    { kind: "quiz", title: "左前角该怎么摆？", text: "数一数，现在 1 个朝上的黄角都没有。左前角的黄色应该朝哪边？", demo: { alg: "", base: undo(`${S} ${S}`), mask: "yellow" }, focus: [[0, 2, 2]], options: [
      { text: "朝左面", why: "对。没有朝左，有 2 个朝前，有 1 个就让它自己在左前方。" },
      { text: "朝前面", why: "朝前面是有 2 个黄角时的摆法。1 个都没有时，要朝左面。" },
    ], answer: 0 },
    { kind: "turn", title: "不看箭头，做一遍", text: "上，左，下，左，上，半圈，下。", demo: { alg: S, mask: "yellow" }, focus: [[0, 2, 2]], arrows: false, done: "这条公式以后提速也会一直用。" },
    { kind: "practice", title: "自己翻三次黄色顶面", text: "", demo: solved, rounds: [{ type: "solve", stage: 5, left: 1 }, { type: "solve", stage: 5, left: 2 }, { type: "solve", stage: 5, left: 2 }] },
  ],

  "3x3/top-corners": [
    { kind: "show", title: "目标：四个顶角回到自己的位置", text: "顶面已经全黄，只是侧面还对不上。这一课先换角，下一课再换棱。", demo: { alg: "", base: undo(TE) } },
    { kind: "show", title: "找一双眼睛", text: "看一面最上面那排，左右两个角颜色相同，就像一双眼睛。正在闪的两个角，朝着你的都是橙色。", demo: { alg: "", base: `${undo(TC)} U2` }, focus: [[0, 2, 2], [2, 2, 2]] },
    { kind: "show", title: "把眼睛放到背面", text: "公式会把另外三个角轮流换位，背面这双眼睛最后还是一双。开始前先把它们转到背面。", demo: { alg: "U2", base: undo(TC) }, focus: [[0, 2, 2], [2, 2, 2]] },
    { kind: "turn", title: "第一段：右下，前，右下，后半圈", text: "这条公式有九步，分两段学。先做前四步。", demo: { alg: "R' F R' B2", base: undo("R F' R' B2 R2") }, notes: TC_NOTES.slice(0, 4), done: "看着乱了，没关系，后面会回来。" },
    { kind: "turn", title: "第二段：反着来，再收尾", text: "右层和前层往回走，后面再转半圈，最后右层转半圈。", demo: { alg: "R F' R' B2 R2" }, notes: TC_NOTES.slice(4), done: "全都回来了，三个角也换好了。" },
    { kind: "turn", title: "连起来做一遍", text: "眼睛已经在背面了。注意 `B2` 是背后那一层。", demo: { alg: TC }, notes: TC_NOTES, done: "每一面顶上的两个角，颜色都一样了。" },
    { kind: "quiz", title: "眼睛在右面，怎么办？", text: "正在闪的两个角，朝右的一格颜色相同。", demo: { alg: `U' ${TC}` }, focus: [[2, 2, 0], [2, 2, 2]], options: [
      { text: "直接做公式", alg: TC, why: "眼睛不在背面，做完还是没有全部归位。" },
      { text: "先转顶层，把眼睛带到背面，再做公式", alg: `U' ${TC}`, why: "对。先找眼睛，再放到背面。" },
    ], answer: 1 },
    { kind: "turn", title: "哪一面都没有眼睛", text: "拖动空白处转一圈，四面都没有。那就随便拿，先做一遍公式，眼睛就会出现。", demo: { alg: TC, base: undo(`U ${TC}`) }, notes: TC_NOTES, done: "出现了一双眼睛。把它转到背面，再做一遍就好。" },
    { kind: "turn", title: "不看箭头，做一遍", text: "九步有点长，忘了就点“给我提示”。", demo: { alg: TC }, focus: [[0, 2, 0], [2, 2, 0]], arrows: false, done: "最难记的一条，你已经做出来了。" },
    { kind: "practice", title: "自己换三次顶角", text: "", demo: solved, rounds: [{ type: "solve", stage: 6, left: 1 }, { type: "solve", stage: 6, left: 1 }, { type: "solve", stage: 6, left: 2 }] },
  ],

  "3x3/top-edges": [
    { kind: "show", title: "最后一步：换好顶层的棱", text: "角都到位了，只剩顶层几块棱互相站错了位置。换好它们，整颗魔方就复原了。", demo: { alg: "", base: undo(TE) } },
    { kind: "show", title: "找三格同色的一排", text: "看每一面最上面那排。正在闪的这一排，三格都是蓝色，说明中间这块棱已经在对的位置。", demo: { alg: "", base: `${undo(TE)} U2` }, focus: [[0, 2, 2], [1, 2, 2], [2, 2, 2]] },
    { kind: "show", title: "把这一排放到背面", text: "公式只轮换另外三块棱，背面那块不动。所以开始前，先把同色的一排转到背面。", demo: { alg: "U2", base: undo(TE) }, focus: [[0, 2, 2], [1, 2, 2], [2, 2, 2]] },
    { kind: "turn", title: "第一段：上，右，上，左", text: "这条公式只用右层和顶层，分三段学。", demo: { alg: "R U' R U", base: undo("R U R U' R' U' R2") }, notes: TE_NOTES.slice(0, 4), done: "右层一直往上，顶层先右后左。" },
    { kind: "turn", title: "第二段：上，左，上，右", text: "右层还是往上，顶层这次先左后右。", demo: { alg: "R U R U'", base: undo("R' U' R2") }, notes: TE_NOTES.slice(4, 8), done: "只剩三步了。" },
    { kind: "turn", title: "第三段：下，右，半圈", text: "右层终于往下，顶层往右，最后右层转半圈收尾。", demo: { alg: "R' U' R2" }, notes: TE_NOTES.slice(8), done: "复原了！" },
    { kind: "turn", title: "连起来做一遍", text: "同色的一排已经在背面了。慢慢来，一段一段地做。", demo: { alg: TE }, notes: TE_NOTES, done: "三块棱各自回家，整颗魔方复原。" },
    { kind: "quiz", title: "同色的一排在右面，怎么办？", text: "正在闪的这一排，朝右的三格颜色都一样。", demo: { alg: `U' ${TE}` }, focus: [[2, 2, 0], [2, 2, 1], [2, 2, 2]], options: [
      { text: "直接做公式", alg: TE, why: "这样会把已经对的那块棱也换走。" },
      { text: "先转顶层，把这一排带到背面，再做公式", alg: `U' ${TE}`, why: "对。已经好的那排放到背面，就不会被动到。" },
    ], answer: 1 },
    { kind: "turn", title: "哪一面都没有同色的一排", text: "拖动空白处看一圈，四面都没有。那就随便拿，先做一遍公式，它就会出现。", demo: { alg: TE, base: undo(`U ${TE}`) }, notes: TE_NOTES, done: "有一面三格同色了。把它转到背面，再做一遍。" },
    { kind: "turn", title: "最后，把顶层转正", text: "每一面顶上都是三格同色，只是和下面错开了。转一下顶层就对齐。", demo: { alg: "U'" }, done: "六面全部同色，复原了！" },
    { kind: "turn", title: "不看箭头，做一遍", text: "上右上左，上左上右，下右半圈。", demo: { alg: TE }, focus: [[0, 2, 0], [1, 2, 0], [2, 2, 0]], arrows: false, done: "整套方法的最后一条公式，也记住了。" },
    { kind: "practice", title: "亲手复原三次", text: "", demo: solved, rounds: [{ type: "solve", stage: 7, left: 1 }, { type: "solve", stage: 7, left: 1 }, { type: "solve", stage: 7, left: 2 }] },
  ],
};

/** 三阶角块部分的某一屏，原样搬到二阶上 */
function reuse(lesson: string, title: string, change: Partial<Base> & { done?: string } = {}): GuideStep {
  const s = BASICS_AND_3[lesson].find((x) => x.title.startsWith(title))!;
  const focus = Array.isArray(s.focus) ? s.focus.map((p) => p.map((v) => Math.min(v, 1)) as Vec3) : s.focus;
  return { ...s, focus, ...change } as GuideStep;
}
const YF = "3x3/yellow-face", TOP = "3x3/top-corners";

const CUBE2: Record<string, GuideStep[]> = {
  "2x2/first-layer": [
    { kind: "show", title: "二阶只有角块", text: "一共 8 个，都在顶点上，每个有三种颜色。没有中心块，所以哪一面是什么颜色，由你自己定。", demo: solved },
    { kind: "show", title: "目标：白色底层拼好", text: "底面全白，侧面下边一圈也两两同色。上面一层先不管，所以变灰了。", demo: { alg: "", mask: "firstLayer" } },
    { kind: "tap", title: "点一点：带白色的角", text: "白角一共 4 个，挑哪个开始都行。点一个你看得见的。", demo: { alg: "", base: "R U F' R2 U'", fromSolved: true }, target: { kind: 3, color: 2 }, done: "对，它带白色。底层就从一个这样的角开始。" },
    { kind: "turn", title: "第一个角：把白色转到底下", text: "正在闪的角，白色朝着你。整个魔方往下翻，让白色贴着桌面，它就是基准，别的角都来配它。", demo: { alg: "x'", base: "R2 U B2 U'", mask: "firstLayer" }, focus: [[0, 1, 1]], notes: ["整个魔方一起转，点下面的 x' 键"], done: "基准放好了。各层都没动，只是换了个拿法。" },
    { kind: "show", title: "看颜色，找下一个角的家", text: "这个角有白、绿、橙三色。左边的邻居朝前是绿色，后边的邻居朝右是橙色，它的家就在两个邻居中间。", demo: { alg: "", base: undo(T), mask: "firstLayer" }, focus: [[1, 1, 1]] },
    { kind: "turn", title: "用右手公式放进去", text: "它就在家的正上方，做一遍右手公式就能放进去。", demo: { alg: T, mask: "firstLayer" }, focus: [[1, 1, 1]], notes: ["上", "左", "下", "右"], done: "角块到家了，白色朝下。" },
    { kind: "turn", title: "一遍没好，就接着做", text: "这次白色朝上，要做三遍。中间看着没好也别停，一直做到它归位。", demo: { alg: times(3), mask: "firstLayer" }, focus: [[1, 1, 1]], done: "不用记几遍，看到归位就停。最多五遍。" },
    { kind: "turn", title: "不在家的上方：先转顶层", text: "这个角的家还在右前方，可它自己跑到后面去了。先转顶层，把它带过来。", demo: { alg: `U ${T}`, mask: "firstLayer" }, focus: [[1, 1, 0]], notes: ["把角块带到右前方", "上", "左", "下", "右"], done: "先到家的正上方，再做右手公式。" },
    { kind: "turn", title: "家不在右前方：换个拿法", text: "右手公式只管右前方。家在别处时，就把整个魔方转过来。", demo: { alg: `y ${T}`, mask: "firstLayer" }, focus: [[1, 1, 0]], notes: ["整个魔方一起转，点下面的 y 键", "上", "左", "下", "右"], done: "`y` 只是换个拿法，每一层都没有动。" },
    { kind: "quiz", title: "底面全白了，算拼好了吗？", text: "底面四格都是白色。再看侧面下边那一圈，相邻的两格颜色一样吗？拖动空白处可以转着看。", demo: { alg: "", base: `x2 ${TC} x2`, mask: "firstLayer" }, options: [
      { text: "算，底面已经全白了", why: "还不算。侧面颜色对不上，说明有的角站错了位置，后面会拼不下去。" },
      { text: "不算，侧面颜色没有两两相同", why: "对。让站错的角回到顶层，再送到两个邻居中间。" },
    ], answer: 1 },
    { kind: "quiz", title: "顶层没有白角了，底层却没好", text: "右前方这个角在底层，但是方向歪了，怎么办？", demo: { alg: times(4), mask: "firstLayer" }, focus: [[1, 0, 1]], options: [
      { text: "转一下底层", alg: "D", why: "底层一转，侧面就更对不上了，这个角还是歪的。" },
      { text: "对着它做右手公式，先让它上来", alg: T, why: "对。做一遍它就回到顶层，接着做，直到归位。" },
    ], answer: 1 },
    { kind: "practice", title: "自己拼三次白色底层", text: "", demo: solved, rounds: [{ type: "solve", stage: 2, left: 1 }, { type: "solve", stage: 2, left: 2 }, { type: "solve", stage: 2, left: 3 }] },
  ],

  "2x2/yellow-face": [
    { kind: "show", title: "目标：顶面四格全黄", text: "底层好了，只剩顶层四个角。这一课把它们的黄色都翻到上面，侧面颜色先不管。", demo: { alg: "", mask: "yellow" } },
    reuse(YF, "做到一半会乱", { text: "看这条公式：底层会暂时散开，最后一步全都回来。所以开始了就要做完，别停在半路。" }),
    reuse(YF, "前半段"),
    reuse(YF, "后半段", { done: "顶面全黄，底层也回来了。" }),
    reuse(YF, "连起来做一遍"),
    { kind: "show", title: "数一数：几个角的黄色朝上？", text: "开始前先数一数。这里只有 1 个，就是正在闪的这个，它要放在左前方。", demo: { alg: "", base: undo(S), mask: "yellow" }, focus: [[0, 1, 1]] },
    { kind: "quiz", title: "1 个：把它放在左前方", text: "现在朝上的黄角在右前方，怎么做？", demo: { alg: `U ${S}`, mask: "yellow" }, focus: [[1, 1, 1]], options: [
      { text: "直接做公式", alg: S, why: "黄角没放对，做完还是没有全黄。" },
      { text: "先转顶层，把黄角带到左前方，再做公式", alg: `U ${S}`, why: "对。只有 1 个时，它总要先到左前方。" },
    ], answer: 1 },
    { kind: "turn", title: "做完还是只有 1 个？", text: "这很正常。照样把朝上的黄角转到左前方，再做一遍就好。", demo: { alg: `U2 ${S}`, mask: "yellow" }, focus: [[1, 1, 0]], notes: ["把黄角转到左前方", ...S_NOTES], done: "还是同样的做法：摆好，做一遍，再看。" },
    reuse(YF, "1 个都没有", { done: "变成 1 个了，接下来就会了。" }),
    reuse(YF, "有 2 个", { done: "变成 1 个了。不管哪种开头，最多三遍。" }),
    reuse(YF, "左前角该怎么摆"),
    reuse(YF, "不看箭头"),
    reuse(YF, "自己翻三次"),
  ],

  "2x2/top-corners": [
    { kind: "show", title: "最后一步：给顶层的角换位", text: "上下两面都好了，只是顶层几个角互相站错了位置。换好它们，二阶就复原了。", demo: { alg: "", base: undo(TC) } },
    { kind: "show", title: "找一双眼睛", text: "看每一面上边那两格，颜色相同，就像一双眼睛。正在闪的两个角，朝着你的都是橙色。", demo: { alg: "", base: `${undo(TC)} U2` }, focus: [[0, 1, 1], [1, 1, 1]] },
    reuse(TOP, "把眼睛放到背面"),
    reuse(TOP, "第一段"),
    reuse(TOP, "第二段"),
    reuse(TOP, "连起来做一遍", { done: "三个角各自回家，二阶复原了。" }),
    reuse(TOP, "眼睛在右面"),
    reuse(TOP, "哪一面都没有眼睛"),
    { kind: "turn", title: "最后，把顶层转正", text: "每一面上边两格都同色，只是和下面错开了。转一下顶层就对齐。", demo: { alg: "U'" }, done: "六面全部同色，复原了！" },
    reuse(TOP, "不看箭头"),
    reuse(TOP, "自己换三次", { title: "亲手复原三次" }),
  ],
};

const { pair: PAIR, flip: FLIP } = ALG_4;
/** 公式做完顶层会差半圈，补一下才是只对调前后两组 */
const SWAP = `${ALG_4.swap} U2`;
/** 把右前方这组棱翻个面，只用外层 */
const TURN_OVER = "R U R' F R' F' R";
/** 白色在左、黄色在右，剩下四面都能转到眼前 */
const SIDE = "z2 z";
const BAR = ["右边两层往上，送上去", "顶面转半圈，换成另一条", "右边两层往下，收回来"];
const PAIR_NOTES = ["上面两层往右，错开", "右层往上", "顶层往左", "右层往下", "前层顺时针", "右层往下", "前层逆时针", "右层往上", "上面两层往左，转回来"];
const FLIP_NOTES = [
  "右边两层往上", "顶层转半圈", "整个魔方往上翻，点下面的 x 键", "右边两层往上", "顶层转半圈", "右边两层往上", "顶层转半圈",
  "右边两层往下", "顶层转半圈", "换左边：左边两层往下", "顶层转半圈", "右边两层往下", "顶层转半圈",
  "右边两层往上", "顶层转半圈", "右边两层往下", "顶层转半圈", "右边两层往下，收尾",
];
const SWAP_NOTES = ["右数第二层转半圈", "顶层转半圈", "右数第二层转半圈", "上面两层转半圈", "右数第二层转半圈", "上面两层转半圈", "把顶层转正"];
const flipPart = (from: number, to: number) => FLIP.split(" ").slice(from, to).join(" ");

const CUBE4: Record<string, GuideStep[]> = {
  "4x4/centers": [
    { kind: "show", title: "四阶的中心会跑", text: "三阶的中心是一块，永远不动。四阶每面中间有四小块，里面的层一转，它们就散了。", demo: { alg: "Rw U2 Rw' F Rw2", mask: "centers", fromSolved: true } },
    { kind: "tap", title: "点一点：四阶的中心块", text: "中间那 2×2 里的每一小块，都是中心块。点任意一个。", demo: { alg: "", fromSolved: true, base: "Rw U F Rw' D" }, target: { kind: 1 }, done: "对，它只有一种颜色。每面四块，一共 24 块。" },
    { kind: "turn", title: "新记号：`Rw`，两层一起转", text: "`Rw` 是右边外面两层一起转。按键已经帮你切到“外两层”，点 `Rw`，再点 `Rw'` 转回来。", demo: { alg: "Rw Rw'", fromSolved: true }, notes: ["右边两层往上", "右边两层往下"], done: "用手拖也行：两层一层一层地转，结果一样。" },
    { kind: "quiz", title: "`Rw` 带动了哪几层？", text: "选一个，魔方会转给你看。", demo: { alg: "Rw", fromSolved: true }, options: [
      { text: "只有最右边一层", alg: "R", why: "这是 `R`。不带 w 的字母，只转最外面一层。" },
      { text: "右边两层", alg: "Rw", why: "对。看到 w 就是外面两层一起转。" },
    ], answer: 1 },
    { kind: "turn", title: "先拼白色：把一条送上去", text: "顶面已经有一条白色，前面右边还有一条。`Rw` 把它送上去，白色中心就齐了。", demo: { alg: "Rw", hold: "", mask: "centers" }, focus: [[2, 1, 3], [2, 2, 3]], notes: ["右边两层往上"], done: "第一个中心随便转，没有要保护的东西。" },
    { kind: "turn", title: "白色横着：先把它竖起来", text: "这条白色横在前面上边。先转前层，让它竖到右边，再送上去。", demo: { alg: "F Rw", hold: "", mask: "centers" }, focus: [[1, 2, 3], [2, 2, 3]], notes: ["前层顺时针，竖起来", "右边两层往上"], done: "先凑成一条，竖到右边，再往上送。" },
    { kind: "turn", title: "再拼黄色：送上去、转开、收回来", text: "白色已经翻到底面。只做 `Rw` 会把白色弄散，所以送上去以后，还要收回来。", demo: { alg: "Rw U2 Rw'", mask: "centers" }, focus: [[2, 1, 3], [2, 2, 3]], notes: BAR, done: "黄色齐了，底面的白色也还在。拼中心就靠这三步。" },
    { kind: "turn", title: "只差一块：顶面只转一格", text: "这次顶面只差一块。把 `U2` 换成 `U`，就只换过去一块。", demo: { alg: "Rw U Rw'", mask: "centers" }, focus: [[2, 1, 3]], notes: ["右边两层往上，送上去", "顶面只转一格", "右边两层往下，收回来"], done: "一条用 `U2`，一块用 `U` 或 `U'`。" },
    { kind: "turn", title: "白和黄，放到左右两边", text: "上下两面拼好了。把整个魔方侧过来，剩下四面就都能转到眼前。", demo: { alg: "z", mask: "centers" }, notes: ["整个魔方一起转，点下面的 z 键"], done: "以后拼的四面，都用同一招。" },
    { kind: "show", title: "记住颜色的顺序", text: "四阶没有固定的中心，颜色要自己记：白对黄，红对橙，蓝对绿。白左绿前时，红在上，橙在下。", demo: { alg: "x x x x", hold: SIDE, mask: "centers", fromSolved: true } },
    { kind: "quiz", title: "顶面该拼什么颜色？", text: "白色在左，绿色在前。顶面现在一半红、一半蓝。", demo: { alg: "", hold: SIDE, base: "x' Rw U2 Rw' x", mask: "centers" }, options: [
      { text: "红色", why: "对。拼每一面之前都核对一下，放反了到最后才会发现。" },
      { text: "蓝色", why: "蓝色和绿色相对。绿色在前，蓝色就该在后面。" },
    ], answer: 0 },
    { kind: "turn", title: "要的颜色在底面：用 `Rw2`", text: "顶面缺的那条红色在底面。送上去和收回来都转半圈，其他一样。", demo: { alg: "Rw2 U2 Rw2", hold: SIDE, mask: "centers" }, notes: ["右边两层转半圈，送上去", "顶面转半圈，换成另一条", "右边两层转半圈，收回来"], done: "从前面送用 `Rw`，从底面送用 `Rw2`。" },
    { kind: "turn", title: "不看箭头，换一条", text: "送上去、转开、收回来。先点“外两层”，才找得到 `Rw`。", demo: { alg: "Rw U2 Rw'", mask: "centers" }, focus: [[2, 1, 3], [2, 2, 3]], arrows: false, done: "记住了。六个中心都靠这一招。" },
    { kind: "practice", title: "自己拼三次中心", text: "", demo: solved, rounds: [{ type: "solve", stage: 0, left: 2 }, { type: "solve", stage: 0, left: 4 }, { type: "solve", stage: 0, left: 6 }] },
  ],

  "4x4/edges": [
    { kind: "show", title: "目标：棱两两配成一组", text: "四阶每条边上有两块棱。把颜色相同的两块并到一起，12 组都配好，就和三阶的棱一样了。", demo: { alg: "", mask: "centersEdges" } },
    { kind: "show", title: "外层随便转，中心不会散", text: "看，只转最外面一层，六个中心都还是整块的。要动里面的层，动完必须转回来。", demo: { alg: "R U F' L2 D B", mask: "centers", fromSolved: true } },
    { kind: "show", title: "找到颜色相同的两块", text: "正在闪的两块颜色一样，都是绿和红。一块在左前，一块在右前，高度也一样。", demo: { alg: "", base: undo(PAIR), mask: "centersEdges" }, focus: [[0, 1, 3], [3, 1, 3]] },
    { kind: "turn", title: "第一段：`Uw'`，错开", text: "`Uw'` 是上面两层一起往右转。中心会暂时错开，最后再转回来。", demo: { alg: "Uw'", base: undo(`${TURN_OVER} Uw`), mask: "centersEdges" }, notes: PAIR_NOTES.slice(0, 1), done: "中心错开了，这是正常的。" },
    { kind: "turn", title: "第二段：把右前方这组翻个面", text: "这七步只转外层，作用就是把右前方这组棱翻个面。", demo: { alg: TURN_OVER, base: undo("Uw"), mask: "centersEdges" }, notes: PAIR_NOTES.slice(1, 8), done: "翻好了，就差最后一步。" },
    { kind: "turn", title: "第三段：`Uw`，转回来", text: "上面两层转回来，中心恢复，同色的两块也并到了一起。", demo: { alg: "Uw", mask: "centersEdges" }, notes: PAIR_NOTES.slice(8), done: "左右两边都配好了。" },
    { kind: "turn", title: "连起来做一遍", text: "记法：错开，翻面，转回来。", demo: { alg: PAIR, mask: "centersEdges" }, focus: [[0, 1, 3], [3, 1, 3]], notes: PAIR_NOTES, done: "一共九步，配棱只用这一条公式。" },
    { kind: "quiz", title: "能直接转回来吗？", text: "刚做完 `Uw'`，中心还错开着。接下来呢？", demo: { alg: `${TURN_OVER} Uw`, mask: "centersEdges" }, options: [
      { text: "直接 `Uw` 转回来", alg: "Uw", why: "这样只是回到原来的样子，等于什么都没做。" },
      { text: "先把右前方这组翻面，再 `Uw`", alg: `${TURN_OVER} Uw`, why: "对。翻过面再转回来，同色的才会碰到一起。" },
    ], answer: 1 },
    { kind: "turn", title: "不在前面：用外层带过来", text: "一块在左前，和它同色的另一块在右后方。`R2` 把它带到前面，再做公式。", demo: { alg: `R2 ${PAIR}`, mask: "centersEdges" }, focus: [[0, 1, 3], [3, 2, 0]], notes: ["把另一块带到右前方", ...PAIR_NOTES], done: "只要转的是外层，怎么摆都不会弄坏中心。" },
    { kind: "quiz", title: "高度不一样，怎么办？", text: "正在闪的两块同色，但左边的在下，右边的在上。", demo: { alg: `${TURN_OVER} ${PAIR}`, mask: "centersEdges" }, focus: [[0, 1, 3], [3, 2, 3]], options: [
      { text: "直接做公式", alg: PAIR, why: "高度不一样，做完还是碰不到一起。" },
      { text: "先把右边这组翻个面，再做公式", alg: `${TURN_OVER} ${PAIR}`, why: "对。翻面以后高度就一样了，用的还是中间那七步。" },
    ], answer: 1 },
    { kind: "turn", title: "不看箭头，配一次", text: "错开，翻面，转回来。忘了就点“给我提示”。", demo: { alg: PAIR, mask: "centersEdges" }, focus: [[0, 1, 3], [3, 1, 3]], arrows: false, done: "记住了。接下来就是重复，直到 12 组全配好。" },
    { kind: "practice", title: "自己配三次棱", text: "", demo: solved, rounds: [{ type: "solve", stage: 1, left: 2 }, { type: "solve", stage: 1, left: 3 }, { type: "solve", stage: 1, left: 5 }] },
  ],

  "4x4/reduce": [
    { kind: "show", title: "现在，它就是一颗三阶", text: "中间四块看成一个中心，配好的两块看成一个棱。从现在起，只转最外面一层。", demo: { alg: "R U F' L2 D B'", fromSolved: true } },
    { kind: "quiz", title: "右手公式的第一步，转哪几层？", text: "要做的是 `R`，不是 `Rw`。", demo: { alg: "R", base: undo("R") }, options: [
      { text: "右边两层", alg: "Rw", why: "里面的层一动，拼好的中心和棱又散了。" },
      { text: "只转最右边一层", alg: "R", why: "对。三阶的公式照搬过来，都只转最外面一层。" },
    ], answer: 1 },
    { kind: "turn", title: "小花：花瓣是两块一组", text: "和三阶一样，白色在右边就往上推，两块会一起上去。", demo: { alg: "R", base: FLOWER, mask: "whiteEdges" }, focus: [[3, 1, 3], [3, 2, 3]], notes: ["右层往上"], done: "一组棱就当一块用。" },
    { kind: "turn", title: "白色十字：对颜色，转半圈", text: "右边这片花瓣，侧面是绿色。先带到绿色中心上面，再转半圈。", demo: { alg: "U F2", mask: "whiteEdges" }, focus: [[3, 3, 1], [3, 3, 2]], notes: ["让绿色去找绿色", "对上了，转半圈"], done: "做法和三阶一模一样。" },
    { kind: "turn", title: "底层的角：右手公式", text: "角块在家的正上方，做一遍右手公式放进去。", demo: { alg: T, mask: "firstLayer" }, focus: [[3, 3, 3]], notes: ["上", "左", "下", "右"], done: "角块和三阶的完全一样。" },
    { kind: "turn", title: "中间一层：往右插", text: "这组棱朝前是绿色，朝上是橙色，橙色在右边，所以往右插。", demo: { alg: MR, mask: "twoLayers" }, focus: [[1, 3, 3], [2, 3, 3]], notes: MR_NOTES, done: "两块一起插进去了。" },
    { kind: "turn", title: "黄色十字：还是那条公式", text: "黄色的一字横着放好，做一遍。", demo: { alg: YC, mask: "yellowEdges" }, notes: YC_NOTES, done: "十字出来了。后面三步也照三阶来。" },
    { kind: "show", title: "有时会冒出三阶没有的样子", text: "比如这样：三组黄棱朝上，一组没有。这不是你拧错了，下一课专门讲怎么办。", demo: { alg: "", base: undo(FLIP), mask: "yellowEdges" } },
    { kind: "practice", title: "在四阶上拼三步", text: "", demo: solved, rounds: [{ type: "solve", stage: 3, left: 3 }, { type: "solve", stage: 5, left: 2 }, { type: "solve", stage: 7, left: 1 }] },
  ],

  "4x4/parity": [
    { kind: "show", title: "两种只有四阶才有的情况", text: "四阶里面的层能单独转，所以会出现三阶上不可能的样子。每种大约一半的机会碰到，不是你拧错了。", demo: { alg: "", base: undo(FLIP) } },
    { kind: "show", title: "第一种：黄棱朝上的组数不对", text: "拼黄色十字时，数一数朝上的黄棱。三阶只会是 0、2、4 组，这里却有 3 组。", demo: { alg: "", base: undo(FLIP), mask: "yellowEdges" }, focus: [[1, 3, 3], [2, 3, 3]] },
    { kind: "quiz", title: "这是特殊情况吗？", text: "数一数顶面，朝上的黄棱有几组。", demo: { alg: "", base: undo(`${FLIP} U ${YC}`), mask: "yellowEdges" }, options: [
      { text: "是，组数是单数", why: "对。1 组或 3 组，都要先做这一课的长公式。" },
      { text: "不是，直接做十字公式", why: "再数一数。朝上的是 1 组或 3 组时，十字公式怎么做都拼不出十字。" },
    ], answer: 0 },
    { kind: "turn", title: "长公式第一段：都往上", text: "它很长，但有规律：每转一次里面的层，就接一个 `U2`。这一段都往上。", demo: { alg: flipPart(0, 7), base: undo(flipPart(7, 18)) }, notes: FLIP_NOTES.slice(0, 7), done: "记法：上，翻，上，上。每次后面都有半圈。" },
    { kind: "turn", title: "第二段：都往下，中间换左边", text: "右边往下，左边往下，右边再往下，每次都接 `U2`。`Lw` 是左边两层。", demo: { alg: flipPart(7, 13), base: undo(flipPart(13, 18)) }, notes: FLIP_NOTES.slice(7, 13), done: "记法：右下，左下，右下。" },
    { kind: "turn", title: "第三段：上，下，下", text: "上，下，再下，就结束了。最后一步后面没有 `U2`。", demo: { alg: flipPart(13, 18) }, notes: FLIP_NOTES.slice(13), done: "前面那组棱翻过来了，中心和其他棱都没坏。" },
    { kind: "turn", title: "连起来做一遍", text: "一共 18 步。别急，跟着箭头，每次 `U2` 都别漏。", demo: { alg: FLIP }, notes: FLIP_NOTES, done: "做完就恢复正常，接着用十字公式拼就行。" },
    { kind: "show", title: "第二种：最后剩两组棱要对调", text: "别的都好了，只有前后两组棱互相站错。三阶上不会只剩两组。", demo: { alg: "", base: undo(SWAP) }, focus: [[1, 3, 3], [2, 3, 3], [1, 3, 0], [2, 3, 0]] },
    { kind: "turn", title: "新记号：`2R2`", text: "`2R` 只转从右数第二层，最右边那层不动。后面再加 2，就是转半圈。", demo: { alg: "2R2 2R2", fromSolved: true }, notes: ["右数第二层转半圈", "再转半圈，回到原样"], done: "前面的数字是第几层，后面的数字是转几下。" },
    { kind: "turn", title: "对调前后两组棱", text: "六步公式，每一步都是半圈，朝哪边转都一样。做完把顶层转正。", demo: { alg: SWAP }, notes: SWAP_NOTES, done: "对调好了，四阶复原。" },
    { kind: "quiz", title: "这时候该用哪条公式？", text: "只剩前后两组棱要对调。", demo: { alg: SWAP }, options: [
      { text: "三阶最后一课的换棱公式", alg: TE, why: "它一次轮换三组棱，两组对调怎么做都换不好。" },
      { text: "刚学的六步公式", alg: SWAP, why: "对。只剩两组要换，就用它。" },
    ], answer: 1 },
    { kind: "turn", title: "不看箭头，做一遍", text: "二层、顶层、二层，上两层、二层、上两层，全是半圈。最后转正顶层。", demo: { alg: SWAP }, arrows: false, done: "记住了。四阶要背的新公式，到这里就全了。" },
    { kind: "practice", title: "亲手解决三次", text: "", demo: solved, rounds: [{ type: "solve", stage: 6, left: -1, parity: true }, { type: "solve", stage: 9, left: -1, parity: true }, { type: "solve", stage: 6, left: -1, parity: true }] },
  ],
};

const { parity: PARITY, corner: CORNER, side: SIDE_ONE } = ALG_5;
const CORNER_NOTES = ["右边两层往上，送上去", "顶面转一格", "右边两层往下，收回来", "顶面再转一格", "再送上去一次", "这次顶面转半圈", "右边两层往下，收回来"];
const SIDE_NOTES = ["右边两层往上，送上去", "顶面转一格", "正中间一层往上", "顶面转半圈", "正中间一层往下", "顶面再转一格", "右边两层往下，收回来"];
const PARITY_NOTES = [
  "右边两层转半圈", "后层转半圈", "顶层转半圈", "左边两层往下", "顶层转半圈",
  "右边两层往下", "顶层转半圈", "右边两层往上", "顶层转半圈",
  "前层转半圈", "右边两层往上", "前层转半圈", "左边两层往上", "后层转半圈", "右边两层转半圈，收尾",
];
const parityPart = (from: number, to: number) => PARITY.split(" ").slice(from, to).join(" ");
/** 左前这组靠上的侧棱，和右前这组中间的棱 */
const WING_MID: Vec3[] = [[0, 3, 4], [4, 2, 4]];
/** 顶面差的黄色，在前面的哪里 */
const TWO: Vec3[] = [[3, 1, 4], [3, 2, 4]], ONE_CORNER: Vec3[] = [[3, 3, 4]], ONE_SIDE: Vec3[] = [[3, 2, 4]];
/** 和四阶完全一样的一屏，直接拿来用 */
const from4 = (list: GuideStep[], title: string) => list.find((s) => s.title.startsWith(title))!;
const C4 = CUBE4["4x4/centers"], E4 = CUBE4["4x4/edges"], R4 = CUBE4["4x4/reduce"];

const CUBE5: Record<string, GuideStep[]> = {
  "5x5/centers": [
    { kind: "show", title: "五阶：正中间那块不会动", text: "每面中间有九格。正中间那块永远不动，它是什么颜色，这一面就拼什么颜色，不用再背配色。", demo: { alg: "Rw U2 Rw' F Rw2", mask: "centers", fromSolved: true } },
    { kind: "quiz", title: "这样的顶面，该拼成什么颜色？", text: "顶面中间的九格里，绿色有六块，黄色有三块。", demo: { alg: "", base: "Rw Lw'", mask: "centers" }, options: [
      { text: "绿色，它比较多", why: "多少不算数。看正中间那一块：它是黄色，而且不会动。" },
      { text: "黄色，正中间是黄色", why: "对。先看正中间，再动手。" },
    ], answer: 1 },
    { kind: "show", title: "中心块分两类：正边和斜角", text: "正在闪的四块在正边上，另外四块在斜角上。它们各走各的，正边的块永远去不了斜角。", demo: { alg: "", mask: "centers" }, focus: [[1, 4, 2], [3, 4, 2], [2, 4, 1], [2, 4, 3]] },
    { kind: "turn", title: "先拼白色：把一条送上去", text: "顶面只差右边一条，前面右边正好有一条白色。`Rw` 把三块一起送上去。", demo: { alg: "Rw", hold: "", mask: "centers" }, focus: [[3, 1, 4], [3, 2, 4], [3, 3, 4]], notes: ["右边两层往上"], done: "第一个中心随便转，没有要保护的东西。" },
    { kind: "turn", title: "再拼黄色：送上去、转开、收回来", text: "和四阶同一招。送上去以后要收回来，底面的白色才不会散。", demo: { alg: "Rw U2 Rw'", mask: "centers" }, focus: [[3, 1, 4], [3, 2, 4], [3, 3, 4]], notes: BAR, done: "一整条三块都换过去了，白色也还在。" },
    { kind: "turn", title: "差两块：顶面只转一格", text: "前面有一块正边和一块斜角是黄色。把 `U2` 换成 `U`，两块一起换过去。", demo: { alg: "Rw U Rw'", mask: "centers" }, focus: TWO, notes: ["右边两层往上，送上去", "顶面只转一格", "右边两层往下，收回来"], done: "一条用 `U2`，正边加斜角用 `U` 或 `U'`。" },
    { kind: "turn", title: "只差一块斜角", text: "先送一次，再送一次。前两次顶面转一格，最后转半圈。", demo: { alg: CORNER, mask: "centers" }, focus: ONE_CORNER, notes: CORNER_NOTES, done: "七步，只换过去一块斜角。" },
    { kind: "turn", title: "新记号：`3R`，只转正中间一层", text: "`3R` 是从右数第三层，在五阶上就是正中间那层。按键已经切到“3”，点 `3R`，再点 `3R'` 转回来。", demo: { alg: "3R 3R'", fromSolved: true }, notes: ["正中间一层往上", "正中间一层往下"], done: "它会带走正中间那块，所以转完一定要转回来。" },
    { kind: "turn", title: "只差一块正边", text: "送上去，转一格，中间夹一段 `3R U2 3R'`，再转一格，收回来。", demo: { alg: SIDE_ONE, mask: "centers" }, focus: ONE_SIDE, notes: SIDE_NOTES, done: "也是七步，只换过去一块正边。" },
    { kind: "quiz", title: "这时候该用哪一条？", text: "顶面只差一块黄色，看看它在正边还是斜角。", demo: { alg: SIDE_ONE, mask: "centers" }, focus: ONE_SIDE, options: [
      { text: "斜角那条", alg: CORNER, why: "它只会换斜角。这里缺的是正边，做完反而多坏一块。" },
      { text: "正边那条", alg: SIDE_ONE, why: "对。先认清是哪一类，再选公式。" },
    ], answer: 1 },
    from4(C4, "白和黄，放到左右两边"),
    { kind: "turn", title: "不看箭头，换一块斜角", text: "先送一次，再送一次，最后转半圈。忘了就点“给我提示”。", demo: { alg: CORNER, mask: "centers" }, focus: ONE_CORNER, arrows: false, done: "记住了。中心就靠这四种：一条、两块、一块斜角、一块正边。" },
    { kind: "practice", title: "自己拼三次中心", text: "", demo: solved, rounds: [{ type: "solve", stage: 0, left: 2 }, { type: "solve", stage: 0, left: 3 }, { type: "solve", stage: 0, left: 5 }] },
  ],

  "5x5/edges": [
    { kind: "show", title: "目标：三块棱配成一组", text: "五阶每条边上有三块棱。以中间那块为准，把两侧的都配成和它一样，12 组都这样配。", demo: { alg: "", mask: "centersEdges" }, focus: [[1, 4, 4], [2, 4, 4], [3, 4, 4]] },
    from4(E4, "外层随便转，中心不会散"),
    { kind: "show", title: "找到同色的侧棱和中棱", text: "正在闪的两块颜色一样，都是绿和橙。侧棱在左前方靠上，中间那块在右前方。", demo: { alg: "", base: undo(PAIR), mask: "centersEdges" }, focus: WING_MID },
    { kind: "turn", title: "第一段：`Uw'`，错开", text: "`Uw'` 是上面两层一起往右转。侧棱会移到中间那块的正上方，两面颜色都对得上。", demo: { alg: "Uw'", base: undo(`${TURN_OVER} Uw`), mask: "centersEdges" }, focus: WING_MID, notes: PAIR_NOTES.slice(0, 1), done: "对上了。中心暂时错开，这是正常的。" },
    from4(E4, "第二段"),
    { kind: "turn", title: "第三段：`Uw`，转回来", text: "上面两层转回来，中心恢复，刚配好的那组留在右前方。", demo: { alg: "Uw", mask: "centersEdges" }, notes: PAIR_NOTES.slice(8), done: "公式和四阶一模一样。" },
    { kind: "turn", title: "连起来做一遍", text: "记法：错开，翻面，转回来。", demo: { alg: PAIR, mask: "centersEdges" }, focus: WING_MID, notes: PAIR_NOTES, done: "一共九步，配棱只用这一条公式。" },
    { kind: "quiz", title: "错开以后，颜色没对上？", text: "刚做完 `Uw'`，右前方上面那块和中间那块颜色一样，但左右反着。", demo: { alg: `Uw ${TURN_OVER} ${PAIR}`, mask: "centersEdges" }, focus: [[4, 3, 4], [4, 2, 4]], options: [
      { text: "不管它，接着翻面、转回来", alg: `${TURN_OVER} Uw`, why: "颜色反着，翻完面还是反着，配不成一组。" },
      { text: "先转回来，把右前方翻个面，再重新做", alg: `Uw ${TURN_OVER} ${PAIR}`, why: "对。翻过面以后颜色就对得上了，用的还是中间那七步。" },
    ], answer: 1 },
    { kind: "turn", title: "不在前面：用外层带过来", text: "侧棱在左前方，中间那块却在右后方。`R2` 把它带到前面，再做公式。", demo: { alg: `R2 ${PAIR}`, mask: "centersEdges" }, focus: [[0, 3, 4], [4, 2, 0]], notes: ["把中间那块带到右前方", ...PAIR_NOTES], done: "只要转的是外层，怎么摆都不会弄坏中心。" },
    { kind: "turn", title: "已经配好一边，就放到左前方", text: "左前方这组只缺上面一块，缺的那块在右前方靠下。还是同一条公式。", demo: { alg: PAIR, mask: "centersEdges" }, focus: [[0, 1, 4], [0, 2, 4], [4, 1, 4]], notes: PAIR_NOTES, done: "缺的那块补上了，左前方这组配齐。" },
    { kind: "turn", title: "不看箭头，配一次", text: "错开，翻面，转回来。忘了就点“给我提示”。", demo: { alg: PAIR, mask: "centersEdges" }, focus: WING_MID, arrows: false, done: "记住了。接下来就是重复，直到 12 组全配好。" },
    { kind: "practice", title: "自己配三次棱", text: "", demo: solved, rounds: [{ type: "solve", stage: 1, left: 2 }, { type: "solve", stage: 1, left: 3 }, { type: "solve", stage: 1, left: 4 }] },
  ],

  "5x5/parity": [
    { kind: "show", title: "最后一组，两侧反了", text: "11 组都配好了，只剩这一组：中间那块是对的，两侧却反着。大约一半的机会碰到，不是你拧错了。", demo: { alg: "", base: undo(PARITY), mask: "centersEdges" }, focus: [[1, 4, 4], [3, 4, 4]] },
    { kind: "quiz", title: "还能用配对公式吗？", text: "只剩一组没好，其他 11 组都配齐了。", demo: { alg: PARITY, mask: "centersEdges" }, options: [
      { text: "再做一遍配对公式", alg: PAIR, why: "它一次要动两组棱。别的都好了，再做只会拆散好的。" },
      { text: "用这一课的长公式", alg: PARITY, why: "对。它只把这一组的两侧翻过来，中心和别的棱组都不散。" },
    ], answer: 1 },
    { kind: "turn", title: "长公式第一段：打开", text: "有问题的那组放在顶层前面。五步，除了 `Lw` 都是半圈。", demo: { alg: parityPart(0, 5), base: undo(parityPart(5, 15)) }, notes: PARITY_NOTES.slice(0, 5), done: "记法：右，后，顶，左边往下，顶。" },
    { kind: "turn", title: "第二段：右下，右上", text: "右边两层往下，再往上，每次后面都接 `U2`。", demo: { alg: parityPart(5, 9), base: undo(parityPart(9, 15)) }, notes: PARITY_NOTES.slice(5, 9), done: "中间这段最短，四步。" },
    { kind: "turn", title: "第三段：收回来", text: "前层转半圈，右边往上，前层再转半圈。左边转回去，最后两个半圈收尾。", demo: { alg: parityPart(9, 15) }, notes: PARITY_NOTES.slice(9), done: "两侧翻过来了，中心和其他棱组都没坏。" },
    { kind: "turn", title: "连起来做一遍", text: "一共 15 步。别急，跟着箭头，半圈都别漏。", demo: { alg: PARITY }, notes: PARITY_NOTES, done: "12 组棱全配好了。" },
    { kind: "turn", title: "不在顶层前面：先带过来", text: "这组棱在右前方。`F'` 把它转到顶层前面，再做长公式。只转外层，别的都不会散。", demo: { alg: `F' ${PARITY}` }, focus: [[4, 1, 4], [4, 2, 4], [4, 3, 4]], notes: ["把这组带到顶层前面", ...PARITY_NOTES], done: "先摆好位置，再动手。" },
    { kind: "show", title: "之后，它就是一颗三阶", text: "九格看成一个中心，三块看成一个棱。只转最外面一层，步骤和三阶一样，不会再有别的意外。", demo: { alg: "R U F' L2 D B'", fromSolved: true } },
    from4(R4, "黄色十字"),
    { kind: "turn", title: "不看箭头，做一遍", text: "打开，右下右上，收回来。忘了就点“给我提示”。", demo: { alg: PARITY }, arrows: false, done: "记住了。五阶要背的新公式，到这里就全了。" },
    { kind: "practice", title: "亲手解决三次", text: "", demo: solved, rounds: [{ type: "solve", stage: 1, left: 1, parity: true }, { type: "solve", stage: 1, left: 1, parity: true }, { type: "solve", stage: 1, left: 1, parity: true }] },
  ],
};

const algOf = (set: DrillSet, id: string) => CASES[set].find((c) => c.id === id)!;
const A = (set: DrillSet, id: string) => algOf(set, id).alg;
const caseRound = (set: DrillSet, ...ids: string[]): Round => ({ type: "case", set, items: ids.map((id) => algOf(set, id)) });
const RIGHT = "R U R'", LEFT = "F' U' F", RIGHT_NOTES = ["右层往上，槽口打开", "一对块转到槽口上方", "右层往下，带进槽里"], LEFT_NOTES = ["前层打开", "一对块转到槽口上方", "前层关上，带进槽里"];
const LINE = A("oll", "two-line"), ANGLE = A("oll", "two-angle");
const T1 = "R U R' U' R' F R2", T2 = "U' R' U' R U R' F'", Y1 = "F R U' R' U' R U R' F'", Y2 = "R U R' U' R' F R F'";
const UA = A("pll", "pll-Ua"), UB = A("pll", "pll-Ub"), H = A("pll", "pll-H"), Z = A("pll", "pll-Z");
const FRONT_ROW: Vec3[] = [[0, 2, 2], [1, 2, 2], [2, 2, 2]], BACK_ROW: Vec3[] = [[0, 2, 0], [1, 2, 0], [2, 2, 0]], LEFT_EYES: Vec3[] = [[0, 2, 0], [0, 2, 2]];

const CFOP: Record<string, GuideStep[]> = {
  "cfop/overview": [
    { kind: "show", title: "快，靠的是少绕路", text: "你会的方法分八步。提速就是把几步并成一步：小花和十字并成一步，角和棱一起放，顶层也少做几遍。", demo: { alg: "" } },
    { kind: "show", title: "第一处：跳过小花", text: "以前先把白棱送到顶上，再翻到底下。现在直接送到底面，少走一大段路。这一课就练它。", demo: { alg: "", mask: "whiteEdges" } },
    { kind: "turn", title: "白色朝上：转半圈就到", text: "正在闪的白棱在顶层，侧面的绿色对着绿色中心。前层转半圈，直接到底。", demo: { alg: "F2", mask: "whiteEdges" }, focus: [[1, 2, 2]], notes: ["前层转半圈，送到底面"], done: "这一步和翻小花一样，你早就会了。" },
    { kind: "turn", title: "在中层，白色朝右", text: "白棱在前面的右边，绿色朝着你。前层顺时针转一下，它就下去了。", demo: { alg: "F", mask: "whiteEdges" }, focus: [[2, 1, 2]], notes: ["前层顺时针，带到底面"], done: "一步到位。以前要先送上去，再翻下来。" },
    { kind: "turn", title: "在中层，白色朝左", text: "换到左边，方向也反过来：前层逆时针转一下。", demo: { alg: "F'", mask: "whiteEdges" }, focus: [[0, 1, 2]], notes: ["前层逆时针，带到底面"], done: "右边的顺时针下去，左边的逆时针下去。" },
    { kind: "turn", title: "在顶层，白色朝着你", text: "直接转下去，白色会朝外。先把它转到右边，再从右边送下去。", demo: { alg: "U' R' F R", mask: "whiteEdges" }, focus: [[1, 2, 2]], notes: ["顶层往右，带到右边", "右层往下，棱到了前面", "前层顺时针，带到底面", "右层转回去"], done: "最后那步 `R` 别忘，它把右边原来的白棱放回去。" },
    { kind: "turn", title: "在中层，白色朝着你", text: "先送到顶层，白色就朝上了，再转半圈下去。", demo: { alg: "R U R' F2", mask: "whiteEdges" }, focus: [[2, 1, 2]], notes: ["右层往上，棱到了顶层", "带到前面", "右层转回去", "前层转半圈，送到底面"], done: "四步。五种位置，都不用先拼小花。" },
    { kind: "quiz", title: "这块白棱怎么送？", text: "正在闪的白棱在前面的左边，白色朝左，绿色朝着你。", demo: { alg: "F'", mask: "whiteEdges" }, focus: [[0, 1, 2]], options: [
      { text: "前层顺时针", alg: "F", why: "它会被带到顶层去，离底面更远了。" },
      { text: "前层逆时针", alg: "F'", why: "对。左边的棱往下走，就是前层逆时针。" },
    ], answer: 1 },
    { kind: "show", title: "再往后，慢慢替换", text: "下一课把角和棱一起放，省的时间最多。然后顶层只学十六条公式。一次换一步，别急着全学。", demo: { alg: "" } },
    { kind: "practice", title: "直接送下去，做三次", text: "", demo: solved, rounds: [{ type: "case", set: "f2l", items: BOTTOM.slice(0, 3) }, { type: "case", set: "f2l", items: BOTTOM.slice(0, 3) }, { type: "case", set: "f2l", items: BOTTOM.slice(3) }] },
  ],

  "cfop/f2l": [
    { kind: "show", title: "角和棱，一起放进去", text: "以前先放底角，再放中层的棱。其实它们是邻居，可以并成一对，三步一起送进右前方的槽。", demo: { alg: RIGHT, mask: "twoLayers" } },
    { kind: "turn", title: "第一种：从右边放", text: "角的白色朝右，同一对的棱在后面。右层打开，带过来，关上。拖动空白处可以看背面。", demo: { alg: RIGHT, mask: "twoLayers" }, focus: [[2, 2, 2], [1, 2, 0]], notes: RIGHT_NOTES, done: "三步，两块一起到位。" },
    { kind: "turn", title: "第二种：从前面放", text: "和刚才左右相反：角的白色朝前，棱在左边。这次打开的是前层。", demo: { alg: LEFT, mask: "twoLayers" }, focus: [[2, 2, 2], [0, 2, 1]], notes: LEFT_NOTES, done: "白色朝右用右层，白色朝前用前层。" },
    { kind: "turn", title: "第三种：棱挨着角，在右边", text: "角的白色朝前，棱就在它右边，顶上是绿色。先用顶层躲开，再放。", demo: { alg: A("f2l", "f2l-1"), mask: "twoLayers" }, focus: [[2, 2, 2], [2, 2, 1]], notes: ["顶层往左，先躲开", "右层往上，槽口打开", "一对块转回来", "右层往下，带进槽里"], done: "也是开、带、关，只多了躲开这一步。" },
    { kind: "turn", title: "第四种：棱挨着角，在前面", text: "第三种的镜像：角的白色朝右，棱在前面，顶上是橙色。", demo: { alg: A("f2l", "f2l-2"), mask: "twoLayers" }, focus: [[2, 2, 2], [1, 2, 2]], notes: ["顶层往右，先躲开", "前层打开", "一对块转回来", "前层关上，带进槽里"], done: "四种基本放法都齐了。" },
    { kind: "quiz", title: "这是哪一种？", text: "角的白色朝右，同一对的棱在后面，顶上是绿色。", demo: { alg: RIGHT, mask: "twoLayers" }, focus: [[2, 2, 2], [1, 2, 0]], options: [
      { text: "从前面放", alg: LEFT, why: "白色朝右时，要从右边放。从前面放，它们到不了位。" },
      { text: "从右边放", alg: RIGHT, why: "对。白色朝右，棱在远处，三步就好。" },
    ], answer: 1 },
    { kind: "show", title: "别的情况，先变成这四种", text: "这里角的白色朝右，棱却挨在右边，顶上是绿色。看前五步怎么把它变成第一种，最后三步你已经会了。", demo: { alg: A("f2l", "f2l-8"), mask: "twoLayers" } },
    { kind: "turn", title: "先拆开，变成第一种", text: "把角转到下面躲开，挪走棱，再把角带回来。盯住正在闪的两块。", demo: { alg: "U' R U' R' U", base: undo(RIGHT), mask: "twoLayers" }, focus: [[2, 2, 2], [2, 2, 1]], notes: ["顶层往右", "右层往上，角躲到下面", "顶层往右，只挪走棱", "右层往下，角回来了", "顶层往左，摆成第一种"], done: "认出来了吗？白色朝右，棱在后面。" },
    { kind: "turn", title: "再从右边放", text: "现在就是第一种，三步放进去。", demo: { alg: RIGHT, mask: "twoLayers" }, focus: [[2, 2, 2], [1, 2, 0]], notes: RIGHT_NOTES, done: "所以不用死背，看懂怎么变过去就行。" },
    { kind: "turn", title: "白色朝上：先让它侧过来", text: "角的白色朝上，不能直接放。前四步把它变成白色朝侧面，再用第一种。", demo: { alg: A("f2l", "f2l-6"), mask: "twoLayers" }, focus: [[2, 2, 2], [2, 2, 1]], notes: ["右层往上", "顶层转半圈，角棱分开", "右层往下", "顶层往右，摆好", ...RIGHT_NOTES], done: "白色朝上，都先侧过来再放。" },
    { kind: "turn", title: "卡在槽里：先带出来", text: "棱已经在槽里，但是放反了。用右层把它带出来，再和角一起从前面放。", demo: { alg: A("f2l", "f2l-12"), mask: "twoLayers" }, focus: [[2, 2, 2], [2, 1, 2]], notes: ["右层往上，棱出来了", "顶层往右", "右层往下", "顶层往左，摆好", "前层打开", "一对块转回来", "前层关上，带进槽里"], done: "在槽里但不对，就当作先请出来。" },
    { kind: "turn", title: "不看箭头，做一遍第三种", text: "躲开，打开，带回来，关上。", demo: { alg: A("f2l", "f2l-1"), mask: "twoLayers" }, focus: [[2, 2, 2], [2, 2, 1]], arrows: false, done: "真正拧的时候，四个槽都是这样放。" },
    { kind: "practice", title: "自己放三对", text: "", demo: solved, rounds: [caseRound("f2l", "f2l-3", "f2l-4"), caseRound("f2l", "f2l-1", "f2l-2", "f2l-3", "f2l-4"), caseRound("f2l", "f2l-1", "f2l-2", "f2l-3", "f2l-4")] },
  ],

  "cfop/oll": [
    { kind: "show", title: "顶面全黄，最多两条公式", text: "以前十字最多做三遍，翻角也最多做三遍。这一课给每种样子配一条公式：第一步十字，第二步翻角。", demo: { alg: "", mask: "yellow" } },
    { kind: "turn", title: "一字：还是老公式", text: "横着放，打开，右手公式，关上。", demo: { alg: LINE, mask: "yellowEdges" }, notes: YC_NOTES, done: "这条你已经会了。" },
    { kind: "turn", title: "拐角：换一下顺序", text: "两块黄棱放在后面和左面。也是打开和关上，只是中间先转顶层，再转右层。", demo: { alg: ANGLE, mask: "yellowEdges" }, notes: ["前层顺时针，打开", "顶层往左", "右层往上", "顶层往右", "右层往下", "前层逆时针，关上"], done: "一遍就成十字，以前要两遍。" },
    { kind: "turn", title: "新记号：小写的 `f`", text: "小写表示外面两层一起转。`f` 就是前面两层。按键那里先选“外两层”。", demo: { alg: "f f'", fromSolved: true }, notes: ["前面两层，顺时针", "再转回来"], done: "小写就是两层，和 `Fw` 一个意思。" },
    { kind: "turn", title: "一个点：两条连着做", text: "先做一遍一字的公式，再把 `F` 换成 `f` 做一遍，中间不用停。", demo: { alg: A("oll", "two-dot"), mask: "yellowEdges" }, notes: [...YC_NOTES, "前面两层，打开", "上", "左", "下", "右", "前面两层，关上"], done: "十字这一步，只要三条公式。" },
    { kind: "quiz", title: "该用哪一条？", text: "两块黄棱在后面和左面，拼成直角。", demo: { alg: ANGLE, mask: "yellowEdges" }, options: [
      { text: "先转右层的那条", alg: LINE, why: "这是一字的公式。用在拐角上只会变成一字，还得再做一遍。" },
      { text: "先转顶层的那条", alg: ANGLE, why: "对。拐角先转顶层，一遍就成十字。" },
    ], answer: 1 },
    { kind: "turn", title: "小鱼一：右前角的黄色朝着你", text: "第二步翻角。只有 1 个黄角时，鱼头放在左前方，右前角的黄色朝着你，就用老公式。", demo: { alg: S, mask: "yellow" }, focus: [[0, 2, 2], [2, 2, 2]], notes: S_NOTES, done: "一遍全黄。" },
    { kind: "turn", title: "小鱼二：倒过来做", text: "鱼头放在右后方，左前角的黄色朝着你。把老公式倒着做一遍，就是它的公式。", demo: { alg: A("oll", "oll-26"), mask: "yellow" }, focus: [[2, 2, 0], [0, 2, 2]], notes: ["右层往上", "顶层转半圈", "右层往下", "顶层往右", "右层往上", "顶层往右", "右层往下"], done: "以前这种要做两遍，现在一遍就好。" },
    { kind: "turn", title: "没有黄角，前后各有一对", text: "前面两个黄色朝着你，后面两个朝背面。右层上下三个来回。", demo: { alg: A("oll", "oll-21"), mask: "yellow" }, notes: ["上", "顶层转半圈", "下", "顶层往右", "上", "顶层往左", "下", "顶层往右", "上", "顶层往右", "下"], done: "只转右层和顶层，手不用换位置。" },
    { kind: "turn", title: "没有黄角，左面有一对", text: "只有左面有两个黄色并排，把它放在左边。中间的右层都是半圈。", demo: { alg: A("oll", "oll-22"), mask: "yellow" }, focus: [[0, 2, 0], [0, 2, 2]], notes: ["右层往上", "顶层转半圈", "右层半圈", "顶层往右", "右层半圈", "顶层往右", "右层半圈", "顶层转半圈", "右层往上"], done: "没有黄角的只有这两种。" },
    { kind: "turn", title: "两个黄角在前排", text: "另外两个黄色都朝背面。右层半圈开头，中间底层转过去再转回来。", demo: { alg: A("oll", "oll-23"), mask: "yellow" }, focus: [[0, 2, 2], [2, 2, 2]], notes: ["右层转半圈", "底层逆时针", "右层往上", "顶层转半圈", "右层往下", "底层转回来", "右层往上", "顶层转半圈", "右层往上"], done: "两个黄角的一共三种，这是第一种。" },
    { kind: "turn", title: "两个黄角在右边", text: "左边两个角的黄色，一个朝前，一个朝后。`r` 是右边两层一起转。", demo: { alg: A("oll", "oll-24"), mask: "yellow" }, focus: [[2, 2, 0], [2, 2, 2]], notes: ["右边两层往上", "顶层往左", "右层往下", "顶层往右", "右边两层往下", "前层顺时针", "右层往上", "前层逆时针"], done: "第一步和第五步转两层，别的都是一层。" },
    { kind: "turn", title: "两个黄角在对角", text: "黄角在左前和右后，右前角的黄色朝着你。就是上一条的公式，把最后一步挪到最前面。", demo: { alg: A("oll", "oll-25"), mask: "yellow" }, focus: [[0, 2, 2], [2, 2, 0]], notes: ["前层逆时针", "右边两层往上", "顶层往左", "右层往下", "顶层往右", "右边两层往下", "前层顺时针", "右层往上"], done: "七种都见过了。不用一天背完，先认得样子。" },
    { kind: "quiz", title: "鱼头该放在哪？", text: "只有 1 个黄角，现在在左前方，右前角的黄色朝着你。", demo: { alg: S, mask: "yellow" }, focus: [[0, 2, 2], [2, 2, 2]], options: [
      { text: "就放这里，用老公式", alg: S, why: "对。鱼头在左前，旁边的黄色朝着你，就是老公式。" },
      { text: "用倒过来的那条", alg: A("oll", "oll-26"), why: "倒过来的那条，鱼头要在右后方，左前角的黄色朝着你。" },
    ], answer: 0 },
    { kind: "practice", title: "自己做三次", text: "", demo: solved, rounds: [caseRound("oll", "two-line", "two-angle"), caseRound("oll", "two-line", "two-angle", "two-dot"), caseRound("oll", "oll-26", "oll-27")] },
  ],

  "cfop/pll": [
    { kind: "show", title: "归位也只要两条", text: "顶面全黄以后，先换角，再换棱。换角有两条，换棱有四条，每次各用一条。", demo: { alg: "", base: undo(UA) } },
    { kind: "show", title: "先找眼睛，放在左面", text: "看每一面顶上那排的两个角，颜色相同就是一双眼睛。以前放背面，这条公式要放在左面。", demo: { alg: "", base: undo(A("pll", "pll-T")) }, focus: LEFT_EYES },
    { kind: "turn", title: "有眼睛，前一半", text: "开头就是右手公式，后面右层往下，前层，右层半圈。", demo: { alg: T1, base: undo(T2) }, notes: ["右层往上", "顶层往左", "右层往下", "顶层往右", "右层再往下", "前层顺时针", "右层转半圈"], done: "看着乱了，没关系，后一半会回来。" },
    { kind: "turn", title: "有眼睛，后一半", text: "顶层往右，右层往下，顶层再往右，然后右层上去，收尾。", demo: { alg: T2 }, notes: ["顶层往右", "右层往下", "顶层往右", "右层往上", "顶层往左", "右层往下", "前层逆时针"], done: "右边两个角换好了。" },
    { kind: "turn", title: "有眼睛，连起来做", text: "眼睛已经在左面了。一共十四步，分两半记。", demo: { alg: A("pll", "two-T") }, focus: LEFT_EYES, notes: ["上", "左", "下", "右", "再往下", "前", "右层半圈", "顶层往右", "下", "右", "上", "左", "下", "前层关上"], done: "这条公式速拧选手也天天用。" },
    { kind: "turn", title: "没有眼睛，前一半", text: "四面都没有眼睛，随便拿。前一半从前层打开，到前层关上。", demo: { alg: Y1, base: undo(Y2) }, notes: ["前层顺时针，打开", "右层往上", "顶层往右", "右层往下", "顶层往右", "右层往上", "顶层往左", "右层往下", "前层逆时针，关上"], done: "一开一关，中间右层上下两回。" },
    { kind: "turn", title: "没有眼睛，后一半", text: "先是右手公式，然后右层往下，前层，右层往上，前层转回来。", demo: { alg: Y2 }, notes: ["右层往上", "顶层往左", "右层往下", "顶层往右", "右层再往下", "前层顺时针", "右层往上", "前层逆时针"], done: "对角的两个角换好了。换角就这两条。" },
    { kind: "quiz", title: "该用哪一条换角？", text: "正在闪的两个角，朝左的颜色一样，都是红色。", demo: { alg: A("pll", "two-T") }, focus: LEFT_EYES, options: [
      { text: "有眼睛的那条", alg: A("pll", "two-T"), why: "对。有眼睛，放在左面，用十四步的那条。" },
      { text: "没有眼睛的那条", alg: A("pll", "two-Y"), why: "左面明明有一双眼睛。用错了，还要再换一次角。" },
    ], answer: 0 },
    { kind: "turn", title: "新记号：`M`", text: "`M` 是左右之间的中层，往下拨。`M'` 往上推。换棱的公式都用它。", demo: { alg: "M M'", fromSolved: true }, notes: ["中层往下拨", "中层往上推，转回来"], done: "实物上，用手指从背面往下拨中层，就是 `M'`。" },
    { kind: "turn", title: "三条棱轮换，去右面", text: "拼好的一面放背面。前面中间那块是橙色，和右面两角一样，该去右面。顶层都往左转。", demo: { alg: UA }, focus: BACK_ROW, notes: ["中层半圈", "顶层往左", "中层往下", "顶层转半圈", "中层往上", "顶层往左", "中层半圈"], done: "三条棱各自回家，复原了。" },
    { kind: "turn", title: "三条棱轮换，去左面", text: "这次前面中间那块是红色，该去左面。公式一样，只有顶层改成往右转。", demo: { alg: UB }, focus: BACK_ROW, notes: ["中层半圈", "顶层往右", "中层往下", "顶层转半圈", "中层往上", "顶层往右", "中层半圈"], done: "去右面顶层往左，去左面顶层往右。" },
    { kind: "turn", title: "没有拼好的面：都和对面换", text: "前面中间那块是蓝色，要去背面。四条棱都和对面换。全是半圈，只有顶层两次往左。", demo: { alg: H }, focus: [[1, 2, 2]], notes: ["中层半圈", "顶层往左", "中层半圈", "顶层转半圈", "中层半圈", "顶层往左", "中层半圈"], done: "左右对称，是最好记的一条。" },
    { kind: "turn", title: "没有拼好的面：都和旁边换", text: "前面中间那块，颜色和左面两角一样，要和左面换。没对上就先转顶层。", demo: { alg: Z }, focus: [[1, 2, 2], [0, 2, 1]], notes: ["中层往上", "顶层往左", "中层半圈", "顶层往左", "中层半圈", "顶层往左", "中层往上", "顶层转半圈", "中层半圈"], done: "六条都见过了，任何顶层都能两步归位。" },
    { kind: "quiz", title: "前面那块该去哪？", text: "背面已经拼好。看前面顶上那排：两个角是绿色，中间是红色，红色在左面。", demo: { alg: UB }, focus: FRONT_ROW, options: [
      { text: "去右面，顶层往左转", alg: UA, why: "方向反了，做完还差一遍。" },
      { text: "去左面，顶层往右转", alg: UB, why: "对。红色在左面，就用顶层往右的那条。" },
    ], answer: 1 },
    { kind: "practice", title: "自己归位三次", text: "", demo: solved, rounds: [caseRound("pll", "two-T"), caseRound("pll", "pll-Ua", "pll-Ub"), caseRound("pll", "pll-Ua", "pll-Ub", "pll-H")] },
  ],
};

export const GUIDES: Record<string, GuideStep[]> = { ...BASICS_AND_3, ...CUBE2, ...CUBE4, ...CUBE5, ...CFOP };
/** 这一课用几阶的魔方 */
export const guideOrder = (id: string) => (id.startsWith("2x2") ? 2 : id.startsWith("4x4") ? 4 : id.startsWith("5x5") ? 5 : 3);
