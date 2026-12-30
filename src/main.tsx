import { render } from "preact";
import "@fontsource-variable/rubik/wght.css";
import "@fontsource/zcool-qingke-huangyou/400.css";
import "./ui/style.css";
import { i18n } from "./i18n";
import { App } from "./ui/app";

void i18n.start().then(() => render(<App />, document.getElementById("app")!));
if (__VERCEL__) void import("./analytics").then((m) => m.startAnalytics());
