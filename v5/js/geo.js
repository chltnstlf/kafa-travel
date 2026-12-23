/* 장소 찾기(OpenStreetMap Nominatim, 막히면 Photon), 주소 정리, 지도 앱 링크 */
(() => {
  const App = window.App;
  const BASE = 'https://nominatim.openstreetmap.org/';
  const SIDO = { 11: '서울', 26: '부산', 27: '대구', 28: '인천', 29: '광주', 30: '대전', 31: '울산', 36: '세종', 50: '세종', 41: '경기', 42: '강원', 51: '강원', 43: '충북', 44: '충남', 45: '전북', 52: '전북', 46: '전남', 47: '경북', 48: '경남', 49: '제주' };
  const SIDO_NAME = [['서울', '서울'], ['부산', '부산'], ['대구', '대구'], ['인천', '인천'], ['광주광역', '광주'], ['대전', '대전'], ['울산', '울산'], ['세종', '세종'], ['경기', '경기'], ['강원', '강원'], ['충청북', '충북'], ['충청남', '충남'], ['전북', '전북'], ['전라북', '전북'], ['전라남', '전남'], ['경상북', '경북'], ['경상남', '경남'], ['제주', '제주']];
  const COUNTRY = { TW: '대만', HK: '홍콩', MO: '마카오', TR: '튀르키예', CZ: '체코', US: '미국', GB: '영국', AE: '아랍에미리트' };
  /* 예비 서버: 같은 지도 자료라 모양만 맞춰서 씀 */
  const spare = async (path, params) => {
    const r = await fetch('https://photon.komoot.io/' + path + '?' + new URLSearchParams(params), { signal: limit(path === 'reverse' ? 5000 : 9000) });
    if (!r.ok) throw new Error('photon ' + r.status);
    return (await r.json()).features.map(({ geometry: { coordinates: [lon, lat] }, properties: q }) => ({ lat, lon, category: q.osm_key, type: q.osm_value, name: q.name,
      address: { country_code: q.countrycode, country: q.country, province: q.state, city: q.city, county: q.county, suburb: q.district, quarter: q.locality, road: q.street || (q.osm_key === 'highway' ? q.name : ''), house_number: q.housenumber } }));
  };
  let names; try { names = new Intl.DisplayNames(['ko'], { type: 'region' }); } catch { /* 구형 브라우저 */ }

  /* 무료 서버 약속: 1초에 한 번만 묻고, 물어본 답은 기억해 둠 */
  const cache = new Map(); let queue = Promise.resolve(), last = 0, down = 0;
  const limit = ms => { const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal; };
  const ask = (path, params) => {
    const url = BASE + path + '?' + new URLSearchParams({ format: 'jsonv2', addressdetails: 1, 'accept-language': 'ko', ...params });
    if (cache.has(url)) return cache.get(url);
    const job = queue.then(async () => {
      if (Date.now() < down) throw new Error('geo resting');
      const wait = last + 1100 - Date.now(); if (wait > 0) await new Promise(r => setTimeout(r, wait));
      last = Date.now();
      try { const r = await fetch(url, { signal: limit(4500) }); if (!r.ok) throw new Error('geo ' + r.status); return await r.json(); }
      catch (e) { down = Date.now() + 60000; throw e; }
    });
    queue = job.catch(() => {}); cache.set(url, job); job.catch(() => cache.delete(url));
    return job;
  };

  const first = s => String(s || '').split(';')[0].trim();
  const uniq = list => list.filter((x, i) => x && list.indexOf(x) === i);
  const cut = s => s && s.length > 2 ? s.replace(/^도쿄도$/, '도쿄').replace(/(특별자치시|특별시|광역시|시|군)$/, '') : s;

  function toPlace(r) {
    const a = r.address || {}, cc = (a.country_code || '').toUpperCase(), kr = cc === 'KR';
    const country = COUNTRY[cc] || (names && cc ? names.of(cc) : first(a.country)) || '';
    const prov = first(a.province || a.state || a.region), city = first(a.city || a.town && !a.county && a.town || a.county || a.municipality || a.town);
    const road = first(a.road), no = first(a.house_number);
    let region, area, address;
    if (kr) {
      const sido = SIDO[(a['ISO3166-2-lvl4'] || '').slice(3)] || (SIDO_NAME.find(([k]) => (prov || city).startsWith(k)) || [])[1] || cut(prov || city);
      const metro = !prov, gu = first(a.borough || a.city_district);
      region = sido;
      area = uniq([sido, metro ? gu : cut(city)]).join(' ');
      const dong = first(a.town || a.quarter || a.suburb || a.village);
      address = uniq([sido, metro ? '' : city, gu, road ? (a.town ? first(a.town) : '') : dong, uniq([road, road && no]).join(' ')]).join(' ');
    } else {
      const tokyo = a['ISO3166-2-lvl4'] === 'JP-13';
      region = country;
      area = uniq([country, tokyo ? '도쿄' : cut(city || prov)]).join(' ');
      address = uniq([country, tokyo ? '도쿄' : '', city || prov, first(a.city_district || a.borough || a.suburb), first(a.neighbourhood || a.quarter), uniq([road, road && no]).join(' ')]).join(' ');
    }
    const poi = !['highway', 'boundary', 'place', 'landuse', 'building', 'natural', 'waterway', 'railway'].includes(r.category);
    return {
      lat: +r.lat, lng: +r.lon, name: first(r.name) || road || area, poi: poi && !!first(r.name),
      scope: kr ? 'domestic' : 'overseas', region, area, address, military: r.category === 'military' || r.type === 'military' || !!a.military,
    };
  }

  /* 붙여넣은 좌표나 구글 지도 주소에서 위치 꺼내기 */
  function fromText(t) {
    const m = /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/.exec(t) || /@(-?\d+\.\d+),(-?\d+\.\d+)/.exec(t) || /[?&](?:q|query|ll)=(-?\d+\.\d+)(?:,|%2C)\s*(-?\d+\.\d+)/i.exec(t) || /^\s*(-?\d{1,2}\.\d{3,})\s*,\s*(-?\d{1,3}\.\d{3,})\s*$/.exec(t);
    return m && Math.abs(m[1]) <= 90 && Math.abs(m[2]) <= 180 ? { lat: +m[1], lng: +m[2] } : null;
  }

  App.geo = {
    fromText,
    async search(q, scope) {
      const p = { q, limit: 8 }; if (scope === 'domestic') p.countrycodes = 'kr';
      const seen = new Set();
      const list = await ask('search', p).catch(() => spare('api/', scope === 'domestic' ? { q, limit: 8, lang: 'default', bbox: '124.5,32.8,132,38.7' } : { q, limit: 8, lang: 'en' }));
      return list.map(toPlace).filter(x => scope !== 'overseas' || x.scope === 'overseas')
        .filter(x => { const k = x.name + x.area; if (seen.has(k + Math.round(x.lat * 500) + Math.round(x.lng * 500))) return false; seen.add(k + Math.round(x.lat * 500) + Math.round(x.lng * 500)); return true; });
    },
    async at(lat, lng) {
      const r = await ask('reverse', { lat: lat.toFixed(6), lon: lng.toFixed(6), zoom: 18 }).catch(async () => (await spare('reverse', { lat: lat.toFixed(6), lon: lng.toFixed(6), lang: App.geo.inKorea(lat, lng) ? 'default' : 'en' }))[0] || { error: 1 });
      if (r.error) return { lat, lng, name: '', poi: false, scope: App.geo.inKorea(lat, lng) ? 'domestic' : 'overseas', region: '', area: '', address: '', military: false };
      return { ...toPlace(r), lat, lng };
    },
    inKorea: (lat, lng) => lat > 32.8 && lat < 38.7 && lng > 124.4 && lng < 132 && !(lat < 34.9 && lng > 128.9),

    /* ---------- 지도 앱으로 열기 ---------- */
    google: p => /food|cafe|stay/.test(p.category) ? `https://www.google.com/maps/search/${encodeURIComponent(p.title)}/@${p.lat},${p.lng},17z` : `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`,
    googleEmbed: p => `https://maps.google.com/maps?q=${p.lat},${p.lng}&hl=ko&z=16&output=embed`,
    googleRoute: stops => {
      const s = stops.map(x => `${x.lat},${x.lng}`), q = { api: 1, origin: s[0], destination: s.at(-1) };
      if (s.length > 2) q.waypoints = s.slice(1, -1).slice(0, 9).join('|');
      return 'https://www.google.com/maps/dir/?' + new URLSearchParams(q);
    },
    /* 국내는 네이버 지도. 휴대폰에서는 앱에 정확한 좌표로 핀을 꽂고, 앱이 없거나 컴퓨터면 이름으로 찾은 웹 지도를 엶 */
    naver: p => naver('place', { lat: p.lat, lng: p.lng, name: p.title }, 'https://map.naver.com/p/search/' + kk(p.title)),
    naverFind: name => naver('search', { query: name }, 'https://map.naver.com/p/search/' + kk(name)),
    /* 들를 곳을 모두 넣은 길찾기는 네이버 지도 앱에서만 됨(출발, 경유 5곳, 도착). 컴퓨터에서는 null */
    naverRoute: stops => {
      if (!phone) return null;
      const s = seven(stops), q = {}, put = (k, x) => { q[k + 'lat'] = x.lat; q[k + 'lng'] = x.lng; q[k + 'name'] = x.name || '여기'; };
      put('s', s[0]); s.slice(1, -1).forEach((x, i) => put('v' + (i + 1), x)); put('d', s.at(-1));
      return naver('route/' + (far(stops) ? 'car' : 'walk'), q, '');
    },
    kakaoRoute: stops => {
      const pick = seven(stops);
      return `https://map.kakao.com/link/by/${far(stops) ? 'car' : 'walk'}/` + pick.map(s => `${kk(s.name)},${s.lat},${s.lng}`).join('/');
    },
  };
  const phone = /Android/i.test(navigator.userAgent) ? 'android' : /iPhone|iPod|iPad/i.test(navigator.userAgent) ? 'ios' : '';
  const seven = s => s.length <= 7 ? s : [...s.slice(0, 6), s.at(-1)], far = s => s.slice(1).reduce((n, x, i) => n + App.km(s[i], x), 0) > 9;
  /* a 태그에 그대로 펼쳐 넣는 값. 네이버 공식 안내(지도 앱 연동 URL Scheme)의 모바일 웹 방식 */
  function naver(path, q, web) {
    const s = path + '?' + Object.entries({ ...q, appname: location.origin + location.pathname }).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
    if (phone === 'android') return { href: `intent://${s}#Intent;scheme=nmap;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;package=com.nhn.android.nmap;${web && `S.browser_fallback_url=${encodeURIComponent(web)};`}end` };
    if (phone === 'ios') return { href: 'nmap://' + s, onclick: () => { const t = Date.now(); setTimeout(() => { if (!document.hidden && Date.now() - t < 2000) location.href = web || 'https://apps.apple.com/kr/app/id311867728'; }, 1500); } };
    return { href: web, target: '_blank', rel: 'noopener' };
  }
  const kk = s => encodeURIComponent(String(s || '여기').replace(/[,/]/g, ' '));
})();
