import { useEffect, useRef, useState } from "preact/hooks";
import type { CubeState } from "../core/cube";
import { i18n } from "../i18n";
import { t } from "../i18n/t";
import { stickers } from "../stage/palette";
import { ISO_SHELL, isoCells } from "./diagram";
import { ShareButton } from "./share";
import { formatDate } from "./text";

/** 成绩图上的内容，文字都已经是当前语言 */
export interface Card {
  title: string;
  /** 最大的那个数字 */
  big: string;
  facts: string[];
  cube: CubeState;
  /** 朋友打开的链接，也是二维码的内容 */
  url: string;
  text: string;
  invite: string;
  dare: string;
}

const W = 1080, H = 1440, EDGE = 84;
const PLASTIC = "#16181d", INK = "#f0f3f8", SOFT = "#a9b3c4";
const DISPLAY = `"ZCOOL QingKe HuangYou", "PingFang SC", "Microsoft YaHei", sans-serif`;
const BODY = `"Rubik Variable", "PingFang SC", "HarmonyOS Sans SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif`;

async function draw(card: Card): Promise<HTMLCanvasElement> {
  const { qrCells } = await import("../core/qr");
  const name = t("拧一下"), date = formatDate(new Date(), { year: "numeric", month: "long", day: "numeric" });
  // 字体按用到的字分片下载，没下完就画会变成系统字体。下载失败也照样出图
  await Promise.all([
    document.fonts.load(`400 90px ${DISPLAY}`, name + card.title),
    ...[500, 600, 700].map((w) => document.fonts.load(`${w} 40px ${BODY}`, `0123456789:.${card.big}${card.facts.join("")}`)),
  ]).catch(() => {});

  const canvas = document.createElement("canvas"), g = canvas.getContext("2d")!;
  canvas.width = W;
  canvas.height = H;
  const box = (x: number, y: number, w: number, h: number, r: number, fill: string) => {
    g.fillStyle = fill;
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fill();
  };
  /** 太长就缩小字号，返回占的宽度 */
  const write = (text: string, x: number, y: number, weight: number, size: number, color: string, { font = BODY, room = W - EDGE * 2, align = "left" as CanvasTextAlign } = {}) => {
    g.textAlign = align;
    g.fillStyle = color;
    do g.font = `${weight} ${size}px ${font}`; while (g.measureText(text).width > room && (size -= 2) > 20);
    g.fillText(text, x, y);
    return g.measureText(text).width;
  };

  // 背景是塑料方块铺成的地面，和网站的场景一致
  g.fillStyle = "#0f1218";
  g.fillRect(0, 0, W, H);
  for (let r = 0; r < 8; r++) for (let c = 0; c < 6; c++) box(c * 180 + 5, r * 180 + 5, 170, 170, 26, "#151922");

  // 标志和日期
  g.save();
  g.translate(EDGE, 76);
  g.scale(1.9, 1.9);
  box(2, 21, 36, 17, 4, "#05070a");
  box(5, 24, 14, 11, 2.5, stickers.hex[4]);
  box(21, 24, 14, 11, 2.5, stickers.hex[4]);
  g.translate(20, 12); g.rotate((-14 * Math.PI) / 180); g.translate(-20, -12);
  box(2, 3, 36, 17, 4, "#05070a");
  box(5, 6, 14, 11, 2.5, stickers.hex[3]);
  box(21, 6, 14, 11, 2.5, stickers.hex[2]);
  g.restore();
  write(name, EDGE + 98, 138, 400, 58, INK, { font: DISPLAY });
  write(date, W - EDGE, 132, 500, 32, SOFT, { align: "right", room: 420 });

  // 魔方
  const size = 6.3, path = (points: number[][]) => {
    g.beginPath();
    points.forEach(([x, y], i) => g[i ? "lineTo" : "moveTo"](W / 2 + (x - 42.5) * size, 200 + y * size));
    g.closePath();
  };
  g.lineJoin = "round";
  g.fillStyle = g.strokeStyle = "#05070a";
  g.lineWidth = 4 * size;
  path(ISO_SHELL);
  g.fill();
  g.stroke();
  // 描一圈同色的边，贴纸的角就是圆的
  g.lineWidth = 12 / Math.sqrt(card.cube.n);
  for (const c of isoCells(card.cube)) {
    g.fillStyle = g.strokeStyle = stickers.hex[c.color];
    path(c.points);
    g.fill();
    g.stroke();
  }

  // 成绩
  write(card.title, EDGE, 856, 400, 64, INK, { font: DISPLAY });
  write(card.big, EDGE - 6, 1016, 700, 168, INK);
  write(card.facts.join("   "), EDGE, 1086, 500, 40, SOFT);

  // 邀请：白底上放二维码，任何手机都扫得出来
  box(EDGE - 24, 1136, W - EDGE * 2 + 48, 248, 36, "#fff");
  const cells = qrCells(card.url), side = 208, left = W - EDGE + 4 - side, top = 1156;
  if (cells) {
    const unit = Math.floor(side / cells.length), pad = (side - unit * cells.length) / 2;
    g.fillStyle = "#000";
    cells.forEach((row, r) => row.forEach((on, c) => { if (on) g.fillRect(Math.round(left + pad) + c * unit, Math.round(top + pad) + r * unit, unit, unit); }));
  }
  const room = (cells ? left : W - EDGE) - EDGE - 40;
  write(cells ? card.invite : t("来拧一下"), EDGE + 16, 1238, 600, 46, PLASTIC, { room });
  write(cells ? card.dare : t("打开网页就能拧"), EDGE + 16, 1292, 500, 34, "#4a5364", { room });
  write(location.host + location.pathname.replace(/\/$/, ""), EDGE + 16, 1344, 500, 28, "#4a5364", { room });
  return canvas;
}

/** 成绩图：先看一眼，再保存或发出去 */
function CardDialog({ card, onClose }: { card: Card; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [image, setImage] = useState<{ src: string; file: File } | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => { dialog.current?.showModal(); }, []);
  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const canvas = await draw(card);
        const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/png"));
        if (!blob) throw new Error("toBlob");
        // 图片用 data 地址，微信里才能长按保存
        if (live) setImage({ src: canvas.toDataURL("image/png"), file: new File([blob], "twist.png", { type: "image/png" }) });
      } catch { if (live) setFailed(true); }
    })();
    return () => { live = false; };
  }, [i18n.lang, stickers.clear]);
  const phone = matchMedia("(pointer: coarse)").matches;
  const canSend = !!image && phone && !!navigator.canShare?.({ files: [image.file] });
  const send = async () => {
    try { await navigator.share({ files: [image!.file], text: `${card.text} ${card.url}` }); } catch { /* 自己取消了，图还在眼前 */ }
  };
  const alt = [card.title, card.big, ...card.facts].join(", ");
  return (
    <dialog class="card-dialog" ref={dialog} aria-label={t("成绩图")} onClose={onClose} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
      <div class="card-body">
        {image ? <img src={image.src} width={W} height={H} alt={alt} /> : <p class="card-wait" role="status">{failed ? t("图没画出来，关掉再试一次。") : t("正在画图……")}</p>}
        {image && phone && <p class="note">{t("长按图片也能保存。")}</p>}
        <div class="row">
          {canSend && <button type="button" class="button" onClick={() => void send()}>{t("发给朋友")}</button>}
          {image && <a class={canSend ? "button quiet" : "button"} href={image.src} download="twist.png">{t("保存图片")}</a>}
          {!canSend && <ShareButton url={card.url} text={card.text} label={t("复制链接")} />}
          <button type="button" class="button quiet" onClick={() => dialog.current?.close()}>{t("关闭")}</button>
        </div>
      </div>
    </dialog>
  );
}

export function CardButton({ card }: { card: Card }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" class="button quiet" onClick={() => setOpen(true)}>{t("成绩图")}</button>
      {open && <CardDialog card={card} onClose={() => setOpen(false)} />}
    </>
  );
}
