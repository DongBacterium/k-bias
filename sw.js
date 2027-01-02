/* 화면 파일은 저장해 두고, 뉴스는 항상 새로 받되 연결이 끊기면 마지막으로 받은 것을 보여 준다 */
const V = 'kb-2'
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== V).map((x) => caches.delete(x)))).then(() => self.clients.claim())))
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url)
  if (e.request.method !== 'GET' || u.origin !== location.origin) return
  const key = u.pathname.includes('/data/') || e.request.mode === 'navigate' ? u.origin + u.pathname : e.request
  const save = (r) => { if (r.ok) { const c = r.clone(); caches.open(V).then((x) => x.put(key, c)) } return r }
  if (u.pathname.includes('/assets/')) e.respondWith(caches.match(e.request).then((h) => h || fetch(e.request).then(save)))
  else e.respondWith(fetch(e.request).then(save).catch(() => caches.match(key).then((h) => h || Response.error())))
})
