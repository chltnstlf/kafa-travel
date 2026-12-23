/* 좋아요 랭킹: 시상대 위의 보라매 셋, 아래는 좋아요만큼 길어지는 비행운 */
(() => {
  const App = window.App, { h, icon } = App;
  const S = { scope: '', cat: '', theme: '', when: '' };
  /* 1등은 트로피를 들고 웃고, 2등은 1등을 올려다보고, 3등은 동메달을 자랑함 */
  const POSE = [, 'win', 'second', 'third'];
  const step = (p, place) => h('a', { class: 'step step' + place, href: `#/p/${p.id}`, 'aria-label': `${place}등 ${p.title}, 좋아요 ${p.likes}개` }, App.chick(POSE[place]),
    h('span', { class: 'block-top' }, h('strong', null, place), h('b', null, p.title), App.by(p, true), h('span', { class: 'hearts' }, icon('heart'), p.likes)));
  const free = place => h('a', { class: `step step${place} free`, href: '#/new' }, h('span', { class: 'block-top' }, h('strong', null, place), h('b', null, '빈자리'), h('span', null, '내 글 올리기')));
  /* 내 글이 한 칸 올라가려면 몇 개가 더 필요한지 */
  const nudge = (L, rank) => {
    const i = L.findIndex(p => p.mine), say = (text, href) => h('a', { class: 'nudge', href }, h('span', null, text), icon('next'));
    if (i < 0) return say('내 글을 올리고 1등에 도전해 보세요.', '#/new');
    const p = L[i], up = L.filter(q => q.likes > p.likes).at(-1);
    return say(up ? `내 글 ‘${p.title}’은(는) 지금 ${rank(p)}등. 좋아요 ${up.likes - p.likes + 1}개를 더 받으면 ${rank(up)}등이에요.` : `내 글 ‘${p.title}’이(가) 지금 1등이에요!`, `#/p/${p.id}`);
  };
  App.views.rank = () => {
    const podium = h('div', { class: 'podium' }), push = h('div');
    const ol = h('ol', { class: 'ranks' });
    const tabs = h('div', { class: 'tabs', role: 'group', 'aria-label': '국내와 해외' }, [['', '전체'], ['domestic', '국내'], ['overseas', '해외']].map(([k, n]) => h('button', { type: 'button', 'data-k': k, onclick: () => { S.scope = k; draw(); App.syncMap(); } }, n)));
    const pick = (name, key, items) => { const s = h('select', { 'aria-label': name, onchange: () => { S[key] = s.value; draw(); App.syncMap(); } }, items.map(([k, n]) => h('option', { value: k, selected: S[key] === k }, n))); return s; };
    const count = h('p', { class: 'count', 'aria-live': 'polite' });
    const el = h('div', { class: 'rank' }, tabs, h('div', { class: 'band' }, h('h1', null, '좋아요 랭킹')),
      h('div', { class: 'page' }, h('div', { class: 'tools' }, count, pick('종류', 'cat', [['', '모든 종류'], ...Object.entries(App.CATS).map(([k, c]) => [k, c.label])]), pick('테마', 'theme', [['', '모든 테마'], ...Object.keys(App.THEMES).map(t => [t, t === App.HOT ? `*${t}*` : t])]), pick('기간', 'when', [['', '전체 기간'], ['30', '최근 한 달']])), podium, push, ol));
    const list = () => App.posts.filter(p => p.likes > 0 && (!S.scope || p.scope === S.scope) && (!S.cat || p.category === S.cat) && (!S.theme || p.tags.includes(S.theme)) && (!S.when || Date.now() - new Date(p.created_at) < 30 * 864e5))
      .sort((a, b) => b.likes - a.likes || b.score - a.score || b.created_at.localeCompare(a.created_at)).slice(0, 50);
    function draw() {
      App.$$('button', tabs).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === S.scope)));
      const L = list(), top = L[0]?.likes || 1; let place = 0;
      count.textContent = L.length ? `${L.length}곳` : '';
      const rank = p => 1 + L.filter(q => q.likes > p.likes).length;
      podium.hidden = !L.length; podium.replaceChildren(...[1, 0, 2].map(i => L[i] ? step(L[i], rank(L[i])) : free(i + 1)));
      push.replaceChildren(...(L.length ? [nudge(L, rank)] : []));
      ol.replaceChildren(...(L.length ? L.map((p, i) => {
        if (!i || L[i - 1].likes !== p.likes) place = i + 1;
        return h('li', { class: place <= 3 ? 'top top' + place : '', value: place },
          h('a', { href: `#/p/${p.id}` }, h('span', { class: 'no' }, place), App.thumb(p), h('span', { class: 'rank-text' }, h('b', null, p.title), App.meta({ ...p, sample: false }), App.by(p, true))),
          App.likeButton(p),
          h('span', { class: 'trail', 'aria-hidden': 'true', style: { '--w': Math.max(.06, p.likes / top).toFixed(3), '--d': `${Math.min(i, 9) * 40}ms` } }, place === 1 ? h('img', { class: 'pilot', src: 'assets/chick/pilot.webp', alt: '', width: 440, height: 345 }) : place <= 3 ? h('img', { class: 'paper', src: 'assets/chick/paper-plane.webp', alt: '', width: 200, height: 128 }) : icon('plane')));
      }) : [h('li', { class: 'bare' }, App.empty('아직 순위가 없어요', '마음에 드는 글에 좋아요를 눌러 주세요.', App.btn('둘러보기', () => App.go('#/'), 'main'), 'coffee'))]));
    }
    draw();
    return { el, title: '랭킹', redraw: draw, map: () => { const L = list().slice(0, 10); return { posts: L, scope: S.scope === 'domestic' ? 'domestic' : 'overseas', key: 'rank' + S.scope + (S.scope === 'domestic' ? '' : 'region') }; }, select: id => { const p = App.find(id); return p && App.mini(p); } };
  };
})();
