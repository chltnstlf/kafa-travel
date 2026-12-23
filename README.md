# 비행운: 생도 여행 지도

`index.html`을 두 번 누르면 바로 열립니다. 지금은 **체험판**이라 글이 보는 기기에만 저장됩니다. 아래 순서대로 연결하면 모두가 같은 글을 봅니다.

| 파일 | 하는 일 |
| --- | --- |
| `index.html` | 입구. 항상 가장 새 버전(`v5/`)으로 보냄 |
| `config.js` | 사이트 이름, Supabase 주소와 키, 올릴 수 없는 지역 |
| `v5/` | 새 버전: 크리스마스 특박과 새해 화면, 테마별 보기, AI 추천, 산타 보라매 |
| `v4/` | 이전 버전: 랭킹 시상대, 사진마다 이야기, 사진 위치 확인, 비행운 루트와 KF-21. `v4/index.html`로 열림 |
| `v3/` | 이전 버전: 흰 바탕의 기본 화면과 새끼 보라매. `v3/index.html`로 열림 |
| `v2/` | 이전 디자인: 색연필 여행 스케치북. `v2/index.html`로 열림 |
| `v1/` | 첫 디자인: 종이 팝업. `v1/index.html`로 열림 |
| `supabase/schema.sql` | 글, 좋아요, 사진을 담을 저장소 설계도 |

코드는 GitHub, 글과 사진은 Supabase에 둡니다. 둘 다 무료로 시작할 수 있습니다. GitHub에는 웹에서 올린 사진을 받아 둘 곳이 없어서 나눴습니다.

## 1. Supabase 연결 (글과 사진)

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

`sb_secret_…` 키와 입장 코드는 `config.js`나 GitHub에 적지 마세요. 코드는 누구나 볼 수 있습니다.

## 2. 인터넷 주소 (GitHub Pages)

- 사이트: https://chltnstlf.github.io/kafa-travel/
- 코드: https://github.com/chltnstlf/kafa-travel (공개)
- 고친 파일을 저장소의 `main`에 올리면 1~2분 뒤 사이트에 반영됩니다.
- 저장소 이름을 바꾸면 주소도 바뀝니다. `index.html`의 `og:image` 주소를 함께 바꿔야 카톡 링크 그림이 뜹니다.

## 운영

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
- 테마는 글의 태그에 함께 저장돼서 Supabase 설계도는 그대로입니다.

## 사진 위치가 안 읽힐 때

| 상황 | 방법 |
| --- | --- |
| 카톡으로 받은 사진 | 위치가 지워져 있음. 찍은 휴대폰의 원본을 올리기 |
| 안드로이드 갤러리 | 위치를 빼고 넘기는 기종이 있음. ‘파일’ 앱에서 고르기 |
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

지도 [OpenFreeMap](https://openfreemap.org)과 [OpenStreetMap](https://www.openstreetmap.org/copyright), 장소 찾기 [Nominatim](https://nominatim.org)과 [Photon](https://photon.komoot.io), 글꼴 Pretendard(`v1`, `v2`는 Gaegu도 사용), 그림 Nano Banana 3(안티그래비티, 제미나이).
프로그램 MapLibre GL(BSD-3), exifr(MIT), heic-to(LGPL-3.0), supabase-js(MIT).
