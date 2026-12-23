/* 화면 이동과 시작 */
(() => {
  const App = window.App, { h, icon, $ } = App;
  const BASE = { '': 'explore', rank: 'rank', saved: 'saved', me: 'me' };
  let base = null, baseName = null, sheet = null, sheetKey = null, lastFocus = null;

  App.sheetOpen = () => !!sheet;
  App.clouds = () => { const s = h('span', { class: 'clouds', 'aria-hidden': 'true' }); s.innerHTML = '<svg viewBox="0 0 1440 54" preserveAspectRatio="xMidYMax slice"><path d="M0 60V38c22-20 62-20 80 2 14-30 78-34 98-4 24-20 66-16 80 6 20-26 72-30 98-2 18-24 74-28 96 2 26-18 60-14 78 6 18-34 86-36 108-4 20-18 58-18 76 2 20-28 80-30 100 0 24-20 62-16 82 4 18-30 84-32 104-2 22-18 60-16 78 4 20-28 78-30 98-2 24-18 62-18 82 4 16-24 66-28 88-4 18-16 52-18 94 0v52Z" fill="#fff"/></svg>'; return s; };

  /* ---------- 주소와 뒤로 가기. 기록마다 깊이를 적어 두어 앱 밖으로 튕기지 않음 ---------- */
  let depth = 0, quiet = false, pass = false, here = null;
  const stamp = () => { const s = history.state; if (Number.isInteger(s?.d)) depth = s.d; else history.replaceState({ d: ++depth, from: here }, ''); };
  App.go = (hash, replace) => {
    if (!replace) { location.hash = hash; return; }
    if (depth > 0 && history.state?.from === hash) { pass = true; history.back(); return; }
    history.replaceState({ d: depth, from: history.state?.from }, '', hash); route();
  };
  App.back = async () => {
    if (depth > 0) return history.back();
    if (sheet?.canLeave && !await sheet.canLeave()) return;
    App.go(baseName && baseName !== 'explore' ? '#/' + baseName : '#/', true);
  };
  addEventListener('hashchange', async () => {
    if (quiet) { quiet = false; stamp(); return; }
    const was = depth; stamp();
    if (!pass && sheet?.canLeave && location.hash !== here) {
      const ok = sheet.canLeave();
      if (ok !== true) { /* 쓰던 글이 있음: 주소를 제자리로 돌려놓고 물어봄 */
        const by = was - depth; quiet = true; history.go(by);
        if (!await ok) return;
        pass = true; history.go(-by); return;
      }
    }
    pass = false; route();
  });
  addEventListener('beforeunload', e => { if (sheet?.dirty?.()) e.preventDefault(); });

  App.redraw = () => base?.redraw();
  App.remount = () => { baseName = null; route(); };
  const joined = () => { App.header(); if (baseName === 'me') App.remount(); sheet?.redraw?.(); App.toast(`${App.store.label(App.store.me)} 이름표를 달았어요.`); };
  /* 이름표가 필요한 일: 없으면 먼저 만들고 하던 일을 이어서 함 */
  App.needTag = then => { if (App.store.me) return true; App.join().then(ok => { if (ok) { joined(); then?.(); } }); return false; };

  App.header = () => {
    const me = App.store.me, link = (n, label, ic) => h('a', { href: n === 'explore' ? '#/' : '#/' + n, 'data-nav': n }, icon(ic), h('span', null, label));
    $('#top').replaceChildren(h('a', { class: 'brand', href: '#/' }, icon('plane'), App.config.name),
      h('nav', { class: 'nav', 'aria-label': '주요 화면' }, link('explore', '탐색', 'map'), link('rank', '랭킹', 'trophy'), link('saved', '관심', 'save')),
      h('a', { class: 'btn main small new', href: '#/new' }, icon('plus'), '여행지 올리기'),
      me ? h('a', { class: 'mytag', href: '#/me', 'aria-label': '내 이름표' }, App.tag({ author: App.store.label(me) })) : App.btn('이름표 만들기', () => App.needTag(), 'small ghost'));
    $('#dock').replaceChildren(link('explore', '탐색', 'map'), link('rank', '랭킹', 'trophy'), h('a', { class: 'fab', href: '#/new', 'aria-label': '여행지 올리기' }, icon('plus')), link('saved', '관심', 'save'), link('me', '내 이름표', 'tag'));
    mark();
  };
  const mark = () => App.$$('[data-nav]').forEach(a => a.dataset.nav === baseName ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));

  /* ---------- 지도는 하나뿐. 넓은 화면은 오른쪽, 좁은 화면은 지금 보는 글 안으로 옮김 ---------- */
  App.syncMap = () => {
    const v = sheet || base; if (!v) return;
    const slot = App.wide.matches ? $('#mapdock') : $(sheet ? '#sheet' : '#view').querySelector('.map-slot:not([hidden])');
    App.stage.put(slot || null); if (!slot) return;
    if (!slot.classList.contains('small') && !App.wide.matches && !$('.map-big', slot)) slot.append(h('button', { type: 'button', class: 'round map-big', 'aria-label': '지도 크게 보기', onclick: () => big(!document.body.classList.contains('map-full')) }, icon('big'), icon('x')));
    App.stage.onselect = sheet ? null : base.select;
    const m = v.map(); if (m) App.stage.show(m);
  };
  function big(on) {
    document.body.classList.toggle('map-full', on); App.$$('.map-slot.full').forEach(s => s.classList.remove('full'));
    const slot = App.stage.el.parentNode; if (on) slot?.classList.add('full');
    const b = slot && $('.map-big', slot); if (b) b.setAttribute('aria-label', on ? '지도 작게 보기' : '지도 크게 보기');
    App.syncMap();
  }
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || $('dialog[open]')) return;
    if (document.body.classList.contains('map-full')) big(false); else if (sheet) App.back();
  });

  /* ---------- 화면 붙이기 ---------- */
  const cover = on => { for (const id of ['#view', '#dock', '#top']) $(id).inert = on && !App.wide.matches; };
  function closeSheet() {
    if (!sheet) return; sheet.destroy?.(); sheet = null; sheetKey = null;
    const s = $('#sheet'); s.classList.remove('open'); s.replaceChildren(); s.hidden = true; document.body.classList.remove('has-sheet'); cover(false);
    if (lastFocus?.isConnected) lastFocus.focus({ preventScroll: true });
  }
  function openSheet(key, make) {
    if (sheetKey === key) return; if (!sheet) lastFocus = document.activeElement; sheet?.destroy?.();
    sheet = make(); sheetKey = key; const s = $('#sheet'); s.hidden = false; s.replaceChildren(sheet.el); s.classList.remove('open'); void s.offsetWidth; s.classList.add('open'); s.scrollTop = 0; document.body.classList.add('has-sheet'); cover(true);
    s.focus({ preventScroll: true });
  }
  function mount(name) {
    if (baseName === name) return; base = App.views[name](); baseName = name;
    $('#view').replaceChildren(base.el); scrollTo(0, 0);
  }
  function route() {
    const [a = '', b] = location.hash.replace(/^#\/?/, '').split('/');
    if (document.body.classList.contains('map-full')) big(false);
    if (a in BASE) { closeSheet(); mount(BASE[a]); }
    else {
      if (!base) mount('explore');
      if ((a === 'new' || a === 'edit') && !App.store.me) { const to = location.hash; App.go('#/', true); return void App.needTag(() => App.go(to)); }
      if (a === 'p' && b) openSheet('p' + b, () => App.views.detail(b));
      else if (a === 'new') openSheet('new', () => App.views.compose());
      else if (a === 'edit' && b) openSheet('edit' + b, () => App.views.compose(b));
      else return App.go('#/', true);
    }
    here = location.hash || '#/'; mark(); App.syncMap(); App.name();
  }
  App.name = () => { document.title = `${(sheet || base).title} - ${App.config.name}`; };
  App.wide.addEventListener('change', () => { if (document.body.classList.contains('map-full')) big(false); cover(!!sheet); App.syncMap(); });
  /* 다시 돌아왔을 때 새 글 받아오기 */
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden || !App.store.live || !App.store.me || Date.now() - (App.loadedAt || 0) < 60000) return;
    try { await App.refresh(); if (!sheet) { App.redraw(); App.syncMap(); } } catch (e) { console.warn(e); }
  });

  /* 카톡 안에서 열면 사진 위치를 못 읽는 경우가 많아 바깥 브라우저를 권함 */
  function kakao() {
    if (!/KAKAOTALK/i.test(navigator.userAgent)) return;
    const b = h('p', { class: 'kakao' }, '카톡 안에서는 사진 위치를 못 읽을 수 있어요.', h('a', { href: 'kakaotalk://web/openExternal?url=' + encodeURIComponent(location.href) }, '브라우저로 열기'), h('button', { type: 'button', 'aria-label': '닫기', onclick: () => b.remove() }, icon('x')));
    document.body.prepend(b);
  }

  /* ---------- 시작: 종이 화면 → (처음이면) 이름표 → 하늘이 걷히며 입장 ---------- */
  const box = { get: k => { try { return localStorage.getItem(k) || sessionStorage.getItem(k); } catch { return null; } }, put: (k, s = localStorage) => { try { s.setItem(k, '1'); } catch { /* 저장이 막혀 있어도 괜찮음 */ } } };
  async function boot() {
    const t0 = performance.now(), splash = $('#splash'), msg = $('.sp-msg'), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
    const nap = ms => new Promise(r => setTimeout(r, ms));
    App.keepArt(splash);
    if (App.config.name !== '비행운') $('.sp-title').replaceChildren(...[...App.config.name].map((c, i) => h('span', { style: { '--i': i } }, c)));
    const says = ['지도 펼치는 중', '짐 싸는 중', '활주로 살피는 중']; let n = 0; const tick = setInterval(() => { msg.textContent = says[++n % says.length]; }, 950);
    const seen = box.get('seen'); box.put('seen', sessionStorage);
    let broken = null;
    try { await App.store.init(); if (App.store.me || !App.store.live) await App.refresh(); } catch (e) { console.error(e); broken = e; }
    await nap((still ? 400 : seen ? 900 : 2900) - (performance.now() - t0));
    clearInterval(tick);
    if (broken) { msg.textContent = ''; splash.append(h('div', { class: 'sp-retry' }, h('p', null, broken.friendly ? broken.message : '연결이 안 돼요. 인터넷을 확인해 주세요.'), App.btn('다시 열기', () => location.reload(), 'main'))); return; }

    let fresh = false;
    if (!App.store.me && (App.store.live || (!box.get('later') && !location.hash.startsWith('#/p/')))) {
      msg.textContent = '이름표를 달면 출발해요';
      fresh = await App.join({ gate: App.store.live }); box.put('later');
      for (let wait = 1; App.store.live; wait *= 2) { try { await App.refresh(); break; } catch (e) { App.fail(e); await nap(Math.min(8, wait) * 1000); } }
    }
    msg.textContent = '이륙 준비 끝';
    if (Number.isInteger(history.state?.d)) depth = history.state.d; else history.replaceState({ d: 0 }, '');
    $('#app').hidden = false; App.header(); route(); kakao();
    splash.classList.add('out'); setTimeout(() => splash.remove(), still ? 260 : 1000);
    if (fresh) setTimeout(() => App.toast(`${App.store.label(App.store.me)} 이름표를 달았어요.`), still ? 0 : 900);
  }
  boot();
})();
