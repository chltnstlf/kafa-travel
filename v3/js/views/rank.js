/* 좋아요 랭킹: 좋아요가 많을수록 비행운이 길게 남음 */
(() => {
  const App = window.App, { h, icon } = App;
  const S = { scope: '', cat: '', when: '' };
  App.views.rank = () => {
    const ol = h('ol', { class: 'ranks' });
    const tabs = h('div', { class: 'tabs', role: 'group', 'aria-label': '국내와 해외' }, [['', '전체'], ['domestic', '국내'], ['overseas', '해외']].map(([k, n]) => h('button', { type: 'button', 'data-k': k, onclick: () => { S.scope = k; draw(); App.syncMap(); } }, n)));
    const pick = (name, key, items) => { const s = h('select', { 'aria-label': name, onchange: () => { S[key] = s.value; draw(); App.syncMap(); } }, items.map(([k, n]) => h('option', { value: k, selected: S[key] === k }, n))); return s; };
    const count = h('p', { class: 'count', 'aria-live': 'polite' });
    const el = h('div', { class: 'rank' }, tabs, h('div', { class: 'band' }, h('h1', null, '좋아요 랭킹')),
      h('div', { class: 'page' }, h('div', { class: 'tools' }, count, pick('종류', 'cat', [['', '모든 종류'], ...Object.entries(App.CATS).map(([k, c]) => [k, c.label])]), pick('기간', 'when', [['', '전체 기간'], ['30', '최근 한 달']])), ol));
    const list = () => App.posts.filter(p => p.likes > 0 && (!S.scope || p.scope === S.scope) && (!S.cat || p.category === S.cat) && (!S.when || Date.now() - new Date(p.created_at) < 30 * 864e5))
      .sort((a, b) => b.likes - a.likes || b.score - a.score || b.created_at.localeCompare(a.created_at)).slice(0, 50);
    function draw() {
      App.$$('button', tabs).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === S.scope)));
      const L = list(), top = L[0]?.likes || 1; let place = 0;
      count.textContent = L.length ? `${L.length}곳` : '';
      ol.replaceChildren(...(L.length ? L.map((p, i) => {
        if (!i || L[i - 1].likes !== p.likes) place = i + 1;
        return h('li', { class: place <= 3 ? 'top top' + place : '', value: place },
          h('a', { href: `#/p/${p.id}` }, h('span', { class: 'no' }, place), App.thumb(p), h('span', { class: 'rank-text' }, h('b', null, p.title), App.meta({ ...p, sample: false }), App.tag(p))),
          App.likeButton(p),
          h('span', { class: 'trail', 'aria-hidden': 'true', style: { '--w': Math.max(.06, p.likes / top).toFixed(3), '--d': `${Math.min(i, 9) * 40}ms` } }, place === 1 ? h('span', { class: 'fly' }, h('span', { class: 'scarf-wave' }), h('img', { src: 'assets/chick/fly.webp', alt: '', width: 560, height: 416 })) : icon('plane')));
      }) : [h('li', { class: 'bare' }, App.empty('아직 순위가 없어요', '마음에 드는 글에 좋아요를 눌러 주세요.', App.btn('둘러보기', () => App.go('#/'), 'main'), 'coffee'))]));
    }
    draw();
    return { el, title: '랭킹', redraw: draw, map: () => { const L = list().slice(0, 10); return { posts: L, scope: S.scope === 'domestic' ? 'domestic' : 'overseas', key: 'rank' + S.scope + (S.scope === 'domestic' ? '' : 'region') }; }, select: id => { const p = App.find(id); return p && App.mini(p); } };
  };
})();
