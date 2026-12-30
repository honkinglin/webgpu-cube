import { render } from "preact";
import "@fontsource-variable/rubik/wght.css";
import "@fontsource/zcool-qingke-huangyou/400.css";
import "./ui/style.css";
import { App } from "./ui/app";

render(<App />, document.getElementById("app")!);
