/* 글쓰기: 위치 먼저 → 사진 넣으면 찍힌 위치로 더 정확하게 → 평가 → 이름표 */
(() => {
  const App = window.App, { h, icon } = App;
  const MAX = { spot: 6, route: 20 }, NEAR = 30; /* 고른 곳에서 30km 안이면 사진 위치로 자동 보정 */
  let seq = 0;

  App.views.compose = id => {
    const d = { scope: App.filter.scope, category: App.filter.cat || 'food', title: '', body: '', rating: 0, tags: [], anonymous: false, place: null, photos: [], stops: [], visited: '' };
    let dirty = false, sending = false, note = null, tips = [], urls = [], gone = false;
    const touch = () => { dirty = true; };
    const route = () => d.category === 'route';
    const pics = App.photo.input(true, fs => addPhotos(fs, false)), walk = App.photo.input(true, fs => addPhotos(fs, true));

    const S = Object.fromEntries(['kind', 'where', 'photos', 'name', 'score', 'tags', 'who'].map(k => [k, h('div')]));
    const title = h('input', { id: 'c-title', type: 'text', maxlength: 60, autocomplete: 'off', oninput: () => { d.title = title.value; touch(); clear('name'); } });
    const body = h('textarea', { id: 'c-body', rows: 5, maxlength: 2000, placeholder: '어떤 점이 좋았는지, 다음 사람이 알면 좋을 것을 적어 주세요', oninput: () => { d.body = body.value; touch(); } });
    const visited = h('input', { id: 'c-when', type: 'month', max: new Date().toISOString().slice(0, 7), onchange: () => { d.visited = /^\d{4}-\d{2}$/.test(visited.value) ? visited.value : ''; touch(); } });
    const send = h('button', { type: 'submit', class: 'btn main big' }, id ? '고친 내용 저장' : '올리기');
    const errs = {};
    const part = (key, name, hint, ...kids) => h('section', { class: 'part', 'data-part': key }, h('h2', null, name, hint && h('small', null, hint)), kids, errs[key] = h('p', { class: 'err', role: 'alert' }));
    const clear = k => errs[k] && (errs[k].textContent = '');

    const slot = h('div', { class: 'map-slot small' }), camera = App.perch('camera');
    const form = h('form', { class: 'compose-body', novalidate: true, onsubmit: e => { e.preventDefault(); submit(); } },
      part('kind', '무엇을 알려 줄까요?', '', S.kind),
      part('where', '어디였나요?', '', S.where, slot),
      part('photos', '사진', '찍힌 위치로 핀을 맞춰 드려요', S.photos, pics.el, walk.el),
      part('name', '이름', '', h('label', { class: 'sr', for: 'c-title' }, '이름'), title, S.name),
      part('score', '어땠나요?', '', S.score, h('label', { class: 'sr', for: 'c-body' }, '후기'), body, S.tags, h('p', { class: 'when' }, h('label', { for: 'c-when' }, '다녀온 때'), visited)),
      part('who', '누구 이름으로 올릴까요?', '', S.who),
      h('div', { class: 'submit' }, send, !App.store.live && h('p', { class: 'dim' }, '체험판이라 이 기기에만 저장돼요.')));
    const el = h('div', { class: 'compose' }, h('header', { class: 'sheet-head' }, h('button', { type: 'button', class: 'round', 'aria-label': '닫기', onclick: App.back }, icon('x')), h('h1', { tabindex: -1 }, id ? '글 고치기' : '여행지 올리기')), form);

    /* ---------- 그리기 ---------- */
    const pill = (on, label, onclick, ic) => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(on), onclick }, ic && icon(ic), label);
    function drawKind() {
      S.kind.replaceChildren(
        h('div', { class: 'seg', role: 'group', 'aria-label': '국내와 해외' }, [['domestic', '국내'], ['overseas', '해외']].map(([k, n]) => h('button', { type: 'button', 'aria-pressed': String(d.scope === k), onclick: () => { d.scope = k; if (d.place && d.place.scope !== k) { d.place = null; note = null; } touch(); draw(); App.syncMap(); } }, n))),
        h('div', { class: 'kinds', role: 'group', 'aria-label': '종류' }, Object.entries(App.CATS).map(([k, c]) => pill(d.category === k, c.label, () => { d.category = k; touch(); clear('where'); draw(); App.syncMap(); }, c.icon))));
      title.placeholder = route() ? '예: 제주 동쪽 하루' : '가게나 장소 이름';
      App.$('h2', title.closest('.part') || h('div'))?.firstChild && (title.closest('.part').querySelector('h2').firstChild.textContent = route() ? '루트 이름' : '이름');
    }
    function drawWhere() {
      slot.hidden = route() ? d.stops.length < 1 : !d.place;
      if (!route()) {
        S.where.replaceChildren(d.place
          ? h('div', { class: 'place' }, icon('pin'), h('span', null, h('b', null, d.place.name || d.place.area || '고른 곳'), h('small', null, d.place.address), d.place.geo === 'photo' && h('em', null, icon('check'), '사진 위치로 맞춤')), App.btn('바꾸기', choose, 'ghost small'))
          : h('button', { type: 'button', class: 'pick-open', onclick: choose }, icon('pin'), h('span', null, h('b', null, '위치 고르기'), h('small', null, '이름으로 찾거나 지도에서 골라요'))));
        return;
      }
      S.where.replaceChildren(
        d.stops.length > 0 && h('ol', { class: 'edit-stops' }, d.stops.map((s, i) => {
          const pic = d.photos.find(x => x.key === s.photo);
          return h('li', null, h('span', { class: 'stop-no' }, i + 1),
            h('div', null, h('input', { type: 'text', maxlength: 60, value: s.name, placeholder: '장소 이름', 'aria-label': `${i + 1}번째 장소 이름`, oninput: e => { s.name = e.target.value; touch(); } }),
              h('input', { type: 'text', maxlength: 300, class: 'memo', value: s.memo || '', placeholder: '메모 (선택)', 'aria-label': `${i + 1}번째 메모`, oninput: e => { s.memo = e.target.value; touch(); } }),
              h('small', null, [s.time, s.address].filter(Boolean).join(' '))),
            pic && h('img', { src: pic.url, alt: '' }),
            h('span', { class: 'moves' }, h('button', { type: 'button', 'aria-label': '위로', disabled: !i, onclick: () => move(i, -1) }, icon('up')), h('button', { type: 'button', 'aria-label': '아래로', disabled: i === d.stops.length - 1, onclick: () => move(i, 1) }, icon('down')),
              h('button', { type: 'button', 'aria-label': `${s.name || '장소'} 빼기`, onclick: () => { d.stops.splice(i, 1); touch(); draw(); App.syncMap(); } }, icon('x'))));
        })) || '',
        h('div', { class: 'two' },
          h('button', { type: 'button', class: 'pick-open', onclick: walk.open }, icon('camera'), h('span', null, h('b', null, '사진으로 한 번에'), h('small', null, '찍은 순서대로 루트를 그려요'))),
          h('button', { type: 'button', class: 'pick-open', onclick: choose }, icon('plus'), h('span', null, h('b', null, '장소 하나 추가'), h('small', null, '이름이나 지도로 골라요')))));
    }
    const move = (i, by) => { const [s] = d.stops.splice(i, 1); d.stops.splice(i + by, 0, s); touch(); draw(); App.syncMap(); };
    function drawPhotos() {
      const max = route() ? MAX.route : MAX.spot;
      S.photos.replaceChildren(h('div', { class: 'shots' }, camera, d.photos.map((x, i) => h('figure', null, h('img', { src: x.url, alt: `사진 ${i + 1}`, onerror: e => mend(x, e.target) }), x.lat != null && h('figcaption', null, icon('pin'), '위치 있음'),
        h('button', { type: 'button', 'aria-label': `사진 ${i + 1} 빼기`, onclick: () => { d.photos.splice(i, 1); d.stops.forEach(s => { if (s.photo === x.key) s.photo = null; }); touch(); draw(); } }, icon('x')))),
        d.photos.length < max && h('button', { type: 'button', class: 'shot-add', onclick: pics.open }, icon('camera'), h('span', null, d.photos.length ? `${d.photos.length} / ${max}` : '사진 추가'))),
        !note ? '' : h('div', { class: 'geo-note ' + note.kind, role: 'status' }, note.kind === 'wait' ? h('span', { class: 'spin' }) : icon(note.kind === 'ok' ? 'check' : 'pin'), h('div', null, h('b', null, note.text), note.sub && h('small', null, note.sub), note.acts && h('div', { class: 'row' }, note.acts.map(([n, f]) => h('button', { type: 'button', class: 'link', onclick: f }, n))))));
    }
    /* 이 브라우저가 못 여는 사진(HEIC)은 바로 바꿔서 보여 줌 */
    async function mend(x, img) {
      const fig = img.parentNode; fig.classList.add('nopreview'); if (x.mending) return; x.mending = true;
      try { const j = await App.photo.convert(x.file); if (gone) return; x.file = new File([j], x.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }); x.url = URL.createObjectURL(j); urls.push(x.url); drawPhotos(); }
      catch (e) { console.warn('heic', e); if (gone) return; d.photos = d.photos.filter(y => y !== x); d.stops.forEach(s => { if (s.photo === x.key) s.photo = null; }); draw(); App.toast(`${x.name}은(는) 열 수 없는 사진이라 뺐어요.`); }
    }
    const LIKE = { food: /restaurant|fast_food|bar|beer|food|bakery/, cafe: /cafe|bakery|ice_cream/, stay: /lodging|hotel/, sight: /attraction|museum|castle|park|art|monument|theatre|place_of_worship|stadium|zoo|aquarium/ };
    function drawName() { S.name.replaceChildren(tips.length && !route() ? h('div', { class: 'tips' }, h('small', null, '혹시 여기인가요?'), h('div', { class: 'chips wrap' }, tips.map(t => pill(d.title === t.name, t.name, () => { d.title = title.value = t.name; if (d.place) Object.assign(d.place, { lat: t.lat, lng: t.lng, name: t.name }); touch(); clear('name'); draw(); App.syncMap(); })))) : ''); }
    function drawRest() {
      S.score.replaceChildren(App.planePicker(d.rating, n => { d.rating = n; touch(); clear('score'); }));
      S.tags.replaceChildren(h('div', { class: 'chips wrap', role: 'group', 'aria-label': '태그' }, App.TAGS.map(t => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(d.tags.includes(t)), onclick: e => {
        const on = d.tags.includes(t); if (!on && d.tags.length >= 5) return App.toast('태그는 다섯 개까지 고를 수 있어요.');
        d.tags = on ? d.tags.filter(x => x !== t) : [...d.tags, t]; e.currentTarget.setAttribute('aria-pressed', String(!on)); touch();
      } }, t))));
      S.who.replaceChildren(App.whoPicker(d.anonymous, a => { d.anonymous = a; touch(); }));
    }
    const draw = () => { drawKind(); drawWhere(); drawPhotos(); drawName(); };

    /* ---------- 위치 ---------- */
    async function choose() {
      const last = d.stops.at(-1), p = await App.pickPlace({ scope: d.scope, title: route() ? `${d.stops.length + 1}번째 장소` : '어디였나요?', from: route() ? last && { lat: last.lat, lng: last.lng, zoom: 13.5 } : d.place });
      if (!p) return; touch(); clear('where');
      if (p.scope !== d.scope) { d.scope = p.scope; App.toast(`위치에 맞춰 ${p.scope === 'domestic' ? '국내' : '해외'}로 바꿨어요.`); }
      if (route()) { if (d.stops.length >= 20) return App.toast('장소는 스무 곳까지 넣을 수 있어요.'); d.stops.push({ name: p.name || '', address: p.address, lat: p.lat, lng: p.lng, memo: '', time: null, photo: null, region: p.region, area: p.area }); }
      else { d.place = p; note = null; named(p); }
      draw(); App.syncMap(); if (!route()) suggest();
    }
    const named = p => { if (p.poi && !d.title) { d.title = title.value = p.name; clear('name'); } };
    async function suggest() {
      const at = d.place; tips = []; if (!at) return drawName();
      await new Promise(r => setTimeout(r, 60));
      const list = await App.stage.nearby(at).catch(() => []); if (gone || d.place !== at) return;
      const fit = t => LIKE[d.category]?.test(t.kind) ? 0 : 1; list.sort((a, b) => fit(a) - fit(b) || a.d - b.d);
      tips = [...(at.poi && at.name ? [{ name: at.name, lat: at.lat, lng: at.lng }] : []), ...list].filter((t, i, a) => a.findIndex(x => x.name === t.name) === i).slice(0, 5); drawName();
    }

    /* ---------- 사진 ---------- */
    async function addPhotos(files, asRoute) {
      const max = route() ? MAX.route : MAX.spot, room = max - d.photos.length;
      if (files.length > room) { App.toast(`사진은 ${max}장까지 올릴 수 있어요.`); files = files.slice(0, Math.max(0, room)); }
      if (!files.length) return;
      touch(); note = { kind: 'wait', text: '사진에서 위치를 읽는 중' }; drawPhotos();
      const read = await Promise.all(files.map(App.photo.read)); if (gone) return;
      const inside = read.filter(x => x.lat != null && App.blockedArea(x)), ok = read.filter(x => !inside.includes(x));
      const fresh = ok.map(x => { const url = URL.createObjectURL(x.file); urls.push(url); return { ...x, key: ++seq, url }; });
      d.photos.push(...fresh);
      const first = fresh.map(x => x.at).filter(Boolean).sort((a, b) => a - b)[0];
      if (first && !d.visited) d.visited = visited.value = `${first.getFullYear()}-${String(first.getMonth() + 1).padStart(2, '0')}`;
      const spots = fresh.filter(x => x.lat != null);
      if (inside.length) App.toast(`${App.blockedArea(inside[0]).name} 안에서 찍은 사진 ${inside.length}장은 넣지 않았어요.`);
      if (!spots.length) {
        note = !fresh.length ? null : { kind: 'none', text: fresh.some(x => x.wiped) ? '휴대폰이 사진에서 위치를 지우고 넘겼어요.' : fresh.length > 1 ? '사진들에 위치 정보가 없어요.' : '이 사진에는 위치 정보가 없어요.', sub: (d.place && !route() ? '고른 위치를 그대로 쓸게요. ' : '') + App.photo.hint() };
        return draw();
      }
      draw();
      return route() ? (asRoute || !d.stops.length ? buildRoute(spots) : matchStops(spots)) : refine(spots[0]);
    }
    async function refine(shot) {
      const before = d.place, far = before ? App.km(before, shot) : 0;
      note = { kind: 'wait', text: '사진 위치의 주소를 찾는 중' }; drawPhotos();
      let p; try { p = await App.geo.at(shot.lat, shot.lng); } catch { p = { name: '', poi: false, scope: App.geo.inKorea(shot.lat, shot.lng) ? 'domestic' : 'overseas', region: before?.region || '', area: before?.area || '', address: before?.address || '' }; }
      if (gone || d.place !== before) return;
      if (p.military) { note = { kind: 'none', text: '군 시설로 보이는 위치라서 쓰지 않았어요.', sub: '부대가 나온 사진은 빼 주세요.' }; return drawPhotos(); }
      p = { ...p, lat: shot.lat, lng: shot.lng, geo: 'photo' };
      if (before?.poi && far < .5) Object.assign(p, { name: before.name, poi: true }); /* 이름은 직접 고른 것을 지킴 */
      const use = () => { d.place = p; d.scope = p.scope; named(p);
        note = { kind: 'ok', text: '사진 위치로 더 정확하게 맞췄어요.', sub: (p.address || '') + (before && far > .02 ? `, 처음 고른 곳에서 ${App.dist(far)}` : ''), acts: before && [['되돌리기', () => { d.place = before; d.scope = before.scope; note = { kind: 'none', text: '처음 고른 위치를 쓸게요.', acts: [['사진 위치로 바꾸기', use]] }; draw(); App.syncMap(); suggest(); }]] };
        clear('where'); draw(); App.syncMap(); suggest(); };
      if (!before || (far <= NEAR && p.scope === before.scope)) return use();
      note = { kind: 'ask', text: `사진은 ${p.area || '다른 곳'}에서 찍혔어요.`, sub: `고른 곳에서 ${App.dist(far)} 떨어져 있어요.`, acts: [['사진 위치로 바꾸기', use], ['그대로 두기', () => { note = null; drawPhotos(); }]] };
      drawPhotos();
    }
    /* 여러 장 → 찍은 순서대로, 150m 안에서 이어 찍은 사진은 한 장소로 */
    async function buildRoute(spots) {
      const groups = [];
      for (const x of [...spots].sort((a, b) => (a.at || 0) - (b.at || 0))) { const g = groups.at(-1); if (g && App.km(g, x) < .15) continue; groups.push(x); }
      const made = groups.slice(0, 20 - d.stops.length).map(x => ({ name: '', address: '', memo: '', lat: x.lat, lng: x.lng, photo: x.key, time: x.at ? `${String(x.at.getHours()).padStart(2, '0')}:${String(x.at.getMinutes()).padStart(2, '0')}` : null, region: '', area: '' }));
      d.stops.push(...made); clear('where'); note = { kind: 'wait', text: `${made.length}곳의 이름을 찾는 중` }; draw(); App.syncMap();
      for (const s of made) {
        try { const p = await App.geo.at(s.lat, s.lng); if (gone) return; if (p.military) { d.stops = d.stops.filter(x => x !== s); continue; } Object.assign(s, { address: p.address, region: p.region, area: p.area, name: s.name || (p.poi ? p.name : '') || p.name }); if (s === made[0]) d.scope = p.scope; } catch { /* 이름은 직접 적을 수 있음 */ }
        if (gone) return; if (!el.contains(document.activeElement) || !document.activeElement.closest('.edit-stops')) drawWhere();
      }
      note = { kind: 'ok', text: `사진 ${spots.length}장으로 ${made.length}곳을 이었어요.`, sub: '이름과 순서를 확인해 주세요.' }; draw(); App.syncMap();
    }
    function matchStops(spots) {
      let n = 0; for (const x of spots) { const s = d.stops.map(s => [App.km(s, x), s]).sort((a, b) => a[0] - b[0])[0]; if (s && s[0] < .3 && s[1].photo == null) { s[1].photo = x.key; n++; } }
      note = { kind: 'ok', text: n ? `사진 ${n}장을 가까운 장소에 붙였어요.` : '사진을 넣었어요.', acts: [['이 사진들로 장소 추가', () => buildRoute(spots)]] }; draw();
    }

    /* ---------- 올리기 ---------- */
    async function submit() {
      if (sending) return;
      const miss = [];
      const need = (k, bad, text) => { errs[k].textContent = bad ? text : ''; if (bad) miss.push(k); };
      need('where', route() ? d.stops.length < 2 : !d.place, route() ? '루트에는 장소가 두 곳 이상 필요해요.' : '위치를 골라 주세요.');
      if (route() && !miss.length) need('where', d.stops.some(s => !s.name.trim()), '이름이 빈 장소가 있어요.');
      need('name', !d.title.trim(), route() ? '루트 이름을 적어 주세요.' : '장소 이름을 적어 주세요.'); need('score', !d.rating, '비행기를 눌러 점수를 주세요.');
      if (miss.length) { const s = App.$(`[data-part="${miss[0]}"]`, form); s.scrollIntoView({ behavior: 'smooth', block: 'center' }); (App.$('input,button', s))?.focus({ preventScroll: true }); return; }
      if (!App.needTag(submit)) return;
      const p = route() ? { ...d.stops[0], geo: d.stops[0].photo != null ? 'photo' : 'pin' } : d.place, at = new Map(d.photos.map((x, i) => [x.key, i]));
      const out = { scope: d.scope, category: d.category, title: d.title.trim(), body: d.body.trim(), rating: d.rating, tags: d.tags, anonymous: d.anonymous, region: p.region || '', area: p.area || '', address: p.address || '', lat: p.lat, lng: p.lng, geo: p.geo || 'pin', visited: d.visited || null,
        photos: d.photos.map(x => x.raw ? { raw: x.raw } : { file: x.file }), stops: route() ? d.stops.map(s => ({ name: s.name.trim(), address: s.address || '', memo: (s.memo || '').trim(), time: s.time || null, lat: s.lat, lng: s.lng, photo: at.has(s.photo) ? at.get(s.photo) : null })) : [] };
      sending = true; send.disabled = true; send.classList.add('busy'); const label = send.textContent;
      send.textContent = out.photos.length ? '사진 준비하는 중' : '올리는 중';
      try {
        const saved = await App.store.save(id, out, (n, all) => { send.textContent = `사진 ${n} / ${all} 올리는 중`; });
        dirty = false; App.merge(saved); Object.assign(App.filter, { scope: saved.scope, cat: '', region: '', q: '' }); App.toast(id ? '고친 내용을 저장했어요.' : '올렸어요. 지도에 핀을 꽂았어요.', null, id ? null : 'salute'); App.redraw(); App.go(`#/p/${saved.id}`, true);
      } catch (e) { App.fail(e, '올리지 못했어요. 쓴 내용은 그대로 있으니 다시 눌러 주세요.'); } finally { sending = false; send.disabled = false; send.classList.remove('busy'); send.textContent = label; }
    }

    drawRest(); draw();
    document.head.append(h('link', { rel: 'preconnect', href: 'https://nominatim.openstreetmap.org', crossorigin: '' }));
    if (id) App.store.get(id).then(p => {
      if (!p.mine) throw App.friendly('내가 쓴 글만 바꿀 수 있어요.');
      Object.assign(d, { scope: p.scope, category: p.category, title: p.title, body: p.body, rating: p.rating, tags: [...p.tags], anonymous: p.anonymous, visited: p.visited || '', photos: p.photos.map(x => ({ key: ++seq, raw: x.raw, url: x.thumb })) });
      if (p.category === 'route') d.stops = p.stops.map((s, i) => ({ ...s, photo: s.photo != null ? d.photos[s.photo]?.key ?? null : null, ...(i ? {} : { region: p.region, area: p.area }) })); else d.place = { lat: p.lat, lng: p.lng, geo: p.geo, name: p.title, address: p.address, region: p.region, area: p.area, scope: p.scope };
      title.value = d.title; body.value = d.body; visited.value = d.visited; drawRest(); draw(); App.syncMap();
    }).catch(e => { App.fail(e); App.back(); });

    return { el, title: id ? '글 고치기' : '여행지 올리기', needTag: true,
      map: () => route() ? { points: d.stops, scope: d.scope, key: 'draft' } : { points: d.place ? [d.place] : null, post: null, scope: d.scope, key: 'draft', posts: [] },
      canLeave: () => sending ? (App.toast('올리는 중이에요. 잠깐만 기다려 주세요.'), false) : !dirty || App.ask({ title: '쓰던 글을 버릴까요?', text: '지금 나가면 적은 내용이 사라져요.', yes: '버리기', no: '계속 쓰기', danger: true }),
      dirty: () => dirty, destroy: () => { gone = true; urls.forEach(u => URL.revokeObjectURL(u)); } };
  };
})();
