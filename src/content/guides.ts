import { ALG } from "../core/coach";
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
const MIXED = "R U F' L2 D B' R2 U'";

export const GUIDES: Record<string, GuideStep[]> = {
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
};
