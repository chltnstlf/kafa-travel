# 비행운: 생도 여행 지도

`index.html`을 두 번 누르면 바로 열립니다. 지금은 **체험판**이라 글이 보는 기기에만 저장됩니다. 아래 순서대로 연결하면 모두가 같은 글을 봅니다.

| 파일 | 하는 일 |
| --- | --- |
| `index.html` | 입구. 항상 가장 새 버전(`v5/`)으로 보냄 |
| `config.js` | 사이트 이름, 저장소 주소, 올릴 수 없는 지역 |
| `v5/` | 새 버전: 크리스마스 특박과 새해 화면, 테마별 보기, AI 추천, 산타 보라매 |
| `v4/` | 이전 버전: 랭킹 시상대, 사진마다 이야기, 사진 위치 확인, 비행운 루트와 KF-21. `v4/index.html`로 열림 |
| `v3/` | 이전 버전: 흰 바탕의 기본 화면과 새끼 보라매. `v3/index.html`로 열림 |
| `v2/` | 이전 디자인: 색연필 여행 스케치북. `v2/index.html`로 열림 |
| `v1/` | 첫 디자인: 종이 팝업. `v1/index.html`로 열림 |
| `cloudflare/` | 저장소 후보 1: Cloudflare 서버(`worker.js`)와 올리기 설정(`wrangler.jsonc`) |
| `supabase/schema.sql` | 저장소 후보 2: Supabase 설계도 |

코드는 GitHub, 글과 사진은 Cloudflare나 Supabase 중 한 곳에 둡니다. GitHub에는 웹에서 올린 사진을 받아 둘 곳이 없어서 나눴습니다.

2026년 12월 23일에 학교 와이파이에서는 `supabase.co`가 열리지 않았고 `workers.dev`는 열렸습니다. `config.js`에 둘 다 적으면 Cloudflare를 씁니다.

## 1-가. Cloudflare 연결 (글과 사진)

1. [dash.cloudflare.com](https://dash.cloudflare.com)에서 가입합니다. 무료 요금제에 카드는 필요 없습니다.
2. 이 폴더의 `cloudflare`에서 `npx wrangler login`으로 로그인하고 `npx wrangler deploy`로 올립니다. 저장소 9개(글 1개, 사진 8개)와 표는 저절로 만들어집니다.
3. Cloudflare 화면의 **Workers & Pages → kafa-travel → Settings → Variables and Secrets**에서 종류 **Secret**, 이름 `INVITE_CODE`로 입장 코드를 6자 이상 넣습니다. 바꿀 때도 여기서 바꿉니다.
4. 올릴 때 나온 `https://….workers.dev` 주소를 `config.js`의 `cloudUrl`에 넣습니다.

생도에게는 코드 대신 **초대 링크**를 보냅니다. `사이트 주소/#/in/코드` 모양이고, 누르면 코드가 저절로 들어가서 코드 칸이 보이지 않습니다. 링크를 받은 사람은 기수, 중대, 이름만 적으면 들어오고 비밀번호는 없습니다. 그래서 링크를 가진 사람은 다른 생도의 이름표로도 들어갈 수 있습니다. 링크 없이는 들어올 수 없습니다. 링크가 밖으로 나갔으면 `INVITE_CODE`를 바꾸고 새 링크를 보냅니다. 이미 가입한 생도는 그대로 쓸 수 있습니다.

지도는 국내 글이 네이버 지도, 해외 글이 구글 지도로 이어집니다(`v5/js/geo.js`). 국내 길찾기는 휴대폰에서는 네이버 지도 앱, 컴퓨터에서는 카카오맵으로 열립니다. 사이트 안에 네이버 지도를 직접 띄우려면 네이버 클라우드의 Maps 키가 필요하고, 아직 넣지 않았습니다.

안드로이드에서 사이트를 홈 화면에 설치하면 갤러리의 **공유 → 비행운**으로 사진을 바로 보낼 수 있습니다. 받는 일은 `sw.js`가 하고, 버전 폴더와 상관없이 하나만 씁니다. 새 버전 폴더를 만들 때는 `manifest.webmanifest`의 `share_target`을 그대로 옮기면 됩니다. 네이버 지도와 구글 지도에서도 같은 방법으로 고른 장소를 보낼 수 있습니다. 전에 설치한 앱에는 크롬이 며칠 안에 저절로 반영하고, 지웠다가 다시 설치하면 바로 됩니다.

## 장소 찾기

| 차례 | 무엇 | 어디에 |
|---|---|---|
| 1 | 생도가 올린 곳 | 사이트 안 |
| 2 | 가게와 명소 28만 곳 | `v5/places/` (작은 조각으로 나눠 두고 찾을 때 필요한 것만 받음) |
| 3 | 열린 지도 | Photon(적는 동안), Nominatim(**찾기**를 눌렀을 때). 둘 다 여럿이 쓰는 무료 서버라 1, 2에 없을 때만 물음 |
| 4 | 네이버 지도, 구글 지도에서 고른 곳 | 공유하거나 링크를 붙여넣음. 짧은 링크는 `worker.js`의 `link`가 풀어 줌 |

2026년 12월 24일에 잰 것: 유명한 곳과 주소 30개를 찾았을 때 첫 결과가 맞은 것이 22개에서 27개로 늘었습니다(**찾기**를 눌렀을 때. 적는 동안 바로 뜨는 것은 24개). 청주, 대전, 강릉의 OpenStreetMap 가게 899곳 가운데 31%가 우리 자료에 있고, 자리 차이는 절반이 12m 안입니다. 없는 가게는 4번으로 가져오면 됩니다.

카카오, 네이버, 구글의 검색 서비스는 쓰지 않습니다. 받은 이름과 좌표를 글에 저장해 두는 것을 막거나 기간을 정해 두었기 때문입니다.

가게 자료는 달마다 새로 나옵니다. 고치려면 `pip install duckdb` 다음에 `python tools/places.py 2026-12-16.0`처럼 새 날짜를 넣어 돌립니다. 경복궁이나 해운대처럼 누구나 아는 곳은 `v5/places/famous.txt`에 따로 두어 같은 이름의 식당보다 먼저 나옵니다. 더 넣으려면 `tools/famous.py`의 이름에 적고 돌립니다.

2026년 12월 23일에 1~4번을 마쳤습니다. 서버 주소는 `https://kafa-travel.cf-local.workers.dev`이고, 열었을 때 `"invite":true`가 보이면 입장 코드까지 들어간 것입니다. 저장소가 서울에 있어서 서버도 서울 가까이에서 돌게 했습니다.

- 무료 한도: 글 500MB, 사진 약 3.5GB(500MB까지인 저장소 8개를 440MB씩 사용), 요청 하루 10만 번. 넘으면 다음 날 아침 9시까지 멈추고 요금은 나오지 않습니다. [글과 사진 한도](https://developers.cloudflare.com/d1/platform/limits/), [요청 한도](https://developers.cloudflare.com/workers/platform/limits/)
- 7일 안의 시점으로 되돌릴 수 있습니다(Time Travel).
- 사진은 주소를 아는 사람이면 로그인 없이 열립니다. 주소는 짐작할 수 없게 만들어집니다.

운영 명령은 Cloudflare의 **Storage & Databases → D1 → kafa-travel → Console**에서 실행합니다.

```sql
-- 관리자 지정 (모든 글을 지울 수 있음. 이 이름표만 비밀번호를 물음)
-- pw 를 비우면 다음에 그 이름표로 들어간 사람이 새 비밀번호를 정하게 되니, 실행한 뒤 바로 들어가서 정할 것
update users set admin = 1, pw = '' where cohort = 77 and name = '홍길동';

-- 신고가 들어온 익명 글의 작성자. 글 주소 맨 뒤가 글 번호
select who from posts where id = '글 번호';
```

## 1-나. Supabase 연결 (글과 사진)

1. [supabase.com](https://supabase.com)에서 가입하고 **New project**. 지역은 **Seoul**.
2. 왼쪽 **SQL Editor**에 `supabase/schema.sql` 내용을 전부 붙여 넣고 **Run**.
3. 같은 자리에서 입장 코드를 정합니다. 이 코드를 아는 생도만 가입할 수 있습니다.
   ```sql
   select private.set_invite('여섯글자이상');
   ```
4. **Authentication → Sign In / Providers → Email**에서 **Confirm email**을 끄고 저장. 이메일 대신 기수와 이름으로 로그인해서 확인 메일을 받을 수 없습니다.
5. `config.js`에 두 값을 넣습니다.
   - `supabaseUrl`: 프로젝트 주소. 화면 위쪽 **Connect**에 있는 `https://….supabase.co`
   - `supabaseKey`: **Settings → API Keys**의 `sb_publishable_…`
6. `index.html`을 열어 이름표를 만들어 봅니다. 들어가지면 끝.

`sb_secret_…` 키, 입장 코드, 초대 링크는 `config.js`나 GitHub에 적지 마세요. 코드는 누구나 볼 수 있습니다.

## 2. 인터넷 주소 (GitHub Pages)

- 사이트: https://chltnstlf.github.io/kafa-travel/
- 코드: https://github.com/chltnstlf/kafa-travel (공개)
- 고친 파일을 저장소의 `main`에 올리면 1~2분 뒤 사이트에 반영됩니다.
- 저장소 이름을 바꾸면 주소도 바뀝니다. `index.html`의 `og:image` 주소를 함께 바꿔야 카톡 링크 그림이 뜹니다.

## 운영 (Supabase)

SQL Editor에서 실행합니다.

```sql
-- 입장 코드 바꾸기
select private.set_invite('새여섯글자이상');

-- 비밀번호 잊은 생도 (새 비밀번호는 6자 이상)
select private.reset_password(77, '홍길동', '임시비밀번호');

-- 운영자 지정 (모든 글을 지울 수 있음)
update public.profiles set is_admin = true where cohort = 77 and name = '홍길동';

-- 신고가 들어온 익명 글의 작성자. 글 주소 맨 뒤가 글 번호
select u.cohort, u.squadron, u.name
from public.posts p join public.profiles u on u.id = p.author_id
where p.id = '글 번호';
```

- 무료 한도: 글 500MB, 사진 1GB(시험 사진 기준 안드로이드 한 장 약 60KB, 아이폰 약 115KB. 복잡한 사진까지 넉넉히 잡아 4천 장쯤), 한 달 전송량 5GB. [요금표](https://supabase.com/pricing)
- 일주일 동안 아무도 안 쓰면 저장소가 멈춥니다. Supabase 화면에서 **Restore**를 누르면 다시 켜집니다.

## 특박 화면과 AI 추천

- 생도가 올린 글이 먼저 나오고, AI가 찾아본 곳은 `AI 추천` 표시를 달고 아래에 따로 나옵니다. AI 추천은 랭킹에 들어가지 않습니다.
- 날짜와 제목은 `v5/js/util.js`의 `App.SEASONS`에 있습니다. 마지막 날이 지나면 화면에서 저절로 빠집니다. 다음 특박 때는 여기에 한 줄을 더 넣으면 됩니다.
- AI 추천은 `v5/js/picks.js`에 있습니다. 2026년 12월 23일에 확인한 내용이라 그 뒤에 바뀐 시간과 요금은 반영되지 않습니다. 여는 기간이 지난 곳은 저절로 사라집니다.
- 테마는 글의 태그에 함께 저장돼서 저장소 설계도는 그대로입니다.
- `*대방어*`처럼 별을 붙여 강조하는 테마는 `v5/js/util.js`의 `App.HOT`에서 정합니다. 사진 오른쪽 위의 회 한 점과 지나가는 방어는 이 테마에만 나옵니다.

## 사진 위치가 안 읽힐 때

| 상황 | 방법 |
| --- | --- |
| 카톡으로 받은 사진 | 위치가 지워져 있음. 찍은 휴대폰의 원본을 올리기 |
| 안드로이드 사진첩, 갤러리 공유 | 안드로이드가 위치를 지우고 넘김(크롬에 위치 읽기 권한이 없음). 글쓰기의 **사진 고르기**는 원본을 주는 ‘파일’ 창을 엶 |
| 안드로이드 구글 포토 | 마찬가지로 지워짐. 글쓰기에서 **카메라 폴더 연결하기**를 눌러 DCIM 폴더를 한 번 골라 두면(크롬만) 같은 시각의 원본을 찾아 위치를 읽음. 폴더 안의 사진은 휴대폰 밖으로 나가지 않음 |
| 원본인데도 없음 | 찍을 때 카메라의 ‘위치 태그’가 꺼져 있던 사진. 카메라 설정에서 켜면 다음 사진부터 담김 |
| 아이폰 | 사진 고르는 화면의 **옵션**에서 위치 켜기 |
| 카톡 안에서 연 화면 | 브라우저로 열기 |

사진 속 위치와 기기 정보는 올리기 전에 지워집니다. 글에는 지도 핀 좌표만 남습니다.

## 새 버전 만들기

`v5` 폴더를 복사해 `v6`으로 고친 다음, 입구 `index.html`의 `v5/`를 모두 `v6/`로 바꿉니다.

## 알아 둘 점

- 공군사관학교 반경 1.6km와 지도에 군 시설로 표시된 곳은 올릴 수 없습니다. `config.js`의 `blockedAreas`에 지역을 더 넣을 수 있습니다.
- 실명과 외박 장소가 모이는 곳입니다. 배포하기 전에 학교 보안 규정을 확인하세요.
- 다른 생도에게는 익명 글의 이름이 보이지 않습니다. 운영자는 위 명령으로 볼 수 있습니다.

## 가져다 쓴 것

지도 [OpenFreeMap](https://openfreemap.org)과 [OpenStreetMap](https://www.openstreetmap.org/copyright), 장소 찾기 [Nominatim](https://nominatim.org)과 [Photon](https://photon.komoot.io), 가게 자료 [Overture Maps](https://overturemaps.org)(조건은 `v5/places/LICENSE.txt`), 글꼴 Pretendard(`v1`, `v2`는 Gaegu도 사용), 그림 Nano Banana 3(안티그래비티, 제미나이).
프로그램 MapLibre GL(BSD-3), exifr(MIT), heic-to(LGPL-3.0), supabase-js(MIT).
