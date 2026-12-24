"""장소 자료 만들기: Overture Maps Places의 한국 부분 → v5/places/ (이름으로 찾는 조각 n/, 가까운 곳을 찾는 조각 g/)
쓰는 법: pip install duckdb, python tools/places.py 2026-12-16.0
한 달에 한 번 새 자료가 나옴. 숫자만 최신 것으로 바꾸면 됨: https://docs.overturemaps.org/release/latest/ """
import sys, os, re, json, math, shutil, collections, unicodedata
import duckdb
REL = sys.argv[1]; HAVE = sys.argv[2] if len(sys.argv) > 2 else None  # 이미 내려받은 파일이 있으면 그것을 씀
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'v5', 'places')
db = duckdb.connect()
if HAVE: src = f"'{HAVE}'"
else:
    for s in ("install httpfs", "load httpfs", "set s3_region='us-west-2'"): db.execute(s)
    src = f"""(select names.primary as name, basic_category as basic, confidence as conf, addresses[1].freeform as addr, addresses[1].locality as city, addresses[1].region as region, addresses[1].country as country, operating_status as status,
      (bbox.ymin + bbox.ymax) / 2 as lat, (bbox.xmin + bbox.xmax) / 2 as lng from read_parquet('s3://overturemaps-us-west-2/release/{REL}/theme=places/type=place/*') where bbox.xmin between 124.5 and 132 and bbox.ymin between 32.9 and 38.65)"""

KIND = {}
for k, names in dict(
    f='restaurant casual_eatery fast_food_restaurant bar food_court brewery lounge food_and_drink alcoholic_beverage_venue winery distillery food_truck_stand',
    c='cafe coffee_shop non_alcoholic_beverage_venue smoothie_juice_bar',
    h='hotel lodging campground bed_and_breakfast resort private_lodging inn rv_park',
    s='museum art_gallery amusement_park theatre_venue zoo aquarium arts_and_entertainment stadium_arena movie_theater performing_arts_venue planetarium science_attraction street_art sculpture_statue arts_and_crafts_space historic_site buddhist_place_of_worship religious_landmark cultural_center monument lighthouse castle memorial_site fort park national_park recreational_trail_or_path swimming_pool sports_and_recreation skating_rink dog_park public_plaza public_fountain geographic_entities mountain beach bridge river lake garden nature_reserve marina hot_springs pier waterfall forest land_feature island valley canal',
    m='shopping_mall department_store farmers_market shopping books_music_and_video_store food_and_beverage_store flowers_and_gifts_store specialty_store arts_crafts_and_hobby_store',
    t='train_station airport').items():
    for n in names.split(): KIND[n] = k

SIDO = {'서울': '서울', '부산': '부산', '대구': '대구', '인천': '인천', '대전': '대전', '울산': '울산', '세종': '세종', '경기': '경기', '강원': '강원', '충북': '충북', '충남': '충남', '전북': '전북', '전남': '전남', '경북': '경북', '경남': '경남', '제주': '제주', '광주광역시': '광주', '충청북도': '충북', '충청남도': '충남', '전라북도': '전북', '전라남도': '전남', '경상북도': '경북', '경상남도': '경남', 'Seoul': '서울', 'Busan': '부산', 'Daegu': '대구', 'Incheon': '인천', 'Daejeon': '대전', 'Ulsan': '울산'}
CODE = {'11': '서울', '26': '부산', '27': '대구', '28': '인천', '29': '광주', '30': '대전', '31': '울산', '50': '세종', '41': '경기', '42': '강원', '43': '충북', '44': '충남', '45': '전북', '46': '전남', '47': '경북', '48': '경남', '49': '제주'}
METRO = {'서울', '부산', '대구', '인천', '광주', '대전', '울산'}
def where(addr, city, region):
    sido = CODE.get((region or '')[3:]) if (region or '').startswith('KR-') else None; si = gu = None
    for w in re.split(r'[\s,]+', f'{region or ""} {city or ""} {addr or ""}'):
        s = SIDO.get(w) or SIDO.get(re.sub(r'(특별자치도|특별자치시|특별시|광역시|도|시)$', '', w))
        if s and not sido and (len(w) > 2 or w in SIDO): sido = s
        elif re.fullmatch(r'[가-힣]{2,4}[시군]', w) and not s: si = si or w
        elif re.fullmatch(r'[가-힣]{1,4}구', w): gu = gu or w
    return sido, si, gu

ARMY = re.compile(r'(부대|사단|비행단|사령부|여단|훈련소|군수|유격장|예비군|해병대|공군|육군|해군|군인|기무|탄약|레이더|방공)')
def tidy(n):
    n = unicodedata.normalize('NFC', n); n = re.sub(r'[\U0001F000-\U0001FFFF\u2600-\u27BF\uFE0F\u200b-\u200f"“”]', '', n); n = re.split(r'\s*[_|/]\s*|\s{2,}|\s+[-–:]\s+', n.strip())[0]
    n = re.sub(r'\(?\b0\d{1,2}\)?[-. ]?\d{3,4}[-. ]\d{4}\b', ' ', n); n = re.sub(r'\s*[\(\[（【][^)\]）】]*[\)\]）】]?', ' ', n); n = re.sub(r'\s*[\u4e00-\u9fff\u3040-\u30ff]+\s*', ' ', n) if re.search('[가-힣]', n) else n
    return re.sub(r'\s+', ' ', n).strip(' .,-·&')
norm = lambda s: re.sub(r'[^0-9a-z가-힣]', '', s.lower())

rows = []; votes = collections.defaultdict(collections.Counter); cell = lambda la, lo: (int(la / .01), int(lo / .0125)); tie = collections.defaultdict(collections.Counter)
for name, basic, conf, addr, city, region, status, la, lo in db.execute(f"select name, basic, conf, addr, city, region, status, lat, lng from {src} where country = 'KR'").fetchall():
    w = where(addr, city, region)
    for i, x in enumerate(w):
        if x: votes[cell(la, lo)][(i, x)] += 1
    if w[2] and w[0]: tie[w[2]][(w[0], w[1] if w[0] not in METRO else None)] += 1
    k = KIND.get(basic) or ('s' if basic is None and conf >= .7 else None)
    if not k or not name or conf < .5 or (status or 'open') != 'open': continue
    n = tidy(name)
    if not (2 <= len(n) <= 34) or not re.search(r'[가-힣A-Za-z]', n) or (k not in 'fc' and ARMY.search(n)): continue
    rows.append((n, k, conf, la, lo, w, addr))
# 구 이름만 보고도 어느 도시인지 아는 것(상당구 → 충북 청주)은 그 표를 보태 줌
own = {}
for g, t in tie.items():
    (best, n), full = t.most_common(1)[0], sum(t.values())
    if n > .8 * full and full > 20: own[g] = max(((k, v) for k, v in t.items() if k[0] == best[0] and (k[1] or best[0] in METRO)), key=lambda x: x[1], default=(best, 0))[0]
for c, t in votes.items():
    for (i, x), v in list(t.items()):
        if i == 2 and x in own:
            t[(0, own[x][0])] += v
            if own[x][1]: t[(1, own[x][1])] += v
around = {}
def area(c):
    if c not in around:
        t = collections.Counter()
        for a in range(-1, 2):
            for b in range(-1, 2):
                for x, v in votes.get((c[0] + a, c[1] + b), {}).items(): t[x] += v * (4 if not a and not b else 1)
        by = [sorted(((v, x) for (i, x), v in t.items() if i == j), reverse=True) for j in range(3)]; around[c] = by
    return around[c]
short = lambda s: re.sub(r'(시|군)$', '', s) if len(s) > 2 else s
kept, far = {}, 0
for n, k, conf, la, lo, w, addr in sorted(rows, key=lambda r: -r[2]):
    by = area(cell(la, lo)); odd = lambda i: w[i] and by[i] and sum(v for v, x in by[i] if x == w[i]) < .06 * sum(v for v, _ in by[i])
    if odd(0) or (w[1] and odd(1)): far += 1; continue  # 적힌 주소와 좌표가 서로 다른 지역
    key, spot = norm(n), (round(la / .0012), round(lo / .0015))
    if len(key) < 2 or any((key, spot[0] + a, spot[1] + b) in kept for a in (-1, 0, 1) for b in (-1, 0, 1)): continue
    sido = by[0][0][1] if by[0] else ''; j = 2 if sido in METRO else 1; low = w[j] if w[j] and not odd(j) else by[j][0][1] if by[j] else ''
    kept[(key, *spot)] = (n, k, round(conf, 2), la, lo, ' '.join(x for x in (sido, short(low)) if x))
P = list(kept.values())

# 이름의 메아리: 3km 안에 그 이름이 들어간 다른 가게가 몇인지. 명소일수록 많음(성산일출봉 옆의 '성산일출봉 ○○식당')
keys = [norm(p[0]) for p in P]; exact = collections.Counter(keys); inside = collections.defaultdict(list)
for i, key in enumerate(keys):
    for part in {key[a:b] for a in range(len(key) - 2) for b in range(a + 3, len(key) + 1)}:
        if 0 < exact[part] <= 25: inside[part].append(i)
def echo(i):
    n, k, conf, la, lo, a = P[i]; key = keys[i]
    if len(key) < 3 or exact[key] > 25: return 0, False
    near = sum(1 for m in inside[key] if m != i and abs(P[m][3] - la) < .027 and abs(P[m][4] - lo) < .034)
    if near or len(key) < 4 or exact[key] > 2: return near, False
    # 둘레에는 메아리가 없고 다른 한곳에 몰려 있으면, 명소는 좌표가 틀린 것이고 가게는 이름만 빌린 것(서울의 '자갈치시장' 식당)
    spots = collections.Counter((round(P[m][3] / .05), round(P[m][4] / .06)) for m in inside[key] if m != i)
    top = spots.most_common(1)[0][1] if spots else 0
    return -1 if top >= 2 else 0, top >= 3 and k in 'smt'
E = [echo(i) for i in range(len(P))]; print('이름만 같고 자리가 틀린 명소', [P[i][0] for i, e in enumerate(E) if e[1]][:12], sum(e[1] for e in E))
P = [(*p, 'x' if e[0] < 0 else min(9, round(2 * math.log2(1 + e[0])))) for p, e in zip(P, E) if not e[1]]; print('남긴 곳', len(P), '좌표가 이상해 뺀 곳', far, collections.Counter(p[1] for p in P))

def buckets(s):  # v5/js/places.js 의 slot() 과 같은 셈
    return (ord(s[0]) * 31 + ord(s[1])) % 1024
name, geo = collections.defaultdict(set), collections.defaultdict(list)
for n, k, conf, la, lo, a, e in P:
    y, x = round((la - 32) * 1e5), round((lo - 124) * 1e5); line = f'{n}\t{k}{round(conf * 9)}{e}\t{y}\t{x}\t{a}'
    for w in {norm(n), *(norm(t) for t in re.split(r'[\s·&,]+', n))}:
        if len(w) > 1: name[buckets(w)].add(line)
    geo[(int((la - 32) * 20), int((lo - 124) * 20))].append(f'{n}\t{k}{round(conf * 9)}{e}\t{y}\t{x}')
for d in ('n', 'g'): shutil.rmtree(os.path.join(OUT, d), ignore_errors=True); os.makedirs(os.path.join(OUT, d))
for d, m in (('n', {str(b): sorted(name.get(b, ())) for b in range(1024)}), ('g', {f'{a}_{b}': sorted(v) for (a, b), v in geo.items()})):
    size = [len('\n'.join(v).encode()) for v in m.values()]; print(d, len(m), '조각', sum(size) // 1000, 'KB, 가장 큰 것', max(size) // 1000, 'KB')
    for f, v in m.items(): open(os.path.join(OUT, d, f + '.txt'), 'w', encoding='utf-8', newline='\n').write('\n'.join(v))
towns = collections.Counter(t for p in P for t in p[5].split(' ')[:1] + ([p[5].split(' ')[1]] if ' ' in p[5] and not p[5].endswith('구') else []))
json.dump({'release': REL, 'places': len(P), 'towns': sorted(t for t, n in towns.items() if n > 15), 'tiles': sorted(f'{a}_{b}' for a, b in geo)}, open(os.path.join(OUT, 'index.json'), 'w', encoding='utf-8'), separators=(',', ':'), ensure_ascii=False)
