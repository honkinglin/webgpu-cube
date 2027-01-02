import { expect, it } from "vitest";
import { pageOf } from "../src/analytics";

it("统计用的路径按页面归类", () => {
  expect(pageOf("")).toEqual({ route: "/", path: "/" });
  expect(pageOf("#/play")).toEqual({ route: "/play", path: "/play" });
  expect(pageOf("#/solve")).toEqual({ route: "/solve", path: "/solve" });
  expect(pageOf("#/duel/3/U.R-.F2/8345h")).toEqual({ route: "/duel", path: "/duel" });
  expect(pageOf("#/daily")).toEqual({ route: "/daily", path: "/daily" });
  expect(pageOf("#/play/history")).toEqual({ route: "/play/history", path: "/play/history" });
  expect(pageOf("#/graduate/2")).toEqual({ route: "/graduate/[order]", path: "/graduate/2" });
  expect(pageOf("#/graduate/5")).toEqual({ route: "/graduate/[order]", path: "/graduate/5" });
  expect(pageOf("#/graduate/随便")).toEqual({ route: "/graduate", path: "/graduate" });
  expect(pageOf("#/learn/cube3/daisy")).toEqual({ route: "/learn/[lesson]", path: "/learn/cube3/daisy" });
  expect(pageOf("#/learn/cube3/daisy/text")).toEqual({ route: "/learn/[lesson]/text", path: "/learn/cube3/daisy/text" });
  expect(pageOf("#/patterns/checker")).toEqual({ route: "/patterns/[pattern]", path: "/patterns/checker" });
  expect(pageOf("#/patterns/随便")).toEqual({ route: "/patterns", path: "/patterns" });
  expect(pageOf("#/drill/oll/two")).toEqual({ route: "/drill", path: "/drill" });
  expect(pageOf("#/algs/oll")).toEqual({ route: "/algs/[set]", path: "/algs/oll" });
  expect(pageOf("#/learn/随便写的")).toEqual({ route: "/learn", path: "/learn" });
  expect(pageOf("#/随便写的")).toEqual({ route: "/", path: "/" });
});
