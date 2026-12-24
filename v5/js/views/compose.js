/* 글쓰기: 사진과 사진마다 이야기 → 찍힌 위치가 맞는지 확인 → 평가 → 이름표 */
(() => {
  const App = window.App, { h, icon } = App;
  const MAX = { spot: 10, route: 20 };

  App.views.compose = id => {
    const pre = !id && App.preset || {}; App.preset = null; /* AI 추천이나 특박 화면에서 넘어오면 몇 칸을 미리 채워 둠 */
    const d = { scope: pre.scope || pre.place?.scope || App.filter.scope, category: pre.category || App.filter.cat || 'food', title: pre.title || '', body: '', rating: 0, tags: pre.tags || (App.filter.tab !== 'season' && App.filter.theme ? [App.filter.theme] : []), anonymous: false, place: pre.place || null, photos: [], stops: [], visited: '', times: true };
    let dirty = false, sending = false, askStops = false, note = null, tips = [], urls = [], gone = false, busy = 0, coming = 0, swap = [];
    const touch = () => { dirty = true; keepDraft(); };
    const route = () => d.category === 'route';
    const pics = App.photo.input(true, (fs, whole) => addPhotos(fs, false, whole)), walk = App.photo.input(true, (fs, whole) => addPhotos(fs, true, whole));

    const S = Object.fromEntries(['kind', 'where', 'photos', 'name', 'theme', 'score', 'tags', 'who'].map(k => [k, h('div')]));
    const title = h('input', { id: 'c-title', type: 'text', maxlength: 60, autocomplete: 'off', oninput: () => { d.title = title.value; touch(); clear('name'); } });
    const body = h('textarea', { id: 'c-body', rows: 5, maxlength: 2000, placeholder: '어떤 점이 좋았는지, 다음 사람이 알면 좋을 것을 적어 주세요', oninput: () => { d.body = body.value; touch(); } });
    /* 달 고르기를 모르는 브라우저에서는 글자 칸이 되므로 ‘2026년 3월’, ‘2026.3’도 알아들음 */
    const visited = h('input', { id: 'c-when', type: 'month', placeholder: '예: 2026-03', max: new Date().toISOString().slice(0, 7), onchange: () => { const m = /^\s*(20\d\d)\D*(1[0-2]|0?[1-9])\D*$/.exec(visited.value); d.visited = m ? `${m[1]}-${m[2].padStart(2, '0')}` : ''; visited.value = d.visited; touch(); } });
    const send = h('button', { type: 'submit', class: 'btn main big' }, id ? '고친 내용 저장' : '올리기');
    const errs = {};
    const part = (key, name, hint, ...kids) => h('section', { class: 'part', 'data-part': key }, h('h2', null, name, hint && h('small', null, hint)), kids, errs[key] = h('p', { class: 'err', role: 'alert' }));
    const clear = k => errs[k] && (errs[k].textContent = '');

    const slot = h('div', { class: 'map-slot small' });
    const shots = h('div', { class: 'shots' }), adds = h('div', { class: 'adds' }), noteBox = h('div'); S.photos.append(h('div', { class: 'album', ondragover: e => e.preventDefault(), ondrop: e => { e.preventDefault(); const f = App.photo.files(e.dataTransfer.files); if (f.length) addPhotos(f, false); } }, App.perch('phone'), shots, adds), noteBox);
    const form = h('form', { class: 'compose-body', novalidate: true, onsubmit: e => { e.preventDefault(); submit(); } },
      part('kind', '무엇을 알려 줄까요?', '', S.kind),
      part('photos', '사진', '사진마다 이야기를 적을 수 있어요', S.photos, pics.el, walk.el),
      part('where', '어디였나요?', '', S.where, slot),
      part('name', '이름', '', h('label', { class: 'sr', for: 'c-title' }, '이름'), title, S.name),
      part('theme', '어떤 여행이었나요?', '테마는 세 개까지 고를 수 있어요', S.theme),
      part('score', '어땠나요?', '', S.score, h('label', { class: 'sr', for: 'c-body' }, '후기'), body, S.tags, h('p', { class: 'when' }, h('label', { for: 'c-when' }, '다녀온 때'), visited)),
      part('who', '누구 이름으로 올릴까요?', '', S.who),
      h('div', { class: 'submit' }, send, !App.store.live && h('p', { class: 'dim' }, App.store.temp ? '이 브라우저는 저장을 막아 두어서, 창을 닫으면 글이 사라져요.' : '체험판이라 이 기기에만 저장돼요.')));
    const el = h('div', { class: 'compose' }, h('header', { class: 'sheet-head' }, h('button', { type: 'button', class: 'round', 'aria-label': '닫기', onclick: App.back }, icon('x')), h('h1', { tabindex: -1 }, id ? '글 고치기' : '여행지 올리기')), form);

    /* ---------- 쓰던 글 지키기: 사진첩에 다녀오다 창이 새로 열려도 글자는 남음(사진은 다시 골라야 함) ---------- */
    const DRAFT = 'travel.draft'; let later = 0, offer = null;
    const WORDS = ['scope', 'category', 'title', 'body', 'rating', 'tags', 'anonymous', 'visited', 'times'];
    const dropDraft = () => { clearTimeout(later); try { localStorage.removeItem(DRAFT); } catch { /* 저장이 막혀 있음 */ } };
    const saveDraft = () => {
      clearTimeout(later); if (id || gone || !dirty) return;
      const { ask, prior, ...place } = d.place || {};
      try { localStorage.setItem(DRAFT, JSON.stringify({ ...Object.fromEntries(WORDS.map(k => [k, d[k]])), place: d.place && !ask ? place : null, stops: askStops ? [] : d.stops, notes: d.photos.map(x => x.text.trim()).filter(Boolean) })); } catch { /* 저장이 막혀 있음 */ }
    };
    const keepDraft = () => {
      if (id) return;
      if (offer) { if (![title, body].includes(document.activeElement)) return; offer.remove(); offer = null; } /* 새 글을 적기 시작하면 앞의 글은 보내 줌 */
      clearTimeout(later); later = setTimeout(saveDraft, 500);
    };
    const onhide = () => { if (document.hidden && !offer) saveDraft(); };
    document.addEventListener('visibilitychange', onhide);
    function offerDraft() {
      let v; try { v = JSON.parse(localStorage.getItem(DRAFT)); } catch { /* 없음 */ }
      if (id || !v || !(v.title || v.body || v.place || v.stops?.length || v.notes?.length)) return;
      const box = offer = h('div', { class: 'confirm draft', role: 'group', 'aria-label': '쓰다 만 글' }, h('h3', null, `쓰다 만 글이 있어요${v.title ? `: ${v.title}` : ''}`), h('p', null, '글과 장소는 남아 있어요. 사진은 다시 골라 주세요.'),
        h('div', { class: 'row wrap' }, App.btn('이어서 쓰기', () => {
          for (const k of WORDS) if (v[k] != null && v[k] !== '') d[k] = v[k];
          offer = null; d.place = v.place || d.place; if (v.stops?.length) d.stops = v.stops; if (v.notes?.length) d.body = [d.body, ...v.notes].filter(Boolean).join('\n').slice(0, 2000);
          title.value = d.title; body.value = d.body; visited.value = d.visited; box.remove(); drawRest(); draw(); App.syncMap(); touch();
        }, 'main small'), App.btn('지우기', () => { offer = null; dropDraft(); box.remove(); }, 'ghost small')));
      form.prepend(box);
    }

    /* ---------- 그리기 ---------- */
    const pill = (on, label, onclick, ic) => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(on), onclick }, ic && icon(ic), label);
    function drawKind() {
      const was = App.$$('button', S.kind).indexOf(document.activeElement);
      S.kind.replaceChildren(
        h('div', { class: 'seg', role: 'group', 'aria-label': '국내와 해외' }, [['domestic', '국내'], ['overseas', '해외']].map(([k, n]) => h('button', { type: 'button', 'aria-pressed': String(d.scope === k), onclick: () => { d.scope = k; if (d.place && d.place.scope !== k) { d.place = null; note = null; } touch(); draw(); App.syncMap(); } }, n))),
        h('div', { class: 'kinds', role: 'group', 'aria-label': '종류' }, Object.entries(App.CATS).map(([k, c]) => pill(d.category === k, c.label, () => { d.category = k; touch(); clear('where'); draw(); App.syncMap(); }, c.icon))));
      if (was >= 0) App.$$('button', S.kind)[was].focus({ preventScroll: true });
      title.placeholder = route() ? '예: 제주 동쪽 하루' : '가게나 장소 이름';
      App.$('h2', title.closest('.part') || h('div'))?.firstChild && (title.closest('.part').querySelector('h2').firstChild.textContent = route() ? '루트 이름' : '이름');
    }
    const placeCard = (p, action) => h('div', { class: 'place' }, icon('pin'), h('span', null, h('b', null, p.name || p.area || '고른 곳'), h('small', null, p.address), p.geo === 'photo' && !p.ask && h('em', null, icon('check'), '사진 위치로 맞춤')), action);
    const picsOf = s => d.photos.filter(x => x.stop === s);
    function drawWhere() {
      slot.hidden = route() ? d.stops.length < 1 : !d.place;
      if (!route()) {
        const p = d.place;
        S.where.replaceChildren(p?.ask
          ? h('div', { class: 'confirm', role: 'group', 'aria-label': '사진 위치 확인' }, h('h3', null, '사진이 찍힌 곳이 여기 맞나요?'), placeCard(p), p.err > 50 && h('p', null, `휴대폰이 적어 둔 오차가 약 ${App.dist(p.err / 1000)}예요. 지도에서 한 번 봐 주세요.`),
            tips.length > 0 && !d.title && tipBox('이 중에 있으면 이름을 눌러 주세요'),
            h('div', { class: 'row wrap' }, App.btn('네, 맞아요', yes, 'main small', 'check'), App.btn('아니에요, 직접 고를게요', choose, 'ghost small')),
            p.prior && h('button', { type: 'button', class: 'link', onclick: () => { d.place = p.prior; d.scope = p.prior.scope; note = null; touch(); clear('where'); draw(); App.syncMap(); suggest(); } }, `처음 고른 ${p.prior.name || p.prior.area || '곳'}(으)로 되돌리기`))
          : p ? placeCard(p, App.btn('바꾸기', choose, 'ghost small'))
          : h('button', { type: 'button', class: 'pick-open', onclick: choose }, icon('pin'), h('span', null, h('b', null, '위치 고르기'), h('small', null, '위치가 담긴 사진을 넣으면 자동으로 찾아요'))));
        return;
      }
      if (!d.stops.length) askStops = false;
      const loose = d.photos.filter(x => x.lat != null && !x.stop);
      S.where.replaceChildren(...[
        askStops && d.stops.length > 0 && h('div', { class: 'confirm', role: 'group', 'aria-label': '사진 위치 확인' }, h('h3', null, `사진이 찍힌 ${d.stops.length}곳이 모두 맞나요?`), h('p', null, '틀린 곳은 ‘위치 바꾸기’, 빠진 곳은 ‘장소 하나 추가’를 눌러 주세요.'),
          App.btn('네, 맞아요', () => { askStops = false; clear('where'); drawWhere(); }, 'main small', 'check')),
        d.stops.length > 0 && h('ol', { class: 'edit-stops' }, d.stops.map((s, i) => {
          const pic = picsOf(s)[0];
          return h('li', null, h('span', { class: 'stop-no' }, i + 1),
            h('div', null, h('input', { type: 'text', maxlength: 60, value: s.name, placeholder: '장소 이름', 'aria-label': `${i + 1}번째 장소 이름`, oninput: e => { s.name = e.target.value; touch(); drawShots(); } }),
              h('input', { type: 'text', maxlength: 300, class: 'memo', value: s.memo || '', placeholder: '메모 (선택)', 'aria-label': `${i + 1}번째 메모`, oninput: e => { s.memo = e.target.value; touch(); } }),
              h('small', null, [s.time, s.address].filter(Boolean).join(' ')), h('button', { type: 'button', class: 'link', onclick: () => moveStop(s) }, '위치 바꾸기')),
            pic?.url && h('img', { src: pic.url, alt: '' }),
            h('span', { class: 'moves' }, h('button', { type: 'button', 'aria-label': '위로', disabled: !i, onclick: () => move(i, -1) }, icon('up')), h('button', { type: 'button', 'aria-label': '아래로', disabled: i === d.stops.length - 1, onclick: () => move(i, 1) }, icon('down')),
              h('button', { type: 'button', 'aria-label': `${s.name || '장소'} 빼기`, onclick: () => { d.stops.splice(i, 1); picsOf(s).forEach(x => { x.stop = null; }); touch(); draw(); App.syncMap(); } }, icon('x'))));
        })),
        d.stops.some(s => s.time) && h('label', { class: 'times' }, h('input', { type: 'checkbox', checked: d.times, onchange: e => { d.times = e.target.checked; touch(); } }), '사진을 찍은 시각도 글에 보여 주기'),
        h('div', { class: 'two' },
          loose.length ? h('button', { type: 'button', class: 'pick-open', onclick: () => buildRoute(loose) }, icon('camera'), h('span', null, h('b', null, '넣은 사진으로 잇기'), h('small', null, `위치가 있는 사진 ${loose.length}장을 써요`)))
            : h('button', { type: 'button', class: 'pick-open', onclick: () => pickBy(walk) }, icon('camera'), h('span', null, h('b', null, '사진으로 한 번에'), h('small', null, '찍은 순서대로 루트를 그려요'))),
          h('button', { type: 'button', class: 'pick-open', onclick: choose }, icon('plus'), h('span', null, h('b', null, '장소 하나 추가'), h('small', null, '이름이나 지도로 골라요'))))].filter(Boolean));
    }
    /* 사진 위치가 맞다고 하면 그때 확정 */
    function yes() { const { ask, prior, ...p } = d.place; d.place = p; note = null; clear('where'); named(p); draw(); suggest(); }
    async function moveStop(s) {
      const p = await App.pickPlace({ scope: d.scope, title: s.name || '장소 위치', from: s }); if (!p || gone) return;
      Object.assign(s, { lat: p.lat, lng: p.lng, address: p.address, region: p.region, area: p.area, name: p.name || s.name }); touch(); draw(); App.syncMap();
    }
    const stay = (...b) => b.find(x => x && !x.disabled)?.focus({ preventScroll: true }); /* 다시 그려도 누르던 단추에 머묾 */
    const move = (i, by) => { const [s] = d.stops.splice(i, 1); d.stops.splice(i + by, 0, s); touch(); draw(); App.syncMap(); const b = App.$$('.moves', S.where)[i + by]?.children || []; stay(b[by < 0 ? 0 : 1], b[by < 0 ? 1 : 0]); };
    /* 사진 한 장 = 사진 + 이야기. 적는 중에 지워지지 않게 한 번 만든 칸을 계속 씀 */
    function shotRow(x) {
      x.img = h('img', { src: x.url, alt: '', onerror: () => x.fig.classList.add('nopreview') });
      const act = (label, ic, f) => h('button', { type: 'button', 'aria-label': label, onclick: f }, icon(ic));
      const shift = by => { const i = d.photos.indexOf(x), [y] = d.photos.splice(i, 1); d.photos.splice(i + by, 0, y); touch(); drawShots(); stay(by < 0 ? x.up : x.down, by < 0 ? x.down : x.up); };
      x.up = act('사진 위로', 'up', () => shift(-1)); x.down = act('사진 아래로', 'down', () => shift(1));
      x.at_stop = h('select', { 'aria-label': '이 사진을 찍은 장소', onchange: () => { x.stop = x.at_stop.value === '' ? null : d.stops[x.at_stop.value]; touch(); drawWhere(); } });
      return x.fig = h('figure', { class: x.url ? '' : 'nopreview' }, h('div', { class: 'shot-pic' }, x.img, x.lat != null && h('span', { class: 'has-geo' }, icon('pin'), '위치 있음')),
        h('div', { class: 'shot-text' }, h('textarea', { rows: 3, maxlength: 500, value: x.text, placeholder: '이 사진 이야기 (선택)', 'aria-label': '이 사진 이야기', oninput: e => { x.text = e.target.value; touch(); } }), x.at_stop),
        h('span', { class: 'moves' }, x.up, act('사진 빼기', 'x', () => { drop(x); touch(); draw(); }), x.down));
    }
    const drop = x => { d.photos = d.photos.filter(y => y !== x); };
    function drawShots() {
      const figs = d.photos.map(x => x.fig || shotRow(x)), n = figs.length, max = route() ? MAX.route : MAX.spot;
      if (figs.some((f, i) => shots.children[i] !== f) || shots.children.length !== n) shots.replaceChildren(...figs);
      d.photos.forEach((x, i) => {
        x.up.disabled = !i; x.down.disabled = i === n - 1; x.at_stop.hidden = !route() || !d.stops.length;
        if (!x.at_stop.hidden) x.at_stop.replaceChildren(h('option', { value: '' }, '장소 고르지 않음'), ...d.stops.map((s, k) => h('option', { value: k, selected: x.stop === s }, `${k + 1}. ${s.name || '이름 없는 곳'}`)));
      });
      adds.replaceChildren(...[n < max && h('button', { type: 'button', class: 'shot-add', onclick: () => { swap = []; pickBy(pics); } }, icon('camera'), h('span', null, (App.photo.android && !cam.linked ? '사진 ' : '사진첩에서 ') + (n ? `더 고르기 ${n} / ${max}` : '고르기'))),
        n < max && pics.original && h('p', { class: 'pick-tip' }, cam.linked ? '위치는 연결한 카메라 폴더에서 찾아요.' : '사진 위치까지 읽는 창이 열려요. 여러 장은 길게 눌러 고르고, 목록으로 보이면 위쪽 바둑판 모양을 눌러 주세요.'),
        n < max && cam.can && !cam.linked && h('button', { type: 'button', class: 'link', onclick: () => link() }, '카메라 폴더 연결하기 (사진첩도 위치 읽기)'),
        n < max && pics.original && !cam.linked && h('button', { type: 'button', class: 'link', onclick: () => { swap = []; pics.open(); } }, '사진첩에서 고르기 (위치는 빠져요)'),
        n < max && cam.linked && h('button', { type: 'button', class: 'link', onclick: async () => { await cam.unlink(); drawPhotos(); App.toast('카메라 폴더 연결을 끊었어요.'); } }, '카메라 폴더 연결 끊기'),
        n < max && App.photo.help && h('button', { type: 'button', class: 'link', onclick: App.photo.help[1] }, App.photo.help[0])].filter(Boolean));
    }
    function drawPhotos() {
      drawShots();
      noteBox.replaceChildren(...(!note ? [] : [h('div', { class: 'geo-note ' + note.kind, role: 'status' }, note.kind === 'wait' ? h('span', { class: 'spin' }) : icon(note.kind === 'ok' ? 'check' : 'pin'), h('div', null, h('b', null, note.text), note.sub && h('small', null, note.sub), note.acts && h('div', { class: 'row' }, note.acts.map(([n, f]) => h('button', { type: 'button', class: 'link', onclick: f }, n)))))]));
    }
    /* 고르자마자 줄여 둠. 못 여는 사진은 빼고 알려 줌 */
    function getReady(x) {
      x.ready = App.photo.prepare(x.file);
      x.ready.then(r => { if (gone) return; x.url = URL.createObjectURL(r.thumb); urls.push(x.url); x.img.src = x.url; x.fig.classList.remove('nopreview'); if (route()) drawWhereQuiet(); },
        e => { console.warn('photo', x.name, e); if (gone || !d.photos.includes(x)) return; drop(x); draw(); App.toast(`${x.name}은(는) 열 수 없어서 뺐어요. 드라이브에만 있는 사진이면 휴대폰에 먼저 저장해 주세요.`); });
    }
    const drawWhereQuiet = () => { if (!document.activeElement?.closest?.('.edit-stops')) drawWhere(); };
    /* 이름을 누르면 이름과 위치가 함께 정해짐. 사진 위치를 확인하는 중이었으면 그 확인도 끝남 */
    const tipBox = say => h('div', { class: 'tips' }, h('small', null, say), h('div', { class: 'chips wrap' }, tips.map(t => pill(d.title === t.name, t.name, () => {
      d.title = title.value = t.name; if (d.place) { const { ask, prior, ...p } = d.place; d.place = Object.assign(p, { lat: t.lat, lng: t.lng, name: t.name, poi: true }); if (ask) note = null; } touch(); clear('name'); clear('where'); draw(); App.syncMap();
    }))));
    function drawName() { S.name.replaceChildren(tips.length && !route() && !d.place?.ask ? tipBox('혹시 여기인가요?') : ''); }
    function drawRest() {
      S.score.replaceChildren(App.planePicker(d.rating, n => { d.rating = n; touch(); clear('score'); }));
      /* 테마와 태그를 한 줄에 저장하되(모두 여덟 개까지), 고르는 칸은 나눔 */
      const when = [...new Set([...App.SEASONS.map(s => s.tag), ...d.tags.filter(t => /^(크리스마스|새해)$/.test(t))])], themes = Object.keys(App.THEMES);
      const chips = (name, list, max, over) => h('div', { class: 'chips wrap', role: 'group', 'aria-label': name }, list.map(t => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(d.tags.includes(t)), onclick: e => {
        const on = d.tags.includes(t); if (!on && (d.tags.filter(x => list.includes(x)).length >= max || d.tags.length >= 8)) return App.toast(over);
        d.tags = on ? d.tags.filter(x => x !== t) : [...d.tags, t]; e.currentTarget.setAttribute('aria-pressed', String(!on)); touch();
      } }, App.themeName(t))));
      S.theme.replaceChildren(...[when.length > 0 && chips('시기', when, 2, '둘 다 고를 수 있어요.'), chips('테마', themes, 3, '테마는 세 개까지 고를 수 있어요.')].filter(Boolean));
      S.tags.replaceChildren(chips('태그', App.TAGS, 5, '태그는 다섯 개까지 고를 수 있어요.'));
      S.who.replaceChildren(App.whoPicker(d.anonymous, a => { d.anonymous = a; touch(); }));
    }
    const draw = () => { drawKind(); drawWhere(); drawPhotos(); drawName(); };

    /* ---------- 위치 ---------- */
    async function choose() {
      const last = d.stops.at(-1), p = await App.pickPlace({ scope: d.scope, title: route() ? `${d.stops.length + 1}번째 장소` : '어디였나요?', from: route() ? last && { lat: last.lat, lng: last.lng, zoom: 13.5 } : d.place, bias: route() ? null : d.photos.find(x => x.lat != null) });
      if (!p) return; touch(); clear('where');
      if (p.scope !== d.scope) { d.scope = p.scope; App.toast(`위치에 맞춰 ${p.scope === 'domestic' ? '국내' : '해외'}로 바꿨어요.`); }
      if (route()) { if (d.stops.length >= 20) return App.toast('장소는 스무 곳까지 넣을 수 있어요.'); d.stops.push({ name: p.name || '', address: p.address, lat: p.lat, lng: p.lng, memo: '', time: null, region: p.region, area: p.area }); }
      else { d.place = p; note = null; named(p); }
      draw(); App.syncMap(); if (!route()) suggest();
    }
    const named = p => { if (p.poi && !d.title) { d.title = title.value = p.name; clear('name'); } };
    async function suggest() {
      const at = d.place; tips = []; if (!at) return drawName();
      await new Promise(r => setTimeout(r, 60));
      /* 생도가 올린 곳, 가게 자료, 지도에 실려 온 이름을 모아 종류와 거리로 줄 세움. 오차가 큰 사진은 조금 더 넓게 봄 */
      const wide = Math.min(150, Math.max(80, (at.err || 0) * 1.5)), P = App.places, flat = s => s.replace(/[^0-9a-z가-힣]/gi, '').toLowerCase();
      const [own, tile] = await Promise.all([P.near(at, wide).catch(() => []), App.stage.nearby(at, wide).catch(() => [])]); if (gone || d.place !== at) return;
      const far = t => t.d + ((P.kindOf(t.kind) || t.kind) === d.category ? 0 : 70) - (t.cadet ? 60 : 0) - Math.min(20, Math.max(0, t.echo || 0) * 4);
      const all = [...own, ...tile].sort((a, b) => far(a) - far(b));
      tips = [...(at.poi && at.name ? [{ name: at.name, lat: at.lat, lng: at.lng }] : []), ...all].filter((t, i, a) => a.findIndex(x => flat(x.name) === flat(t.name)) === i).slice(0, 5); at.ask ? drawWhere() : drawName();
    }

    /* ---------- 사진 ---------- */
    /* 읽고 확인하는 동안에는 올리기를 잠가서, 사진이 빠지거나 확인 안 된 위치가 올라가지 않게 함 */
    const ready = () => { if (sending) return; send.disabled = busy > 0; send.textContent = busy ? '사진 확인하는 중' : id ? '고친 내용 저장' : '올리기'; };
    const addPhotos = async (...a) => { busy++; ready(); try { await takePhotos(...a); } catch (e) { note = null; drawPhotos(); App.fail(e, '사진을 읽지 못했어요. 다시 골라 주세요.'); } finally { busy--; ready(); } };
    async function takePhotos(files, asRoute, whole) {
      const old = swap; swap = [];
      const max = route() ? MAX.route : MAX.spot, room = max - d.photos.length - coming + old.length;
      if (files.length > room) { App.toast(`사진은 ${max}장까지 올릴 수 있어요.`); files = files.slice(0, Math.max(0, room)); }
      if (!files.length) return;
      touch(); note = { kind: 'wait', text: '사진에서 위치를 읽는 중' }; drawPhotos();
      coming += files.length; const read = await Promise.all(files.map(App.photo.read)); coming -= files.length; if (gone) return;
      /* 연결한 폴더가 있으면 지워진 위치를 먼저 채움. 허락을 다시 받아야 하면 아래에서 단추로 물어봄 */
      const bare = read.filter(x => x.lat == null); let looked = false; if (bare.length && await cam.allowed(true)) { try { await cam.find(bare); looked = true; } catch (e) { console.warn('folder', e); } if (gone) return; }
      old.forEach(drop); /* 원본으로 다시 고른 것이 도착한 뒤에 바꿈. 취소하면 그대로 남음 */
      const inside = read.filter(x => x.lat != null && App.blockedArea(x)), ok = read.filter(x => !inside.includes(x));
      const fresh = ok.map(x => { const same = old.find(y => y.name === x.name || y.at && x.at && +y.at === +x.at); return { ...x, url: null, text: same?.text || '', stop: null }; });
      d.photos.push(...fresh); drawShots(); fresh.forEach(getReady);
      const first = fresh.map(x => x.at).filter(Boolean).sort((a, b) => a - b)[0];
      if (first && !d.visited) d.visited = visited.value = `${first.getFullYear()}-${String(first.getMonth() + 1).padStart(2, '0')}`;
      if (inside.length) App.toast(`${App.blockedArea(inside[0]).name} 안에서 찍은 사진 ${inside.length}장은 넣지 않았어요.`);
      return settle(fresh, asRoute, whole, looked);
    }
    /* 위치를 읽은 사진으로 자리를 잡고, 하나도 없으면 되찾을 방법을 알려 줌 */
    async function settle(fresh, asRoute, whole, looked) {
      const spots = fresh.filter(x => x.lat != null);
      if (!spots.length) {
        note = !fresh.length ? null : { kind: 'none', text: looked && fresh.every(x => x.traced) ? '원본에도 위치가 없어요.' : lost(fresh) ? '휴대폰이 사진에서 위치를 지우고 넘겼어요.' : fresh.length > 1 ? '사진들에 위치 정보가 없어요.' : '이 사진에는 위치 정보가 없어요.', sub: (d.place && !route() ? '고른 위치를 그대로 쓸게요. ' : '아래에서 직접 골라 주세요. ') + (looked && !fresh.every(x => x.traced) ? '연결한 폴더에 같은 사진이 없어요. 구글 포토에만 있는 사진이면 휴대폰에 저장한 뒤 다시 골라 주세요.' : cam.can && !looked && !(whole && !lost(fresh)) ? '카메라 폴더에서 같은 사진을 찾아 위치를 되찾을 수 있어요.' : App.photo.hint(looked || whole && !lost(fresh))), acts: again(fresh, asRoute, whole, looked) };
        return draw();
      }
      draw();
      if (route()) return asRoute || !d.stops.length ? buildRoute(spots) : (matchStops(spots), vet(spots.filter(x => !x.stop)));
      const at = App.photo.centre(spots); await refine(at); return vet(spots.filter(x => x !== at), at);
    }
    /* 위치를 못 읽었을 때 바로 해 볼 수 있는 일. 원본인데도 없으면 처음부터 없던 것이라 다시 고르라고 하지 않음 */
    const lost = list => list.some(x => x.wiped);
    const again = (fresh, asRoute, whole, looked) => {
      const real = whole && !lost(fresh) || looked && fresh.every(x => x.traced);
      const L = real ? [App.photo.other] : [App.photo.other, cam.can && (!looked || cam.linked) && [looked ? '다른 폴더 연결하기' : cam.linked ? '연결한 폴더에서 위치 찾기' : '카메라 폴더 연결하고 위치 찾기', () => trace(fresh, asRoute, whole, looked)], pics.original ? (!whole || lost(fresh)) && ['위치가 담긴 원본으로 다시 고르기', () => { swap = fresh; pics.original(); }] : /iPhone|iPad/i.test(navigator.userAgent) && ['위치를 켜고 다시 고르기', () => { swap = fresh; pics.open(); }]];
      const on = L.filter(Boolean); return on.length ? on : null;
    };
    const cam = App.photo.folder, pickBy = p => cam.linked ? p.open() : p.pick(); cam.ready.then(() => { if (!gone && cam.linked) drawPhotos(); });
    /* 처음 한 번만 어떤 폴더를 고를지 알려 줌 */
    async function link() {
      if (!await App.ask({ title: '카메라 폴더 연결하기', text: '다음 화면에서 DCIM 폴더를 열고 ‘이 폴더 사용’을 눌러 주세요. 한 번 연결하면 사진첩, 구글 포토 어디서 골라도 같은 원본을 찾아 위치를 읽어요. 폴더는 이 휴대폰 안에서만 보고, 고르지 않은 사진은 올라가지 않아요.', yes: '폴더 고르기' })) return false;
      try { if (!await cam.link()) return false; } catch (e) { App.fail(e); return false; }
      if (!gone) { drawPhotos(); App.toast('카메라 폴더를 연결했어요. 이제 사진첩에서 골라도 위치를 읽어요.'); } return true;
    }
    /* 이미 넣은 사진의 위치를 폴더에서 되찾음. 적어 둔 이야기는 그대로 */
    async function trace(fresh, asRoute, whole, other) {
      if (other || !cam.linked ? !await link() : !await cam.allowed(true)) return;
      busy++; ready(); note = { kind: 'wait', text: '카메라 폴더에서 같은 사진을 찾는 중' }; drawPhotos();
      try {
        fresh = fresh.filter(x => d.photos.includes(x)); await cam.find(fresh.filter(x => x.lat == null)); if (gone) return;
        const inside = fresh.filter(x => x.lat != null && App.blockedArea(x)); inside.forEach(drop); if (inside.length) App.toast(`${App.blockedArea(inside[0]).name} 안에서 찍은 사진 ${inside.length}장은 넣지 않았어요.`);
        fresh = fresh.filter(x => !inside.includes(x)); for (const x of fresh) if (x.lat != null && x.fig && !App.$('.has-geo', x.fig)) App.$('.shot-pic', x.fig).append(h('span', { class: 'has-geo' }, icon('pin'), '위치 있음'));
        await settle(fresh, asRoute, whole, true);
      } catch (e) { note = null; drawPhotos(); App.fail(e, '폴더를 읽지 못했어요. 다시 연결해 주세요.'); } finally { busy--; ready(); }
    }
    /* 부대에서 찍은 사진은 위치만이 아니라 사진도 올리지 않음 */
    const refuse = list => { list = list.filter(x => d.photos.includes(x)); if (!list.length) return; list.forEach(drop); App.toast(`군 시설로 보이는 곳에서 찍은 사진 ${list.length}장을 뺐어요.`); };
    /* 첫 사진 말고도 떨어진 곳에서 찍은 사진이 있으면 거기도 확인 */
    async function vet(list, ...known) {
      let miss = 0; const spots = known;
      for (const x of list) {
        if (spots.some(y => App.km(x, y) < .15) || !d.photos.includes(x)) continue; spots.push(x);
        try { const p = await App.geo.at(x.lat, x.lng); if (gone) return; if (p.military) { refuse(list.filter(y => App.km(x, y) < .15)); draw(); } } catch { if (++miss > 1) return; }
      }
    }
    /* 사진 위치를 먼저 쓰고, 맞는지 물어봄 */
    async function refine(shot) {
      const before = d.place, far = before ? App.km(before, shot) : 0;
      if (before?.geo === 'photo' && (before.ask || far < .3)) { note = null; return drawPhotos(); }
      note = { kind: 'wait', text: '사진 위치의 주소를 찾는 중' }; drawPhotos();
      let p; try { p = await App.geo.at(shot.lat, shot.lng); } catch { p = { name: '', poi: false, scope: App.geo.inKorea(shot.lat, shot.lng) ? 'domestic' : 'overseas', region: far < .5 && before?.region || '', area: far < .5 && before?.area || '', address: far < .5 && before?.address || '' }; }
      if (gone || d.place !== before) return;
      if (p.military) { refuse(d.photos.filter(x => x.lat != null && App.km(x, shot) < .15)); note = { kind: 'none', text: '군 시설로 보이는 위치라서 사진과 위치를 쓰지 않았어요.' }; return draw(); }
      p = { ...p, lat: shot.lat, lng: shot.lng, err: shot.err || 0, geo: 'photo', ask: true };
      if (before?.poi && far < .5) Object.assign(p, { name: before.name, poi: true }); /* 이름은 직접 고른 것을 지킴 */
      const use = () => { d.place = { ...p, prior: before }; d.scope = p.scope; tips = []; note = { kind: 'ok', text: '사진에서 위치를 찾았어요.', sub: '바로 아래에서 맞는지 확인해 주세요.' }; clear('where'); draw(); App.syncMap(); suggest(); };
      if (before?.geo !== 'photo') return use();
      note = { kind: 'ask', text: `새 사진은 ${p.area || '다른 곳'}에서 찍혔어요.`, sub: `정한 곳에서 ${App.dist(far)} 떨어져 있어요.`, acts: [['이 위치로 바꾸기', use], ['그대로 두기', () => { note = null; drawPhotos(); }]] };
      drawPhotos();
    }
    /* 여러 장 → 찍은 순서대로, 150m 안에서 이어 찍은 사진은 한 장소로 */
    async function buildRoute(spots) {
      const groups = [];
      for (const x of [...spots].sort((a, b) => (a.at || 0) - (b.at || 0))) { const g = groups.at(-1); if (g && App.km(g[0], x) < .15) g.push(x); else groups.push([x]); }
      const made = groups.slice(0, 20 - d.stops.length).map(g => { const x = g[0], s = { name: '', address: '', memo: '', lat: x.lat, lng: x.lng, time: x.at ? `${String(x.at.getHours()).padStart(2, '0')}:${String(x.at.getMinutes()).padStart(2, '0')}` : null, region: '', area: '' }; g.forEach(y => { y.stop = s; }); return s; });
      d.stops.push(...made); askStops = true; clear('where'); note = { kind: 'wait', text: `${made.length}곳의 이름을 찾는 중` }; draw(); App.syncMap();
      let miss = 0;
      for (const s of made) {
        if (miss > 1) break; /* 연결이 안 되면 스무 곳을 다 기다리지 않음 */
        try { const p = await App.geo.at(s.lat, s.lng); if (gone) return; if (p.military) { refuse(picsOf(s)); d.stops = d.stops.filter(x => x !== s); draw(); App.syncMap(); continue; } Object.assign(s, { address: p.address, region: p.region, area: p.area, name: s.name || (p.poi ? p.name : '') || (await App.places.near(s, 30).catch(() => [])).sort((a, b) => a.d - b.d - 6 * (Math.max(0, a.echo || 0) - Math.max(0, b.echo || 0)))[0]?.name || p.name }); if (gone) return; if (s === made[0]) d.scope = p.scope; } catch { miss++; /* 이름은 직접 적을 수 있음 */ }
        if (gone) return; drawWhereQuiet(); drawShots();
      }
      const left = made.filter(s => d.stops.includes(s)).length;
      note = !left ? null : { kind: 'ok', text: `사진 ${spots.filter(x => d.photos.includes(x)).length}장으로 ${left}곳을 이었어요.`, sub: '바로 아래에서 맞는지 확인해 주세요.' }; draw(); App.syncMap();
    }
    function matchStops(spots) {
      let n = 0; for (const x of spots) { const s = d.stops.map(s => [App.km(s, x), s]).sort((a, b) => a[0] - b[0])[0]; if (s && s[0] < .3) { x.stop = s[1]; n++; } }
      note = { kind: 'ok', text: n ? `사진 ${n}장을 가까운 장소에 붙였어요.` : '사진을 넣었어요.' }; draw();
    }

    /* ---------- 올리기 ---------- */
    async function submit() {
      if (sending || busy) return;
      const miss = [];
      const need = (k, bad, text) => { errs[k].textContent = bad ? text : ''; if (bad) miss.push(k); };
      need('photos', d.photos.length > (route() ? MAX.route : MAX.spot), `사진은 ${route() ? MAX.route : MAX.spot}장까지예요. ${d.photos.length - (route() ? MAX.route : MAX.spot)}장을 빼 주세요.`);
      need('where', route() ? d.stops.length < 2 : !d.place, route() ? '루트에는 장소가 두 곳 이상 필요해요.' : '위치를 골라 주세요.');
      const seen = () => miss.includes('where');
      if (route() && !seen()) need('where', d.stops.some(s => !s.name.trim()), '이름이 빈 장소가 있어요.');
      if (!seen()) need('where', route() ? askStops : d.place.ask, '사진 위치가 맞는지 먼저 확인해 주세요.');
      need('name', !d.title.trim(), route() ? '루트 이름을 적어 주세요.' : '장소 이름을 적어 주세요.'); need('score', !d.rating, '비행기를 눌러 점수를 주세요.');
      if (miss.length) { const s = App.$(`[data-part="${miss[0]}"]`, form); s.scrollIntoView({ behavior: App.calm(), block: 'center' }); (App.$('input,button', s))?.focus({ preventScroll: true }); return; }
      if (!App.needTag(submit)) return;
      const p = route() ? { ...d.stops[0], geo: picsOf(d.stops[0]).length ? 'photo' : 'pin' } : d.place, stopNo = x => { const i = route() ? d.stops.indexOf(x.stop) : -1; return i < 0 ? null : i; };
      const out = { scope: d.scope, category: d.category, title: d.title.trim(), body: d.body.trim(), rating: d.rating, tags: d.tags, anonymous: d.anonymous, region: p.region || '', area: p.area || '', address: p.address || '', lat: p.lat, lng: p.lng, geo: p.geo || 'pin', visited: d.visited || null,
        photos: d.photos.map(x => ({ ...(x.raw ? { raw: x.raw } : { file: x.file, ready: x.ready }), text: x.text.trim(), stop: stopNo(x) })), stops: route() ? d.stops.map(s => ({ name: s.name.trim(), address: s.address || '', memo: (s.memo || '').trim(), time: d.times && s.time || null, lat: s.lat, lng: s.lng, photo: picsOf(s).length ? d.photos.indexOf(picsOf(s)[0]) : null })) : [] };
      sending = true; form.inert = true; send.disabled = true; send.classList.add('busy'); const label = send.textContent;
      send.textContent = out.photos.length ? '사진 준비하는 중' : '올리는 중';
      try {
        const saved = await App.store.save(id, out, (n, all, weak) => { send.textContent = weak ? '신호가 약해서 다시 올리는 중' : `사진 ${n} / ${all} 올리는 중`; });
        dirty = false; dropDraft(); App.merge(saved); const s = saved.scope === 'domestic' && App.SEASONS.find(s => saved.tags.includes(s.tag)); if (s) App.seasonState.key = s.key; Object.assign(App.filter, { tab: s ? 'season' : saved.scope, scope: saved.scope, cat: '', theme: '', region: '', q: '', tags: [], fresh: false }); App.seasonState.theme = ''; App.toast(id ? '고친 내용을 저장했어요.' : App.store.temp ? '올렸어요. 이 브라우저는 저장을 막아 두어서 창을 닫으면 사라져요.' : '올렸어요. 지도에 핀을 꽂았어요.', null, id ? null : App.santa ? 'santa-jump' : 'salute'); App.redraw(); App.go(`#/p/${saved.id}`, true);
      } catch (e) { App.fail(e, '올리지 못했어요. 쓴 내용은 그대로 있으니 다시 눌러 주세요.'); } finally { sending = false; form.inert = false; send.disabled = false; send.classList.remove('busy'); send.textContent = label; }
    }

    title.value = d.title; drawRest(); draw(); offerDraft(); if (App.handed && !id) { App.handed = false; App.photo.handed().then(f => { if (f.length && !gone) addPhotos(f, false); }); App.photo.told().then(t => { if (t.trim() && !gone) { App.brought = t; choose(); } }); } form.inert = !!id; /* 원래 글이 다 올 때까지 잠가 둠 */
    document.head.append(h('link', { rel: 'preconnect', href: 'https://nominatim.openstreetmap.org', crossorigin: '' }));
    if (id) App.store.get(id).then(p => {
      if (!p.mine) throw App.friendly('내가 쓴 글만 바꿀 수 있어요.');
      Object.assign(d, { scope: p.scope, category: p.category, title: p.title, body: p.body, rating: p.rating, tags: [...p.tags], anonymous: p.anonymous, visited: p.visited || '', photos: p.photos.map(x => ({ raw: x.raw, url: x.thumb, text: x.text || '', stop: null })) });
      if (p.category === 'route') { d.stops = p.stops.map((s, i) => ({ ...s, ...(i ? {} : { region: p.region, area: p.area }) })); p.photos.forEach((x, i) => { d.photos[i].stop = d.stops[x.stop ?? p.stops.findIndex(s => s.photo === i)] || null; }); } else d.place = { lat: p.lat, lng: p.lng, geo: p.geo, name: p.title, address: p.address, region: p.region, area: p.area, scope: p.scope };
      title.value = d.title; body.value = d.body; visited.value = d.visited; drawRest(); draw(); App.syncMap(); form.inert = false;
    }).catch(e => { App.fail(e); App.back(); });

    return { el, title: id ? '글 고치기' : '여행지 올리기', needTag: true,
      map: () => route() ? { points: d.stops, scope: d.scope, key: 'draft' } : { points: d.place ? [d.place] : null, post: null, scope: d.scope, key: 'draft', posts: [] },
      canLeave: () => sending ? (App.toast('올리는 중이에요. 잠깐만 기다려 주세요.'), false) : !dirty || App.ask({ title: '쓰던 글을 버릴까요?', text: '지금 나가면 적은 내용이 사라져요.', yes: '버리기', no: '계속 쓰기', danger: true }),
      dirty: () => dirty, destroy: () => { if (!id && dirty) dropDraft(); App.store.letGo?.(true); gone = true; clearTimeout(later); document.removeEventListener('visibilitychange', onhide); urls.forEach(u => URL.revokeObjectURL(u)); } };
  };
})();
