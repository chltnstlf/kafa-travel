/* 비행운 서버: Cloudflare Workers + D1 (무료 요금제에 맞춤)
   - 글과 회원은 DB, 사진은 P1~P8 에 나눠 담음. 무료 D1은 하나에 500MB까지라 나눴음
   - 표는 처음 쓰일 때 저절로 만들어짐
   - 익명 글과 평가의 작성자는 서버 밖으로 나가지 않음
   - 생도는 비밀번호가 없음. 초대 링크로 와서 기수, 중대, 이름을 적으면 들어옴
   - 관리자 비밀번호는 서버로 오지 않음. 기기에서 PBKDF2로 늘린 값만 받아 한 번 더 섞어 저장함 */

const DAY = 864e5, KEEP = 90 * DAY, ROOM = 440e6, MB = 1e6;
const TABLES = {
  main: [
    'create table if not exists meta (id integer primary key check (id = 1), rev integer not null) strict',
    'insert or ignore into meta (id, rev) values (1, 1)',
    'create table if not exists shards (n integer primary key, bytes integer not null default 0) strict',
    'create table if not exists users (id text primary key, cohort integer not null, squadron integer not null, name text not null, admin integer not null default 0, salt text not null, pw text not null, created_at text not null, unique (cohort, name)) strict',
    'create table if not exists sessions (hash text primary key, user_id text not null references users (id) on delete cascade, ends integer not null) strict, without rowid',
    'create table if not exists posts (id text primary key, rev integer not null, author_id text not null references users (id) on delete cascade, who text not null, anonymous integer not null, rating integer not null, likes integer not null default 0, reviews integer not null default 0, rating_sum integer not null default 0, created_at text not null, updated_at text not null, card text not null, data text not null) strict',
    'create index if not exists posts_rev on posts (rev)',
    'create index if not exists posts_author on posts (author_id, created_at)',
    'create table if not exists gone (rev integer not null, id text not null, primary key (rev, id)) strict, without rowid',
    'create table if not exists likes (user_id text not null references users (id) on delete cascade, post_id text not null references posts (id) on delete cascade, primary key (user_id, post_id)) strict, without rowid',
    'create index if not exists likes_post on likes (post_id)',
    'create table if not exists saves (user_id text not null references users (id) on delete cascade, post_id text not null references posts (id) on delete cascade, primary key (user_id, post_id)) strict, without rowid',
    'create index if not exists saves_post on saves (post_id)',
    'create table if not exists reviews (id text primary key, post_id text not null references posts (id) on delete cascade, author_id text not null references users (id) on delete cascade, anonymous integer not null, rating integer not null, body text not null, created_at text not null, unique (post_id, author_id)) strict',
    'create index if not exists reviews_author on reviews (author_id)',
    'create table if not exists tries (k text primary key, n integer not null, ends integer not null) strict, without rowid',
  ],
  photo: [
    'create table if not exists photos (id text primary key, owner text not null, post text, size integer not null, created_at integer not null, thumb blob not null, full blob not null) strict',
    'create index if not exists photos_owner on photos (owner, post)',
  ],
};

class Fail extends Error { constructor(code, status = 400) { super(code); this.code = code; this.status = status; } }
const HEAD = { 'access-control-allow-origin': '*', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'content-security-policy': "default-src 'none'" };
const reply = (body, status = 200) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { ...HEAD, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/, PHOTO = /^([1-8])\/([0-9a-f-]{36})\/([at])$/;
const text = new TextEncoder(), now = () => new Date().toISOString();
const sha = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', text.encode(s))).toHex();
const random = () => crypto.getRandomValues(new Uint8Array(32)).toHex();
/* 걸린 시간으로 답을 짐작하지 못하게 끝까지 비교 */
const same = (a, b) => { let x = a.length ^ b.length; for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i % (b.length || 1)); return x === 0; };

/* 표가 아직 없으면 만들고 한 번 더 */
async function run(db, kind, job) {
  try { return await job(db); } catch (e) {
    if (!/no such table/i.test(e.message)) throw e;
    await db.batch(TABLES[kind].map(s => db.prepare(s))); return job(db);
  }
}
const main = (env, job) => run(env.DB, 'main', job), photo = (env, n, job) => run(env['P' + n], 'photo', job);
const shards = env => [1, 2, 3, 4, 5, 6, 7, 8].filter(n => env['P' + n]);
const BUMP = 'update meta set rev = rev + 1 where id = 1', REV = '(select rev from meta where id = 1)';

/* ───────────── 여러 번 틀리면 잠깐 막기. 학교 와이파이는 모두 같은 주소로 보여서 주소 쪽은 넉넉하게 둠 ───────────── */
async function attempt(env, k, max, ms) {
  const t = Date.now();
  const r = await main(env, db => db.prepare('insert into tries (k, n, ends) values (?1, 1, ?2) on conflict (k) do update set n = case when ends < ?3 then 1 else n + 1 end, ends = case when ends < ?3 then ?2 else ends end returning n').bind(k, t + ms, t).first());
  if (r.n > max) throw new Fail('SLOW_DOWN', 429);
}
const forgive = (env, k) => env.DB.prepare('update tries set n = n - 1 where k = ? and n > 0').bind(k).run();
const address = async req => (await sha('ip|' + (req.headers.get('cf-connecting-ip') || ''))).slice(0, 24);

/* ───────────── 로그인 ───────────── */
async function open(env, user) {
  const t = random(); await env.DB.prepare('insert into sessions (hash, user_id, ends) values (?, ?, ?)').bind(await sha(t), user, Date.now() + KEEP).run(); return t;
}
async function member(env, ctx, t) {
  if (typeof t !== 'string' || !/^[0-9a-f]{64}$/.test(t)) throw new Fail('NOT_MEMBER', 401);
  const hash = await sha(t), at = Date.now();
  const u = await main(env, db => db.prepare('select u.id, u.cohort, u.squadron, u.name, u.admin, s.ends from sessions s join users u on u.id = s.user_id where s.hash = ? and s.ends > ?').bind(hash, at).first());
  if (!u) throw new Fail('NOT_MEMBER', 401);
  if (u.ends - at < KEEP / 2) ctx.waitUntil(env.DB.prepare('update sessions set ends = ? where hash = ?').bind(at + KEEP, hash).run());
  return { ...u, hash };
}
const card = u => ({ cohort: u.cohort, squadron: u.squadron, name: u.name, admin: !!u.admin }), label = u => `${u.cohort}.${u.squadron}.${u.name}`;
const whole = (v, a, b) => { if (!Number.isInteger(v) || v < a || v > b) throw new Fail('BAD_INPUT'); return v; };
const person = a => { if (typeof a.name !== 'string' || !/^[가-힣A-Za-z]{2,12}$/.test(a.name)) throw new Fail('BAD_INPUT'); return { cohort: whole(a.cohort, 1, 199), squadron: whole(a.squadron, 1, 99), name: a.name }; };
const find = (env, p) => main(env, db => db.prepare('select * from users where cohort = ? and name = ?').bind(p.cohort, p.name).first());

/* 초대 링크에 든 코드가 맞는지 */
async function invited(code, env, req) {
  if (!env.INVITE_CODE || env.INVITE_CODE.length < 6) throw new Fail('NO_INVITE', 503);
  const k = 'code|' + await address(req); await attempt(env, k, 30, DAY / 96);
  if (typeof code !== 'string' || !same(await sha(code), await sha(env.INVITE_CODE))) throw new Fail('BAD_INVITE', 403);
  await forgive(env, k);
}
/* 관리자 이름표만 비밀번호를 물음. 비어 있으면(처음이거나 초기화) 이번에 적은 것으로 정하고, 전에 열어 둔 곳은 모두 닫음 */
async function prove(u, key, env) {
  if (key == null) throw new Fail(u.pw ? 'ADMIN_PW' : 'ADMIN_NEW', 403);
  if (!/^[0-9a-f]{64}$/.test(key)) throw new Fail('BAD_INPUT');
  const k = 'user|' + u.id; await attempt(env, k, 10, DAY / 96);
  if (!u.pw) {
    const salt = random(), r = await env.DB.prepare(`update users set salt = ?, pw = ? where id = ? and pw = ''`).bind(salt, await sha(salt + key), u.id).run();
    if (!r.meta.changes) throw new Fail('ADMIN_PW', 403);
    await env.DB.prepare('delete from sessions where user_id = ?').bind(u.id).run();
  } else if (!same(await sha(u.salt + key), u.pw)) throw new Fail('WRONG', 403);
  await env.DB.prepare('delete from tries where k = ?').bind(k).run();
}
const guest = {
  /* 생도는 초대 링크로 와서 기수, 중대, 이름만 적으면 들어옴. 처음이면 이름표를 새로 만듦 */
  async enter(a, env, req) {
    const p = person(a); await invited(a.code, env, req);
    const old = await find(env, p);
    if (old) {
      if (old.squadron !== p.squadron) throw new Fail('OTHER_SQUADRON', 409);
      if (old.admin) await prove(old, a.key, env);
      return { t: await open(env, old.id), me: card(old) };
    }
    const id = crypto.randomUUID();
    try { await env.DB.batch([env.DB.prepare('delete from tries where ends < ?').bind(Date.now()), env.DB.prepare(`insert into users (id, cohort, squadron, name, salt, pw, created_at) values (?, ?, ?, ?, '', '', ?)`).bind(id, p.cohort, p.squadron, p.name, now())]); }
    catch (e) { if (/UNIQUE/i.test(e.message)) return guest.enter(a, env, req); throw e; } /* 같은 이름표로 두 번 눌린 때 */
    return { t: await open(env, id), me: card(p) };
  },
};

/* ───────────── 글 정리해서 받기 ───────────── */
const line = (v, max, min = 0) => { const s = (v == null ? '' : String(v)).trim(), n = [...s].length; if (n < min || n > max) throw new Fail('BAD_INPUT'); return s; };
const cut = (v, max) => [...(v == null ? '' : String(v)).trim()].slice(0, max).join('');
const real = (v, a, b) => { if (typeof v !== 'number' || !(v >= a && v <= b)) throw new Fail('BAD_INPUT'); return v; };
const among = (v, list) => { if (!list.includes(v)) throw new Fail('BAD_INPUT'); return v; };
const list = (v, max) => { if (v == null) return []; if (!Array.isArray(v) || v.length > max) throw new Fail('BAD_INPUT'); return v; };
function clean(p) {
  if (!p || typeof p !== 'object') throw new Fail('BAD_INPUT');
  const out = {
    scope: among(p.scope, ['domestic', 'overseas']), category: among(p.category, ['food', 'cafe', 'sight', 'stay', 'route']), title: line(p.title, 60, 1), rating: whole(p.rating, 1, 5),
    tags: [...new Set(list(p.tags, 8).map(t => cut(t, 20)).filter(Boolean))], body: line(p.body, 2000), region: line(p.region, 40), area: line(p.area, 80), address: line(p.address, 200),
    lat: real(p.lat, -90, 90), lng: real(p.lng, -180, 180), geo: among(p.geo ?? 'pin', ['pin', 'photo']), visited: p.visited ? among(p.visited, [String(p.visited).match(/^\d{4}-\d{2}$/)?.[0]]) : null, anonymous: p.anonymous === true,
    stops: list(p.stops, 20).map(s => ({ name: cut(s.name, 60), address: cut(s.address, 200), memo: cut(s.memo, 300), time: /^\d{2}:\d{2}$/.test(s.time) ? s.time : null, photo: Number.isInteger(s.photo) ? s.photo : null, lat: real(s.lat, -90, 90), lng: real(s.lng, -180, 180) })),
    photos: list(p.photos, 20).map(x => {
      const a = PHOTO.exec(x.full), t = PHOTO.exec(x.thumb); if (!a || !t || a[3] !== 'a' || t[3] !== 't' || a[1] + a[2] !== t[1] + t[2] || !UUID.test(a[2])) throw new Fail('BAD_INPUT');
      return { full: x.full, thumb: x.thumb, w: whole(x.w, 1, 20000), h: whole(x.h, 1, 20000), text: cut(x.text, 500), stop: Number.isInteger(x.stop) ? x.stop : null };
    }),
  };
  if (out.category === 'route' && out.stops.length < 2) throw new Fail('NEED_STOPS');
  return out;
}
/* 목록에는 첫 사진과 짧은 글만 */
const brief = (id, d) => JSON.stringify({ id, ...d, body: [...d.body].slice(0, 90).join(''), photos: d.photos.slice(0, 1), photo_count: d.photos.length, stops: d.stops.map(s => ({ lat: s.lat, lng: s.lng })) });
const counts = r => ({ author: r.anonymous ? null : r.who, likes: r.likes, reviews: r.reviews, score: Math.round((r.rating + r.rating_sum) / (1 + r.reviews) * 10) / 10, created_at: r.created_at });

/* ───────────── 사진 보관함 ───────────── */
const group = paths => { const g = new Map(); for (const p of new Set(paths)) { const m = PHOTO.exec(p); if (m) g.set(m[1], [...(g.get(m[1]) || []), m[2]]); } return [...g]; };
const each = (paths, env, sql, ...rest) => Promise.all(group(paths).filter(([n]) => env['P' + n]).map(async ([n, ids]) => { const r = await photo(env, n, db => db.prepare(sql).bind(JSON.stringify(ids), ...rest).all()); return [n, r.results]; }));
const shrinkShards = async (env, done) => { const s = done.filter(([, r]) => r.length); if (s.length) await env.DB.batch(s.map(([n, r]) => env.DB.prepare('update shards set bytes = max(0, bytes - ?) where n = ?').bind(r.reduce((a, x) => a + x.size, 0), +n))); };
const IDS = 'id in (select value from json_each(?1))';
const erase = async (env, paths, post) => shrinkShards(env, await each(paths, env, `delete from photos where ${IDS} and post = ?2 returning size`, post));

const isImage = b => (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) || (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50);
async function upload(req, env, ctx) {
  if (!(+req.headers.get('content-length') < 1.3 * MB)) throw new Fail('TOO_BIG', 413);
  const form = await req.formData().catch(() => { throw new Fail('BAD_INPUT'); }), u = await member(env, ctx, form.get('t'));
  const bytes = async (k, max) => { const f = form.get(k); if (!f || typeof f === 'string') throw new Fail('BAD_INPUT'); if (f.size > max) throw new Fail('TOO_BIG', 413); const b = new Uint8Array(await f.arrayBuffer()); if (!isImage(b)) throw new Fail('NOT_PHOTO', 415); return b; };
  const full = await bytes('full', .95 * MB), thumb = await bytes('thumb', .2 * MB), size = full.length + thumb.length;
  await attempt(env, 'photo|' + u.id, 300, DAY);
  const used = Object.fromEntries((await env.DB.prepare('select n, bytes from shards').all()).results.map(r => [r.n, r.bytes]));
  for (const n of shards(env)) {
    if ((used[n] || 0) + size > ROOM) continue;
    const id = crypto.randomUUID(), t = Date.now();
    try {
      const [old] = await photo(env, n, db => db.batch([
        db.prepare('delete from photos where owner = ? and post is null and created_at < ? returning size').bind(u.id, t - DAY), /* 올리다 만 사진은 하루 뒤에 치움 */
        db.prepare('insert into photos (id, owner, size, created_at, thumb, full) values (?, ?, ?, ?, unhex(?), unhex(?))').bind(id, u.id, size, t, thumb.toHex(), full.toHex())]));
      await env.DB.prepare('insert into shards (n, bytes) values (?1, ?2) on conflict (n) do update set bytes = max(0, bytes + ?2)').bind(n, size - old.results.reduce((a, x) => a + x.size, 0)).run();
      return reply({ full: `${n}/${id}/a`, thumb: `${n}/${id}/t` });
    } catch (e) { if (!/full|maximum DB size|size limit/i.test(e.message)) throw e; console.error('사진 보관함', n, e.message); }
  }
  throw new Fail('NO_ROOM', 507);
}
async function show(path, env) {
  const m = PHOTO.exec(path), r = m && env['P' + m[1]] && await photo(env, m[1], db => db.prepare(`select hex(${m[3] === 'a' ? 'full' : 'thumb'}) x from photos where id = ?`).bind(m[2]).first());
  if (!r) return new Response(null, { status: 404, headers: HEAD });
  const b = Uint8Array.fromHex(r.x);
  return new Response(b, { headers: { ...HEAD, 'content-type': b[0] === 0xff ? 'image/jpeg' : 'image/webp', 'cache-control': 'public, max-age=31536000, immutable', 'cross-origin-resource-policy': 'cross-origin' } });
}

/* ───────────── 목록: 기기가 가진 것(since) 뒤로 바뀐 글만 400개씩 보냄. 무료 요금제는 요청 하나에 0.01초까지만 계산할 수 있음 ───────────── */
const PAGE = 400;
async function feed(since, u, env) {
  const db = env.DB, head = (await db.prepare('select rev from meta where id = 1').first()).rev, all = !(since > 0 && since <= head), from = all ? 0 : since;
  const [edge, posts, gone, mine, liked, saved] = (await db.batch([
    db.prepare('select rev from posts where rev > ? order by rev limit 1 offset ?').bind(from, PAGE - 1),
    db.prepare('select id, who, anonymous, rating, likes, reviews, rating_sum, created_at, card from posts where rev > ?1 and rev <= coalesce((select rev from posts where rev > ?1 order by rev limit 1 offset ?2), 9e15)').bind(from, PAGE - 1),
    db.prepare('select id from gone where rev > ?').bind(from),
    db.prepare('select id from posts where author_id = ?').bind(u.id), db.prepare('select post_id id from likes where user_id = ?').bind(u.id), db.prepare('select post_id id from saves where user_id = ?').bind(u.id),
  ])).map(r => r.results);
  const ids = x => JSON.stringify(x.map(r => r.id));
  return reply(`{"rev":${edge.length ? edge[0].rev : head},"more":${!!edge.length},"all":${all},"admin":${!!u.admin},"gone":${all ? '[]' : ids(gone)},"mine":${ids(mine)},"liked":${ids(liked)},"saved":${ids(saved)},"posts":[${posts.map(r => r.card.slice(0, -1) + ',' + JSON.stringify(counts(r)).slice(1)).join(',')}]}`);
}

const key = id => { if (!UUID.test(id)) throw new Fail('NOT_FOUND', 404); return id; };
async function post(id, u, env) {
  const db = env.DB, [[p], reviews, liked, saved] = (await db.batch([
    db.prepare('select * from posts where id = ?').bind(key(id)),
    db.prepare('select r.id, r.rating, r.body, r.anonymous, r.author_id, r.created_at, u.cohort, u.squadron, u.name from reviews r join users u on u.id = r.author_id where r.post_id = ? order by r.created_at desc').bind(id),
    db.prepare('select 1 from likes where user_id = ? and post_id = ?').bind(u.id, id), db.prepare('select 1 from saves where user_id = ? and post_id = ?').bind(u.id, id),
  ])).map(r => r.results);
  if (!p) throw new Fail('NOT_FOUND', 404);
  const d = JSON.parse(p.data);
  return { id, ...d, photo_count: d.photos.length, ...counts(p), mine: p.author_id === u.id, can_delete: p.author_id === u.id || !!u.admin, liked: !!liked.length, saved: !!saved.length,
    review_list: reviews.map(r => ({ id: r.id, rating: r.rating, body: r.body, anonymous: !!r.anonymous, author: r.anonymous ? null : label(r), mine: r.author_id === u.id, created_at: r.created_at })) };
}
const COUNT_LIKES = `update posts set likes = (select count(*) from likes where post_id = ?1), rev = ${REV} where id = ?1 returning likes`;
const COUNT_REVIEWS = `update posts set reviews = (select count(*) from reviews where post_id = ?1), rating_sum = (select coalesce(sum(rating), 0) from reviews where post_id = ?1), rev = ${REV} where id = ?1`;

/* 지도 앱에서 공유하면 짧은 링크가 옴. 정해 둔 짧은 링크만 열고, 가리키는 주소만 읽음(내용은 받지 않음) */
const SHORT = new Set(['naver.me', 'maps.app.goo.gl', 'goo.gl', 'kko.kakao.com', 'kko.to']);
const link = s => { try { const u = new URL(s); if (u.protocol === 'http:') u.protocol = 'https:'; if (u.protocol === 'https:' && !u.port && !u.username) return u; } catch { /* 주소가 아님 */ } throw new Fail('BAD_INPUT'); };

const api = {
  me: (a, u) => card(u),
  async link(a, u, env) {
    let at = link(a.url); if (!SHORT.has(at.hostname)) throw new Fail('BAD_INPUT');
    await attempt(env, 'link|' + u.id, 60, DAY / 24);
    for (let i = 0; i < 4 && SHORT.has(at.hostname); i++) {
      const r = await fetch(at, { redirect: 'manual', headers: { 'accept-language': 'ko' }, signal: AbortSignal.timeout(6000) }).catch(() => null); if (!r) throw new Fail('NO_LINK', 502);
      const to = r.headers.get('location'); await r.body?.cancel(); if (!to) break;
      const next = new URL(to, at); if (!/^https?:$/.test(next.protocol)) return { url: next.href.slice(0, 3000) }; at = next.protocol === 'http:' ? link(next.href) : next;
    }
    return { url: at.href.slice(0, 3000) };
  },
  feed: (a, u, env) => feed(a.since, u, env),
  get: (a, u, env) => post(a.id, u, env),
  async logout(a, u, env) { await env.DB.prepare('delete from sessions where hash = ?').bind(u.hash).run(); return true; },
  async squadron(a, u, env) {
    const n = whole(a.squadron, 1, 99), db = env.DB;
    await db.batch([db.prepare(BUMP), db.prepare('update users set squadron = ? where id = ?').bind(n, u.id), db.prepare(`update posts set who = ?, rev = ${REV} where author_id = ?`).bind(label({ ...u, squadron: n }), u.id)]);
    return card({ ...u, squadron: n });
  },
  async save(a, u, env) {
    const d = clean(a.p), db = env.DB, t = now(), id = a.id ? key(a.id) : crypto.randomUUID(); let before = [];
    if (a.id) {
      const old = await db.prepare('select author_id, data from posts where id = ?').bind(id).first();
      if (!old) throw new Fail('NOT_FOUND', 404); if (old.author_id !== u.id) throw new Fail('NOT_YOURS', 403);
      before = JSON.parse(old.data).photos.map(x => x.full);
    } else if ((await db.prepare('select count(*) n from posts where author_id = ? and created_at > ?').bind(u.id, new Date(Date.now() - DAY).toISOString()).first()).n >= 40) throw new Fail('TOO_MANY', 429);
    /* 사진을 먼저 이 글의 것으로 표시. 남의 사진이나 없는 사진이 섞이면 멈춤 */
    const pics = d.photos.map(x => x.full), fresh = pics.filter(x => !before.includes(x));
    const undo = () => each(fresh, env, `update photos set post = null where ${IDS} and post = ?2 and owner = ?3`, id, u.id);
    const got = await each(pics, env, `update photos set post = ?2 where ${IDS} and owner = ?3 and (post is null or post = ?2) returning id`, id, u.id);
    try {
      if (got.reduce((n, [, r]) => n + r.length, 0) !== new Set(pics).size) throw new Fail('LOST_PHOTO', 409);
      const row = [brief(id, d), JSON.stringify(d), +d.anonymous, d.rating, t];
      await db.batch([db.prepare(BUMP), a.id
        ? db.prepare(`update posts set card = ?, data = ?, anonymous = ?, rating = ?, updated_at = ?, rev = ${REV} where id = ? and author_id = ?`).bind(...row, id, u.id)
        : db.prepare(`insert into posts (card, data, anonymous, rating, updated_at, created_at, id, author_id, who, rev) values (?1, ?2, ?3, ?4, ?5, ?5, ?6, ?7, ?8, ${REV})`).bind(...row, id, u.id, label(u))]);
    } catch (e) { await undo(); throw e; }
    await erase(env, before.filter(x => !pics.includes(x)), id);
    return post(id, u, env);
  },
  async remove(a, u, env) {
    const db = env.DB, p = await db.prepare('select author_id, data from posts where id = ?').bind(key(a.id)).first();
    if (!p) throw new Fail('NOT_FOUND', 404); if (p.author_id !== u.id && !u.admin) throw new Fail('NOT_YOURS', 403);
    await db.batch([db.prepare(BUMP), db.prepare(`insert into gone (rev, id) values (${REV}, ?)`).bind(a.id), db.prepare('delete from posts where id = ?').bind(a.id)]);
    await erase(env, JSON.parse(p.data).photos.map(x => x.full), a.id); return true;
  },
  /* 올리다 실패한 내 사진 치우기. 글에 들어간 사진은 지워지지 않음 */
  async drop(a, u, env) { await shrinkShards(env, await each(list(a.photos, 20), env, `delete from photos where ${IDS} and owner = ?2 and post is null returning size`, u.id)); return true; },
  async like(a, u, env) {
    const db = env.DB, id = key(a.id), r = await db.batch([db.prepare(BUMP), a.on
      ? db.prepare('insert or ignore into likes (user_id, post_id) select ?, id from posts where id = ?').bind(u.id, id)
      : db.prepare('delete from likes where user_id = ? and post_id = ?').bind(u.id, id), db.prepare(COUNT_LIKES).bind(id)]);
    if (!r[2].results.length) throw new Fail('NOT_FOUND', 404); return r[2].results[0].likes;
  },
  async keep(a, u, env) {
    await (a.on ? env.DB.prepare('insert or ignore into saves (user_id, post_id) select ?, id from posts where id = ?') : env.DB.prepare('delete from saves where user_id = ? and post_id = ?')).bind(u.id, key(a.id)).run(); return true;
  },
  async review(a, u, env) {
    const db = env.DB, id = key(a.id), rating = whole(a.rating, 1, 5), body = line(a.body, 200), p = await db.prepare('select author_id from posts where id = ?').bind(id).first();
    if (!p) throw new Fail('NOT_FOUND', 404); if (p.author_id === u.id) throw new Fail('OWN_POST', 403);
    await db.batch([db.prepare(BUMP), db.prepare('insert into reviews (id, post_id, author_id, anonymous, rating, body, created_at) values (?, ?, ?, ?, ?, ?, ?) on conflict (post_id, author_id) do update set anonymous = excluded.anonymous, rating = excluded.rating, body = excluded.body, created_at = excluded.created_at').bind(crypto.randomUUID(), id, u.id, +(a.anonymous === true), rating, body, now()), db.prepare(COUNT_REVIEWS).bind(id)]);
    return post(id, u, env);
  },
  async unreview(a, u, env) {
    const db = env.DB, id = key(a.id);
    await db.batch([db.prepare(BUMP), db.prepare('delete from reviews where post_id = ? and author_id = ?').bind(id, u.id), db.prepare(COUNT_REVIEWS).bind(id)]); return post(id, u, env);
  },
  /* 탈퇴: 이름표, 글과 사진, 평가, 좋아요가 모두 지워짐 */
  async leave(a, u, env) {
    const db = env.DB, go = s => db.prepare(s).bind(u.id);
    await db.batch([db.prepare(BUMP),
      go(`update posts set likes = (select count(*) from likes where post_id = posts.id and user_id <> ?1), rev = ${REV} where author_id <> ?1 and id in (select post_id from likes where user_id = ?1)`),
      go(`update posts set reviews = (select count(*) from reviews where post_id = posts.id and author_id <> ?1), rating_sum = (select coalesce(sum(rating), 0) from reviews where post_id = posts.id and author_id <> ?1), rev = ${REV} where author_id <> ?1 and id in (select post_id from reviews where author_id = ?1)`),
      go(`insert into gone (rev, id) select ${REV}, id from posts where author_id = ?1`), go('delete from users where id = ?1')]);
    await shrinkShards(env, await Promise.all(shards(env).map(async n => [n, (await photo(env, n, p => p.prepare('delete from photos where owner = ? returning size').bind(u.id).all())).results])));
    return true;
  },
};

export default {
  async fetch(req, env, ctx) {
    const path = new URL(req.url).pathname;
    try {
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...HEAD, 'access-control-allow-methods': 'GET, POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' } });
      if (req.method === 'GET' && path.startsWith('/photo/')) return await show(path.slice(7), env);
      if (req.method === 'GET' && path === '/') return reply({ ok: true, invite: (env.INVITE_CODE || '').length >= 6 });
      if (req.method !== 'POST') throw new Fail('NOT_FOUND', 404);
      if (path === '/photo') return await upload(req, env, ctx);
      const name = path.startsWith('/api/') ? path.slice(5) : '';
      if (!(+req.headers.get('content-length') < .3 * MB)) throw new Fail('TOO_BIG', 413);
      const a = await req.json().catch(() => null); if (!a || typeof a !== 'object') throw new Fail('BAD_INPUT');
      const out = Object.hasOwn(guest, name) ? await guest[name](a, env, req) : Object.hasOwn(api, name) ? await api[name](a, await member(env, ctx, a.t), env) : (() => { throw new Fail('NOT_FOUND', 404); })();
      return out instanceof Response ? out : reply(out);
    } catch (e) {
      if (e instanceof Fail) return reply({ error: e.code }, e.status);
      console.error(path, e.message);
      return /limit|exceeded|quota/i.test(e.message) ? reply({ error: 'DAY_OVER' }, 429) : reply({ error: 'SERVER' }, 500);
    }
  },
};
