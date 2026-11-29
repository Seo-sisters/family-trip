{
/* ================= 기본 ================= */
const $app = document.getElementById('app');
const $ov = document.createElement('div'); document.body.appendChild($ov);
const S = { store: null, trips: [], places: [], family: [], view: { name: 'home' }, stack: [], kr: null, world: null,
  sel: { kr: null, sido: {}, world: null }, z: 1.35, wpos: null, menu: false, ov: null, draft: null, pick: null, filter: '전체', busy: false };
/* 데이터 형식 버전. 저장 형식을 바꿀 때만 올리고, 아래 migrate에 옛 형식 → 새 형식 변환을 한 단계씩 더한다.
   앱 화면을 고치는 일반 업데이트에서는 그대로 둔다. */
const DATA_VERSION = 2;
function migrate(rec) {
  const r = Object.assign({}, rec);
  if (!r.v) r.v = 1;            // 시험판 1 이전 기록(번호 없음)은 1로 본다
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
/* 사진 장수 규칙: 여행 일수가 shortDays 이하면 하루 shortPerDay장, 넘으면 하루 perDay장 */
const RULE = Object.assign({ shortDays: 1, shortPerDay: 5, perDay: 3 }, (window.APP_CONFIG || {}).photoRule || {});
function tripDays(s, e) { if (!s) return 1; return Math.max(1, Math.round((Date.parse(e || s) - Date.parse(s)) / 864e5) + 1); }
function photoMax(s, e) { const d = tripDays(s, e); return d * (d <= RULE.shortDays ? RULE.shortPerDay : RULE.perDay); }
const VISIT_PHOTOS = 2;
const starText = (n) => (n ? '★'.repeat(n) + '☆'.repeat(5 - n) : '별점 없음');
function placeStats(p) {
  const v = p.visits || [], r = v.filter((x) => x.rating);
  return { n: v.length, avg: r.length ? r.reduce((a, b) => a + b.rating, 0) / r.length : 0, last: v.map((x) => x.date).sort().pop() || '' };
}
const PAL = ['#1F5A6B', '#4F8797', '#8DB5C0', '#CFE0E4'];
const PAPER = '#FBFAF6';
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
  edit: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h8M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/></svg>',
  share: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4"/><path d="M5 12v8h14v-8"/></svg>',
  list: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>',
  plus: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  globe: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/></svg>',
  kr: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 3l3 2 2-1 2 3-1 3 2 3-2 3 1 3-3 2-3-1-2 1-2-3 1-3-2-3 2-3-1-3z"/></svg>',
  pen: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h8M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/></svg>'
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
function tripsIn(test) { return S.trips.filter((t) => (t.places || []).some(test)).sort(byRecent); }
function toast(msg) {
  const d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role', 'status'); d.textContent = msg;
  document.body.appendChild(d); setTimeout(() => d.remove(), 2600);
}
const photoUrl = (id) => (id && S.store ? S.store.photoUrl(id) : '');

/* ================= 이동 ================= */
function go(name, args) { S.stack.push(S.view); S.view = Object.assign({ name }, args || {}); S.ov = null; S.menu = false; render(true); }
function back() { S.view = S.stack.pop() || { name: 'home' }; S.ov = null; S.menu = false; render(true); }
function home() { S.stack = []; S.view = { name: 'home' }; S.ov = null; render(true); }

function top(title, sub, right) {
  return `<header class="top"><button class="ib" data-act="back" aria-label="뒤로">${ico.back}</button>
    <h1>${sub ? `<small>${esc(sub)}</small>` : ''}${esc(title)}</h1>${right || '<span style="width:44px"></span>'}</header>`;
}
function legend(world) {
  const lab = world ? ['가장 최근', '', '', '오래전'] : ['3개월', '6개월', '1년', '1년 넘음'];
  return `<div class="legend"><b style="color:var(--ink)">${world ? '최근 다녀온 순서' : '마지막으로 다녀온 때'}</b>${PAL.map((c, i) => `<span><i style="background:${c}"></i>${lab[i]}</span>`).join('')}</div>`;
}
function tripRow(t) {
  const p = (t.places || [])[0] || {};
  const lead = p.k === 'w' ? `<span class="flag" aria-hidden="true">${flag(p.iso)}</span>` : '<span class="tag">국내</span>';
  const where = (t.places || []).map(areaLabel).join(', ');
  return `<button class="row" data-act="trip" data-id="${esc(t.id)}">${lead}<span class="t"><small>${esc(range(t))}${where ? ' · ' + esc(where) : ''}</small><b>${esc(t.title)}</b></span>${ico.chev}</button>`;
}

/* ================= 화면: 홈 ================= */
function vHome() {
  const krSet = new Set(), wSet = new Set();
  S.trips.forEach((t) => (t.places || []).forEach((p) => (p.k === 'kr' ? krSet.add(p.sido) : wSet.add(p.region))));
  const recent = S.trips.slice().sort(byRecent).slice(0, 3);
  return `<a class="ib" href="#" data-act="go" data-v="settings" aria-label="설정 · 가족" style="position:absolute;right:12px;top:12px;z-index:2">${ico.gear}</a>
  <div class="pad" style="text-align:center;padding-top:34px">
    <img src="img/mountain.png" alt="" style="width:86px">
    <h1 style="margin:4px 0 0;font-size:32px;line-height:1.15;letter-spacing:-.5px">우리 가족<br>여행기록</h1>
    <div class="stat" style="margin-top:8px"><span>여행 <b>${S.trips.length}</b></span><span>시·도 <b>${krSet.size}</b>/17</span><span>해외 권역 <b>${wSet.size}</b>/17</span></div>
    <img src="img/hero.jpg" alt="지도를 함께 보며 웃는 가족 그림" style="width:240px;height:240px;margin-top:4px;-webkit-mask-image:radial-gradient(circle,#000 60%,transparent 72%);mask-image:radial-gradient(circle,#000 60%,transparent 72%)">
  </div>
  <nav class="pad" style="display:flex;flex-direction:column;gap:12px" aria-label="메뉴">
    <button class="menu" data-act="go" data-v="kr">${ico.kr}<span>국내 여행</span>${ico.chev}</button>
    <button class="menu" data-act="go" data-v="world">${ico.globe}<span>해외 여행</span>${ico.chev}</button>
    <button class="menu" data-act="new">${ico.pen}<span>여행 기록하기</span>${ico.chev}</button>
  </nav>
  <section class="pad sec">${S.trips.length ? `<h2>최근 여행</h2>${recent.map(tripRow).join('')}` :
    `<div class="card" style="text-align:center"><img src="img/empty.png" alt="" style="width:150px"><p style="margin:6px 0 12px">아직 기록한 여행이 없어요.</p>
      <button class="btn" data-act="sample">예시 여행으로 둘러보기</button><p class="note">예시는 설정에서 한 번에 지울 수 있어요.</p></div>`}</section>
  ${backupNag()}
  <p class="note pad" style="text-align:center;margin-top:20px">저장 위치: ${esc(S.store ? S.store.label : '저장할 수 없음')}</p>
  <img src="img/ground.png" alt="" style="display:block;width:100%;margin-top:10px">`;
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
  S.trips.forEach((t) => (t.places || []).forEach((p) => {
    if (p.k !== 'kr') return;
    const e = tripEnd(t);
    const a = sido[p.sido] || (sido[p.sido] = { n: 0, last: '' }); a.n++; if (e > a.last) a.last = e;
    if (p.sigun) { const k = p.sido + '|' + p.sigun; const b = sigun[k] || (sigun[k] = { n: 0, last: '' }); b.n++; if (e > b.last) b.last = e; }
  }));
  return { sido, sigun };
}
const fillOf = (st) => (st && st.last ? PAL[bucket(st.last)] : PAPER);

/* ================= 화면: 국내 ================= */
function vKr() {
  const K = S.kr.sido, st = krStats().sido, sel = S.sel.kr;
  const visited = Object.keys(st).length;
  const paths = K.items.map((i) => `<path class="r" data-act="selkr" data-k="${i.code}" d="${i.d}" fill="${fillOf(st[i.code])}" stroke="${fillOf(st[i.code])}" stroke-width="0.6"><title>${esc(i.name)}</title></path>`).join('');
  const s = sel && sidoBy(sel);
  const outline = s ? `<path d="${s.o}" fill="none" stroke="#2A2A2A" stroke-width="3" stroke-linejoin="round" pointer-events="none"/>` : '';
  const chips = Object.entries(METRO).map(([c, [x, y]]) => `<button class="mlab${sel === c ? ' on' : ''}" style="left:${(x / K.w * 100).toFixed(2)}%;top:${(y / K.h * 100).toFixed(2)}%" data-act="selkr" data-k="${c}" aria-label="${esc(sidoBy(c).name)}">${esc(sidoBy(c).short)}</button>`).join('');
  let card = '<p class="note">지도에서 도를 누르세요. 특별·광역시는 이름표를 누르면 돼요.</p>';
  if (s) {
    const ts = tripsIn((p) => p.k === 'kr' && p.sido === sel);
    const pl = S.places.filter((p) => p.area && p.area.k === 'kr' && p.area.sido === sel).length;
    card = `<div class="card"><div style="display:flex;align-items:baseline;gap:8px"><h2 style="margin:0;flex:1">${esc(s.name)}</h2><span class="mut" style="font-size:13px">여행 ${ts.length}번</span></div>
      ${ts.slice(0, 3).map(tripRow).join('') || '<p class="note">아직 이곳 여행 기록이 없어요.</p>'}
      <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">
        ${isMetro(sel) ? '' : `<button class="btn sm dark" data-act="sido" data-k="${sel}">시·군 지도 ${ico.chev}</button>`}
        <button class="btn sm" data-act="places" data-a="${esc('kr|' + sel + '|')}">장소 ${pl}곳</button>
        <button class="btn sm" data-act="new" data-a="${esc('kr|' + sel + '|')}">+ 기록</button>
      </div></div>`;
  }
  return top('국내 여행', '', `<span style="width:44px;font-size:12px;font-weight:700;text-align:center">${visited}/17</span>`) +
    `<div class="pad"><div class="mapbox" style="max-width:${K.w}px">
      <svg viewBox="0 0 ${K.w} ${K.h}" role="img" aria-label="대한민국 시·도 지도">${paths}<path d="${K.borders}" fill="none" stroke="#2A2A2A" stroke-width="1.1" stroke-linejoin="round" pointer-events="none"/>${outline}</svg>
      <img src="img/lighthouse.png" alt="" style="position:absolute;right:0;bottom:4px;width:62px;pointer-events:none">
      ${chips}</div>${legend(false)}${card}</div>`;
}

/* ================= 화면: 도 → 시·군 ================= */
function vSido() {
  const code = S.view.code, G = S.kr.sigun[code], st = krStats().sigun;
  const sel = S.sel.sido[code];
  const fs = G.items.length > 25 ? 9 : 10.5;
  const paths = G.items.map((i, n) => { const f = fillOf(st[code + '|' + i.name]); return `<path class="r" data-act="selsg" data-n="${n}" d="${i.d}" fill="${f}" stroke="${f}" stroke-width="0.6"><title>${esc(i.name)}</title></path>`; }).join('');
  const labels = G.items.map((i) => `<text x="${i.cx}" y="${i.cy}" text-anchor="middle" dominant-baseline="middle" font-size="${fs}" font-weight="700" fill="#2A2A2A" stroke="#FBFAF6" stroke-width="3" paint-order="stroke" pointer-events="none">${esc(i.name.replace(/(시|군)$/, ''))}</text>`).join('');
  const si = sel != null ? G.items[sel] : null;
  const outline = si ? `<path d="${si.o}" fill="none" stroke="#2A2A2A" stroke-width="3" stroke-linejoin="round" pointer-events="none"/>` : '';
  const visited = G.items.filter((i) => st[code + '|' + i.name]).length;
  let card = '<p class="note">지도에서 시·군을 누르세요.</p>';
  if (si) {
    const ts = tripsIn((p) => p.k === 'kr' && p.sido === code && p.sigun === si.name);
    const a = 'kr|' + code + '|' + si.name;
    const pl = S.places.filter((p) => p.area && areaKey(p.area) === a).length;
    card = `<div class="card"><div style="display:flex;align-items:baseline;gap:8px"><h2 style="margin:0;flex:1">${esc(si.name)}</h2><span class="mut" style="font-size:13px">여행 ${ts.length}번</span></div>
      ${ts.map(tripRow).join('') || '<p class="note">아직 이곳 여행 기록이 없어요.</p>'}
      <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn sm dark" data-act="places" data-a="${esc(a)}">장소 모아보기 · ${pl}곳</button><button class="btn sm" data-act="new" data-a="${esc(a)}">+ 기록</button></div></div>`;
  }
  return top(G.name, '국내 여행', `<span style="width:44px;font-size:12px;font-weight:700;text-align:center">${visited}/${G.items.length}</span>`) +
    `<div class="pad"><div class="mapbox" style="max-width:${G.w}px"><svg viewBox="0 0 ${G.w} ${G.h}" role="img" aria-label="${esc(G.name)} 시·군 지도">${paths}<path d="${G.borders}" fill="none" stroke="#2A2A2A" stroke-width="1" stroke-linejoin="round" pointer-events="none"/>${outline}${labels}</svg></div>${legend(false)}${card}</div>`;
}

/* ================= 화면: 해외 ================= */
function worldStats() {
  const r = {};
  S.trips.forEach((t) => (t.places || []).forEach((p) => { if (p.k !== 'w') return; const a = r[p.region] || (r[p.region] = { n: 0, last: '' }); a.n++; if (tripEnd(t) > a.last) a.last = tripEnd(t); }));
  const ranked = Object.keys(r).sort((a, b) => r[b].last.localeCompare(r[a].last));
  return { r, color: (name) => { const i = ranked.indexOf(name); return i < 0 ? PAPER : PAL[Math.min(i, 3)]; } };
}
function vWorld() {
  const W = S.world, ws = worldStats(), sel = S.sel.world, z = S.z;
  const paths = W.items.map((i) => i.name === '한국' ? `<path d="${i.d}" fill="${PAPER}"/>` :
    `<path class="r" data-act="selw" data-k="${esc(i.name)}" d="${i.d}" fill="${ws.color(i.name)}" stroke="${ws.color(i.name)}" stroke-width="0.4"><title>${esc(i.name)}</title></path>`).join('');
  const markTo = { '괌·사이판': '태평양 섬', '하와이': '북미', '몰디브': '남아시아', '피지': '태평양 섬' };
  const marks = Object.entries(W.marks).filter(([n]) => markTo[n]).map(([n, [x, y]]) => `<circle class="r" data-act="selw" data-k="${markTo[n]}" cx="${x}" cy="${y}" r="3.2" fill="${PAPER}" stroke="#2A2A2A" stroke-width="1"><title>${n}</title></circle>`).join('');
  const si = sel && W.items.find((i) => i.name === sel);
  const outline = si ? `<path d="${si.o}" fill="none" stroke="#2A2A2A" stroke-width="2" stroke-linejoin="round" pointer-events="none"/>` : '';
  let card = '<p class="note">지도에서 권역을 누르세요. 오른쪽 위 목록 버튼으로도 고를 수 있어요.</p>';
  if (sel) {
    const ts = tripsIn((p) => p.k === 'w' && p.region === sel);
    const a = 'w|' + sel + '|';
    const pl = S.places.filter((p) => p.area && areaKey(p.area) === a).length;
    card = `<div class="card"><div style="display:flex;align-items:baseline;gap:8px"><h2 style="margin:0;flex:1">${esc(sel)}</h2><span class="mut" style="font-size:13px">여행 ${ts.length}번</span></div>
      ${ts.map(tripRow).join('') || '<div class="empty"><img src="img/empty.png" alt="">아직 안 가 본 곳이에요</div>'}
      <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn sm dark" data-act="places" data-a="${esc(a)}">장소 모아보기 · ${pl}곳</button><button class="btn sm" data-act="new" data-a="${esc(a)}">+ 기록</button></div></div>`;
  }
  const right = `<button class="ib" data-act="menu" aria-label="권역 목록으로 고르기">${ico.list}</button>`;
  return top('해외 여행', Object.keys(ws.r).length + ' / 17 권역', right) +
    `<div class="pad"><div style="position:relative"><div class="wbox" id="wbox"><svg id="wsvg" viewBox="0 0 ${W.w} ${W.h}" style="width:${Math.round(W.w * z * 1.05)}px;height:auto;display:block" role="img" aria-label="세계 권역 지도">${paths}<path d="${W.borders}" fill="none" stroke="#2A2A2A" stroke-width="0.7" stroke-linejoin="round" pointer-events="none"/>${outline}${marks}</svg></div>
      <div class="zoom"><button data-act="zoom" data-f="1.35" aria-label="확대">+</button><button data-act="zoom" data-f="0.74" aria-label="축소">−</button></div></div>
      ${legend(true)}${card}</div>`;
}
function drawerHtml() {
  const ws = worldStats();
  return `<button class="scrim" data-act="menuclose" aria-label="목록 닫기"></button><aside class="drawer" aria-label="권역 목록">
    <div style="display:flex;align-items:center"><h2 style="flex:1;margin:0">권역으로 고르기</h2><button class="ib" data-act="menuclose" aria-label="닫기">${ico.close}</button></div>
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
  const fam = (t.family || []).map((id) => S.family.find((f) => f.id === id)).filter(Boolean);
  const pl = S.places.flatMap((p) => p.visits.filter((v) => v.tripId === t.id).map((v) => ({ p, v })));
  const right = `<button class="ib" data-act="share" aria-label="공유">${ico.share}</button><button class="ib" data-act="edit" data-id="${esc(t.id)}" aria-label="수정">${ico.edit}</button>`;
  return top('', '', right) + `
  <div class="polar"><img class="tape" src="img/tape.png" alt=""><div class="pic">${cover ? `<img src="${esc(photoUrl(cover.thumb || cover.id))}" alt="대표 사진" data-act="lb" data-scope="trip" data-i="0">` : '<span class="mut" style="font-size:13px">사진이 없어요</span>'}</div></div>
  <div class="pad" style="margin-top:20px">
    <h1 style="margin:0;font-size:28px;line-height:1.2;letter-spacing:-.4px">${esc(t.title)}</h1>
    <p style="margin:6px 0 0;font-size:15px">${esc(range(t))} · ${nights(t)}</p>
    <div class="chips" style="margin-top:8px">${(t.places || []).map((p) => `<span class="chip">${p.k === 'w' ? flag(p.iso) + ' ' : ''}${esc(areaLabel(p))}</span>`).join('')}</div>
    ${fam.length ? `<div class="chips" style="margin-top:8px" aria-label="함께 간 가족">${fam.map((f) => { const a = age(f.birth, t.start); return `<span class="chip on">${esc(f.name)}${a != null ? ' ' + a + '살' : ''}</span>`; }).join('')}</div>` : ''}
    ${t.memo ? `<p style="white-space:pre-wrap;margin:16px 0 0">${esc(t.memo)}</p>` : ''}
    ${(t.photos || []).length ? `<section class="sec"><h2>사진 <span class="mut" style="font-weight:500">${t.photos.length}장</span></h2><div class="grid4">${t.photos.map((p, i) => `<button class="ph" data-act="lb" data-scope="trip" data-i="${i}" aria-label="사진 ${i + 1} 크게 보기"><img src="${esc(photoUrl(p.thumb || p.id))}" alt="" loading="lazy"></button>`).join('')}</div></section>` : ''}
    <section class="sec"><div style="display:flex;align-items:center"><h2 style="flex:1;margin:0">다녀온 장소 <span class="mut" style="font-weight:500">${pl.length}곳</span></h2><button class="btn sm" data-act="visitadd" data-trip="${esc(t.id)}">+ 장소</button></div>
      ${pl.map(({ p, v }) => visitRowShort(p, v)).join('') || '<p class="note">식당, 카페, 명소 같은 장소를 남겨 두면 지역별로 모아 볼 수 있어요.</p>'}</section>
    <div style="margin-top:28px"><button class="btn" data-act="deltrip" data-id="${esc(t.id)}" style="border-style:dashed">이 여행 지우기</button></div>
  </div>`;
}
function placeRow(p) {
  const st = placeStats(p);
  return `<button class="row" data-act="place" data-id="${esc(p.id)}"><span class="tag">${esc(p.type)}</span><span class="t"><b>${esc(p.name)}</b><small>${st.avg ? '<span style="color:var(--c0)">★ ' + st.avg.toFixed(1) + '</span> · ' : ''}방문 ${st.n}번${st.last ? ' · 최근 ' + esc(dot(st.last)) : ''}</small></span>${ico.chev}</button>`;
}
function visitRowShort(p, v) {
  return `<button class="row" data-act="place" data-id="${esc(p.id)}"><span class="tag">${esc(p.type)}</span><span class="t"><b>${esc(p.name)}</b><small><span style="color:var(--c0)">${v.rating ? starText(v.rating) : ''}</span>${v.rating && v.memo ? ' · ' : ''}${esc(v.memo || '')}</small></span>${ico.chev}</button>`;
}

/* ================= 화면: 장소 하나 (방문 기록) ================= */
function vPlace() {
  const p = S.places.find((x) => x.id === S.view.id);
  if (!p) return top('장소') + '<p class="empty">장소를 찾을 수 없어요.</p>';
  const st = placeStats(p);
  const vs = p.visits.slice().sort((a, b) => b.date.localeCompare(a.date));
  return top(p.name, areaLabel(p.area) || p.area.region, `<button class="ib" data-act="placeedit" data-id="${esc(p.id)}" aria-label="이름·유형 고치기">${ico.edit}</button>`) + `<div class="pad">
    <div style="display:flex;align-items:center;gap:10px;margin-top:6px"><span class="tag">${esc(p.type)}</span>
      <span style="font-size:20px;color:var(--c0);font-weight:700">${st.avg ? '★ ' + st.avg.toFixed(1) : ''}</span><span class="mut">방문 ${st.n}번</span></div>
    <div style="margin-top:14px"><button class="btn dark" data-act="visitadd" data-place="${esc(p.id)}">+ 이번 방문 기록하기</button></div>
    <section class="sec"><h2>방문 기록</h2>
    ${vs.map((v) => { const t = v.tripId && S.trips.find((x) => x.id === v.tripId); return `<article class="card" style="margin-top:10px">
      <div style="display:flex;align-items:center;gap:8px"><b style="flex:1">${esc(dot(v.date))}</b><span style="color:var(--c0);letter-spacing:1px" aria-label="별 ${v.rating || 0}개">${starText(v.rating)}</span>
        <button class="ib" style="width:36px;height:36px" data-act="visitedit" data-place="${esc(p.id)}" data-visit="${esc(v.id)}" aria-label="이 방문 고치기">${ico.edit}</button></div>
      ${v.memo ? `<p style="margin:6px 0 0;white-space:pre-wrap">${esc(v.memo)}</p>` : ''}
      ${(v.photos || []).length ? `<div class="grid4" style="margin-top:8px">${v.photos.map((ph, i) => `<button class="ph" data-act="lb" data-scope="visit" data-place="${esc(p.id)}" data-visit="${esc(v.id)}" data-i="${i}" aria-label="사진 크게 보기"><img src="${esc(photoUrl(ph.thumb || ph.id))}" alt=""></button>`).join('')}</div>` : ''}
      ${t ? `<button class="chip ghost" style="margin-top:8px" data-act="trip" data-id="${esc(t.id)}">여행 · ${esc(t.title)}</button>` : ''}
    </article>`; }).join('') || '<p class="note">아직 방문 기록이 없어요.</p>'}</section>
    <div style="margin-top:24px"><button class="btn" data-act="pdel" data-id="${esc(p.id)}" style="border-style:dashed">이 장소 지우기</button></div></div>`;
}

/* ================= 화면: 장소 모아보기 ================= */
function areaFromKey(a) { const [k, x, y] = a.split('|'); return k === 'kr' ? { k: 'kr', sido: x, sigun: y || null } : { k: 'w', region: x }; }
function vPlaces() {
  const a = S.view.a, area = areaFromKey(a);
  const all = S.places.filter((p) => p.area && (areaKey(p.area) === a || (area.k === 'kr' && !area.sigun && p.area.k === 'kr' && p.area.sido === area.sido)));
  const f = S.filter;
  const list = (f === '전체' ? all : all.filter((p) => p.type === f)).sort((x, y) => (placeStats(y).avg - placeStats(x).avg) || placeStats(y).last.localeCompare(placeStats(x).last));
  const title = area.k === 'kr' ? (area.sigun || sidoBy(area.sido).name) : area.region;
  return top(title + ' 장소', area.k === 'kr' && area.sigun ? sidoBy(area.sido).name : '') + `<div class="pad">
    <div class="chips" role="group" aria-label="장소 유형" style="flex-wrap:nowrap;overflow-x:auto;padding:4px 0">${['전체'].concat(TYPES).map((t) => {
      const n = t === '전체' ? all.length : all.filter((p) => p.type === t).length;
      return `<button class="chip${f === t ? ' on' : ''}" style="flex:none" data-act="filter" data-t="${t}" aria-pressed="${f === t}">${t} ${n}</button>`;
    }).join('')}</div>
    ${list.map(placeRow).join('') || '<div class="empty"><img src="img/empty.png" alt="">아직 등록한 장소가 없어요</div>'}
    <div style="margin-top:18px"><button class="btn dark" data-act="visitadd" data-a="${esc(a)}">+ 장소 등록</button></div></div>`;
}

/* ================= 화면: 기록하기 ================= */
function newDraft(t, a) {
  return t ? JSON.parse(JSON.stringify(Object.assign({ pendingVisits: [] }, t, { photos: (t.photos || []).map((p) => Object.assign({}, p)) }))) :
    { id: null, title: '', start: today(), end: today(), places: a ? [areaFromKeyFull(a)] : [], family: S.family.map((f) => f.id), memo: '', photos: [], pendingVisits: [] };
}
function areaFromKeyFull(a) { const r = areaFromKey(a); return r.k === 'w' ? Object.assign(r, { country: '', iso: '' }) : r; }
function vEdit() {
  const d = S.draft;
  const ph = d.photos.map((p, i) => `<div class="ph"><img src="${esc(p.url || photoUrl(p.thumb || p.id))}" alt="" data-act="cover" data-i="${i}">${i === 0 ? '<span class="cv">대표</span>' : ''}<button class="x" data-act="rmphoto" data-i="${i}" aria-label="사진 빼기">×</button></div>`).join('');
  const linked = S.places.flatMap((p) => p.visits.filter((v) => d.id && v.tripId === d.id).map((v) => ({ name: p.name, type: p.type, area: p.area, rating: v.rating })))
    .concat((d.pendingVisits || []).map((x) => { const p = x.placeId && S.places.find((y) => y.id === x.placeId); return { name: p ? p.name : x.newPlace.name, type: p ? p.type : x.newPlace.type, area: p ? p.area : x.newPlace.area, rating: x.visit.rating }; }));
  const max = photoMax(d.start, d.end), over = d.photos.length > max;
  return top(d.id ? '여행 고치기' : '여행 기록하기', '', `<button class="ib" data-act="save" aria-label="저장" style="width:auto;padding:0 10px;font-weight:700">저장</button>`) + `<form class="pad" id="ef" onsubmit="return false">
    <section class="sec" style="margin-top:8px"><div style="display:flex;align-items:baseline"><label class="f" style="flex:1">사진 <span class="mut" style="font-weight:500">${d.photos.length} / ${max}장</span></label><span class="note" style="margin:0">눌러서 대표 사진 바꾸기</span></div>
      <p class="note" style="margin:0 0 8px${over ? ';color:#A33;font-weight:700' : ''}">${over ? '사진이 ' + (d.photos.length - max) + '장 많아요. 빼야 저장할 수 있어요. ' : ''}이 여행은 ${tripDays(d.start, d.end)}일이라 최대 ${max}장 (당일 하루 ${RULE.shortPerDay}장, 1박 이상 하루 ${RULE.perDay}장)</p>
      <div class="grid4">${d.photos.length < max ? `<label class="ph add" for="fileIn">${ico.plus}여러 장 추가</label>` : ''}${ph}</div>
      <input id="fileIn" type="file" accept="image/*" multiple hidden></section>
    <section class="sec"><label class="f" for="tt">여행 제목</label><input id="tt" class="inp" data-bind="title" value="${esc(d.title)}" placeholder="예: 강릉 여름휴가" maxlength="60"></section>
    <section class="sec" style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><div><label class="f" for="ts">출발</label><input id="ts" type="date" class="inp" data-bind="start" value="${esc(d.start)}"></div><div><label class="f" for="te">도착</label><input id="te" type="date" class="inp" data-bind="end" value="${esc(d.end)}"></div></section>
    <section class="sec"><label class="f">여행지</label><div class="chips">${d.places.map((p, i) => `<span class="chip">${p.k === 'w' ? flag(p.iso) + ' ' : ''}${esc(areaLabel(p) || p.region)}<button type="button" class="ib" style="width:28px;height:28px" data-act="rmplace" data-i="${i}" aria-label="여행지 빼기">×</button></span>`).join('')}<button type="button" class="chip ghost" data-act="pick">+ 여행지 추가</button></div></section>
    <section class="sec"><label class="f">함께 간 가족</label>${S.family.length ? `<div class="chips">${S.family.map((f) => { const on = d.family.includes(f.id), a = age(f.birth, d.start); return `<button type="button" class="chip${on ? ' on' : ''}" data-act="fam" data-id="${esc(f.id)}" aria-pressed="${on}">${esc(f.name)}${a != null ? ' · ' + a + '살' : ''}</button>`; }).join('')}</div><p class="note">출발일 기준 나이가 자동으로 붙어요.</p>` : `<p class="note">설정에서 가족과 생일을 넣으면 여기서 고를 수 있어요.</p>`}</section>
    <section class="sec"><div style="display:flex;align-items:center"><label class="f" style="flex:1;margin:0">다녀온 장소 <span class="mut" style="font-weight:500">${linked.length}곳</span></label><button type="button" class="btn sm" data-act="visitadd" data-draft="1">+ 장소</button></div>${linked.map((p) => `<div class="row" style="border-bottom-width:1px"><span class="tag">${esc(p.type)}</span><span class="t"><b>${esc(p.name)}</b><small>${esc(areaLabel(p.area))}${p.rating ? ' · <span style="color:var(--c0)">' + starText(p.rating) + '</span>' : ''}</small></span></div>`).join('')}</section>
    <section class="sec"><label class="f" for="tm">기록</label><textarea id="tm" class="inp" data-bind="memo" placeholder="그날의 이야기, 맛집, 아이가 한 말…">${esc(d.memo)}</textarea></section>
    <div class="sec"><button type="button" class="btn dark" data-act="save">여행 저장하기</button></div></form>`;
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
  const P = S.ov.place;
  return `<button class="scrim" data-act="ovclose" aria-label="닫기"></button><section class="sheet" role="dialog" aria-label="장소 고치기"><div class="grab"></div>
    <h2>장소 고치기</h2>
    <label class="f" for="pn">장소 이름</label><input id="pn" class="inp" data-pbind="name" value="${esc(P.name)}" maxlength="60">
    <label class="f" style="margin-top:14px">유형</label><div class="chips">${TYPES.map((t) => `<button class="chip${P.type === t ? ' on' : ''}" data-act="ptype" data-t="${t}" aria-pressed="${P.type === t}">${t}</button>`).join('')}</div>
    <div style="margin-top:18px"><button class="btn dark" data-act="psave">저장</button></div></section>`;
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
    head = `<h2>장소 기록</h2>${o.choices.length ? `<label class="f">다시 간 곳이면 고르세요</label><div class="chips" style="margin-bottom:12px">${o.choices.map((p) => `<button class="chip${o.placeId === p.id ? ' on' : ''}" data-act="vchoose" data-id="${esc(p.id)}">${esc(p.name)}</button>`).join('')}<button class="chip ghost${!o.placeId ? ' on' : ''}" data-act="vchoose" data-id="">+ 새 장소</button></div>` : ''}
    ${!o.placeId ? `<label class="f" for="pn">장소 이름</label><input id="pn" class="inp" data-npbind="name" value="${esc(np.name)}" maxlength="60">
      <label class="f" style="margin-top:14px">유형</label><div class="chips">${TYPES.map((t) => `<button class="chip${np.type === t ? ' on' : ''}" data-act="vtype" data-t="${t}" aria-pressed="${np.type === t}">${t}</button>`).join('')}</div>
      ${o.areas.length > 1 ? `<label class="f" style="margin-top:14px">지역</label><div class="chips">${o.areas.map((a, i) => `<button class="chip${np.area && areaKey(a) === areaKey(np.area) ? ' on' : ''}" data-act="varea" data-i="${i}">${esc(areaLabel(a) || a.region)}</button>`).join('')}</div>` : ''}` : ''}`;
  }
  return `<button class="scrim" data-act="ovclose" aria-label="닫기"></button><section class="sheet" role="dialog" aria-label="장소 방문 기록"><div class="grab"></div>${head}
    <div style="display:grid;grid-template-columns:1fr;gap:4px;margin-top:14px"><label class="f" for="vd">방문한 날</label><input id="vd" type="date" class="inp" data-vbind="date" value="${esc(v.date)}"></div>
    <label class="f" style="margin-top:14px">별점</label>${starsHtml(v.rating)}
    <label class="f" for="vm" style="margin-top:10px">한 줄 평</label><textarea id="vm" class="inp" data-vbind="memo" style="min-height:70px" placeholder="예: 아침 순두부, 아이들도 잘 먹음">${esc(v.memo)}</textarea>
    <label class="f" style="margin-top:14px">사진 <span class="mut" style="font-weight:500">${nPh} / ${VISIT_PHOTOS}장 · 안 넣어도 돼요</span></label>
    <div class="grid4">${(v.photos || []).map((p, i) => `<div class="ph"><img src="${esc(photoUrl(p.thumb || p.id))}" alt=""><button class="x" data-act="vrmphoto" data-old="1" data-i="${i}" aria-label="사진 빼기">×</button></div>`).join('')}${(v.newPhotos || []).map((p, i) => `<div class="ph"><img src="${esc(p.url)}" alt=""><button class="x" data-act="vrmphoto" data-i="${i}" aria-label="사진 빼기">×</button></div>`).join('')}${nPh < VISIT_PHOTOS ? `<label class="ph add" for="visitFile">${ico.plus}추가</label>` : ''}</div>
    <input id="visitFile" type="file" accept="image/*" multiple hidden>
    <div style="display:flex;gap:8px;margin-top:18px">${o.editing ? '<button class="btn" data-act="vdel" style="border-style:dashed">이 방문 지우기</button>' : ''}<button class="btn dark" data-act="vsave">저장</button></div></section>`;
}

/* ================= 저장 완료 / 설정 ================= */
function vSaved() {
  const t = S.trips.find((x) => x.id === S.view.id) || {};
  return `<div class="pad" style="text-align:center;padding-top:70px"><img src="img/saved.png" alt="" style="width:200px"><h1 style="font-size:24px;margin:14px 0 4px">여행이 저장됐어요</h1>
    <p class="mut" style="margin:0">${esc(t.title)} · ${esc(range(t))}<br>${esc((t.places || []).map(areaLabel).join(', '))} 지도에 칠해졌어요</p>
    <div style="display:flex;flex-direction:column;gap:10px;margin-top:40px"><button class="btn dark" data-act="mapof" data-id="${esc(t.id)}">지도에서 보기</button><button class="btn" data-act="tripreplace" data-id="${esc(t.id)}">여행 기록 보기</button><button class="btn" data-act="home" style="border:none">홈으로</button></div></div>`;
}
function vSettings() {
  return top('설정') + `<div class="pad">
    <section class="sec" style="margin-top:6px"><div style="display:flex;align-items:center"><h2 style="flex:1;margin:0">우리 가족</h2><button class="btn sm" data-act="famadd">+ 추가</button></div>
      <p class="note">생일을 넣어 두면 여행마다 그때 나이(만 나이)가 붙어요. 이름 대신 호칭도 좋아요.</p>
      ${S.family.map((f) => `<button class="row" data-act="famedit" data-id="${esc(f.id)}"><span class="t"><b>${esc(f.name)}</b><small>${f.birth ? esc(dot(f.birth)) + ' · 지금 ' + age(f.birth, today()) + '살' : '생일 없음'}</small></span>${ico.chev}</button>`).join('') || '<p class="note">아직 없어요.</p>'}</section>
    <section class="sec"><h2>저장</h2><p style="margin:0;font-size:14px">${esc(S.store ? S.store.label : '저장할 수 없음')}</p>
      <p class="note">${S.store && S.store.kind === 'drive' ? '드라이브의 data.json에 기록이, photos 폴더에 사진 원본이 저장돼요. backup 폴더에 주 1회 사본이 쌓여요.' : '구글 드라이브 버전으로 옮길 때는 아래 \'기록 내용 복사\'로 옮길 수 있어요.'}</p>
      <div style="display:flex;flex-direction:column;gap:8px;margin-top:12px">
        <button class="btn dark" data-act="backup">전체 백업 파일 만들기 (사진 포함)</button>
        <label class="btn" for="restoreIn">백업 파일로 복원하기</label><input id="restoreIn" type="file" accept=".zip,application/zip" hidden>
        <p class="note" style="margin:0">백업 파일(zip)은 휴대폰 '파일' 앱이나 구글 드라이브에 넣어 두세요. 새 휴대폰에서 복원하면 사진까지 그대로 돌아와요.</p>
        ${S.store && S.store.switchable !== undefined || (S.store && S.store.kind === 'drive') ? `<button class="btn" data-act="switchstore">${S.store.kind === 'drive' ? '이 휴대폰에만 저장하도록 바꾸기' : '구글 드라이브에 저장하도록 바꾸기'}</button>` : ''}
        <button class="btn" data-act="copyjson">글 내용만 복사 (사진 제외)</button>
        <button class="btn" data-act="importopen">복사해 둔 글 내용 붙여넣기</button>
        <button class="btn" data-act="sample">예시 여행 넣기</button>
        <button class="btn" data-act="wipe" style="border-style:dashed">모든 기록 지우기</button></div></section>
    <section class="sec"><h2>지도 데이터</h2><p class="note" style="margin:0">국내: 2018년 행정구역 경계에 2023년 군위군 대구 편입 반영 · 해외: Natural Earth 국가 경계를 17개 권역으로 묶음</p></section></div>`;
}
function famSheet() {
  const f = S.ov.fam;
  return `<button class="scrim" data-act="ovclose" aria-label="닫기"></button><section class="sheet" role="dialog" aria-label="가족"><div class="grab"></div><h2>${f.created ? '가족 고치기' : '가족 추가'}</h2>
    <label class="f" for="fn">호칭이나 이름</label><input id="fn" class="inp" data-fbind="name" value="${esc(f.name)}" placeholder="예: 첫째" maxlength="20">
    <label class="f" for="fb" style="margin-top:14px">생일</label><input id="fb" type="date" class="inp" data-fbind="birth" value="${esc(f.birth)}">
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
  return `<div class="scrim" style="display:flex;align-items:center;justify-content:center"><div class="card" style="background:var(--bg);width:300px;text-align:center"><img src="img/syncing.png" alt="" style="width:130px"><p style="margin:6px 0 10px;font-weight:700">${esc(o.msg)}</p><div class="progress"><div style="width:${Math.round(o.done / Math.max(1, o.total) * 100)}%"></div></div><p class="note">${o.done} / ${o.total}</p></div></div>`;
}

/* ================= 첫 실행 (구글 로그인) ================= */
function vSignin() {
  return `<div class="pad" style="text-align:center;padding-top:60px">
    <img src="img/icon-192.png" alt="우리 가족 여행기록 아이콘" style="width:92px;height:92px;border-radius:22px;border:1.5px solid var(--line)">
    <h1 style="font-size:26px;margin:14px 0 4px">우리 가족 여행기록</h1>
    <p class="mut" style="margin:0">다녀온 곳을 지도에 칠하고<br>사진과 이야기를 함께 남겨요</p>
    <img src="img/drive.png" alt="사진이 구글 드라이브로 저장되는 그림" style="width:280px;margin-top:18px">
    <div class="card" style="text-align:left;font-size:14px;line-height:1.6"><b>저장</b> · 기록과 사진 원본은 내 구글 드라이브의 '우리가족여행기록' 폴더에만 저장돼요.<br><b>권한</b> · 앱이 만든 파일만 볼 수 있어요. 드라이브의 다른 파일은 열지 않아요.</div>
    <div style="margin-top:22px;display:flex;flex-direction:column;gap:10px"><button class="btn dark" data-act="signin" ${S.busy ? 'disabled' : ''}>${S.busy ? '연결하는 중…' : 'Google 계정으로 시작하기'}</button>
      <button class="btn" data-act="uselocal" ${S.busy ? 'disabled' : ''}>로그인 없이 이 휴대폰에만 저장하기</button></div>
    <p class="note">구글 드라이브: 여러 기기에서 보이고 자동 백업돼요. 테스트 기간에는 7일마다 다시 허락을 물어요.<br>이 휴대폰에만: 다른 기기에서는 안 보이고, 백업은 설정에서 직접 해야 해요. 아이폰은 홈 화면에 추가해서 쓰세요.</p></div>`;
}

/* ================= 그리기 ================= */
const VIEWS = { signin: vSignin, home: vHome, kr: vKr, sido: vSido, world: vWorld, trip: vTrip, edit: vEdit, places: vPlaces, place: vPlace, saved: vSaved, settings: vSettings };
function render(nav) {
  const wb = document.getElementById('wbox');
  if (wb && !nav) S.wpos = [wb.scrollLeft, wb.scrollTop];
  $app.innerHTML = (VIEWS[S.view.name] || vHome)();
  const nb = document.getElementById('wbox');
  if (nb) {
    if (S.wpos && !nav) { nb.scrollLeft = S.wpos[0]; nb.scrollTop = S.wpos[1]; }
    else { nb.scrollLeft = 160 * S.z - nb.clientWidth / 2; }
  }
  renderOv();
  if (nav) window.scrollTo(0, 0);
}
function renderOv() {
  const o = S.ov;
  $ov.innerHTML = S.menu ? drawerHtml() : !o ? '' : o.t === 'pick' ? pickHtml() : o.t === 'place' ? placeSheet() : o.t === 'visit' ? visitSheet() : o.t === 'fam' ? famSheet() :
    o.t === 'confirm' ? confirmHtml() : o.t === 'lb' ? lbHtml() : o.t === 'progress' ? progressHtml() : o.t === 'import' ? importHtml() : '';
  document.body.style.overflow = $ov.innerHTML ? 'hidden' : '';
}
function ask(msg, sub, ok) { return new Promise((res) => { S.ov = { t: 'confirm', msg, sub, ok, res }; renderOv(); }); }

/* ================= 저장 동작 ================= */
async function persist(fn, label) {
  try { await fn(); return true; } catch (e) { toast((label || '저장') + '하지 못했어요. 잠시 뒤 다시 해 주세요.'); console.error(e); return false; }
}
async function makeThumb(file) {
  const url = URL.createObjectURL(file);
  const img = new Image(); img.src = url;
  await img.decode();
  const s = Math.min(1, 480 / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.82));
  return { blob, url };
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
        p.thumb = await S.store.putPhoto(p.thumbBlob, 'thumb_' + (p.file.name || 'photo.jpg'));
        S.ov.done++; renderOv();
      }
    }
    const now = new Date().toISOString();
    const base = S.trips.find((x) => x.id === d.id) || {};
    const t = { ...base, v: DATA_VERSION, id: d.id || nid(), title: d.title.trim(), start: d.start, end: d.end || d.start, places: d.places, family: d.family, memo: d.memo.trim(),
      photos: d.photos.map((p) => ({ id: p.id, thumb: p.thumb })), createdAt: d.createdAt || now, updatedAt: now };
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
  S.trips.forEach((t) => (t.photos || []).forEach((p) => { if (p.id) ids.add(p.id); if (p.thumb) ids.add(p.thumb); }));
  S.places.forEach((p) => (p.visits || []).forEach((v) => (v.photos || []).forEach((x) => { if (x.id) ids.add(x.id); if (x.thumb) ids.add(x.thumb); })));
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
    trips.forEach((t) => (t.photos || []).forEach((p) => { refs.add(p.id); refs.add(p.thumb); }));
    places.forEach((p) => p.visits.forEach((v) => (v.photos || []).forEach((x) => { refs.add(x.id); refs.add(x.thumb); })));
    const list = [...refs].filter(Boolean);
    S.ov = { t: 'progress', msg: '사진을 다시 올리는 중이에요', done: 0, total: list.length + trips.length + places.length + 1 }; renderOv();
    for (const id of list) {
      const nm = names.find((n) => n.startsWith('photos/' + id + '.'));
      if (nm) { const ext = nm.split('.').pop(); map[id] = await S.store.putPhoto(new Blob([z[nm]], { type: ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg' }), nm.slice(7)); }
      S.ov.done++; renderOv();
    }
    const fix = (arr) => (arr || []).filter((p) => map[p.id]).map((p) => ({ id: map[p.id], thumb: map[p.thumb] || map[p.id] }));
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
    ['오사카·교토 겨울여행', '2024-12-26', '2024-12-30', [w('동아시아', '일본')], ''],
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
  selw: (el) => { S.sel.world = el.dataset.k; if (el.dataset.close) S.menu = false; render(); },
  menu: () => { S.menu = true; renderOv(); },
  menuclose: () => { S.menu = false; renderOv(); },
  zoom: (el) => {
    const b = document.getElementById('wbox'), svg = document.getElementById('wsvg');
    const oz = S.z, nz = Math.max(1, Math.min(4, oz * +el.dataset.f));
    const cx = (b.scrollLeft + b.clientWidth / 2) / oz, cy = (b.scrollTop + b.clientHeight / 2) / oz;
    S.z = nz; svg.style.width = Math.round(S.world.w * nz * 1.05) + 'px';
    b.scrollLeft = cx * nz - b.clientWidth / 2; b.scrollTop = cy * nz - b.clientHeight / 2;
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
    S.ov = { t: 'lb', list, i, urls: list.map((p) => photoUrl(p.id) || photoUrl(p.thumb)) };
    if (S.store.preloadPhotos) { await S.store.preloadPhotos(list.map((p) => p.id)); S.ov.urls = list.map((p) => photoUrl(p.id) || photoUrl(p.thumb)); }
    renderOv();
  },
  lbstep: (el) => { S.ov.i = Math.max(0, Math.min(S.ov.list.length - 1, S.ov.i + +el.dataset.d)); renderOv(); },
  ovclose: () => { if (S.ov && S.ov.res) S.ov.res(false); S.ov = null; renderOv(); },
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
  pick: () => { S.pick = { tab: 'kr', sido: null, region: null }; S.ov = { t: 'pick' }; renderOv(); },
  pktab: (el) => { S.pick = { tab: el.dataset.t, sido: null, region: null }; renderOv(); },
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
      newPlace: { name: '', type: '식당', area: areas[0] || null }, visit: { id: nid(), date, rating: 0, memo: '', photos: [], newPhotos: [] } };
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
      const photos = (v.photos || []).slice();
      if (v.newPhotos.length) {
        S.ov = { t: 'progress', msg: '사진을 올리는 중이에요', done: 0, total: v.newPhotos.length }; renderOv();
        for (const p of v.newPhotos) { photos.push({ id: await S.store.putPhoto(p.file, p.file.name), thumb: await S.store.putPhoto(p.thumbBlob, 'thumb_' + (p.file.name || 'photo.jpg')) }); S.ov.done++; renderOv(); }
      }
      const visit = { id: v.id, date: v.date, rating: v.rating || 0, memo: (v.memo || '').trim(), photos, tripId: o.tripId || null };
      if (S.store.preloadPhotos) await S.store.preloadPhotos(photos.map((x) => x.thumb));
      if (keepOv.draft) {
        S.draft.pendingVisits = (S.draft.pendingVisits || []).concat({ placeId: keepOv.placeId, newPlace: keepOv.placeId ? null : { name: keepOv.newPlace.name.trim(), type: keepOv.newPlace.type, area: keepOv.newPlace.area }, visit });
      } else {
        let p = keepOv.placeId && S.places.find((x) => x.id === keepOv.placeId);
        if (p) p = Object.assign({}, p, { v: DATA_VERSION, visits: p.visits.some((x) => x.id === visit.id) ? p.visits.map((x) => (x.id === visit.id ? visit : x)) : p.visits.concat(visit) });
        else p = { id: nid(), v: DATA_VERSION, name: keepOv.newPlace.name.trim(), type: keepOv.newPlace.type, area: keepOv.newPlace.area, visits: [visit], createdAt: new Date().toISOString() };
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
    S.ov = { t: 'place', place: { id: p.id, name: p.name, type: p.type } }; renderOv();
  },
  ptype: (el) => { S.ov.place.type = el.dataset.t; renderOv(); },
  psave: async () => {
    const q = S.ov.place;
    if (!q.name.trim()) { toast('장소 이름을 적어 주세요'); return; }
    const p = Object.assign({}, S.places.find((x) => x.id === q.id), { name: q.name.trim(), type: q.type, v: DATA_VERSION });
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
    try { await S.store.signIn(); await loadData(); S.busy = false; home(); }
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
function addArea(a) {
  const d = S.draft;
  if (!d.places.some((p) => areaKey(p) === areaKey(a) && (p.country || '') === (a.country || ''))) d.places.push(a);
  S.ov = null; render();
}

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const f = A[el.dataset.act];
  if (!f) return;
  e.preventDefault();
  f(el);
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
});
document.addEventListener('change', async (e) => {
  const el = e.target;
  if (el.id === 'restoreIn' && el.files[0]) { const f = el.files[0]; el.value = ''; restoreAll(f); return; }
  if ((el.dataset.bind === 'start' || el.dataset.bind === 'end') && S.draft && S.view.name === 'edit') { render(); return; }
  if (el.id === 'visitFile' && S.ov && S.ov.visit) {
    const v = S.ov.visit; let room = VISIT_PHOTOS - v.photos.length - v.newPhotos.length, cut = 0;
    for (const f of [...el.files]) {
      if (room <= 0) { cut++; continue; }
      if (f.size > 20 * 1024 * 1024) continue;
      try { const th = await makeThumb(f); v.newPhotos.push({ file: f, thumbBlob: th.blob, url: th.url }); room--; } catch (err) { /* 건너뜀 */ }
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
    try { const th = await makeThumb(f); S.draft.photos.push({ file: f, thumbBlob: th.blob, url: th.url }); } catch (err) { skipped++; }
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
    S.trips = m.trips; S.places = m.places; S.family = d.family || [];
    if (S.trips.concat(S.places).some((r) => r.v > DATA_VERSION)) toast('새 버전 앱으로 저장된 기록이 있어요. 새로고침해 주세요.');
    if (S.store.preloadPhotos) await S.store.preloadPhotos(S.trips.flatMap((t) => (t.photos || []).map((p) => p.thumb)).concat(S.places.flatMap((p) => p.visits.flatMap((v) => (v.photos || []).map((x) => x.thumb)))));
  } catch (e) { console.error(e); toast('기록을 불러오지 못했어요'); }
}
(async function start() {
  try {
    const [k, w] = await Promise.all([fetch('data/korea.json').then((r) => r.json()), fetch('data/world.json').then((r) => r.json())]);
    S.kr = k; S.world = w;
  } catch (e) { $app.innerHTML = '<p class="empty">지도 데이터를 불러오지 못했어요. 새로고침해 주세요.</p>'; return; }
  S.store = await window.openStore();
  if (S.store && S.store.needsSignIn) { S.view = { name: 'signin' }; render(true); return; }
  await loadData();
  render(true);
})();
}
