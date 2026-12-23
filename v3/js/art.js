/* 그림: 새끼 보라매와 루트 약도 */
(() => {
  const App = window.App, { h } = App, A = 'assets/chick/';

  /* [너비, 높이, 몸집 기준 높이, 상자 모서리 아래로 내려오는 비율, 날개 축 x%, y%] */
  const POSE = {
    hi: [323, 260, 260, .127, 27.2, 66.2], sit: [326, 339, 339, .15, 27.6, 53.4], lean: [258, 303, 303, 0, 47.3, 70.3], peek: [291, 260, 260, .12], pen: [296, 276, 276, .13],
    salute: [321, 360, 360, .03], bow: [277, 347, 347, .03], jump: [309, 345, 345, .03], sorry: [296, 362, 362, .03], scope: [351, 360, 360, .03], coffee: [267, 349, 349, .03],
    map: [360, 420, 352, .03], camera: [367, 420, 352, .03], sleep: [432, 420, 300, .03],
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
    return s('svg', { viewBox: '0 0 88 74', 'aria-hidden': 'true' },
      s('polyline', { points: P.map(p => p.join()).join(' '), fill: 'none', stroke: '#d8382f', 'stroke-width': 2, 'stroke-linejoin': 'round' }),
      ...P.map(([x, y], i) => s('circle', { cx: x, cy: y, r: i && i < P.length - 1 ? 3 : 4.2, fill: i && i < P.length - 1 ? '#fff' : '#d8382f', stroke: '#d8382f', 'stroke-width': 1.8 })));
  };

  /* 글을 대표하는 그림: 사진 → 루트 약도 → 없음 */
  App.thumb = p => {
    const pic = p.photos[0], art = pic ? h('img', { src: pic.thumb, alt: '', loading: 'lazy', decoding: 'async', width: 176, height: 148 }) : p.stops?.length > 1 && App.routeArt(p.stops);
    return art && h('span', { class: 'thumb', 'aria-hidden': 'true' }, art);
  };
})();
