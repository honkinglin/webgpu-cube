import { inject, pageview } from "@vercel/analytics";

/** 把 #/learn/cube3/daisy 这样的地址换成统计用的路径；认不出的部分去掉，避免统计里混进随手输入的内容 */
export function pageOf(hash: string): { route: string; path: string } {
  const path = hash.replace(/^#/, "").split("?")[0];
  const lesson = /^\/learn\/([\w-]+\/[\w-]+)(\/text)?$/.exec(path);
  if (lesson) return { route: `/learn/[lesson]${lesson[2] ?? ""}`, path };
  if (/^\/algs\/[\w-]+$/.test(path)) return { route: "/algs/[set]", path };
  if (/^\/graduate\/[2-5]$/.test(path)) return { route: "/graduate/[order]", path };
  if (path === "/play/history") return { route: path, path };
  if (/^\/patterns\/[a-z]+$/.test(path)) return { route: "/patterns/[pattern]", path };
  const view = /^\/(play|daily|duel|solve|graduate|learn|algs|drill|patterns)(\/|$)/.exec(path);
  const page = view ? `/${view[1]}` : "/";
  return { route: page, path: page };
}

/**
 * Vercel 访问统计，不使用 Cookie。只有在 Vercel 上构建时才会启用。
 * 页面切换只改 # 后面的部分，自动统计认不出来，所以自己上报。
 */
export function startAnalytics() {
  inject({ disableAutoTrack: true });
  let last = "";
  const report = () => {
    const page = pageOf(location.hash);
    if (page.path === last) return;
    last = page.path;
    pageview(page);
  };
  report();
  addEventListener("hashchange", report);
}
