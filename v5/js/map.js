/* 지도: OpenFreeMap 벡터 타일을 눈에 익은 지도 색으로 칠함. 키 없이 동작 */
(() => {
  const App = window.App, { h } = App;
  const INK = '#1d2736', RED = '#d8382f', BLUE = '#2c5d9e', GREY = '#7c8796', PAPER = '#ffffff';
  const KOREA = { type: 'Polygon', coordinates: [[[124.5, 33], [125, 32.9], [127.5, 32.9], [129, 34.9], [129.8, 35.6], [132, 37], [132, 37.6], [129, 38.7], [126.6, 38.1], [124.5, 38], [124.5, 33]]] };
  const HOME = { domestic: [[125.3, 32.9], [131.95, 38.65]], overseas: [[68, -38], [180, 56]] };

  function style() {
    /* 한국 안은 한글 이름 그대로, 밖은 한국어 표기 → 영어 순서 */
    const label = ['case', ['==', ['slice', ['coalesce', ['get', 'name:ko'], ['get', 'name'], ''], 0, 6], '조선민주주의'], '북한', ['within', KOREA], ['coalesce', ['get', 'name:ko'], ['get', 'name']], ['coalesce', ['get', 'name:ko'], ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name']]];
    const src = (id, type, layer, rest) => ({ id, type, source: 'ofm', 'source-layer': layer, ...rest });
    const is = (...v) => ['match', ['get', 'class'], v, true, false];
    const w = (...s) => ['interpolate', ['exponential', 1.5], ['zoom'], ...s];
    const text = (id, layer, filter, size, color, extra = {}, paint = {}) => src(id, 'symbol', layer, { filter, ...extra.zoom, layout: { 'text-field': label, 'text-font': ['Noto Sans Bold'], 'text-size': size, 'text-max-width': 7, 'text-padding': 4, ...extra.layout }, paint: { 'text-color': color, 'text-halo-color': 'rgba(255,255,255,.94)', 'text-halo-width': 1.5, ...paint } });
    return {
      version: 8, glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
      sources: {
        ofm: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
        dokdo: { type: 'geojson', data: { type: 'FeatureCollection', features: [['독도', 131.8664, 37.2411], ['울릉도', 130.8664, 37.5044]].map(([n, x, y]) => ({ type: 'Feature', properties: { n }, geometry: { type: 'Point', coordinates: [x, y] } })) } },
      },
      layers: [
        { id: 'land', type: 'background', paint: { 'background-color': '#f4f5f3' } },
        src('green', 'fill', 'landcover', { filter: is('grass', 'farmland'), paint: { 'fill-color': '#e6efdc', 'fill-opacity': .8 } }),
        src('wood', 'fill', 'landcover', { filter: is('wood'), paint: { 'fill-color': '#d3e6c8', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 4, .55, 10, .85] } }),
        src('sand', 'fill', 'landcover', { filter: is('sand'), paint: { 'fill-color': '#f3ecd8' } }),
        src('ice', 'fill', 'landcover', { filter: is('ice'), paint: { 'fill-color': '#ffffff' } }),
        src('town', 'fill', 'landuse', { filter: is('residential', 'suburb', 'neighbourhood', 'commercial', 'retail'), paint: { 'fill-color': '#e9eaec', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 5, .85, 13, .5] } }),
        src('park', 'fill', 'park', { paint: { 'fill-color': '#cbe3bd', 'fill-opacity': .55 } }),
        src('sea', 'fill', 'water', { paint: { 'fill-color': '#b9d7ef' } }),
        src('river', 'line', 'waterway', { filter: is('river'), paint: { 'line-color': '#a9cbe8', 'line-width': w(6, .5, 14, 4) } }),
        src('runway', 'line', 'aeroway', { minzoom: 10, filter: is('runway'), paint: { 'line-color': '#d3d8df', 'line-width': w(10, 1, 15, 22) } }),
        src('building', 'fill', 'building', { minzoom: 14.5, paint: { 'fill-color': '#e7e6e2', 'fill-outline-color': '#d3d1cb' } }),
        src('path', 'line', 'transportation', { minzoom: 14, filter: is('path', 'track'), paint: { 'line-color': '#c9c5ba', 'line-width': 1.2, 'line-dasharray': [2, 1.6] } }),
        src('road-s-edge', 'line', 'transportation', { minzoom: 12.5, filter: is('minor', 'service'), layout: { 'line-cap': 'round' }, paint: { 'line-color': '#dcdfe4', 'line-width': w(12.5, .8, 18, 15) } }),
        src('road-m-edge', 'line', 'transportation', { minzoom: 9, filter: is('secondary', 'tertiary'), layout: { 'line-cap': 'round' }, paint: { 'line-color': '#d0d5dc', 'line-width': w(9, .8, 18, 22) } }),
        src('road-l-edge', 'line', 'transportation', { minzoom: 5.5, filter: is('motorway', 'trunk', 'primary'), layout: { 'line-cap': 'round' }, paint: { 'line-color': '#e6c680', 'line-width': w(6, .55, 10, 3, 18, 28) } }),
        src('road-s', 'line', 'transportation', { minzoom: 13.5, filter: is('minor', 'service'), layout: { 'line-cap': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': w(13.5, .8, 18, 12.5) } }),
        src('road-m', 'line', 'transportation', { minzoom: 10, filter: is('secondary', 'tertiary'), layout: { 'line-cap': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': w(10, .6, 18, 19) } }),
        src('road-l', 'line', 'transportation', { minzoom: 8, filter: is('motorway', 'trunk', 'primary'), layout: { 'line-cap': 'round' }, paint: { 'line-color': '#fde7ab', 'line-width': w(8, .7, 10, 2, 18, 24) } }),
        src('rail', 'line', 'transportation', { minzoom: 9, filter: is('rail', 'transit'), paint: { 'line-color': '#a9afba', 'line-width': w(9, .7, 16, 2.4), 'line-dasharray': [3, 2] } }),
        src('line-state', 'line', 'boundary', { minzoom: 5, filter: ['all', ['==', ['get', 'admin_level'], 4], ['!=', ['get', 'maritime'], 1]], paint: { 'line-color': '#9aa4b4', 'line-width': 1, 'line-dasharray': [3, 2], 'line-opacity': .7 } }),
        src('line-country', 'line', 'boundary', { filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]], paint: { 'line-color': '#7d8798', 'line-width': 1.2, 'line-opacity': .6, 'line-dasharray': [4, 2] } }),
        /* 바다 이름은 한국어 표기가 있는 것만. 동해가 다른 이름으로 나올 일이 없음 */
        text('name-sea', 'water_name', ['all', ['has', 'name:ko'], ['match', ['geometry-type'], ['Point'], true, false]], ['interpolate', ['linear'], ['zoom'], 2, 11, 6, 15], '#4d84b8', { layout: { 'text-field': ['get', 'name:ko'], 'text-letter-spacing': .25 } }, { 'text-halo-width': 0 }),
        text('name-road', 'transportation_name', is('primary', 'secondary', 'tertiary', 'minor', 'trunk'), 11, '#6b7382', { zoom: { minzoom: 14.5 }, layout: { 'symbol-placement': 'line', 'text-font': ['Noto Sans Regular'] } }),
        text('name-poi', 'poi', ['all', ['has', 'name'], is('restaurant', 'cafe', 'fast_food', 'bar', 'bakery', 'attraction', 'museum', 'lodging', 'castle', 'art_gallery', 'zoo', 'aquarium', 'park', 'beer', 'ice_cream', 'theatre', 'stadium', 'place_of_worship', 'railway', 'shop')], 11.5, '#7a5632', { zoom: { minzoom: 15 }, layout: { 'text-font': ['Noto Sans Regular'], 'text-offset': [0, .3], 'text-optional': true, 'symbol-sort-key': ['get', 'rank'] } }),
        text('name-air', 'aerodrome_label', ['has', 'iata'], 11, '#2c5d9e', { zoom: { minzoom: 9 } }),
        text('name-village', 'place', is('village', 'suburb', 'quarter', 'neighbourhood'), 11.5, '#667184', { zoom: { minzoom: 11.5 }, layout: { 'text-font': ['Noto Sans Regular'], 'symbol-sort-key': ['get', 'rank'] } }),
        text('name-town', 'place', is('town'), ['interpolate', ['linear'], ['zoom'], 8, 11, 14, 15], '#47536a', { zoom: { minzoom: 9 }, layout: { 'symbol-sort-key': ['get', 'rank'] } }),
        { id: 'name-dokdo', type: 'symbol', source: 'dokdo', minzoom: 4.4, maxzoom: 12, layout: { 'text-field': ['get', 'n'], 'text-font': ['Noto Sans Bold'], 'text-size': 11.5, 'text-offset': [0, .9], 'text-anchor': 'top', 'text-allow-overlap': true }, paint: { 'text-color': INK, 'text-halo-color': '#fff', 'text-halo-width': 1.4 } },
        { id: 'dot-dokdo', type: 'circle', source: 'dokdo', minzoom: 4.4, maxzoom: 9, paint: { 'circle-radius': 2.6, 'circle-color': '#7fae6a', 'circle-stroke-color': '#fff', 'circle-stroke-width': 1 } },
        text('name-city', 'place', is('city'), ['interpolate', ['linear'], ['zoom'], 4, 11, 9, 16, 13, 20], INK, { zoom: { minzoom: 3.6 }, layout: { 'symbol-sort-key': ['get', 'rank'] } }),
        text('name-country', 'place', is('country'), ['interpolate', ['linear'], ['zoom'], 2, 11, 6, 18], '#565f6f', { zoom: { maxzoom: 7 }, layout: { 'text-letter-spacing': .08, 'symbol-sort-key': ['get', 'rank'] } }),
      ],
    };
  }

  const words = { 'AttributionControl.ToggleAttribution': '지도 출처', 'NavigationControl.ZoomIn': '확대', 'NavigationControl.ZoomOut': '축소', 'CooperativeGesturesHandler.WindowsHelpText': 'Ctrl을 누른 채 굴리면 확대돼요', 'CooperativeGesturesHandler.MacHelpText': '⌘을 누른 채 굴리면 확대돼요', 'CooperativeGesturesHandler.MobileHelpText': '두 손가락으로 움직여 주세요' };
  const LIB = 'vendor/maplibre-gl.js';
  const make = (container, opt) => {
    const m = new maplibregl.Map({ container, style: style(), dragRotate: false, pitchWithRotate: false, touchPitch: false, maxPitch: 0, renderWorldCopies: true, fadeDuration: 120, locale: words, attributionControl: false,
      localIdeographFontFamily: '"Pretendard Variable","Apple SD Gothic Neo","Malgun Gothic",sans-serif', ...opt });
    m.touchZoomRotate.disableRotation(); m.keyboard.disableRotation();
    m.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: '가게 자료 <a href="https://overturemaps.org" target="_blank" rel="noopener">Overture Maps</a>' }), 'bottom-left');
    /* 작은 지도에서는 출처를 접어 둠. (i)를 누르면 펼쳐짐 */
    if (!App.wide.matches) m.once('idle', () => { const a = m.getContainer().querySelector('.maplibregl-ctrl-attrib'); a?.classList.remove('maplibregl-compact-show'); a?.removeAttribute('open'); });
    return m;
  };

  /* 핀: 생도 글은 파랑, AI 추천은 회색, 고르면 빨간 마후라 색 */
  const pinSvg = (icon, fill) => `<svg xmlns="http://www.w3.org/2000/svg" width="88" height="104" viewBox="0 0 44 52"><path d="M22 50S5 34.500 5 20.500a17 17 0 0 1 34 0C39 34.500 22 50 22 50Z" fill="${INK}" opacity=".22" transform="translate(0 1.800)"/><path d="M22 48S4.500 33.500 4.500 19.500a17.500 17.500 0 0 1 35 0C39.500 33.500 22 48 22 48Z" fill="${PAPER}"/><path d="M22 44S7.500 31 7.500 19.500a14.500 14.500 0 0 1 29 0C36.500 31 22 44 22 44Z" fill="${fill}"/>${icon ? `<g transform="translate(12.600 10) scale(.78)" stroke="#fff" fill="none">${App.iconSvg(icon).replace('width="', 'data-w="').replace(/^<svg /, '<svg width="24" height="24" ').replace(/currentColor/g, '#fff').replace('1.900', '2.300')}</g>` : `<circle cx="22" cy="19.500" r="5.500" fill="${PAPER}"/>`}</svg>`;
  const raster = svg => new Promise((ok, no) => { const i = new Image(88, 104); i.onload = () => { const c = document.createElement('canvas'); c.width = 88; c.height = 104; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0, 88, 104); ok(g.getImageData(0, 0, 88, 104)); }; i.onerror = no; i.src = 'data:image/svg+xml,' + encodeURIComponent(svg); });
  async function addPins(m) {
    const set = { here: [null, RED], ...Object.fromEntries(Object.entries(App.CATS).flatMap(([k, c]) => [[k, [c.icon, BLUE]], [k + '-on', [c.icon, RED]], ['ai-' + k, [c.icon, GREY]], ['ai-' + k + '-on', [c.icon, RED]]])) };
    await Promise.all(Object.entries(set).map(async ([k, [ic, col]]) => { const d = await raster(pinSvg(ic, col)); if (!m.hasImage(k)) m.addImage(k, d, { pixelRatio: 2 }); }));
  }

  /* ---------- 큰 지도 한 개를 화면마다 옮겨 다니며 씀 ---------- */
  const Stage = App.stage = {
    el: h('div', { class: 'stage' }), map: null, ready: null, dead: false, onselect: null, selected: null, last: '',

    start() {
      if (this.ready) return this.ready;
      if (!this.box) { this.box = h('div', { class: 'stage-map' }); this.peek = h('div', { class: 'peek' }); this.el.append(this.box, this.peek); }
      return this.ready = App.load(LIB).then(() => new Promise(ok => {
        let m;
        try { m = this.map = make(this.box, { bounds: HOME.domestic, fitBoundsOptions: { padding: 10 } }); }
        catch (e) { console.error(e); this.dead = true; this.el.classList.add('dead'); this.el.append(h('p', null, '이 브라우저에서는 지도를 그릴 수 없어요. 목록과 ‘지도 앱으로 열기’는 그대로 쓸 수 있어요.')); return ok(false); }
        m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
        new ResizeObserver(() => m.resize()).observe(this.el);
        m.on('load', async () => { await addPins(m); this.layers(m); ok(true); });
      }), e => { console.error(e); this.ready = null; return false; });
    },
    layers(m) {
      const empty = { type: 'FeatureCollection', features: [] };
      m.addSource('lines', { type: 'geojson', data: empty }); m.addSource('points', { type: 'geojson', data: empty }); m.addSource('posts', { type: 'geojson', data: empty, cluster: true, clusterRadius: 38, clusterMaxZoom: 13, clusterProperties: { mine: ['+', ['case', ['==', ['slice', ['get', 'cat'], 0, 3], 'ai-'], 0, 1]] } });
      /* 여러 글을 볼 때는 옅은 비행운 한 줄. 글 하나를 볼 때는 위에 덮은 캔버스에서 KF-21이 날아감 */
      const smoke = (id, color, width, blur) => m.addLayer({ id, type: 'line', source: 'lines', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': color, 'line-width': width, 'line-blur': blur } });
      smoke('course-edge', '#93b8e0', 7, 2); smoke('course', '#ffffff', 3.4, .8);
      const sky = h('canvas', { class: 'sky', 'aria-hidden': 'true' }); m.getCanvasContainer().append(sky);
      this.sky = App.flight.show(sky, () => {
        const box = m.getCanvas(), W = box.clientWidth, H = box.clientHeight; if (!this.route) return null; if (!W || !H) return { W: 1, H: 1 };
        const P = this.route.map(p => { const q = m.project([p.lng, p.lat]); return [q.x, q.y]; }), L = P.slice(1).map((b, i) => Math.hypot(b[0] - P[i][0], b[1] - P[i][1])).sort((a, b) => a - b);
        return { W, H, path: App.flight.path(P, { k: Math.min(1.15, Math.max(.62, L[L.length >> 1] / 150)), R: 34 }) };
      });
      m.on('render', () => { if (this.route) this.sky.draw(); });
      m.addLayer({ id: 'group', type: 'circle', source: 'posts', filter: ['has', 'point_count'], paint: { 'circle-color': ['case', ['>', ['get', 'mine'], 0], BLUE, GREY], 'circle-radius': ['step', ['get', 'point_count'], 15, 10, 18, 40, 23], 'circle-stroke-color': PAPER, 'circle-stroke-width': 3 } });
      m.addLayer({ id: 'group-n', type: 'symbol', source: 'posts', filter: ['has', 'point_count'], layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-font': ['Noto Sans Bold'], 'text-size': 13, 'text-allow-overlap': true }, paint: { 'text-color': '#fff' } });
      m.addLayer({ id: 'pins', type: 'symbol', source: 'posts', filter: ['!', ['has', 'point_count']], layout: { 'icon-image': ['get', 'cat'], 'icon-anchor': 'bottom', 'icon-size': .86, 'icon-allow-overlap': true, 'symbol-sort-key': ['-', ['get', 'likes']] } });
      m.addLayer({ id: 'spot', type: 'symbol', source: 'points', filter: ['!', ['has', 'n']], layout: { 'icon-image': ['get', 'cat'], 'icon-anchor': 'bottom', 'icon-allow-overlap': true, 'icon-size': 1.05 } });
      m.addLayer({ id: 'stop', type: 'circle', source: 'points', filter: ['has', 'n'], paint: { 'circle-color': PAPER, 'circle-radius': 12, 'circle-stroke-color': BLUE, 'circle-stroke-width': 3 } });
      m.addLayer({ id: 'stop-n', type: 'symbol', source: 'points', filter: ['has', 'n'], layout: { 'text-field': ['get', 'n'], 'text-font': ['Noto Sans Bold'], 'text-size': 13, 'text-allow-overlap': true }, paint: { 'text-color': BLUE } });
      m.on('click', 'group', async e => { const f = e.features[0]; m.easeTo({ center: f.geometry.coordinates, zoom: await m.getSource('posts').getClusterExpansionZoom(f.properties.cluster_id) + .3 }); });
      m.on('click', 'pins', e => this.pick(e.features[0].properties.id));
      m.on('click', e => { if (!m.queryRenderedFeatures(e.point, { layers: ['pins', 'group'] }).length) this.pick(null); });
      for (const l of ['pins', 'group']) { m.on('mouseenter', l, () => m.getCanvas().style.cursor = 'pointer'); m.on('mouseleave', l, () => m.getCanvas().style.cursor = ''); }
    },
    /* 지금 보이는 화면의 지도 자리로 이사 */
    put(slot) {
      if (!slot) { this.el.remove(); return; }
      if (this.el.parentNode !== slot) slot.append(this.el);
      this.start().then(ok => {
        if (!ok) return;
        const g = this.map.cooperativeGestures, inline = !App.wide.matches && !document.body.classList.contains('map-full');
        inline ? g.enable() : g.disable(); this.map.resize();
      });
    },
    pick(id) {
      if (!this.map?.getLayer('pins') || this.selected === id) return; this.selected = id;
      this.map.setLayoutProperty('pins', 'icon-image', ['case', ['==', ['get', 'id'], id || ''], ['concat', ['get', 'cat'], '-on'], ['get', 'cat']]);
      this.map.setLayoutProperty('pins', 'icon-size', ['case', ['==', ['get', 'id'], id || ''], 1.1, .86]);
      this.peek.replaceChildren(...(id && this.onselect ? [this.onselect(id)].filter(Boolean) : []));
    },
    /* 지도가 자리를 잡고 눈에 보이면 1번부터 끝까지 날아감 */
    launch() {
      const m = this.map, id = this.take = (this.take || 0) + 1; this.io?.disconnect(); if (!this.route) return;
      this.sky.ready();
      const go = () => { this.io = App.flight.seen(this.el, .4, () => setTimeout(() => { if (id === this.take && this.route) this.sky.fly(); }, 200)); };
      m.isMoving() ? m.once('moveend', () => { if (id === this.take) go(); }) : go();
    },
    async show({ posts = [], post, points, scope = 'domestic', key = '' }) {
      if (!await this.start()) return;
      const m = this.map, line = (stops, on) => ({ type: 'Feature', properties: { on }, geometry: { type: 'LineString', coordinates: stops.map(s => [s.lng, s.lat]) } });
      const dot = (p, props) => ({ type: 'Feature', properties: props, geometry: { type: 'Point', coordinates: [p.lng, p.lat] } });
      const focus = points || (post && (post.category === 'route' ? post.stops : [post])) || [];
      const route = focus.length > 1 || post?.category === 'route';
      m.getSource('posts').setData({ type: 'FeatureCollection', features: focus.length ? [] : posts.map(p => dot(p, { id: p.id, cat: (p.ai ? 'ai-' : '') + p.category, likes: p.likes })) });
      m.getSource('points').setData({ type: 'FeatureCollection', features: focus.map((p, i) => dot(p, route ? { n: String(i + 1) } : { cat: post?.category && !points ? post.category : 'here' })) });
      m.getSource('lines').setData({ type: 'FeatureCollection', features: focus.length ? [] : posts.filter(p => p.stops?.length > 1).map(p => line(p.stops, false)) });
      if (!focus.length) this.pick(posts.some(p => p.id === this.selected) ? this.selected : null); else this.pick(null);

      const now = JSON.stringify([key, focus.map(p => [p.lat, p.lng]), focus.length ? 0 : posts.map(p => p.id)]);
      if (now === this.last) return; this.last = now;
      this.take = (this.take || 0) + 1; this.route = route && focus.length > 1 ? focus : null;
      if (this.route && !points) { this.sky.ready(); setTimeout(() => { if (this.last === now) this.launch(); }); } else this.sky.full();
      const box = m.getContainer().getBoundingClientRect(), pad = App.wide.matches ? { top: 60, bottom: 50, left: 60, right: 70 } : { top: 46, bottom: 22, left: 72, right: 68 }; /* 단추에 핀이 가리지 않게 */
      const jump = box.width < 10 || matchMedia('(prefers-reduced-motion:reduce)').matches ? { duration: 0 } : { duration: 650 };
      const all = focus.length ? focus : posts.flatMap(p => p.stops?.length ? p.stops : [p]);
      if (!all.length || (!focus.length && !key.includes('region'))) {
        if (!all.length || scope === 'domestic') return void m.fitBounds(HOME[scope], { padding: { top: App.wide.matches ? 6 : 30, bottom: 6, left: 6, right: 6 }, ...jump });
      }
      if (all.length === 1 || (focus.length && !route)) return void m.easeTo({ center: [all[0].lng, all[0].lat], zoom: focus.length ? (all[0].geo === 'pin' ? 14.5 : 16) : 12, ...jump });
      const b = new maplibregl.LngLatBounds(); all.forEach(p => b.extend([p.lng, p.lat]));
      m.fitBounds(b, { padding: pad, maxZoom: focus.length ? 16 : 13, ...jump });
    },
    /* 지도에 이미 실려 온 가게·명소 이름으로 "혹시 여기?"를 제안 */
    async nearby(p, meters = 90) {
      if (!await this.start()) return [];
      const m = this.map;
      if (m.getZoom() < 14) m.jumpTo({ center: [p.lng, p.lat], zoom: 16 });
      await new Promise(ok => { if (m.areTilesLoaded() && !m.isMoving()) return ok(); const t = setTimeout(ok, 4000); m.once('idle', () => { clearTimeout(t); ok(); }); });
      return near(m, p, meters);
    },
  };
  const SKIP = /^(bus|parking|toilets|bicycle_parking|atm|vending_machine|post|waste_basket|bench|fuel|entrance|office|school|college|police|information|car|laundry|hairdresser|bank|gate|town_hall|fire_station|bus_station)$/;
  const near = (m, p, meters) => {
    const seen = new Map();
    for (const f of m.querySourceFeatures('ofm', { sourceLayer: 'poi' })) {
      const name = f.properties['name:ko'] || f.properties.name; if (!name || f.geometry.type !== 'Point' || SKIP.test(f.properties.class)) continue;
      const [lng, lat] = f.geometry.coordinates, d = App.km(p, { lat, lng }) * 1000;
      if (d <= meters && (!seen.has(name) || seen.get(name).d > d)) seen.set(name, { name, lat, lng, d, kind: f.properties.class });
    }
    return [...seen.values()].sort((a, b) => a.d - b.d).slice(0, 12);
  };

  /* ---------- 위치 고르기 창: 핀은 가운데 고정, 지도를 움직임 ---------- */
  App.pickPlace = ({ scope = 'domestic', from = null, bias = null, title = '어디였나요?' }) => new Promise(done => {
    let place = null, seq = 0, timer, moved = false, chosen = null;
    const out = h('p', { class: 'pick-now', 'aria-live': 'polite' }, '지도를 움직이거나 이름으로 찾아 주세요.');
    const ok = App.btn('여기로 정하기', () => d.close('ok'), 'main', 'check'); ok.disabled = true;
    const list = h('div', { class: 'pick-list' });
    const q = h('input', { type: 'search', id: 'pick-q', oninput: () => typed(), onfocus: () => { if (!q.value.trim()) idle(); }, onpaste: e => { const t = e.clipboardData?.getData('text') || ''; if (App.places.isShared(t)) { e.preventDefault(); q.value = ''; bring(t); } }, placeholder: scope === 'domestic' ? '가게, 명소, 동네 이름' : '도시, 명소 이름', autocomplete: 'off', enterkeyhint: 'search', 'aria-label': '장소 이름으로 찾기' });
    const box = h('div', { class: 'pick-map' }), center = h('div', { class: 'pick-pin', 'aria-hidden': 'true' }); center.innerHTML = pinSvg(null, RED);
    /* 지도 앱에서 고른 곳 가져오기: 공유 → 비행운(설치한 안드로이드), 또는 링크를 복사해 붙여넣기 */
    const go2 = (text, link) => h('a', { class: 'btn ghost small', ...link }, text), paste = () => navigator.clipboard?.readText ? navigator.clipboard.readText().then(t => t.trim() ? bring(t) : App.toast('복사한 내용이 없어요. 지도 앱에서 링크를 먼저 복사해 주세요.'), () => { q.focus(); App.toast('검색 칸을 길게 눌러 붙여넣어 주세요.'); }) : (q.focus(), App.toast('검색 칸을 길게 눌러 붙여넣어 주세요.'));
    const ways = h('div', { class: 'pick-ways' }, h('button', { type: 'button', class: 'link', 'aria-expanded': 'false', onclick: e => { const on = ways.classList.toggle('open'); e.currentTarget.setAttribute('aria-expanded', String(on)); if (on) list.replaceChildren(); } }, '네이버 지도, 구글 지도에서 가져오기'),
      h('div', { class: 'pick-how' }, h('p', null, '지도 앱에서 장소를 열고 공유를 눌러 링크를 복사한 다음, 여기로 돌아와 붙여넣기를 눌러 주세요.'), h('div', { class: 'row wrap' }, go2('네이버 지도 열기', App.geo.naverFind(from?.name || '')), go2('구글 지도 열기', { href: 'https://www.google.com/maps', target: '_blank', rel: 'noopener' }), App.btn('붙여넣기', paste, 'main small'))));
    const d = h('dialog', { class: 'pick', 'aria-label': title },
      h('header', null, h('h2', { tabindex: -1, autofocus: true }, title), h('button', { type: 'button', class: 'round', 'aria-label': '닫기', onclick: () => d.close('') }, App.icon('x'))),
      h('form', { class: 'searchbar', onsubmit: e => { e.preventDefault(); find(true); } }, App.icon('search'), q, h('button', { type: 'submit', class: 'btn main small' }, '찾기')), ways, list,
      h('div', { class: 'pick-area' }, box, center,
        h('button', { type: 'button', class: 'round here', 'aria-label': '지금 있는 곳으로', onclick: locate }, App.icon('here'))),
      h('footer', null, out, ok));
    document.body.append(d); d.showModal();

    const start = from ? { center: [from.lng, from.lat], zoom: from.zoom || 15.5 } : { bounds: HOME[scope], fitBoundsOptions: { padding: 10 } };
    let m;
    const say = p => {
      const block = App.blockedArea(p) || (p.military && { name: '군 시설' });
      place = block ? null : p; ok.disabled = !place || taking > 0;
      out.replaceChildren(...(block ? [h('b', null, '이 위치는 올릴 수 없어요.'), h('small', null, `${block.name} 안이나 바로 옆이에요. 다른 곳을 골라 주세요.`)] : [h('b', null, p.name || p.area || '이름 없는 곳'), h('small', null, p.address || `${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}`)]));
    };
    /* 이름과 좌표는 고른 그대로 두고 주소만 채움 */
    const fill = async () => {
      const keep = chosen, mine = ++seq; if (keep.address && keep.region) return say(chosen = { ...keep, poi: keep.poi ?? true });
      ok.disabled = true; out.replaceChildren(h('b', null, keep.name), h('small', null, keep.area || '주소 찾는 중'));
      const a = await App.geo.at(keep.lat, keep.lng).catch(() => null); if (mine !== seq) return;
      say(chosen = { ...keep, poi: keep.poi ?? true, scope: a?.region ? a.scope : App.geo.inKorea(keep.lat, keep.lng) ? 'domestic' : 'overseas', region: a?.region || keep.region || keep.area?.split(' ')[0] || '', area: a?.area || keep.area || '', address: keep.address || a?.address || keep.area || '', military: a?.military });
    };
    const look = async () => {
      const c = m.getCenter(), mine = ++seq, z = m.getZoom();
      if (z < 9 && !chosen) { place = null; ok.disabled = true; out.textContent = '조금 더 확대해서 정확한 곳을 골라 주세요.'; return; }
      if (chosen && App.km(chosen, { lat: c.lat, lng: c.lng }) < .012) return fill();
      chosen = null; ok.disabled = true; out.textContent = '주소 찾는 중';
      const at = { lat: +c.lat.toFixed(6), lng: +c.lng.toFixed(6) };
      try { const p = await App.geo.at(at.lat, at.lng); if (mine === seq) { const n = z > 14.5 && [...near(m, at, 25), ...await App.places.near(at, 20).catch(() => [])].sort((a, b) => a.d - b.d)[0]; if (mine === seq) say({ ...p, ...(n && { name: n.name, poi: true, kind: n.kind }) }); } }
      catch { if (mine === seq) say({ ...at, name: '', area: '', region: '', address: '', scope: App.geo.inKorea(at.lat, at.lng) ? 'domestic' : 'overseas' }); }
    };
    const go = (p, zoom = 16) => { chosen = p.name ? p : null; if (m) { ok.disabled = true; m.jumpTo({ center: [p.lng, p.lat], zoom }); clearTimeout(timer); timer = setTimeout(look, 260); } else if (chosen) fill(); else say(p); list.replaceChildren(); };
    /* 결과 한 줄: 종류 그림, 이름, 동네, 떨어진 거리 */
    const ICON = { food: 'fork', cafe: 'cup', stay: 'bed', sight: 'mount' }, base = () => bias || (from?.lat != null ? from : null) || App.here || null;
    const item = p => { const b = base(), km = b ? App.km(b, p) : Infinity; return h('button', { type: 'button', onclick: () => go(p) }, App.icon(ICON[p.kind] || 'pin'), h('span', null, h('b', null, p.name), h('small', null, p.address || p.area)), h('em', null, p.cadet ? '생도 추천' : km < 100 && km > .005 && App.dist(km))); };
    const draw = (L, ...more) => { ways.classList.remove('open'); list.replaceChildren(...L.map(item), ...more); list.scrollTop = 0; };
    let ask = 0, wait = 0, taking = 0;
    /* 아무것도 안 적었을 때: 최근에 고른 곳, 사진이나 핀 가까이에 있는 곳 */
    async function idle() {
      const mine = ++ask, b = base(), old = App.places.recent(scope).slice(0, 3); if (old.length) draw(old);
      const L = b && (bias || from) ? (await App.places.near(b, 150).catch(() => [])).filter(p => !old.some(o => o.name === p.name)).slice(0, 5) : []; if (mine === ask && !q.value.trim() && L.length) draw([...L, ...old]);
    }
    function typed() { clearTimeout(wait); const t = q.value.trim(); if (t.length < 2) { ask++; list.replaceChildren(); if (!t) idle(); return; } wait = setTimeout(() => find(false), 220); }
    /* 지도 앱에서 복사해 온 글이나 링크 */
    async function bring(t) {
      clearTimeout(wait); const mine = taking = ++ask; ok.disabled = true; /* 찾는 동안 앞에 고른 곳으로 정해지지 않게 */ ways.classList.remove('open'); list.replaceChildren(h('p', null, '가져온 곳을 찾는 중'));
      const p = await App.places.bring(t).catch(e => { console.warn('bring', e); return {}; }); if (taking === mine) { taking = 0; ok.disabled = !place; } if (mine !== ask) return;
      if (p.lat != null) { go(p, 17); App.toast(p.exact ? '지도 앱에서 고른 곳을 가져왔어요.' : '주소로 찾았어요. 핀이 맞는지 봐 주세요.'); return; }
      if (p.name) { q.value = p.name; return find(true); } list.replaceChildren(h('p', null, '이 내용에서는 위치를 못 찾았어요. 장소 이름으로 찾아 주세요.'));
    }
    async function find(deep) {
      clearTimeout(wait); const t = q.value.trim(), mine = ++ask; if (!t) return q.focus();
      const xy = App.geo.fromText(t); if (xy && !App.places.isShared(t)) return go(xy); if (App.places.isShared(t)) return bring(t);
      if (deep) { q.blur(); list.replaceChildren(h('p', null, '찾는 중')); }
      const wider = h('button', { type: 'button', class: 'wider', onclick: () => find(true) }, App.icon('search'), h('span', null, `‘${t}’ 더 넓게 찾기`));
      try {
        const r = await App.places.find(t, { scope, bias: base(), deep, onmore: L => { if (mine === ask && (L.length || !deep)) draw(L, ...(deep ? [] : [wider])); } }), less = r.less && h('p', null, `‘${t}’은(는) 못 찾아서 ‘${r.less}’(으)로 찾았어요.`); if (mine !== ask) return;
        if (!deep) return draw(r, wider);
        if (r.length) { draw(r); if (less) list.prepend(less); } else list.replaceChildren(h('p', null, `‘${t}’을(를) 못 찾았어요. 위의 ‘네이버 지도, 구글 지도에서 가져오기’를 쓰거나, 동네 이름으로 찾은 다음 지도를 움직여 맞춰 주세요.`));
      } catch (e) { if (mine !== ask) return; console.warn(e); list.replaceChildren(h('p', null, '장소 찾기 서버가 잠깐 쉬고 있어요. 지도를 직접 움직여 골라 주세요.')); }
    }
    function locate() {
      App.toast('현재 위치를 찾는 중'); App.locateFine().then(p => { if (!d.isConnected) return; go({ lat: p.lat, lng: p.lng }, p.err > 200 ? 15 : 17); App.toast(p.err > 60 ? `오차가 약 ${App.dist(p.err / 1000)}예요. 지도를 움직여 맞춰 주세요.` : '지금 있는 곳이에요.'); }, App.fail);
    }
    App.load(LIB).then(() => {
      if (!d.isConnected) return; m = make(box, chosen ? { center: [chosen.lng, chosen.lat], zoom: 16 } : start);
      m.on('movestart', () => center.classList.add('up'));
      m.on('moveend', () => { center.classList.remove('up'); clearTimeout(timer); timer = setTimeout(look, 260); });
      m.on('load', () => { if (chosen) return look(); if (from) { chosen = from.name ? from : null; look(); } });
    }).catch(e => { console.error(e); center.hidden = true; if (!place) out.textContent = '여기서는 지도를 그릴 수 없어요. 이름으로 찾아 주세요.'; });
    if (App.wide.matches && !from) q.focus(); else if (from?.ask) idle(); /* 사진 위치가 아니라고 했을 때: 그 둘레의 가게를 바로 보여 줌 */
    d.addEventListener('close', () => { clearTimeout(timer); seq++; m?.remove(); d.remove(); if (d.returnValue !== 'ok' || !place) return done(null); const { type, trust, sure, echo, key, d: away, cadet, exact, ask: asked, prior, err, ...p } = place; App.places.remember(p); done({ ...p, geo: 'pin' }); });
    if (App.brought) { const t = App.brought; App.brought = ''; bring(t); }
  });
})();
