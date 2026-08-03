/*
 * ============================================================
 * 改版流程：修改任何被快取的檔案後，把下面 CACHE_VERSION 的版本號 +1。
 * 沒有遞增的話，使用者會一直拿到舊版，而且完全不會知道。
 * ============================================================
 */
const CACHE_PREFIX = "daily-record-";
const CACHE_VERSION = "v1";
const CACHE_NAME = CACHE_PREFIX + CACHE_VERSION;

const ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./css/app.css",
  "./js/main.js",
  "./js/clock.js",
  "./js/model.js",
  "./js/store.js",
  "./js/export.js",
  "./js/ui/day-header.js",
  "./js/ui/entry-card.js",
  "./js/ui/pains.js",
  "./js/ui/menu.js",
  "./icons/icon-180.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(c => c.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(k => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME).map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;

  event.respondWith(
    caches.match(req).then(hit => {
      if (hit) {
        // 背景更新，下一次開啟就會拿到新版。
        fetch(req).then(res => {
          if (res && res.ok) caches.open(CACHE_NAME).then(c => c.put(req, res.clone()));
        }).catch(() => {});
        return hit;
      }
      return fetch(req).catch(() => {
        if (req.mode === "navigate") return caches.match("./index.html");
        return Promise.reject(new Error("network fetch failed and no cache entry"));
      });
    })
  );
});
