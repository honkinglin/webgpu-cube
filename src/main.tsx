import { render } from "preact";
import "@fontsource-variable/rubik/wght.css";
import "@fontsource/zcool-qingke-huangyou/400.css";
import "./ui/style.css";
import { i18n } from "./i18n";
import { App } from "./ui/app";
import { offline } from "./ui/offline";

void i18n.start().then(() => render(<App />, document.getElementById("app")!));
// 开发时文件随时在变，不存
if (import.meta.env.PROD) void offline.start();
if (__VERCEL__) void import("./analytics").then((m) => m.startAnalytics());
