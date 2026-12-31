import { ALG } from "../core/coach";
import { invertAlg } from "../core/notation";
import type { Vec3 } from "../core/cube";
import type { Demo } from "./courses";
import type { TapTarget } from "./practice";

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
  /** 随机局面：把教练的第 stage 阶段做完，开始时还差 left 块 */
  | { type: "solve"; stage: number; left: number };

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

export const GUIDES: Record<string, GuideStep[]> = { ...BASICS_AND_3, ...CUBE2 };
