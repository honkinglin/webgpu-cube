import { msg, t } from "../i18n/t";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { GUIDES } from "../content/guides";
import type { Slot } from "../content/algs";
import { SLOTS, type DrillSet } from "../content/drill";
import { CrossDrill } from "../stage/cross";
import { Daily } from "../stage/daily";
import { Drill } from "../stage/drill";
import { Duel } from "../stage/duel";
import { EXAM_ORDERS, Exam } from "../stage/exam";
import { Guide } from "../stage/guide";
import { PatternRun } from "../stage/pattern";
import { Player } from "../stage/player";
import { Scan } from "../stage/scan";
import { Session } from "../stage/session";
import { Stage } from "../stage/stage";
import { sound } from "../stage/sound";
import { TopRun } from "../stage/top";
import { useStore } from "../stage/store";
import { AlgsPanel } from "./algs";
import { LearnPanel } from "./learn";
import { CrossDeck, CrossPanel } from "./cross";
import { DailyPanel } from "./daily";
import { DrillDeck, DrillPanel } from "./drill";
import { DuelPanel } from "./duel";
import { ExamDeck, ExamPanel } from "./exam";
import { GuideDeck, GuidePanel } from "./guide";
import { Attract, Home } from "./home";
import { PatternDeck, PatternPanel } from "./pattern";
import { PlayDeck, PlayPanel } from "./play";
import { TopDeck, TopPanel } from "./top";
import { ScanDeck, ScanPanel } from "./scan";
import { PlayerDeck } from "./player";
import { RecordsPanel } from "./records";
import { Result } from "./result";
import { formatDate } from "./text";
import { i18n } from "../i18n";
import { stickers } from "../stage/palette";
import { theme } from "./theme";

const stage = new Stage();
const session = new Session();
const daily = new Daily();
const duel = new Duel();
const player = new Player();
const guide = new Guide();
const scan = new Scan();
const exam = new Exam();
const drill = new Drill();
const topRun = new TopRun(drill);
const cross = new CrossDrill();
const patterns = new PatternRun();
const attract = new Attract();

const VIEWS = ["play", "daily", "duel", "solve", "graduate", "learn", "algs", "drill", "patterns"] as const;
type View = "home" | (typeof VIEWS)[number];
function readRoute(): { view: View; rest: string } {
  const [, view, ...rest] = location.hash.split("/");
  return { view: VIEWS.find((v) => v === view) ?? "home", rest: rest.join("/") };
}

const NAV: [View, string, string][] = [["play", msg("练习"), "#/play"], ["learn", msg("教程"), "#/learn/basics/pieces"], ["algs", msg("公式"), "#/algs/f2l"]];

// 语言按钮始终用目标语言书写，这样看不懂当前语言的人也能找到
const LANG_ZH = "\u4e2d";
const LANG_SWITCH = { zh: "Switch to English", en: "\u5207\u6362\u5230\u4e2d\u6587" };

function Tools() {
  useStore(i18n);
  useStore(theme);
  useStore(sound);
  const dark = theme.current === "dark";
  return (
    <div class="head-tools tray">
      <button type="button" class="lang" lang={i18n.lang === "zh" ? "en" : "zh-CN"} title={LANG_SWITCH[i18n.lang]} aria-label={LANG_SWITCH[i18n.lang]} onClick={() => void i18n.toggle()}>
        {i18n.lang === "zh" ? "EN" : LANG_ZH}
      </button>
      <button type="button" aria-label={t("音效")} aria-pressed={sound.on} title={sound.on ? t("关闭音效") : t("打开音效")} onClick={() => sound.toggle()}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" />
          {sound.on ? <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" /> : <path d="M16 9.5l5 5M21 9.5l-5 5" />}
        </svg>
      </button>
      <button type="button" aria-label={t("夜间模式")} aria-pressed={dark} title={dark ? t("切换到白天") : t("切换到夜间")} onClick={() => theme.toggle()}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          {dark
            ? <><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4" /></>
            : <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" />}
        </svg>
      </button>
    </div>
  );
}

export function App() {
  const [route, setRoute] = useState(readRoute);
  const [backend, setBackend] = useState("");
  const [error, setError] = useState("");
  const host = useRef<HTMLDivElement>(null);
  const lastLesson = useRef("basics/pieces");
  useStore(session);
  useStore(daily);
  useStore(duel);
  useStore(theme);
  useStore(stickers);
  useStore(i18n);
  useStore(scan);
  const playing = route.view === "play";
  const today = route.view === "daily";
  const dueling = route.view === "duel";
  const history = playing && /^history(\/|$)/.test(route.rest);
  const home = route.view === "home";
  const solving = route.view === "solve";
  const testing = route.view === "graduate";
  const styling = route.view === "patterns";
  const topping = route.view === "drill" && /^top(\/|$)/.test(route.rest);
  const crossing = route.view === "drill" && /^cross(\/|$)/.test(route.rest);
  const drilling = route.view === "drill" && !topping && !crossing;
  // 有傻瓜式版本的课默认走跟转，网址加 /text 看图文版
  const textOnly = route.rest.endsWith("/text");
  const lessonId = textOnly ? route.rest.slice(0, -5) : route.rest;
  const guided = route.view === "learn" && !textOnly && lessonId in GUIDES;

  useEffect(() => {
    const onHash = () => setRoute(readRoute());
    addEventListener("hashchange", onHash);
    return () => removeEventListener("hashchange", onHash);
  }, []);
  useLayoutEffect(() => {
    stage.onReady = setBackend;
    stage.onError = setError;
    stage.onSnap = () => { if (readRoute().view !== "home") sound.turn(); };
    stage.setFrame(host.current!);
    host.current!.parentElement!.prepend(stage.element);
  }, []);
  useLayoutEffect(() => { if (testing) exam.setOrder(EXAM_ORDERS.find((n) => String(n) === route.rest) ?? 3); }, [route]);
  useLayoutEffect(() => { if (styling) patterns.open(route.rest); }, [route]);
  useLayoutEffect(() => { if (dueling) duel.open(route.rest); }, [route]);
  useLayoutEffect(() => { if (topping) topRun.open(route.rest === "top/full" ? "full" : "two"); }, [route]);
  useLayoutEffect(() => { if (crossing) cross.open(route.rest.split("/")[1] ?? ""); }, [route]);
  useLayoutEffect(() => {
    if (!drilling) return;
    const [set, group = "", slot] = route.rest.split("/");
    if (set === "review") return drill.open(drill.set, set);
    drill.open((["f2l", "oll", "pll"] as DrillSet[]).find((s) => s === set) ?? "f2l", group, [...SLOTS, "mix" as const].find((s): s is Slot | "mix" => s === slot));
  }, [route]);
  // 练习和演示共用一个舞台，切换页面时交接（要早于子组件的 useEffect）
  useLayoutEffect(() => {
    const owner = home ? attract : playing ? session : today ? daily : dueling ? duel : solving ? scan : testing ? exam : drilling ? drill : topping ? topRun : crossing ? cross : styling ? patterns : guided ? guide : player;
    stage.resetView();
    owner.attach(stage);
    return () => owner.detach();
  }, [home, playing, today, dueling, solving, testing, drilling, topping, crossing, styling, guided]);
  useEffect(() => stage.showLabels(!home && (!playing || session.coaching) && (!today || daily.coaching) && (!dueling || duel.coaching) && (!solving || !!scan.state)), [home, playing, today, dueling, solving, session.coaching, daily.coaching, duel.coaching, scan.state]);
  useEffect(() => stage.localize(), [i18n.lang]);
  useEffect(() => stage.setScene(theme.current), [theme.current, stickers.clear]);
  useEffect(() => {
    // 宽屏滚动的是右栏，窄屏滚动的是整个主区域
    for (const el of document.querySelectorAll("main, .panel")) el.scrollTo(0, 0);
    if (route.view === "learn" && route.rest) lastLesson.current = route.rest;
  }, [route]);

  return (
    <div class={`app view-${route.view}${guided || testing || drilling || topping || crossing || styling ? " guided" : ""}${history ? " history" : ""}`}>
      <header class="site-head">
        <a class="brand" href="#/" aria-label={t("拧一下，首页")}>
          <svg viewBox="0 0 40 40" aria-hidden="true">
            <rect x="2" y="21" width="36" height="17" rx="4" fill="#16181d" />
            <rect x="5" y="24" width="14" height="11" rx="2.5" fill="#0a9f4c" /><rect x="21" y="24" width="14" height="11" rx="2.5" fill="#0a9f4c" />
            <g transform="rotate(-14 20 12)">
              <rect x="2" y="3" width="36" height="17" rx="4" fill="#16181d" />
              <rect x="5" y="6" width="14" height="11" rx="2.5" fill="#ffd60a" /><rect x="21" y="6" width="14" height="11" rx="2.5" fill="#fff" />
            </g>
          </svg>
          {t("拧一下")}
        </a>
        <nav class="tray" aria-label={t("主导航")}>
          {NAV.map(([view, name, href]) => (
            <a key={view} href={view === "learn" ? `#/learn/${lastLesson.current}` : href} aria-current={route.view === view || ((solving || today || dueling || styling) && view === "play") || (testing && view === "learn") || (route.view === "drill" && view === "algs") ? "page" : undefined}>{t(name)}</a>
          ))}
        </nav>
        <Tools />
      </header>
      <main>
        <section class="deck" aria-label={t("魔方")}>
          <div class="stage-host" ref={host}>
            {error && <p class="stage-error" role="alert">{t(error)}</p>}
            {backend && !home && <span class="backend" title={t("当前使用的图形接口")}>{backend}</span>}
          </div>
          {playing && !history && <Result key="play" session={session} onWin={() => stage.celebrate()} />}
          {dueling && <Result key="duel" session={duel} duel={duel} onWin={() => stage.celebrate()} />}
          {today && <Result key="daily" session={daily} daily={daily} onWin={() => stage.celebrate()} />}
          {home ? <Home daily={daily} due={drill.due.length} /> : today ? <PlayDeck key="daily" session={daily} challenge={{ title: formatDate(new Date(`${daily.day}T00:00`), { month: "long", day: "numeric" }), done: !!daily.result }} /> : dueling ? <PlayDeck key="duel" session={duel} challenge={{ title: duel.friend ? t("{n} 阶", { n: duel.order }) : "", done: !!duel.mine }} /> : playing ? <PlayDeck session={session} /> : solving ? <ScanDeck scan={scan} /> : testing ? <ExamDeck exam={exam} /> : drilling ? <DrillDeck drill={drill} /> : topping ? <TopDeck run={topRun} /> : crossing ? <CrossDeck cross={cross} /> : styling ? <PatternDeck run={patterns} /> : guided ? <GuideDeck guide={guide} /> : <PlayerDeck player={player} />}
        </section>
        {!home && <aside class="panel" aria-label={t(solving ? msg("复原手上的魔方") : testing ? msg("毕业关") : styling ? msg("花样图案") : route.view === "drill" ? msg("公式练习") : today ? msg("每日挑战") : dueling ? msg("朋友的打乱") : NAV.find(([v]) => v === route.view)![1])}>
          {playing && (history ? <RecordsPanel session={session} order={route.rest === "history/3" ? 3 : session.order} /> : <PlayPanel session={session} daily={daily} />)}
          {today && <DailyPanel daily={daily} />}
          {dueling && <DuelPanel duel={duel} />}
          {solving && <ScanPanel scan={scan} />}
          {testing && <ExamPanel exam={exam} />}
          {drilling && <DrillPanel drill={drill} />}
          {topping && <TopPanel run={topRun} />}
          {styling && <PatternPanel run={patterns} />}
          {crossing && <CrossPanel cross={cross} />}
          {guided && <GuidePanel id={lessonId} guide={guide} />}
          {route.view === "learn" && !guided && <LearnPanel id={lessonId} player={player} />}
          {route.view === "algs" && <AlgsPanel id={route.rest} player={player} />}
        </aside>}
      </main>
    </div>
  );
}
