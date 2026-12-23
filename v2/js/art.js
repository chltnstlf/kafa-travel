/* 그림: 새끼 매, 사진이 없는 글의 표지, 루트 약도 */
(() => {
  const App = window.App, { h } = App, A = 'assets/';

  /* 새끼 매. pose: wave 손 흔들기, map 지도 보기, sleep 낮잠, noodle 국수, camera 사진, star 별 */
  App.chick = (pose = 'map', cls = '') => h('img', { class: 'chick ' + cls, src: `${A}chick/${pose}.webp`, alt: '', decoding: 'async' });

  /* 예시 글마다 어울리는 표지. 나머지는 종류에 맞춰 고름 */
  const covers = { bridge: 'bridge', osaka: 'osaka', market: 'food', night: 'noodle', danang: 'danang', ilchul: 'ilchul', hanok: 'hanok', coffeebeach: 'cafe', paris: 'paris', food: 'food', cafe: 'cafe', sight: 'sight', stay: 'stay', route: 'route' };
  const isPlainRoute = p => !covers[p.art] && p.category === 'route';
  App.cover = p => `${A}covers/${covers[p.art] || covers[p.category] || 'sight'}.webp`;

  /* 루트 약도: 실제 좌표를 그대로 줄여서 빨간 실로 꿰맴 */
  const NS = 'http://www.w3.org/2000/svg';
  const s = (tag, at, ...kids) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); e.append(...kids); return e; };
  App.routeArt = stops => {
    const cos = Math.cos(stops[0].lat * Math.PI / 180), xs = stops.map(p => p.lng * cos), ys = stops.map(p => -p.lat);
    const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0 || 1e-6, t = Math.max(...ys) - y0 || 1e-6;
    const k = Math.min(212 / w, 118 / t), P = xs.map((x, i) => [200 + (x - x0 - w / 2) * k, 152 + (ys[i] - y0 - t / 2) * k]), f = n => n.toFixed(1);
    let d = `M${f(P[0][0])} ${f(P[0][1])}`;
    for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1], [c, e] = P[i], bend = (i % 2 ? 1 : -1) * .15; d += `Q${f((a + c) / 2 + (e - b) * bend)} ${f((b + e) / 2 - (c - a) * bend)} ${f(c)} ${f(e)}`; }
    const many = P.length > 9, svg = s('svg', { viewBox: '0 0 400 300', preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': 'true' },
      s('path', { d, fill: 'none', stroke: '#fdf7ea', 'stroke-width': 8, 'stroke-linecap': 'round' }), s('path', { d, fill: 'none', stroke: '#c93d34', 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-dasharray': '10 8' }));
    P.forEach(([x, y], i) => {
      const end = !i || i === P.length - 1, g = s('g', { transform: `translate(${f(x)} ${f(y)})` });
      if (many && !end) g.append(s('circle', { r: 5, fill: '#fdf7ea', stroke: '#c93d34', 'stroke-width': 3 }));
      else { const n = s('text', { y: 7, 'text-anchor': 'middle', 'font-size': 23, 'font-weight': 700, fill: end ? '#fff' : '#a32d27', style: 'font-family:var(--hand)' }); n.textContent = i + 1; g.append(s('circle', { r: 15, fill: end ? '#c93d34' : '#fdf7ea', stroke: end ? '#a32d27' : '#c93d34', 'stroke-width': 3 }), n); }
      svg.append(g);
    });
    return svg;
  };

  /* 글을 대표하는 그림 한 장: 사진 → 표지 → 루트 약도 */
  App.photoOf = p => {
    const pic = p.photos[0], img = h('img', { src: pic?.thumb || App.cover(p), alt: '', loading: 'lazy', decoding: 'async', width: 480, height: 360 });
    return h('span', { class: 'pic' + (pic ? '' : ' drawn') }, img, !pic && isPlainRoute(p) && p.stops?.length > 1 && App.routeArt(p.stops));
  };
})();
