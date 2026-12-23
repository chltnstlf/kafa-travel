/* 카드, 좋아요·관심 버튼, 빈 화면 */
(() => {
  const App = window.App, { h, icon } = App;

  /* 좋아요·관심: 누르자마자 바뀌고, 실패하면 되돌림 */
  App.paint = p => {
    for (const b of App.$$(`[data-like="${p.id}"]`)) { b.setAttribute('aria-pressed', !!p.liked); b.setAttribute('aria-label', `좋아요 ${p.likes}개`); b.querySelector('b').textContent = p.likes; }
    for (const b of App.$$(`[data-save="${p.id}"]`)) { b.setAttribute('aria-pressed', !!p.saved); const t = b.querySelector('b'); if (t) t.textContent = p.saved ? '관심 등록됨' : '관심 등록'; }
  };
  const flip = async (id, key, send, done) => {
    if (!App.needTag(() => flip(id, key, send, done))) return;
    const p = App.find(id); if (!p) return;
    const set = on => { p[key] = on; if (key === 'liked') p.likes = Math.max(0, p.likes + (on ? 1 : -1)); App.paint(p); }, on = !p[key];
    set(on);
    try { const n = await send(id, on); if (key === 'liked' && Number.isFinite(n)) { p.likes = n; App.paint(p); } done?.(on); } catch (e) { set(!on); App.fail(e); }
  };
  App.likeButton = (p, cls = '') => h('button', { type: 'button', class: 'like ' + cls, 'data-like': p.id, 'aria-pressed': String(!!p.liked), 'aria-label': `좋아요 ${p.likes}개`,
    onclick: e => { e.preventDefault(); e.currentTarget.classList.add('beat'); setTimeout(b => b.classList.remove('beat'), 400, e.currentTarget); flip(p.id, 'liked', (i, on) => App.store.like(i, on)); } }, icon('heart'), h('b', null, p.likes));
  App.saveButton = (p, text) => h('button', { type: 'button', class: 'save ' + (text ? 'wide' : ''), 'data-save': p.id, 'aria-pressed': String(!!p.saved), 'aria-label': text ? null : '관심 등록',
    onclick: e => { e.preventDefault(); flip(p.id, 'saved', (i, on) => App.store.keep(i, on), on => App.toast(on ? '관심 등록했어요.' : '관심에서 뺐어요.')); } }, icon('save'), text && h('b', null, p.saved ? '관심 등록됨' : '관심 등록'));

  App.photoOf = p => h('img', { src: p.photos[0]?.thumb || App.cover(p), alt: '', loading: 'lazy', decoding: 'async', width: 480, height: 360 });
  App.scoreLine = (p, more) => h('span', { class: 'score' }, App.planes(p.score), h('b', null, p.score.toFixed(1)), more);

  App.card = p => h('article', { class: 'card', 'data-id': p.id, onmouseenter: () => App.wide.matches && App.stage.hover(p.id) },
    h('a', { class: 'card-photo', href: `#/p/${p.id}`, tabindex: -1, 'aria-hidden': true }, App.photoOf(p),
      h('span', { class: 'kind ' + p.category }, icon(App.CATS[p.category].icon), p.category === 'route' ? `루트 ${p.stops.length}곳` : App.CATS[p.category].label),
      p.sample && h('span', { class: 'eg' }, '예시')),
    App.saveButton(p),
    h('div', { class: 'card-text' }, h('p', { class: 'area' }, p.area || p.region), h('h3', null, h('a', { href: `#/p/${p.id}` }, p.title)), App.scoreLine(p)),
    h('footer', null, App.tag(p), App.likeButton(p)));

  App.mini = p => h('a', { class: 'mini', href: `#/p/${p.id}` }, App.photoOf(p), h('span', null, h('b', null, p.title), h('small', null, p.area || p.region), App.scoreLine(p)), icon('next'));

  /* 로딩 화면의 종이 그림을 다시 씀 */
  const art = {};
  App.keepArt = root => App.$$('[data-art]', root).forEach(s => { const c = s.cloneNode(true); c.removeAttribute('style'); c.setAttribute('class', 'art art-' + s.dataset.art); art[s.dataset.art] = c; });
  App.art = name => art[name] ? art[name].cloneNode(true) : h('span');
  App.empty = (title, text, action) => h('div', { class: 'empty' }, App.art('chick'), h('h2', null, title), text && h('p', null, text), action);
  App.stage.hover = id => { if (!App.sheetOpen()) App.stage.pick(id); };
})();
