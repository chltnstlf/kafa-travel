/* 글 보기 */
(() => {
  const App = window.App, { h, icon } = App;

  const gallery = p => {
    const n = p.photos.length;
    if (!n) return h('div', { class: 'gallery cover' }, App.photoOf(p));
    const strip = h('div', { class: 'strip', tabindex: 0, 'aria-label': `사진 ${n}장` }, p.photos.map((x, i) => h('figure', null, h('img', { src: x.full, alt: `${p.title} 사진 ${i + 1}`, loading: i ? 'lazy' : 'eager', width: x.w || null, height: x.h || null, style: { backgroundImage: `url("${x.thumb}")` } }))));
    if (n === 1) return h('div', { class: 'gallery' }, strip);
    const no = h('span', { class: 'no-of' }, `1 / ${n}`), at = () => Math.round(strip.scrollLeft / strip.clientWidth);
    const step = d => strip.scrollTo({ left: (at() + d) * strip.clientWidth, behavior: 'smooth' });
    strip.addEventListener('scroll', () => { no.textContent = `${at() + 1} / ${n}`; }, { passive: true });
    strip.addEventListener('keydown', e => { if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); });
    return h('div', { class: 'gallery' }, strip, no, h('button', { type: 'button', class: 'round prev', 'aria-label': '이전 사진', onclick: () => step(-1) }, icon('back')), h('button', { type: 'button', class: 'round nxt', 'aria-label': '다음 사진', onclick: () => step(1) }, icon('next')));
  };

  const stops = p => {
    let sum = 0;
    const li = p.stops.map((s, i) => {
      const gap = i ? App.km(p.stops[i - 1], s) : 0; sum += gap; const pic = s.photo != null && p.photos[s.photo];
      return h('li', null, i > 0 && h('span', { class: 'gap' }, `직선으로 ${App.dist(gap)}`),
        h('div', { class: 'stop' }, h('span', { class: 'stop-no' }, i + 1), h('div', null, h('b', null, s.name || '이름 없는 곳'), s.time && h('time', null, s.time), s.memo && h('p', null, s.memo), s.address && h('small', null, s.address)), pic && h('img', { src: pic.thumb, alt: '', loading: 'lazy' })));
    });
    return h('section', { class: 'block' }, h('h2', null, `들른 순서 ${p.stops.length}곳`), h('ol', { class: 'stops' }, li), h('p', { class: 'dim' }, `모두 이으면 직선으로 ${App.dist(sum)}`));
  };

  const where = p => {
    const slot = h('div', { class: 'map-slot' }), kr = p.scope === 'domestic', route = p.category === 'route';
    const embed = !route && App.btn('구글 지도로 보기', () => {
      const on = box.classList.toggle('google'); embed.lastChild.textContent = on ? '종이 지도로 보기' : '구글 지도로 보기';
      on ? box.append(h('iframe', { src: App.geo.googleEmbed(p), title: '구글 지도', referrerpolicy: 'no-referrer-when-downgrade', allowfullscreen: true })) : App.$('iframe', box).remove();
    }, 'ghost small', 'map');
    const box = h('div', { class: 'where-map' }, slot), out = (label, href) => h('a', { class: 'btn ghost small', href, target: '_blank', rel: 'noopener' }, icon('out'), label);
    return h('section', { class: 'block where' }, h('h2', null, '위치'),
      h('p', { class: 'addr' }, icon('pin'), h('span', null, p.address || p.area, p.geo === 'photo' && h('em', null, icon('check'), '사진 위치로 확인'))),
      box, h('div', { class: 'row wrap' }, embed,
        route ? out('구글 지도 길찾기', App.geo.googleRoute(p.stops)) : out('구글 지도 열기', App.geo.google(p)),
        kr && (route ? out('카카오맵 길찾기', App.geo.kakaoRoute(p.stops)) : out('카카오맵 열기', App.geo.kakao(p)))));
  };

  App.planePicker = (value, onpick) => {
    const say = h('span', { class: 'say' }, App.SCORES[value] || '눌러서 점수 주기');
    const set = n => { value = n; App.$$('button', row).forEach((b, i) => { b.classList.toggle('on', i < n); b.setAttribute('aria-checked', String(i + 1 === n)); b.tabIndex = i + 1 === (n || 1) ? 0 : -1; }); say.textContent = App.SCORES[n] || '눌러서 점수 주기'; };
    const row = h('div', { class: 'pick-planes', role: 'radiogroup', 'aria-label': '점수' }, [1, 2, 3, 4, 5].map(n => h('button', { type: 'button', role: 'radio', 'aria-label': `${n}점 ${App.SCORES[n]}`, onclick: () => { set(n); onpick(n); } }, icon('plane'))));
    row.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (!d) return; e.preventDefault(); const n = Math.min(5, Math.max(1, (value || 0) + d)); set(n); onpick(n); row.children[n - 1].focus(); });
    set(value);
    return h('div', { class: 'planes-in' }, row, say);
  };

  App.whoPicker = (anonymous, onpick) => {
    const me = App.store.me, name = 'who' + Math.random().toString(36).slice(2, 7);
    const one = (anon, text) => h('label', { class: 'who' }, h('input', { type: 'radio', name, checked: anonymous === anon, onchange: () => onpick(anon) }), App.tag({ author: anon ? null : App.store.label(me) }), h('span', null, text));
    return h('div', { class: 'whos' }, one(false, '이름표로 남기기'), one(true, App.store.live ? '다른 생도에게 이름이 안 보여요. 운영자는 볼 수 있어요' : '이름이 안 보여요'));
  };

  const reviews = (p, redraw) => {
    const mine = p.review_list.find(r => r.mine), others = p.review_list;
    const form = () => {
      const v = { rating: mine?.rating || 0, body: mine?.body || '', anonymous: mine?.anonymous || false };
      const text = h('textarea', { id: 'review-text', rows: 2, maxlength: 200, placeholder: '한 줄이면 충분해요', 'aria-label': '평가 글', value: v.body });
      const send = App.btn(mine ? '평가 고치기' : '평가 남기기', () => App.busy(send, async () => {
        if (!v.rating) return App.toast('비행기를 눌러 점수를 먼저 주세요.');
        try { redraw(await App.store.review(p.id, { ...v, body: text.value.trim() })); App.toast('평가를 남겼어요.'); } catch (e) { App.fail(e); }
      }), 'main');
      return h('div', { class: 'review-form' }, App.planePicker(v.rating, n => v.rating = n), text, App.whoPicker(v.anonymous, a => v.anonymous = a), send);
    };
    return h('section', { class: 'block' }, h('h2', null, others.length ? `다녀온 생도 평가 ${others.length}개` : '다녀온 생도 평가'),
      p.mine ? (!others.length && h('p', { class: 'dim' }, '아직 평가가 없어요. 다녀온 동기에게 링크를 보내 보세요.'))
        : App.store.me ? h('details', { class: 'write', open: !others.length }, h('summary', null, mine ? '내 평가 고치기' : '나도 다녀왔어요'), form())
        : App.btn('나도 다녀왔어요', () => App.needTag(), 'ghost'),
      h('ul', { class: 'reviews' }, others.map(r => h('li', null, h('div', null, App.planes(r.rating), h('small', null, App.ago(r.created_at)), r.mine && h('button', { type: 'button', class: 'link', onclick: async () => {
        if (!await App.ask({ title: '내 평가를 지울까요?', yes: '지우기', danger: true })) return;
        try { redraw(await App.store.unreview(p.id)); } catch (e) { App.fail(e); }
      } }, '지우기')), r.body && h('p', null, r.body), App.tag(r)))));
  };

  App.shareUrl = id => new URL(location.pathname.replace(/v\d+\/(index\.html)?$/, ''), location.href).href.split('#')[0] + '#/p/' + id;
  const share = async p => {
    const url = App.shareUrl(p.id);
    if (navigator.share && matchMedia('(pointer:coarse)').matches) return navigator.share({ title: p.title, text: `${p.title} (${p.area})`, url }).catch(() => {});
    try { await navigator.clipboard.writeText(url); App.toast('링크를 복사했어요.'); } catch { App.toast(url); }
  };

  App.views.detail = id => {
    const bar = () => h('div', { class: 'detail-tools' }, h('button', { type: 'button', class: 'round', 'aria-label': '돌아가기', onclick: App.back }, icon('back')));
    const el = h('article', { class: 'detail' }, bar(), h('div', { class: 'loading' }, App.chick('map'), h('p', null, '글 불러오는 중'))); let post = null;
    const view = { el, title: '글 보기', map: () => post ? { post, scope: post.scope, key: 'p' + id } : null };
    const draw = p => {
      const box = el.parentNode, keep = box?.scrollTop || 0; post = App.merge(p); view.title = p.title; view.redraw = () => draw(p); if (box) App.name();
      const tools = h('div', { class: 'detail-tools' }, h('button', { type: 'button', class: 'round', 'aria-label': '돌아가기', onclick: App.back }, icon('back')), h('span', { class: 'gap-x' }),
        h('button', { type: 'button', class: 'round', 'aria-label': '링크 보내기', onclick: () => share(p) }, icon('share')),
        p.mine && h('button', { type: 'button', class: 'round', 'aria-label': '글 고치기', onclick: () => App.go(`#/edit/${id}`) }, icon('edit')),
        p.can_delete && h('button', { type: 'button', class: 'round', 'aria-label': '글 지우기', onclick: async () => {
          if (!await App.ask({ title: '이 글을 지울까요?', text: '사진, 좋아요, 평가도 함께 사라지고 되돌릴 수 없어요.', yes: '지우기', danger: true })) return;
          try { await App.store.remove(id); App.posts = App.posts.filter(x => x.id !== id); App.toast('글을 지웠어요.'); App.back(); App.redraw(); } catch (e) { App.fail(e); }
        } }, icon('trash')));
      el.replaceChildren(tools, gallery(p), h('div', { class: 'detail-body' },
        h('p', { class: 'crumb' }, h('span', { class: 'kind ' + p.category }, icon(App.CATS[p.category].icon), App.CATS[p.category].label), p.area || p.region, p.sample && h('span', { class: 'eg' }, '예시')),
        h('h1', { tabindex: -1 }, p.title),
        h('div', { class: 'verdict' }, App.scoreLine(p, h('small', null, p.reviews ? `글쓴이와 ${p.reviews}명 평균` : App.SCORES[p.rating]))),
        p.body && h('p', { class: 'body' }, p.body),
        p.tags.length > 0 && h('ul', { class: 'tags' }, p.tags.map(t => h('li', null, t))),
        p.category === 'route' && stops(p), where(p),
        h('div', { class: 'sign' }, App.tag(p, 'big'), h('p', null, p.visited && h('span', null, `${App.month(p.visited)}에 다녀왔어요`), h('small', null, `${App.ago(p.created_at)} 올림${p.mine && p.anonymous ? ', 내가 쓴 익명 글' : ''}`))),
        h('div', { class: 'acts' }, App.likeButton(p, 'wide'), App.saveButton(p, true)),
        reviews(p, q => { draw(q); App.redraw(); })));
      if (box) { box.scrollTop = keep; App.syncMap(); new IntersectionObserver(([e]) => tools.classList.toggle('past', !e.isIntersecting), { root: box, rootMargin: '-68px 0px 0px' }).observe(App.$('.gallery', el)); }
    };
    App.store.get(id).then(draw).catch(e => { console.error(e); el.replaceChildren(bar(), App.empty('글을 열 수 없어요', e.friendly ? e.message : '연결을 확인하고 다시 열어 주세요.', App.btn('돌아가기', App.back, 'main'), 'sleep')); });
    return view;
  };
})();
