/* 좋아요 랭킹: 좋아요가 많을수록 비행운이 길게 남음 */
(() => {
  const App = window.App, { h, icon } = App;
  const S = { scope: '', cat: '', when: '' };
  App.views.rank = () => {
    const ol = h('ol', { class: 'ranks' });
    const group = (name, key, items) => h('div', { class: 'seg', role: 'group', 'aria-label': name }, items.map(([k, n]) => h('button', { type: 'button', 'data-k': k, onclick: e => { S[key] = k; draw(); App.syncMap(); } }, n)));
    const g1 = group('국내와 해외', 'scope', [['', '전체'], ['domestic', '국내'], ['overseas', '해외']]), g2 = group('기간', 'when', [['', '전체 기간'], ['30', '최근 한 달']]);
    const cat = h('select', { 'aria-label': '종류', onchange: () => { S.cat = cat.value; draw(); App.syncMap(); } }, [['', '모든 종류'], ...Object.entries(App.CATS).map(([k, c]) => [k, c.label])].map(([k, n]) => h('option', { value: k, selected: S.cat === k }, n)));
    const el = h('div', { class: 'rank' }, h('div', { class: 'band with-chick' }, h('h1', null, '좋아요 랭킹'), h('p', { class: 'band-sub' }, '좋아요를 많이 받을수록 비행운이 길어져요'), App.chick('star')), h('div', { class: 'page' }, h('div', { class: 'tools wrap' }, g1, g2, cat), ol));
    const list = () => App.posts.filter(p => p.likes > 0 && (!S.scope || p.scope === S.scope) && (!S.cat || p.category === S.cat) && (!S.when || Date.now() - new Date(p.created_at) < 30 * 864e5))
      .sort((a, b) => b.likes - a.likes || b.score - a.score || b.created_at.localeCompare(a.created_at)).slice(0, 50);
    function draw() {
      for (const [g, k] of [[g1, 'scope'], [g2, 'when']]) App.$$('button', g).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === S[k])));
      const L = list(), top = L[0]?.likes || 1; let place = 0;
      ol.replaceChildren(...(L.length ? L.map((p, i) => {
        if (!i || L[i - 1].likes !== p.likes) place = i + 1;
        return h('li', { class: place <= 3 ? 'top top' + place : '', value: place },
          h('a', { href: `#/p/${p.id}` }, h('span', { class: 'no' }, place), h('span', { class: 'rank-pic' }, App.photoOf(p)),
            h('span', { class: 'rank-text' }, h('b', null, p.title), h('small', null, `${p.area || p.region} ${App.CATS[p.category].label}`), App.tag(p))),
          App.likeButton(p),
          h('span', { class: 'trail', 'aria-hidden': 'true', style: { '--w': `${Math.max(4, p.likes / top * 100)}%`, '--d': `${Math.min(i, 9) * 45}ms` } }, place === 1 ? h('span', { class: 'fly' }, h('span', { class: 'scarf-wave' }), h('img', { src: 'assets/chick/fly.webp', alt: '' })) : icon('plane')));
      }) : [h('li', { class: 'bare' }, App.empty('아직 순위가 없어요', '마음에 드는 글에 좋아요를 눌러 주세요.', App.btn('둘러보기', () => App.go('#/'), 'main'), 'sleep'))]));
    }
    draw();
    return { el, title: '랭킹', redraw: draw, map: () => { const L = list().slice(0, 10); return { posts: L, scope: S.scope === 'domestic' ? 'domestic' : 'overseas', key: 'rank' + S.scope + (S.scope === 'domestic' ? '' : 'region') }; }, select: id => { const p = App.find(id); return p && App.mini(p); } };
  };
})();
