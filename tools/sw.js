/*
 * 离线使用。构建时由 vite.config.ts 填入文件清单和版本号，写到 dist/sw.js。
 * 页面联网时总是取最新的，断网或太慢时用上次存好的一整套。
 */
const VERSION = "__VERSION__";
const FILES = __FILES__;
const CACHE = `twist-${VERSION}`;
/** 中文字体拆成一百多个小文件，只存页面真正用过的，换版本也不用重下 */
const FONTS = "twist-fonts";
const known = new Set(FILES.map((f) => new URL(f, self.registration.scope).pathname));

self.addEventListener("install", (e) => {
  self.skipWaiting();
  // 有一个没下完就算安装失败，下次再来，不会留下半套
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: f.startsWith("assets/") ? "default" : "reload" })))));
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith("twist-") && key !== CACHE && key !== FONTS) await caches.delete(key);
    await self.clients.claim();
  })());
});

// 第一次打开时字体在离线功能就绪前已经下好，由页面报上来补存
self.addEventListener("message", (e) => {
  if (e.data?.type !== "fonts" || !Array.isArray(e.data.urls)) return;
  e.waitUntil(caches.open(FONTS).then((c) => Promise.allSettled(e.data.urls.filter(isFont).map(async (u) => { if (!(await c.match(u, { ignoreVary: true }))) await c.add(u); }))));
});

function isFont(url) {
  const u = new URL(url);
  return u.origin === self.location.origin && u.href.startsWith(self.registration.scope) && u.pathname.endsWith(".woff2");
}

async function page(request) {
  const stored = () => caches.match("./", { cacheName: CACHE, ignoreVary: true });
  const online = fetch(request);
  online.catch(() => {});
  try {
    const slow = new Promise((r) => setTimeout(r, 3000));
    const first = await Promise.race([online, slow]);
    if (first && first.status < 500) return first;
    return (await stored()) ?? online;
  } catch (error) {
    const saved = await stored();
    if (saved) return saved;
    throw error;
  }
}

async function file(request, cacheName, keep) {
  // 有的服务器会带 Vary: Origin，不忽略就会找不到已经存好的文件
  const saved = await caches.match(request, { cacheName, ignoreSearch: true, ignoreVary: true });
  if (saved) return saved;
  const got = await fetch(request);
  if (keep && got.ok) { const copy = got.clone(); caches.open(cacheName).then((c) => c.put(request, copy)).catch(() => {}); }
  return got;
}

self.addEventListener("fetch", (e) => {
  const { request } = e, url = new URL(request.url);
  // 访问统计等其他请求一律不碰
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (request.mode === "navigate") { if (url.pathname === new URL(self.registration.scope).pathname) e.respondWith(page(request)); }
  else if (isFont(request.url)) e.respondWith(file(request, FONTS, true));
  else if (known.has(url.pathname)) e.respondWith(file(request, CACHE, false));
});
