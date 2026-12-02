/* 오프라인에서도 앱 화면이 열리도록 앱 파일만 저장해 둔다. 기록과 사진은 드라이브에서 받는다.
   앱을 업데이트할 때 CACHE 이름의 숫자를 올린다. */
const CACHE = 'family-trip-1.5.0';
const FILES = ['./', 'index.html', 'app.js', 'store.js', 'countries.js', 'config.js', 'manifest.webmanifest', 'data/korea.json', 'data/world.json',
  'img/hero.jpg', 'img/empty.png', 'img/saved.png', 'img/mountain.png', 'img/ground.png', 'img/lighthouse.png', 'img/tape.png', 'img/syncing.png', 'img/drive.png', 'img/icon-192.png', 'img/icon-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
});
