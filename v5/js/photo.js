/* 사진: 고르기 → 찍힌 위치·시간 읽기 → 줄이기(위치 정보는 여기서 지워짐) */
(() => {
  const App = window.App, { h } = App;
  const android = /Android/i.test(navigator.userAgent);
  const isPhoto = f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|hei[cf])$/i.test(f.name);

  /* album = 휴대폰 사진첩(바둑판). 안드로이드는 사진첩과 갤러리 공유로 넘기는 사진에서 위치를 지움(크롬에 위치 읽기 권한이 없음).
     '파일' 창(original)은 원본을 그대로 주므로, 안드로이드에서는 이쪽을 기본 단추(pick)로 씀. onfiles 의 둘째 값은 원본인지 여부 */
  function input(multiple, onfiles) {
    const make = (accept, whole) => { const el = h('input', { type: 'file', class: 'sr', multiple, accept, tabindex: -1, 'aria-label': '사진 고르기', onchange: () => { const f = [...el.files].filter(isPhoto); el.value = ''; if (f.length) onfiles(f, whole); } }); return el; };
    const album = make('image/*', false), files = android && make('image/*,application/octet-stream', true);
    const original = async () => {
      if (window.showOpenFilePicker) {
        try {
          const list = await showOpenFilePicker({ multiple, types: [{ description: '사진', accept: { 'image/*': ['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif'] } }] });
          const f = (await Promise.all(list.map(x => x.getFile()))).filter(isPhoto); if (f.length) onfiles(f, true); return;
        } catch (e) { if (e.name === 'AbortError') return; }
      }
      files.click();
    };
    const open = () => album.click();
    return { el: [album, files], open, original: android ? original : null, pick: android ? original : open };
  }

  /* 위치 표를 다르게 적는 HEIC 가 있어, 못 읽으면 EXIF 덩어리를 직접 찾아 다시 읽음 */
  async function heicExif(file) {
    const b = new Uint8Array(await file.arrayBuffer()), heads = [[0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8], [0x49, 0x49, 0x2a, 0, 8, 0, 0, 0]];
    for (let i = 0; i < b.length - 16; i++) {
      if (b[i] !== 0x4d && b[i] !== 0x49 || b[i + 1] !== b[i]) continue;
      if (!heads.some(t => t.every((v, k) => b[i + k] === v))) continue;
      const part = b.slice(i, i + 65000), n = part.length + 8;
      return new Blob([Uint8Array.of(0xff, 0xd8, 0xff, 0xe1, n >> 8, n & 255, 0x45, 0x78, 0x69, 0x66, 0, 0), part, Uint8Array.of(0xff, 0xd9)]);
    }
    return null;
  }
  const WANT = { gps: ['GPSLatitudeRef', 'GPSLatitude', 'GPSLongitudeRef', 'GPSLongitude', 'GPSHPositioningError'], exif: ['DateTimeOriginal', 'CreateDate'], ifd0: false, xmp: false, icc: false, iptc: false };

  /* 드라이브에만 있는 사진처럼 끝내 안 읽히는 파일 때문에 올리기가 계속 잠기지 않게 함 */
  const read = file => Promise.race([look(file), new Promise(r => setTimeout(r, App.photo.patience, { file, name: file.name, lat: null, lng: null, at: null, wiped: false }))]);
  async function look(file) {
    const out = { file, name: file.name, lat: null, lng: null, at: null, wiped: false };
    try {
      await App.load('vendor/exifr.js'); let x = await exifr.parse(file, WANT);
      if (!(x && ('latitude' in x || 'GPSLatitude' in x)) && (/hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name))) { const j = await heicExif(file), y = j && await exifr.parse(j, WANT).catch(() => null); if (y) x = { ...x, ...y }; }
      x ||= {};
      const { latitude: lat, longitude: lng } = x;
      if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && (Math.abs(lat) > .01 || Math.abs(lng) > .01)) Object.assign(out, { lat: +lat.toFixed(6), lng: +lng.toFixed(6), err: x.GPSHPositioningError > 0 ? Math.round(x.GPSHPositioningError) : 0 });
      else out.wiped = 'GPSLatitude' in x || 'latitude' in x;
      const d = x.DateTimeOriginal || x.CreateDate; if (d instanceof Date && !isNaN(d) && d.getFullYear() > 1990) out.at = d;
    } catch (e) { console.warn('exif', file.name, e); }
    return out;
  }

  /* 카메라 폴더 연결(안드로이드 크롬). 사진첩, 구글 포토, 갤러리 공유는 모두 위치를 지우고 넘기므로, 한 번 연결해 둔 폴더에서
     찍은 시각이 같은 원본을 찾아 위치만 읽음. 폴더 안의 사진은 올리지 않고 이 기기 안에서만 봄.
     크롬이 안드로이드에서는 허락을 오래 기억하지 않아, 새로 열 때마다 한 번 더 허락을 물을 수 있음 */
  const folder = (() => {
    const can = android && !!window.showDirectoryPicker; let dir = null, seen = null;
    const shelf = async (mode, f) => {
      const box = await new Promise((ok, no) => { const r = indexedDB.open('travel-photo', 1); r.onupgradeneeded = () => r.result.createObjectStore('dir'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
      try { return await new Promise((ok, no) => { const t = box.transaction('dir', mode), r = f(t.objectStore('dir')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); }); } finally { box.close(); }
    };
    const ready = can ? shelf('readonly', s => s.get('camera')).then(d => { dir ||= d || null; }, e => console.warn('folder', e)) : Promise.resolve();
    /* 폴더와 그 안의 폴더(두 단계)까지 이름만 훑음 */
    async function names(d, deep, out, stop) {
      for await (const [name, x] of d.entries()) {
        if (Date.now() > stop) break;
        if (x.kind === 'file') { if (isPhoto({ type: '', name })) out.push({ name, x, n: name.replace(/\D/g, '') }); } else if (deep && name[0] !== '.') await names(x, deep - 1, out, stop);
      }
      return out;
    }
    const pad = (n, k = 2) => String(n).padStart(k, '0');
    /* 카메라 앱은 파일 이름에 찍은 시각을 넣음. 삼성은 그 나라 시각, 픽셀은 세계 표준시, 어떤 앱은 1970년부터 센 초 */
    const stamps = at => [-3, -2, -1, 0, 1, 2, 3].flatMap(k => {
      const t = new Date(+at + k * 1000);
      return [`${t.getFullYear()}${pad(t.getMonth() + 1)}${pad(t.getDate())}${pad(t.getHours())}${pad(t.getMinutes())}${pad(t.getSeconds())}`, t.toISOString().replace(/\D/g, '').slice(0, 14), String(Math.floor(t / 1000))];
    });
    const timeOf = name => { const m = /(20\d\d)(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)/.exec(name.replace(/\D/g, '')); return m ? new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]) : null; };
    return {
      can, ready, get linked() { return !!dir; },
      async link() {
        try { dir = await showDirectoryPicker({ id: 'camera', mode: 'read' }); seen = null; } catch (e) { if (e.name === 'AbortError') return false; console.error(e); throw App.friendly('이 폴더는 연결할 수 없어요. DCIM 폴더를 골라 주세요.'); }
        shelf('readwrite', s => s.put(dir, 'camera')).catch(e => console.warn('folder', e)); return true;
      },
      async unlink() { dir = seen = null; await shelf('readwrite', s => s.delete('camera')).catch(() => {}); },
      async allowed(ask) { await ready; if (!dir) return false; try { return (await dir.queryPermission({ mode: 'read' })) === 'granted' || !!ask && (await dir.requestPermission({ mode: 'read' })) === 'granted'; } catch (e) { console.warn('folder', e); return false; } },
      /* 위치를 못 읽은 사진들에 원본의 위치를 채움. 답: 원본을 찾은 장수 */
      async find(shots) {
        const stop = Date.now() + 20000; let hit = 0;
        if (!seen || Date.now() - seen.t > 60000) seen = { t: Date.now(), list: await names(dir, 2, [], stop) };
        for (const s of shots) {
          const at = s.at || timeOf(s.name), want = at ? stamps(at) : [], low = s.name.toLowerCase();
          let near = seen.list.filter(f => f.name.toLowerCase() === low || want.some(w => f.n.includes(w))).slice(0, 8);
          const same = async f => {
            const file = await f.x.getFile(); if (file.size !== s.file.size && !near.length && !(at && Math.abs(file.lastModified - at) < 5000)) return false;
            const r = await look(file); if (file.size !== s.file.size && !(at && Math.abs((r.at || timeOf(f.name) || 0) - at) <= 3000)) return false;
            s.traced = true; if (r.lat != null) Object.assign(s, { lat: r.lat, lng: r.lng, err: r.err, wiped: false }); return true;
          };
          let ok = false;
          for (const f of near) { try { if (await same(f)) { ok = true; if (s.lat != null) break; } } catch (e) { console.warn('folder', f.name, e); } }
          /* 이름에 시각이 없는 카메라: 최근 사진 300장에서 크기나 시각이 같은 것 */
          if (!ok) { near = []; for (const f of [...seen.list].sort((a, b) => b.name.localeCompare(a.name, 'en', { numeric: true })).slice(0, 300)) { if (Date.now() > stop) break; try { if (await same(f)) { ok = true; break; } } catch { /* 다음 사진 */ } } }
          if (ok) hit++;
        }
        return hit;
      },
    };
  })();

  async function decode(blob) {
    const url = URL.createObjectURL(blob), img = new Image(); img.src = url;
    try { await img.decode(); return img; } finally { setTimeout(() => URL.revokeObjectURL(url), 30000); }
  }
  /* 아이폰 HEIC 는 PC·안드로이드 브라우저가 못 열어서 JPEG 로 바꿈 */
  async function convert(file) {
    if (!window.HeicTo) await App.load('vendor/heic-to.js');
    return HeicTo({ blob: file, type: 'image/jpeg', quality: .92 });
  }
  const open = async file => { try { return await decode(file); } catch { return decode(await convert(file)); } };
  const draw = (src, w, hh, max) => {
    const k = Math.min(1, max / Math.max(w, hh)), c = document.createElement('canvas');
    c.width = Math.round(w * k); c.height = Math.round(hh * k);
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(src, 0, 0, c.width, c.height);
    return c;
  };
  const toBlob = (c, q) => new Promise((ok, no) => c.toBlob(b => b && b.type === 'image/webp' ? ok(b) : c.toBlob(j => j ? ok(j) : no(new Error('encode')), 'image/jpeg', q), 'image/webp', q));

  /* 1280px 본사진 + 360px 목록용. 무료 저장 공간(1GB)을 오래 쓰려고 휴대폰 화면에 충분한 만큼만 남김.
     새로 그려서 저장하므로 GPS·기기 정보가 남지 않음 */
  async function shrink(file) {
    let img; try { img = await open(file); } catch (e) { console.error(e); throw App.friendly(`${file.name}은(는) 열 수 없는 사진이에요.`); }
    const big = draw(img, img.naturalWidth, img.naturalHeight, 1280), small = draw(big, big.width, big.height, 360);
    let full = await toBlob(big, .74); for (const q of [.55, .35]) if (full.size > 4e5) full = await toBlob(big, q); /* 자잘한 무늬가 많은 사진만 조금 더 줄임 */
    const out = { full, thumb: await toBlob(small, .7), w: big.width, h: big.height };
    big.width = small.width = 0;
    return out;
  }

  /* 고르자마자 한 장씩 미리 줄여 둠. 못 여는 사진(드라이브에만 있는 것 등)도 이때 바로 걸러짐 */
  let line = Promise.resolve();
  const prepare = file => { const r = line.then(() => shrink(file)); line = r.catch(() => {}); return r; };

  /* 위치를 못 읽었을 때 기기별로 바로 해 볼 수 있는 방법 */
  const hint = whole => other ? `${kakao ? '카톡 안에서는' : '이 브라우저에서는'} 위치가 빠질 수 있어요. ${where}를 눌러 주세요.`
    : android ? (whole ? '카메라의 위치 태그가 꺼져 있었거나, 카톡으로 받은 사진이에요. 카메라 설정에서 켜면 다음 사진부터 담겨요.' : '사진첩이나 갤러리 공유로 넘긴 사진은 안드로이드가 위치를 지워요. 같은 사진을 원본으로 다시 골라 주세요.')
    : /iPhone|iPad/i.test(navigator.userAgent) ? '사진 고르는 화면의 ‘옵션’에서 위치를 켜 주세요.'
    : '카톡으로 받은 사진은 위치가 지워져 있어요. 원본을 올려 주세요.';

  /* 갤러리에서 '공유'로 받은 사진(sw.js 가 이 기기에 잠깐 놓아 둔 것). 꺼내면서 지움 */
  async function handed() {
    try {
      const box = await caches.open('shared-photos'), keys = await box.keys(), n = q => +q.url.split('/').pop(); keys.sort((a, b) => n(a) - n(b));
      const files = await Promise.all(keys.map(async q => { const r = await box.match(q), g = k => r.headers.get(k); return new File([await r.blob()], decodeURIComponent(g('x-name') || '사진.jpg'), { type: g('content-type'), lastModified: +g('x-time') || Date.now() }); }));
      await caches.delete('shared-photos'); return files.filter(isPhoto);
    } catch (e) { console.warn('shared', e); return []; }
  }
  /* 웹에서는 갤러리 앱을 직접 열 수 없어서, 거꾸로 갤러리에서 비행운으로 보내게 함. 홈 화면에 설치한 안드로이드에서만 됨 */
  let install = null;
  if (android) {
    addEventListener('beforeinstallprompt', e => { e.preventDefault(); install = e; }); addEventListener('appinstalled', () => { install = null; });
    if (isSecureContext && 'serviceWorker' in navigator) navigator.serviceWorker.register('../sw.js', { scope: '../' }).catch(e => console.warn('sw', e));
  }
  async function gallery() {
    const how = '갤러리에서 사진을 고르고 공유를 누른 뒤 비행운을 고르면, 사진이 담긴 글쓰기 화면이 열려요. 이 방법은 안드로이드가 사진 위치를 지울 수 있어요.', here = matchMedia('(display-mode:standalone)').matches;
    const ok = await App.ask({ title: '갤러리 앱에서 바로 올리기', text: here ? how : `먼저 비행운을 홈 화면에 설치해 주세요. ${install ? '' : '크롬 오른쪽 위 점 세 개에서 ‘홈 화면에 추가’를 누르면 돼요. '}그다음 ${how}`, yes: !here && install ? '설치하기' : '알겠어요', no: '닫기' });
    if (ok && !here && install) { const e = install; install = null; await e.prompt(); }
  }

  /* 크롬은 '사진첩에서 고르기'에서 사진 바둑판을 띄움. 삼성 인터넷이나 카톡 같은 앱 안의 화면은 앱마다 달라 파일 목록이 뜰 수 있어 크롬으로 옮겨 열게 함 */
  const kakao = /KAKAOTALK/i.test(navigator.userAgent), other = android && (kakao || /SamsungBrowser|NAVER|DaumApps|Instagram|FBA[NV]|; wv\)/i.test(navigator.userAgent));
  const away = () => kakao ? 'kakaotalk://web/openExternal?url=' + encodeURIComponent(location.href) : `intent://${location.href.replace(/^https?:\/\//, '')}#Intent;scheme=${location.protocol.slice(0, -1)};package=com.android.chrome;end`;
  const where = kakao ? '카톡 밖에서 열기' : '크롬에서 열기';
  const leave = async () => { if (await App.ask({ title: where, text: `${kakao ? '카톡 밖으로 나가 크롬에서 열면' : '크롬에서 열면'} 사진이 바둑판으로 한눈에 보여요. 거기서는 이름표로 한 번 더 들어가야 하고, 여기서 적던 글은 옮겨지지 않아요.`, yes: where, no: '닫기' })) location.href = away(); };
  const help = other ? [`사진이 한눈에 안 보이면 ${where}`, leave] : android ? ['갤러리 앱에서 바로 올리는 법', gallery] : null;

  /* 한곳에서 여러 장을 찍었으면(80m 안) 휴대폰이 적은 오차가 가장 작은 것을, 오차가 없으면 가운뎃값을 씀. 한 장이 튀어도 흔들리지 않음 */
  function centre(spots) {
    const a = spots[0], near = spots.filter(x => App.km(a, x) < .08), sharp = near.filter(x => x.err).sort((x, y) => x.err - y.err)[0]; if (sharp || near.length < 3) return sharp || a;
    const mid = k => near.map(x => x[k]).sort((x, y) => x - y)[near.length >> 1]; return { ...a, lat: mid('lat'), lng: mid('lng') };
  }

  /* 지도 앱에서 '공유 → 비행운'으로 보낸 글(가게 이름, 주소, 링크). 꺼내면서 지움 */
  async function told() { try { const box = await caches.open('shared-text'), [k] = await box.keys(), t = k ? await (await box.match(k)).text() : ''; await caches.delete('shared-text'); return t; } catch (e) { console.warn('shared', e); return ''; } }

  App.photo = { patience: 25000, centre, told, folder, handed, help, away, android, other: other ? [where, leave] : null, input, read, shrink, prepare, convert, hint, files: list => [...list].filter(isPhoto) };
})();
