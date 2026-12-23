/* 목록 한 줄, 좋아요·관심 버튼, 빈 화면 */
(() => {
  const App = window.App, { h, icon } = App;

  /* 좋아요·관심: 누르자마자 바뀌고, 실패하면 되돌림 */
  App.paint = p => {
    for (const b of App.$$(`[data-like="${p.id}"]`)) { b.setAttribute('aria-pressed', !!p.liked); b.setAttribute('aria-label', `좋아요 ${p.likes}개`); b.querySelector('b').textContent = p.likes; }
    for (const b of App.$$(`[data-save="${p.id}"]`)) { b.setAttribute('aria-pressed', !!p.saved); const t = b.querySelector('b'); if (t) t.textContent = p.saved ? '관심 등록됨' : '관심 등록'; }
  };
  const going = new Set();
  const flip = async (id, key, send, done) => {
    if (!App.needTag(() => flip(id, key, send, done))) return;
    const p = App.find(id); if (!p || going.has(id + key)) return; /* 앞에 누른 것이 끝나야 다음 것을 받음 */
    const set = on => { p[key] = on; if (key === 'liked') p.likes = Math.max(0, p.likes + (on ? 1 : -1)); App.paint(p); }, on = !p[key];
    set(on); going.add(id + key); if (App.sheetOpen()) App.stale = true;
    try { const n = await send(id, on); if (key === 'liked' && Number.isFinite(n)) { p.likes = n; App.paint(p); } done?.(on); } catch (e) { set(!on); App.fail(e); } finally { going.delete(id + key); }
  };
  App.likeButton = (p, cls = '') => h('button', { type: 'button', class: 'like ' + cls, 'data-like': p.id, 'aria-pressed': String(!!p.liked), 'aria-label': `좋아요 ${p.likes}개`,
    onclick: e => { e.preventDefault(); e.currentTarget.classList.add('beat'); setTimeout(b => b.classList.remove('beat'), 400, e.currentTarget); flip(p.id, 'liked', (i, on) => App.store.like(i, on)); } }, icon('heart'), h('b', null, p.likes));
  App.saveButton = (p, text) => h('button', { type: 'button', class: 'save ' + (text ? 'wide' : ''), 'data-save': p.id, 'aria-pressed': String(!!p.saved), 'aria-label': text ? null : '관심 등록',
    onclick: e => { e.preventDefault(); flip(p.id, 'saved', (i, on) => App.store.keep(i, on), on => App.toast(on ? '관심 등록했어요.' : '관심에서 뺐어요.')); } }, icon('save'), text && h('b', null, p.saved ? '관심 등록됨' : '관심 등록'));

  App.scoreLine = (p, more) => h('span', { class: 'score' }, App.planes(p.score), h('b', null, p.score.toFixed(1)), more);
  const score = p => h('span', { class: 'score', role: 'img', 'aria-label': `5점 만점에 ${p.score.toFixed(1)}점` }, icon('plane'), h('b', null, p.score.toFixed(1)));
  /* 가까운순으로 볼 때만 거리를, 지난번 뒤로 올라온 글에는 '새 글'을 붙임 */
  const marks = p => [App.isNew(p) && h('span', { class: 'eg new' }, '새 글'), App.showAway && App.away(p) < Infinity && h('span', { class: 'away' }, App.dist(App.away(p)))];
  App.meta = p => h('span', { class: 'meta' }, icon(App.CATS[p.category].icon), h('b', null, p.category === 'route' ? `루트 ${p.stops.length}곳` : App.CATS[p.category].label), h('span', { class: 'area' }, p.area || p.region), marks(p), App.SEASONS.filter(s => p.tags.includes(s.tag)).map(s => h('span', { class: 'eg when-' + s.key }, s.tag)), p.sample && h('span', { class: 'eg' }, '예시'));

  /* 테마 고르기: 작은 보라매가 테마마다 다른 일을 함 */
  App.themeStrip = onpick => {
    let now = '';
    const row = h('div', { class: 'themes', role: 'group', 'aria-label': '테마' }, Object.entries(App.THEMES).map(([name, [key]]) => h('button', { type: 'button', 'data-t': name, class: name === App.HOT && 'is-hot', onclick: () => { const t = now === name ? '' : name; onpick(t); if (t === App.HOT) App.swim(row); } }, h('img', { src: `assets/chick/th-${key}-s.webp`, alt: '', decoding: 'async', draggable: 'false' }), h('span', null, App.themeName(name), h('small')))));
    return { el: row, paint(theme, count) { if (theme && theme !== now) requestAnimationFrame(() => { const b = row.querySelector('[aria-pressed=true]'); if (b) row.scrollTo({ left: b.offsetLeft - row.offsetLeft - (row.clientWidth - b.offsetWidth) / 2, behavior: App.calm() }); }); now = theme; for (const b of row.children) { const n = count(b.dataset.t); b.setAttribute('aria-pressed', String(b.dataset.t === theme)); b.querySelector('small').textContent = n || ''; } } };
  };
  /* 태그를 누르면 그 테마로 모아 보기 */
  App.tagItem = t => { const name = t.replace(/\s/g, ''); return h('li', null, t in App.THEMES || App.SEASONS.some(s => s.tag === t) ? h('button', { type: 'button', onclick: () => App.openTheme(t) }, App.themeName(name)) : name); };

  /* 작성자 이름을 누르면 그 사람이 쓴 글을 모아 봄. 익명은 눌리지 않음. 통째로 링크인 줄 안에서는(inside) 이름만 따로 받음 */
  App.by = (p, inside) => {
    const tag = App.tag(p), to = '#/by/' + encodeURIComponent(p.author || ''); if (!p.author) return tag;
    tag.classList.add('by'); if (!inside) return h('a', { class: tag.className, href: to, 'aria-label': `${p.author} 글 모아 보기` }, p.author);
    tag.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); App.go(to); }); return tag;
  };

  /* 접어보기: 이름, 점수, 쓴 사람, 테마만 한 줄씩. 고른 모양은 이 기기에 기억함 */
  try { App.folded = localStorage.getItem('travel.fold') === '1'; } catch { App.folded = false; }
  const paintFold = b => { b.setAttribute('aria-pressed', String(App.folded)); b.replaceChildren(icon(App.folded ? 'down' : 'up'), App.folded ? '펼쳐보기' : '접어보기'); return b; };
  App.foldButton = after => paintFold(h('button', { type: 'button', class: 'fold-btn', onclick: () => {
    App.folded = !App.folded; try { localStorage.setItem('travel.fold', App.folded ? '1' : '0'); } catch { /* 저장이 막혀 있음 */ }
    App.$$('.fold-btn').forEach(paintFold); after(); if (App.sheetOpen()) App.redraw(); /* 뒤에 있는 목록도 같은 모양으로 */
  } }));
  /* 글이 몇 개 없으면 단추도 필요 없음. 접어 둔 채라면 다시 펼 수 있게 보여 줌 */
  App.foldable = (b, n) => { b.hidden = !n || (n < 4 && !App.folded); };
  const row = p => {
    const themes = [...App.SEASONS.map(s => s.tag).filter(t => p.tags.includes(t)), ...App.themesOf(p)];
    return h('article', { class: 'card fold', 'data-id': p.id, onmouseenter: () => App.wide.matches && App.stage.hover(p.id) },
      h('h3', null, h('a', { href: `#/p/${p.id}` }, p.title)), score(p),
      h('div', { class: 'fold-sub' }, App.by(p), marks(p), themes.length > 0 && h('span', { class: 'fold-themes' }, themes.map(t => h('span', null, App.themeName(t))))));
  };

  App.card = p => App.folded ? row(p) : h('article', { class: 'card', 'data-id': p.id, onmouseenter: () => App.wide.matches && App.stage.hover(p.id) },
    h('div', { class: 'card-text' }, App.meta(p), h('h3', null, h('a', { href: `#/p/${p.id}` }, p.title)), p.body && h('p', { class: 'lead' }, p.body)),
    App.thumb(p), p.photos[0] && App.fishy(p) && App.fish('bangeo-slice', 'fish-pin'),
    h('footer', null, score(p), App.by(p), App.likeButton(p), App.saveButton(p)));

  App.mini = p => h('a', { class: 'mini', href: `#/p/${p.id}` }, App.thumb(p), h('span', null, App.meta(p), h('b', null, p.title), score(p)), icon('next'));

  /* 어디 갈지 못 정할 때: 지금 목록에서 하나를 뽑아 줌 */
  App.draw = list => {
    let last = null, timer = 0; const L = [...list], out = h('div', { class: 'drawn', 'aria-live': 'polite' }), again = App.btn('다시 뽑기', () => roll(), 'ghost');
    const d = h('dialog', { class: 'ask draw', 'aria-label': '골라 주기' }, App.chick(App.santa ? 'hat-gift' : 'jump'), h('h2', null, '이번엔 여기 어때요?'), out, h('div', { class: 'row' }, App.btn('닫기', () => d.close(), 'ghost'), again));
    const show = p => { const m = App.mini(p); m.addEventListener('click', e => { e.preventDefault(); d.close(); App.go(`#/p/${p.id}`); }); out.replaceChildren(m); };
    const any = () => { const R = L.length > 1 ? L.filter(p => p !== last) : L; return R[Math.floor(Math.random() * R.length)]; };
    function roll() {
      const p = any(); let n = App.calm() === 'auto' ? 0 : 9; again.disabled = n > 0; out.classList.toggle('rolling', n > 0); clearInterval(timer);
      const end = () => { clearInterval(timer); last = p; out.classList.remove('rolling'); show(p); again.disabled = false; }; if (!n) return end();
      const tick = () => n-- > 0 ? out.replaceChildren(h('b', null, any().title)) : end(); tick(); timer = setInterval(tick, 90);
    }
    d.addEventListener('close', () => { clearInterval(timer); d.remove(); }); d.addEventListener('click', e => { if (e.target === d) d.close(); });
    document.body.append(d); d.showModal(); again.hidden = L.length < 2; roll();
  };

  App.empty = (title, text, action, pose = 'map') => h('div', { class: 'empty' }, App.chick(pose), h('h2', null, title), text && h('p', null, text), action);
  App.stage.hover = id => { if (!App.sheetOpen()) App.stage.pick(id); };
})();
