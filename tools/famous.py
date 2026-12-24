"""누구나 아는 명소의 자리를 v5/places/famous.txt 로 만들기.
가게 자료에는 덕수궁이나 성산일출봉이 빠져 있고 같은 이름의 식당만 있는 일이 있어서 따로 둠.
이름은 아래에 적고, 자리는 OpenStreetMap(Nominatim)에 1초에 하나씩 물어서 받음(모두 새로 받으면 10분쯤).
가게 자료에서 이미 맨 앞에 바르게 나오는 곳(설악산, 전주한옥마을)이나 여기서 못 찾는 곳은 적지 않음.
  python -X utf8 tools/famous.py            파일에 없는 것만 받아 채우기(모두 새로 받으려면 famous.txt 를 지우고)
  python -X utf8 tools/famous.py 이름 …     적은 것만 받아 화면에 보여 주기
한 줄: 이름[=물어볼 말][/다른 이름…](띄어쓰기는 _)   시도가 다르거나 못 찾으면 빼고 알려 줌 """
import json, os, sys, time, urllib.parse, urllib.request
NAMES = {
 '서울': '경복궁 창덕궁 창경궁 덕수궁 종묘 남산서울타워=N서울타워/남산타워/서울타워/N서울타워 롯데월드 롯데월드타워 북촌한옥마을 광화문광장 동대문디자인플라자/DDP 국립중앙박물관 전쟁기념관 서울숲 석촌호수 여의도한강공원/여의도공원한강 반포한강공원 뚝섬한강공원 광장시장 남대문시장 노량진수산시장 코엑스 봉은사 국립서울현충원 하늘공원 익선동 망원시장',
 '경기': '북한산 에버랜드 수원화성=화성행궁 한국민속촌 두물머리=양평_두물머리 남한산성 임진각 아침고요수목원 쁘띠프랑스 서울대공원 서울랜드 광명동굴 제부도 광교호수공원 일산호수공원',
 '인천': '월미도 을왕리해수욕장/을왕리 소래포구 송도센트럴파크=센트럴파크_인천 인천국제공항/인천공항 마니산 전등사 강화도',
 '강원': '남이섬 울산바위 속초해수욕장/속초해변 속초관광수산시장/속초중앙시장 낙산사 낙산해수욕장/낙산해변 경포대 경포해수욕장=경포해변/경포해변 안목해변=안목해변/안목해수욕장/강릉커피거리 정동진=정동진역/정동진역 오죽헌 대관령양떼목장 월정사 용평리조트/용평스키장 휘닉스파크=휘닉스_평창/휘닉스평창 하이원리조트/하이원 비발디파크/홍천비발디파크 치악산 태백산=태백산_장군봉 오대산=오대산국립공원 하조대 주문진항/주문진 소양강댐 소금산출렁다리',
 '충북': '수암골 속리산 법주사 도담삼봉 고수동굴 충주호 의림지',
 '대전': '한밭수목원 계족산 국립중앙과학관 오월드 대전엑스포과학공원=엑스포과학공원 유성온천',
 '세종': '국립세종수목원 세종호수공원',
 '충남': '동학사 갑사 공산성 계룡산=계룡산국립공원 무령왕릉 부소산성 낙화암 궁남지 독립기념관 대천해수욕장 안면도 꽃지해수욕장/꽃지해변 만리포해수욕장/만리포 간월암 해미읍성',
 '전북': '경기전 내장산 덕유산=덕유산_향적봉 무주덕유산리조트/무주리조트 선유도 채석강 광한루원/광한루',
 '전남': '순천만습지=순천만/순천만 순천만국가정원 낙안읍성 오동도 향일암 돌산공원 보성녹차밭=대한다원/대한다원 죽녹원 월출산=영암_월출산 땅끝마을 목포해상케이블카 여수해상케이블카 유달산',
 '광주': '무등산=무등산국립공원 국립아시아문화전당',
 '부산': '해운대해수욕장/해운대 광안리해수욕장/광안리 광안대교 감천문화마을 태종대 자갈치시장/자갈치 국제시장 해동용궁사 송도해수욕장 흰여울문화마을 오륙도 송정해수욕장 다대포해수욕장/다대포 범어사 용두산공원 동백섬 부산시민공원',
 '경북': '팔공산=팔공산국립공원 불국사 석굴암 첨성대 동궁과월지/안압지 대릉원 황리단길 국립경주박물관 경주월드 양동마을 하회마을=안동_하회마을/안동하회마을 도산서원 월영교 부석사 소수서원 주왕산 죽도시장 호미곶=호미곶등대/호미곶해맞이광장 영일대해수욕장 울릉도 독도 문경새재',
 '대구': '서문시장 이월드 동성로 수성못 앞산공원 화본역',
 '울산': '대왕암공원 간절곶 태화강국가정원',
 '경남': '외도보타니아=외도/외도 바람의언덕 여좌천 경화역 남해독일마을=독일마을/독일마을 보리암 진주성 촉석루 해인사 최참판댁 통도사',
 '제주': '한라산 성산일출봉 우도 만장굴 섭지코지 협재해수욕장/협재 함덕해수욕장/함덕 이호테우해수욕장=이호테우해변/이호테우해변 천지연폭포 정방폭포 천제연폭포 사려니숲길 비자림 새별오름 용머리해안 산방산 카멜리아힐 쇠소깍 에코랜드 용두암 성읍민속마을 곽지해수욕장',
}
FULL = {'충북': '충청북도', '충남': '충청남도', '전북': '전북', '전남': '전라남도 전남광주', '경북': '경상북도', '경남': '경상남도', '광주': '광주 전남광주'}
SIGHT = {'tourism': 5, 'historic': 5, 'natural': 5, 'leisure': 4, 'place': 2, 'boundary': 3, 'amenity': 3, 'man_made': 3, 'waterway': 3, 'railway': 1, 'shop': 1, 'building': 2, 'aeroway': 4, 'bridge': 3, 'highway': 1}
WEAK = ('highway', 'shop', 'office', 'railway')  # 정류장이나 기념품 가게는 다른 것이 없을 때만
norm = lambda s: ''.join(c for c in s.lower() if c.isalnum())
def ask(q):
    u = 'https://nominatim.openstreetmap.org/search?' + urllib.parse.urlencode({'q': q, 'format': 'jsonv2', 'countrycodes': 'kr', 'accept-language': 'ko', 'addressdetails': 1, 'limit': 8})
    return json.load(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'korea-travel-place-builder/1.0'}), timeout=6))
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'v5', 'places', 'famous.txt')
want, lost, asked = set(sys.argv[1:]), [], 0
have = {} if want or not os.path.exists(OUT) else {l.split('\t')[0]: l for l in open(OUT, encoding='utf-8').read().split('\n') if l}
def save():
    if want: return
    order = [i.split('/')[0].partition('=')[0] for line in NAMES.values() for i in line.split()]
    open(OUT, 'w', encoding='utf-8', newline='\n').write('\n'.join(have[n] for n in order if n in have))
for sido, line in NAMES.items():
    for it in line.split():
        head, *more = it.split('/'); name, _, q = head.partition('='); q = (q or name).replace('_', ' ')
        if want and name not in want or name in have: continue
        asked += 1
        L = None
        for _ in range(3):
            try: L = ask(q); break
            except Exception as e: why = e; time.sleep(2)
        if L is None: lost.append(f'{name}: {why}'); continue
        ok = [r for r in L if r['display_name'].count(',') < 2 or any(s in r['display_name'] for s in FULL.get(sido, sido).split())]
        key = norm(q.split()[-1] if ' ' in q else q); ok.sort(key=lambda r: (r['category'] in WEAK, norm(r.get('name') or '') not in (key, norm(q), norm(name)), -SIGHT.get(r['category'], 0), -r['importance']))
        if not ok: lost.append(f'{name}: ' + ('없음' if not L else '다른 지역 ' + L[0]['display_name'][:40]))
        else:
            r = ok[0]; ad = r['address']; low = next((ad[k] for k in ('city', 'county', 'town', 'borough', 'city_district') if ad.get(k) and not ad[k].endswith(('광역시', '특별시', '자치시'))), '')
            low = ad.get('borough') or low if sido in ('서울', '부산', '대구', '인천', '대전', '울산', '광주') else low[:-1] if len(low) > 2 else low
            area = ' '.join(dict.fromkeys(x for x in (sido, low) if x))
            have[name] = f"{name}\ts90\t{round((float(r['lat']) - 32) * 1e5)}\t{round((float(r['lon']) - 124) * 1e5)}\t{area}" + (f"\t{','.join(more)}" if more else ''); save()
            print(name, '|', r.get('name'), r['category'], r['type'], '|', area, r['lat'][:7], r['lon'][:8], flush=True)
        time.sleep(1.1)
print('못 찾음', len(lost), *lost, sep='\n  '); print('물음', asked, '파일에 있는 것', len(have)); save()
