-- 비행운 저장소 만들기
-- Supabase > SQL Editor 에 이 파일을 통째로 붙여 넣고 Run. 여러 번 실행해도 글은 지워지지 않습니다.
-- 표에는 아무도 직접 손댈 수 없고, 아래 함수로만 읽고 씁니다. 익명 글의 작성자는 함수 밖으로 나가지 않습니다.

create extension if not exists pgcrypto with schema extensions;
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- ───────────── 표 ─────────────
create table if not exists private.settings (
  id int primary key default 1 check (id = 1),
  invite_hash text not null
);

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  cohort smallint not null check (cohort between 1 and 199),
  squadron smallint not null check (squadron between 1 and 99),
  name text not null check (name ~ '^[가-힣A-Za-z]{2,12}$'),
  is_admin boolean not null default false,
  created_at timestamptz not null default now(),
  unique (cohort, name)
);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade,
  anonymous boolean not null default false,
  scope text not null check (scope in ('domestic', 'overseas')),
  category text not null check (category in ('food', 'cafe', 'sight', 'stay', 'route')),
  title text not null check (char_length(title) between 1 and 60),
  body text not null default '' check (char_length(body) <= 2000),
  rating smallint not null check (rating between 1 and 5),
  tags text[] not null default '{}' check (cardinality(tags) <= 8),
  region text not null default '' check (char_length(region) <= 40),
  area text not null default '' check (char_length(area) <= 80),
  address text not null default '' check (char_length(address) <= 200),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  geo text not null default 'pin' check (geo in ('pin', 'photo')),
  visited text check (visited ~ '^\d{4}-\d{2}$'),
  photos jsonb not null default '[]' check (jsonb_typeof(photos) = 'array' and jsonb_array_length(photos) <= 20),
  stops jsonb not null default '[]' check (jsonb_typeof(stops) = 'array' and jsonb_array_length(stops) <= 20),
  like_count int not null default 0,
  review_count int not null default 0,
  rating_sum int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists posts_recent on public.posts (created_at desc);
create index if not exists posts_author on public.posts (author_id);

create table if not exists public.likes (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index if not exists likes_user on public.likes (user_id);

create table if not exists public.saves (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index if not exists saves_user on public.saves (user_id);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  anonymous boolean not null default false,
  rating smallint not null check (rating between 1 and 5),
  body text not null default '' check (char_length(body) <= 200),
  created_at timestamptz not null default now(),
  unique (post_id, author_id)
);
create index if not exists reviews_author on public.reviews (author_id);

alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.likes enable row level security;
alter table public.saves enable row level security;
alter table public.reviews enable row level security;
revoke all on public.profiles, public.posts, public.likes, public.saves, public.reviews from anon, authenticated;

-- ───────────── 좋아요 수, 평가 수는 자동으로 셈 ─────────────
create or replace function private.count_like() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.posts set like_count = like_count + (case when tg_op = 'INSERT' then 1 else -1 end)
   where id = coalesce(new.post_id, old.post_id);
  return null;
end $$;
drop trigger if exists count_like on public.likes;
create trigger count_like after insert or delete on public.likes for each row execute function private.count_like();

create or replace function private.count_review() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.posts set
    review_count = review_count + (tg_op = 'INSERT')::int - (tg_op = 'DELETE')::int,
    rating_sum = rating_sum + coalesce(new.rating, 0) - coalesce(old.rating, 0)
   where id = coalesce(new.post_id, old.post_id);
  return null;
end $$;
drop trigger if exists count_review on public.reviews;
create trigger count_review after insert or update or delete on public.reviews for each row execute function private.count_review();

-- ───────────── 안에서만 쓰는 함수 ─────────────
create or replace function private.is_member() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid())
$$;
create or replace function private.is_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and is_admin)
$$;
create or replace function private.member() returns uuid language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_member() then raise exception 'NOT_MEMBER' using errcode = '42501'; end if;
  return auth.uid();
end $$;
create or replace function private.invite_ok(p_code text) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select invite_hash = extensions.crypt(coalesce(p_code, ''), invite_hash) from private.settings), false)
$$;
create or replace function private.label(p_user uuid, p_anonymous boolean) returns text language sql stable security definer set search_path = '' as $$
  select case when p_anonymous then null else cohort || '.' || squadron || '.' || name end from public.profiles where id = p_user
$$;

create or replace function private.post_json(p public.posts, u uuid, p_full boolean) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', p.id, 'scope', p.scope, 'category', p.category, 'title', p.title, 'rating', p.rating, 'tags', to_jsonb(p.tags),
    'body', case when p_full then p.body else left(p.body, 90) end,
    'region', p.region, 'area', p.area, 'address', p.address, 'lat', p.lat, 'lng', p.lng, 'geo', p.geo, 'visited', p.visited,
    'photos', case when p_full then p.photos else jsonb_path_query_array(p.photos, '$[0]') end,
    'photo_count', jsonb_array_length(p.photos),
    'stops', case when p_full then p.stops else (
      select coalesce(jsonb_agg(jsonb_build_object('lat', s -> 'lat', 'lng', s -> 'lng') order by i), '[]') from jsonb_array_elements(p.stops) with ordinality as t (s, i)) end,
    'anonymous', p.anonymous, 'author', private.label(p.author_id, p.anonymous),
    'mine', p.author_id = u, 'can_delete', p.author_id = u or private.is_admin(),
    'liked', exists (select 1 from public.likes where post_id = p.id and user_id = u),
    'saved', exists (select 1 from public.saves where post_id = p.id and user_id = u),
    'likes', p.like_count, 'reviews', p.review_count,
    'score', round((p.rating + p.rating_sum)::numeric / (1 + p.review_count), 1),
    'created_at', p.created_at)
$$;

-- ───────────── 웹이 부르는 함수 ─────────────
create or replace function public.check_invite(p_code text) returns boolean language sql stable security definer set search_path = '' as $$
  select private.invite_ok(p_code)
$$;

create or replace function public.me() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('cohort', cohort, 'squadron', squadron, 'name', name, 'admin', is_admin) from public.profiles where id = auth.uid()
$$;

create or replace function public.register(p_code text, p_cohort int, p_squadron int, p_name text) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'NOT_MEMBER' using errcode = '42501'; end if;
  if not private.invite_ok(p_code) then raise exception 'BAD_INVITE'; end if;
  begin
    insert into public.profiles (id, cohort, squadron, name) values (auth.uid(), p_cohort, p_squadron, p_name);
  exception when unique_violation then raise exception 'NAME_TAKEN';
  end;
  return public.me();
end $$;

create or replace function public.set_squadron(p_squadron int) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set squadron = p_squadron where id = private.member();
  return public.me();
end $$;

create or replace function public.feed() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := private.member();
begin
  return (select coalesce(jsonb_agg(private.post_json(p, u, false) order by p.created_at desc), '[]')
            from (select * from public.posts order by created_at desc limit 2000) p);
end $$;

create or replace function public.get_post(p_id uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := private.member(); r jsonb;
begin
  select private.post_json(p, u, true) || jsonb_build_object('review_list', (
      select coalesce(jsonb_agg(jsonb_build_object('id', v.id, 'rating', v.rating, 'body', v.body, 'anonymous', v.anonymous,
               'author', private.label(v.author_id, v.anonymous), 'mine', v.author_id = u, 'created_at', v.created_at) order by v.created_at desc), '[]')
        from public.reviews v where v.post_id = p.id))
    into r from public.posts p where p.id = p_id;
  if r is null then raise exception 'NOT_FOUND'; end if;
  return r;
end $$;

create or replace function public.save_post(p_id uuid, p jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := private.member(); k uuid; v_photos jsonb; v_stops jsonb; v_tags text[];
begin
  if p_id is null and (select count(*) from public.posts where author_id = u and created_at > now() - interval '1 day') >= 40 then raise exception 'TOO_MANY'; end if;

  select coalesce(jsonb_agg(jsonb_build_object('full', x ->> 'full', 'thumb', x ->> 'thumb', 'w', (x ->> 'w')::int, 'h', (x ->> 'h')::int,
           'text', left(btrim(coalesce(x ->> 'text', '')), 500), 'stop', (x ->> 'stop')::int) order by i), '[]') into v_photos
    from jsonb_array_elements(coalesce(p -> 'photos', '[]')) with ordinality as t (x, i)
   where x ->> 'full' ~ '^[0-9a-f-]{36}/[a-z0-9]{1,12}\.(webp|jpg)$' and x ->> 'thumb' ~ '^[0-9a-f-]{36}/[a-z0-9]{1,12}\.(webp|jpg)$';
  select coalesce(jsonb_agg(jsonb_build_object('name', left(x ->> 'name', 60), 'address', left(coalesce(x ->> 'address', ''), 200), 'memo', left(coalesce(x ->> 'memo', ''), 300),
           'time', substring(x ->> 'time' from '^\d{2}:\d{2}$'), 'photo', (x ->> 'photo')::int, 'lat', (x ->> 'lat')::float8, 'lng', (x ->> 'lng')::float8) order by i), '[]') into v_stops
    from jsonb_array_elements(coalesce(p -> 'stops', '[]')) with ordinality as t (x, i);
  select coalesce(array_agg(left(x, 20)), '{}') into v_tags from jsonb_array_elements_text(coalesce(p -> 'tags', '[]')) as t (x);
  if p ->> 'category' = 'route' and jsonb_array_length(v_stops) < 2 then raise exception 'NEED_STOPS'; end if;

  if p_id is null then
    insert into public.posts (author_id, anonymous, scope, category, title, body, rating, tags, region, area, address, lat, lng, geo, visited, photos, stops)
    values (u, coalesce((p ->> 'anonymous')::boolean, false), p ->> 'scope', p ->> 'category', btrim(p ->> 'title'), btrim(coalesce(p ->> 'body', '')), (p ->> 'rating')::int, v_tags,
            coalesce(p ->> 'region', ''), coalesce(p ->> 'area', ''), coalesce(p ->> 'address', ''), (p ->> 'lat')::float8, (p ->> 'lng')::float8, coalesce(p ->> 'geo', 'pin'), nullif(p ->> 'visited', ''), v_photos, v_stops)
    returning id into k;
  else
    update public.posts set anonymous = coalesce((p ->> 'anonymous')::boolean, false), scope = p ->> 'scope', category = p ->> 'category', title = btrim(p ->> 'title'), body = btrim(coalesce(p ->> 'body', '')),
           rating = (p ->> 'rating')::int, tags = v_tags, region = coalesce(p ->> 'region', ''), area = coalesce(p ->> 'area', ''), address = coalesce(p ->> 'address', ''),
           lat = (p ->> 'lat')::float8, lng = (p ->> 'lng')::float8, geo = coalesce(p ->> 'geo', 'pin'), visited = nullif(p ->> 'visited', ''), photos = v_photos, stops = v_stops, updated_at = now()
     where id = p_id and author_id = u returning id into k;
    if k is null then raise exception 'NOT_YOURS'; end if;
  end if;
  return public.get_post(k);
end $$;

create or replace function public.delete_post(p_id uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := private.member(); r jsonb;
begin
  delete from public.posts where id = p_id and (author_id = u or private.is_admin()) returning photos into r;
  if r is null then raise exception 'NOT_YOURS'; end if;
  return r;
end $$;

create or replace function public.set_like(p_id uuid, p_on boolean) returns int language plpgsql security definer set search_path = '' as $$
declare u uuid := private.member();
begin
  if p_on then insert into public.likes (post_id, user_id) select id, u from public.posts where id = p_id on conflict do nothing;
  else delete from public.likes where post_id = p_id and user_id = u; end if;
  return (select like_count from public.posts where id = p_id);
end $$;

create or replace function public.set_save(p_id uuid, p_on boolean) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := private.member();
begin
  if p_on then insert into public.saves (post_id, user_id) select id, u from public.posts where id = p_id on conflict do nothing;
  else delete from public.saves where post_id = p_id and user_id = u; end if;
end $$;

create or replace function public.save_review(p_id uuid, p_rating int, p_body text, p_anonymous boolean) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := private.member();
begin
  if exists (select 1 from public.posts where id = p_id and author_id = u) then raise exception 'OWN_POST'; end if;
  insert into public.reviews (post_id, author_id, rating, body, anonymous) values (p_id, u, p_rating, btrim(coalesce(p_body, '')), coalesce(p_anonymous, false))
  on conflict (post_id, author_id) do update set rating = excluded.rating, body = excluded.body, anonymous = excluded.anonymous, created_at = now();
  return public.get_post(p_id);
end $$;

create or replace function public.delete_review(p_id uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  delete from public.reviews where post_id = p_id and author_id = private.member();
  return public.get_post(p_id);
end $$;

-- 탈퇴: 이름표, 글, 평가, 좋아요가 모두 지워짐. 지울 사진 목록을 돌려줌
create or replace function public.leave() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := private.member(); r jsonb;
begin
  select coalesce(jsonb_agg(x), '[]') into r from public.posts p, jsonb_array_elements(p.photos) x where p.author_id = u;
  delete from auth.users where id = u;
  return r;
end $$;

-- ───────────── 누가 부를 수 있나 ─────────────
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_member(), private.is_admin() to authenticated;
do $$
declare f text;
begin
  foreach f in array array['me()', 'register(text,int,int,text)', 'set_squadron(int)', 'feed()', 'get_post(uuid)', 'save_post(uuid,jsonb)', 'delete_post(uuid)', 'set_like(uuid,boolean)', 'set_save(uuid,boolean)', 'save_review(uuid,int,text,boolean)', 'delete_review(uuid)', 'leave()'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
revoke execute on function public.check_invite(text) from public;
grant execute on function public.check_invite(text) to anon, authenticated;

-- ───────────── 사진 보관함 ─────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 3145728, array['image/webp', 'image/jpeg'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "photos: 회원만 올리기" on storage.objects;
create policy "photos: 회원만 올리기" on storage.objects for insert to authenticated with check (bucket_id = 'photos' and (select private.is_member()));
drop policy if exists "photos: 내 것만 찾기" on storage.objects;
create policy "photos: 내 것만 찾기" on storage.objects for select to authenticated using (bucket_id = 'photos' and (owner_id = (select auth.uid()::text) or (select private.is_admin())));
drop policy if exists "photos: 내 것만 지우기" on storage.objects;
create policy "photos: 내 것만 지우기" on storage.objects for delete to authenticated using (bucket_id = 'photos' and (owner_id = (select auth.uid()::text) or (select private.is_admin())));

-- ───────────── 운영자가 SQL Editor 에서 쓰는 명령 ─────────────
-- 입장 코드 정하기/바꾸기 :  select private.set_invite('여섯글자이상');
create or replace function private.set_invite(p_code text) returns text language plpgsql security definer set search_path = '' as $$
begin
  if char_length(p_code) < 6 then raise exception '입장 코드는 6자 이상이어야 합니다'; end if;
  insert into private.settings (id, invite_hash) values (1, extensions.crypt(p_code, extensions.gen_salt('bf', 8)))
  on conflict (id) do update set invite_hash = excluded.invite_hash;
  return '입장 코드를 바꿨습니다';
end $$;
-- 비밀번호 잊은 생도 :  select private.reset_password(77, '홍길동', '임시비밀번호');
create or replace function private.reset_password(p_cohort int, p_name text, p_new text) returns text language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if char_length(p_new) < 6 then raise exception '비밀번호는 6자 이상이어야 합니다'; end if;
  update auth.users set encrypted_password = extensions.crypt(p_new, extensions.gen_salt('bf'))
   where id = (select id from public.profiles where cohort = p_cohort and name = p_name);
  get diagnostics n = row_count;
  return case when n = 1 then '바꿨습니다' else '그런 이름표가 없습니다' end;
end $$;
revoke execute on function private.set_invite(text), private.reset_password(int, text, text) from public, anon, authenticated;

notify pgrst, 'reload schema';
