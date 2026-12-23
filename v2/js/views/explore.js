/* 탐색 + 관심 목록 */
(() => {
  const App = window.App, { h, icon } = App;
  const S = App.filter = { scope: 'domestic', cat: '', region: '', sort: 'new', q: '' };
  const sorts = { new: ['최신순', (a, b) => b.created_at.localeCompare(a.created_at)], like: ['좋아요순', (a, b) => b.likes - a.likes || b.score - a.score], score: ['평점순', (a, b) => b.score - a.score || b.likes - a.likes] };
  const hit = (p, q) => !q || [p.title, p.area, p.address, p.region, p.body, ...p.tags].join(' ').toLowerCase().includes(q.toLowerCase());
  const line = () => S.scope === 'domestic' ? '이번 외박, 어디로 갈까?' : '이번 휴가, 어디로 뜰까?';

  App.views.explore = () => {
    const head = h('h1', null, line()), grid = h('div', { class: 'grid' }), regions = h('div', { class: 'chips', role: 'group', 'aria-label': '지역' }), cats = h('div', { class: 'cats', role: 'group', 'aria-label': '종류' });
    const count = h('p', { class: 'count', 'aria-live': 'polite' });
    /* 연필 밑그림 위에 색칠한 그림을 겹쳐 두고, 고른 쪽만 색을 칠함 */
    const land = (key, name, art, h1) => h('button', { type: 'button', class: 'land', 'data-scope': key, onclick: () => { if (S.scope === key) return; S.scope = key; S.region = ''; draw(); App.syncMap(); } },
      h('span', { class: 'land-pic', 'aria-hidden': 'true' }, h('img', { src: `assets/ui/${art}-line.webp`, alt: '', width: 440, height: h1 }), h('img', { class: 'paint', src: `assets/ui/${art}.webp`, alt: '', width: 440, height: h1 })), h('span', { class: 'land-name' }, h('b', null, name), h('small')));
    const lands = h('div', { class: 'lands', role: 'group', 'aria-label': '국내와 해외' }, land('domestic', '국내', 'korea', 310), land('overseas', '해외', 'world', 326));
    const q = h('input', { type: 'search', id: 'q', value: S.q, placeholder: '장소, 지역, 태그로 찾기', 'aria-label': '찾기', autocomplete: 'off', enterkeyhint: 'search', oninput: () => { S.q = q.value.trim(); draw(true); clearTimeout(q.t); q.t = setTimeout(App.syncMap, 350); } });
    const sort = h('select', { 'aria-label': '정렬', onchange: () => { S.sort = sort.value; draw(true); } }, Object.entries(sorts).map(([k, [n]]) => h('option', { value: k, selected: k === S.sort }, n)));
    const el = h('div', { class: 'explore' },
      h('div', { class: 'band' }, head, lands),
      h('div', { class: 'page' },
        !App.store.live && banner(),
        h('form', { class: 'searchbar', role: 'search', onsubmit: e => { e.preventDefault(); q.blur(); } }, icon('search'), q),
        cats,
        h('div', { class: 'map-slot' }), h('div', { class: 'tools' }, regions, sort), count, grid));

    function banner() {
      const b = h('p', { class: 'note' }, '체험판이라 글이 이 기기에만 저장돼요. ', App.store.hasSamples && h('button', { type: 'button', onclick: async () => { await App.store.clearSamples(); await App.refresh(); b.remove(); draw(); App.syncMap(); } }, '예시 글 지우기'));
      return b;
    }
    const list = () => App.posts.filter(p => p.scope === S.scope && (!S.cat || p.category === S.cat) && (!S.region || p.region === S.region) && hit(p, S.q)).sort(sorts[S.sort][1]);
    function draw(onlyList) {
      const here = App.posts.filter(p => p.scope === S.scope);
      if (!onlyList) {
        head.textContent = line();
        App.$$('.land', lands).forEach(t => { const k = t.dataset.scope, n = App.posts.filter(p => p.scope === k).length; t.setAttribute('aria-pressed', String(k === S.scope)); t.querySelector('small').textContent = `${n}곳`; });
        if (!cats.firstChild) cats.append(...[['', { label: '전체' }], ...Object.entries(App.CATS)].map(([k, c], i) => h('button', { type: 'button', 'data-k': k, onclick: () => { S.cat = k; draw(); App.syncMap(); } }, h('i', { style: { '--i': i }, 'aria-hidden': 'true' }), h('span', null, c.label))));
        App.$$('button', cats).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === S.cat)));
        const by = {}; here.forEach(p => p.region && (by[p.region] = (by[p.region] || 0) + 1));
        regions.replaceChildren(...[['', '전체 지역'], ...Object.keys(by).sort((a, b) => by[b] - by[a] || a.localeCompare(b, 'ko')).map(r => [r, r])].map(([k, n]) => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(S.region === k), onclick: () => { S.region = k; draw(); App.syncMap(); } }, n)));
      }
      const L = list();
      count.textContent = S.q || S.cat || S.region ? `${L.length}곳을 찾았어요` : '';
      count.classList.toggle('sr', !L.length); /* 빈 화면에는 새끼 매가 대신 말해 줌 */
      grid.replaceChildren(...(L.length ? L.map(App.card) : [
        here.length ? App.empty('딱 맞는 곳이 아직 없어요', '지역이나 종류를 바꿔 보세요.', App.btn('전체 보기', () => { Object.assign(S, { cat: '', region: '', q: '' }); q.value = ''; draw(); App.syncMap(); }, 'ghost'))
          : App.empty('첫 여행지를 기다리고 있어요', '다녀온 곳을 올리면 지도에 핀이 꽂혀요.', App.btn('여행지 올리기', () => App.go('#/new'), 'main', 'plus'), 'camera')]));
    }
    draw();
    return { el, title: '탐색', redraw: () => draw(), map: () => ({ posts: list(), scope: S.scope, key: S.scope + (S.region ? 'region' + S.region : '') + (S.q ? 'region?' + S.q : '') }), select: id => { const p = App.find(id); return p && App.mini(p); } };
  };

  App.views.saved = () => {
    const grid = h('div', { class: 'grid' }), sum = h('p', { class: 'band-sub' });
    const el = h('div', { class: 'saved' }, h('div', { class: 'band with-chick' }, h('h1', null, '관심 등록한 곳'), sum, App.chick('map')), h('div', { class: 'page' }, h('div', { class: 'map-slot' }), grid));
    const list = () => App.posts.filter(p => p.saved);
    const draw = () => { const L = list(); sum.textContent = L.length ? `가고 싶은 곳 ${L.length}곳` : '아직 비어 있어요'; el.classList.toggle('no-map', !L.length); grid.replaceChildren(...(L.length ? L.map(App.card) : [App.empty('가고 싶은 곳을 모아 두세요', '글에 있는 책갈피를 누르면 여기에 모여요.', App.btn('둘러보기', () => App.go('#/'), 'main'), 'sleep')])); };
    draw();
    return { el, title: '관심', redraw: draw, map: () => { const L = list(); return { posts: L, scope: L.length && L.every(p => p.scope === 'domestic') ? 'domestic' : 'overseas', key: 'saved' + (L.some(p => p.scope === 'overseas') ? 'region' : '') }; }, select: id => { const p = App.find(id); return p && App.mini(p); } };
  };
})();
