/* KF-21 비행: 날개 끝에서 몽글몽글한 비행운이 나오고, 살짝 휘면서 가다가 빙글 돌거나 원을 그림.
   지도와 '들른 순서' 목록, 작은 약도가 모두 이 길을 씀 */
(() => {
  const App = window.App, TAU = Math.PI * 2, still = matchMedia('(prefers-reduced-motion:reduce)');
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  const rand = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
  const turn = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  const jet = new Image(); jet.src = App.JET; const jetReady = jet.decode().catch(() => {});

  /* 장소들을 지나는 길. k = 크기, loop(i) = i번째 구간에서 원을 그릴지, side = 도는 쪽, at[i] = 재주 부리는 자리(0~1) */
  function path(P, { k = 1, R = 24, loop, side, at = [], bend = .42, wave = 0 } = {}) {
    const n = P.length, U = P.slice(1).map((b, i) => { const x = b[0] - P[i][0], y = b[1] - P[i][1], l = Math.hypot(x, y) || 1; return { v: [x / l, y / l], l }; });
    /* 원은 한 구간 걸러 한 번. 알맞은 구간이 없으면 가장 긴 구간에서 */
    const roomy = i => U[i].l > 92 * k, odd = U.some((_, i) => i % 2 && roomy(i)), far = U.reduce((m, u, i) => u.l > U[m].l ? i : m, 0); loop ||= i => odd ? i % 2 === 1 : i === far;
    const T = P.map((_, i) => {
      if (!i) return turn(U[0].v, -bend); if (i === n - 1) return turn(U[n - 2].v, bend * (n % 2 ? 1 : -1));
      const x = U[i - 1].v[0] + U[i].v[0], y = U[i - 1].v[1] + U[i].v[1], l = Math.hypot(x, y); /* 되돌아가는 길이면 옆으로 돌아 나감 */
      return turn(l < .25 ? [-U[i].v[1], U[i].v[0]] : [x / l, y / l], wave * (i % 2 ? 1 : -1));
    });
    const pts = [], legs = []; let s = 0;
    const add = (x, y, a, tag) => { const q = pts.at(-1); if (q) { const d = Math.hypot(x - q.x, y - q.y); if (d < .01) return; s += d; } pts.push({ x, y, a, s, roll: 0, tag }); };
    U.forEach(({ l }, i) => {
      const [a, b] = [P[i], P[i + 1]], g = l * .36, c = [a[0] + T[i][0] * g, a[1] + T[i][1] * g], d = [b[0] - T[i + 1][0] * g, b[1] - T[i + 1][1] * g];
      const from = pts.length, s0 = s, N = clamp(Math.round(l / 5), 14, 90), where = at[i] ?? .5, mid = Math.round(N * where), r = Math.min(l * .17, R * k), round = loop(i) && roomy(i), way = side || (i % 4 < 2 ? 1 : -1); let L0, L1;
      for (let j = 0; j <= N; j++) {
        const t = j / N, u = 1 - t, z = m => u * u * u * a[m] + 3 * u * u * t * c[m] + 3 * u * t * t * d[m] + t * t * t * b[m], v = m => u * u * (c[m] - a[m]) + 2 * u * t * (d[m] - c[m]) + t * t * (b[m] - d[m]);
        const x = z(0), y = z(1), h = Math.atan2(v(1), v(0)); add(x, y, h);
        if (round && j === mid) { L0 = s; const cx = x - way * r * Math.sin(h), cy = y + way * r * Math.cos(h); for (let q = 1; q <= 44; q++) { const w = h + way * TAU * q / 44; add(cx + way * r * Math.sin(w), cy - way * r * Math.cos(w), w); } L1 = s; }
      }
      const len = s - s0 || 1, c0 = round ? (L0 + L1) / 2 : s0 + len * where, half = Math.min(len * .24, 62 * k);
      for (let j = Math.max(0, from - 1); j < pts.length; j++) { const p = pts[j]; if (p.s < s0) continue; p.roll = round ? .85 * smooth((p.s - L0 + 14 * k) / (22 * k)) * smooth((L1 + 14 * k - p.s) / (22 * k)) : l > 62 * k ? TAU * smooth((p.s - c0 + half) / (2 * half)) : 0; if (p.s >= s0 + len) p.roll = 0; }
      legs.push({ s0, s1: s, spot: c0 });
    });
    return { P, pts, legs, len: s, k };
  }
  const spin = (a, b, t) => a + (Math.atan2(Math.sin(b - a), Math.cos(b - a))) * t;
  const where = (path, s) => { let a = 0, b = path.pts.length - 1; while (b - a > 1) { const m = (a + b) >> 1; path.pts[m].s <= s ? a = m : b = m; } const p = path.pts[a], q = path.pts[b], t = clamp((s - p.s) / (q.s - p.s || 1), 0, 1); return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, a: spin(p.a, q.a, t), roll: p.roll + (Math.abs(q.roll - p.roll) > 3 ? 0 : (q.roll - p.roll) * t) }; };

  /* head까지 날아온 만큼 그림. W, H 밖은 건너뜀 */
  function paint(g, path, head, { W, H, hole = 17, rest = false, wing: w0 = 8.5 }) {
    const { pts, k, P } = path, wing = w0 * k, step = Math.max(3.9 * k, path.len / 9000), out = 40, edge = new Path2D(), body = new Path2D(), shade = new Path2D();
    const dot = (o, x, y, r) => { o.moveTo(x + r, y); o.arc(x, y, r, 0, TAU); };
    for (let j = 0; j < pts.length - 1; j++) {
      const p = pts[j], q = pts[j + 1]; if (p.s > head) break;
      if (Math.max(p.x, q.x) < -out || Math.min(p.x, q.x) > W + out || Math.max(p.y, q.y) < -out || Math.min(p.y, q.y) > H + out) continue;
      const d = q.s - p.s, roll = Math.abs(q.roll - p.roll) > 3 ? 0 : q.roll - p.roll;
      for (let i = Math.ceil(p.s / step); i * step < q.s && i * step <= head; i++) {
        const t = (i * step - p.s) / d, x = p.x + (q.x - p.x) * t, y = p.y + (q.y - p.y) * t;
        if (x < -out || x > W + out || y < -out || y > H + out || P.some(o => Math.hypot(o[0] - x, o[1] - y) < hole)) continue;
        const a = spin(p.a, q.a, t), w = wing * Math.cos(p.roll + roll * t), grow = rest ? 1 : .4 + .6 * smooth((head - i * step) / (90 * k));
        for (const e of [0, 1]) {
          const f = rand(i * 2 + e), off = (e ? w : -w) + (rand(i * 2 + e + 5000) - .5) * 3.4 * k, r = (1.7 + 3.1 * f * f) * k * grow, X = x - Math.sin(a) * off, Y = y + Math.cos(a) * off;
          dot(edge, X, Y, r + 1.3 * k); dot(body, X, Y, r); if (f > .7) dot(shade, X + r * .15, Y + r * .25, r * .6);
        }
      }
    }
    g.fillStyle = '#98bce3'; g.fill(edge); g.fillStyle = '#fff'; g.fill(body); g.fillStyle = '#e6eff9'; g.fill(shade);
  }
  function plane(g, { x, y, a, roll }, k, alpha = 1) {
    if (!jet.naturalWidth || alpha <= 0) return;
    const w = 48 * k, h = w * jet.naturalHeight / jet.naturalWidth, c = Math.cos(roll);
    g.save(); g.globalAlpha = alpha; g.translate(x, y); g.rotate(a); g.scale(1, (c < 0 ? -1 : 1) * Math.max(.16, Math.abs(c))); g.drawImage(jet, -w / 2, -h / 2, w, h); g.restore();
  }

  /* 캔버스 하나에서 날림. shape()는 지금 크기에 맞는 길을 돌려줌 */
  function show(canvas, shape) {
    const g = canvas.getContext('2d'); let on = 1, end = 1, run = 0;
    const me = {
      draw() {
        const s = shape(); if (!s) { if (canvas.width) canvas.width = 0; return; }
        const D = Math.min(devicePixelRatio || 1, 2, 15000 / s.H), w = Math.round(s.W * D), h = Math.round(s.H * D);
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; canvas.style.width = s.W + 'px'; canvas.style.height = s.H + 'px'; }
        g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, s.W, s.H); if (!s.path) return; g.translate(s.x || 0, s.y || 0);
        const p = s.path, head = p.len * on; paint(g, p, on < 1 ? head : p.len + 1, { W: s.W, H: s.H, hole: s.hole, rest: on >= 1 && end >= 1, wing: s.wing });
        if (on >= 1) for (const l of p.legs) if (l.s1 - l.s0 > 58 * p.k) plane(g, where(p, l.spot), p.k * (s.jet || 1), end);
        if (on < 1 || end < 1) plane(g, where(p, head), p.k * (s.jet || 1) * 1.12, on < 1 ? 1 : 1 - end);
        return p;
      },
      ready() { run++; on = still.matches ? 1 : 0; end = on; me.draw(); }, /* 이륙 전 */
      full() { run++; on = end = 1; me.draw(); },
      fly(onleg) {
        if (still.matches) return me.full();
        const id = ++run; let t0, seen = 0; on = 0; end = 0;
        jetReady.then(() => requestAnimationFrame(function frame(t) {
          if (id !== run) return; t0 ??= t; const legs = shape()?.path?.legs; if (!legs) return void (on = end = 1);
          const time = clamp(500 + legs.length * 850, 1500, 6000), u = (t - t0) / time;
          on = clamp(.45 * u + .55 * smooth(u), 0, 1); if (u >= 1) { on = 1; end = clamp((t - t0 - time) / 350, 0, 1); }
          const p = me.draw(); while (p && onleg && seen < legs.length && p.len * on >= p.legs[seen].s1 - 1) onleg(++seen);
          if (end < 1) requestAnimationFrame(frame);
        }));
      },
    };
    jetReady.then(() => me.draw()); return me;
  }
  /* 눈에 들어오면 한 번 실행 */
  const seen = (el, amount, f) => { const io = new IntersectionObserver(e => { if (e.at(-1).isIntersecting) { io.disconnect(); f(); } }, { threshold: amount }); io.observe(el); return io; };

  App.flight = { path, show, seen };
})();
