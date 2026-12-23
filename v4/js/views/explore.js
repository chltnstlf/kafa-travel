/* 탐색 + 관심 목록 */
(() => {
  const App = window.App, { h, icon } = App;
  const S = App.filter = { scope: 'domestic', cat: '', region: '', sort: 'new', q: '' };
  const sorts = { new: ['최신순', (a, b) => b.created_at.localeCompare(a.created_at)], like: ['좋아요순', (a, b) => b.likes - a.likes || b.score - a.score], score: ['평점순', (a, b) => b.score - a.score || b.likes - a.likes] };
  const hit = (p, q) => !q || [p.title, p.area, p.address, p.region, p.body, ...p.tags].join(' ').toLowerCase().includes(q.toLowerCase());
  const line = () => S.scope === 'domestic' ? '이번 외박, 어디로 갈까요?' : '이번 휴가, 어디로 갈까요?';

  App.views.explore = () => {
    const head = h('h1', null, line()), grid = h('div', { class: 'grid' }), cats = h('div', { class: 'cats', role: 'group', 'aria-label': '종류' });
    const count = h('p', { class: 'count', 'aria-live': 'polite' });
    const land = (key, name) => h('button', { type: 'button', class: 'land', 'data-scope': key, onclick: () => { if (S.scope === key) return; S.scope = key; S.region = ''; draw(); App.syncMap(); } }, name, h('small'));
    const lands = h('div', { class: 'lands', role: 'group', 'aria-label': '국내와 해외' }, land('domestic', '국내'), land('overseas', '해외'));
    const q = h('input', { type: 'search', id: 'q', value: S.q, placeholder: '장소, 지역, 태그로 찾기', 'aria-label': '찾기', autocomplete: 'off', enterkeyhint: 'search', oninput: () => { S.q = q.value.trim(); draw(true); clearTimeout(q.t); q.t = setTimeout(App.syncMap, 350); } });
    const region = h('select', { 'aria-label': '지역', onchange: () => { S.region = region.value; draw(); App.syncMap(); } });
    const sort = h('select', { 'aria-label': '정렬', onchange: () => { S.sort = sort.value; draw(true); } }, Object.entries(sorts).map(([k, [n]]) => h('option', { value: k, selected: k === S.sort }, n)));
    const el = h('div', { class: 'explore' }, lands,
      h('div', { class: 'band' }, head),
      h('div', { class: 'page' },
        h('form', { class: 'searchbar', role: 'search', onsubmit: e => { e.preventDefault(); q.blur(); } }, App.perch('hi'), icon('search'), q),
        cats,
        h('div', { class: 'map-slot' }), h('div', { class: 'tools' }, count, region, sort), grid,
        h('div', { class: 'share-box' }, App.perch('sit'), h('span', null, h('b', null, '다녀온 곳이 있나요?'), h('span', null, '다음에 나갈 생도에게 알려 주세요.')), h('a', { class: 'btn ghost small', href: '#/new' }, '여행지 올리기')),
        !App.store.live && banner()));

    function banner() {
      const b = h('p', { class: 'note' }, App.store.temp ? '이 브라우저는 저장을 막아 두어서, 창을 닫으면 글이 사라져요. ' : '체험판이라 글이 이 기기에만 저장돼요. ', App.store.hasSamples && h('button', { type: 'button', onclick: async () => { await App.store.clearSamples(); await App.refresh(); b.remove(); draw(); App.syncMap(); } }, '예시 글 지우기'));
      return b;
    }
    const list = () => App.posts.filter(p => p.scope === S.scope && (!S.cat || p.category === S.cat) && (!S.region || p.region === S.region) && hit(p, S.q)).sort(sorts[S.sort][1]);
    function draw(onlyList) {
      const here = App.posts.filter(p => p.scope === S.scope);
      if (!onlyList) {
        head.textContent = line();
        App.$$('.land', lands).forEach(t => { const k = t.dataset.scope; t.setAttribute('aria-pressed', String(k === S.scope)); t.querySelector('small').textContent = App.posts.filter(p => p.scope === k).length; });
        if (!cats.firstChild) cats.append(...[['', { label: '전체' }], ...Object.entries(App.CATS)].map(([k, c]) => h('button', { type: 'button', 'data-k': k, onclick: () => { S.cat = k; draw(); App.syncMap(); } }, c.label)));
        App.$$('button', cats).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === S.cat)));
        const by = {}; here.forEach(p => p.region && (by[p.region] = (by[p.region] || 0) + 1));
        region.replaceChildren(h('option', { value: '' }, '전체 지역'), ...Object.keys(by).sort((a, b) => by[b] - by[a] || a.localeCompare(b, 'ko')).map(r => h('option', { value: r }, r)));
        region.value = S.region;
      }
      const L = list();
      count.textContent = S.q || S.cat || S.region ? `${L.length}곳을 찾았어요` : `${L.length}곳`;
      grid.replaceChildren(...(L.length ? L.map(App.card) : [
        here.length ? App.empty('딱 맞는 곳이 아직 없어요', '지역이나 종류를 바꿔 보세요.', App.btn('전체 보기', () => { Object.assign(S, { cat: '', region: '', q: '' }); q.value = ''; draw(); App.syncMap(); }, 'ghost'), 'scope')
          : App.empty('첫 여행지를 기다리고 있어요', '다녀온 곳을 올리면 지도에 핀이 꽂혀요.', App.btn('여행지 올리기', () => App.go('#/new'), 'main', 'plus'), 'camera')]));
      App.$('.share-box', el).hidden = !here.length;
    }
    draw();
    return { el, title: '탐색', redraw: () => draw(), map: () => ({ posts: list(), scope: S.scope, key: S.scope + (S.region ? 'region' + S.region : '') + (S.q ? 'region?' + S.q : '') }), select: id => { const p = App.find(id); return p && App.mini(p); } };
  };

  App.views.saved = () => {
    const grid = h('div', { class: 'grid' }), sum = h('p');
    const el = h('div', { class: 'saved' }, h('div', { class: 'band' }, h('div', { class: 'head-row' }, h('div', null, h('h1', null, '관심 등록한 곳'), sum), App.chick('scope'))), h('div', { class: 'page' }, h('div', { class: 'map-slot' }), grid));
    const list = () => App.posts.filter(p => p.saved);
    const draw = () => { const L = list(); sum.textContent = L.length ? `가고 싶은 곳 ${L.length}곳` : '아직 비어 있어요'; el.classList.toggle('no-map', !L.length); App.$('.head-row .chick', el).hidden = !L.length; grid.replaceChildren(...(L.length ? L.map(App.card) : [App.empty('가고 싶은 곳을 모아 두세요', '글에 있는 책갈피를 누르면 여기에 모여요.', App.btn('둘러보기', () => App.go('#/'), 'main'), 'sleep')])); };
    draw();
    return { el, title: '관심', redraw: draw, map: () => { const L = list(); return { posts: L, scope: L.length && L.every(p => p.scope === 'domestic') ? 'domestic' : 'overseas', key: 'saved' + (L.some(p => p.scope === 'overseas') ? 'region' : '') }; }, select: id => { const p = App.find(id); return p && App.mini(p); } };
  };
})();
