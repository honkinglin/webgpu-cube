import { Store, readLocal, writeLocal } from "../stage/store";

export type Theme = "light" | "dark";

/** 没手动选过就一直跟随系统；选过之后以选择为准 */
class ThemeStore extends Store {
  private system = matchMedia("(prefers-color-scheme: dark)");
  private chosen = readLocal<Theme | null>("theme", null);

  constructor() {
    super();
    this.system.addEventListener("change", () => this.apply());
    this.apply();
  }
  get current(): Theme {
    return this.chosen === "light" || this.chosen === "dark" ? this.chosen : this.system.matches ? "dark" : "light";
  }
  toggle() {
    this.chosen = this.current === "dark" ? "light" : "dark";
    writeLocal("theme", this.chosen);
    this.apply();
  }
  private apply() {
    document.documentElement.dataset.theme = this.current;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", this.current === "dark" ? "#4a2f41" : "#f4b6c6");
    this.emit();
  }
}
export const theme = new ThemeStore();
