/* SIYYY.XYZ Service Worker · 离线缓存（应用外壳 + 已加载资源运行时缓存） */
const SW_VER = 'v2';
const STATIC_CACHE = 'siyyy-static-' + SW_VER;
const RUNTIME_CACHE = 'siyyy-runtime-' + SW_VER;
const SHELL = [
  '/',
  '/index.html',
  '/assets/nav.css',
  '/tools/',
  '/tools/index.html',
  '/tools/cards/',
  '/tools/cards/index.html',
  '/tools/globe/',
  '/tools/globe/index.html',
  '/tools/galaxy/',
  '/tools/galaxy/index.html',
  '/tools/kit/',
  '/tools/kit/index.html',
  '/tools/ref/',
  '/tools/ref/index.html'
];

self.addEventListener('install', function (e) {
  e.waitUntil((async function () {
    const cache = await caches.open(STATIC_CACHE);
    await Promise.allSettled(SHELL.map(function (u) {
      return cache.add(new Request(u, { cache: 'reload' })).catch(function () {});
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', function (e) {
  e.waitUntil((async function () {
    const keys = await caches.keys();
    await Promise.all(keys.filter(function (k) {
      return k.indexOf('siyyy-') === 0 && k !== STATIC_CACHE && k !== RUNTIME_CACHE;
    }).map(function (k) { return caches.delete(k); }));
    await self.clients.claim();
    /* 新版本 SW 接管后通知所有已打开页面做一次版本自检，有更新即刷新 */
    try {
      const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      all.forEach(function (c) { c.postMessage({ type: 'siyyy-sw-updated' }); });
    } catch (err) {}
  })());
});

async function putRuntime(cache, key, res) {
  try {
    await cache.put(key, res);
    const keys = await cache.keys();
    if (keys.length > 420) {
      const drop = keys.slice(0, keys.length - 320);
      await Promise.all(drop.map(function (k) { return cache.delete(k).catch(function () {}); }));
    }
  } catch (err) {}
}

self.addEventListener('fetch', function (e) {
  const req = e.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
  /* 实时接口不缓存：天气 / 航班 / 交通 / 图片代理等 */
  if (url.pathname.indexOf('/api/') === 0) return;

  /* 页面导航：网络优先，离线回退缓存页面 */
  if (req.mode === 'navigate') {
    e.respondWith((async function () {
      try {
        /* 导航请求禁用 HTTP 缓存，保证刷新/重新进入时拿到的永远是最新页面 */
        let fresh;
        try { fresh = await fetch(req, { cache: 'no-store' }); } catch (e1) { fresh = await fetch(req); }
        if (fresh && fresh.ok) {
          try { const c = await caches.open(STATIC_CACHE); c.put(req, fresh.clone()); } catch (err) {}
        }
        return fresh;
      } catch (err) {
        let cached = await caches.match(req, { ignoreSearch: true });
        if (!cached) {
          const dirPath = url.pathname.endsWith('/') ? url.pathname + 'index.html' : url.pathname;
          cached = await caches.match(dirPath);
        }
        if (!cached) {
          const alt = url.pathname.endsWith('/') ? url.pathname.slice(0, -1) : url.pathname + '/';
          cached = await caches.match(alt, { ignoreSearch: true });
        }
        if (cached) return cached;
        const fb = await caches.match('/index.html');
        if (fb) return fb;
        return new Response('当前处于离线状态，请联网后再访问。', {
          status: 503,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        });
      }
    })());
    return;
  }

  const sameOrigin = url.origin === self.location.origin;

  /* 同源静态资源：网络优先（保证更新后立即生效），离线回退缓存 */
  if (sameOrigin) {
    e.respondWith((async function () {
      const versionProbe = url.searchParams.has('__v');
      try {
        const res = await fetch(req);
        if (res && res.ok && !versionProbe) {
          try { const c = await caches.open(STATIC_CACHE); c.put(req, res.clone()); } catch (err) {}
        }
        return res;
      } catch (err) {
        if (versionProbe) return new Response('', { status: 504, statusText: 'Offline' });
        const fb = await caches.match(req, { ignoreSearch: true });
        if (fb) return fb;
        return new Response('', { status: 504, statusText: 'Offline' });
      }
    })());
    return;
  }

  /* 跨域资源（Cesium 引擎 / 瓦片 / 字体 / 图片）：缓存优先，后台刷新 */
  e.respondWith((async function () {
    const cache = await caches.open(RUNTIME_CACHE);
    const cached = await cache.match(req);
    const net = fetch(req).then(function (res) {
      if (res && res.status !== 206 && (res.ok || res.type === 'opaque')) {
        putRuntime(cache, req, res.clone());
      }
      return res;
    }).catch(function () { return null; });
    if (cached) {
      net.catch(function () {});
      return cached;
    }
    const res = await net;
    if (res) return res;
    return new Response('', { status: 504, statusText: 'Offline' });
  })());
});
