/* 특박 화면: 날짜별 계획 → 생도 추천(먼저) → AI 추천(아래에 따로) */
(() => {
  const App = window.App, { h, icon } = App;
  /* 하루 계획 길찾기: 휴대폰은 네이버 지도 앱, 컴퓨터는 카카오맵(네이버는 들를 곳을 모두 넣는 웹 주소를 안내하지 않음) */
  const way = stops => { const n = App.geo.naverRoute(stops); return h('a', { class: 'link', ...(n || { href: App.geo.kakaoRoute(stops), target: '_blank', rel: 'noopener' }) }, n ? '네이버 지도로 길찾기' : '카카오맵에서 길찾기'); };

  /* ---------- 날짜별 계획. 이 기기에만 저장 ---------- */
  const KEY = 'travel.plan'; let plan = {};
  try { plan = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* 저장이 막혀 있음 */ }
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(plan)); } catch { /* 저장이 막혀 있음 */ } };
  App.plan = {
    of: day => (plan[day] || []).filter(x => x.ai ? App.findPick(x.id) : App.find(x.id) || !App.posts.length),
    has: (day, id) => (plan[day] || []).some(x => x.id === id),
    flip(day, p) { const on = !App.plan.has(day, p.id), { id, ai, title, area, region, lat, lng } = p; plan[day] = on ? [...(plan[day] || []), { id, ai: !!ai, title, area: area || region, lat, lng }] : plan[day].filter(x => x.id !== id); keep(); return on; },
  };

  /* ---------- AI 추천 한 칸 ---------- */
  const review = p => App.compose({ category: p.category, title: p.title, tags: [...p.themes.slice(0, 3), ...App.SEASONS.filter(s => App.filter.tab === 'season' && s.key === S.key).map(s => s.tag)], place: { name: p.title, poi: true, lat: p.lat, lng: p.lng, geo: 'pin', scope: 'domestic', region: p.region, area: p.area, address: p.area } });
  const DISH = ['bangeo-plate', 'bangeo-jump', 'bangeo-slice'];
  App.pickCard = (p, put, i = 0) => h('article', { class: 'aipick', 'data-id': p.id, onmouseenter: () => App.wide.matches && App.stage.hover(p.id) },
    h('p', { class: 'meta' }, h('span', { class: 'ai' }, 'AI 추천'), h('span', { class: 'area' }, p.area), h('a', { class: 'src', href: p.src, target: '_blank', rel: 'noopener', 'aria-label': `${p.title} 출처` }, '출처')),
    App.fishy(p) && App.fish(DISH[i % 3], 'dish'), h('h3', null, p.title), h('p', { class: 'say-ai' }, p.text),
    h('dl', null, h('dt', null, '시간'), h('dd', null, p.when), h('dt', null, '비용'), h('dd', null, p.cost)),
    h('footer', null, put, h('a', { class: 'link', ...App.pickMap(p), 'aria-label': `${p.title} 지도` }, '지도'),
      h('a', { class: 'link', href: App.pickSearch(p), target: '_blank', rel: 'noopener', 'aria-label': `${p.title} 최신 정보 찾기` }, '최신 정보'),
      h('button', { type: 'button', class: 'link', onclick: () => review(p) }, '후기 쓰기')));
  App.aiMini = p => h('div', { class: 'mini' }, h('span', null, h('span', { class: 'meta' }, h('span', { class: 'ai' }, 'AI 추천'), h('span', { class: 'area' }, p.area)), h('b', null, p.title), h('span', { class: 'mini-when' }, p.when)), h('a', { class: 'round', ...App.pickMap(p), 'aria-label': `${p.title} 지도 앱으로 열기` }, icon('out')));
  App.aiNote = () => h('p', { class: 'ai-note' }, `생도 후기가 아니라 AI가 ${App.PICKS_CHECKED}에 기사와 안내 글을 찾아 정리했어요. 시간과 요금은 가기 전에 ‘최신 정보’에서 확인하세요.`);

  /* ---------- 화면 ---------- */
  const S = App.seasonState = { key: App.season?.key, day: '', theme: '', all: false };
  App.seasonView = () => {
    const now = () => App.SEASONS.find(s => s.key === S.key) || App.season;
    const first = s => s.days.find(d => d >= App.today()) || s.days[0];
    S.day = now().days.includes(S.day) ? S.day : first(now());
    const text = d => { const n = App.dayName(d); return `${n.d}일`; };

    const head = h('h1'), bird = h('span', { class: 'hero-bird' });
    const which = App.SEASONS.length > 1 && h('div', { class: 'seg which', role: 'group', 'aria-label': '언제' }, App.SEASONS.map(s => h('button', { type: 'button', 'data-k': s.key, onclick: () => { S.key = s.key; S.day = first(s); S.all = false; draw(); App.syncMap(); } }, s.tag)));
    const days = h('div', { class: 'days', role: 'group', 'aria-label': '날짜' }), mine = h('div', { class: 'plan', 'aria-live': 'polite' });
    const strip = App.themeStrip(t => { S.theme = t; S.all = false; draw(); App.syncMap(); });
    const cadets = h('div', { class: 'grid' }), lead = h('p', { class: 'lead-in' }), title = h('h2'), more = h('div', { class: 'more-row' }), fold = App.foldButton(() => draw());
    const aiTitle = h('h2'), aiBird = h('span', { class: 'ai-bird' }), ais = h('div', { class: 'picks' });
    const el = h('div', { class: 'season' },
      h('div', { class: 'garland', 'aria-hidden': 'true' }),
      h('div', { class: 'band' }, which, head),
      h('div', { class: 'page' },
        h('div', { class: 'day-box' }, bird, days, mine),
        strip.el,
        h('section', { class: 'cadets' }, h('div', { class: 'row-head' }, title, App.btn('나도 추천하기', () => App.compose({ tags: [now().tag, ...(S.theme ? [S.theme] : [])] }), 'main small', 'plus')), lead, h('div', { class: 'map-slot' }), h('div', { class: 'fold-row' }, fold), cadets, more),
        h('section', { class: 'ai-box' }, h('div', { class: 'row-head' }, aiTitle, aiBird), App.aiNote(), ais),
        h('div', { class: 'scene' }, App.santa ? [App.chick('hat-lights'), App.chick('tree'), App.chick('santa-sack')] : App.chick('hanbok'), h('p', null, App.santa ? '메리 크리스마스! 조심히 다녀와요.' : '새해 복 많이 받아요. 조심히 다녀와요.')),
        !App.store.live && App.demoNote(() => { draw(); App.syncMap(); })));

    const posts = () => { const t = now().tag, on = p => +p.tags.includes(t); return App.posts.filter(p => p.scope === 'domestic' && (!S.theme || p.tags.includes(S.theme))).sort((a, b) => on(b) - on(a) || b.likes - a.likes || b.score - a.score); };
    const picks = () => App.PICKS.filter(p => App.pickOpen(p, S.day) && (!S.theme || p.themes.includes(S.theme)));
    const putBtn = p => {
      const on = App.plan.has(S.day, p.id);
      return h('button', { type: 'button', class: 'put', 'aria-pressed': String(on), 'aria-label': `${p.title} ${text(S.day)} 계획에 ${on ? '담겨 있음, 빼기' : '담기'}`, onclick: e => { e.preventDefault(); const put = App.plan.flip(S.day, p), full = put && now().days.every(d => App.plan.of(d).length); draw(); if (full) sleigh(); else App.toast(put ? `${text(S.day)} 계획에 담았어요.` : `${text(S.day)} 계획에서 뺐어요.`); App.$(`[data-id="${p.id}"] .put`, el)?.focus({ preventScroll: true }); } }, icon(on ? 'dayok' : 'day'), on ? '담았어요' : `${text(S.day)}에 담기`);
    };
    /* 나흘이 다 차면 썰매가 지나감 */
    function sleigh() {
      App.toast('나흘 계획이 다 찼어요! 조심히 다녀와요.', null, App.santa ? 'santa-jump' : 'hanbok');
      if (App.calm() === 'auto' || !App.santa) return;
      const s = h('div', { class: 'sleigh', 'aria-hidden': 'true' }, App.chick('santa-sleigh')); document.body.append(s); setTimeout(() => s.remove(), 4200);
    }
    function drawPlan() {
      const L = App.plan.of(S.day), n = App.dayName(S.day);
      mine.replaceChildren(...(L.length ? [
        h('ol', null, L.map(x => h('li', null, x.ai ? h('span', null, h('b', null, x.title), h('small', null, x.area)) : h('a', { href: `#/p/${x.id}` }, h('b', null, x.title), h('small', null, x.area)), h('button', { type: 'button', class: 'round', 'aria-label': `${x.title} 빼기`, onclick: () => { App.plan.flip(S.day, x); draw(); } }, icon('x'))))),
        L.length > 1 && way(L.map(x => ({ name: x.title, lat: x.lat, lng: x.lng })))].filter(Boolean)
        : [h('p', null, `${n.d}일 ${n.w}요일은 아직 비어 있어요. 아래에서 마음에 드는 곳을 담아 보세요.`)]));
    }
    function draw() {
      const s = now(), P = posts(), A = picks(), tagged = P.filter(p => p.tags.includes(s.tag)).length;
      head.textContent = s.title; el.dataset.season = s.key;
      const hot = S.theme === App.HOT, stand = (box, pose) => { if (box.dataset.pose !== pose) { box.dataset.pose = pose; box.replaceChildren(App.chick(pose)); } };
      stand(bird, hot ? 'th-bangeo' : s.pose); stand(aiBird, hot ? 'bangeo-eat' : App.santa ? 'santa-map' : 'map');
      if (which) App.$$('button', which).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === s.key)));
      days.replaceChildren(...s.days.map(d => { const n = App.dayName(d), c = App.plan.of(d).length; return h('button', { type: 'button', class: 'day' + (n.red ? ' red' : n.blue ? ' blue' : '') + (d < App.today() ? ' past' : ''), 'aria-pressed': String(d === S.day), 'aria-label': `${n.d}일 ${n.w}요일${c ? `, ${c}곳 담음` : ''}`, onclick: () => { S.day = d; draw(); App.syncMap(); App.$('[aria-pressed=true]', days)?.focus({ preventScroll: true }); } }, h('b', null, n.d), h('span', null, n.w), h('i', { 'aria-hidden': 'true' }, c ? `${c}곳` : '')); }));
      drawPlan();
      strip.paint(S.theme, t => App.posts.filter(p => p.scope === 'domestic' && p.tags.includes(t)).length + App.PICKS.filter(p => App.pickOpen(p, S.day) && p.themes.includes(t)).length);
      title.replaceChildren('생도 추천', P.length ? h('small', null, P.length) : '');
      lead.textContent = !P.length ? '' : S.theme && !tagged ? `생도들이 올린 ${S.theme} 여행지예요.` : tagged ? `${s.tag}에 간 곳이 먼저 나와요.` : `${s.tag} 추천이 아직 없어서, 좋아요가 많은 국내 여행지를 먼저 보여 드려요.`;
      const shown = S.all ? P : P.slice(0, App.folded ? 20 : 6); App.foldable(fold, P.length);
      cadets.replaceChildren(...(shown.length ? shown.map(p => { const c = App.card(p); App.$('footer', c)?.append(putBtn(p)); return c; })
        : [App.empty(S.theme ? `${S.theme} 추천을 기다리고 있어요` : '첫 추천을 기다리고 있어요', '동기에게 알려 주고 싶은 곳을 올려 주세요.', A.length > 0 && App.btn(`AI 추천 ${A.length}곳 보기`, () => aiTitle.scrollIntoView({ behavior: App.calm(), block: 'center' }), 'ghost'), App.santa ? 'hat-gift' : 'camera')]));
      more.replaceChildren(...(P.length > shown.length ? [App.btn(`생도 추천 ${P.length - shown.length}곳 더 보기`, () => { S.all = true; draw(); }, 'ghost')] : []));
      aiTitle.replaceChildren('AI 추천', h('small', null, `${text(S.day)}에 여는 ${A.length}곳`));
      ais.replaceChildren(...(A.length ? A.map((p, i) => App.pickCard(p, putBtn(p), i)) : [h('p', { class: 'dim' }, `${text(S.day)}에 여는 ${S.theme || ''} 추천은 아직 없어요. 다른 날짜나 테마를 눌러 보세요.`)]));
    }
    draw();
    return { el, draw, map: () => ({ posts: [...posts(), ...picks()], scope: 'domestic', key: 'season' + S.key + S.day + S.theme }) };
  };
})();
