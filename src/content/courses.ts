import type { MaskName } from "../core/masks";
import { ALG } from "../core/coach";
import { ALG_5 } from "../core/coach5";

/**
 * 课程内容。写法约定：
 * - 正文里用反引号包住记号，例如 `R U R'`，界面会排成公式样式。
 * - 演示默认从“公式执行前”的状态开始、播完正好完成，起始状态由公式倒推，不用手写。
 */
export interface Demo {
  order: number;
  alg: string;
  /** 演示结束时在复原状态上额外多做的步骤，例如“小花” */
  base?: string;
  /** 起始朝向，默认黄色朝上 */
  hold?: string;
  /** 从复原状态开始演示，用来认识单个动作 */
  fromSolved?: boolean;
  mask?: MaskName;
}
export interface Case { name: string; text: string; demo: Demo }
export type Block =
  | { type: "text"; text: string }
  | { type: "tip"; text: string }
  | { type: "steps"; items: string[] }
  | { type: "cases"; items: Case[] }
  | { type: "algs"; set: "oll" | "pll" | "f2l"; ids: string[] };

export interface Lesson { id: string; title: string; goal: string; blocks: Block[] }
export interface Course { id: string; name: string; order: number; intro: string; lessons: Lesson[] }

const text = (t: string): Block => ({ type: "text", text: t });
const tip = (t: string): Block => ({ type: "tip", text: t });
const steps = (...items: string[]): Block => ({ type: "steps", items });
const cases = (...items: Case[]): Block => ({ type: "cases", items });
const c3 = (name: string, body: string, alg: string, mask?: MaskName, extra: Partial<Demo> = {}): Case =>
  ({ name, text: body, demo: { order: 3, alg, mask, ...extra } });
const cn = (order: number, name: string, body: string, alg: string, mask?: MaskName, extra: Partial<Demo> = {}): Case =>
  ({ name, text: body, demo: { order, alg, mask, ...extra } });

const FLOWER = "F2 R2 B2 L2";
const YC = ALG.yellowCross;
const T = ALG.trigger;

const basics: Course = {
  id: "basics", name: "入门", order: 3,
  intro: "先认识魔方和记号，大约十分钟。后面所有课程都会用到。",
  lessons: [
    {
      id: "basics/pieces", title: "魔方由什么组成", goal: "分清中心块、棱块、角块，知道要拼的是“块”而不是“颜色”。",
      blocks: [
        text("三阶魔方外面有 26 个小块，分成三种。复原魔方，就是把每个小块送回它自己的位置。"),
        cases(
          c3("中心块，6 个，一种颜色", "外层怎么转，中心之间的相对位置都不会变。所以中心是什么颜色，这一面最后就是什么颜色。", "R U F' L2 D B'", "centers"),
          c3("棱块，12 个，两种颜色", "在两个面的交界处。演示里只点亮带白色的四个，后面会最先拼它们。", "R U F' L2 D B'", "whiteEdges"),
          c3("角块，8 个，三种颜色", "在顶点上。角块永远只会去角的位置，不会变成棱。", "R U F' L2 D B'", "whiteCorners"),
        ),
        tip("标准配色里，白对黄、红对橙、蓝对绿。看到白色在上，就知道黄色在下面。"),
      ],
    },
    {
      id: "basics/notation", title: "看懂公式记号", goal: "看到 `R U' F2` 能马上做出来。",
      blocks: [
        text("每个字母代表一层。单独一个字母，表示面对着那一面时顺时针转 90°。"),
        cases(
          c3("六个外层", "`R` 右、`L` 左、`U` 上、`D` 下、`F` 前、`B` 后。点公式里的每一格可以逐步看。", "R L U D F B", undefined, { fromSolved: true }),
          c3("撇号和数字 2", "`R'` 是逆时针 90°，`R2` 是转半圈。这里转完会回到原样。", "R R' R2 R2", undefined, { fromSolved: true }),
          c3("小写字母", "`r` 表示右边两层一起转，高阶里也写作 `Rw`。", "r r' f f'", undefined, { fromSolved: true }),
          c3("中间层", "`M` 在左右之间，跟左层同方向。`E` 跟底层，`S` 跟前层。", "M M' E E' S S'", undefined, { fromSolved: true }),
          c3("整体转动", "`x` `y` `z` 是把整个魔方翻个方向，相当于换个拿法，分别跟随 `R` `U` `F` 的方向。", "x x' y y' z z'", undefined, { fromSolved: true }),
        ),
        tip("最容易错的是 `L`、`D`、`B`。它们的顺时针，是把那一面转到你眼前时的顺时针，所以从正面看方向是反的。"),
      ],
    },
    {
      id: "basics/trigger", title: "右手公式", goal: "不看提示，连续做六遍 `R U R' U'`。",
      blocks: [
        text("`R U R' U'` 是最重要的四步，后面的底角、黄色十字和很多高级公式里都有它。连续做六遍，魔方会回到开始的样子。"),
        cases(
          c3("右手公式，连做六遍", "右手转 `R`，食指拨 `U`。先慢后快，直到不用想。", Array(6).fill(T).join(" "), undefined, { fromSolved: true }),
          c3("左手公式，连做六遍", "左右镜像：左手转 `L'`，左手食指拨 `U'`。", Array(6).fill("L' U' L U").join(" "), undefined, { fromSolved: true }),
        ),
        tip("手指分工：拇指在前、无名指和中指在后夹住右层，食指负责拨顶层。尽量不要整只手松开重抓。"),
      ],
    },
  ],
};

const topCornerRule = steps(
  "数一数顶面有几个角的黄色朝上。",
  "只有 1 个：把它转到左前方。",
  "1 个都没有：转动顶层，直到左前角的黄色朝向左面。",
  "有 2 个：转动顶层，直到左前角的黄色朝向前面。",
  `做一遍 \`${ALG.sune}\`，再从第一步重新观察。最多三遍就会全黄。`,
);

const cube2: Course = {
  id: "2x2", name: "二阶", order: 2,
  intro: "二阶只有 8 个角块，等于去掉棱和中心的三阶。会了它，三阶的角块部分就会了一半。",
  lessons: [
    {
      id: "2x2/first-layer", title: "拼好白色底层", goal: "底面全白，而且侧面相邻的颜色也两两相同。",
      blocks: [
        text("二阶没有中心，所以先挑任意一个带白色的角当基准，把它的白色朝下放好。另外三个白角都以它为准。"),
        steps(
          "在顶层找一个带白色的角。",
          "看它另外两种颜色，判断它该去底层哪个位置。",
          "转动顶层，让它停在目标位置的正上方，再把整个魔方转到这个位置在右前方。",
          `重复 \`${T}\`，直到这个角放好。`,
        ),
        cases(
          cn(2, "白色朝右，做 1 遍", "最顺手的情况。", T, "firstLayer"),
          cn(2, "白色朝上，做 3 遍", "多做两遍就好，不用记新公式。", Array(3).fill(T).join(" "), "firstLayer"),
          cn(2, "白色朝前，做 5 遍", `五遍也能到位。熟练后可以换成 \`U R U' R'\`，效果相同。`, Array(5).fill(T).join(" "), "firstLayer"),
        ),
        tip("只看底面全白是不够的。侧面颜色对不上，说明角的位置错了，后面会拼不下去。"),
      ],
    },
    {
      id: "2x2/yellow-face", title: "让顶面全黄", goal: "四个顶角的黄色都朝上，侧面颜色先不管。",
      blocks: [
        text("从这里开始底层朝下，不再移动。公式中途会暂时打乱底层，做完就会回来。"),
        topCornerRule,
        cases(
          cn(2, "一个黄角", "黄角在左前方，做一遍就全黄。如果做完还剩一个黄角，照规则再来一遍。", ALG.sune, "yellow"),
        ),
      ],
    },
    {
      id: "2x2/top-corners", title: "给顶层角块换位", goal: "二阶复原。",
      blocks: [
        steps(
          "看四个侧面，顶层有没有两个角在同一面上颜色相同，它们像一双眼睛。",
          "有眼睛：把眼睛放到背面。没有眼睛：随便选一面。",
          `做 \`${ALG.corners}\`。`,
          "没有眼睛的情况，做完会出现眼睛，再做一遍。",
          "最后转动顶层对齐颜色。",
        ),
        cases(cn(2, "眼睛在背面", "公式会轮换另外三个角。", ALG.corners)),
        tip("这条公式长一点，可以拆成三段记：`R' F R' B2`，`R F' R' B2`，`R2`。"),
      ],
    },
  ],
};

const cube3: Course = {
  id: "3x3", name: "三阶", order: 3,
  intro: "层先法，一层一层往上拼。一共八步，要记七条公式，其中两条互为镜像。第一次独立复原通常要花几个晚上。",
  lessons: [
    {
      id: "3x3/daisy", title: "拼一朵小花", goal: "四块白棱围着黄色中心，白色全部朝上。",
      blocks: [
        text("黄色中心朝上拿好。这一步不用公式，把带白色的棱一块块送到顶面就行，侧面颜色先不管。"),
        cases(
          c3("白棱在中层", "白色朝前、棱在右前方时，转 `R` 就能上去。在别的位置，转它旁边那一面。", "R", "whiteEdges", { base: FLOWER }),
          c3("白棱在底层，白色朝下", "把所在的那一面转半圈。", "F2", "whiteEdges", { base: FLOWER }),
          c3("白棱在顶层，但白色朝前", "先用 `F` 把它带到中层，再按第一种情况送上去。中间的 `U'` 是为了让出空位。", "F U' R U", "whiteEdges", { base: FLOWER }),
        ),
        tip("送上去之前看一眼目标位置。如果那里已经有花瓣，先转 `U` 把花瓣挪开。"),
      ],
    },
    {
      id: "3x3/cross", title: "翻成白色十字", goal: "底面出现白色十字，十字的侧面颜色和四周中心一致。",
      blocks: [
        text("花瓣的侧面还有一种颜色。转动顶层，让这个颜色和正下方的侧面中心相同，再把那一面转半圈，白色就去了底面。四瓣各做一次。"),
        cases(
          c3("颜色已经对上", "直接转半圈。", "F2", "whiteEdges"),
          c3("颜色还没对上", "先转顶层找到同色中心，再转半圈。", "U F2", "whiteEdges"),
          c3("从小花到十字", "四瓣依次放下去。", "L2 B2 R2 F2", "whiteEdges"),
        ),
        tip("跳过对颜色这一步，也能得到白十字，但它是错的，后面的角和棱都会装不进去。"),
      ],
    },
    {
      id: "3x3/corners", title: "放好底层角块", goal: "白色底层完整，侧面底部一圈颜色对齐，每一面都有一个倒 T 形。",
      blocks: [
        steps(
          "在顶层找一个带白色的角，看它另外两种颜色。",
          "把它转到这两种颜色的中心之间，正好在目标位置上方。",
          "换个拿法，让这个位置在右前方。",
          `重复 \`${T}\`，直到角块归位、白色朝下。`,
        ),
        cases(
          c3("白色朝右，做 1 遍", "最快的一种。", T, "firstLayer"),
          c3("白色朝上，做 3 遍", "别中途停下，数清楚遍数。", Array(3).fill(T).join(" "), "firstLayer"),
          c3("白色朝前，做 5 遍", "熟练后换成 `U R U' R'`，效果相同。", Array(5).fill(T).join(" "), "firstLayer"),
        ),
        tip("顶层没有白角，底层却没拼好？说明有角卡在错误的位置。把它放到右前方，做一遍右手公式，它就会到顶层来。"),
      ],
    },
    {
      id: "3x3/middle", title: "插入中层棱块", goal: "下面两层全部完成。",
      blocks: [
        steps(
          "在顶层找一块不带黄色的棱。",
          "转动顶层，让它侧面的颜色和正面中心相同，连成一条竖线。",
          "看它顶面的颜色：和右边中心相同就往右插，和左边中心相同就往左插。",
        ),
        cases(
          c3("往右插", "先向左躲开，再用右手把角带出来，最后一起放回去。", ALG.midRight, "twoLayers"),
          c3("往左插", "往右插的镜像。", ALG.midLeft, "twoLayers"),
        ),
        tip("顶层的棱都带黄色，但中层还没好？有棱插反了。把它放到右前方，做一遍往右插的公式，把它换到顶层再重来。"),
      ],
    },
    {
      id: "3x3/yellow-cross", title: "拼出黄色十字", goal: "顶面四条棱都是黄色朝上，侧面颜色先不管。",
      blocks: [
        text(`只看顶面的黄色棱块，忽略角块。三种情况用同一条公式：\`${YC}\`。`),
        cases(
          c3("一字", "横着放，做一遍。", YC, "yellowEdges"),
          c3("拐角", "两块黄棱放在后面和左面，做一遍变成一字，再做一遍变成十字。", `${YC} ${YC}`, "yellowEdges"),
          c3("只有一个点", "先做一遍，会出现拐角。转 `U2` 把拐角放到后面和左面，再做两遍。", `${YC} U2 ${YC} ${YC}`, "yellowEdges"),
        ),
        tip(`公式里藏着右手公式：\`F\`，然后 \`${T}\`，最后 \`F'\`。`),
      ],
    },
    {
      id: "3x3/yellow-face", title: "让顶面全黄", goal: "顶面九格都是黄色。",
      blocks: [
        topCornerRule,
        cases(
          c3("小鱼，做一遍", "一个黄角在左前方，右前角的黄色朝前。做一遍就全黄。", ALG.sune, "yellow"),
          c3("另一种小鱼，做两遍", "一样把黄角放在左前方。做一遍之后还是小鱼，转好位置再做一遍。", `${ALG.sune} U2 ${ALG.sune}`, "yellow"),
        ),
        tip("这条公式叫 Sune，是最值得练熟的一条，进阶以后还会一直用。"),
      ],
    },
    {
      id: "3x3/top-corners", title: "给顶层角块换位", goal: "四个顶角都回到自己的位置。",
      blocks: [
        steps(
          "看四个侧面，顶层左右两个角有没有颜色相同的，它们像一双眼睛。",
          "有眼睛：把眼睛放到背面。没有眼睛：随便选一面。",
          `做 \`${ALG.corners}\`。`,
          "如果一开始没有眼睛，做完就会出现，再做一遍。",
        ),
        cases(c3("眼睛在背面", "公式会轮换另外三个角，黄色仍然朝上。", ALG.corners)),
        tip("做完后转动顶层，四个角应该能同时和侧面中心对上。"),
      ],
    },
    {
      id: "3x3/top-edges", title: "给顶层棱块换位", goal: "魔方复原。",
      blocks: [
        steps(
          "找一找有没有已经整面拼好的侧面。",
          "有：把它放到背面。没有：任选一面，做一遍下面的公式，它就会出现。",
          `做 \`${ALG.edges}\`，另外三块棱会轮换一次。`,
          "没有全部归位就再做一遍，最后转动顶层对齐。",
        ),
        cases(
          c3("轮换一次", "拼好的侧面在背面，做一遍完成。", ALG.edges),
          c3("轮换两次", "方向相反时，同一条公式做两遍。", `${ALG.edges} ${ALG.edges}`),
        ),
        tip("复原了！去练习里打乱一次，打开“教我复原”，跟着完整走一遍。卡住时，教练会告诉你现在是哪一步。"),
      ],
    },
  ],
};

const cfop: Course = {
  id: "cfop", name: "三阶提速", order: 3,
  intro: "能稳定复原三阶之后再来。CFOP 是目前最流行的速拧方法，可以一块一块地替换你已经会的步骤。",
  lessons: [
    {
      id: "cfop/overview", title: "从层先法过渡", goal: "知道先学什么能提速最多。",
      blocks: [
        text("CFOP 分四段：底面十字、前两层、顶面同色、顶层归位。你已经会的层先法和它顺序相同，只是把几个小步合并成一步。"),
        steps(
          "跳过小花，直接在底面拼白十字。目标是不超过八步，拼之前先想好。",
          "把底角和中层棱配成对，一起放进去。这一步省的时间最多。",
          "顶层先用两步法：十条左右的公式就能覆盖所有情况。",
          "再慢慢补齐 57 条 OLL 和 21 条 PLL。",
        ),
        tip("提速的关键往往不是转得更快，而是停顿更少。放慢手速，在转的时候就去找下一步要用的块。"),
      ],
    },
    {
      id: "cfop/f2l", title: "前两层：角棱一起放", goal: "不背公式也能把一对角和棱送进槽位。",
      blocks: [
        text("所有情况都是同一个思路：先让角和棱在顶层配对或者错开，再用三步放进去。下面这些情况都以右前方的槽位为准。"),
        { type: "algs", set: "f2l", ids: ["f2l-3", "f2l-4", "f2l-1", "f2l-2", "f2l-8", "f2l-10", "f2l-6", "f2l-12"] },
        tip("别死记。一步步看演示，留意角和棱是怎么碰到一起的，理解以后自己就能推出来。"),
      ],
    },
    {
      id: "cfop/oll", title: "两步完成顶面", goal: "先做十字，再翻角，最多两条公式。",
      blocks: [
        text("第一步做出黄色十字。一字用第一条，拐角用第二条，只有一个点用第三条。"),
        { type: "algs", set: "oll", ids: ["oll-45", "oll-44", "oll-2"] },
        text("第二步，十字已经有了，角块一共七种情况。"),
        { type: "algs", set: "oll", ids: ["oll-27", "oll-26", "oll-21", "oll-22", "oll-23", "oll-24", "oll-25"] },
      ],
    },
    {
      id: "cfop/pll", title: "两步完成归位", goal: "先换角，再换棱，六条公式。",
      blocks: [
        text("先看角。有一双眼睛时，把它放在左边用 T。没有眼睛时用 Y。"),
        { type: "algs", set: "pll", ids: ["pll-T", "pll-Y"] },
        text("角都对了，再看棱。有一面拼好就放到背面，用 Ua 或 Ub。没有就是 H 或 Z。"),
        { type: "algs", set: "pll", ids: ["pll-Ua", "pll-Ub", "pll-H", "pll-Z"] },
      ],
    },
  ],
};

const cube4: Course = {
  id: "4x4", name: "四阶", order: 4,
  intro: "用降阶法：先拼中心，再把棱两两配对，四阶就变成了你会的三阶。需要先学会三阶。",
  lessons: [
    {
      id: "4x4/centers", title: "拼好六个中心", goal: "每一面中间的 2×2 是同一种颜色，并且六面颜色的位置正确。",
      blocks: [
        text("四阶没有固定的中心块，每面中间是四个可以移动的小块，所以颜色排布要自己记：白对黄、红对橙、蓝对绿。白色朝下、绿色朝前时，右面是橙色。"),
        steps(
          "先拼白色：把两个白块配成一条，再把两条并到一起。",
          "接着拼对面的黄色。",
          "剩下四面依次拼。每放一面都核对一下配色顺序。",
          "最后两面一起完成，用下面的“送上去、转开、收回来”。",
        ),
        cases(
          cn(4, "交换两条中心", "`Rw` 把前面的一条送到顶面，`U2` 换成另一条，`Rw'` 收回来。其他中心不受影响。", "Rw U2 Rw'", "centers"),
          cn(4, "只换一块", "把 `U2` 换成 `U`，就只换过去一块，其他中心不受影响。", "Rw U Rw'", "centers"),
        ),
        tip("红橙或蓝绿放反了，到最后才会发现拼不回去。拼第三面的时候就先核对。"),
      ],
    },
    {
      id: "4x4/edges", title: "棱块两两配对", goal: "12 组棱都配好，每组两块颜色相同。",
      blocks: [
        text("现在只许外层随便转。要动内层时，动完必须转回来，中心才不会散。"),
        steps(
          "找到颜色相同的两块棱，把它们都转到前层。",
          "调整到一块在左前、一块在右前，而且高度相同。",
          "做下面的公式，左右两侧会同时配好。",
          "把配好的棱转到顶层或底层存放，再找下一对。",
        ),
        cases(
          cn(4, "配对", "`Uw'` 让上下错开，中间把右前方这组翻个面，`Uw` 转回来时同色的就并到一起。", "Uw' R U R' F R' F' R Uw", "centersEdges"),
          cn(4, "高度不一样", "先把右边这组棱翻个面，只用外层，再做配对。", "R U R' F R' F' R", "centersEdges"),
        ),
        tip("中间那段 `R U R' F R' F' R` 的作用是把右前方这组棱翻面，记住它就记住了整条公式。"),
      ],
    },
    {
      id: "4x4/reduce", title: "当成三阶来拧", goal: "用三阶的方法完成其余部分。",
      blocks: [
        text("把中间的 2×2 看成一个中心，把一组棱看成一个棱块，之后只转外层，步骤和三阶完全一样。"),
        cases(
          cn(4, "四阶上的黄色十字", "和三阶同一条公式。", YC, "yellow"),
          cn(4, "四阶上的 Sune", "也和三阶一样。", ALG.sune, "yellow"),
        ),
        tip("可能会遇到三阶上不存在的情况，比如顶面只有一组棱是反的。这不是你拼错了，看下一课。"),
      ],
    },
    {
      id: "4x4/parity", title: "两种特殊情况", goal: "认得出来，并且能解决。",
      blocks: [
        text("四阶内层可以单独转，所以会出现三阶上不可能有的局面。每种大约一半的概率碰到。"),
        cases(
          cn(4, "顶面只有一组或三组黄棱", "拼黄色十字时发现。做完后，用普通的十字公式继续。这条公式会改动顶层角块，所以要在翻角之前用。", "Rw U2 x Rw U2 Rw U2 Rw' U2 Lw U2 Rw' U2 Rw U2 Rw' U2 Rw'"),
          cn(4, "最后只剩两组棱要对调", "其他全好了，只有顶层前后两组棱互换。`2R2` 只转从右数第二层，最后把顶层转正。", "2R2 U2 2R2 Uw2 2R2 Uw2 U2"),
        ),
        tip("第一条很长，分段练：每两步之间都是 `U2`，只需要记住内层依次怎么转。"),
      ],
    },
  ],
};

const cube5: Course = {
  id: "5x5", name: "五阶", order: 5,
  intro: "仍然是降阶法。五阶有固定的中心，不用担心配色放反，但每组棱变成了三块。",
  lessons: [
    {
      id: "5x5/centers", title: "拼好 3×3 中心", goal: "每一面中间九格同色。",
      blocks: [
        text("最中间的一块是固定的，它决定这一面的颜色。围绕它，先拼出三条 1×3 的长条，再并排放好。"),
        steps(
          "先做白色，再做对面的黄色。",
          "剩下四面，每次先拼包含固定中心的那一条，再补左右两条。",
          "最后两面只能互相交换，用下面的方法，不影响其他面。",
        ),
        cases(
          cn(5, "交换一整条", "把前面的一条送上去，转走，再收回来。", "Rw U2 Rw'", "centers"),
          cn(5, "交换斜角上的一块", "最后两面只差一块斜角时使用。", ALG_5.corner, "centers"),
          cn(5, "交换正边上的一块", "最后两面只差一块正边时使用。`3R` 只转正中间那一层。", ALG_5.side, "centers"),
        ),
        tip("中心块分两类：斜角上的和正边上的，它们不会互换位置。找块的时候先看清是哪一类。"),
      ],
    },
    {
      id: "5x5/edges", title: "三块一组配棱", goal: "12 组棱，每组三块颜色一致。",
      blocks: [
        text("以中间那块棱为准，把两侧的棱块配上去。方法和四阶相同：内层推过去，翻面，内层推回来。"),
        steps(
          "把中间棱块放在右前方，找到和它同色的一块侧棱，放到左前方偏上的位置。",
          "转 `Uw'`，侧棱会移到中间棱块的上面。颜色没对上，就先转回来，把右前方这组翻面再试。",
          "用 `R U R' F R' F' R` 翻面保护起来，再用 `Uw` 把内层转回来。",
          "每组重复两次，存到顶层或底层。",
        ),
        cases(cn(5, "推过去、翻面、推回来", "和四阶是同一条公式。", "Uw' R U R' F R' F' R Uw", "centersEdges")),
        tip("先完成前八组，存满顶层和底层，最后四组留在中间。这样找起来快得多。"),
      ],
    },
    {
      id: "5x5/parity", title: "最后一组棱反了", goal: "解决五阶唯一的特殊情况，然后按三阶完成。",
      blocks: [
        text("11 组都配好了，最后一组两侧的棱却是反的，中间是对的。把它放在顶层的前方，做下面的公式。之后五阶就是三阶，不会再有别的意外。"),
        cases(cn(5, "两侧翻色", "会改动顶层的其他块，但所有中心和已配好的棱组都保持完整。", "Rw2 B2 U2 Lw U2 Rw' U2 Rw U2 F2 Rw F2 Lw' B2 Rw2")),
        tip("奇数阶有固定中心，所以不会出现四阶那种“两组棱对调”。"),
      ],
    },
  ],
};

const cubeN: Course = {
  id: "nxn", name: "六阶以上", order: 6,
  intro: "没有新原理，只是数量更多。会了四阶和五阶，任何阶数都能拧。",
  lessons: [
    {
      id: "nxn/method", title: "通用流程", goal: "用同一套步骤应对任意阶数。",
      blocks: [
        steps(
          "拼中心：每面分成若干长条，一条一条并排。偶数阶记得核对配色。",
          "配棱：六阶每组 4 块，七阶每组 5 块。仍然是推过去、翻面、推回来，换不同的内层。",
          "只转外层，按三阶完成。",
        ),
        cases(
          cn(6, "六阶交换一条中心", "`3Rw` 表示右边三层一起转。先转三层再退回两层，就能只动一条。", "3Rw U2 3Rw'", "centers"),
          cn(7, "七阶交换一条中心", "换成不同的层数，就能处理不同位置的长条。", "Rw U2 Rw'", "centers"),
          cn(6, "六阶配棱", "先处理里面的一对，再处理外面的一对。", "3Uw' R U R' F R' F' R 3Uw", "centersEdges"),
        ),
        tip("高阶考验的是耐心。先固定一个找块的顺序，每次都按同样的顺序扫过各个面。"),
      ],
    },
    {
      id: "nxn/parity", title: "判断会不会有特殊情况", goal: "一眼看出该用哪条公式。",
      blocks: [
        text("记住两条规律就够了。棱组里对称的两块反了，任何四阶以上都可能出现，用几层一起转取决于反的是哪一对。两组棱整个对调，只在偶数阶出现。"),
        cases(
          cn(6, "外侧一对反了", "用两层一起转的版本。", "Rw2 B2 U2 Lw U2 Rw' U2 Rw U2 F2 Rw F2 Lw' B2 Rw2"),
          cn(6, "整组都反了", "把 `Rw` 换成 `3Rw`，其他完全一样。", "3Rw2 B2 U2 3Lw U2 3Rw' U2 3Rw U2 F2 3Rw F2 3Lw' B2 3Rw2"),
          cn(6, "两组棱对调", "`3Rw2 R2` 合起来，就是只转里面两层。", "3Rw2 R2 U2 3Rw2 R2 3Uw2 3Rw2 R2 3Uw2"),
        ),
      ],
    },
  ],
};

export const COURSES: Course[] = [basics, cube2, cube3, cfop, cube4, cube5, cubeN];
export const ALL_LESSONS = COURSES.flatMap((c) => c.lessons.map((lesson) => ({ course: c, lesson })));
