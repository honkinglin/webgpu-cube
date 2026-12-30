import { SCENES } from "../stage/palette";
import { Store, readLocal, writeLocal } from "../stage/store";

export type Theme = "light" | "dark";

/** 默认黑底，场景灯光在暗处最好看；手动切换后会记住 */
class ThemeStore extends Store {
  private chosen = readLocal<Theme | null>("theme", null);

  constructor() {
    super();
    this.apply();
  }
  get current(): Theme {
    return this.chosen === "light" ? "light" : "dark";
  }
  toggle() {
    this.chosen = this.current === "dark" ? "light" : "dark";
    writeLocal("theme", this.chosen);
    this.apply();
  }
  private apply() {
    document.documentElement.dataset.theme = this.current;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", SCENES[this.current].fog);
    this.emit();
  }
}
export const theme = new ThemeStore();
