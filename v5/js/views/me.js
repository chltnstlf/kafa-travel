/* 이름표 만들기(처음 등록)와 내 화면 */
(() => {
  const App = window.App, { h, icon } = App;

  /* 초대 링크(…/#/in/코드)로 들어오면 코드를 기억해 두고 칸을 숨김. 가입하면 지움 */
  let kept = '';
  const code = s => { try { return decodeURIComponent(String(s).match(/#\/in\/([^/?&\s]+)/)?.[1] || ''); } catch { return ''; } };
  const invite = v => { try { if (v !== undefined) { kept = v; v ? localStorage.setItem('travel.invite', v) : localStorage.removeItem('travel.invite'); } return kept || localStorage.getItem('travel.invite') || ''; } catch { return kept; } };
  const catchLink = () => { const c = code(location.hash); if (c) invite(c); return !!c; };
  catchLink(); let again = null;
  addEventListener('hashchange', () => { if (catchLink()) again?.(); }); /* 가입 화면을 열어 둔 채 링크를 다시 누른 때 */

  App.join = ({ gate = false } = {}) => new Promise(done => {
    const live = App.store.live; let mode = 'new';
    const f = (id, label, props, after) => h('label', { class: 'field ' + id, for: 'j-' + id }, h('span', null, label), h('span', { class: 'in' }, h('input', { id: 'j-' + id, name: id, ...props }), after && h('i', null, after)));
    const num = { inputmode: 'numeric', maxlength: 3, autocomplete: 'off', required: true };
    const fields = { cohort: f('cohort', '기수', { ...num, placeholder: '77' }, '기'), squadron: f('squadron', '중대', { ...num, maxlength: 2, placeholder: '5' }, '중대'), name: f('name', '이름', { maxlength: 12, placeholder: '홍길동', autocomplete: live ? 'username' : 'name', required: true }) };
    const secret = live && [f('password', '비밀번호', { type: 'password', minlength: 6, autocomplete: 'new-password', placeholder: '6자 이상', required: true }), f('code', '초대 링크', { autocomplete: 'off', placeholder: '단톡방에서 받은 링크 붙여 넣기', required: true })];
    const top = h('h1', null, '이름표를 만들어 주세요'), big = h('b', { class: 'live-tag' }), err = h('p', { class: 'err', role: 'alert' }), ok = h('button', { type: 'submit', class: 'btn main big' }, '이름표 달기');
    const val = k => (App.$('#j-' + k, d)?.value || '').trim().normalize('NFC');
    const sync = () => { const [c, s, n] = ['cohort', 'squadron', 'name'].map(val); big.textContent = `${c || '77'}.${s || '5'}.${n || '홍길동'}`; big.classList.toggle('dim', !(c && n)); };
    const swap = live && h('div', { class: 'seg', role: 'group', 'aria-label': '처음인지 고르기' }, [['new', '처음이에요'], ['back', '이름표가 있어요']].map(([k, n]) => h('button', { type: 'button', 'data-k': k, onclick: () => { mode = k; paint(); } }, n)));
    const paint = () => { if (!live) return; App.$$('button', swap).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === mode))); const back = mode === 'back'; fields.squadron.hidden = back; secret[1].hidden = back || !!invite(); App.$('input', fields.squadron).required = App.$('input', secret[1]).required = !back; if (invite()) App.$('input', secret[1]).required = false; App.$('input', secret[0]).autocomplete = back ? 'current-password' : 'new-password'; top.textContent = back ? '다시 만나서 반가워요' : '이름표를 만들어 주세요'; big.hidden = back; ok.textContent = back ? '들어가기' : '이름표 달기'; err.textContent = ''; sync(); };
    const form = h('form', { novalidate: true, oninput: () => { err.textContent = ''; sync(); }, onsubmit: e => {
      e.preventDefault(); if (ok.disabled) return;
      const v = { cohort: +val('cohort').replace(/기$/, ''), squadron: +val('squadron').replace(/중대$/, ''), name: val('name').replace(/\s/g, ''), password: App.$('#j-password', d)?.value || '', code: code(val('code')) || val('code') || invite() };
      const bad = !(v.cohort >= 1 && v.cohort <= 199) ? ['cohort', '기수를 숫자로 적어 주세요.'] : mode === 'new' && !(v.squadron >= 1 && v.squadron <= 99) ? ['squadron', '중대를 숫자로 적어 주세요.'] : !/^[가-힣A-Za-z]{2,12}$/.test(v.name) ? ['name', '이름을 두 글자 이상 적어 주세요.'] : live && v.password.length < 6 ? ['password', '비밀번호는 6자 이상이어야 해요.'] : live && mode === 'new' && !v.code ? ['code', '단톡방에 있는 초대 링크를 누르거나 여기에 붙여 넣어 주세요.'] : null;
      if (bad) { err.textContent = bad[1]; return App.$('#j-' + bad[0], d).focus(); }
      App.busy(ok, async () => { try { await App.store[mode === 'new' ? 'signUp' : 'signIn'](v); invite(''); d.close('ok'); } catch (x) { console.error(x); if (x.code === 'BAD_INVITE') { invite(''); paint(); } err.textContent = x.friendly ? x.message : '연결이 안 돼요. 인터넷을 확인하고 다시 눌러 주세요.'; } });
    } }, swap, h('div', { class: 'trio' }, fields.cohort, fields.squadron, fields.name), secret, err, ok);
    const d = h('dialog', { class: 'join', 'aria-label': '이름표 만들기' }, h('div', { class: 'join-in' },
      h('div', { class: 'big-tag' }, App.perch('salute'), top, big, form),
      !gate && h('button', { type: 'button', class: 'link later', onclick: () => d.close('') }, '먼저 둘러보기')));
    d.addEventListener('cancel', e => { if (gate) e.preventDefault(); });
    if (live) again = paint;
    d.addEventListener('close', () => { if (gate && d.returnValue !== 'ok') return d.showModal(); again = null; d.remove(); done(d.returnValue === 'ok'); });
    document.body.append(d); paint(); sync(); d.showModal(); if (matchMedia('(pointer:fine)').matches) App.$('#j-cohort', d).focus(); else document.activeElement.blur();
  });

  App.views.me = () => {
    const me = App.store.me;
    if (!me) { const el = h('div', { class: 'me' }, h('div', { class: 'band' }, h('h1', null, '내 이름표')), h('div', { class: 'page' }, App.empty('이름표가 아직 없어요', '기수, 중대, 이름만 적으면 돼요.', App.btn('이름표 만들기', () => App.needTag(), 'main', 'tag'), 'bow'))); return { el, title: '내 이름표', redraw() {}, map: () => ({ posts: App.posts, scope: 'domestic', key: 'me' }) }; }
    const grid = h('div', { class: 'grid' }), nums = h('dl', { class: 'nums' }), mine = () => App.posts.filter(p => p.mine);
    const sq = h('input', { id: 'm-sq', inputmode: 'numeric', maxlength: 2, value: me.squadron, 'aria-label': '중대' });
    const change = App.btn('중대 바꾸기', () => App.busy(change, async () => { const n = +sq.value; if (!(n >= 1 && n <= 99)) return App.toast('중대를 숫자로 적어 주세요.'); if (n === App.store.me.squadron) return App.toast('지금과 같은 중대예요.'); try { await App.store.setSquadron(n); await App.refresh(); App.header(); App.remount(); App.toast('중대를 바꿨어요. 올린 글의 이름표도 함께 바뀌었어요.'); } catch (e) { App.fail(e); } }), 'ghost small');
    const el = h('div', { class: 'me' }, h('div', { class: 'band' }, h('div', { class: 'head-row' }, h('div', null, h('h1', { class: 'sr' }, '내 이름표'), App.tag({ author: App.store.label(me) }, 'big'), h('p', null, '글 아래에 이 이름으로 남아요')), App.chick(App.santa ? 'hat-hi' : 'salute'))),
      h('div', { class: 'page' }, nums, h('h2', null, '내가 올린 곳'), grid,
        h('section', { class: 'block set' }, h('h2', null, '이름표 관리'), h('p', { class: 'row' }, h('label', { for: 'm-sq' }, '중대'), sq, change),
          h('div', { class: 'row wrap' }, App.btn(App.store.live ? '로그아웃' : '이름표 떼기', async () => { await App.store.signOut(); try { localStorage.removeItem('travel.draft'); } catch { /* 저장이 막혀 있음 */ } location.hash = '#/'; location.reload(); }, 'ghost small'),
            App.btn('탈퇴하기', async e => { if (!await App.ask({ title: '정말 탈퇴할까요?', text: '이름표, 올린 글과 사진, 평가와 좋아요가 모두 지워지고 되돌릴 수 없어요.', yes: '모두 지우고 탈퇴', danger: true })) return; try { await App.store.leave(); try { localStorage.removeItem('travel.draft'); } catch { /* 저장이 막혀 있음 */ } location.hash = '#/'; location.reload(); } catch (x) { App.fail(x); } }, 'ghost small')),
          h('p', { class: 'dim' }, `${App.config.name} v5. 생도들이 만든 비공식 서비스이며 공군사관학교 공식 사이트가 아니에요.`))));
    const draw = () => { const L = mine(); nums.replaceChildren(...[['올린 곳', L.length], ['받은 좋아요', L.reduce((n, p) => n + p.likes, 0)], ['관심', App.posts.filter(p => p.saved).length]].map(([k, v]) => h('div', null, h('dt', null, k), h('dd', null, v)))); grid.replaceChildren(...(L.length ? L.map(App.card) : [App.empty('아직 올린 곳이 없어요', '지난 외박에 갔던 곳부터 올려 보세요.', App.btn('여행지 올리기', () => App.go('#/new'), 'main', 'plus'), 'camera')])); };
    draw();
    return { el, title: '내 이름표', redraw: draw, map: () => { const L = mine(); return { posts: L, scope: L.some(p => p.scope === 'overseas') ? 'overseas' : 'domestic', key: 'me' + (L.some(p => p.scope === 'overseas') ? 'region' : '') }; }, select: id => { const p = App.find(id); return p && App.mini(p); } };
  };
})();
