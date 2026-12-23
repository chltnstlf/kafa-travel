/* 탐색(특박, 국내, 해외) + 관심 목록 */
(() => {
  const App = window.App, { h, icon } = App;
  const S = App.filter = { tab: App.season ? 'season' : 'domestic', scope: 'domestic', cat: '', theme: '', region: '', sort: 'new', q: '', tags: [], fresh: false };
  const plain = { cat: '', region: '', q: '', theme: '', tags: [], fresh: false };
  const sorts = { new: ['최신순', (a, b) => b.created_at.localeCompare(a.created_at)], like: ['좋아요순', (a, b) => b.likes - a.likes || b.score - a.score], score: ['평점순', (a, b) => b.score - a.score || b.likes - a.likes], near: ['가까운순', (a, b) => App.away(a) - App.away(b)] };
  const hit = (p, q) => !q || [p.title, p.area, p.address, p.region, p.body, ...p.tags].join(' ').toLowerCase().includes(q.toLowerCase());
  const line = () => S.theme ? App.THEMES[S.theme][1] : S.scope === 'domestic' ? '이번 외박, 어디로 갈까요?' : '이번 휴가, 어디로 갈까요?';
  const pickById = id => { const p = App.find(id); if (p) return App.mini(p); const a = App.findPick(id); return a && App.aiMini(a); };

  App.demoNote = after => {
    const b = h('p', { class: 'note' }, App.store.temp ? '이 브라우저는 저장을 막아 두어서, 창을 닫으면 글이 사라져요. ' : '체험판이라 글이 이 기기에만 저장돼요. ', App.store.hasSamples && h('button', { type: 'button', onclick: async () => { await App.store.clearSamples(); await App.refresh(); b.remove(); after(); } }, '예시 글 지우기'));
    return b;
  };
  /* 테마로 모아 보기. 크리스마스·새해는 특박 화면으로 */
  App.openTheme = t => {
    const s = App.SEASONS.find(s => s.tag === t);
    if (s) { S.tab = 'season'; Object.assign(App.seasonState, { key: s.key, day: '', theme: '' }); }
    else { if (S.tab === 'season') S.scope = 'domestic'; const has = k => App.posts.some(p => p.scope === k && p.tags.includes(t)); if (!has(S.scope) && has('overseas')) S.scope = 'overseas'; Object.assign(S, plain, { tab: S.scope, theme: t }); }
    App.remount('#/');
  };
  /* 미리 채운 글쓰기 */
  App.compose = preset => { App.preset = preset; if (location.hash === '#/new') return; App.go('#/new'); };

  App.views.explore = () => {
    const land = (key, name) => h('button', { type: 'button', class: 'land' + (key === 'season' ? ' now' : ''), 'data-scope': key, onclick: () => { if (S.tab === key) return; S.tab = key; if (key !== 'season') { S.scope = key; S.region = ''; } show(); App.syncMap(); scrollTo(0, 0); } }, name, key !== 'season' && h('small'));
    const lands = h('div', { class: 'lands', role: 'group', 'aria-label': '무엇을 볼까요' }, App.season && land('season', App.season.tab), land('domestic', '국내'), land('overseas', '해외'));
    const holder = h('div'), el = h('div', { class: 'explore' }, lands, holder);
    let season = null, list = null;
    function show() {
      if (S.tab === 'season' && !App.season) S.tab = 'domestic';
      const v = S.tab === 'season' ? season ||= App.seasonView() : list ||= listView();
      if (holder.firstChild !== v.el) holder.replaceChildren(v.el);
      App.$$('.land', lands).forEach(t => { const k = t.dataset.scope, n = t.querySelector('small'); t.setAttribute('aria-pressed', String(k === S.tab)); if (n) n.textContent = App.posts.filter(p => p.scope === k).length; });
      v.draw();
    }
    show();
    const cur = () => S.tab === 'season' ? season : list;
    return { el, title: '탐색', redraw: show, map: () => cur().map(), select: pickById };
  };

  function listView() {
    const head = h('h1'), grid = h('div', { class: 'grid' }), cats = h('div', { class: 'cats', role: 'group', 'aria-label': '종류' }), perch = h('span');
    const count = h('p', { class: 'count', 'aria-live': 'polite' }), ai = h('section', { class: 'ai-box' });
    const again = () => { draw(); App.syncMap(); }, fold = App.foldButton(() => draw(true));
    const strip = App.themeStrip(t => { S.theme = t; again(); });
    const q = h('input', { type: 'search', id: 'q', value: S.q, placeholder: '장소, 지역, 태그로 찾기', 'aria-label': '찾기', autocomplete: 'off', enterkeyhint: 'search', oninput: () => { S.q = q.value.trim(); draw(true); clearTimeout(q.t); q.t = setTimeout(App.syncMap, 350); } });
    const region = h('select', { 'aria-label': '지역', onchange: () => { S.region = region.value; again(); } });
    /* 가까운순은 현재 위치를 허락했을 때만. 거절하면 보던 순서로 돌아감 */
    async function order() {
      const was = S.sort; if (sort.value === 'near') { sort.disabled = true; try { await App.locate(); } catch (e) { sort.value = was; return App.fail(e); } finally { sort.disabled = false; } }
      S.sort = sort.value; draw(true);
    }
    const sort = h('select', { 'aria-label': '정렬', onchange: order }, Object.entries(sorts).map(([k, [n]]) => h('option', { value: k, selected: k === S.sort }, n)));
    /* 조건(태그)은 누르면 펼쳐지고, 고른 것을 모두 갖춘 글만 남김 */
    let open = false; const chip = (on, text, run, ic, more) => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(!!on), ...more, onclick: run }, ic && icon(ic), text), quick = h('div', { class: 'handy' }), conds = h('div', { class: 'chips conds', role: 'group', 'aria-label': '조건' });
    function drawQuick(here, L) {
      const fresh = here.filter(App.isNew).length, has = App.TAGS.filter(t => S.tags.includes(t) || here.some(p => p.tags.includes(t))); if (!fresh) S.fresh = false;
      quick.replaceChildren(...[has.length > 0 && chip(S.tags.length, S.tags.length ? `조건 ${S.tags.length}` : '조건', () => { open = !open; draw(true); }, open ? 'up' : 'down', { 'aria-pressed': null, class: 'chip' + (S.tags.length ? ' on' : ''), 'aria-expanded': String(open) }), fresh > 0 && chip(S.fresh, `새 글 ${fresh}`, () => { S.fresh = !S.fresh; again(); }), L.length > 1 && chip(false, '골라 주기', () => App.draw(list()), 'plane', { 'aria-pressed': null })].filter(Boolean));
      quick.hidden = !quick.firstChild; conds.hidden = !open || !has.length; conds.replaceChildren(...has.map(t => chip(S.tags.includes(t), t, () => { S.tags = S.tags.includes(t) ? S.tags.filter(x => x !== t) : [...S.tags, t]; again(); })));
    }
    const el = h('div', null,
      h('div', { class: 'band' }, head),
      h('div', { class: 'page' },
        h('form', { class: 'searchbar', role: 'search', onsubmit: e => { e.preventDefault(); q.blur(); } }, perch, icon('search'), q),
        strip.el, cats, quick, conds,
        h('div', { class: 'map-slot' }), h('div', { class: 'tools' }, count, fold, region, sort), grid, ai,
        h('div', { class: 'share-box' }, App.perch('sit'), h('span', null, h('b', null, '다녀온 곳이 있나요?'), h('span', null, '다음에 나갈 생도에게 알려 주세요.')), h('a', { class: 'btn ghost small', href: '#/new' }, '여행지 올리기')),
        !App.store.live && App.demoNote(again)));

    const list = () => App.posts.filter(p => p.scope === S.scope && (!S.cat || p.category === S.cat) && (!S.theme || p.tags.includes(S.theme)) && (!S.region || p.region === S.region) && (!S.fresh || App.isNew(p)) && S.tags.every(t => p.tags.includes(t)) && hit(p, S.q)).sort(sorts[S.sort][1]);
    /* 테마를 골랐을 때만, 지금 갈 수 있는 AI 추천을 생도 글 아래에 보여 줌 */
    const picks = () => !S.theme || S.scope !== 'domestic' || S.cat || S.q || S.fresh || S.tags.length ? [] : App.PICKS.filter(p => p.to >= App.today() && p.themes.includes(S.theme) && (!S.region || p.region === S.region));
    function draw(onlyList) {
      const here = App.posts.filter(p => p.scope === S.scope);
      if (!onlyList) {
        head.replaceChildren(...(S.theme === App.HOT ? ['겨울엔 역시 ', App.themeName(S.theme)] : [line()]));
        const pose = S.theme ? 'th-' + App.THEMES[S.theme][0] : App.santa ? 'santa-hi' : 'hi';
        if (perch.dataset.pose !== pose) { perch.dataset.pose = pose; perch.replaceChildren(App.perch(pose)); }
        strip.paint(S.theme, t => here.filter(p => p.tags.includes(t)).length);
        if (!cats.firstChild) cats.append(...[['', { label: '전체' }], ...Object.entries(App.CATS)].map(([k, c]) => h('button', { type: 'button', 'data-k': k, onclick: () => { S.cat = k; again(); } }, c.label)));
        App.$$('button', cats).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === S.cat)));
        const by = {}; here.forEach(p => p.region && (by[p.region] = (by[p.region] || 0) + 1)); if (S.region && !by[S.region]) S.region = '';
        region.replaceChildren(h('option', { value: '' }, '전체 지역'), ...Object.keys(by).sort((a, b) => by[b] - by[a] || a.localeCompare(b, 'ko')).map(r => h('option', { value: r }, r)));
        region.value = S.region; if (q.value.trim() !== S.q) q.value = S.q;
      }
      const fresh = here.some(App.isNew); if (!fresh) S.fresh = false; S.tags = S.tags.filter(t => here.some(p => p.tags.includes(t)));
      const L = list(), A = picks(); App.foldable(fold, L.length); drawQuick(here, L); App.showAway = S.sort === 'near';
      count.textContent = `${L.length}곳`;
      grid.replaceChildren(...(L.length ? L.map(App.card) : [
        !here.length ? App.empty('첫 여행지를 기다리고 있어요', '다녀온 곳을 올리면 지도에 핀이 꽂혀요.', App.btn('여행지 올리기', () => App.go('#/new'), 'main', 'plus'), 'camera')
          : S.theme && !S.cat && !S.region && !S.q && !S.tags.length && !S.fresh ? App.empty(`${S.theme} 글이 아직 없어요`, '다녀온 곳이 있으면 첫 번째로 알려 주세요.', App.btn('여행지 올리기', () => App.compose({ scope: S.scope, tags: [S.theme] }), 'main', 'plus'), S.theme === App.HOT ? 'bangeo-eat' : 'th-' + App.THEMES[S.theme][0])
          : App.empty('딱 맞는 곳이 아직 없어요', '지역이나 종류, 조건을 바꿔 보세요.', App.btn('전체 보기', () => { Object.assign(S, plain); q.value = ''; again(); }, 'ghost'), 'scope')]));
      ai.hidden = !A.length; ai.replaceChildren(...(A.length ? [h('div', { class: 'row-head' }, h('h2', null, 'AI 추천', h('small', null, `${A.length}곳`)), App.chick(S.theme === App.HOT && L.length ? 'bangeo-eat' : App.santa ? 'santa-map' : 'map')), App.aiNote(), h('div', { class: 'picks' }, A.map((p, i) => App.pickCard(p, null, i)))] : []));
      App.$('.share-box', el).hidden = !here.length;
    }
    return { el, draw, map: () => { const L = list(), narrow = S.region || S.q; return { posts: [...L, ...picks()], scope: S.scope, key: S.scope + S.theme + (S.region ? 'region' + S.region : '') + (S.q ? 'region?' + S.q : '') + (S.theme && S.scope === 'overseas' && !narrow ? 'region' : '') }; } };
  }

  /* 한 사람이 쓴 글. 익명으로 올린 글은 누가 썼는지 서버가 알려 주지 않으므로 여기에 나오지 않음 */
  App.views.by = who => {
    const grid = h('div', { class: 'grid' }), sum = h('p'), fold = App.foldButton(() => draw()), list = () => App.posts.filter(p => p.author === who);
    const el = h('article', { class: 'saved' }, h('div', { class: 'detail-tools' }, h('button', { type: 'button', class: 'round', 'aria-label': '돌아가기', onclick: App.back }, App.icon('back'))),
      h('div', { class: 'band' }, h('div', { class: 'head-row' }, h('div', null, h('h1', { tabindex: -1 }, who), sum), App.chick(App.santa ? 'hat-hi' : 'salute'))), h('div', { class: 'page' }, h('div', { class: 'map-slot' }), h('div', { class: 'fold-row' }, fold), grid));
    const draw = () => { const L = list(); App.foldable(fold, L.length); sum.textContent = L.length ? `올린 곳 ${L.length}곳, 받은 좋아요 ${L.reduce((n, p) => n + p.likes, 0)}개` : '올린 곳이 아직 없어요'; el.classList.toggle('no-map', !L.length); grid.replaceChildren(...(L.length ? L.map(App.card) : [App.empty('이름을 걸고 올린 글이 없어요', '익명으로 올린 글은 여기에 나오지 않아요.', App.btn('돌아가기', App.back, 'main'), 'sleep')])); };
    draw();
    return { el, title: who, redraw: draw, map: () => { const L = list(); return { posts: L, scope: L.length && L.every(p => p.scope === 'domestic') ? 'domestic' : 'overseas', key: 'by' + who + (L.some(p => p.scope === 'overseas') ? 'region' : '') }; }, select: id => { const p = App.find(id); return p && App.mini(p); } };
  };

  App.views.saved = () => {
    const grid = h('div', { class: 'grid' }), sum = h('p'), fold = App.foldButton(() => draw());
    const el = h('div', { class: 'saved' }, h('div', { class: 'band' }, h('div', { class: 'head-row' }, h('div', null, h('h1', null, '관심 등록한 곳'), sum), App.chick(App.santa ? 'hat-scope' : 'scope'))), h('div', { class: 'page' }, h('div', { class: 'map-slot' }), h('div', { class: 'fold-row' }, fold), grid));
    const list = () => App.posts.filter(p => p.saved);
    const draw = () => { const L = list(); App.foldable(fold, L.length); sum.textContent = L.length ? `가고 싶은 곳 ${L.length}곳` : '아직 비어 있어요'; el.classList.toggle('no-map', !L.length); App.$('.head-row .chick', el).hidden = !L.length; grid.replaceChildren(...(L.length ? L.map(App.card) : [App.empty('가고 싶은 곳을 모아 두세요', '글에 있는 책갈피를 누르면 여기에 모여요.', App.btn('둘러보기', () => App.go('#/'), 'main'), App.santa ? 'hat-cocoa' : 'sleep')])); };
    draw();
    return { el, title: '관심', redraw: draw, map: () => { const L = list(); return { posts: L, scope: L.length && L.every(p => p.scope === 'domestic') ? 'domestic' : 'overseas', key: 'saved' + (L.some(p => p.scope === 'overseas') ? 'region' : '') }; }, select: id => { const p = App.find(id); return p && App.mini(p); } };
  };
})();
