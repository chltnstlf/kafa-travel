/* 장소 이름으로 찾기, 가까운 가게 찾기, 지도 앱에서 공유한 글 읽기
   차례: 생도가 올린 곳 → 우리 장소 자료(v5/places, 28만 곳) → 열린 지도(Photon, Nominatim)
   자료는 이름 앞 두 글자나 지역으로 잘게 나눠 두어서, 찾을 때 필요한 조각만 받음. 만드는 법은 tools/places.py */
(() => {
  const App = window.App;
  const norm = s => String(s || '').normalize('NFC').toLowerCase().replace(/[^0-9a-z가-힣]/g, '');
  const KIND = { f: 'food', c: 'cafe', h: 'stay', s: 'sight', m: 'shop', t: 'station' };
  /* 지도 자료의 종류를 우리 종류로 */
  const KINDS = { food: /restaurant|fast_food|^bar$|beer|pub|food|bakery|confectionery/, cafe: /cafe|coffee|ice_cream/, stay: /lodging|hotel|hostel|motel|guest_house|chalet|camp/, sight: /attraction|museum|castle|park|art|monument|theatre|place_of_worship|stadium|zoo|aquarium|viewpoint|beach|peak|garden|gallery/ };
  const kindOf = t => Object.keys(KINDS).find(k => KINDS[k].test(t || '')) || '';

  /* ---------- 우리 장소 자료 ---------- */
  const got = new Map();
  const piece = path => {
    if (got.has(path)) return got.get(path);
    const job = fetch(`places/${path}`).then(async r => { if (!r.ok) throw new Error('places ' + r.status); return path.endsWith('json') ? r.json() : read(await r.text()); });
    got.set(path, job); job.catch(() => got.delete(path)); if (got.size > 60) got.delete([...got.keys()].find(k => k !== 'index.json'));
    return job;
  };
  const read = text => text ? text.split('\n').map(l => { const [name, k, y, x, area, also] = l.split('\t'); return { name, key: norm(name), also: also?.split(',').map(norm), kind: KIND[k[0]], sure: +k[1], echo: k[2] === 'x' ? -20 : +k[2], lat: 32 + y / 1e5, lng: 124 + x / 1e5, area: area || '' }; }) : [];
  /* 누구나 아는 명소(places/famous.txt). 다른 이름으로도 찾고, 같은 이름의 식당보다 앞에, 생도가 올린 같은 이름보다는 뒤에 */
  const famed = () => piece('famous.txt').then(L => L.known ||= L.flatMap(p => [p.key, ...(p.also || [])].map(key => ({ ...p, key, famous: 15 })))).catch(() => []);
  const slot = w => (w.charCodeAt(0) * 31 + w.charCodeAt(1)) % 1024;

  /* 얼마나 맞는지. 이름이 같은 것 > 이름으로 시작 > 이름에 들어감 > 낱말이 모두 들어감. 가까울수록, 확실할수록 위 */
  const SHOP = /(본점|직영점)$/, bare = (whole, words) => words.length > 1 && /[가-힣]점$/.test(words.at(-1)) ? words.slice(0, -1).join('') : whole.replace(SHOP, '');
  let towns = new Set(); /* 서울, 군산 같은 시도와 시군 이름 */
  function fit(p, whole, words, bias) {
    const key = p.key ?? norm(p.name), area = norm(p.area) + norm(p.address), rest = words.filter(w => !area.includes(w)).join(''); let n;
    if (!key) return 0;
    if (key === whole) n = 100; else if (rest && rest === key) n = 97;
    else if (key === bare(whole, words) || rest && key === bare(rest, words.filter(w => !area.includes(w)))) n = 90;
    else if (key.startsWith(whole)) n = 84; else if (rest && rest !== whole && key.startsWith(rest)) n = 80;
    else if (key.includes(whole)) n = 72; else if (rest && words.every(w => (key + area).includes(w))) n = 66;
    else if (words.length > 1 && key.length > 2 && key === words.at(-1)) n = words.some(w => area.includes(w)) ? 74 : 58; /* '부산 초량 이바구길'처럼 자료에 없는 동네 이름이 섞임 */
    else return 0;
    if (n < 97) n -= Math.min(8, (key.length - (rest || whole).length) * .8);
    if (area && words.length > 1 && words.some(w => towns.has(w) && !area.includes(w))) n -= 24; /* '군산 이성당'이라고 적었으면 군산에 있는 것 */
    if (bias) n -= Math.min(16, 3 * Math.log2(1 + App.km(bias, p) / 3));
    return n + (p.sure || 0) * .5 + (p.echo || 0) + (p.famous || 0);
  }
  async function ours(whole, words, bias) {
    if (!towns.size) towns = new Set((await piece('index.json').catch(() => ({ towns: [] }))).towns);
    const keys = [...new Set([whole, ...words].filter(w => w.length > 1).map(slot))].slice(0, 4);
    const list = (await Promise.all(keys.map(k => piece(`n/${k}.txt`).catch(e => { console.warn(e.message); return []; })).concat(famed()))).flat();
    return [...new Set(list)].map(p => ({ p, n: fit(p, whole, words, bias) })).filter(x => x.n > 0);
  }
  /* 생도가 이미 올린 곳. 이름과 위치를 사람이 확인한 것이라 맨 위에 */
  const cadets = scope => App.posts.filter(p => !p.sample && (!scope || p.scope === scope)).flatMap(p => p.category === 'route' ? p.stops.map(s => ({ name: s.name, lat: s.lat, lng: s.lng, area: s.area || p.area, region: s.region || p.region, address: s.address || '', scope: p.scope, kind: '', cadet: true })) : [{ name: p.title, lat: p.lat, lng: p.lng, area: p.area, region: p.region, address: p.address, scope: p.scope, kind: p.category, cadet: true }]).filter(p => p.name);

  /* ---------- 찾기 ---------- */
  const one = list => { /* 같은 곳은 하나만. 위치는 생도, 열린 지도, 우리 자료 차례로 믿음 */
    const out = [];
    for (const x of list.sort((a, b) => b.n - a.n)) {
      const twin = out.find(y => (x.p.famous || y.p.famous) && x.p.kind === y.p.kind && norm(x.p.name) === norm(y.p.name) && App.km(x.p, y.p) < 3 || App.km(x.p, y.p) < .2 && (norm(x.p.name) === norm(y.p.name) || App.km(x.p, y.p) < .06 && (norm(x.p.name).includes(norm(y.p.name)) || norm(y.p.name).includes(norm(x.p.name)))));
      if (!twin) out.push(x); else if ((x.p.trust || 0) > (twin.p.trust || 0) && !twin.p.cadet) twin.p = { ...twin.p, lat: x.p.lat, lng: x.p.lng, address: x.p.address || twin.p.address, region: x.p.region || twin.p.region, area: x.p.area || twin.p.area, trust: x.p.trust };
    }
    return out;
  };
  const ROAD = /^(highway|building|landuse|boundary)$/;
  const open = (list, whole, words, bias, whole_ok) => list.map((p, i) => {
    let n = fit(p, whole, words, bias); if (/^(station|halt)$/.test(p.type?.[1]) && norm(p.name) + '역' === whole) n = 100; if (!n && whole_ok) n = 62 - i * 2; if (!n) return null;
    if (ROAD.test(p.type?.[0])) n -= whole_ok && /\d/.test(whole) ? 0 : 34; return { p: { ...p, kind: kindOf(p.type?.[1]), trust: 2 }, n: n + (p.poi || /^(natural|railway)$/.test(p.type?.[0]) ? 6 : 2) }; /* 명소 자리는 열린 지도가 더 정확함 */
  }).filter(Boolean);
  /* deep: 찾기를 눌렀을 때만. 입력하는 동안 Nominatim 에 묻는 것은 약속에 어긋나서 하지 않음 */
  async function find(q, { scope = 'domestic', bias = null, deep = false, onmore } = {}) {
    const words = q.trim().split(/\s+/).map(norm).filter(Boolean), whole = words.join(''); if (whole.length < 2) return [];
    let all = cadets(scope).map(p => ({ p, n: fit(p, whole, words, bias) })).filter(x => x.n > 0).map(x => ({ ...x, n: x.n + 20 }));
    let less = ''; const show = () => { const L = one(all.map(x => ({ ...x }))).slice(0, 8).map(x => x.p); if (less) L.less = less; onmore?.(L); return L; };
    if (scope === 'domestic') { all.push(...await ours(whole, words, bias)); show(); }
    const best = () => Math.max(0, ...all.map(x => x.n));
    /* 우리 자료에 꼭 맞는 곳이 있으면 열린 지도에는 묻지 않음. 여럿이 함께 쓰는 무료 서버라 아껴 씀 */
    if (!deep && (best() > 70 || scope === 'domestic' && whole.length < 3)) return show();
    const jobs = [App.geo.typing(q, scope, bias).then(L => { all.push(...open(L, whole, words, bias, false)); show(); })];
    if (deep) jobs.push(App.geo.search(q, scope).then(L => { all.push(...open(L, whole, words, bias, true)); show(); }));
    const done = await Promise.allSettled(jobs);
    /* 마땅한 것이 없으면 마지막 낱말을 떼고 한 번 더. 동네 이름만 남으면 그 동네를 보여 줌 */
    if (deep && best() < 60) {
      const cut = words.length > 1 ? q.trim().split(/\s+/).slice(0, -1) : [bare(q.trim(), words)], only = cut.every(w => towns.has(norm(w)));
      if (cut.join(' ') !== q.trim() && norm(cut.join('')).length > 1) { const L = only ? (await App.geo.search(cut.join(' '), scope).catch(() => [])).slice(0, 1) : await find(cut.join(' '), { scope, bias }).catch(() => []); if (L.length && !all.length) less = cut.join(' '); all.push(...L.map((p, i) => ({ p, n: 40 - i }))); }
    }
    if (!all.length && deep && done.every(r => r.status === 'rejected')) throw done[0].reason;
    return show();
  }
  /* 가까운 가게와 명소. 지도 조각은 0.05도(약 5km)씩 */
  async function near(at, meters = 80) {
    const add = (list, trust) => list.map(p => ({ ...p, trust, d: App.km(at, p) * 1000 })).filter(p => p.d <= meters);
    let list = add(cadets(), 3);
    if (App.geo.inKorea(at.lat, at.lng)) {
      const tiles = new Set((await piece('index.json')).tiles), r = meters / 111000, keys = new Set();
      for (const a of [-r, r]) for (const b of [-r * 1.3, r * 1.3]) { const k = `${Math.floor((at.lat + a - 32) * 20 + 1e-9)}_${Math.floor((at.lng + b - 124) * 20 + 1e-9)}`; if (tiles.has(k)) keys.add(k); }
      list.push(...add((await Promise.all([...keys].map(k => piece(`g/${k}.txt`)))).flat(), 0));
    }
    const out = []; for (const p of list.sort((a, b) => b.trust - a.trust || a.d - b.d)) if (!out.some(x => norm(x.name) === norm(p.name))) out.push(p);
    return out.sort((a, b) => a.d - b.d);
  }

  /* ---------- 지도 앱에서 공유한 글 ---------- */
  const LINK = /https?:\/\/[^\s]+/i, SHORT = /^https?:\/\/(naver\.me|maps\.app\.goo\.gl|goo\.gl\/maps|kko\.kakao\.com|kko\.to)\//i;
  const PLACE = /^(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주|충청|전라|경상)[가-힣]*\s+[가-힣]/;
  const isShared = t => /\[\s*(네이버\s*지도|NAVER\s*Map|카카오맵|Kakao\s*Map)\s*\]/i.test(t) || LINK.test(t) && (SHORT.test(LINK.exec(t)[0]) || /map\.naver|google\.[a-z.]+\/maps|maps\.google|map\.kakao/i.test(t));
  function taken(raw) {
    const t = String(raw || ''), url = LINK.exec(t)?.[0] || '';
    const lines = t.replace(/https?:\/\/[^\s]+/gi, '\n').replace(/\[\s*(네이버\s*지도|NAVER\s*Map|카카오맵|Kakao\s*Map)\s*\]/gi, '\n').split(/\r?\n/).map(s => s.trim()).filter(s => s && !/^(네이버 지도|카카오맵|Google 지도|Google Maps)$/i.test(s));
    const address = lines.find(s => PLACE.test(s)) || ''; return { url, address, name: (lines.find(s => s !== address) || '').slice(0, 60) };
  }
  const inUrl = u => { let s = (/\/maps\/place\/([^/@?]+)/.exec(u) || [])[1] || ''; try { s = decodeURIComponent(s.replace(/\+/g, ' ')); } catch { /* 깨진 주소 */ } return /^-?\d+[.°]/.test(s) ? '' : s; };
  /* 답: 위치를 알아낸 장소 { …, exact } 또는 이름만 알아낸 { name } */
  async function bring(raw) {
    const g = taken(raw); let xy = App.geo.fromText(raw), name = g.name;
    if (!xy && SHORT.test(g.url) && App.store.openLink) { const u = await App.store.openLink(g.url).catch(e => { console.warn('link', e.message); return ''; }); xy = App.geo.fromText(u); name ||= inUrl(u); }
    name ||= inUrl(g.url);
    const full = async (at, more) => { const p = await App.geo.at(at.lat, at.lng).catch(() => ({ name: '', region: '', area: '', address: '', scope: App.geo.inKorea(at.lat, at.lng) ? 'domestic' : 'overseas' })); return { ...p, lat: at.lat, lng: at.lng, name: name || p.name, poi: !!name || p.poi, ...more }; };
    if (xy) return full(xy, { exact: true });
    if (g.address) {
      /* 좌표가 없으면 주소로 찾고, 같은 이름의 가게가 그 옆에 있으면 가게 쪽에 맞춤 */
      const road = g.address.replace(/\s*\(.*$/, '').replace(/\s+(지하\s*)?\d+층.*$/, '').replace(/\s+[A-Za-z가-힣0-9]*호$/, '');
      const spot = (await App.geo.search(road, 'domestic').catch(() => []))[0], [big, small = ''] = road.split(/\s+/), town = (/구$/.test(small) ? big : small).replace(/(특별자치시|특별시|광역시|시|군)$/, '');
      const shop = name && (await find(`${town} ${name}`, { bias: spot }).catch(() => [])).find(p => (norm(p.name).includes(norm(name)) || norm(name).includes(norm(p.name))) && (!spot || App.km(p, spot) < .4));
      if (shop || spot) return full(shop || spot, { address: g.address, exact: !!shop || /\d$/.test(road) && spot.type?.[0] !== 'highway' });
    }
    return { name };
  }

  /* 최근에 고른 곳 다섯. 이 기기에만 */
  const KEEP = 'travel.places';
  const recent = scope => { try { return JSON.parse(localStorage.getItem(KEEP) || '[]').filter(p => p.scope === scope); } catch { return []; } };
  const remember = p => { if (!p.name || !p.poi) return; try { const L = JSON.parse(localStorage.getItem(KEEP) || '[]').filter(x => App.km(x, p) > .03 || x.name !== p.name), { name, lat, lng, area, region, address, scope, kind } = p; localStorage.setItem(KEEP, JSON.stringify([{ name, lat, lng, area, region, address, scope, kind, poi: true }, ...L].slice(0, 5))); } catch { /* 저장이 막혀 있음 */ } };

  App.places = { find, near, bring, isShared, recent, remember, kindOf };
})();
