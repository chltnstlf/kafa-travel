/* 그림: 새끼 보라매와 루트 약도 */
(() => {
  const App = window.App, { h } = App, A = 'assets/chick/';

  /* [너비, 높이, 몸집 기준 높이, 상자 모서리 아래로 내려오는 비율, 날개 축 x%, y%] */
  const POSE = {
    hi: [323, 260, 260, .127, 27.2, 66.2], sit: [326, 339, 339, .15, 27.6, 53.4], lean: [258, 303, 303, 0, 47.3, 70.3], peek: [291, 260, 260, .12], pen: [296, 276, 276, .13],
    salute: [321, 360, 360, .03], bow: [277, 347, 347, .03], jump: [309, 345, 345, .03], sorry: [296, 362, 362, .03], scope: [351, 360, 360, .03], coffee: [267, 349, 349, .03],
    map: [360, 420, 352, .03], camera: [367, 420, 352, .03], sleep: [432, 420, 300, .03],
    win: [326, 480, 520, 0], second: [282, 380, 360, 0], third: [349, 380, 360, 0], phone: [354, 380, 370, .02],
    /* 크리스마스와 새해. 어떤 옷을 입어도 빨간 마후라는 꼭 두름 */
    'hat-peek': [250, 226, 226, 0], 'hat-hi': [317, 371, 371, .03], 'hat-gift': [276, 366, 366, .03], 'hat-cocoa': [294, 348, 348, .07], 'hat-lights': [357, 364, 364, .03], 'hat-scope': [342, 356, 356, .03],
    'santa-hi': [321, 340, 340, .13], 'santa-sack': [284, 364, 364, .03], 'santa-map': [304, 357, 357, .03], 'santa-jump': [324, 341, 341, .03], 'santa-sleigh': [334, 345, 345, .01], hanbok: [259, 361, 361, .03], tree: [233, 367, 367, 0],
    'th-bangeo': [339, 362, 362, .02], 'bangeo-eat': [312, 358, 358, 0],
    'th-date': [280, 363, 363, .03], 'th-hike': [302, 355, 355, .02], 'th-sea': [296, 357, 357, .03], 'th-fish': [337, 343, 343, .02], 'th-camp': [324, 348, 348, .1], 'th-spa': [310, 334, 334, 0],
    'th-ski': [276, 311, 340, .04], 'th-night': [354, 306, 340, .03], 'th-fest': [313, 340, 380, .03], 'th-sunrise': [347, 290, 320, .1], 'th-art': [319, 287, 320, .02], 'th-drive': [335, 282, 350, .01],
  };
  /* 눈에 들어오면 손을 흔들고, 누르면 또 흔듦 */
  const wave = el => { el.classList.remove('wave'); void el.offsetWidth; el.classList.add('wave'); };
  const seen = new IntersectionObserver(all => all.forEach(e => e.isIntersecting && wave(e.target)), { threshold: .7 });
  App.chick = (pose = 'map', cls = '') => {
    const [w, t, n, sink, x, y] = POSE[pose], img = (src, c) => h('img', { class: c, src: `${A}${src}.webp`, alt: '', width: w, height: t, decoding: 'async', draggable: 'false' });
    const el = h('span', { class: `chick ${pose} ${cls}`, 'aria-hidden': 'true', style: { '--n': n, '--sink': sink, '--x': x + '%', '--y': y + '%' }, onclick: e => { e.preventDefault(); wave(el); } }, x && img(pose + '-wing', 'wing'), img(pose));
    seen.observe(el);
    return el;
  };
  /* 상자 모서리에 앉은 보라매. 부모는 .perch 이거나 position 이 있어야 함 */
  App.perch = pose => App.chick(pose, 'on');

  /* 루트 약도: 실제 좌표를 그대로 줄여서 그림 */
  const NS = 'http://www.w3.org/2000/svg';
  const s = (tag, at, ...kids) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); e.append(...kids); return e; };
  App.routeArt = stops => {
    const cos = Math.cos(stops[0].lat * Math.PI / 180), xs = stops.map(p => p.lng * cos), ys = stops.map(p => -p.lat);
    const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0 || 1e-6, t = Math.max(...ys) - y0 || 1e-6;
    const k = Math.min(58 / w, 44 / t), P = xs.map((x, i) => [44 + (x - x0 - w / 2) * k, 37 + (ys[i] - y0 - t / 2) * k].map(n => n.toFixed(1)));
    const N = P.map(p => p.map(Number)), L = N.slice(1).map((b, i) => Math.hypot(b[0] - N[i][0], b[1] - N[i][1])), far = L.indexOf(Math.max(...L));
    const { pts, legs } = App.flight.path(N, { k: .3, R: 26, loop: i => i === far }), line = pts.map(p => p.x.toFixed(1) + ',' + p.y.toFixed(1)).join(' ');
    const spot = legs.length > 1 && legs[far ? far - 1 : 1], q = spot && spot.s1 - spot.s0 > 22 && pts.find(p => p.s >= spot.spot);
    return s('svg', { viewBox: '0 0 88 74', 'aria-hidden': 'true' },
      ...[['#93b8e0', 5.6], ['#fff', 3.4]].map(([c, w]) => s('polyline', { points: line, fill: 'none', stroke: c, 'stroke-width': w, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'stroke-dasharray': '0 3.1' })),
      ...N.map(([x, y]) => s('circle', { cx: x, cy: y, r: 3.4, fill: '#fff', stroke: '#2c5d9e', 'stroke-width': 2 })),
      ...(q ? [s('image', { href: App.JET, width: 20, height: 14, x: -10, y: -7, transform: `translate(${q.x.toFixed(1)} ${q.y.toFixed(1)}) rotate(${(q.a * 180 / Math.PI).toFixed(0)})` })] : []));
  };

  /* 대방어 장식: 사진 오른쪽 위에 회 한 점, 테마를 누르면 방어 한 마리가 지나감 */
  const SIZE = { bangeo: [280, 152], 'bangeo-plate': [168, 137], 'bangeo-jump': [156, 190], 'bangeo-slice': [96, 85] };
  App.fishy = p => (p.tags || p.themes || []).includes(App.HOT);
  App.fish = (name, cls) => h('img', { class: cls, src: `${A}${name}.webp`, alt: '', width: SIZE[name][0], height: SIZE[name][1], decoding: 'async', draggable: 'false', 'aria-hidden': 'true' });
  App.swim = near => {
    if (App.calm() === 'auto' || document.querySelector('.swim')) return;
    const f = h('div', { class: 'swim', 'aria-hidden': 'true', style: { top: near.getBoundingClientRect().bottom - 24 + 'px' } }, App.fish('bangeo'));
    document.body.append(f); setTimeout(() => f.remove(), 3400);
  };

  /* 글을 대표하는 그림: 사진 → 루트 약도 → 대방어 접시 → 없음 */
  App.thumb = p => {
    const pic = p.photos[0], art = pic ? h('img', { src: pic.thumb, alt: '', loading: 'lazy', decoding: 'async', width: 176, height: 148 }) : p.stops?.length > 1 ? App.routeArt(p.stops) : App.fishy(p) && App.fish('bangeo-plate', 'dish');
    return art && h('span', { class: 'thumb', 'aria-hidden': 'true' }, art);
  };
})();
