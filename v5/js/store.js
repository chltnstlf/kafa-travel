/* 저장소. 설정이 비어 있으면 체험판(이 기기에만 저장), 채우면 Cloudflare(cloud.js)나 Supabase로 모두와 공유 */
(() => {
  const App = window.App;
  const uid = () => crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (+c ^ Math.random() * 16 >> +c / 4).toString(16));
  const label = m => `${m.cohort}.${m.squadron}.${m.name}`;
  const score = p => Math.round((p.rating + p.review_list.reduce((n, r) => n + r.rating, 0)) / (1 + p.review_list.length) * 10) / 10;

  /* ================= 체험판 ================= */
  function demo() {
    const mem = new Map(); let db = null; const urls = new WeakMap();
    const open = () => new Promise(ok => { try { const r = indexedDB.open('travel-demo', 1); r.onupgradeneeded = () => r.result.createObjectStore('posts', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); } catch { ok(null); } });
    const run = (mode, f) => new Promise((ok, no) => { const t = db.transaction('posts', mode), r = f(t.objectStore('posts')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); });
    /* 기기에 적힌 다음에 화면 쪽을 바꿈. 저장에 실패했는데 된 것처럼 보이지 않게 함 */
    const put = async p => { if (db) await run('readwrite', s => s.put(p)).catch(e => { console.error(e); throw App.friendly('이 기기의 저장 공간이 부족해요. 사진 수를 줄여 주세요.'); }); mem.set(p.id, p); };
    const ls = { get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* 비공개 모드 */ } } };
    const url = v => { if (typeof v === 'string') return v; if (!urls.has(v)) urls.set(v, URL.createObjectURL(v)); return urls.get(v); };
    const free = v => { if (urls.has(v)) { URL.revokeObjectURL(urls.get(v)); urls.delete(v); } };
    const view = p => ({ ...p, photos: p.photos.map(x => ({ ...x, full: url(x.full), thumb: url(x.thumb), raw: x })), photo_count: p.photos.length, reviews: p.review_list.length, score: score(p), can_delete: p.mine || p.sample });
    const need = id => { const p = mem.get(id); if (!p) throw App.friendly('지워진 글이에요.'); return p; };
    return {
      live: false, me: null, label,
      get temp() { return !db; }, /* 저장을 막아 둔 브라우저: 창을 닫으면 사라짐 */
      async init() {
        db = await open(); this.me = ls.get('travel.me');
        if (db) for (const p of await run('readonly', s => s.getAll())) mem.set(p.id, p);
        if (!ls.get('travel.seeded')) { for (const p of App.samples()) await put(p); ls.set('travel.seeded', 2); }
        else if (db && ls.get('travel.seeded') < 2 && [...mem.values()].some(p => p.sample)) { for (const p of App.samples()) { const old = mem.get(p.id); if (old || /-1[1-3]$/.test(p.id)) await put(old ? { ...old, tags: p.tags } : p); } ls.set('travel.seeded', 2); } /* v4에서 넣은 예시에 테마를 붙임 */
        else if (!db && !ls.get('travel.cleared')) App.samples().forEach(p => mem.set(p.id, p));
        return this.me;
      },
      async signUp({ cohort, squadron, name }) { this.me = { cohort, squadron, name }; ls.set('travel.me', this.me); return this.me; },
      async signOut() { this.me = null; ls.set('travel.me', null); },
      async setSquadron(squadron) {
        const old = label(this.me); this.me = { ...this.me, squadron }; ls.set('travel.me', this.me);
        for (const p of mem.values()) if (p.mine && p.author === old) await put({ ...p, author: label(this.me) });
        return this.me;
      },
      async leave() { for (const p of [...mem.values()]) if (p.mine) await this.remove(p.id); await this.signOut(); },
      async clearSamples() { for (const p of [...mem.values()]) if (p.sample) await this.remove(p.id); ls.set('travel.cleared', 1); },
      get hasSamples() { return [...mem.values()].some(p => p.sample); },
      async feed() { return [...mem.values()].sort((a, b) => b.created_at.localeCompare(a.created_at)).map(view); },
      async get(id) { return view(need(id)); },
      async save(id, d, onstep) {
        const old = id ? need(id) : { id: uid(), likes: 0, liked: false, saved: false, review_list: [], mine: true, created_at: new Date().toISOString() };
        const photos = []; let n = 0;
        for (const x of d.photos) { onstep?.(++n, d.photos.length); photos.push({ ...(x.raw || await (x.ready || App.photo.shrink(x.file))), text: x.text || '', stop: x.stop ?? null }); }
        const p = { ...old, ...d, photos, author: d.anonymous ? null : label(this.me) }; delete p.raw; await put(p); return view(p);
      },
      async remove(id) { if (db) await run('readwrite', s => s.delete(id)); mem.get(id)?.photos.forEach(x => { free(x.full); free(x.thumb); }); mem.delete(id); },
      async like(id, on) { const p = need(id); if (p.liked === on) return p.likes; const q = { ...p, liked: on, likes: p.likes + (on ? 1 : -1) }; await put(q); return q.likes; },
      async keep(id, on) { await put({ ...need(id), saved: on }); },
      async review(id, { rating, body, anonymous }) { const old = need(id), p = { ...old, review_list: [{ id: uid(), rating, body, anonymous, author: anonymous ? null : label(this.me), mine: true, created_at: new Date().toISOString() }, ...old.review_list.filter(r => !r.mine)] }; await put(p); return view(p); },
      async unreview(id) { const old = need(id), p = { ...old, review_list: old.review_list.filter(r => !r.mine) }; await put(p); return view(p); },
    };
  }

  /* ================= 모두와 공유 (Supabase) ================= */
  function live() {
    let sb; const base = App.config.supabaseUrl.trim().replace(/\/+$/, '');
    const say = {
      NOT_MEMBER: '이름표를 먼저 등록해 주세요.', BAD_INVITE: '초대 링크가 맞지 않아요. 단톡방에 있는 새 링크를 눌러 주세요.', NAME_TAKEN: '이미 등록된 이름이에요. 동명이인이면 이름 뒤에 A, B를 붙여 주세요.',
      NOT_FOUND: '지워진 글이에요.', NOT_YOURS: '내가 쓴 글만 바꿀 수 있어요.', OWN_POST: '내 글에는 평가를 남길 수 없어요.', NEED_STOPS: '루트에는 장소가 두 곳 이상 필요해요.', TOO_MANY: '하루에 올릴 수 있는 글 수를 넘었어요. 내일 다시 올려 주세요.',
    };
    /* 운영자가 설정을 빠뜨렸을 때 무엇이 남았는지 알려 줌 */
    const setup = e => e.code === 'PGRST202' ? 'Supabase에 schema.sql을 아직 실행하지 않았어요. SQL Editor에서 실행해 주세요.' : /invalid api key|no api key/i.test(e.message) ? 'config.js에 적은 Supabase 키가 맞지 않아요.' : '';
    const wrong = e => { if (setup(e)) return App.friendly(setup(e)); const k = Object.keys(say).find(k => String(e.message).includes(k)); return k ? Object.assign(App.friendly(say[k]), { code: k }) : Object.assign(new Error(e.message), { code: e.code }); };
    const rpc = async (f, a) => { const { data, error } = await sb.rpc(f, a); if (error) throw wrong(error); return data; };
    const mail = async (cohort, name) => {
      const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(cohort + '|' + name));
      return [...new Uint8Array(b)].slice(0, 16).map(x => x.toString(16).padStart(2, '0')).join('') + '@' + new URL(base).hostname;
    };
    const src = p => `${base}/storage/v1/object/public/photos/${p}`;
    const view = p => ({ ...p, photos: p.photos.map(x => ({ ...x, full: src(x.full), thumb: src(x.thumb), raw: x })) });
    const files = list => list.flatMap(x => [x.full, x.thumb]);
    const wipe = async list => { if (list.length) { const { error } = await sb.storage.from('photos').remove(list); if (error) console.warn('photo cleanup', error); } };
    return {
      live: true, me: null, label,
      async init() {
        if (!/^(sb_publishable_|eyJ)/.test(App.config.supabaseKey.trim())) throw App.friendly('config.js에는 sb_publishable_ 로 시작하는 키만 넣어 주세요.');
        await App.load('vendor/supabase.js');
        sb = window.supabase.createClient(base, App.config.supabaseKey.trim(), { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'travel.auth' } });
        const { data } = await sb.auth.getSession();
        return this.me = data.session ? await rpc('me') : null;
      },
      secret: true, /* Supabase 로 돌리면 모두 비밀번호가 필요함 */
      async signUp({ code, cohort, squadron, name, password }) {
        if (!await rpc('check_invite', { p_code: code })) throw Object.assign(App.friendly(say.BAD_INVITE), { code: 'BAD_INVITE' });
        const email = await mail(cohort, name), r = await sb.auth.signUp({ email, password });
        if (r.error) {
          if (/already|exists/i.test(r.error.code + r.error.message)) { const again = await sb.auth.signInWithPassword({ email, password }); if (again.error) throw App.friendly(say.NAME_TAKEN); this.me = await rpc('me'); if (this.me) return this.me; }
          else if (r.error.code === 'weak_password') throw App.friendly('비밀번호를 6자 이상으로 해 주세요.');
          else if (r.error.status === 429) throw App.friendly('한꺼번에 많이 등록하고 있어요. 5분 뒤에 다시 해 주세요.');
          else throw r.error;
        } else if (!r.data.session) throw App.friendly('운영자 설정이 하나 남았어요. Supabase 로그인 설정에서 Confirm email 을 꺼 주세요.');
        return this.me = await rpc('register', { p_code: code, p_cohort: cohort, p_squadron: squadron, p_name: name });
      },
      async signOut() { await sb.auth.signOut({ scope: 'local' }); this.me = null; },
      async setSquadron(n) { return this.me = await rpc('set_squadron', { p_squadron: n }); },
      async leave() { await wipe(files(await rpc('leave'))); await sb.auth.signOut({ scope: 'local' }); this.me = null; },
      async feed() { return (await rpc('feed')).map(view); },
      async get(id) { return view(await rpc('get_post', { p_id: id })); },
      async save(id, d, onstep) {
        const before = id ? (await this.get(id)).photos.map(x => x.raw) : [], sent = [], photos = []; let n = 0;
        const up = async (path, blob) => { const { error } = await sb.storage.from('photos').upload(path, blob, { contentType: blob.type, cacheControl: '31536000' }); if (error) throw error; sent.push(path); };
        try {
          for (const x of d.photos) {
            onstep?.(++n, d.photos.length);
            const words = { text: x.text || '', stop: x.stop ?? null };
            if (x.raw) { photos.push({ ...x.raw, ...words }); continue; }
            const s = await (x.ready || App.photo.shrink(x.file)), dir = uid(), ext = b => b.type === 'image/webp' ? 'webp' : 'jpg';
            const one = { full: `${dir}/a.${ext(s.full)}`, thumb: `${dir}/t.${ext(s.thumb)}`, w: s.w, h: s.h };
            const bad = (await Promise.allSettled([up(one.full, s.full), up(one.thumb, s.thumb)])).find(r => r.reason); if (bad) throw bad.reason; /* 둘 다 끝난 뒤에 치워야 남는 사진이 없음 */
            photos.push({ ...one, ...words });
          }
          const p = await rpc('save_post', { p_id: id || null, p: { ...d, photos } });
          const kept = new Set(files(photos)); wipe(files(before).filter(f => !kept.has(f)));
          return view(p);
        } catch (e) { wipe(sent); throw e; }
      },
      async remove(id) { await wipe(files(await rpc('delete_post', { p_id: id }))); },
      like: (id, on) => rpc('set_like', { p_id: id, p_on: on }),
      keep: (id, on) => rpc('set_save', { p_id: id, p_on: on }),
      async review(id, r) { return view(await rpc('save_review', { p_id: id, p_rating: r.rating, p_body: r.body, p_anonymous: r.anonymous })); },
      async unreview(id) { return view(await rpc('delete_review', { p_id: id })); },
    };
  }

  App.store = App.config.cloudUrl ? App.cloud(label) : App.config.supabaseUrl && App.config.supabaseKey ? live() : demo();

  /* 글 목록은 한 번 받아 두고, 고르기·정렬은 기기에서 바로 처리 */
  App.posts = [];
  App.find = id => App.posts.find(p => p.id === id);
  /* 지난번에 다녀간 뒤로 올라온 글은 '새 글'. 30분 안에 다시 열면 같은 방문으로 봄. 처음 온 사람에게는 표시하지 않음 */
  let since = ''; const visit = () => {
    try {
      const v = JSON.parse(localStorage.getItem('travel.visit') || '{}'), now = new Date();
      if (v.last && now - new Date(v.last) > 1800000) v.since = v.last;
      v.last = now.toISOString(); since = v.since || ''; localStorage.setItem('travel.visit', JSON.stringify(v));
    } catch { /* 저장이 막혀 있음 */ }
  };
  App.isNew = p => !!since && !p.mine && !p.sample && p.created_at > since;
  App.refresh = async () => { App.posts = await App.store.feed(); App.loadedAt = Date.now(); visit(); };
  App.merge = p => { const i = App.posts.findIndex(x => x.id === p.id); i < 0 ? App.posts.unshift(p) : App.posts[i] = { ...App.posts[i], ...p }; return App.find(p.id); };
})();
