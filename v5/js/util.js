/* 공통 도구: 화면 만들기, 아이콘, 알림, 확인창, 거리 계산 */
(() => {
  const App = window.App = {
    config: Object.assign({ name: '비행운', supabaseUrl: '', supabaseKey: '', blockedAreas: [] }, window.TRAVEL_CONFIG),
    views: {},
  };

  App.CATS = {
    food:  { label: '맛집',   icon: 'fork' },
    cafe:  { label: '카페',   icon: 'cup' },
    sight: { label: '볼거리', icon: 'mount' },
    stay:  { label: '숙소',   icon: 'bed' },
    route: { label: '루트',   icon: 'route' },
  };
  App.TAGS = ['군인 할인', '가성비', '혼자 가능', '단체 가능', '예약 필수', '웨이팅 있음', '뚜벅이 가능', '부모님과', '사진 명소', '비 와도 가능'];
  /* 테마: 글의 태그 안에 함께 저장하므로 저장소를 바꾸지 않아도 됨. [그림 이름, 골랐을 때 제목] */
  App.THEMES = {
    대방어: ['bangeo', '겨울엔 역시 대방어'],
    데이트: ['date', '둘이 가기 좋은 데이트 코스'], 등산: ['hike', '이번엔 산으로, 등산'], 바다: ['sea', '바다 보러 갈까요?'], 낚시: ['fish', '손맛 보러, 낚시'],
    캠핑: ['camp', '불멍하러, 캠핑'], 온천: ['spa', '몸 녹이러, 온천'], 스키: ['ski', '눈 위로, 스키장'], 야경: ['night', '밤에 더 예쁜 곳'],
    축제: ['fest', '지금 열리는 축제'], 해돋이: ['sunrise', '해 뜨는 거 보러 가요'], 전시: ['art', '실내에서 느긋하게, 전시'], 드라이브: ['drive', '달리기 좋은 길'],
  };
  /* 별을 붙여 강조하는 테마. 저장할 때는 별 없이 '대방어'로 저장 */
  App.HOT = '대방어';
  App.themeName = t => t === App.HOT ? h('em', { class: 'hot' }, t) : t;
  App.SCORES = ['', '아쉬워요', '그저 그래요', '괜찮아요', '추천해요', '꼭 가 보세요'];

  /* h('div', {class:'x', onclick:fn}, 자식...) : 글자는 항상 텍스트로 들어가서 코드가 실행되지 않음 */
  const h = App.h = (tag, props, ...kids) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style') for (const [a, b] of Object.entries(v)) a.startsWith('--') ? el.style.setProperty(a, b) : (el.style[a] = b);
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'value' || k === 'checked' || k === 'disabled') el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    el.append(...kids.flat(9).filter(x => x != null && x !== false).map(x => x instanceof Node ? x : String(x)));
    return el;
  };
  App.$ = (sel, root = document) => root.querySelector(sel);
  App.$$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  /* ---------- 아이콘 ---------- */
  const S = {
    heart: '<path d="M12 20.3S3.500 15.300 3.500 9.200A4.700 4.700 0 0 1 12 6.500a4.700 4.700 0 0 1 8.500 2.700c0 6.100-8.500 11.100-8.500 11.100Z"/>',
    save: '<path d="M6 3.800h12v16.700l-6-4.300-6 4.300z"/>',
    plane: '<path d="M21.500 3 2.500 10.600l6.700 2.700zM21.500 3 9.200 13.300l1 7.200 3.200-4.700z"/>',
    search: '<circle cx="10.800" cy="10.800" r="6.300"/><path d="m15.600 15.600 4.900 4.900"/>',
    pin: '<path d="M12 21.500s-7-6.300-7-11.700a7 7 0 0 1 14 0c0 5.400-7 11.700-7 11.700Z"/><circle cx="12" cy="9.700" r="2.500"/>',
    camera: '<path d="M3.500 8.200h4L9 5.700h6l1.500 2.500h4v11h-17z"/><circle cx="12" cy="13.500" r="3.400"/>',
    plus: '<path d="M12 4.500v15M4.500 12h15"/>', x: '<path d="m5.500 5.500 13 13M18.500 5.500l-13 13"/>',
    back: '<path d="m14.500 5-7 7 7 7"/>', next: '<path d="m9.500 5 7 7-7 7"/>', up: '<path d="m5.500 14.500 6.500-6 6.500 6"/>', down: '<path d="m5.500 9.500 6.500 6 6.500-6"/>',
    day: '<path d="M4 6h16v14H4zM4 10.500h16M8.500 3.500V7M15.500 3.500V7M12 12.800v4.800M9.600 15.200h4.800"/>', dayok: '<path d="M4 6h16v14H4zM4 10.500h16M8.500 3.500V7M15.500 3.500V7m-6.500 8 2.300 2.300 3.900-4.200"/>',
    trophy: '<path d="M7.500 4h9v6a4.500 4.500 0 0 1-9 0zM7.500 5.500h-3c0 3 1 4.800 3.300 5.200M16.500 5.500h3c0 3-1 4.800-3.300 5.200M12 14.500V18M8 20.300h8"/>',
    map: '<path d="m3.500 6.300 5.700-2 5.600 2 5.700-2v13.400l-5.700 2-5.600-2-5.700 2zM9.200 4.300v13.400M14.800 6.300v13.400"/>',
    tag: '<path d="M8 4.500h12.500v15H8L3.500 15V9z"/><circle cx="8.700" cy="12" r="1.400"/>',
    fork: '<path d="M7.500 3.500v17M4.700 3.500v4.700a2.800 2.800 0 0 0 5.600 0V3.500M16.500 20.500v-7h-2.700c0-5 .8-8.300 2.700-10z"/>',
    cup: '<path d="M4.500 9h12v5.500a4.500 4.500 0 0 1-4.500 4.500H9a4.500 4.500 0 0 1-4.500-4.500zM16.500 10.500h1.800a2.200 2.200 0 0 1 0 4.500h-1.900M8.500 3.500v2.700M12.500 3.500v2.700"/>',
    mount: '<path d="m2.500 19.500 7-12 4.200 7 2-3.200 5.800 8.200z"/><circle cx="17" cy="6" r="1.900"/>',
    bed: '<path d="M3.500 19V6M3.500 16h17v3M20.500 16v-3a3 3 0 0 0-3-3H10v6"/><circle cx="6.800" cy="12" r="1.700"/>',
    route: '<circle cx="5.500" cy="18.500" r="2.300"/><circle cx="18.500" cy="5.500" r="2.300"/><path d="M7.800 18.500h7.400a3.300 3.300 0 0 0 0-6.500H8.800a3.300 3.300 0 0 1 0-6.500h7.400"/>',
    out: '<path d="M13.500 4.500h6v6M19.500 4.500l-9 9M17 13.500v6H4.500V7h6"/>',
    here: '<circle cx="12" cy="12" r="5.500"/><circle cx="12" cy="12" r="1.200"/><path d="M12 2.500v4M12 17.500v4M2.500 12h4M17.500 12h4"/>',
    trash: '<path d="M4.500 6.500h15M9 6.500V4h6v2.500M6.500 6.500l1 14h9l1-14M10 10.500v6M14 10.500v6"/>',
    edit: '<path d="m4 20 1-4.500L16.500 4 20 7.500 8.500 19z"/>', share: '<path d="M12 14.500V3.500M8 7l4-3.500L16 7M6.500 11h-2v9.500h15V11h-2"/>',
    big: '<path d="M4.500 9.500v-5h5M19.500 14.500v5h-5M4.500 4.500l6 6M19.500 19.500l-6-6"/>', undo: '<path d="M8.500 5 4 9.500 8.500 14M4 9.500h10a5 5 0 0 1 0 10h-3"/>',
    check: '<path d="m4.500 12.500 5 5 10-11"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.700 5.700l2 2M16.300 16.300l2 2M18.300 5.700l-2 2M7.700 16.300l-2 2"/>',
  };
  App.iconSvg = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${S[name]}</svg>`;
  App.icon = (name, cls = '') => { const s = h('span', { class: 'ic ' + cls }); s.innerHTML = App.iconSvg(name); return s; };

  /* ---------- 자주 쓰는 조각 ---------- */
  App.tag = (post, size = '') => h('span', { class: `tag ${size} ${post.author ? '' : 'anon'}` }, h('span', null, post.author || '익명'));
  App.planes = (n, label) => h('span', { class: 'planes', role: 'img', 'aria-label': label || `5점 만점에 ${n}점` },
    [1, 2, 3, 4, 5].map(i => App.icon('plane', n >= i - .25 ? 'on' : n >= i - .75 ? 'half' : '')));
  App.btn = (label, onclick, cls = '', ic) => h('button', { type: 'button', class: 'btn ' + cls, onclick }, ic && App.icon(ic), label);
  App.busy = async (button, job) => {
    if (button.disabled) return;
    button.disabled = true; button.classList.add('busy');
    try { return await job(); } finally { button.disabled = false; button.classList.remove('busy'); }
  };

  /* ---------- 알림과 확인창 ---------- */
  App.toast = (msg, action, pose) => {
    const box = App.$('#toasts');
    if (box.showPopover) { if (box.matches(':popover-open')) box.hidePopover(); box.showPopover(); } /* 열린 창보다 위에 */
    [...box.children].forEach((x, i, all) => { if (!App.$('button', x) || i < all.length - 1) x.remove(); }); /* 하나씩만. 되돌리기 단추가 있는 알림은 남겨 둠 */
    const t = h('div', { class: 'toast', role: 'status' }, pose && !App.$('.empty .chick') && App.perch(pose), h('span', null, msg),
      action && h('button', { type: 'button', onclick: () => { t.remove(); action.run(); } }, action.label));
    box.append(t);
    setTimeout(() => t.classList.add('bye'), action ? 6500 : 3400);
    setTimeout(() => t.remove(), action ? 6900 : 3800);
  };
  App.fail = (e, fallback = '연결이 잠깐 끊겼어요. 다시 눌러 주세요.') => {
    console.error(e);
    App.toast(e && e.friendly ? e.message : fallback);
  };
  App.calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth'; /* 움직임 줄이기를 켜면 스르륵 넘기지 않음 */
  App.friendly = msg => Object.assign(new Error(msg), { friendly: true });
  App.ask = ({ title, text, yes, no = '취소', danger }) => new Promise(done => {
    const d = h('dialog', { class: 'ask', 'aria-label': title },
      h('h2', null, title), text && h('p', null, text),
      h('div', { class: 'row' },
        App.btn(no, () => d.close('no'), 'ghost'),
        App.btn(yes, () => d.close('yes'), danger ? 'danger' : 'main')));
    d.addEventListener('close', () => { d.remove(); done(d.returnValue === 'yes'); });
    d.addEventListener('click', e => { if (e.target === d) d.close('no'); });
    document.body.append(d); d.showModal();
  });

  /* ---------- 계산 ---------- */
  App.km = (a, b) => {
    const r = Math.PI / 180, x = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lng - a.lng) * r / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(x));
  };
  /* 지금 있는 곳. 가까운순에만 쓰고 저장하거나 보내지 않음. 루트는 가장 가까운 들른 곳까지 */
  App.locate = () => new Promise((ok, no) => {
    if (!navigator.geolocation) return no(App.friendly('이 브라우저는 현재 위치를 지원하지 않아요.'));
    navigator.geolocation.getCurrentPosition(p => ok(App.here = { lat: p.coords.latitude, lng: p.coords.longitude }), () => no(App.friendly('현재 위치를 켜야 쓸 수 있어요. 브라우저 설정에서 위치를 허용해 주세요.')), { enableHighAccuracy: false, maximumAge: 300000, timeout: 9000 });
  });
  /* 처음 잡힌 위치는 몇백 미터씩 틀리기도 해서, 오차가 25m 안으로 줄 때까지 6초쯤 더 봄. 답의 err 는 오차(m) */
  App.locateFine = () => new Promise((ok, no) => {
    if (!navigator.geolocation) return no(App.friendly('이 브라우저는 현재 위치를 지원하지 않아요.'));
    let best = null, id = 0, over = false; const end = () => { if (over) return; over = true; clearTimeout(t); navigator.geolocation.clearWatch(id); best ? ok(App.here = best) : no(App.friendly('현재 위치를 켜야 쓸 수 있어요. 브라우저 설정에서 위치를 허용해 주세요.')); };
    let t = setTimeout(() => { if (best) end(); else t = setTimeout(end, 6000); }, 6000);
    id = navigator.geolocation.watchPosition(p => { const c = p.coords; if (!best || c.accuracy < best.err) best = { lat: c.latitude, lng: c.longitude, err: c.accuracy }; if (best.err <= 25) setTimeout(end); }, e => { if (e.code === 1) end(); }, { enableHighAccuracy: true, maximumAge: 0 });
  });
  App.away = p => App.here ? Math.min(...[p, ...(p.stops || [])].filter(x => x.lat != null).map(x => App.km(App.here, x))) : Infinity;
  App.dist = km => km < 1 ? `${Math.max(10, Math.round(km * 100) * 10)}m` : km < 10 ? `${km.toFixed(1)}km` : `${Math.round(km).toLocaleString('ko')}km`;
  App.month = v => { const m = /^(\d{4})-(\d{2})$/.exec(v || ''); return m ? `${m[1]}년 ${+m[2]}월` : ''; };
  App.ago = iso => {
    const s = (Date.now() - new Date(iso)) / 1000;
    if (s < 60) return '방금'; if (s < 3600) return `${Math.floor(s / 60)}분 전`; if (s < 86400) return `${Math.floor(s / 3600)}시간 전`;
    if (s < 86400 * 7) return `${Math.floor(s / 86400)}일 전`;
    const d = new Date(iso); return `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}.`;
  };
  /* ---------- 특박과 새해. 날짜가 지나면 화면에서 저절로 빠짐 ---------- */
  App.today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  App.dayName = s => { const d = new Date(s + 'T12:00'); return { d: d.getDate(), w: '일월화수목금토'[d.getDay()], red: !d.getDay() || /-(12-25|01-01)$/.test(s), blue: d.getDay() === 6 }; };
  App.SEASONS = [
    { key: 'xmas', tag: '크리스마스', tab: '크리스마스 특박', title: '이번 크리스마스 특박, 어디 가지?', pose: 'santa-hi', days: ['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27'] },
    { key: 'newyear', tag: '새해', tab: '새해 연휴', title: '새해 첫 여행, 어디 가지?', pose: 'hanbok', days: ['2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'] },
  ].filter(s => s.days.at(-1) >= App.today());
  App.season = App.SEASONS[0] || null;
  App.santa = App.season?.key === 'xmas'; /* 이때만 산타 모자를 씀 */
  App.themesOf = p => p.tags.filter(t => t in App.THEMES);
  App.blockedArea = p => App.config.blockedAreas.find(a => App.km(a, p) <= a.km) || null;
  /* 큰 묶음(지도, 사진 정보, HEIC)은 쓸 때 한 번만 불러옴. 실패하면 다음에 다시 시도 */
  const loads = {};
  App.load = src => loads[src] ||= new Promise((ok, no) => document.head.append(Object.assign(document.createElement('script'), { src, onload: ok, onerror: () => { delete loads[src]; no(new Error('load ' + src)); } })));
  App.wide = matchMedia('(min-width: 1000px)');
})();
