import { expect, it } from "vitest";
import { pageOf } from "../src/analytics";

it("统计用的路径按页面归类", () => {
  expect(pageOf("")).toEqual({ route: "/", path: "/" });
  expect(pageOf("#/play")).toEqual({ route: "/play", path: "/play" });
  expect(pageOf("#/solve")).toEqual({ route: "/solve", path: "/solve" });
  expect(pageOf("#/learn/cube3/daisy")).toEqual({ route: "/learn/[lesson]", path: "/learn/cube3/daisy" });
  expect(pageOf("#/learn/cube3/daisy/text")).toEqual({ route: "/learn/[lesson]/text", path: "/learn/cube3/daisy/text" });
  expect(pageOf("#/algs/oll")).toEqual({ route: "/algs/[set]", path: "/algs/oll" });
  expect(pageOf("#/learn/随便写的")).toEqual({ route: "/learn", path: "/learn" });
  expect(pageOf("#/随便写的")).toEqual({ route: "/", path: "/" });
});
