/* 모두와 공유 (Cloudflare). 서버는 cloudflare/worker.js */
(() => {
  const App = window.App, KEY = 'travel.cloud';
  App.cloud = label => {
    const base = App.config.cloudUrl.trim().replace(/\/+$/, '');
    let token = null; try { token = localStorage.getItem(KEY); } catch { /* 저장이 막혀 있음 */ }
    const hold = t => { token = t; try { t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY); } catch { /* 저장이 막혀 있음 */ } };
    const say = {
      NOT_MEMBER: '이름표를 다시 달아 주세요. 새로고침하면 들어가는 화면이 나와요.', BAD_INVITE: '초대 링크가 맞지 않아요. 단톡방에 있는 새 링크를 눌러 주세요.',
      WRONG: '관리자 비밀번호가 달라요.', ADMIN_PW: '관리자 이름표예요. 비밀번호를 적어 주세요.', ADMIN_NEW: '관리자 이름표예요. 쓸 비밀번호를 정해 주세요.', OTHER_SQUADRON: '이 이름은 다른 중대로 등록돼 있어요. 처음 적은 중대로 들어와 주세요. 동명이인이면 이름 뒤에 A, B를 붙여 주세요.', SLOW_DOWN: '여러 번 시도했어요. 15분 뒤에 다시 해 주세요.', NOT_FOUND: '지워진 글이에요.', NOT_YOURS: '내가 쓴 글만 바꿀 수 있어요.', OWN_POST: '내 글에는 평가를 남길 수 없어요.',
      NEED_STOPS: '루트에는 장소가 두 곳 이상 필요해요.', TOO_MANY: '하루에 올릴 수 있는 글 수를 넘었어요. 내일 다시 올려 주세요.', BAD_INPUT: '빠졌거나 너무 긴 칸이 있어요. 다시 확인해 주세요.',
      TOO_BIG: '사진이 너무 커요. 다른 사진으로 올려 주세요.', NOT_PHOTO: '사진 파일만 올릴 수 있어요.', LOST_PHOTO: '사진 하나가 사라졌어요. 그 사진을 빼고 다시 넣어 주세요.', NO_ROOM: '사진 보관함이 가득 찼어요. 운영자에게 알려 주세요.',
      DAY_OVER: '오늘 쓸 수 있는 양을 모두 썼어요. 내일 아침 9시부터 다시 쓸 수 있어요.', NO_INVITE: '운영자 설정이 하나 남았어요. Cloudflare에 입장 코드(INVITE_CODE)를 6자 이상으로 넣어 주세요.', SERVER: '저장소가 잠깐 답하지 않아요. 조금 뒤에 다시 해 주세요.',
    };
    const wrong = c => Object.assign(say[c] ? App.friendly(say[c]) : new Error(c), { code: c });
    /* 글자로만 보내서 브라우저가 미리 한 번 더 물어보지 않게 함(요청 수가 절반) */
    /* 신호가 약하면 요청이 끝없이 매달려 있을 수 있어, 정한 시간이 지나면 끊고 NET 으로 알림 */
    const send = async (path, body, limit = 20000) => {
      const stop = new AbortController(), t = setTimeout(() => stop.abort(), limit); let r, d = null;
      try { r = await fetch(base + path, { method: 'POST', body, credentials: 'omit', signal: stop.signal }); d = JSON.parse(await r.text()); }
      catch (e) { if (!r || stop.signal.aborted || e.name !== 'SyntaxError') throw Object.assign(new Error('network ' + path), { code: 'NET', cause: e }); }
      finally { clearTimeout(t); }
      if (!r.ok || d == null) throw wrong(d?.error || (r.status === 429 ? 'DAY_OVER' : 'SERVER'));
      return d;
    };
    const call = (name, a) => send('/api/' + name, JSON.stringify({ t: token, ...a }));
    /* 관리자 비밀번호는 기기에서 60만 번 섞은 값만 보냄 */
    const lock = async ({ cohort, name, password }) => {
      const enc = new TextEncoder(), k = await crypto.subtle.importKey('raw', enc.encode(password.normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
      const b = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(`kafa-travel|${cohort}|${name}`), iterations: 600000 }, k, 256);
      return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
    };
    const nap = ms => new Promise(r => setTimeout(r, ms)), loose = new Map(); let unsure = null; /* loose: 올렸지만 아직 글에 안 들어간 사진 */
    const src = p => `${base}/photo/${p}`;
    /* 신호가 끊겨 못 받은 사진은 잠시 뒤에 다시 받음 */
    const missed = new WeakMap();
    addEventListener('error', e => {
      const i = e.target, at = i?.tagName === 'IMG' && i.src; if (!at || !at.startsWith(base + '/photo/')) return;
      const n = missed.get(i)?.at === at ? missed.get(i).n : 0; missed.set(i, { at, n: n + 1 });
      if (n < 4) setTimeout(() => { if (i.isConnected && i.src === at) i.src = at; }, [1500, 4000, 10000, 20000][n]);
    }, true);
    const view = p => ({ ...p, photos: p.photos.map(x => ({ ...x, full: src(x.full), thumb: src(x.thumb), raw: x })) });
    /* 받은 목록을 이 기기에 기억해 두고, 다음부터는 바뀐 글만 받음. 로그아웃하면 지움 */
    const list = new Map(); let rev = 0, box = null;
    const shelf = (mode, f) => new Promise((ok, no) => { const t = box.transaction('list', mode), r = f(t.objectStore('list')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); });
    const recall = async () => {
      box = await new Promise(ok => { try { const r = indexedDB.open('travel-cloud', 1); r.onupgradeneeded = () => r.result.createObjectStore('list'); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); } catch { ok(null); } });
      const old = box && await shelf('readonly', s => s.get('feed')).catch(() => null);
      if (old?.base === base && old.token === token.slice(0, 16)) { rev = old.rev; old.posts.forEach(p => list.set(p.id, p)); }
    };
    const keepList = () => box && shelf('readwrite', s => s.put({ base, token: token.slice(0, 16), rev, posts: [...list.values()] }, 'feed')).catch(e => console.warn('list', e));
    const forget = async () => { hold(null); list.clear(); rev = 0; if (box) await shelf('readwrite', s => s.clear()).catch(() => {}); };
    return {
      live: true, me: null, label,
      async init() {
        if (!token) return this.me = null;
        await recall();
        try { return this.me = await call('me'); } catch (e) { if (e.code !== 'NOT_MEMBER') throw e; await forget(); return this.me = null; }
      },
      /* 처음이면 이름표를 만들고, 있으면 그 이름표로 들어감. 비밀번호는 관리자만 */
      async signUp(v) { const r = await call('enter', { cohort: v.cohort, squadron: v.squadron, name: v.name, code: v.code, key: v.password ? await lock(v) : null }); await forget(); hold(r.t); await recall(); return this.me = r.me; },
      async signOut() { await call('logout').catch(e => console.warn('logout', e)); await forget(); this.me = null; },
      async openLink(url) { return (await call('link', { url })).url; }, /* 지도 앱의 짧은 링크가 가리키는 주소 */
      async setSquadron(n) { return this.me = await call('squadron', { squadron: n }); },
      async leave() { await call('leave'); await forget(); this.me = null; },
      async feed() {
        let d, news = 0;
        do {
          d = await call('feed', { since: rev }); if (d.all) list.clear();
          for (const p of d.posts) list.set(p.id, p); for (const id of d.gone) list.delete(id);
          news += d.posts.length + d.gone.length; rev = d.rev;
        } while (d.more);
        if (news) keepList();
        const [mine, liked, saved] = [d.mine, d.liked, d.saved].map(x => new Set(x));
        return [...list.values()].sort((a, b) => b.created_at.localeCompare(a.created_at)).map(p => view({ ...p, mine: mine.has(p.id), can_delete: d.admin || mine.has(p.id), liked: liked.has(p.id), saved: saved.has(p.id) }));
      },
      async get(id) { return view(await call('get', { id })); },
      /* 두 장씩 나눠 올림. 올라간 사진은 기억해 두어, 중간에 끊겨도 다시 누르면 남은 것만 올림 */
      async save(id, d, onstep) {
        const all = d.photos.length, photos = Array(all); let next = 0, done = 0, broken = null;
        const step = weak => onstep?.(Math.min(done + 1, all), all, weak); if (all) step();
        const up = async x => {
          if (loose.has(x.file)) return loose.get(x.file);
          const s = await (x.ready || App.photo.shrink(x.file)), f = new FormData(); f.append('t', token); f.append('full', s.full, 'a'); f.append('thumb', s.thumb, 't');
          const once = limit => send('/photo', f, limit), at = await once(15000).catch(async e => { if (!/^(NET|SERVER)$/.test(e.code) || navigator.onLine === false || broken) throw e; step(true); await nap(1000); return once(40000); });
          const r = { ...at, w: s.w, h: s.h }; loose.set(x.file, r); return r;
        };
        const work = async () => { while (next < all && !broken) { const i = next++, x = d.photos[i]; try { photos[i] = { ...(x.raw || await up(x)), text: x.text || '', stop: x.stop ?? null }; done++; step(); } catch (e) { broken ||= e; } } };
        await Promise.all([work(), work()]); if (broken) throw broken;
        const p = { ...d, photos }, mine = new Set(photos.map(x => x.full));
        /* 저장은 됐는데 답만 못 받은 새 글을 찾음. 찾으면 새로 만들지 않고 그 글에 이어서 저장 */
        const twin = async () => { if (id || !unsure) return id; const old = unsure; return (await this.feed()).find(x => x.mine && !old.has(x.id) && (x.photos[0] ? mine.has(x.photos[0].raw.full) : !all && x.title === d.title && x.lat === d.lat))?.id; };
        for (let turn = 0; ; turn++) {
          try {
            const to = await twin(); if (!to) unsure ||= new Set(list.keys());
            const r = view(await call('save', { id: to || null, p })); unsure = null; for (const [f, x] of loose) if (mine.has(x.full)) loose.delete(f); this.letGo(); return r;
          } catch (e) {
            if (e.code === 'LOST_PHOTO') { if (!turn && !id) continue; loose.clear(); } /* 브라우저가 스스로 두 번 보냈으면 사진이 이미 앞의 글에 들어가 있음 */
            else if (e.code !== 'NET' && e.code !== 'SERVER') unsure = null;
            if (e.code !== 'NET' || turn || navigator.onLine === false) throw e; await nap(1500);
          }
        }
      },
      /* 글을 올렸거나 그만두면, 어느 글에도 안 들어간 사진을 치움 */
      letGo(quit) { if (quit) unsure = null; const left = [...loose.values()].map(x => x.full); loose.clear(); for (let i = 0; i < left.length; i += 20) call('drop', { photos: left.slice(i, i + 20) }).catch(e => console.warn('photo cleanup', e)); },
      remove: id => call('remove', { id }),
      like: (id, on) => call('like', { id, on }),
      keep: (id, on) => call('keep', { id, on }),
      async review(id, r) { return view(await call('review', { id, rating: r.rating, body: r.body, anonymous: r.anonymous })); },
      async unreview(id) { return view(await call('unreview', { id })); },
    };
  };
})();
