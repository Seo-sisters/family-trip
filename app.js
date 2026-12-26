{
/* ================= 기본 ================= */
const $app = document.getElementById('app');
const $ov = document.createElement('div'); document.body.appendChild($ov);
const S = { store: null, trips: [], places: [], family: [], view: { name: 'home' }, stack: [], kr: null, world: null,
  sel: { kr: null, sido: {}, world: null }, z: 1.35, wpos: null, menu: false, ov: null, draft: null, pick: null, filter: '전체', busy: false,
  shares: [], viewer: null, locked: false, lockMsg: '', forgot: false, signAuto: true,
  who: [], whoOpen: false, famReorder: null };
/* 데이터 형식 버전. 저장 형식을 바꿀 때만 올리고, 아래 migrate에 옛 형식 → 새 형식 변환을 한 단계씩 더한다.
   앱 화면을 고치는 일반 업데이트에서는 그대로 둔다. */
const DATA_VERSION = 2;
/* 1.7.0: 해외 '동아시아'를 일본·중국·대만으로 나눴다. 나라가 적혀 있으면 새 권역으로 옮긴다 */
const EA = { JP: '일본', CN: '중국', HK: '중국', MO: '중국', TW: '대만', MN: '중앙아시아·캅카스' };
function fixArea(a) {
  if (!a || a.k !== 'w' || a.region !== '동아시아') return a;
  const iso = a.iso || ((window.COUNTRIES || []).find((c) => c[0] === a.country) || [])[1];
  return EA[iso] ? Object.assign({}, a, { region: EA[iso] }) : a;
}
function migrate(rec) {
  const r = Object.assign({}, rec);
  if (!r.v) r.v = 1;            // 시험판 1 이전 기록(번호 없음)은 1로 본다
  if (Array.isArray(r.places)) r.places = r.places.map(fixArea);
  if (r.area) r.area = fixArea(r.area);
  return r;
}
/* v1 → v2: 장소의 메모·다시 가고 싶어요·연결 여행을 '방문 기록' 목록으로 바꾼다 */
function migrateAll(trips, places) {
  trips = trips.map(migrate);
  places = places.map((p) => {
    const r = migrate(p);
    if (r.v < 2) {
      const ts = (r.trips || []).map((id) => trips.find((t) => t.id === id)).filter(Boolean);
      r.visits = ts.length ? ts.map((t, i) => ({ id: nid(), date: t.start, rating: 0, memo: i === 0 ? (r.memo || '') : '', photos: [], tripId: t.id }))
        : [{ id: nid(), date: String(r.createdAt || today()).slice(0, 10), rating: 0, memo: r.memo || '', photos: [], tripId: null }];
      delete r.trips; delete r.memo; delete r.again; r.v = 2;
    }
    r.visits = r.visits || [];
    return r;
  });
  return { trips, places };
}
/* 사진 장수 규칙: 여행 하루에 5장 (1박2일 10장, 2박3일 15장) */
const PER_DAY = 5;
function tripDays(s, e) { if (!s) return 1; return Math.max(1, Math.round((Date.parse(e || s) - Date.parse(s)) / 864e5) + 1); }
function photoMax(s, e) { return tripDays(s, e) * PER_DAY; }
const VISIT_PHOTOS = 2;
const starText = (n) => (n ? '★'.repeat(n) + '☆'.repeat(5 - n) : '별점 없음');
function placeStats(p) {
  const v = p.visits || [], r = v.filter((x) => x.rating);
  return { n: v.length, avg: r.length ? r.reduce((a, b) => a + b.rating, 0) / r.length : 0, last: v.map((x) => x.date).sort().pop() || '' };
}
const PAL = ['#3E8E3A', '#6DB250', '#A5D27A', '#D8EDB4'];
const PAPER = '#FFF4D9';
const BORDER = '#6B4423';
const px = (n, cls, alt) => `<img src="img/px/${n}.png" alt="${alt || ''}"${cls ? ` class="${cls}"` : ''}>`;
const TYPE_ICON = { 식당: 'place_restaurant', 카페: 'place_cafe', 명소: 'place_landmark', 자연: 'place_nature', 숙소: 'place_hotel', 체험: 'place_activity' };
const typeIco = (t) => px(TYPE_ICON[t] || 'place_landmark', 'ti', t);
/* 가족 캐릭터: 아빠·엄마·첫째·둘째 네 명 */
const CHARS = [['father', '아빠'], ['mother', '엄마'], ['older_daughter', '첫째'], ['younger_daughter', '둘째']];
function charOf(f) {
  if (!f) return '';
  if (f.char !== undefined) return f.char;
  const n = f.name || '';
  return /아빠|아버지|남편/.test(n) ? 'father' : /엄마|어머니|아내/.test(n) ? 'mother' : /첫째|큰딸|맏/.test(n) ? 'older_daughter' : /둘째|작은딸|막내/.test(n) ? 'younger_daughter' : '';
}
function avatar(f, size, cls) {
  const c = charOf(f), sz = size || 24;
  if (c) return `<img class="av${cls ? ' ' + cls : ''}" src="img/px/${c}_profile.png" alt="" style="width:${sz}px;height:${sz}px">`;
  return `<span class="av${cls ? ' ' + cls : ''}" aria-hidden="true" style="width:${sz}px;height:${sz}px;display:inline-flex;align-items:center;justify-content:center;background:var(--soft);border:1.5px solid var(--woodd);font-size:${Math.round(sz * 0.45)}px;font-weight:700">${esc((f && f.name || '?').slice(0, 1))}</span>`;
}
const REGION_N = () => Object.values(window.REGIONS).flat().length;
const TYPES = ['식당', '카페', '명소', '자연', '숙소', '체험'];
const METRO = { '11': [124, 76], '21': [232, 206], '22': [198, 150], '23': [90, 60], '24': [109, 209], '25': [146, 144], '26': [240, 180], '29': [124, 116] };
const isMetro = (c) => c < '30';
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const dot = (iso) => (iso || '').replace(/-/g, '.');
const ico = {
  back: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  chev: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
  close: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  gear: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/></svg>',
  edit: '<img src="img/px/action_edit.png" alt="">',
  share: '<img src="img/px/action_share.png" alt="">',
  list: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>',
  plus: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  globe: '<img src="img/px/menu_overseas.png" alt="">',
  kr: '<img src="img/px/menu_domestic.png" alt="">',
  pen: '<img src="img/px/tab_records.png" alt="">'
};
const flag = (iso) => iso && /^[A-Z]{2}$/.test(iso) ? String.fromCodePoint(...[...iso].map((c) => 127397 + c.charCodeAt(0))) : '';
const country = (name) => window.COUNTRIES.find((c) => c[0] === name);
const sidoBy = (code) => S.kr && S.kr.sido.items.find((i) => i.code === code);
const tripEnd = (t) => t.end || t.start || '';
const bucket = (iso) => { const d = (Date.now() - Date.parse(iso)) / 864e5; return d <= 92 ? 0 : d <= 183 ? 1 : d <= 365 ? 2 : 3; };
const byRecent = (a, b) => (tripEnd(b)).localeCompare(tripEnd(a));
function range(t) {
  if (!t.start) return '';
  if (!t.end || t.end === t.start) return dot(t.start);
  const same = t.start.slice(0, 4) === t.end.slice(0, 4);
  return dot(t.start) + ' – ' + (same ? dot(t.end.slice(5)) : dot(t.end));
}
function nights(t) {
  if (!t.start || !t.end) return '당일';
  const n = Math.round((Date.parse(t.end) - Date.parse(t.start)) / 864e5);
  return n <= 0 ? '당일' : n + '박 ' + (n + 1) + '일';
}
function age(birth, at) {
  if (!birth || !at) return null;
  const [by, bm, bd] = birth.split('-').map(Number), [ay, am, ad] = at.split('-').map(Number);
  let a = ay - by; if (am < bm || (am === bm && ad < bd)) a--; return a >= 0 ? a : null;
}
function areaLabel(p) {
  if (!p) return '';
  if (p.k === 'kr') { const s = sidoBy(p.sido); return (s ? s.short : '') + (p.sigun ? ' ' + p.sigun : ''); }
  return (p.country || p.region);
}
function areaKey(p) { return p.k === 'kr' ? 'kr|' + p.sido + '|' + (p.sigun || '') : 'w|' + p.region + '|'; }
/* 함께 간 사람으로 거르기: 고른 사람이 모두 함께 간 여행만 */
function T() { return S.who.length ? S.trips.filter((t) => S.who.every((id) => (t.family || []).includes(id))) : S.trips; }
function PL() {
  if (!S.who.length) return S.places;
  const ids = new Set(T().map((t) => t.id));
  return S.places.filter((p) => p.visits.some((v) => v.tripId && ids.has(v.tripId)));
}
function tripsIn(test) { return T().filter((t) => (t.places || []).some(test)).sort(byRecent); }
const josa = (w, a, b) => { const c = (w || '').charCodeAt(w.length - 1) - 0xAC00; return w + (c >= 0 && c <= 11171 && c % 28 ? b : a); };
const famOf = (t) => S.family.filter((f) => (t.family || []).includes(f.id));
const ageAt = (f, t) => (t.famAges ? t.famAges[f.id] : age(f.birth, t.start));
/* 큰 사진: 고화질 미리보기(prev)가 있으면 그것, 아직 못 불러왔으면 작은 사진을 먼저 보여 주고 나중에 바꾼다 */
function bigImg(p, attrs) {
  if (!p) return '';
  const u = (p.prev && photoUrl(p.prev)) || photoUrl(p.thumb) || photoUrl(p.id);
  return `<img src="${esc(u)}"${p.prev && !photoUrl(p.prev) ? ` data-pid="${esc(p.prev)}"` : ''} ${attrs || ''}>`;
}
const keepPrev = () => !!(S.store && S.store.kind === 'drive' && isAuto());
async function hydrate() {
  if (!S.store || !S.store.preloadPhotos) return;
  const els = [...document.querySelectorAll('img[data-pid]')];
  const ids = [...new Set(els.map((e) => e.dataset.pid))].filter((id) => !photoUrl(id));
  if (!ids.length) return;
  await S.store.preloadPhotos(ids, keepPrev());
  els.forEach((e) => { const u = photoUrl(e.dataset.pid); if (u && e.isConnected) { e.src = u; e.removeAttribute('data-pid'); } });
}
function toast(msg) {
  const d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role', 'status'); d.textContent = msg;
  document.body.appendChild(d); setTimeout(() => d.remove(), 2600);
}
const photoUrl = (id) => (id && S.store ? S.store.photoUrl(id) : '');
const RO = () => !!S.viewer;
const LS = {
  get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set: (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* 무시 */ } }
};
const isAuto = () => LS.get('ft.auto') === '1';
const hasPin = () => !!LS.get('ft.pin');
const needConnect = () => !!(S.store && S.store.kind === 'drive' && !S.store.connected);
const canLock = () => hasPin() && S.store && S.store.kind !== 'view' && S.view.name !== 'signin' && (S.store.kind !== 'drive' || isAuto());
function applyBig() { document.body.classList.toggle('big', LS.get('ft.big') === '1'); }
const CLOSED = ['폐업', '이전', '휴업'];
function closedText(p) { const c = p && p.closed; if (!c || !c.kind) return ''; return c.kind + (c.since ? ' · ' + dot(c.since) + '부터' : ''); }
function mapHref(p) {
  const q = (p.address || ((areaLabel(p.area) || '') + ' ' + p.name)).trim();
  return p.area && p.area.k === 'w' ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q) : 'https://map.naver.com/p/search/' + encodeURIComponent(q);
}
function switchRow(act, on, title, sub) {
  return `<button type="button" class="swrow" data-act="${act}" role="switch" aria-checked="${on}"><span class="t"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</span><span class="sw${on ? ' on' : ''}" aria-hidden="true"><i></i></span></button>`;
}

/* ================= 이동 ================= */
function go(name, args) { S.stack.push(S.view); S.view = Object.assign({ name }, args || {}); S.ov = null; S.menu = false; render(true); }
function back() { S.view = S.stack.pop() || { name: 'home' }; S.ov = null; S.menu = false; render(true); }
function home() { S.stack = []; S.view = { name: 'home' }; S.ov = null; render(true); }

function top(title, sub, right) {
  const bk = S.stack.length ? `<button class="pb" data-act="back" aria-label="뒤로">${px('action_back')}</button>` : '<span class="sp"></span>';
  return `<header class="top">${bk}<h1 class="sign">${esc(title || '여행')}${sub ? `<small>${esc(sub)}</small>` : ''}</h1>${right || '<span class="sp"></span>'}</header>`;
}
/* 아래 탭바: 홈 · 지도 · 기록 · 설정 */
const TAB_OF = { home: 'home', kr: 'map', sido: 'map', world: 'map', places: 'map', place: 'map', records: 'records', trip: 'records', person: 'records', settings: 'settings', shares: 'settings' };
function tabbarHtml() {
  const cur = TAB_OF[S.view.name];
  if (!cur) return '';
  const tabs = [['home', '홈', 'tab_home'], ['map', '지도', 'tab_map'], ['records', '기록', 'tab_records']].concat(RO() ? [] : [['settings', '설정', 'tab_settings']]);
  return `<nav class="tabbar" aria-label="메뉴">${tabs.map(([k, l, i]) => `<button data-act="tab" data-t="${k}"${cur === k ? ' class="on" aria-current="page"' : ''}>${px(i)}${l}</button>`).join('')}</nav>`;
}
function mapSeg() {
  const w = S.view.name === 'world';
  return `<div class="seg" role="tablist"><button data-act="tab" data-t="kr" role="tab" aria-selected="${!w}"${w ? '' : ' class="on"'}>${px('menu_domestic')}국내</button><button data-act="tab" data-t="world" role="tab" aria-selected="${w}"${w ? ' class="on"' : ''}>${px('menu_overseas')}해외</button></div>`;
}
function legend(world) {
  const lab = world ? ['가장 최근', '', '', '오래전'] : ['3개월', '6개월', '1년', '1년 넘음'];
  return `<div class="legend"><b style="color:var(--woodd)">${world ? '최근 다녀온 순서' : '마지막으로 다녀온 때'}</b>${PAL.map((c, i) => `<span><i style="background:${c}"></i>${lab[i]}</span>`).join('')}</div>`;
}
function tripRow(t) {
  const p = (t.places || [])[0] || {}, c = (t.photos || [])[0];
  const th = c ? `<img src="${esc(photoUrl(c.thumb || c.id))}" alt="" loading="lazy">` : p.k === 'w' ? `<span style="font-size:34px" aria-hidden="true">${flag(p.iso) || '🌏'}</span>` : px('menu_domestic', 'ic');
  const where = (t.places || []).map((x) => (x.k === 'w' && x.iso ? flag(x.iso) + ' ' : '') + areaLabel(x)).join(', ');
  return `<button class="tcard" data-act="trip" data-id="${esc(t.id)}"><span class="th">${th}</span><span class="t"><small>${esc(range(t))} · ${nights(t)}</small><b>${esc(t.title)}</b>${where ? `<small>📍 ${esc(where)}</small>` : ''}</span>${ico.chev}</button>`;
}

/* ================= 화면: 홈 ================= */
function vHome() {
  const krSet = new Set(), wSet = new Set();
  const TT = T();
  TT.forEach((t) => (t.places || []).forEach((p) => (p.k === 'kr' ? krSet.add(p.sido) : wSet.add(p.region))));
  const recent = TT.slice().sort(byRecent).slice(0, 3);
  const big = LS.get('ft.big') === '1';
  return `<header class="top" style="position:relative;justify-content:center;min-height:${RO() ? 128 : 120}px;padding-top:14px;flex-direction:column">
      <h1 class="homesign" style="margin:0">우리 가족 여행기록<small>Family Travel Diary</small></h1>
      ${RO() ? `<div style="display:flex;align-items:center;gap:8px;margin-top:6px"><span class="viewtag" style="margin:0">보기 전용${S.viewer.name ? ' · ' + esc(S.viewer.name) : ''}</span><button class="btn sm" data-act="bigtext" aria-pressed="${big}" style="min-height:32px;font-size:14px">${big ? '글씨 보통' : '글씨 크게'}</button></div>` : ''}
    </header>
  <div class="pad" style="margin-top:12px">
    <img class="hero" src="img/px/home_main.webp" alt="호숫가 텐트 앞 모닥불에 둘러앉은 우리 가족 그림">
    <div class="stat" style="margin-top:10px"><span>여행 <b>${TT.length}</b></span><span>시·도 <b>${krSet.size}</b>/17</span><span>해외 권역 <b>${wSet.size}</b>/${REGION_N()}</span></div>
  </div>
  <nav class="pad" style="display:flex;flex-direction:column;gap:12px;margin-top:16px" aria-label="바로 가기">
    <button class="menu" data-act="tab" data-t="kr">${ico.kr}<span>국내 여행</span>${ico.chev}</button>
    <button class="menu" data-act="tab" data-t="world">${ico.globe}<span>해외 여행</span>${ico.chev}</button>
    <button class="menu" data-act="tab" data-t="records">${ico.pen}<span>여행 기록</span>${ico.chev}</button>
  </nav>
  ${whoBar()}
  ${onThisDayHtml()}
  ${connectBar()}
  <section class="pad sec">${S.trips.length ? `<h2>최근 여행${S.who.length ? ' <span class="mut" style="font-size:13px;font-family:Noto Sans KR,sans-serif">· 고른 사람과 함께</span>' : ''}</h2>${recent.map(tripRow).join('') || '<p class="note">고른 사람이 모두 함께 간 여행이 없어요.</p>'}${TT.some((t) => (t.photos || []).length) ? `<button class="btn" data-act="sspick" style="margin-top:16px">${px('action_slideshow')}사진 슬라이드쇼</button>` : ''}` :
    RO() ? `<div class="empty">${px('empty_record')}아직 공유된 여행이 없어요</div>` : `<div class="card" style="text-align:center">${px('empty_record', 'emp')}<p style="margin:6px 0 12px">아직 기록한 여행이 없어요.</p>
      <button class="btn dark" data-act="new">+ 첫 여행 기록하기</button><button class="btn" data-act="sample" style="margin-top:10px">예시 여행으로 둘러보기</button><p class="note">예시는 설정에서 한 번에 지울 수 있어요.</p></div>`}</section>
  ${backupNag()}
  <p class="note pad" style="text-align:center;margin-top:20px">${RO() ? (S.viewer.updatedAt ? esc(dot(S.viewer.updatedAt.slice(0, 10))) + ' 기준 · ' : '') + '가족이 보내 준 보기 전용 링크예요' : '저장 위치: ' + esc(S.store ? S.store.label : '저장할 수 없음')}</p>`;
}
/* 여행 기록: 전체 목록 (연도별) */
function vRecords() {
  const TT = T().slice().sort(byRecent);
  let last = '', body = '';
  TT.forEach((t) => { const y = (t.start || '').slice(0, 4); if (y !== last) { body += `<div class="yr">${esc(y)}년</div>`; last = y; } body += tripRow(t); });
  return top('여행 기록', TT.length ? '여행 ' + TT.length + '개' : '') + whoBar() + `<div class="pad">
    ${RO() ? '' : `<div style="margin-top:14px"><button class="btn dark" data-act="new">+ 여행 추가</button></div>`}
    ${body || `<div class="empty">${px('empty_record')}${S.who.length ? '고른 사람이 모두 함께 간 여행이 없어요' : '아직 기록한 여행이 없어요'}</div>`}
    ${TT.some((t) => (t.photos || []).length) ? `<button class="btn" data-act="sspick" style="margin-top:18px">${px('action_slideshow')}사진 슬라이드쇼</button>` : ''}</div>`;
}

function whoBar() {
  if (!S.family.length) return '';
  const names = S.family.filter((f) => S.who.includes(f.id)).map((f) => f.name);
  const head = S.who.length
    ? `<div class="whoband"><span style="flex:1"><b>${esc(josa(names.join('·'), '와', '과'))}</b> 함께 · 여행 ${T().length}개</span><button class="chip" data-act="whoopen" aria-expanded="${S.whoOpen}">바꾸기</button><button class="chip on" data-act="whoclear">전체 보기</button></div>`
    : `<button class="chip ghost" data-act="whoopen" aria-expanded="${S.whoOpen}">함께 간 사람으로 보기 ${S.whoOpen ? '▴' : '▾'}</button>`;
  const chips = S.whoOpen ? `<div class="chips" style="margin-top:8px">${S.family.map((f) => { const on = S.who.includes(f.id); return `<button class="chip${on ? ' on' : ''}" data-act="whotoggle" data-id="${esc(f.id)}" aria-pressed="${on}">${avatar(f, 24)}${esc(f.name)}</button>`; }).join('')}</div><p class="note">여러 명을 고르면 모두 함께 간 여행만 보여요. 지도 색칠도 그 여행들 기준으로 바뀌어요.</p>` : '';
  return `<div class="pad" style="margin-top:12px">${head}${chips}</div>`;
}
function onThisDay() {
  const td = today(), md = td.slice(5), y = +td.slice(0, 4), out = [];
  S.trips.forEach((t) => {
    if (!t.start) return;
    for (let d = Date.parse(t.start), e = Date.parse(t.end || t.start); d <= e; d += 864e5) {
      const iso = new Date(d).toISOString().slice(0, 10);
      if (iso.slice(5) === md && +iso.slice(0, 4) < y) { out.push({ t, n: y - +iso.slice(0, 4) }); break; }
    }
  });
  return out.sort((a, b) => a.n - b.n);
}
function onThisDayHtml() {
  const hits = onThisDay();
  if (!hits.length) return '';
  return `<div class="pad" style="margin-top:14px"><div class="otd">${hits.map(({ t, n }) => {
    const ages = famOf(t).map((f) => { const a = ageAt(f, t); return a != null ? f.name + ' ' + a + '살' : ''; }).filter(Boolean).slice(0, 3).join(' · ');
    const c = (t.photos || [])[0];
    return `<button class="card" data-act="trip" data-id="${esc(t.id)}">${c ? bigImg(c, 'alt=""') : '<span class="otdi" aria-hidden="true"></span>'}<span style="flex:1;min-width:0"><small style="color:var(--c0);font-weight:700">${n}년 전 오늘</small><b style="display:block;font-size:16px;line-height:1.3">${esc(t.title)}</b><small class="mut">${esc(ages || range(t))}</small></span></button>`;
  }).join('')}</div></div>`;
}
function connectBar() {
  if (!needConnect() || S.view.name === 'signin') return '';
  return `<div class="pad"><div class="card" style="display:flex;align-items:center;gap:10px;padding:10px 14px"><span style="flex:1;font-size:13px;line-height:1.5">휴대폰에 보관한 기록을 보여 주고 있어요. 새로 저장하려면 드라이브에 연결해요.</span><button class="btn sm dark" data-act="connect">연결</button></div></div>`;
}
function backupNag() {
  if (!S.store || S.store.kind !== 'local' || !S.trips.length) return '';
  let last = ''; try { last = localStorage.getItem('ft.lastBackup') || ''; } catch (e) { /* 무시 */ }
  const days = last ? Math.floor((Date.now() - Date.parse(last)) / 864e5) : null;
  if (days !== null && days < 30) return '';
  return `<div class="pad"><div class="card" style="display:flex;align-items:center;gap:10px"><span style="flex:1;font-size:14px">${days === null ? '아직 백업한 적이 없어요.' : '마지막 백업이 ' + days + '일 전이에요.'} 기록이 이 휴대폰에만 있어요.</span><button class="btn sm dark" data-act="backup">백업</button></div></div>`;
}

/* ================= 지도 공통 ================= */
function krStats() {
  const sido = {}, sigun = {};
  T().forEach((t) => (t.places || []).forEach((p) => {
    if (p.k !== 'kr') return;
    const e = tripEnd(t);
    const a = sido[p.sido] || (sido[p.sido] = { n: 0, last: '' }); a.n++; if (e > a.last) a.last = e;
    if (p.sigun) { const k = p.sido + '|' + p.sigun; const b = sigun[k] || (sigun[k] = { n: 0, last: '' }); b.n++; if (e > b.last) b.last = e; }
  }));
  return { sido, sigun };
}
const fillOf = (st) => (st && st.last ? PAL[bucket(st.last)] : PAPER);

/* ================= 도트 지도 그리기 ================= */
/* 한 칸 = DOT 픽셀로 고정. 지역마다 칸을 칠하고, 바다와 맞닿은 칸은 진한 갈색, 다른 지역과 맞닿은 칸은 연한 갈색 한 칸 선.
   화면 너비나 확대 배율이 바뀌면 칸 수를 늘려 다시 그린다. 누르는 영역은 위에 투명한 지도로 따로 둔다 */
const DOT = 2;
let PIXSRC = {}, pixSeq = 0;
const PIXOUT = new Map();
function pixMap(items, w, h, colorOf) {
  const id = 'p' + (++pixSeq);
  PIXSRC[id] = { items, w, h, cols: items.map(colorOf) };
  return `<canvas class="pix" data-pix="${id}" width="1" height="1" aria-hidden="true"></canvas>`;
}
const hexRGB = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
function renderDots(src, cw, ch) {
  const { items, w, h, cols } = src;
  const key = items.length + '|' + w + '|' + cw + '|' + cols.join();
  if (PIXOUT.has(key)) return PIXOUT.get(key);
  const idc = document.createElement('canvas'); idc.width = cw; idc.height = ch;
  const g = idc.getContext('2d', { willReadFrequently: true });
  g.setTransform(cw / w, 0, 0, ch / h, 0, 0);
  items.forEach((r, i) => { g.fillStyle = `rgb(${(i % 16) * 16 + 8},${Math.floor(i / 16) * 64 + 32},0)`; g.fill(new Path2D(r.d)); });
  const px = g.getImageData(0, 0, cw, ch).data, N = cw * ch, ids = new Int16Array(N);
  for (let k = 0; k < N; k++) {
    if (px[k * 4 + 3] < 110) { ids[k] = -1; continue; }
    const v = Math.round((px[k * 4] - 8) / 16) + 16 * Math.round((px[k * 4 + 1] - 32) / 64);
    ids[k] = v >= 0 && v < items.length ? v : -1;
  }
  const out = document.createElement('canvas'); out.width = cw; out.height = ch;
  const o = out.getContext('2d'), img = o.createImageData(cw, ch), d = img.data;
  const C = cols.map(hexRGB), line = hexRGB(BORDER), inner = hexRGB('#B48A5E'), sea = hexRGB('#7FC6EE'), wave = hexRGB('#A9DCF6'), shore = hexRGB('#9AD4F3');
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const k = y * cw + x, v = ids[k];
    const l = x > 0 ? ids[k - 1] : -1, r = x < cw - 1 ? ids[k + 1] : -1, u = y > 0 ? ids[k - cw] : -1, dn = y < ch - 1 ? ids[k + cw] : -1;
    let c;
    if (v < 0) c = (l >= 0 || r >= 0 || u >= 0 || dn >= 0) ? shore : (y % 9 === 4 && (x + (y >> 1) * 5) % 15 < 3) ? wave : sea;
    else if (l < 0 || r < 0 || u < 0 || dn < 0) c = line;
    else if ((l !== v && l < v) || (r !== v && r < v) || (u !== v && u < v) || (dn !== v && dn < v)) c = inner;
    else c = C[v];
    d[k * 4] = c[0]; d[k * 4 + 1] = c[1]; d[k * 4 + 2] = c[2]; d[k * 4 + 3] = 255;
  }
  o.putImageData(img, 0, 0);
  PIXOUT.set(key, out); if (PIXOUT.size > 12) PIXOUT.delete(PIXOUT.keys().next().value);
  return out;
}
function drawPix() {
  document.querySelectorAll('canvas[data-pix]').forEach((cv) => {
    const src = PIXSRC[cv.dataset.pix]; if (!src) return;
    const box = cv.parentNode, wmap = box.classList.contains('wmap');
    if (!wmap) box.style.width = '';
    const cssW = wmap ? parseFloat(box.style.width) : box.clientWidth;
    if (!cssW) return;
    const cw = Math.max(20, Math.floor(cssW / DOT)), ch = Math.round(cw * src.h / src.w);
    const dots = renderDots(src, cw, ch);
    cv.width = cw; cv.height = ch;
    const c = cv.getContext('2d'); c.imageSmoothingEnabled = false; c.drawImage(dots, 0, 0);
    cv.style.width = cw * DOT + 'px'; cv.style.height = ch * DOT + 'px';
    if (wmap) { box.style.width = cw * DOT + 'px'; scaleMarks(box, S.z); }
    else box.style.width = cw * DOT + (box.offsetWidth - box.clientWidth) + 'px';
  });
}
let pixResize = null;
window.addEventListener('resize', () => { clearTimeout(pixResize); pixResize = setTimeout(drawPix, 150); });
const selLine = (d, w) => `<path d="${d}" fill="none" stroke="${BORDER}" stroke-width="${w * 2}" stroke-linejoin="round" pointer-events="none"/><path d="${d}" fill="none" stroke="#FFD84A" stroke-width="${w}" stroke-linejoin="round" pointer-events="none"/>`;
const flagAt = (x, y, s) => `<image href="img/px/map_visited.png" data-fx="${x}" data-fy="${y}" data-fs="${s}" x="${(x - s * 0.28).toFixed(1)}" y="${(y - s * 0.9).toFixed(1)}" width="${s}" height="${s}" pointer-events="none"/>`;
/* 세계 지도를 확대해도 깃발·섬 표시가 같이 커지지 않게 */
function scaleMarks(box, z) {
  const k = Math.pow(z, 0.75);
  box.querySelectorAll('image[data-fs]').forEach((im) => { const s = im.dataset.fs / k, x = +im.dataset.fx, y = +im.dataset.fy; im.setAttribute('width', s); im.setAttribute('height', s); im.setAttribute('x', (x - s * 0.28).toFixed(2)); im.setAttribute('y', (y - s * 0.9).toFixed(2)); });
  box.querySelectorAll('circle[data-r]').forEach((c) => c.setAttribute('r', (c.dataset.r / k).toFixed(2)));
}

/* ================= 화면: 국내 ================= */
function vKr() {
  const K = S.kr.sido, st = krStats().sido, sel = S.sel.kr;
  const visited = Object.keys(st).length;
  const hit = K.items.map((i) => `<path class="r" data-act="selkr" data-k="${i.code}" d="${i.d}" fill="#000" fill-opacity="0"><title>${esc(i.name)}</title></path>`).join('');
  const s = sel && sidoBy(sel);
  const flags = K.items.filter((i) => st[i.code] && !isMetro(i.code) && i.f).map((i) => flagAt(i.f[0], i.f[1], 20)).join('');
  const chips = Object.entries(METRO).map(([c, [x, y]]) => `<button class="mlab${sel === c ? ' on' : st[c] ? ' vis' : ''}" style="left:${(x / K.w * 100).toFixed(2)}%;top:${(y / K.h * 100).toFixed(2)}%" data-act="selkr" data-k="${c}" aria-label="${esc(sidoBy(c).name)}">${esc(sidoBy(c).short)}</button>`).join('');
  let card = '<p class="note">지도에서 도를 누르세요. 특별·광역시는 이름표를 누르면 돼요.</p>';
  if (s) {
    const ts = tripsIn((p) => p.k === 'kr' && p.sido === sel);
    const pl = PL().filter((p) => p.area && p.area.k === 'kr' && p.area.sido === sel).length;
    card = `<div class="card"><div style="display:flex;align-items:baseline;gap:8px"><h2 style="margin:0;flex:1">${esc(s.name)}</h2><span class="mut" style="font-size:13px">여행 ${ts.length}번</span></div>
      ${ts.slice(0, 3).map(tripRow).join('') || '<p class="note">아직 이곳 여행 기록이 없어요.</p>'}
      <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap">
        ${isMetro(sel) ? '' : `<button class="btn sm dark" data-act="sido" data-k="${sel}">시·군 지도 ${ico.chev}</button>`}
        <button class="btn sm" data-act="places" data-a="${esc('kr|' + sel + '|')}">장소 ${pl}곳</button>
        ${RO() ? '' : `<button class="btn sm" data-act="new" data-a="${esc('kr|' + sel + '|')}">+ 기록</button>`}
      </div></div>`;
  }
  return top('국내 여행') + mapSeg() + whoBar() +
    `<div class="pad"><div class="mapbox" style="max-width:${K.w + 6}px">${pixMap(K.items, K.w, K.h, (i) => fillOf(st[i.code]))}
      <svg class="hit" viewBox="0 0 ${K.w} ${K.h}" preserveAspectRatio="none" role="img" aria-label="대한민국 시·도 지도">${hit}${s ? selLine(s.o, 2.4) : ''}${flags}</svg>
      <img class="mdeco" src="img/px/boat.png" alt="" style="left:4%;bottom:22%;width:17%">
      <img class="mdeco" src="img/px/lighthouse.png" alt="" style="right:3%;bottom:3%;width:16%">
      ${chips}
      <span class="badge" style="position:absolute;right:8px;top:8px">${px('map_visited')}${visited} / 17</span></div>${legend(false)}${card}</div>`;
}

/* ================= 화면: 도 → 시·군 ================= */
function vSido() {
  const code = S.view.code, G = S.kr.sigun[code], st = krStats().sigun;
  const sel = S.sel.sido[code];
  const fs = G.items.length > 25 ? 9 : 10.5;
  const hit = G.items.map((i, n) => `<path class="r" data-act="selsg" data-n="${n}" d="${i.d}" fill="#000" fill-opacity="0"><title>${esc(i.name)}</title></path>`).join('');
  const labels = G.items.map((i) => `<text x="${i.cx}" y="${i.cy}" text-anchor="middle" dominant-baseline="middle" font-size="${fs}" font-family="Jua, sans-serif" fill="${BORDER}" stroke="#FFFBF1" stroke-width="3" paint-order="stroke" pointer-events="none">${esc(i.name.replace(/(시|군)$/, ''))}</text>`).join('');
  const si = sel != null ? G.items[sel] : null;
  const visited = G.items.filter((i) => st[code + '|' + i.name]).length;
  let card = '<p class="note">지도에서 시·군을 누르세요.</p>';
  if (si) {
    const ts = tripsIn((p) => p.k === 'kr' && p.sido === code && p.sigun === si.name);
    const a = 'kr|' + code + '|' + si.name;
    const pl = PL().filter((p) => p.area && areaKey(p.area) === a).length;
    card = `<div class="card"><div style="display:flex;align-items:baseline;gap:8px"><h2 style="margin:0;flex:1">${esc(si.name)}</h2><span class="mut" style="font-size:13px">여행 ${ts.length}번</span></div>
      ${ts.map(tripRow).join('') || '<p class="note">아직 이곳 여행 기록이 없어요.</p>'}
      <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn sm dark" data-act="places" data-a="${esc(a)}">장소 모아보기 · ${pl}곳</button>${RO() ? '' : `<button class="btn sm" data-act="new" data-a="${esc(a)}">+ 기록</button>`}</div></div>`;
  }
  return top(G.name, '국내 여행') + whoBar() +
    `<div class="pad"><div class="mapbox" style="max-width:${G.w + 6}px">${pixMap(G.items, G.w, G.h, (i) => fillOf(st[code + '|' + i.name]))}
      <svg class="hit" viewBox="0 0 ${G.w} ${G.h}" preserveAspectRatio="none" role="img" aria-label="${esc(G.name)} 시·군 지도">${hit}${si ? selLine(si.o, 2.2) : ''}${labels}</svg>
      <span class="badge" style="position:absolute;right:8px;top:8px">${px('map_visited')}${visited} / ${G.items.length}</span></div>${legend(false)}${card}</div>`;
}

/* ================= 화면: 해외 ================= */
function worldStats() {
  const r = {};
  T().forEach((t) => (t.places || []).forEach((p) => { if (p.k !== 'w') return; const a = r[p.region] || (r[p.region] = { n: 0, last: '' }); a.n++; if (tripEnd(t) > a.last) a.last = tripEnd(t); }));
  const ranked = Object.keys(r).sort((a, b) => r[b].last.localeCompare(r[a].last));
  return { r, color: (name) => { const i = ranked.indexOf(name); return i < 0 ? PAPER : PAL[Math.min(i, 3)]; } };
}
function countryStats() {
  const m = {};
  T().forEach((t) => (t.places || []).forEach((p) => {
    if (p.k !== 'w') return;
    const key = p.country ? 'c|' + p.country : 'r|' + p.region;
    const a = m[key] || (m[key] = { name: p.country || p.region, country: p.country || '', iso: p.iso, region: p.region, n: 0, last: '', seen: {} });
    if (!a.seen[t.id]) { a.seen[t.id] = 1; a.n++; }
    if (tripEnd(t) > a.last) a.last = tripEnd(t);
  }));
  return Object.values(m).sort((a, b) => b.n - a.n || b.last.localeCompare(a.last));
}
function vWorld() {
  const W = S.world, ws = worldStats(), sel = S.sel.world, z = S.z, selC = sel && S.sel.country;
  const hit = W.items.filter((i) => i.name !== '한국').map((i) => `<path class="r" data-act="selw" data-k="${esc(i.name)}" d="${i.d}" fill="#000" fill-opacity="0"><title>${esc(i.name)}</title></path>`).join('');
  const markTo = { '괌·사이판': '태평양 섬', '하와이': '북미', '몰디브': '남아시아', '피지': '태평양 섬', '대만': '대만' };
  const marks = Object.entries(W.marks).filter(([n]) => markTo[n]).map(([n, [x, y]]) => `<circle class="r" data-act="selw" data-k="${markTo[n]}" cx="${x}" cy="${y}" r="3.2" data-r="3.2" fill="${ws.r[markTo[n]] ? PAL[1] : PAPER}" stroke="${BORDER}" stroke-width="1"><title>${n}</title></circle>`).join('');
  const flags = W.items.filter((i) => i.name !== '한국' && ws.r[i.name] && i.f).map((i) => flagAt(i.f[0], i.f[1], 11)).join('');
  const si = sel && W.items.find((i) => i.name === sel);
  let card = '<p class="note">지도에서 권역을 누르세요. 오른쪽 위 목록 버튼이나 아래 나라 목록으로도 고를 수 있어요.</p>';
  if (sel) {
    const ts = tripsIn((p) => p.k === 'w' && p.region === sel && (!selC || p.country === selC));
    const a = 'w|' + sel + '|';
    const pl = PL().filter((p) => p.area && areaKey(p.area) === a && (!selC || p.area.country === selC)).length;
    const c = selC && window.COUNTRIES.find((x) => x[0] === selC);
    card = `<div class="card"><div style="display:flex;align-items:baseline;gap:8px"><h2 style="margin:0;flex:1">${c ? flag(c[1]) + ' ' : ''}${esc(selC || sel)}</h2><span class="mut" style="font-size:13px">${selC ? esc(sel) + ' · ' : ''}여행 ${ts.length}번</span></div>
      ${ts.map(tripRow).join('') || `<div class="empty">${px('empty_record')}아직 안 가 본 곳이에요</div>`}
      <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn sm dark" data-act="places" data-a="${esc(a)}">장소 모아보기 · ${pl}곳</button>${RO() ? '' : `<button class="btn sm" data-act="new" data-a="${esc(a)}">+ 기록</button>`}</div></div>`;
  }
  const cs = countryStats();
  const legacy = T().filter((t) => (t.places || []).some((p) => p.k === 'w' && p.region === '동아시아')).length;
  const right = `<button class="ib" data-act="menu" aria-label="권역 목록으로 고르기">${ico.list}</button>`;
  return top('해외 여행', Object.keys(ws.r).filter((r) => r !== '동아시아').length + ' / ' + REGION_N() + ' 권역', right) + mapSeg() + whoBar() +
    `<div class="pad"><div style="position:relative;margin-top:8px"><div class="wbox" id="wbox"><div class="wmap" style="width:${Math.round(W.w * z * 1.05)}px">${pixMap(W.items, W.w, W.h, (i) => (i.name === '한국' ? '#E9DFC8' : ws.color(i.name)))}
      <svg class="hit" viewBox="0 0 ${W.w} ${W.h}" preserveAspectRatio="none" role="img" aria-label="세계 권역 지도">${hit}${si ? selLine(si.o, 1.4) : ''}${marks}${flags}</svg></div></div>
      <img class="mdeco" src="img/px/airplane.png" alt="" style="left:10px;top:8px;width:64px">
      <div class="zoom"><button data-act="zoom" data-f="1.35" aria-label="확대">+</button><button data-act="zoom" data-f="0.74" aria-label="축소">−</button></div></div>
      ${legend(true)}
      ${legacy ? `<div class="card" style="border-style:dashed"><b>나라를 고르지 않은 '동아시아' 여행이 ${legacy}개 있어요</b><p class="note" style="margin:4px 0 0">동아시아가 일본, 중국, 대만으로 나뉘었어요. 여행 고치기에서 여행지를 다시 골라 주세요.</p></div>` : ''}
      ${card}
      ${cs.length ? `<section class="sec"><h2>다녀온 나라</h2>${cs.map((c) => `<button class="row" data-act="selc" data-k="${esc(c.region)}" data-c="${esc(c.country)}"><span class="flag" aria-hidden="true">${flag(c.iso) || '🌏'}</span><span class="t"><b>${esc(c.name)}</b><small>${esc(c.region)} · 최근 ${esc(dot(c.last.slice(0, 7)))}</small></span><span class="tf" style="font-size:18px;color:var(--woodd)">${c.n}회</span>${ico.chev}</button>`).join('')}</section>` : ''}
    </div>`;
}
function drawerHtml() {
  const ws = worldStats();
  return `<button class="scrim" data-act="menuclose" aria-label="목록 닫기"></button><aside class="drawer" aria-label="권역 목록">
    <div style="display:flex;align-items:center"><h2 style="flex:1;margin:0">권역으로 고르기</h2><button class="ib plain" data-act="menuclose" aria-label="닫기">${ico.close}</button></div>
    ${Object.entries(window.REGIONS).map(([c, rs]) => `<p class="note" style="font-weight:700;margin:12px 0 2px">${c}</p>` + rs.map((r) => {
      const st = ws.r[r];
      return `<button class="opt${S.sel.world === r ? ' on' : ''}" data-act="selw" data-k="${esc(r)}" data-close="1"><i style="background:${ws.color(r)}"></i><span style="flex:1">${esc(r)}</span><span class="mut" style="font-size:12px">${st ? dot(st.last.slice(0, 7)) : ''}</span></button>`;
    }).join('')).join('')}</aside>`;
}

/* ================= 화면: 여행 상세 ================= */
function vTrip() {
  const t = S.trips.find((x) => x.id === S.view.id);
  if (!t) return top('여행') + '<p class="empty">여행을 찾을 수 없어요.</p>';
  const cover = (t.photos || [])[0];
  const fam = famOf(t);
  const pl = S.places.flatMap((p) => p.visits.filter((v) => v.tripId === t.id).map((v) => ({ p, v })));
  const right = RO() ? '' : `<button class="ib" data-act="share" aria-label="공유 링크">${ico.share}</button><button class="ib" data-act="edit" data-id="${esc(t.id)}" aria-label="수정">${ico.edit}</button>`;
  const tapes = ['tape_yellow', 'tape_blue', 'tape_pink'];
  return top('여행 상세', '', right) + `
  <div class="polar"><img class="tape" src="img/px/${tapes[(t.id || '').length % 3]}.png" alt=""><div class="pic">${cover ? bigImg(cover, 'alt="대표 사진" data-act="lb" data-scope="trip" data-i="0"') : '<img src="img/px/input_camera.png" alt="" style="width:64px;height:64px;object-fit:contain"><span class="mut" style="font-size:14px;margin-left:8px">사진이 없어요</span>'}</div></div>
  <div class="pad" style="margin-top:20px">
    <h1 style="margin:0;font-size:28px;line-height:1.2;color:var(--woodd)">${esc(t.title)}</h1>
    <p class="meta">${px('input_calendar')}${esc(range(t))} · ${nights(t)}</p>
    <p class="meta" style="align-items:flex-start">${px('input_pin')}<span>${(t.places || []).map((p) => (p.k === 'w' ? flag(p.iso) + ' ' : '') + esc(areaLabel(p) || p.region)).join(', ')}</span></p>
    ${fam.length ? `<div class="chips" style="margin-top:10px" aria-label="함께 간 가족">${fam.map((f) => { const a = ageAt(f, t); return `<button class="chip on" data-act="person" data-id="${esc(f.id)}" aria-label="${esc(f.name)} 여행 연표 보기">${avatar(f, 24)}${esc(f.name)}${a != null ? ' ' + a + '살' : ''}</button>`; }).join('')}</div>` : ''}
    ${t.memo ? `<section class="sec"><div class="lab">${px('input_memo')}여행 이야기</div><div class="story">${esc(t.memo)}</div></section>` : ''}
    ${(t.photos || []).length ? `<section class="sec"><div style="display:flex;align-items:center;gap:8px;margin-bottom:8px"><div class="lab" style="flex:1;margin:0">${px('input_camera')}여행 사진 <span class="mut" style="font-size:14px">${t.photos.length}장</span></div><button class="btn sm" data-act="ssplay" data-trip="${esc(t.id)}">${px('action_slideshow')}슬라이드쇼</button></div><div class="grid4">${t.photos.map((p, i) => `<button class="ph" data-act="lb" data-scope="trip" data-i="${i}" aria-label="사진 ${i + 1} 크게 보기"><img src="${esc(photoUrl(p.thumb || p.id))}" alt="" loading="lazy"></button>`).join('')}</div></section>` : ''}
    <section class="sec"><div style="display:flex;align-items:center"><div class="lab" style="flex:1;margin:0">${px('map_selected')}다녀온 장소 <span class="mut" style="font-size:14px">${pl.length}곳</span></div>${RO() ? '' : `<button class="btn sm" data-act="visitadd" data-trip="${esc(t.id)}">+ 장소</button>`}</div>
      ${pl.map(({ p, v }) => visitRowShort(p, v)).join('') || (RO() ? '<p class="note">등록된 장소가 없어요.</p>' : '<p class="note">식당, 카페, 명소 같은 장소를 남겨 두면 지역별로 모아 볼 수 있어요.</p>')}</section>
    ${RO() ? '' : `<div style="margin-top:28px"><button class="btn" data-act="deltrip" data-id="${esc(t.id)}" style="border-style:dashed">${px('action_delete')}이 여행 지우기</button></div>`}
  </div>`;
}
function placeRow(p) {
  const st = placeStats(p);
  const gone = p.closed && p.closed.kind;
  return `<button class="row${gone ? ' gone' : ''}" data-act="place" data-id="${esc(p.id)}">${typeIco(p.type)}<span class="t"><b>${esc(p.name)}${gone ? `<span class="gonetag">${esc(gone)}</span>` : ''}</b><small>${p.address ? esc(p.address) + ' · ' : ''}${st.avg ? '<span style="color:var(--c0)">★ ' + st.avg.toFixed(1) + '</span> · ' : ''}방문 ${st.n}번${st.last ? ' · 최근 ' + esc(dot(st.last)) : ''}</small></span>${ico.chev}</button>`;
}
function visitRowShort(p, v) {
  const gone = p.closed && p.closed.kind;
  return `<button class="row${gone ? ' gone' : ''}" data-act="place" data-id="${esc(p.id)}">${typeIco(p.type)}<span class="t"><b>${esc(p.name)}${gone ? `<span class="gonetag">${esc(gone)}</span>` : ''}</b><small><span style="color:var(--c0)">${v.rating ? starText(v.rating) : ''}</span>${v.rating && v.memo ? ' · ' : ''}${esc(v.memo || '')}</small></span>${ico.chev}</button>`;
}

/* ================= 화면: 장소 하나 (방문 기록) ================= */
function vPlace() {
  const p = S.places.find((x) => x.id === S.view.id);
  if (!p) return top('장소') + '<p class="empty">장소를 찾을 수 없어요.</p>';
  const st = placeStats(p);
  const vs = p.visits.slice().sort((a, b) => b.date.localeCompare(a.date));
  const gone = closedText(p);
  return top(p.name, areaLabel(p.area) || p.area.region, RO() ? '' : `<button class="ib" data-act="placeedit" data-id="${esc(p.id)}" aria-label="장소 정보 고치기">${ico.edit}</button>`) + `<div class="pad">
    <div style="display:flex;align-items:center;gap:10px;margin-top:6px">${typeIco(p.type)}<b class="tf" style="font-size:16px;color:var(--woodd)">${esc(p.type)}</b>${gone ? `<span class="gonetag" style="margin:0">${esc(p.closed.kind)}</span>` : ''}
      <span style="font-size:20px;color:var(--c0);font-weight:700">${st.avg ? '★ ' + st.avg.toFixed(1) : ''}</span><span class="mut">방문 ${st.n}번</span></div>
    ${gone ? `<div class="card" style="border-style:dashed;padding:10px 14px"><b>${esc(gone)}</b>${p.closed.note ? `<p class="mut" style="margin:2px 0 0;font-size:14px">${esc(p.closed.note)}</p>` : ''}</div>` : ''}
    ${p.address ? `<p style="margin:12px 0 0;font-size:15px">${esc(p.address)}</p>` : ''}
    <a class="btn sm" href="${esc(mapHref(p))}" target="_blank" rel="noopener" style="display:inline-flex;margin-top:8px">${p.area && p.area.k === 'w' ? '구글 지도' : '네이버 지도'}에서 보기</a>
    ${RO() ? '' : `<div style="margin-top:14px"><button class="btn dark" data-act="visitadd" data-place="${esc(p.id)}">+ 이번 방문 기록하기</button></div>`}
    <section class="sec"><h2>방문 기록</h2>
    ${vs.map((v) => { const t = v.tripId && S.trips.find((x) => x.id === v.tripId); return `<article class="card" style="margin-top:10px">
      <div style="display:flex;align-items:center;gap:8px"><b style="flex:1">${esc(dot(v.date))}</b><span style="color:var(--c0);letter-spacing:1px" aria-label="별 ${v.rating || 0}개">${starText(v.rating)}</span>
        ${RO() ? '' : `<button class="ib" style="width:36px;height:36px" data-act="visitedit" data-place="${esc(p.id)}" data-visit="${esc(v.id)}" aria-label="이 방문 고치기">${ico.edit}</button>`}</div>
      ${v.memo ? `<p style="margin:6px 0 0;white-space:pre-wrap">${esc(v.memo)}</p>` : ''}
      ${(v.photos || []).length ? `<div class="grid4" style="margin-top:8px">${v.photos.map((ph, i) => `<button class="ph" data-act="lb" data-scope="visit" data-place="${esc(p.id)}" data-visit="${esc(v.id)}" data-i="${i}" aria-label="사진 크게 보기"><img src="${esc(photoUrl(ph.thumb || ph.id))}" alt=""></button>`).join('')}</div>` : ''}
      ${t ? `<button class="chip ghost" style="margin-top:8px" data-act="trip" data-id="${esc(t.id)}">여행 · ${esc(t.title)}</button>` : ''}
    </article>`; }).join('') || '<p class="note">아직 방문 기록이 없어요.</p>'}</section>
    ${RO() ? '</div>' : `<div style="margin-top:24px"><button class="btn" data-act="pdel" data-id="${esc(p.id)}" style="border-style:dashed">이 장소 지우기</button></div></div>`}`;
}

/* ================= 화면: 장소 모아보기 ================= */
function areaFromKey(a) { const [k, x, y] = a.split('|'); return k === 'kr' ? { k: 'kr', sido: x, sigun: y || null } : { k: 'w', region: x }; }
function vPlaces() {
  const a = S.view.a, area = areaFromKey(a);
  const all = PL().filter((p) => p.area && (areaKey(p.area) === a || (area.k === 'kr' && !area.sigun && p.area.k === 'kr' && p.area.sido === area.sido)));
  const f = S.filter;
  const list = (f === '전체' ? all : all.filter((p) => p.type === f)).sort((x, y) => (!!(x.closed && x.closed.kind) - !!(y.closed && y.closed.kind)) || (placeStats(y).avg - placeStats(x).avg) || placeStats(y).last.localeCompare(placeStats(x).last));
  const title = area.k === 'kr' ? (area.sigun || sidoBy(area.sido).name) : area.region;
  return top(title + ' 장소', area.k === 'kr' && area.sigun ? sidoBy(area.sido).name : '') + `<div class="pad">
    <div class="chips" role="group" aria-label="장소 유형" style="flex-wrap:nowrap;overflow-x:auto;padding:4px 0">${['전체'].concat(TYPES).map((t) => {
      const n = t === '전체' ? all.length : all.filter((p) => p.type === t).length;
      return `<button class="chip${f === t ? ' on' : ''}" style="flex:none" data-act="filter" data-t="${t}" aria-pressed="${f === t}">${t} ${n}</button>`;
    }).join('')}</div>
    ${list.map(placeRow).join('') || '<div class="empty"><img src="img/px/empty_record.png" alt="">아직 등록한 장소가 없어요</div>'}
    ${RO() ? '' : `<div style="margin-top:18px"><button class="btn dark" data-act="visitadd" data-a="${esc(a)}">+ 장소 등록</button></div>`}</div>`;
}

/* ================= 화면: 기록하기 ================= */
function newDraft(t, a) {
  const d = t ? JSON.parse(JSON.stringify(Object.assign({ pendingVisits: [] }, t, { photos: (t.photos || []).map((p) => Object.assign({}, p)) }))) :
    { id: null, title: '', start: today(), end: today(), places: a ? [areaFromKeyFull(a)] : [], family: S.family.filter((f) => f.def !== false).map((f) => f.id), memo: '', photos: [], pendingVisits: [] };
  d.shareIn = t ? S.shares.filter((s) => s.scope === 'some' && (s.trips || []).includes(t.id)).map((s) => s.id) : [];
  return d;
}
function areaFromKeyFull(a) { const r = areaFromKey(a); return r.k === 'w' ? Object.assign(r, { country: '', iso: '' }) : r; }
function vEdit() {
  const d = S.draft;
  const n = d.photos.length;
  const ph = d.photos.map((p, i) => d.reorder
    ? `<div class="ph" data-dg="ph" data-di="${i}"><img src="${esc(p.url || photoUrl(p.thumb || p.id))}" alt="" draggable="false">${i === 0 ? '<span class="cv">대표</span>' : ''}<div class="mv"><button type="button" data-act="phmove" data-i="${i}" data-d="-1" aria-label="사진 ${i + 1} 앞으로" ${i ? '' : 'disabled'}>◀</button><button type="button" data-act="phmove" data-i="${i}" data-d="1" aria-label="사진 ${i + 1} 뒤로" ${i < n - 1 ? '' : 'disabled'}>▶</button></div></div>`
    : `<div class="ph"><img src="${esc(p.url || photoUrl(p.thumb || p.id))}" alt="" data-act="cover" data-i="${i}">${i === 0 ? '<span class="cv">대표</span>' : ''}<button class="x" data-act="rmphoto" data-i="${i}" aria-label="사진 빼기">×</button></div>`).join('');
  const linked = S.places.flatMap((p) => p.visits.filter((v) => d.id && v.tripId === d.id).map((v) => ({ name: p.name, type: p.type, area: p.area, rating: v.rating })))
    .concat((d.pendingVisits || []).map((x) => { const p = x.placeId && S.places.find((y) => y.id === x.placeId); return { name: p ? p.name : x.newPlace.name, type: p ? p.type : x.newPlace.type, area: p ? p.area : x.newPlace.area, rating: x.visit.rating }; }));
  const max = photoMax(d.start, d.end), over = d.photos.length > max;
  return top(d.id ? '여행 고치기' : '여행 등록', '', `<button class="ib tf" data-act="save" style="width:auto;padding:0 12px;font-size:17px;color:var(--woodd)">저장</button>`) + `<img src="img/px/register_scene.webp" alt="" style="display:block;width:100%">
    <form class="pad" id="ef" onsubmit="return false"><div class="card" style="margin-top:-6px">
    <section><div class="lab"><label for="tt" style="display:flex;align-items:center;gap:8px">${px('input_flag')}여행 제목</label></div><input id="tt" class="inp" data-bind="title" value="${esc(d.title)}" placeholder="예: 제주도 가족 여행" maxlength="60"></section>
    <section class="sec"><div class="lab">${px('input_calendar')}여행 일정</div><div style="display:grid;grid-template-columns:1fr auto 1fr;gap:6px;align-items:center"><input id="ts" type="date" class="inp" data-bind="start" value="${esc(d.start)}" aria-label="출발"><span class="tf" style="color:var(--woodd)">~</span><input id="te" type="date" class="inp" data-bind="end" value="${esc(d.end)}" aria-label="도착"></div><p class="note">${nights({ start: d.start, end: d.end })}</p></section>
    <section class="sec"><div class="lab">${px('input_pin')}여행 지역</div><div class="chips">${d.places.map((p, i) => `<span class="chip">${p.k === 'w' ? flag(p.iso) + ' ' : ''}${esc(areaLabel(p) || p.region)}<button type="button" class="ib plain" style="width:28px;height:28px" data-act="rmplace" data-i="${i}" aria-label="여행지 빼기">×</button></span>`).join('')}<button type="button" class="chip ghost" data-act="pick">+ 여행지 추가</button></div></section>
    <section class="sec"><div style="display:flex;align-items:center;gap:8px"><div class="lab" style="flex:1;margin:0">${px('input_camera')}사진 추가</div><span class="tf" style="color:var(--woodd)">${d.photos.length} / ${max}장</span>${n > 1 ? `<button type="button" class="btn sm${d.reorder ? ' dark' : ''}" data-act="phorder">${d.reorder ? '완료' : '순서 바꾸기'}</button>` : ''}</div>
      <p class="note" style="margin:0 0 8px${over ? ';color:#A33;font-weight:700' : ''}">${over ? '사진이 ' + (d.photos.length - max) + '장 많아요. 빼야 저장할 수 있어요. ' : ''}${d.reorder ? '사진을 끌어서 옮기거나 ◀ ▶를 누르세요. 맨 앞 사진이 대표 사진이에요.' : `하루 ${PER_DAY}장씩, 이 여행은 ${tripDays(d.start, d.end)}일이라 최대 ${max}장 · 사진을 누르면 대표 사진이 돼요`}</p>
      <div class="grid4${d.reorder ? ' reorder' : ''}">${!d.reorder && d.photos.length < max ? `<label class="ph add" for="fileIn">${px('input_camera')}여러 장 추가</label>` : ''}${ph}</div>
      <input id="fileIn" type="file" accept="image/*" multiple hidden></section>
    <section class="sec"><div class="lab">${px('tab_home')}함께 간 가족</div>${S.family.length ? `<div class="chips">${S.family.map((f) => { const on = d.family.includes(f.id), a = age(f.birth, d.start); return `<button type="button" class="chip${on ? ' on' : ''}" data-act="fam" data-id="${esc(f.id)}" aria-pressed="${on}">${avatar(f, 24)}${esc(f.name)}${a != null ? ' · ' + a + '살' : ''}</button>`; }).join('')}</div><p class="note">출발일 기준 나이가 자동으로 붙어요.</p>` : `<p class="note">설정에서 가족과 생일을 넣으면 여기서 고를 수 있어요.</p>`}</section>
    <section class="sec"><div style="display:flex;align-items:center"><div class="lab" style="flex:1;margin:0">${px('map_selected')}다녀온 장소 <span class="mut" style="font-size:14px">${linked.length}곳</span></div><button type="button" class="btn sm" data-act="visitadd" data-draft="1">+ 장소</button></div>${linked.map((p) => `<div class="row">${typeIco(p.type)}<span class="t"><b>${esc(p.name)}</b><small>${esc(areaLabel(p.area))}${p.rating ? ' · <span style="color:var(--c0)">' + starText(p.rating) + '</span>' : ''}</small></span></div>`).join('')}</section>
    ${S.shares.some((s) => s.scope === 'some') ? `<section class="sec"><label class="f">공유 링크에 넣기</label><div class="chips">${S.shares.filter((s) => s.scope === 'some').map((s) => { const on = d.shareIn.includes(s.id); return `<button type="button" class="chip${on ? ' on' : ''}" data-act="dshare" data-id="${esc(s.id)}" aria-pressed="${on}">${esc(s.name)}</button>`; }).join('')}</div><p class="note">'전체 여행' 링크에는 고르지 않아도 자동으로 들어가요.</p></section>` : ''}
    <section class="sec"><div class="lab"><label for="tm" style="display:flex;align-items:center;gap:8px">${px('input_memo')}여행 이야기</label></div><textarea id="tm" class="inp" data-bind="memo" placeholder="이번 여행에서 기억에 남는 순간을 자유롭게 적어 보세요. ♡">${esc(d.memo)}</textarea></section>
    </div>
    <div class="sec" style="position:relative;padding-bottom:70px"><button type="button" class="btn dark" data-act="save" style="font-size:21px">저장하기</button>
      <img src="img/px/cat.png" alt="" style="position:absolute;right:-6px;bottom:0;width:78px;pointer-events:none"></div></form>`;
}
function pickHtml() {
  const P = S.pick;
  let body = '';
  if (P.tab === 'kr' && !P.sido) {
    body = `<div class="chips">${S.kr.sido.items.map((s) => `<button class="chip" data-act="pksido" data-k="${s.code}">${esc(s.short)}</button>`).join('')}</div><p class="note">특별·광역시는 바로 추가돼요.</p>`;
  } else if (P.tab === 'kr') {
    const G = S.kr.sigun[P.sido];
    body = `<button class="chip ghost" data-act="pkback">← 시·도 다시 고르기</button><h2 style="margin:12px 0 8px">${esc(G.name)}</h2><div class="chips">${G.items.map((i) => i.name).sort().map((n) => `<button class="chip" data-act="pksigun" data-n="${esc(n)}">${esc(n)}</button>`).join('')}</div>`;
  } else if (!P.region) {
    body = Object.entries(window.REGIONS).map(([c, rs]) => `<p class="note" style="font-weight:700;margin:12px 0 6px">${c}</p><div class="chips">${rs.map((r) => `<button class="chip" data-act="pkregion" data-k="${esc(r)}">${esc(r)}</button>`).join('')}</div>`).join('');
  } else {
    body = `<button class="chip ghost" data-act="pkback">← 권역 다시 고르기</button><h2 style="margin:12px 0 8px">${esc(P.region)}</h2><div class="chips">${window.COUNTRIES.filter((c) => c[2] === P.region).map((c) => `<button class="chip" data-act="pkcountry" data-n="${esc(c[0])}">${flag(c[1])} ${esc(c[0])}</button>`).join('')}</div>
      <label class="f" for="pkc" style="margin-top:14px">목록에 없으면 직접 입력</label><div style="display:flex;gap:8px"><input id="pkc" class="inp" placeholder="나라 이름"><button class="btn sm dark" data-act="pkcustom">추가</button></div>`;
  }
  return `<button class="scrim" data-act="ovclose" aria-label="닫기"></button><section class="sheet" role="dialog" aria-label="여행지 고르기"><div class="grab"></div>
    <div class="chips" style="margin-bottom:12px"><button class="chip${P.tab === 'kr' ? ' on' : ''}" data-act="pktab" data-t="kr">국내</button><button class="chip${P.tab === 'w' ? ' on' : ''}" data-act="pktab" data-t="w">해외</button></div>${body}</section>`;
}

/* ================= 장소 시트 ================= */
function placeSheet() {
  const P = S.ov.place, ck = (P.closed && P.closed.kind) || '';
  return `<button class="scrim" data-act="ovclose" aria-label="닫기"></button><section class="sheet" role="dialog" aria-label="장소 정보 고치기"><div class="grab"></div>
    <h2>장소 정보</h2>
    <label class="f" for="pn">장소 이름</label><input id="pn" class="inp" data-pbind="name" value="${esc(P.name)}" maxlength="60">
    <label class="f" style="margin-top:14px">유형</label><div class="chips">${TYPES.map((t) => `<button class="chip${P.type === t ? ' on' : ''}" data-act="ptype" data-t="${t}" aria-pressed="${P.type === t}">${t}</button>`).join('')}</div>
    <label class="f" style="margin-top:14px">지역</label><div class="chips"><span class="chip on">${P.area && P.area.k === 'w' && P.area.iso ? flag(P.area.iso) + ' ' : ''}${esc(areaLabel(P.area) || (P.area && P.area.region) || '')}</span><button class="chip ghost" data-act="parea">지역 바꾸기</button></div>
    <label class="f" for="pa" style="margin-top:14px">주소 <span class="mut" style="font-weight:500">· 안 적어도 돼요</span></label><input id="pa" class="inp" data-pbind="address" value="${esc(P.address || '')}" placeholder="예: 강원 강릉시 초당순두부길 77" maxlength="120">
    <label class="f" style="margin-top:14px">지금 상태</label><div class="chips">${['영업 중'].concat(CLOSED).map((k) => { const on = k === '영업 중' ? !ck : ck === k; return `<button class="chip${on ? ' on' : ''}" data-act="pclosed" data-k="${k}" aria-pressed="${on}">${k}</button>`; }).join('')}</div>
    ${ck ? `<label class="f" for="pcs" style="margin-top:12px">언제부터 <span class="mut" style="font-weight:500">· 모르면 비워 두세요</span></label><input id="pcs" type="month" class="inp" data-cbind="since" value="${esc(P.closed.since || '')}">
      <label class="f" for="pcn" style="margin-top:12px">메모</label><input id="pcn" class="inp" data-cbind="note" value="${esc(P.closed.note || '')}" placeholder="${ck === '이전' ? '예: 길 건너 새 건물로 옮김' : '예: 2025년 봄에 문 닫음'}" maxlength="80">` : ''}
    <p class="note">없어진 곳도 방문 기록, 별점, 사진은 그대로 남아요. 목록에서는 회색으로 맨 아래에 보여요.</p>
    <div style="margin-top:14px"><button class="btn dark" data-act="psave">저장</button></div></section>`;
}
function starsHtml(n) {
  return `<div role="group" aria-label="별점" style="display:flex;gap:2px">${[1, 2, 3, 4, 5].map((i) => `<button type="button" class="ib" data-act="vstar" data-n="${i}" aria-label="별 ${i}개" aria-pressed="${n === i}" style="font-size:30px;color:${i <= n ? 'var(--c0)' : '#C9C5BB'}">${i <= n ? '★' : '☆'}</button>`).join('')}</div>`;
}
function visitSheet() {
  const o = S.ov, v = o.visit, np = o.newPlace;
  const chosen = o.placeId && S.places.find((p) => p.id === o.placeId);
  const nPh = (v.photos || []).length + (v.newPhotos || []).length;
  let head = '';
  if (o.editing || o.fixed) head = `<h2>${esc(chosen.name)} <span class="mut" style="font-size:14px;font-weight:500">${o.editing ? '방문 고치기' : '방문 기록'}</span></h2>`;
  else {
    head = `<h2>장소 기록</h2>${o.choices.length ? `<label class="f">다시 간 곳이면 고르세요</label><div class="chips" style="margin-bottom:12px">${o.choices.map((p) => `<button class="chip${o.placeId === p.id ? ' on' : ''}" data-act="vchoose" data-id="${esc(p.id)}">${esc(p.name)}${p.closed && p.closed.kind ? ' (' + esc(p.closed.kind) + ')' : ''}</button>`).join('')}<button class="chip ghost${!o.placeId ? ' on' : ''}" data-act="vchoose" data-id="">+ 새 장소</button></div>` : ''}
    ${!o.placeId ? `<label class="f" for="pn">장소 이름</label><input id="pn" class="inp" data-npbind="name" value="${esc(np.name)}" maxlength="60">
      <label class="f" style="margin-top:14px">유형</label><div class="chips">${TYPES.map((t) => `<button class="chip${np.type === t ? ' on' : ''}" data-act="vtype" data-t="${t}" aria-pressed="${np.type === t}">${t}</button>`).join('')}</div>
      <label class="f" style="margin-top:14px">지역</label><div class="chips">${o.areas.map((a, i) => `<button class="chip${np.area && areaKey(a) === areaKey(np.area) && (a.country || '') === (np.area.country || '') ? ' on' : ''}" data-act="varea" data-i="${i}">${esc(areaLabel(a) || a.region)}</button>`).join('')}<button class="chip ghost" data-act="vareapick">+ 다른 지역</button></div>
      <label class="f" for="pa2" style="margin-top:14px">주소 <span class="mut" style="font-weight:500">· 안 적어도 돼요</span></label><input id="pa2" class="inp" data-npbind="address" value="${esc(np.address || '')}" placeholder="예: 강원 강릉시 초당순두부길 77" maxlength="120">` : ''}`;
  }
  return `<button class="scrim" data-act="ovclose" aria-label="닫기"></button><section class="sheet" role="dialog" aria-label="장소 방문 기록"><div class="grab"></div>${head}
    <div style="display:grid;grid-template-columns:1fr;gap:4px;margin-top:14px"><label class="f" for="vd">방문한 날</label><input id="vd" type="date" class="inp" data-vbind="date" value="${esc(v.date)}"></div>
    <label class="f" style="margin-top:14px">별점</label>${starsHtml(v.rating)}
    <label class="f" for="vm" style="margin-top:10px">한 줄 평</label><textarea id="vm" class="inp" data-vbind="memo" style="min-height:70px" placeholder="예: 아침 순두부, 아이들도 잘 먹음">${esc(v.memo)}</textarea>
    <label class="f" style="margin-top:14px">사진 <span class="mut" style="font-weight:500">${nPh} / ${VISIT_PHOTOS}장 · 안 넣어도 돼요</span></label>
    <div class="grid4">${(() => { const olds = (v.photos || []).map((p, i) => `<div class="ph"><img src="${esc(photoUrl(p.thumb || p.id))}" alt=""><button class="x" data-act="vrmphoto" data-old="1" data-i="${i}" aria-label="사진 빼기">×</button></div>`), news = (v.newPhotos || []).map((p, i) => `<div class="ph"><img src="${esc(p.url)}" alt=""><button class="x" data-act="vrmphoto" data-i="${i}" aria-label="사진 빼기">×</button></div>`); return (v.newFirst ? news.concat(olds) : olds.concat(news)).join(''); })()}${nPh < VISIT_PHOTOS ? `<label class="ph add" for="visitFile">${ico.plus}추가</label>` : ''}</div>
    ${nPh === 2 ? '<button class="chip ghost" data-act="vswap" style="margin-top:8px">⇄ 사진 앞뒤 바꾸기</button>' : ''}
    <input id="visitFile" type="file" accept="image/*" multiple hidden>
    <div style="display:flex;gap:8px;margin-top:18px">${o.editing ? '<button class="btn" data-act="vdel" style="border-style:dashed">이 방문 지우기</button>' : ''}<button class="btn dark" data-act="vsave">저장</button></div></section>`;
}

/* ================= 저장 완료 / 설정 ================= */
function vSaved() {
  const t = S.trips.find((x) => x.id === S.view.id) || {};
  return `<div class="pad" style="text-align:center;padding-top:70px"><img src="img/px/save_complete.png" alt="" style="width:230px"><h1 style="font-size:28px;margin:14px 0 4px;color:var(--woodd)">저장 완료!</h1>
    <p class="mut" style="margin:0">${esc(t.title)} · ${esc(range(t))}<br>${esc((t.places || []).map(areaLabel).join(', '))} 지도에 칠해졌어요</p>
    <div style="display:flex;flex-direction:column;gap:10px;margin-top:40px"><button class="btn dark" data-act="mapof" data-id="${esc(t.id)}">지도에서 보기</button><button class="btn" data-act="tripreplace" data-id="${esc(t.id)}">여행 기록 보기</button><button class="btn" data-act="home" style="border:none">홈으로</button></div></div>`;
}
function vSettings() {
  return top('설정') + `<div class="pad">
    <section class="sec" style="margin-top:6px">${famSection()}</section>
    <section class="sec"><h2>저장</h2><p style="margin:0;font-size:14px">${esc(S.store ? S.store.label : '저장할 수 없음')}</p>
      <p class="note">${S.store && S.store.kind === 'drive' ? '드라이브의 data.json에 기록이, photos 폴더에 사진 원본이 저장돼요. backup 폴더에 주 1회 사본이 쌓여요.' : '구글 드라이브 버전으로 옮길 때는 아래 \'기록 내용 복사\'로 옮길 수 있어요.'}</p>
      <div style="display:flex;flex-direction:column;gap:8px;margin-top:12px">
        <button class="btn dark" data-act="backup">전체 백업 파일 만들기 (사진 포함)</button>
        ${(() => { const n = needPrev().length; return n ? `<button class="btn" data-act="regenprev">사진 미리보기 고화질로 다시 만들기 · ${n}장</button>` : ''; })()}
        <label class="btn" for="restoreIn">백업 파일로 복원하기</label><input id="restoreIn" type="file" accept=".zip,application/zip" hidden>
        <p class="note" style="margin:0">백업 파일(zip)은 휴대폰 '파일' 앱이나 구글 드라이브에 넣어 두세요. 새 휴대폰에서 복원하면 사진까지 그대로 돌아와요.</p>
        ${S.store && S.store.switchable !== undefined || (S.store && S.store.kind === 'drive') ? `<button class="btn" data-act="switchstore">${S.store.kind === 'drive' ? '이 휴대폰에만 저장하도록 바꾸기' : '구글 드라이브에 저장하도록 바꾸기'}</button>` : ''}
        <button class="btn" data-act="copyjson">글 내용만 복사 (사진 제외)</button>
        <button class="btn" data-act="importopen">복사해 둔 글 내용 붙여넣기</button>
        <button class="btn" data-act="sample">예시 여행 넣기</button>
        <button class="btn" data-act="wipe" style="border-style:dashed">모든 기록 지우기</button></div></section>
    ${loginSection()}
    <section class="sec"><h2>공유 링크</h2>${S.store && S.store.canShare ? `<p class="note" style="margin:0 0 8px">할머니처럼 로그인 없이 볼 수 있는 보기 전용 링크를 만들어요. 가족용, 지인용처럼 여러 개 만들 수 있어요.</p><button class="btn" data-act="go" data-v="shares">공유 링크 관리${S.shares.length ? ' · ' + S.shares.length + '개' : ''}</button>` : '<p class="note" style="margin:0">공유 링크는 구글 드라이브에 저장할 때 쓸 수 있어요.</p>'}</section>
    <section class="sec"><h2>보기</h2>${switchRow('bigtext', LS.get('ft.big') === '1', '글씨 크게', '화면 전체를 조금 크게 보여 줘요')}</section>
    <section class="sec"><a class="btn" href="privacy.html" target="_blank" rel="noopener">개인정보처리방침</a></section>
    <section class="sec"><h2>지도 데이터</h2><p class="note" style="margin:0">국내: 2018년 행정구역 경계에 2023년 군위군 대구 편입 반영 · 해외: Natural Earth 국가 경계를 ${REGION_N()}개 권역으로 묶음</p></section></div>`;
}
function famSection() {
  const R = S.famReorder, list = R || S.family, n = list.length;
  const btns = R ? '<button class="btn sm dark" data-act="famorderdone">완료</button>'
    : (S.family.length > 1 ? '<button class="btn sm" data-act="famorder">순서 바꾸기</button>' : '') + '<button class="btn sm" data-act="famadd">+ 추가</button>';
  return `<div style="display:flex;align-items:center;gap:6px"><h2 style="flex:1;margin:0">우리 가족</h2>${btns}</div>
    <p class="note">${R ? '끌어서 옮기거나 ▲ ▼를 누르세요. 이 순서대로 여행에 이름이 나와요.' : '이름을 누르면 그 사람의 여행 연표가 열려요. 생일을 넣으면 여행마다 그때 나이(만 나이)가 붙어요.'}</p>
    <div class="${R ? 'reorder' : ''}">${list.map((f, i) => R
      ? `<div class="row famrow" data-dg="fam" data-di="${i}"><span class="grip" aria-hidden="true">≡</span>${avatar(f, 32)}<span class="t"><b>${esc(f.name)}</b></span><button class="ib" data-act="famup" data-i="${i}" aria-label="${esc(f.name)} 위로" ${i ? '' : 'disabled'}>▲</button><button class="ib" data-act="famdown" data-i="${i}" aria-label="${esc(f.name)} 아래로" ${i < n - 1 ? '' : 'disabled'}>▼</button></div>`
      : `<div class="row" style="padding:0;gap:0"><button class="row" data-act="person" data-id="${esc(f.id)}" style="border:none;flex:1">${avatar(f, 44)}<span class="t"><b>${esc(f.name)}${f.def === false ? '<span class="gonetag" style="background:var(--c1)">가끔 함께</span>' : ''}</b><small>${f.birth ? esc(dot(f.birth)) + ' · 지금 ' + age(f.birth, today()) + '살' : '생일 없음'} · 여행 ${S.trips.filter((t) => (t.family || []).includes(f.id)).length}번</small></span>${ico.chev}</button><button class="ib" data-act="famedit" data-id="${esc(f.id)}" aria-label="${esc(f.name)} 고치기">${ico.edit}</button></div>`).join('') || '<p class="note">아직 없어요.</p>'}</div>`;
}
function vPerson() {
  const f = S.family.find((x) => x.id === S.view.id);
  if (!f) return top('연표') + '<p class="empty">가족을 찾을 수 없어요.</p>';
  const ts = S.trips.filter((t) => (t.family || []).includes(f.id)).sort((a, b) => (a.start || '').localeCompare(b.start || ''));
  const sido = new Set(), places = new Set(), regions = new Set(); let abroad = false;
  const groups = [];
  ts.forEach((t) => {
    const tags = [];
    (t.places || []).forEach((p) => {
      if (p.k === 'w') {
        if (!abroad) { abroad = true; tags.push('첫 해외'); }
        regions.add(p.region);
        const nm = p.country || p.region; if (!places.has('w|' + nm)) { places.add('w|' + nm); tags.push('첫 ' + nm); }
      } else {
        const s = sidoBy(p.sido); if (s && !sido.has(p.sido)) { sido.add(p.sido); tags.push('첫 ' + s.short); }
      }
    });
    const a = ageAt(f, t), key = a != null ? a + '살' : (t.start || '').slice(0, 4) + '년';
    let g = groups[groups.length - 1]; if (!g || g.key !== key) groups.push(g = { key, list: [] });
    g.list.push({ t, tags: [...new Set(tags)].slice(0, 3) });
  });
  const now = f.birth ? age(f.birth, today()) : null;
  return top(f.name + ' 여행 연표', now != null ? '지금 ' + now + '살' : '', RO() ? '' : `<button class="ib" data-act="famedit" data-id="${esc(f.id)}" aria-label="${esc(f.name)} 고치기">${ico.edit}</button>`) + `<div class="pad">
    ${charOf(f) ? `<img src="img/px/${charOf(f)}_full.png" alt="" style="display:block;width:96px;margin:10px auto 0">` : ''}
    <div class="stat" style="margin-top:8px"><span>여행 <b>${ts.length}</b>번</span><span>시·도 <b>${sido.size}</b>곳</span><span>해외 <b>${regions.size}</b>권역</span></div>
    <div class="timeline">${groups.map((g) => `<h3>${esc(g.key)}</h3>${g.list.map(({ t, tags }) => `<button class="row" data-act="trip" data-id="${esc(t.id)}"><span class="t"><small>${esc(range(t))} · ${esc((t.places || []).map(areaLabel).join(', '))}</small><b>${esc(t.title)}</b>${tags.length ? `<span style="margin-top:3px">${tags.map((x) => `<span class="tt">${esc(x)}</span>`).join('')}</span>` : ''}</span>${ico.chev}</button>`).join('')}`).join('') || '<div class="empty"><img src="img/px/empty_record.png" alt="">아직 함께 간 여행이 없어요</div>'}</div></div>`;
}
function ssPickHtml() {
  const ts = T().filter((t) => (t.photos || []).length);
  const years = [...new Set(ts.map((t) => (t.start || '').slice(0, 4)))].filter(Boolean).sort().reverse();
  const krs = {}, ws = {};
  ts.forEach((t) => (t.places || []).forEach((p) => { if (p.k === 'kr') { const s = sidoBy(p.sido); if (s) krs[p.sido] = s.short; } else ws[p.region] = 1; }));
  const chip = (k, label) => `<button class="chip" data-act="ssplay" data-k="${esc(k)}">${esc(label)}</button>`;
  return `<button class="scrim" data-act="ovclose" aria-label="닫기"></button><section class="sheet" role="dialog" aria-label="슬라이드쇼 고르기"><div class="grab"></div><h2>어떤 사진을 틀까요?</h2>
    ${S.who.length ? '<p class="note" style="margin:0 0 8px">고른 사람과 함께 간 여행 사진만 나와요.</p>' : ''}
    <div class="chips">${chip('all', '전체 사진')}</div>
    <label class="f" style="margin-top:14px">연도별</label><div class="chips">${years.map((y) => chip('y:' + y, y + '년')).join('')}</div>
    ${Object.keys(krs).length ? `<label class="f" style="margin-top:14px">국내 지역별</label><div class="chips">${Object.entries(krs).sort().map(([c, n]) => chip('kr:' + c, n)).join('')}</div>` : ''}
    ${Object.keys(ws).length ? `<label class="f" style="margin-top:14px">해외 권역별</label><div class="chips">${Object.keys(ws).sort().map((r) => chip('w:' + r, r)).join('')}</div>` : ''}
    <p class="note">오래된 여행부터 차례로 넘어가요. 화면을 누르면 잠깐 멈춰요.</p></section>`;
}
function ssUrl(p) { return (p.prev && photoUrl(p.prev)) || (S.store && S.store.connected && photoUrl(p.id)) || photoUrl(p.thumb) || photoUrl(p.id); }
function ssHtml() {
  const o = S.ov, it = o.list[o.i], t = it.t;
  const fam = famOf(t).map((f) => { const a = ageAt(f, t); return a != null ? f.name + ' ' + a + '살' : ''; }).filter(Boolean).join(' · ');
  return `<div class="ss" data-act="sstap" role="dialog" aria-label="사진 슬라이드쇼">
    <img src="${esc(ssUrl(it.p))}" alt="${esc(t.title)} 사진" draggable="false">
    <div class="sstop"><button class="ib" data-act="ssclose" aria-label="슬라이드쇼 닫기">${ico.close}</button><span style="flex:1;font-size:13px" role="status">${o.i + 1} / ${o.list.length}${o.paused ? ' · 멈춤' : ''}</span>${[3, 5, 10].map((x) => `<button class="chip${o.speed === x ? ' on' : ''}" data-act="ssspeed" data-s="${x}" aria-pressed="${o.speed === x}">${x}초</button>`).join('')}</div>
    <div class="sscap"><div style="flex:1;min-width:0"><b style="font-size:18px">${esc(t.title)}</b><div style="font-size:13px;opacity:.85">${esc(range(t))}${fam ? ' · ' + esc(fam) : ''}</div></div>
      <button class="ib" data-act="ssgo" data-d="-1" aria-label="이전 사진">${ico.back}</button><button class="ib" data-act="ssgo" data-d="1" aria-label="다음 사진" style="transform:scaleX(-1)">${ico.back}</button></div></div>`;
}
function loginSection() {
  if (!S.store || (S.store.kind !== 'drive' && S.store.kind !== 'local')) return '';
  const auto = isAuto(), pin = hasPin(), drive = S.store.kind === 'drive';
  const pinOk = drive ? auto : true;
  return `<section class="sec"><h2>${drive ? '로그인 · 잠금' : '잠금'}</h2>
    ${drive ? `<p style="margin:0 0 4px;font-size:14px;display:flex;align-items:center;gap:8px"><span style="flex:1">${S.store.connected ? '드라이브에 연결돼 있어요' : '드라이브에 연결돼 있지 않아요 (보기만 가능)'}</span>${S.store.connected ? '' : '<button class="btn sm dark" data-act="connect">연결</button>'}</p>
    ${switchRow('autologin', auto, '자동 로그인', '앱을 열면 로그인 없이 바로 기록을 보여 줘요. 기록 사본과 미리보기 사진을 이 휴대폰에 보관해요.')}` : ''}
    ${pinOk ? switchRow('pintoggle', pin, '앱 열 때 암호', pin ? '숫자 4자리 암호가 걸려 있어요.' : '숫자 4자리를 눌러야 앱이 열려요.') : ''}
    ${pinOk && pin ? '<button class="btn sm" data-act="pinchange" style="margin-top:10px">암호 바꾸기</button>' : ''}
    ${drive ? '<button class="btn" data-act="logout" style="margin-top:14px;border-style:dashed">이 휴대폰에서 로그아웃</button>' : ''}</section>`;
}
function vShares() {
  const key = (window.APP_CONFIG || {}).googleApiKey;
  return top('공유 링크') + `<div class="pad">
    ${key ? '' : '<div class="card" style="border-style:dashed"><b>설정이 하나 남았어요</b><p class="note" style="margin:4px 0 0">구글 클라우드에서 API 키를 만들어 config.js의 googleApiKey에 넣어야 받는 사람이 링크를 열 수 있어요.</p></div>'}
    <p class="note">링크를 아는 사람은 누구나 볼 수 있어요. 가족 단톡방처럼 믿을 수 있는 곳에만 보내세요. 가족 생일은 공유되지 않고, 여행 때 나이만 보여요.</p>
    ${S.shares.map((s) => `<article class="card"><div style="display:flex;align-items:baseline;gap:8px"><b style="flex:1;font-size:17px">${esc(s.name)}</b><span class="mut" style="font-size:13px">${s.scope === 'all' ? '전체 여행' : '여행 ' + (s.trips || []).filter((id) => S.trips.some((t) => t.id === id)).length + '개'}</span></div>
      <p class="note" style="margin:2px 0 10px">${s.memo ? '여행 메모 보임' : '여행 메모 숨김'} · ${s.notes ? '장소 별점·평 보임' : '장소 별점·평 숨김'}${s.fileId ? '' : ' · 아직 올리지 못했어요'}</p>
      <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn sm dark" data-act="sharesend" data-id="${esc(s.id)}" ${s.fileId ? '' : 'disabled'}>링크 보내기</button><button class="btn sm" data-act="sharecopy" data-id="${esc(s.id)}" ${s.fileId ? '' : 'disabled'}>복사</button><button class="btn sm" data-act="shareedit" data-id="${esc(s.id)}">고치기</button><button class="btn sm" data-act="sharestop" data-id="${esc(s.id)}" style="border-style:dashed">공유 중지</button></div></article>`).join('') || '<div class="empty"><img src="img/px/empty_record.png" alt="">아직 만든 링크가 없어요</div>'}
    <div style="margin-top:18px"><button class="btn dark" data-act="sharenew">+ 새 공유 링크</button></div></div>`;
}
function shareSheet() {
  const s = S.ov.share;
  return `<button class="scrim" data-act="ovclose" aria-label="닫기"></button><section class="sheet" role="dialog" aria-label="공유 링크"><div class="grab"></div>
    <h2>${s.isNew ? '새 공유 링크' : '공유 링크 고치기'}</h2>
    <label class="f" for="shn">링크 이름</label><input id="shn" class="inp" data-sbind="name" value="${esc(s.name)}" placeholder="예: 가족용, 친구들" maxlength="20">
    <label class="f" style="margin-top:14px">보여 줄 여행</label><div class="chips"><button class="chip${s.scope === 'all' ? ' on' : ''}" data-act="shscope" data-k="all" aria-pressed="${s.scope === 'all'}">전체 여행</button><button class="chip${s.scope === 'some' ? ' on' : ''}" data-act="shscope" data-k="some" aria-pressed="${s.scope === 'some'}">고른 여행만</button></div>
    ${s.scope === 'some' ? `<div style="margin-top:8px;max-height:250px;overflow:auto;border:1.5px solid var(--line);border-radius:12px;padding:0 10px">${S.trips.slice().sort(byRecent).map((t) => { const on = s.trips.includes(t.id); return `<button class="row" data-act="shtrip" data-id="${esc(t.id)}" aria-pressed="${on}" style="border-bottom:1px solid var(--line)"><span class="ck${on ? ' on' : ''}" aria-hidden="true">${on ? '✓' : ''}</span><span class="t"><b style="font-size:15px">${esc(t.title)}</b><small>${esc(range(t))}</small></span></button>`; }).join('') || '<p class="note">아직 여행이 없어요</p>'}</div>
      <p class="note">${s.trips.length}개 골랐어요. 새 여행은 저장할 때 이 링크에 넣을지 고를 수 있어요.</p>` : '<p class="note">지금 있는 여행과 앞으로 기록할 여행이 모두 보여요.</p>'}
    <div style="margin-top:8px">${switchRow('shmemo', s.memo, '여행 메모 보여 주기', '여행마다 적은 이야기')}${switchRow('shnotes', s.notes, '장소 별점·한 줄 평 보여 주기', '끄면 장소 이름, 주소, 사진만 보여요')}</div>
    <div style="margin-top:16px"><button class="btn dark" data-act="sharesave">${s.isNew ? '링크 만들기' : '저장'}</button></div></section>`;
}
function connectHtml() {
  const o = S.ov;
  return `<button class="scrim" data-act="ovback" aria-label="닫기"></button><section class="sheet" role="dialog" aria-label="드라이브 연결"><div class="grab"></div><h2>드라이브에 연결할게요</h2>
    <p class="mut" style="margin:0 0 16px">저장하거나 원본 사진을 받으려면 구글 드라이브 연결이 필요해요. 한 번 허락한 계정이면 창이 잠깐 떴다 닫혀요.</p>
    <div style="display:flex;gap:8px"><button class="btn" data-act="ovback">취소</button><button class="btn dark" data-act="connect" ${o.busy ? 'disabled' : ''}>${o.busy ? '연결하는 중…' : '연결하기'}</button></div></section>`;
}
function keypad(act, del, disabled) {
  return `<div class="pad4">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, 'del'].map((k) => k === '' ? '<span></span>' : k === 'del' ? `<button data-act="${del}" aria-label="하나 지우기" ${disabled ? 'disabled' : ''}>⌫</button>` : `<button data-act="${act}" data-k="${k}" ${disabled ? 'disabled' : ''}>${k}</button>`).join('')}</div>`;
}
const dots = (n) => `<div class="dots" aria-hidden="true">${[0, 1, 2, 3].map((i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div>`;
function pinSetHtml() {
  const o = S.ov;
  return `<button class="scrim" data-act="ovclose" aria-label="닫기"></button><section class="sheet" role="dialog" aria-label="암호 정하기" style="text-align:center"><div class="grab"></div>
    <h2>${o.step === 1 ? '새 암호 4자리를 눌러 주세요' : '한 번 더 눌러 주세요'}</h2><p class="mut" style="margin:0;min-height:22px;font-size:14px" role="status">${esc(o.msg || '')}</p>
    <div style="display:flex;flex-direction:column;align-items:center">${dots(o.buf.length)}${keypad('psk', 'psdel', false)}</div>
    <p class="note">암호를 잊으면 구글로 다시 로그인해서 새로 정할 수 있어요.</p></section>`;
}
let pinBuf = '';
function pinFail() { try { return JSON.parse(LS.get('ft.pinFail')) || { n: 0, until: 0 }; } catch (e) { return { n: 0, until: 0 }; } }
function lockHtml() {
  if (S.forgot) {
    return `<div class="lock" role="dialog" aria-label="암호를 잊었어요"><img src="img/icon-192.png" alt="" style="width:72px;height:72px;border-radius:18px;border:1.5px solid var(--line)"><h1 style="font-size:20px;margin:14px 0 6px">암호를 잊었나요?</h1>
      <p class="mut" style="margin:0 0 20px;max-width:300px">이 휴대폰에서 로그아웃하고 구글로 다시 로그인하면 새 암호를 정할 수 있어요. 기록은 드라이브에 그대로 있어요.</p>
      <div style="display:flex;gap:8px;width:100%;max-width:320px"><button class="btn" data-act="pinforgotno">돌아가기</button><button class="btn dark" data-act="pinforgotyes">로그아웃</button></div></div>`;
  }
  const f = pinFail(), wait = f.until > Date.now() ? Math.ceil((f.until - Date.now()) / 1000) : 0;
  return `<div class="lock" role="dialog" aria-label="암호 입력"><img src="img/icon-192.png" alt="" style="width:72px;height:72px;border-radius:18px;border:1.5px solid var(--line)"><h1 style="font-size:20px;margin:14px 0 4px">암호를 눌러 주세요</h1>
    <p class="mut" style="margin:0;min-height:22px;font-size:14px" role="status">${wait ? wait + '초 뒤에 다시 해 주세요' : esc(S.lockMsg || '')}</p>
    ${dots(pinBuf.length)}${keypad('pinkey', 'pindel', !!wait)}
    <button class="btn sm" data-act="pinforgot" style="border:none;margin-top:14px;text-decoration:underline">암호를 잊었어요</button></div>`;
}
async function pinHash(pin, salt) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ':' + pin));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
async function checkPin(pin) {
  try { const p = JSON.parse(LS.get('ft.pin')); return (await pinHash(pin, p.salt)) === p.hash; } catch (e) { return false; }
}
function famSheet() {
  const f = S.ov.fam;
  return `<button class="scrim" data-act="ovclose" aria-label="닫기"></button><section class="sheet" role="dialog" aria-label="가족"><div class="grab"></div><h2>${f.created ? '가족 고치기' : '가족 추가'}</h2>
    <label class="f" for="fn">호칭이나 이름</label><input id="fn" class="inp" data-fbind="name" value="${esc(f.name)}" placeholder="예: 첫째" maxlength="20">
    <label class="f" for="fb" style="margin-top:14px">생일</label><input id="fb" type="date" class="inp" data-fbind="birth" value="${esc(f.birth)}">
    <label class="f" style="margin-top:14px">캐릭터</label><div class="chips">${CHARS.map(([c, l]) => { const on = charOf(f) === c; return `<button class="chip${on ? ' on' : ''}" data-act="famchar" data-c="${c}" aria-pressed="${on}"><img class="av" src="img/px/${c}_profile.png" alt="" style="width:28px;height:28px">${l}</button>`; }).join('')}<button class="chip${!charOf(f) ? ' on' : ''}" data-act="famchar" data-c="" aria-pressed="${!charOf(f)}">없음</button></div>
    <div style="margin-top:8px">${switchRow('famdef', f.def !== false, '새 여행에 기본으로 넣기', '끄면 새 여행을 기록할 때 체크되지 않은 채로 나와요. 할머니, 할아버지처럼 가끔 함께하는 가족에게 좋아요.')}</div>
    <div style="display:flex;gap:8px;margin-top:18px">${f.created ? '<button class="btn" data-act="famdel" style="border-style:dashed">빼기</button>' : ''}<button class="btn dark" data-act="famsave">저장</button></div></section>`;
}
function confirmHtml() {
  const c = S.ov;
  return `<button class="scrim" data-act="ovclose" aria-label="닫기"></button><section class="sheet" role="alertdialog" aria-label="${esc(c.msg)}"><div class="grab"></div><h2>${esc(c.msg)}</h2><p class="mut" style="margin:0 0 16px">${esc(c.sub || '')}</p>
    <div style="display:flex;gap:8px"><button class="btn" data-act="ovclose">취소</button><button class="btn dark" data-act="confirmok">${esc(c.ok || '확인')}</button></div></section>`;
}
function importHtml() {
  return `<button class="scrim" data-act="ovclose" aria-label="닫기"></button><section class="sheet" role="dialog" aria-label="기록 가져오기"><div class="grab"></div><h2>기록 가져오기</h2>
    <p class="note" style="margin:0 0 10px">다른 곳에서 '기록 내용 복사'로 복사한 내용을 붙여넣으세요. 이미 있는 여행은 건너뛰고, 사진은 따로 다시 넣어야 해요.</p>
    <textarea id="imp" class="inp" style="min-height:160px" aria-label="복사한 기록"></textarea>
    <div style="display:flex;gap:8px;margin-top:12px"><button class="btn" data-act="ovclose">취소</button><button class="btn dark" data-act="importrun">가져오기</button></div></section>`;
}
function lbHtml() {
  const o = S.ov, p = o.list[o.i];
  return `<div class="lb" role="dialog" aria-label="사진 보기"><div class="bar"><span>${o.i + 1} / ${o.list.length}</span><button class="ib" data-act="ovclose" aria-label="닫기">${ico.close}</button></div>
    <img src="${esc(o.urls[o.i] || '')}" alt="">
    <div class="bar"><button class="ib" data-act="lbstep" data-d="-1" aria-label="이전 사진" ${o.i ? '' : 'disabled'}>${ico.back}</button><button class="ib" data-act="lbstep" data-d="1" aria-label="다음 사진" ${o.i < o.list.length - 1 ? '' : 'disabled'} style="transform:scaleX(-1)">${ico.back}</button></div></div>`;
}
function progressHtml() {
  const o = S.ov;
  return `<div class="scrim" style="display:flex;align-items:center;justify-content:center"><div class="card" style="background:var(--bg);width:300px;text-align:center"><img src="img/px/syncing.png" alt="" style="width:150px"><p style="margin:6px 0 10px;font-weight:700">${esc(o.msg)}</p><div class="progress"><div style="width:${Math.round(o.done / Math.max(1, o.total) * 100)}%"></div></div><p class="note">${o.done} / ${o.total}</p></div></div>`;
}

/* ================= 첫 실행 (구글 로그인) ================= */
function vSignin() {
  return `<div class="pad" style="text-align:center;padding-top:60px">
    <img src="img/icon-192.png" alt="우리 가족 여행기록 아이콘" style="width:104px;height:104px;border-radius:24px;border:3px solid var(--woodd)">
    <h1 class="homesign" style="margin:14px 0 6px;font-size:26px">우리 가족 여행기록<small>Family Travel Diary</small></h1>
    <p class="mut" style="margin:0">다녀온 곳을 지도에 칠하고<br>사진과 이야기를 함께 남겨요</p>
    <img src="img/px/drive_connect.png" alt="구름 위 구글 드라이브 그림" style="width:240px;margin-top:14px">
    <div class="card" style="text-align:left;font-size:14px;line-height:1.6"><b>저장</b> · 기록과 사진 원본은 내 구글 드라이브의 '우리가족여행기록' 폴더에만 저장돼요.<br><b>권한</b> · 앱이 만든 파일만 볼 수 있어요. 드라이브의 다른 파일은 열지 않아요.</div>
    <div style="margin-top:14px;text-align:left">${switchRow('signauto', S.signAuto, '다음부터 자동 로그인', '앱을 열면 로그인 없이 바로 보여요. 설정에서 언제든 끌 수 있어요.')}</div>
    <div style="margin-top:16px;display:flex;flex-direction:column;gap:10px"><button class="btn dark" data-act="signin" ${S.busy ? 'disabled' : ''}>${S.busy ? '연결하는 중…' : 'Google 계정으로 시작하기'}</button>
      <button class="btn" data-act="uselocal" ${S.busy ? 'disabled' : ''}>로그인 없이 이 휴대폰에만 저장하기</button></div>
    <p class="note">구글 드라이브: 여러 기기에서 보이고 자동 백업돼요.<br>이 휴대폰에만: 다른 기기에서는 안 보이고, 백업은 설정에서 직접 해야 해요. 아이폰은 홈 화면에 추가해서 쓰세요.</p></div>`;
}

/* ================= 그리기 ================= */
const VIEWS = { signin: vSignin, home: vHome, records: vRecords, kr: vKr, sido: vSido, world: vWorld, trip: vTrip, edit: vEdit, places: vPlaces, place: vPlace, saved: vSaved, settings: vSettings, shares: vShares, person: vPerson };
const $lock = document.createElement('div'); document.body.appendChild($lock);
let lockTimer = null;
function renderLock() {
  $lock.innerHTML = S.locked ? lockHtml() : '';
  $app.style.visibility = S.locked ? 'hidden' : '';
  $app.setAttribute('aria-hidden', S.locked ? 'true' : 'false');
  clearInterval(lockTimer);
  if (S.locked && pinFail().until > Date.now()) lockTimer = setInterval(() => { renderLock(); }, 1000);
}
function render(nav) {
  const wb = document.getElementById('wbox');
  if (wb && !nav) S.wpos = [wb.scrollLeft, wb.scrollTop];
  PIXSRC = {};
  $app.innerHTML = (VIEWS[S.view.name] || vHome)() + tabbarHtml();
  $app.classList.toggle('tabbed', !!TAB_OF[S.view.name]);
  drawPix();
  const nb = document.getElementById('wbox');
  if (nb) {
    if (S.wpos && !nav) { nb.scrollLeft = S.wpos[0]; nb.scrollTop = S.wpos[1]; }
    else { nb.scrollLeft = 160 * S.z - nb.clientWidth / 2; }
  }
  renderOv();
  renderLock();
  hydrate();
  if (nav) window.scrollTo(0, 0);
}
function renderOv() {
  const o = S.ov;
  $ov.innerHTML = S.locked ? '' : S.menu ? drawerHtml() : !o ? '' : o.t === 'ss' ? ssHtml() : o.t === 'sspick' ? ssPickHtml() : o.t === 'share' ? shareSheet() : o.t === 'connect' ? connectHtml() : o.t === 'pinset' ? pinSetHtml() : o.t === 'pick' ? pickHtml() : o.t === 'place' ? placeSheet() : o.t === 'visit' ? visitSheet() : o.t === 'fam' ? famSheet() :
    o.t === 'confirm' ? confirmHtml() : o.t === 'lb' ? lbHtml() : o.t === 'progress' ? progressHtml() : o.t === 'import' ? importHtml() : '';
  document.body.style.overflow = $ov.innerHTML ? 'hidden' : '';
}
function ask(msg, sub, ok) { return new Promise((res) => { S.ov = { t: 'confirm', msg, sub, ok, res }; renderOv(); }); }

/* ================= 저장 동작 ================= */
async function persist(fn, label) {
  try { await fn(); return true; } catch (e) { toast((label || '저장') + '하지 못했어요. 잠시 뒤 다시 해 주세요.'); console.error(e); return false; }
}
async function makeThumb(file, max, q) {
  const url = URL.createObjectURL(file);
  const img = new Image(); img.src = url;
  await img.decode();
  const s = Math.min(1, (max || 480) / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', q || 0.82));
  return { blob, url };
}
/* 작은 사진(목록용 480)과 고화질 미리보기(1280) 두 가지를 만든다 */
async function makeSizes(file) {
  const th = await makeThumb(file);
  let prev = null;
  try { const pv = await makeThumb(file, 1280, 0.86); prev = pv.blob; URL.revokeObjectURL(pv.url); } catch (e) { /* 작은 사진만 */ }
  return { thumbBlob: th.blob, prevBlob: prev, url: th.url };
}
async function saveDraft() {
  if (S.busy) return;
  const d = S.draft;
  if (!d.title.trim()) { toast('여행 제목을 적어 주세요'); document.getElementById('tt').focus(); return; }
  if (!d.start) { toast('출발 날짜를 골라 주세요'); return; }
  if (d.end && d.end < d.start) { toast('도착 날짜가 출발보다 빨라요'); return; }
  if (!d.places.length) { toast('여행지를 하나 이상 넣어 주세요'); return; }
  if (d.photos.length > photoMax(d.start, d.end)) { toast('사진은 이 여행에 최대 ' + photoMax(d.start, d.end) + '장까지 넣을 수 있어요'); return; }
  S.busy = true;
  const fresh = d.photos.filter((p) => p.file);
  try {
    if (fresh.length) {
      S.ov = { t: 'progress', msg: '사진을 올리는 중이에요', done: 0, total: fresh.length }; renderOv();
      for (const p of fresh) {
        p.id = await S.store.putPhoto(p.file, p.file.name);
        if (p.prevBlob) p.prev = await S.store.putPhoto(p.prevBlob, 'prev_' + (p.file.name || 'photo.jpg'));
        p.thumb = await S.store.putPhoto(p.thumbBlob, 'thumb_' + (p.file.name || 'photo.jpg'));
        S.ov.done++; renderOv();
      }
    }
    const now = new Date().toISOString();
    const base = S.trips.find((x) => x.id === d.id) || {};
    const t = { ...base, v: DATA_VERSION, id: d.id || nid(), title: d.title.trim(), start: d.start, end: d.end || d.start, places: d.places, family: d.family, memo: d.memo.trim(),
      photos: d.photos.map((p) => (p.prev ? { id: p.id, thumb: p.thumb, prev: p.prev } : { id: p.id, thumb: p.thumb })), createdAt: d.createdAt || now, updatedAt: now };
    if (S.shares.some((x) => x.scope === 'some')) {
      S.shares = S.shares.map((x) => x.scope !== 'some' ? x : Object.assign({}, x, { trips: d.shareIn.includes(x.id) ? [...new Set((x.trips || []).concat(t.id))] : (x.trips || []).filter((y) => y !== t.id) }));
    }
    await S.store.saveTrip(t);
    const i = S.trips.findIndex((x) => x.id === t.id); if (i >= 0) S.trips[i] = t; else S.trips.push(t);
    for (const x of d.pendingVisits || []) {
      const visit = Object.assign({}, x.visit, { tripId: t.id });
      let p = x.placeId && S.places.find((y) => y.id === x.placeId);
      if (p) p = Object.assign({}, p, { visits: p.visits.concat(visit) });
      else p = Object.assign({ id: nid(), v: DATA_VERSION, createdAt: now }, x.newPlace, { visits: [visit] });
      await S.store.savePlace(p);
      const i = S.places.findIndex((y) => y.id === p.id); if (i >= 0) S.places[i] = p; else S.places.push(p);
    }
    if (S.store.preloadPhotos) await S.store.preloadPhotos(t.photos.map((p) => p.thumb));
    S.busy = false; S.ov = null; S.draft = null;
    S.stack = [{ name: 'home' }]; S.view = { name: 'saved', id: t.id }; render(true);
  } catch (e) {
    S.busy = false; S.ov = null; renderOv(); console.error(e);
    toast(String(e && e.message || '').includes('권한') ? '사진을 올릴 권한이 없어요' : '저장하지 못했어요. 인터넷 연결을 확인해 주세요.');
  }
}

/* ================= 공유 링크 ================= */
function buildShare(sh) {
  const chosen = sh.scope === 'all' ? S.trips : S.trips.filter((t) => (sh.trips || []).includes(t.id));
  const tids = new Set(chosen.map((t) => t.id)), famUsed = new Set();
  const trips = chosen.map((t) => {
    const famAges = {};
    (t.family || []).forEach((id) => { famUsed.add(id); const f = S.family.find((x) => x.id === id); const a = f ? age(f.birth, t.start) : null; if (a != null) famAges[id] = a; });
    return { id: t.id, v: t.v, title: t.title, start: t.start, end: t.end, places: t.places, family: t.family || [], famAges, memo: sh.memo ? (t.memo || '') : '', photos: (t.photos || []).map((p) => (p.prev ? { id: p.id, thumb: p.thumb, prev: p.prev } : { id: p.id, thumb: p.thumb })) };
  });
  const places = S.places.map((p) => {
    const vs = sh.scope === 'all' ? p.visits : p.visits.filter((v) => v.tripId && tids.has(v.tripId));
    if (!vs.length && sh.scope !== 'all') return null;
    const r = { id: p.id, v: p.v, name: p.name, type: p.type, area: p.area, address: p.address || '',
      visits: vs.map((v) => ({ id: v.id, date: v.date, rating: sh.notes ? (v.rating || 0) : 0, memo: sh.notes ? (v.memo || '') : '', photos: (v.photos || []).map((x) => (x.prev ? { id: x.id, thumb: x.thumb, prev: x.prev } : { id: x.id, thumb: x.thumb })), tripId: v.tripId && tids.has(v.tripId) ? v.tripId : null })) };
    if (p.closed && p.closed.kind) r.closed = p.closed;
    return r;
  }).filter(Boolean);
  const family = S.family.filter((f) => famUsed.has(f.id)).map((f) => ({ id: f.id, name: f.name, char: charOf(f) }));
  const photos = [];
  trips.forEach((t) => t.photos.forEach((p) => photos.push(p.id, p.thumb, p.prev)));
  places.forEach((p) => p.visits.forEach((v) => v.photos.forEach((x) => photos.push(x.id, x.thumb, x.prev))));
  return { payload: { app: 'family-trip-share', v: DATA_VERSION, name: sh.name, updatedAt: new Date().toISOString(), trips, places, family }, photos: [...new Set(photos.filter(Boolean))] };
}
async function syncAllShares(list, progress) {
  const entries = list.map((sh) => { const b = buildShare(sh); return { share: Object.assign({}, sh), payload: b.payload, photos: b.photos }; });
  if (progress) { S.ov = { t: 'progress', msg: '공유 링크를 준비하는 중이에요', done: 0, total: 1 }; renderOv(); }
  const out = await S.store.syncShares(entries, progress ? (d, t) => { if (S.ov && S.ov.t === 'progress') { S.ov.done = d; S.ov.total = t; renderOv(); } } : null);
  S.shares = out.map((x) => Object.assign({}, x));
}
let shareTimer = null, shareRunning = false, shareAgain = false;
function queueShareSync() {
  if (!S.store || !S.store.canShare || !S.shares.length) return;
  clearTimeout(shareTimer); shareTimer = setTimeout(runShareSync, 1500);
}
async function runShareSync() {
  if (shareRunning) { shareAgain = true; return; }
  if (!S.store.connected) return;
  shareRunning = true;
  try { await syncAllShares(S.shares, false); } catch (e) { console.error(e); toast('공유 링크를 새로 고치지 못했어요. 다음에 저장할 때 다시 해요.'); }
  shareRunning = false;
  if (shareAgain) { shareAgain = false; runShareSync(); }
}
function wrapStore(st) {
  if (!st || !st.canShare) return st;
  ['saveTrip', 'deleteTrip', 'savePlace', 'deletePlace', 'saveFamily'].forEach((k) => {
    const f = st[k];
    st[k] = (...a) => Promise.resolve(f.apply(st, a)).then((r) => { queueShareSync(); return r; });
  });
  return st;
}
const shareLink = (sh) => location.origin + location.pathname.replace(/index\.html$/, '') + '#s=' + sh.fileId;

/* ================= 전체 백업 (사진 포함 zip) ================= */
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u8) { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function makeZip(files) {
  const enc = new TextEncoder(), parts = [], central = []; let off = 0;
  const d = new Date(), dt = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), dd = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  for (const f of files) {
    const nm = enc.encode(f.name), crc = crc32(f.data), sz = f.data.length;
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(10, dt, true); h.setUint16(12, dd, true);
    h.setUint32(14, crc, true); h.setUint32(18, sz, true); h.setUint32(22, sz, true); h.setUint16(26, nm.length, true);
    parts.push(h.buffer, nm, f.data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(12, dt, true); c.setUint16(14, dd, true);
    c.setUint32(16, crc, true); c.setUint32(20, sz, true); c.setUint32(24, sz, true); c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
    central.push(c.buffer, nm); off += 30 + nm.length + sz;
  }
  const cd = central.reduce((a, b) => a + b.byteLength, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cd, true); e.setUint32(16, off, true);
  return new Blob(parts.concat(central, [e.buffer]), { type: 'application/zip' });
}
async function readZip(blob) {
  const buf = new Uint8Array(await blob.arrayBuffer()), dv = new DataView(buf.buffer), dec = new TextDecoder(), out = {};
  let e = buf.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('백업 파일이 아니에요');
  let p = dv.getUint32(e + 16, true);
  for (let i = 0, n = dv.getUint16(e + 10, true); i < n; i++) {
    const method = dv.getUint16(p + 10, true), csz = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
    const name = dec.decode(buf.subarray(p + 46, p + 46 + nl));
    const start = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true);
    let data = buf.subarray(start, start + csz);
    if (method === 8) data = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    else if (method !== 0) throw new Error('읽을 수 없는 압축 방식이에요');
    out[name] = data; p += 46 + nl + xl + cl;
  }
  return out;
}
const extOf = (type) => (/png/.test(type) ? 'png' : /webp/.test(type) ? 'webp' : /heic/.test(type) ? 'heic' : 'jpg');
function allPhotoRefs() {
  const ids = new Set();
  const add = (x) => [x.id, x.thumb, x.prev].forEach((k) => k && ids.add(k));
  S.trips.forEach((t) => (t.photos || []).forEach(add));
  S.places.forEach((p) => (p.visits || []).forEach((v) => (v.photos || []).forEach(add)));
  return [...ids];
}
async function saveFile(name, blob) {
  if (window.claude && window.claude.use) {
    const dl = await window.claude.use('downloads');
    if (dl) { await dl.save({ filename: name, data: blob }); return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.style.display = 'none'; document.body.appendChild(a); a.click(); setTimeout(() => a.remove(), 1000);
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
async function exportAll() {
  if (S.busy) return; S.busy = true;
  const ids = allPhotoRefs(), files = [], enc = new TextEncoder();
  let missing = 0;
  try {
    S.ov = { t: 'progress', msg: '백업 파일을 만드는 중이에요', done: 0, total: ids.length + 1 }; renderOv();
    for (const id of ids) {
      try { const b = await S.store.getPhotoBlob(id); if (b) files.push({ name: 'photos/' + id + '.' + extOf(b.type), data: new Uint8Array(await b.arrayBuffer()) }); else missing++; } catch (e) { missing++; }
      S.ov.done++; renderOv();
    }
    files.unshift({ name: 'data.json', data: enc.encode(JSON.stringify({ app: 'family-trip', v: DATA_VERSION, exportedAt: new Date().toISOString(), trips: S.trips, places: S.places, family: S.family })) });
    S.ov.done++; renderOv();
    const zip = makeZip(files);
    S.ov = null; renderOv();
    await saveFile('family-trip-backup-' + today() + '.zip', zip);
    try { localStorage.setItem('ft.lastBackup', today()); } catch (e) { /* 무시 */ }
    toast('백업 파일을 저장했어요' + (missing ? ' (사진 ' + missing + '장은 불러오지 못했어요)' : ''));
  } catch (e) {
    console.error(e); S.ov = null; renderOv();
    toast(e && e.code === 'declined' ? '저장을 취소했어요' : '백업 파일을 만들지 못했어요');
  }
  S.busy = false; render();
}
async function restoreAll(file) {
  if (S.busy) return; S.busy = true;
  try {
    S.ov = { t: 'progress', msg: '백업 파일을 읽는 중이에요', done: 0, total: 1 }; renderOv();
    const z = await readZip(file);
    if (!z['data.json']) throw new Error('백업 파일이 아니에요');
    const d = JSON.parse(new TextDecoder().decode(z['data.json']));
    const m = migrateAll(d.trips || [], d.places || []);
    const trips = m.trips.filter((t) => !S.trips.some((x) => x.id === t.id));
    const places = m.places.filter((p) => !S.places.some((x) => x.id === p.id));
    const names = Object.keys(z), map = {};
    const refs = new Set();
    trips.forEach((t) => (t.photos || []).forEach((p) => { refs.add(p.id); refs.add(p.thumb); refs.add(p.prev); }));
    places.forEach((p) => p.visits.forEach((v) => (v.photos || []).forEach((x) => { refs.add(x.id); refs.add(x.thumb); refs.add(x.prev); })));
    const list = [...refs].filter(Boolean);
    S.ov = { t: 'progress', msg: '사진을 다시 올리는 중이에요', done: 0, total: list.length + trips.length + places.length + 1 }; renderOv();
    for (const id of list) {
      const nm = names.find((n) => n.startsWith('photos/' + id + '.'));
      if (nm) { const ext = nm.split('.').pop(); map[id] = await S.store.putPhoto(new Blob([z[nm]], { type: ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg' }), nm.slice(7)); }
      S.ov.done++; renderOv();
    }
    const fix = (arr) => (arr || []).filter((p) => map[p.id]).map((p) => { const r = { id: map[p.id], thumb: map[p.thumb] || map[p.id] }; if (map[p.prev]) r.prev = map[p.prev]; return r; });
    if (!S.family.length && Array.isArray(d.family) && d.family.length) { await S.store.saveFamily(d.family); S.family = d.family; }
    S.ov.done++; renderOv();
    for (const t of trips) { t.photos = fix(t.photos); await S.store.saveTrip(t); S.trips.push(t); S.ov.done++; renderOv(); }
    for (const p of places) { p.visits = p.visits.map((v) => Object.assign({}, v, { photos: fix(v.photos) })); await S.store.savePlace(p); S.places.push(p); S.ov.done++; renderOv(); }
    if (S.store.preloadPhotos) await S.store.preloadPhotos(Object.values(map));
    toast('여행 ' + trips.length + '개, 장소 ' + places.length + '곳, 사진 ' + Object.keys(map).length + '장을 복원했어요');
  } catch (e) { console.error(e); toast(String((e && e.message) || '복원하지 못했어요')); }
  S.busy = false; S.ov = null; render();
}

/* ================= 예시 데이터 (사용자가 누를 때만) ================= */
async function addSample() {
  if (S.busy) return; S.busy = true;
  const fam = S.family.length ? S.family : [{ id: nid(), name: '아빠', birth: '' }, { id: nid(), name: '엄마', birth: '' }, { id: nid(), name: '첫째', birth: '2019-03-12' }, { id: nid(), name: '둘째', birth: '2021-06-02' }];
  const all = fam.map((f) => f.id);
  const kr = (sido, sigun) => ({ k: 'kr', sido, sigun: sigun || null });
  const w = (region, c) => { const x = country(c); return { k: 'w', region, country: c, iso: x ? x[1] : '' }; };
  const T = [
    ['설악산 단풍여행', '2026-10-05', '2026-10-06', [kr('32', '속초시')], '설악산 케이블카를 처음 타 봤다.'],
    ['강릉 여름휴가', '2026-08-01', '2026-08-03', [kr('32', '강릉시'), kr('32', '양양군')], '첫날은 경포해변에서 모래놀이, 둘째 날엔 양양에서 서핑 체험.'],
    ['제주 여름방학', '2026-07-23', '2026-07-26', [kr('39', '제주시'), kr('39', '서귀포시')], ''],
    ['설 연휴 스키', '2026-02-14', '2026-02-16', [kr('32', '평창군')], ''],
    ['한강 피크닉', '2026-02-21', '2026-02-21', [kr('11')], ''],
    ['가평 캠핑', '2025-06-13', '2025-06-14', [kr('31', '가평군')], ''],
    ['싱가포르 3박 4일', '2025-03-01', '2025-03-04', [w('동남아시아', '싱가포르')], ''],
    ['오사카·교토 겨울여행', '2024-12-26', '2024-12-30', [w('일본', '일본')], ''],
    ['다낭 가족여행', '2024-07-13', '2024-07-17', [w('동남아시아', '베트남')], ''],
    ['해운대 · 감천마을', '2024-05-03', '2024-05-04', [kr('21')], ''],
    ['하와이 일주일', '2022-09-10', '2022-09-17', [w('북미', '미국')], '']
  ];
  const trips = T.map(([title, start, end, places, memo]) => ({ id: nid(), title, start, end, places, family: all, memo, photos: [], createdAt: new Date().toISOString(), sample: true, v: DATA_VERSION }));
  const gid = trips[1].id;
  const vis = (date, rating, memo, tripId) => ({ id: nid(), date, rating, memo, photos: [], tripId: tripId || null });
  const P = [
    ['식당', '초당순두부마을', [vis('2023-01-14', 4, '주문진 가는 길 아침'), vis('2026-08-02', 5, '아이들도 잘 먹음', gid)]],
    ['카페', '안목 커피거리', [vis('2026-08-03', 4, '바다 보이는 창가 자리, 오후엔 붐빔', gid)]],
    ['자연', '경포해변', [vis('2026-08-01', 5, '모래가 고와서 놀기 좋음', gid)]],
    ['명소', '오죽헌', [vis('2026-08-03', 3, '오전에 가면 한산함', gid)]]
  ].map(([type, name, visits]) => ({ id: nid(), name, type, area: kr('32', '강릉시'), visits, sample: true, v: DATA_VERSION, createdAt: new Date().toISOString() }));
  try {
    S.ov = { t: 'progress', msg: '예시 여행을 넣는 중이에요', done: 0, total: trips.length + P.length + 1 }; renderOv();
    if (!S.family.length) { await S.store.saveFamily(fam); S.family = fam; } S.ov.done++; renderOv();
    for (const t of trips) { await S.store.saveTrip(t); S.trips.push(t); S.ov.done++; renderOv(); }
    for (const p of P) { await S.store.savePlace(p); S.places.push(p); S.ov.done++; renderOv(); }
    toast('예시 여행 ' + trips.length + '개를 넣었어요');
  } catch (e) { console.error(e); toast('예시를 넣지 못했어요'); }
  S.busy = false; S.ov = null; render();
}

/* ================= 눌렀을 때 ================= */
const A = {
  back, home,
  go: (el) => go(el.dataset.v),
  trip: (el) => go('trip', { id: el.dataset.id }),
  tripreplace: (el) => { S.view = { name: 'trip', id: el.dataset.id }; render(true); },
  new: (el) => { S.draft = newDraft(null, el.dataset.a); go('edit'); },
  edit: (el) => { S.draft = newDraft(S.trips.find((t) => t.id === el.dataset.id)); go('edit'); },
  sido: (el) => go('sido', { code: el.dataset.k }),
  places: (el) => { S.filter = '전체'; go('places', { a: el.dataset.a }); },
  selkr: (el) => { S.sel.kr = el.dataset.k; render(); },
  selsg: (el) => { S.sel.sido[S.view.code] = +el.dataset.n; render(); },
  selw: (el) => { S.sel.world = el.dataset.k; S.sel.country = null; if (el.dataset.close) S.menu = false; render(); },
  selc: (el) => { S.sel.world = el.dataset.k; S.sel.country = el.dataset.c || null; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); },
  tab: (el) => {
    let t = el.dataset.t;
    if (t === 'map') t = S.mapTab || 'kr';
    if (t === 'kr' || t === 'world') S.mapTab = t;
    S.stack = []; S.view = { name: t }; S.ov = null; S.menu = false; render(true);
  },
  menu: () => { S.menu = true; renderOv(); },
  menuclose: () => { S.menu = false; renderOv(); },
  zoom: (el) => {
    const b = document.getElementById('wbox'), m = b && b.querySelector('.wmap');
    const oz = S.z, nz = Math.max(1, Math.min(4, oz * +el.dataset.f));
    if (!m || nz === oz) return;
    const ow = m.offsetWidth, oh = m.offsetHeight;
    const fx = (b.scrollLeft + b.clientWidth / 2) / ow, fy = (b.scrollTop + b.clientHeight / 2) / oh;
    S.z = nz; m.style.width = Math.round(S.world.w * nz * 1.05) + 'px';
    drawPix();
    b.scrollLeft = fx * m.offsetWidth - b.clientWidth / 2; b.scrollTop = fy * m.offsetHeight - b.clientHeight / 2;
  },
  filter: (el) => { S.filter = el.dataset.t; render(); },
  share: () => toast('공유 링크는 구글 드라이브를 연결한 뒤에 쓸 수 있어요'),
  mapof: (el) => {
    const t = S.trips.find((x) => x.id === el.dataset.id), p = t && t.places[0];
    S.stack = [{ name: 'home' }];
    if (p && p.k === 'w') { S.sel.world = p.region; S.view = { name: 'world' }; }
    else if (p && !isMetro(p.sido) && p.sigun) { S.stack.push({ name: 'kr' }); S.sel.kr = p.sido; S.sel.sido[p.sido] = S.kr.sigun[p.sido].items.findIndex((i) => i.name === p.sigun); S.view = { name: 'sido', code: p.sido }; }
    else { S.sel.kr = p ? p.sido : null; S.view = { name: 'kr' }; }
    render(true);
  },
  lb: async (el) => {
    let list = [];
    if (el.dataset.scope === 'visit') { const p = S.places.find((x) => x.id === el.dataset.place); const v = p && p.visits.find((x) => x.id === el.dataset.visit); list = v ? v.photos : []; }
    else { const t = S.trips.find((x) => x.id === S.view.id); list = t ? t.photos : []; }
    if (!list.length) return;
    const i = +el.dataset.i;
    const best = (p) => photoUrl(p.id) || (p.prev && photoUrl(p.prev)) || photoUrl(p.thumb);
    S.ov = { t: 'lb', list, i, urls: list.map(best) };
    if (S.store.preloadPhotos) {
      if (needConnect()) await S.store.preloadPhotos(list.map((p) => p.prev).filter(Boolean), keepPrev());
      else await S.store.preloadPhotos(list.map((p) => p.id));
      if (!S.ov || S.ov.t !== 'lb') return;
      S.ov.urls = list.map(best);
    }
    renderOv();
  },
  lbstep: (el) => { S.ov.i = Math.max(0, Math.min(S.ov.list.length - 1, S.ov.i + +el.dataset.d)); renderOv(); },
  ovclose: () => {
    if (S.ov && S.ov.t === 'pick' && S.pick && S.pick.ret) { S.ov = S.pick.ret; S.pick = null; renderOv(); return; }
    if (S.ov && S.ov.res) S.ov.res(false); S.ov = null; renderOv();
  },
  ovback: () => { S.ov = (S.ov && S.ov.prev) || null; renderOv(); },
  confirmok: () => { const r = S.ov.res; S.ov = null; renderOv(); r(true); },
  deltrip: async (el) => {
    if (!(await ask('이 여행을 지울까요?', '사진과 기록이 목록에서 사라져요. 연결된 장소는 남아요.', '지우기'))) return;
    const id = el.dataset.id;
    if (!(await persist(() => S.store.deleteTrip(id), '지우기'))) return;
    S.trips = S.trips.filter((t) => t.id !== id);
    for (const p of S.places.filter((p) => p.visits.some((v) => v.tripId === id))) { p.visits = p.visits.map((v) => (v.tripId === id ? Object.assign({}, v, { tripId: null }) : v)); await persist(() => S.store.savePlace(p)); }
    toast('여행을 지웠어요'); back();
  },
  /* 기록하기 */
  save: saveDraft,
  rmphoto: (el) => { S.draft.photos.splice(+el.dataset.i, 1); render(); },
  cover: (el) => { const i = +el.dataset.i; const [p] = S.draft.photos.splice(i, 1); S.draft.photos.unshift(p); render(); },
  rmplace: (el) => { S.draft.places.splice(+el.dataset.i, 1); render(); },
  fam: (el) => { const f = S.draft.family, id = el.dataset.id; const i = f.indexOf(id); if (i >= 0) f.splice(i, 1); else f.push(id); render(); },
  pick: () => { S.pick = { tab: 'kr', sido: null, region: null, target: 'draft' }; S.ov = { t: 'pick' }; renderOv(); },
  pktab: (el) => { Object.assign(S.pick, { tab: el.dataset.t, sido: null, region: null }); renderOv(); },
  pkback: () => { S.pick.sido = null; S.pick.region = null; renderOv(); },
  pksido: (el) => { const c = el.dataset.k; if (isMetro(c) || !S.kr.sigun[c]) addArea({ k: 'kr', sido: c, sigun: null }); else { S.pick.sido = c; renderOv(); } },
  pksigun: (el) => addArea({ k: 'kr', sido: S.pick.sido, sigun: el.dataset.n }),
  pkregion: (el) => { S.pick.region = el.dataset.k; renderOv(); },
  pkcountry: (el) => { const c = country(el.dataset.n); addArea({ k: 'w', region: S.pick.region, country: c[0], iso: c[1] }); },
  pkcustom: () => { const v = document.getElementById('pkc').value.trim(); if (!v) return; addArea({ k: 'w', region: S.pick.region, country: v, iso: '' }); },
  /* 장소 · 방문 */
  place: (el) => go('place', { id: el.dataset.id }),
  visitadd: (el) => {
    let areas = [], tripId = null, date = today(), placeId = null, fixed = false, draft = false;
    if (el.dataset.place) { const p = S.places.find((x) => x.id === el.dataset.place); placeId = p.id; areas = [p.area]; fixed = true; }
    else if (el.dataset.a) areas = [areaFromKey(el.dataset.a)];
    else if (el.dataset.trip) { const t = S.trips.find((x) => x.id === el.dataset.trip); areas = t.places; tripId = t.id; date = t.start; }
    else if (el.dataset.draft) { areas = S.draft.places; draft = true; date = S.draft.start || today(); if (!areas.length) { toast('여행지를 먼저 추가해 주세요'); return; } }
    const keys = areas.map(areaKey);
    const choices = fixed ? [] : S.places.filter((p) => keys.includes(areaKey(p.area)));
    S.ov = { t: 'visit', areas, choices, placeId, fixed, draft, tripId, editing: false,
      newPlace: { name: '', type: '식당', area: areas[0] || null, address: '' }, visit: { id: nid(), date, rating: 0, memo: '', photos: [], newPhotos: [] } };
    renderOv();
  },
  visitedit: (el) => {
    const p = S.places.find((x) => x.id === el.dataset.place), v = p && p.visits.find((x) => x.id === el.dataset.visit); if (!v) return;
    S.ov = { t: 'visit', areas: [p.area], choices: [], placeId: p.id, fixed: true, editing: true, tripId: v.tripId, visit: Object.assign({ newPhotos: [] }, JSON.parse(JSON.stringify(v))) };
    renderOv();
  },
  vchoose: (el) => { S.ov.placeId = el.dataset.id || null; renderOv(); },
  vtype: (el) => { S.ov.newPlace.type = el.dataset.t; renderOv(); },
  varea: (el) => { S.ov.newPlace.area = S.ov.areas[+el.dataset.i]; renderOv(); },
  vstar: (el) => { const n = +el.dataset.n; S.ov.visit.rating = S.ov.visit.rating === n ? 0 : n; renderOv(); },
  vrmphoto: (el) => { const v = S.ov.visit; (el.dataset.old ? v.photos : v.newPhotos).splice(+el.dataset.i, 1); renderOv(); },
  vsave: async () => {
    const o = S.ov, v = o.visit;
    if (!o.placeId && !o.newPlace.name.trim()) { toast('장소 이름을 적어 주세요'); return; }
    if (!o.placeId && !o.newPlace.area) { toast('지역이 없어요'); return; }
    if (!v.date) { toast('방문한 날을 골라 주세요'); return; }
    if (S.busy) return; S.busy = true;
    const keepOv = o;
    try {
      const olds = (v.photos || []).slice(), ups = [];
      if (v.newPhotos.length) {
        S.ov = { t: 'progress', msg: '사진을 올리는 중이에요', done: 0, total: v.newPhotos.length }; renderOv();
        for (const p of v.newPhotos) {
          const nm = p.file.name || 'photo.jpg', rec = { id: await S.store.putPhoto(p.file, p.file.name) };
          if (p.prevBlob) rec.prev = await S.store.putPhoto(p.prevBlob, 'prev_' + nm);
          rec.thumb = await S.store.putPhoto(p.thumbBlob, 'thumb_' + nm);
          ups.push(rec); S.ov.done++; renderOv();
        }
      }
      const photos = v.newFirst ? ups.concat(olds) : olds.concat(ups);
      const visit = { id: v.id, date: v.date, rating: v.rating || 0, memo: (v.memo || '').trim(), photos, tripId: o.tripId || null };
      if (S.store.preloadPhotos) await S.store.preloadPhotos(photos.map((x) => x.thumb));
      if (keepOv.draft) {
        S.draft.pendingVisits = (S.draft.pendingVisits || []).concat({ placeId: keepOv.placeId, newPlace: keepOv.placeId ? null : { name: keepOv.newPlace.name.trim(), type: keepOv.newPlace.type, area: keepOv.newPlace.area, address: (keepOv.newPlace.address || '').trim() }, visit });
      } else {
        let p = keepOv.placeId && S.places.find((x) => x.id === keepOv.placeId);
        if (p) p = Object.assign({}, p, { v: DATA_VERSION, visits: p.visits.some((x) => x.id === visit.id) ? p.visits.map((x) => (x.id === visit.id ? visit : x)) : p.visits.concat(visit) });
        else p = { id: nid(), v: DATA_VERSION, name: keepOv.newPlace.name.trim(), type: keepOv.newPlace.type, area: keepOv.newPlace.area, address: (keepOv.newPlace.address || '').trim(), visits: [visit], createdAt: new Date().toISOString() };
        await S.store.savePlace(p);
        const i = S.places.findIndex((x) => x.id === p.id); if (i >= 0) S.places[i] = p; else S.places.push(p);
        toast('장소 방문을 저장했어요');
      }
      S.busy = false; S.ov = null; render();
    } catch (e) { console.error(e); S.busy = false; S.ov = keepOv; renderOv(); toast('저장하지 못했어요. 인터넷 연결을 확인해 주세요.'); }
  },
  vdel: async () => {
    const o = S.ov, p = S.places.find((x) => x.id === o.placeId);
    if (!(await ask('이 방문 기록을 지울까요?', '별점, 한 줄 평, 사진이 이 장소에서 빠져요.', '지우기'))) { S.ov = o; renderOv(); return; }
    const next = Object.assign({}, p, { visits: p.visits.filter((x) => x.id !== o.visit.id) });
    if (!(await persist(() => S.store.savePlace(next), '지우기'))) return;
    S.places = S.places.map((x) => (x.id === next.id ? next : x)); render();
  },
  placeedit: (el) => {
    const p = S.places.find((x) => x.id === el.dataset.id); if (!p) return;
    S.ov = { t: 'place', place: { id: p.id, name: p.name, type: p.type, area: p.area, address: p.address || '', closed: p.closed && p.closed.kind ? Object.assign({}, p.closed) : null } }; renderOv();
  },
  ptype: (el) => { S.ov.place.type = el.dataset.t; renderOv(); },
  psave: async () => {
    const q = S.ov.place;
    if (!q.name.trim()) { toast('장소 이름을 적어 주세요'); return; }
    const p = Object.assign({}, S.places.find((x) => x.id === q.id), { name: q.name.trim(), type: q.type, area: q.area, address: (q.address || '').trim(), v: DATA_VERSION });
    if (q.closed && q.closed.kind) p.closed = { kind: q.closed.kind, since: q.closed.since || '', note: (q.closed.note || '').trim() }; else delete p.closed;
    if (!(await persist(() => S.store.savePlace(p)))) return;
    S.places = S.places.map((x) => (x.id === p.id ? p : x)); S.ov = null; render();
  },
  pdel: async (el) => {
    const id = el.dataset.id;
    if (!(await ask('이 장소를 지울까요?', '이 장소의 방문 기록과 사진이 모두 빠져요. 여행 기록은 남아요.', '지우기'))) return;
    if (!(await persist(() => S.store.deletePlace(id), '지우기'))) return;
    S.places = S.places.filter((p) => p.id !== id); toast('장소를 지웠어요'); back();
  },
  /* 가족 */
  famadd: () => { S.ov = { t: 'fam', fam: { id: nid(), name: '', birth: '' } }; renderOv(); },
  famedit: (el) => { const f = S.family.find((x) => x.id === el.dataset.id); S.ov = { t: 'fam', fam: Object.assign({ created: true }, f) }; renderOv(); },
  famsave: async () => {
    const f = S.ov.fam; if (!f.name.trim()) { toast('호칭이나 이름을 적어 주세요'); return; }
    const rec = { id: f.id, name: f.name.trim(), birth: f.birth || '' };
    if (f.def === false) rec.def = false;
    rec.char = charOf(f);
    const next = S.family.some((x) => x.id === rec.id) ? S.family.map((x) => (x.id === rec.id ? rec : x)) : S.family.concat(rec);
    if (!(await persist(() => S.store.saveFamily(next)))) return;
    S.family = next; S.ov = null; render();
  },
  famdel: async () => {
    const next = S.family.filter((x) => x.id !== S.ov.fam.id);
    if (!(await persist(() => S.store.saveFamily(next)))) return;
    S.family = next; S.ov = null; render();
  },
  signin: async () => {
    if (S.busy) return; S.busy = true; render();
    try {
      await S.store.signIn();
      LS.set('ft.auto', S.signAuto ? '1' : null); await S.store.setCache(S.signAuto);
      await loadData(); S.busy = false; home();
    }
    catch (e) { S.busy = false; render(); toast(String((e && e.message) || '로그인하지 못했어요')); }
  },
  importopen: () => { S.ov = { t: 'import' }; renderOv(); },
  importrun: async () => {
    let d;
    try { d = JSON.parse(document.getElementById('imp').value); } catch (e) { toast('붙여넣은 내용을 읽지 못했어요'); return; }
    const m = migrateAll((d.trips || []).filter((t) => t && t.id), (d.places || []).filter((p) => p && p.id));
    const trips = m.trips.filter((t) => !S.trips.some((x) => x.id === t.id));
    const places = m.places.filter((p) => !S.places.some((x) => x.id === p.id)).map((p) => Object.assign(p, { visits: p.visits.map((v) => Object.assign(v, { photos: [] })) }));
    S.busy = true; S.ov = { t: 'progress', msg: '기록을 가져오는 중이에요', done: 0, total: trips.length + places.length + 1 }; renderOv();
    try {
      if (!S.family.length && Array.isArray(d.family) && d.family.length) { await S.store.saveFamily(d.family); S.family = d.family; }
      S.ov.done++; renderOv();
      for (const t of trips) { t.photos = []; await S.store.saveTrip(t); S.trips.push(t); S.ov.done++; renderOv(); }
      for (const p of places) { await S.store.savePlace(p); S.places.push(p); S.ov.done++; renderOv(); }
      toast('여행 ' + trips.length + '개, 장소 ' + places.length + '곳을 가져왔어요');
    } catch (e) { toast('일부를 가져오지 못했어요'); }
    S.busy = false; S.ov = null; render();
  },
  /* 저장 위치 · 백업 */
  uselocal: async () => {
    try { localStorage.setItem('ft.mode', 'local'); } catch (e) { /* 무시 */ }
    S.store = window.FTStores.local(); await loadData(); home();
  },
  switchstore: async () => {
    const toDrive = S.store.kind !== 'drive';
    if (!(await ask(toDrive ? '구글 드라이브 저장으로 바꿀까요?' : '이 휴대폰 저장으로 바꿀까요?', '지금 기록은 자동으로 옮겨지지 않아요. 먼저 \'전체 백업 파일\'을 만들고, 바꾼 뒤에 \'백업 파일로 복원하기\'를 하세요.', '바꾸기'))) return;
    try { localStorage.setItem('ft.mode', toDrive ? 'drive' : 'local'); } catch (e) { /* 무시 */ }
    location.reload();
  },
  backup: exportAll,
  /* 함께 간 사람 거르기 */
  whoopen: () => { S.whoOpen = !S.whoOpen; render(); },
  whotoggle: (el) => { const id = el.dataset.id, i = S.who.indexOf(id); if (i >= 0) S.who.splice(i, 1); else S.who.push(id); render(); },
  whoclear: () => { S.who = []; S.whoOpen = false; render(); },
  person: (el) => go('person', { id: el.dataset.id }),
  /* 가족 */
  famchar: (el) => { S.ov.fam.char = el.dataset.c; renderOv(); },
  famdef: () => { const f = S.ov.fam; f.def = f.def === false; renderOv(); },
  famorder: () => { S.famReorder = S.family.slice(); render(); },
  famup: (el) => { moveItem('fam', +el.dataset.i, +el.dataset.i - 1); },
  famdown: (el) => { moveItem('fam', +el.dataset.i, +el.dataset.i + 1); },
  famorderdone: async () => {
    const next = S.famReorder; S.famReorder = null;
    if (next.map((f) => f.id).join() !== S.family.map((f) => f.id).join()) {
      if (!(await persist(() => S.store.saveFamily(next)))) { render(); return; }
      S.family = next; toast('가족 순서를 바꿨어요');
    }
    render();
  },
  /* 사진 순서 */
  phorder: () => { S.draft.reorder = !S.draft.reorder; render(); },
  phmove: (el) => moveItem('ph', +el.dataset.i, +el.dataset.i + +el.dataset.d),
  vswap: () => {
    const v = S.ov.visit;
    if ((v.photos || []).length === 2) v.photos.reverse(); else if ((v.newPhotos || []).length === 2) v.newPhotos.reverse(); else v.newFirst = !v.newFirst;
    renderOv();
  },
  regenprev: regenPrev,
  /* 슬라이드쇼 */
  sspick: () => { S.ov = { t: 'sspick' }; renderOv(); },
  ssplay: (el) => {
    let ts;
    if (el.dataset.trip) ts = S.trips.filter((t) => t.id === el.dataset.trip);
    else {
      const k = el.dataset.k || 'all';
      ts = T().filter((t) => k === 'all' || (k.startsWith('y:') ? (t.start || '').startsWith(k.slice(2)) : (t.places || []).some((p) => (k.startsWith('kr:') ? p.k === 'kr' && p.sido === k.slice(3) : p.k === 'w' && p.region === k.slice(2)))));
      ts = ts.slice().sort((a, b) => (a.start || '').localeCompare(b.start || ''));
    }
    const list = ts.flatMap((t) => (t.photos || []).map((p) => ({ p, t })));
    if (!list.length) { toast('보여 줄 사진이 없어요'); return; }
    S.ov = { t: 'ss', list, i: 0, speed: +(LS.get('ft.ssSpeed') || 5), paused: false };
    wakeOn(); ssGo(0);
  },
  sstap: () => { if (!S.ov || S.ov.t !== 'ss') return; S.ov.paused = !S.ov.paused; renderOv(); ssSchedule(); },
  ssspeed: (el) => { S.ov.speed = +el.dataset.s; LS.set('ft.ssSpeed', String(S.ov.speed)); S.ov.paused = false; renderOv(); ssSchedule(); },
  ssgo: (el) => ssGo(+el.dataset.d),
  ssclose: () => { clearTimeout(ssTimer); wakeOff(); S.ov = null; renderOv(); },
  /* 장소 정보 */
  pclosed: (el) => { const k = el.dataset.k; S.ov.place.closed = k === '영업 중' ? null : Object.assign({ since: '', note: '' }, S.ov.place.closed || {}, { kind: k }); renderOv(); },
  parea: () => { const a = S.ov.place.area; S.pick = { tab: a && a.k === 'w' ? 'w' : 'kr', sido: null, region: null, target: 'place', ret: S.ov }; S.ov = { t: 'pick' }; renderOv(); },
  vareapick: () => { const a = S.ov.newPlace.area; S.pick = { tab: a && a.k === 'w' ? 'w' : 'kr', sido: null, region: null, target: 'newplace', ret: S.ov }; S.ov = { t: 'pick' }; renderOv(); },
  /* 드라이브 연결 */
  connect: async () => {
    const o = S.ov && S.ov.t === 'connect' ? S.ov : null;
    if (S.busy) return; S.busy = true;
    if (o) { o.busy = true; renderOv(); }
    try {
      await S.store.connect();
      await loadData();
      S.busy = false; toast('드라이브에 연결했어요');
      if (o) { S.ov = o.prev || null; render(); if (o.act && A[o.act]) A[o.act]({ dataset: o.ds || {} }); } else render();
    } catch (e) { S.busy = false; if (o) o.busy = false; render(); toast(String((e && e.message) || '연결하지 못했어요')); }
  },
  signauto: () => { S.signAuto = !S.signAuto; render(); },
  autologin: async () => {
    if (isAuto()) {
      if (!(await ask('자동 로그인을 끌까요?', '이 휴대폰에 보관한 기록 사본과 앱 암호가 지워져요. 다음부터는 앱을 열 때마다 로그인해요.', '끄기'))) return;
      LS.set('ft.auto', null); LS.set('ft.pin', null); LS.set('ft.pinFail', null); await S.store.setCache(false); render();
    } else {
      LS.set('ft.auto', '1'); await S.store.setCache(true); render();
      toast('자동 로그인을 켰어요. 원하면 아래에서 암호를 걸 수 있어요.');
      if (S.store.connected) S.store.keepThumbs(allThumbs());
    }
  },
  pintoggle: async () => {
    if (hasPin()) {
      if (!(await ask('앱 암호를 끌까요?', '앱을 열 때 암호를 묻지 않아요.', '끄기'))) return;
      LS.set('ft.pin', null); LS.set('ft.pinFail', null); render(); return;
    }
    S.ov = { t: 'pinset', step: 1, buf: '', first: '', msg: '' }; renderOv();
  },
  pinchange: () => { S.ov = { t: 'pinset', step: 1, buf: '', first: '', msg: '' }; renderOv(); },
  psk: async (el) => {
    const o = S.ov; if (o.buf.length >= 4) return;
    o.buf += el.dataset.k; o.msg = ''; renderOv();
    if (o.buf.length < 4) return;
    if (o.step === 1) { o.first = o.buf; o.buf = ''; o.step = 2; setTimeout(renderOv, 150); return; }
    if (o.buf !== o.first) { Object.assign(o, { step: 1, buf: '', first: '', msg: '두 번 누른 암호가 달라요. 처음부터 다시 눌러 주세요.' }); setTimeout(renderOv, 150); return; }
    const salt = nid();
    LS.set('ft.pin', JSON.stringify({ salt, hash: await pinHash(o.buf, salt) })); LS.set('ft.pinFail', null);
    S.ov = null; render(); toast('앱 암호를 걸었어요');
  },
  psdel: () => { S.ov.buf = S.ov.buf.slice(0, -1); renderOv(); },
  pinkey: async (el) => {
    if (pinFail().until > Date.now() || pinBuf.length >= 4) return;
    pinBuf += el.dataset.k; S.lockMsg = ''; renderLock();
    if (pinBuf.length < 4) return;
    const ok = await checkPin(pinBuf); pinBuf = '';
    if (ok) { LS.set('ft.pinFail', null); S.locked = false; S.lockMsg = ''; render(); return; }
    const f = pinFail(); f.n = (f.n || 0) + 1;
    if (f.n >= 5) { f.until = Date.now() + 30000; f.n = 0; S.lockMsg = ''; } else S.lockMsg = '암호가 달라요 (' + f.n + '/5)';
    LS.set('ft.pinFail', JSON.stringify(f)); setTimeout(renderLock, 120);
  },
  pindel: () => { pinBuf = pinBuf.slice(0, -1); renderLock(); },
  pinforgot: () => { S.forgot = true; renderLock(); },
  pinforgotno: () => { S.forgot = false; renderLock(); },
  pinforgotyes: () => doLogout(),
  logout: async () => {
    if (!(await ask('이 휴대폰에서 로그아웃할까요?', '기록은 구글 드라이브에 그대로 있어요. 다시 로그인하면 돌아와요.', '로그아웃'))) return;
    doLogout();
  },
  bigtext: () => { LS.set('ft.big', LS.get('ft.big') === '1' ? null : '1'); applyBig(); render(); },
  /* 공유 링크 */
  share: () => { if (S.store && S.store.canShare) go('shares'); else toast('공유 링크는 구글 드라이브에 저장할 때 쓸 수 있어요'); },
  dshare: (el) => { const a = S.draft.shareIn, id = el.dataset.id, i = a.indexOf(id); if (i >= 0) a.splice(i, 1); else a.push(id); render(); },
  sharenew: () => { S.ov = { t: 'share', share: { id: nid(), name: S.shares.length ? '' : '가족용', scope: 'all', trips: [], memo: true, notes: true, isNew: true } }; renderOv(); },
  shareedit: (el) => { const s = S.shares.find((x) => x.id === el.dataset.id); if (!s) return; S.ov = { t: 'share', share: Object.assign({ trips: [] }, JSON.parse(JSON.stringify(s))) }; renderOv(); },
  shscope: (el) => { S.ov.share.scope = el.dataset.k; renderOv(); },
  shtrip: (el) => { const a = S.ov.share.trips, id = el.dataset.id, i = a.indexOf(id); if (i >= 0) a.splice(i, 1); else a.push(id); renderOv(); },
  shmemo: () => { S.ov.share.memo = !S.ov.share.memo; renderOv(); },
  shnotes: () => { S.ov.share.notes = !S.ov.share.notes; renderOv(); },
  sharesave: async () => {
    const sh = S.ov.share;
    if (!sh.name.trim()) { toast('링크 이름을 적어 주세요'); return; }
    if (sh.scope === 'some' && !sh.trips.length) { toast('보여 줄 여행을 하나 이상 골라 주세요'); return; }
    if (S.busy) return; S.busy = true;
    const isNew = sh.isNew, keep = S.ov;
    const rec = { id: sh.id, name: sh.name.trim(), scope: sh.scope, trips: sh.scope === 'some' ? sh.trips.slice() : [], memo: !!sh.memo, notes: !!sh.notes, fileId: sh.fileId || null, createdAt: sh.createdAt || new Date().toISOString() };
    const list = S.shares.some((x) => x.id === rec.id) ? S.shares.map((x) => (x.id === rec.id ? rec : x)) : S.shares.concat(rec);
    try {
      await syncAllShares(list, true);
      S.busy = false; S.ov = null; render();
      toast(isNew ? '링크를 만들었어요. \'링크 보내기\'로 보내세요.' : '공유 링크를 고쳤어요');
    } catch (e) { console.error(e); S.busy = false; S.ov = keep; renderOv(); toast('링크를 만들지 못했어요. 인터넷 연결을 확인해 주세요.'); }
  },
  sharestop: async (el) => {
    const sh = S.shares.find((x) => x.id === el.dataset.id); if (!sh) return;
    if (!(await ask('\'' + sh.name + '\' 공유를 멈출까요?', '이 링크는 바로 열리지 않게 돼요. 다시 공유하려면 새 링크를 만들어야 해요.', '공유 중지'))) return;
    if (S.busy) return; S.busy = true;
    try {
      await S.store.removeShareFile(sh.fileId);
      await syncAllShares(S.shares.filter((x) => x.id !== sh.id), true);
      toast('공유를 멈췄어요');
    } catch (e) { console.error(e); toast('공유를 멈추지 못했어요. 다시 해 주세요.'); }
    S.busy = false; S.ov = null; render();
  },
  sharecopy: async (el) => {
    const sh = S.shares.find((x) => x.id === el.dataset.id); if (!sh || !sh.fileId) return;
    try { await navigator.clipboard.writeText(shareLink(sh)); toast('링크를 복사했어요'); } catch (e) { toast('복사하지 못했어요'); }
  },
  sharesend: async (el) => {
    const sh = S.shares.find((x) => x.id === el.dataset.id); if (!sh || !sh.fileId) return;
    const url = shareLink(sh);
    if (navigator.share) { try { await navigator.share({ title: '우리 가족 여행기록', text: '우리 가족 여행기록 (' + sh.name + ') 보기 전용 링크예요.', url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(url); toast('링크를 복사했어요. 카톡에 붙여넣어 보내세요.'); } catch (e) { toast('복사하지 못했어요'); }
  },
  /* 설정 */
  sample: addSample,
  copyjson: async () => {
    const data = JSON.stringify({ v: DATA_VERSION, exportedAt: new Date().toISOString(), trips: S.trips, places: S.places, family: S.family }, null, 1);
    try { await navigator.clipboard.writeText(data); toast('복사했어요. 메모 앱 등에 붙여 두세요.'); } catch (e) { toast('복사하지 못했어요'); }
  },
  wipe: async () => {
    if (!(await ask('모든 기록을 지울까요?', '여행, 장소, 가족 정보가 모두 지워져요. 되돌릴 수 없어요.', '모두 지우기'))) return;
    S.busy = true;
    try {
      for (const t of S.trips) await S.store.deleteTrip(t.id);
      for (const p of S.places) await S.store.deletePlace(p.id);
      await S.store.saveFamily([]);
      S.trips = []; S.places = []; S.family = []; toast('모두 지웠어요');
    } catch (e) { toast('일부를 지우지 못했어요'); }
    S.busy = false; render();
  }
};
function moveItem(group, from, to) {
  const arr = group === 'fam' ? S.famReorder : group === 'ph' ? S.draft && S.draft.photos : null;
  if (!arr || to < 0 || to >= arr.length || from === to) return;
  const [x] = arr.splice(from, 1); arr.splice(to, 0, x); render();
}
function needPrev() {
  const out = [];
  S.trips.forEach((t) => (t.photos || []).forEach((p) => { if (!p.prev && p.id) out.push({ rec: t, p }); }));
  S.places.forEach((pl) => pl.visits.forEach((v) => (v.photos || []).forEach((p) => { if (!p.prev && p.id) out.push({ rec: pl, p }); })));
  return out;
}
async function regenPrev() {
  if (S.busy) return;
  const jobs = needPrev();
  if (!jobs.length) { toast('모든 사진이 이미 고화질이에요'); return; }
  if (!(await ask('사진 ' + jobs.length + '장의 미리보기를 고화질로 다시 만들까요?', '드라이브의 원본을 내려받아 새로 만들어요. 와이파이에서 하는 걸 권해요. 중간에 멈춰도 다음에 이어서 할 수 있어요.', '시작'))) return;
  S.busy = true; S.ov = { t: 'progress', msg: '고화질 미리보기를 만드는 중이에요', done: 0, total: jobs.length }; renderOv();
  const dirty = new Set(); let fail = 0;
  const flushDirty = async () => { for (const r of dirty) { if (r.visits) await S.store.savePlace(r); else await S.store.saveTrip(r); } dirty.clear(); };
  try {
    for (const j of jobs) {
      try {
        const b = await S.store.getPhotoBlob(j.p.id);
        const r = await makeThumb(b, 1280, 0.86); URL.revokeObjectURL(r.url);
        j.p.prev = await S.store.putPhoto(r.blob, 'prev_' + j.p.id + '.jpg');
        dirty.add(j.rec);
      } catch (e) { fail++; }
      S.ov.done++; renderOv();
      if (dirty.size >= 5) await flushDirty();
    }
    await flushDirty();
    toast('미리보기를 고화질로 바꿨어요' + (fail ? ' (' + fail + '장은 원본을 읽지 못해 그대로 뒀어요)' : ''));
  } catch (e) { console.error(e); toast('중간에 멈췄어요. 다시 누르면 이어서 해요.'); }
  S.busy = false; S.ov = null; render();
}
/* 슬라이드쇼 */
let ssTimer = null, wake = null;
async function wakeOn() { try { if (navigator.wakeLock) wake = await navigator.wakeLock.request('screen'); } catch (e) { wake = null; } }
function wakeOff() { try { if (wake) wake.release(); } catch (e) { /* 무시 */ } wake = null; }
function ssSchedule() {
  clearTimeout(ssTimer);
  if (S.ov && S.ov.t === 'ss' && !S.ov.paused) ssTimer = setTimeout(() => ssGo(1), S.ov.speed * 1000);
}
function ssNeed(p) { return p.prev || (S.store && S.store.connected ? p.id : p.thumb); }
async function ssGo(d) {
  const o = S.ov; if (!o || o.t !== 'ss') return;
  clearTimeout(ssTimer);
  const n = o.list.length, i = ((o.i + d) % n + n) % n;
  if (S.store.preloadPhotos) {
    await S.store.preloadPhotos([ssNeed(o.list[i].p)], keepPrev());
    S.store.preloadPhotos([ssNeed(o.list[(i + 1) % n].p)], keepPrev());
  } else { const nx = new Image(); nx.src = ssUrl(o.list[(i + 1) % n].p); }
  if (S.ov !== o) return;
  o.i = i; renderOv(); ssSchedule();
}
function allThumbs() {
  return S.trips.flatMap((t) => (t.photos || []).map((p) => p.thumb)).concat(S.places.flatMap((p) => p.visits.flatMap((v) => (v.photos || []).map((x) => x.thumb)))).filter(Boolean);
}
async function doLogout() {
  LS.set('ft.auto', null); LS.set('ft.pin', null); LS.set('ft.pinFail', null);
  try { if (S.store && S.store.setCache) await S.store.setCache(false); } catch (e) { /* 무시 */ }
  location.reload();
}
function addArea(a) {
  const P = S.pick || {};
  if (P.target === 'place') { S.ov = P.ret; S.ov.place.area = a; S.pick = null; renderOv(); return; }
  if (P.target === 'newplace') {
    S.ov = P.ret; S.pick = null;
    if (!S.ov.areas.some((x) => areaKey(x) === areaKey(a) && (x.country || '') === (a.country || ''))) S.ov.areas = S.ov.areas.concat(a);
    S.ov.newPlace.area = a; renderOv(); return;
  }
  const d = S.draft;
  if (!d.places.some((p) => areaKey(p) === areaKey(a) && (p.country || '') === (a.country || ''))) d.places.push(a);
  S.ov = null; render();
}

const NEEDS_DRIVE = new Set(['save', 'deltrip', 'vsave', 'vdel', 'psave', 'pdel', 'famsave', 'famdel', 'famorderdone', 'regenprev', 'sample', 'importrun', 'wipe', 'backup', 'sharesave', 'sharestop', 'autologin']);
const VIEW_OK = new Set(['back', 'home', 'go', 'trip', 'sido', 'places', 'place', 'selkr', 'selsg', 'selw', 'menu', 'menuclose', 'zoom', 'filter', 'mapof', 'lb', 'lbstep', 'ovclose', 'bigtext', 'tab', 'selc', 'person', 'whoopen', 'whotoggle', 'whoclear', 'sspick', 'ssplay', 'sstap', 'ssspeed', 'ssgo', 'ssclose']);
const LOCK_OK = new Set(['pinkey', 'pindel', 'pinforgot', 'pinforgotno', 'pinforgotyes']);
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act, f = A[act];
  if (!f) return;
  e.preventDefault();
  if (S.locked && !LOCK_OK.has(act)) return;
  if (S.viewer && !VIEW_OK.has(act)) return;
  if (NEEDS_DRIVE.has(act) && needConnect() && !(act === 'autologin' && isAuto())) {
    S.ov = { t: 'connect', act, ds: Object.assign({}, el.dataset), prev: S.ov }; renderOv(); return;
  }
  f(el);
});
/* 끌어서 순서 바꾸기 (순서 바꾸기 모드에서만) */
let drag = null;
document.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('.reorder [data-dg]');
  if (!el || e.target.closest('button')) return;
  drag = { el, group: el.dataset.dg, from: +el.dataset.di, x0: e.clientX, y0: e.clientY, on: false, over: null };
});
document.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
  if (!drag.on) { if (Math.hypot(dx, dy) < 6) return; drag.on = true; drag.el.classList.add('lift'); }
  e.preventDefault();
  drag.el.style.transform = `translate(${dx}px,${dy}px)`;
  const hit = document.elementFromPoint(e.clientX, e.clientY);
  const tg = hit && hit.closest(`.reorder [data-dg="${drag.group}"]`);
  if (drag.over && drag.over !== tg) drag.over.classList.remove('over');
  drag.over = tg && tg !== drag.el ? tg : null;
  if (drag.over) drag.over.classList.add('over');
}, { passive: false });
function endDrag() {
  if (!drag) return;
  const d = drag; drag = null;
  d.el.classList.remove('lift'); d.el.style.transform = '';
  if (d.over) { d.over.classList.remove('over'); moveItem(d.group, d.from, +d.over.dataset.di); }
}
document.addEventListener('pointerup', endDrag);
document.addEventListener('pointercancel', endDrag);
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); return; }
  if (S.ov && S.ov.t === 'ss') wakeOn();
  if (hiddenAt && Date.now() - hiddenAt > 60000 && !S.locked && canLock()) { S.locked = true; pinBuf = ''; S.forgot = false; render(); }
});
document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.dataset.bind && S.draft) {
    S.draft[el.dataset.bind] = el.value;
    if (el.dataset.bind === 'start' && (!S.draft.end || S.draft.end < el.value)) { S.draft.end = el.value; const te = document.getElementById('te'); if (te) te.value = el.value; }
  }
  if (el.dataset.pbind && S.ov && S.ov.place) S.ov.place[el.dataset.pbind] = el.value;
  if (el.dataset.vbind && S.ov && S.ov.visit) S.ov.visit[el.dataset.vbind] = el.value;
  if (el.dataset.npbind && S.ov && S.ov.newPlace) S.ov.newPlace[el.dataset.npbind] = el.value;
  if (el.dataset.fbind && S.ov && S.ov.fam) S.ov.fam[el.dataset.fbind] = el.value;
  if (el.dataset.cbind && S.ov && S.ov.place && S.ov.place.closed) S.ov.place.closed[el.dataset.cbind] = el.value;
  if (el.dataset.sbind && S.ov && S.ov.share) S.ov.share[el.dataset.sbind] = el.value;
});
document.addEventListener('change', async (e) => {
  const el = e.target;
  if (el.id === 'restoreIn' && el.files[0]) {
    const f = el.files[0]; el.value = '';
    if (needConnect()) { S.ov = { t: 'connect', prev: null }; renderOv(); toast('먼저 드라이브에 연결한 뒤 다시 골라 주세요'); return; }
    restoreAll(f); return;
  }
  if ((el.dataset.bind === 'start' || el.dataset.bind === 'end') && S.draft && S.view.name === 'edit') { render(); return; }
  if (el.id === 'visitFile' && S.ov && S.ov.visit) {
    const v = S.ov.visit; let room = VISIT_PHOTOS - v.photos.length - v.newPhotos.length, cut = 0;
    for (const f of [...el.files]) {
      if (room <= 0) { cut++; continue; }
      if (f.size > 20 * 1024 * 1024) continue;
      try { v.newPhotos.push(Object.assign({ file: f }, await makeSizes(f))); room--; } catch (err) { /* 건너뜀 */ }
    }
    if (cut) toast('방문 한 번에 사진은 ' + VISIT_PHOTOS + '장까지예요');
    renderOv(); return;
  }
  if (el.id !== 'fileIn' || !S.draft) return;
  const room = photoMax(S.draft.start, S.draft.end) - S.draft.photos.length;
  const files = [...el.files].slice(0, Math.max(0, room));
  let skipped = 0;
  if (el.files.length > files.length) toast('이 여행은 최대 ' + photoMax(S.draft.start, S.draft.end) + '장이라 ' + (el.files.length - files.length) + '장은 빼고 넣었어요');
  for (const f of files) {
    if (f.size > 20 * 1024 * 1024) { skipped++; continue; }
    try { S.draft.photos.push(Object.assign({ file: f }, await makeSizes(f))); } catch (err) { skipped++; }
  }
  if (skipped) toast(skipped + '장은 넣지 못했어요 (20MB 넘음 또는 읽을 수 없는 형식)');
  render();
});

/* ================= 시작 ================= */
async function loadData() {
  if (!S.store) return;
  try {
    const d = await S.store.load();
    const m = migrateAll(d.trips || [], d.places || []);
    S.trips = m.trips; S.places = m.places; S.family = d.family || []; S.shares = d.shares || [];
    if (S.trips.concat(S.places).some((r) => r.v > DATA_VERSION)) toast('새 버전 앱으로 저장된 기록이 있어요. 새로고침해 주세요.');
    if (S.store.preloadPhotos) await S.store.preloadPhotos(allThumbs(), S.store.kind === 'drive' && isAuto());
  } catch (e) { console.error(e); toast('기록을 불러오지 못했어요'); }
}
async function openViewer(fileId) {
  const st = window.openShare ? window.openShare(fileId) : null;
  const fail = (msg) => { $app.innerHTML = `<div class="pad" style="text-align:center;padding-top:80px"><img src="img/px/sync_error.png" alt="" style="width:200px"><h1 style="font-size:24px;margin:10px 0 6px;color:var(--woodd)">링크를 열 수 없어요</h1><p class="mut" style="margin:0">${msg}</p></div>`; };
  if (!st) { fail('주소가 잘못됐거나 아직 준비되지 않은 링크예요.'); return; }
  try {
    const d = await st.load();
    const m = migrateAll(d.trips, d.places);
    S.store = st; S.trips = m.trips; S.places = m.places; S.family = d.family; S.viewer = d.meta || { name: '' };
  } catch (e) { console.error(e); fail(e && e.status === 404 ? '공유가 멈췄거나 주소가 바뀌었어요.<br>보내 준 가족에게 새 링크를 받아 주세요.' : '인터넷 연결을 확인하고 다시 열어 주세요.'); return; }
  render(true);
}
(async function start() {
  try {
    const [k, w] = await Promise.all([fetch('data/korea.json').then((r) => r.json()), fetch('data/world.json').then((r) => r.json())]);
    S.kr = k; S.world = w;
  } catch (e) { $app.innerHTML = '<p class="empty">지도 데이터를 불러오지 못했어요. 새로고침해 주세요.</p>'; return; }
  applyBig();
  const sm = /[#&]s=([A-Za-z0-9_-]+)/.exec(location.hash);
  if (sm) return openViewer(sm[1]);
  S.store = wrapStore(await window.openStore());
  if (S.store && S.store.preload) S.store.preload();
  if (S.store && S.store.needsSignIn) {
    if (isAuto() && (await S.store.useCache())) { await loadData(); S.locked = canLock(); render(true); return; }
    S.view = { name: 'signin' }; render(true); return;
  }
  await loadData();
  S.locked = canLock();
  render(true);
})();
}
