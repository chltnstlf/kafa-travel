/* 화면 이동과 시작 */
(() => {
  const App = window.App, { h, icon, $ } = App;
  const BASE = { '': 'explore', rank: 'rank', saved: 'saved', me: 'me' };
  let base = null, baseName = null, sheet = null, sheetKey = null, lastFocus = null;

  App.sheetOpen = () => !!sheet;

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
    if (!pass && was !== depth && sheet?.canLeave && location.hash !== here) {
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
  App.remount = to => { baseName = null; if (to && (location.hash || '#/') !== to) App.go(to); else route(); };
  const joined = () => { App.header(); if (baseName === 'me') App.remount(); sheet?.redraw?.(); App.toast(`반가워요, ${App.store.label(App.store.me)}!`, null, 'salute'); };
  /* 이름표가 필요한 일: 없으면 먼저 만들고 하던 일을 이어서 함 */
  App.needTag = then => { if (App.store.me) return true; App.join().then(ok => { if (ok) { joined(); then?.(); } else App.preset = null; }); return false; };

  App.header = () => {
    const me = App.store.me, link = (n, label, ic) => h('a', { href: n === 'explore' ? '#/' : '#/' + n, 'data-nav': n }, icon(ic), h('span', null, label));
    $('#top').replaceChildren(h('a', { class: 'brand', href: '#/' }, App.chick(App.santa ? 'hat-peek' : 'peek'), App.config.name),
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
    App.stage.onselect = v.select || null;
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
    sheet = make(); sheetKey = key; const s = $('#sheet'); s.hidden = false; s.replaceChildren(sheet.el); s.classList.remove('open'); void s.offsetWidth; s.classList.add('open'); s.scrollTop = 0; document.body.classList.add('has-sheet'); cover(true); s.setAttribute('aria-label', sheet.title);
    s.focus({ preventScroll: true });
  }
  function mount(name) {
    if (baseName === name) return; base = App.views[name](); baseName = name;
    $('#view').replaceChildren(base.el); scrollTo(0, 0);
  }
  function route() {
    const [a = '', b] = location.hash.replace(/^#\/?/, '').split('/');
    if (document.body.classList.contains('map-full')) big(false);
    if (a in BASE) { closeSheet(); mount(BASE[a]); if (App.stale && /saved|rank/.test(baseName)) base.redraw(); App.stale = false; }
    else {
      if (a === 'shared') { App.handed = true; return App.go('#/new', true); } /* 갤러리에서 공유로 들어옴 */
      if (!base) mount('explore');
      if ((a === 'new' || a === 'edit') && !App.store.me) { const to = location.hash; App.go('#/', true); return void App.needTag(() => App.go(to)); }
      if (a === 'p' && b) openSheet('p' + b, () => App.views.detail(b));
      else if (a === 'by' && b) { let who = b; try { who = decodeURIComponent(b); } catch { /* 깨진 주소 */ } openSheet('by' + b, () => App.views.by(who)); }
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

  /* 새 버전이 올라왔으면 스스로 새로 엶. 사이트를 올리면 모든 파일의 '마지막 수정' 시각이 함께 바뀌는 것을 이용함.
     앱이나 탭을 켜 둔 채로 두면 예전 화면이 계속 남아 새 서버와 말이 안 통할 수 있음. 글을 쓰는 중이면 건드리지 않고 다음에 다시 봄 */
  const born = Date.parse(document.lastModified); let asked = 0;
  const writing = () => /^#\/(new|edit|shared)/.test(location.hash) || [...document.querySelectorAll('dialog[open] input,dialog[open] textarea,#sheet textarea')].some(i => i.type !== 'radio' && i.value && i.getClientRects().length);
  async function renew() {
    if (document.hidden || Date.now() - asked < 300000) return; asked = Date.now();
    try {
      const r = await fetch('index.html', { method: 'HEAD', cache: 'no-store' }), at = Date.parse(r.headers.get('last-modified'));
      if (!r.ok || !(at > born + 1000) || sessionStorage.getItem('renewed') === String(at)) return;
      if (writing()) return void (asked = 0);
      const files = await Promise.all([...document.querySelectorAll('script[src],link[rel=stylesheet]')].map(x => fetch(x.src || x.href, { cache: 'reload' })));
      if (files.some(f => !f.ok) || writing()) return void (asked = 0);
      sessionStorage.setItem('renewed', String(at)); location.reload(); /* 같은 버전으로는 한 번만 */
    } catch (e) { console.info('새 버전 확인', e.message); }
  }
  document.addEventListener('visibilitychange', renew);

  /* 카톡 안에서 열면 사진 위치를 못 읽는 경우가 많아 바깥 브라우저를 권함 */
  function kakao() {
    if (!/KAKAOTALK/i.test(navigator.userAgent)) return;
    const b = h('p', { class: 'kakao' }, '카톡 안에서는 사진 위치를 못 읽을 수 있어요.', h('a', { href: 'kakaotalk://web/openExternal?url=' + encodeURIComponent(location.href) }, '브라우저로 열기'), h('button', { type: 'button', 'aria-label': '닫기', onclick: () => b.remove() }, icon('x')));
    document.body.prepend(b);
  }

  /* 넓은 화면: 접속하면 한 번, 목록 뒤에서 지도 쪽으로 빼꼼 나와 손을 흔들고 들어감 */
  function peekaboo() {
    if (!App.wide.matches || sessionStorage.getItem('hello')) return; box.put('hello', sessionStorage);
    const el = h('div', { class: 'lean-in' }, App.chick('lean'), h('p', null, App.santa ? '메리 크리스마스! 핀을 누르면' : '안녕하세요! 핀을 누르면', h('br'), '글을 볼 수 있어요.'));
    $('#mapdock').append(el); setTimeout(() => el.remove(), 7500);
  }

  /* ---------- 시작: 보라매가 종이비행기를 타고 날아옴 → (처음이면) 이름표 → 입장 ---------- */
  const box = { get: k => { try { return localStorage.getItem(k) || sessionStorage.getItem(k); } catch { return null; } }, put: (k, s = localStorage) => { try { s.setItem(k, '1'); } catch { /* 저장이 막혀 있어도 괜찮음 */ } } };
  async function boot() {
    const splash = $('#splash'), msg = $('.sp-msg'), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
    const nap = ms => new Promise(r => setTimeout(r, ms));
    $('.sp-name', splash).textContent = App.config.name;
    const seen = box.get('seen'); box.put('seen', sessionStorage);
    App.load('vendor/maplibre-gl.js').catch(() => {}); /* 지도 묶음은 뒤에서 미리 받아 둠 */
    let broken = null;
    try { await App.store.init(); if (App.store.me || !App.store.live) await App.refresh(); } catch (e) { console.error(e); broken = e; }
    /* 보라매가 날기 시작한 때부터 셈. 그림이 늦게 오면 조금 더 기다리고, 끝내 안 오면 그냥 엶 */
    if (still) await nap(300 - performance.now());
    else {
      for (let n = 0; !window.flyAt && n < 30; n++) await nap(50);
      if (window.flyAt) await nap(flyAt + (seen ? 1200 : 2600) - performance.now());
    }
    if (broken) { msg.replaceWith(h('div', { class: 'sp-retry' }, h('p', null, broken.friendly ? broken.message : '연결이 안 돼요. 인터넷을 확인해 주세요.'), App.btn('다시 열기', () => location.reload(), 'main'))); $('.sp-fly', splash).replaceWith(App.chick('sorry')); splash.classList.add('stuck'); return; }

    let fresh = false;
    if (!App.store.me && (App.store.live || (!box.get('later') && !location.hash.startsWith('#/p/')))) {
      splash.classList.add('joining'); await nap(still ? 0 : 220);
      fresh = await App.join({ gate: App.store.live }); box.put('later');
      for (let wait = 1; App.store.live; wait *= 2) { try { await App.refresh(); break; } catch (e) { App.fail(e); await nap(Math.min(8, wait) * 1000); } }
    }
    if (Number.isInteger(history.state?.d)) depth = history.state.d; else history.replaceState({ d: 0 }, '');
    $('#app').hidden = false; App.header(); route(); kakao();
    splash.classList.add('out'); setTimeout(() => splash.remove(), still ? 200 : 720);
    if (fresh) setTimeout(() => App.toast(`반가워요, ${App.store.label(App.store.me)}!`, null, 'salute'), still ? 0 : 600);
    if (!still && baseName === 'explore' && !sheet) setTimeout(peekaboo, 1500);
  }
  renew(); boot();
})();
