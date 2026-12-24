/* 갤러리나 지도 앱에서 '공유 → 비행운'으로 보낸 사진과 글(가게 이름, 링크)을 받아 글쓰기 화면에 넘겨 줌. 화면이나 글은 저장해 두지 않음.
   공유로 보내는 기능이라 서버로 가기 전에 이 기기 안에서 받아야 함. 버전 폴더와 상관없이 하나만 씀 */
addEventListener('install', () => skipWaiting());
addEventListener('activate', e => e.waitUntil(clients.claim()));
addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url);
  if (q.method !== 'POST' || u.origin !== location.origin || !u.pathname.endsWith('/share')) return;
  e.respondWith((async () => {
    try {
      const form = await q.formData(), photos = form.getAll('photos').filter(f => f.size); await caches.delete('shared-photos'); await caches.delete('shared-text');
      const text = ['title', 'text', 'url'].map(k => form.get(k)).filter(t => typeof t === 'string' && t.trim()).join('\n').slice(0, 3000);
      if (text) await (await caches.open('shared-text')).put('shared/text', new Response(text));
      const box = await caches.open('shared-photos');
      await Promise.all(photos.map((f, i) => box.put(`shared/${i}`, new Response(f, { headers: { 'content-type': f.type || 'application/octet-stream', 'x-name': encodeURIComponent(f.name), 'x-time': String(f.lastModified) } }))));
    } catch (err) { console.error(err); }
    return Response.redirect('./#/shared', 303);
  })());
});
