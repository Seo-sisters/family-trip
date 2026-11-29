/*
 * 저장소. 같은 함수 모양으로 세 가지를 바꿔 끼울 수 있게 만든다.
 *  - CloudStore: Claude 시험 저장소(db + assets). 이 시험판이 쓰는 기본값
 *  - LocalStore: 이 기기 브라우저(IndexedDB). 시험 저장소가 없을 때
 *  - (다음 단계) DriveStore: 구글 드라이브. GitHub Pages에 올릴 때 끼운다
 * 공통 함수: init, load -> {trips, places, family}, saveTrip, deleteTrip,
 *           savePlace, deletePlace, saveFamily, putPhoto(blob) -> id, photoUrl(id)
 */
(function () {
  const withTimeout = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(() => r(null), ms))]);

  /* ---------- Claude 시험 저장소 ---------- */
  function CloudStore(db, assets, uid) {
    const root = db.doc('data/users/' + uid + '/app');
    const trips = root.collection('trips');
    const places = root.collection('places');
    const clean = (o) => JSON.parse(JSON.stringify(o));
    return {
      kind: 'cloud',
      label: 'Claude 시험 저장소 (휴대폰·PC에서 같이 보임)',
      canUpload: !!assets,
      async load() {
        const [a, b, c] = await Promise.all([trips.get(), places.get(), root.get()]);
        return {
          trips: a.docs.map((d) => d.data()),
          places: b.docs.map((d) => d.data()),
          family: (c.exists && c.data().family) || []
        };
      },
      saveTrip: (t) => trips.doc(t.id).set(clean(t)),
      deleteTrip: (id) => trips.doc(id).delete(),
      savePlace: (p) => places.doc(p.id).set(clean(p)),
      deletePlace: (id) => places.doc(id).delete(),
      saveFamily: (f) => root.set({ v: 1, family: clean(f) }),
      async putPhoto(blob) {
        if (!assets) throw new Error('사진을 올릴 권한이 없어요');
        const r = await assets.upload(blob);
        return r.id;
      },
      photoUrl: (id) => '/_blob/' + id,
      getPhotoBlob: async (id) => (await fetch('/_blob/' + id)).blob()
    };
  }

  /* ---------- 이 기기 (IndexedDB) ---------- */
  function LocalStore() {
    let dbp = null;
    const open = () => dbp || (dbp = new Promise((res, rej) => {
      const r = indexedDB.open('family-trip', 1);
      r.onupgradeneeded = () => {
        const d = r.result;
        ['trips', 'places', 'meta', 'photos'].forEach((n) => d.objectStoreNames.contains(n) || d.createObjectStore(n));
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    }));
    const tx = async (store, mode, fn) => {
      const d = await open();
      return new Promise((res, rej) => {
        const t = d.transaction(store, mode), s = t.objectStore(store);
        const out = fn(s);
        t.oncomplete = () => res(out && typeof out === 'object' && 'result' in out ? out.result : out);
        t.onerror = () => rej(t.error);
      });
    };
    const all = (store) => tx(store, 'readonly', (s) => s.getAll());
    const urls = {};
    const store = {
      kind: 'local',
      label: '이 기기 브라우저 (이 휴대폰에서만 보임)',
      canUpload: true,
      async load() {
        const [trips, places, meta] = await Promise.all([all('trips'), all('places'), tx('meta', 'readonly', (s) => s.get('family'))]);
        return { trips: trips || [], places: places || [], family: Array.isArray(meta) ? meta : [] };
      },
      saveTrip: (t) => tx('trips', 'readwrite', (s) => s.put(t, t.id)),
      deleteTrip: (id) => tx('trips', 'readwrite', (s) => s.delete(id)),
      savePlace: (p) => tx('places', 'readwrite', (s) => s.put(p, p.id)),
      deletePlace: (id) => tx('places', 'readwrite', (s) => s.delete(id)),
      saveFamily: (f) => tx('meta', 'readwrite', (s) => s.put(f, 'family')),
      async putPhoto(blob) {
        const id = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
        await tx('photos', 'readwrite', (s) => s.put(blob, id));
        return id;
      },
      photoUrl(id) { return urls[id] || ''; },
      getPhotoBlob: (id) => tx('photos', 'readonly', (s) => s.get(id)),
      async preloadPhotos(ids) {
        for (const id of ids) {
          if (urls[id]) continue;
          const b = await tx('photos', 'readonly', (s) => s.get(id));
          if (b) urls[id] = URL.createObjectURL(b);
        }
      }
    };
    return store;
  }

  /* ---------- 구글 드라이브 ---------- */
  function DriveStore(clientId) {
    const API = 'https://www.googleapis.com/drive/v3', UP = 'https://www.googleapis.com/upload/drive/v3';
    const SCOPE = 'https://www.googleapis.com/auth/drive.file';
    const FOLDER = '우리가족여행기록';
    let token = null, exp = 0, tc = null, ids = {}, data = { v: 1, trips: [], places: [], family: [] }, queue = Promise.resolve();
    const urls = {};
    const loadGis = () => new Promise((res, rej) => {
      if (window.google && google.accounts && google.accounts.oauth2) return res();
      const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client';
      s.onload = () => res(); s.onerror = () => rej(new Error('구글 로그인 도구를 불러오지 못했어요'));
      document.head.appendChild(s);
    });
    const getToken = (prompt) => new Promise((res, rej) => {
      tc.callback = (r) => {
        if (r.error) return rej(new Error(r.error));
        if (!google.accounts.oauth2.hasGrantedAllScopes(r, SCOPE)) return rej(new Error('드라이브 사용을 허락해 주세요'));
        token = r.access_token; exp = Date.now() + (Number(r.expires_in || 3600) - 60) * 1000; res(token);
      };
      tc.error_callback = (e) => rej(new Error((e && e.type) || '로그인이 취소됐어요'));
      tc.requestAccessToken({ prompt });
    });
    const tok = async () => (token && Date.now() < exp ? token : getToken(''));
    async function api(url, opt, retry) {
      opt = opt || {};
      const t = await tok();
      const r = await fetch(url, Object.assign({}, opt, { headers: Object.assign({}, opt.headers || {}, { Authorization: 'Bearer ' + t }) }));
      if (r.status === 401 && retry !== false) { token = null; return api(url, opt, false); }
      if (!r.ok) throw new Error('드라이브 오류 ' + r.status);
      return r;
    }
    const q = (s) => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    async function find(name, parent, isFolder) {
      const cond = ["name='" + q(name) + "'", 'trashed=false'];
      if (parent) cond.push("'" + parent + "' in parents");
      if (isFolder) cond.push("mimeType='application/vnd.google-apps.folder'");
      const r = await api(API + '/files?spaces=drive&fields=files(id,name,createdTime)&orderBy=createdTime&q=' + encodeURIComponent(cond.join(' and ')));
      const j = await r.json(); return j.files && j.files[0] ? j.files[0].id : null;
    }
    async function mkdir(name, parent) {
      const r = await api(API + '/files?fields=id', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, mimeType: 'application/vnd.google-apps.folder', parents: parent ? [parent] : undefined }) });
      return (await r.json()).id;
    }
    const ensure = async (name, parent) => (await find(name, parent, true)) || mkdir(name, parent);
    async function upload(meta, blob, id) {
      const b = 'ftb' + Math.random().toString(36).slice(2);
      const body = new Blob(['--' + b + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify(meta) + '\r\n--' + b + '\r\nContent-Type: ' + (blob.type || 'application/octet-stream') + '\r\n\r\n', blob, '\r\n--' + b + '--']);
      const url = (id ? UP + '/files/' + id : UP + '/files') + '?uploadType=multipart&fields=id';
      const r = await api(url, { method: id ? 'PATCH' : 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + b }, body });
      return (await r.json()).id;
    }
    function flush() {
      const snapshot = JSON.stringify(Object.assign({}, data, { savedAt: new Date().toISOString() }));
      queue = queue.catch(() => {}).then(async () => {
        const blob = new Blob([snapshot], { type: 'application/json' });
        if (ids.data) await upload({}, blob, ids.data);
        else ids.data = await upload({ name: 'data.json', parents: [ids.root] }, blob);
      });
      return queue;
    }
    async function weeklyBackup() {
      try {
        const r = await api(API + '/files?spaces=drive&fields=files(id,name,createdTime)&orderBy=createdTime desc&pageSize=20&q=' + encodeURIComponent("'" + ids.backup + "' in parents and trashed=false"));
        const files = (await r.json()).files || [];
        const last = files[0] ? Date.parse(files[0].createdTime) : 0;
        if (ids.data && Date.now() - last > 7 * 864e5) {
          await api(API + '/files/' + ids.data + '/copy?fields=id', { method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: 'data_' + new Date().toISOString().slice(0, 10) + '.json', parents: [ids.backup] }) });
          for (const f of files.slice(7)) await api(API + '/files/' + f.id, { method: 'DELETE' });
        }
      } catch (e) { /* 백업은 다음 기회에 */ }
    }
    const upsert = (arr, rec) => { const i = arr.findIndex((x) => x.id === rec.id); if (i >= 0) arr[i] = rec; else arr.push(rec); };
    return {
      kind: 'drive',
      label: '구글 드라이브 · 우리가족여행기록 폴더',
      canUpload: true,
      needsSignIn: true,
      offerLocal: true,
      async signIn() {
        await loadGis();
        tc = google.accounts.oauth2.initTokenClient({ client_id: clientId, scope: SCOPE, callback: () => {} });
        let first = true;
        try { first = !localStorage.getItem('ft.signed'); } catch (e) { /* 무시 */ }
        await getToken(first ? 'consent' : '');
        try { localStorage.setItem('ft.signed', '1'); } catch (e) { /* 무시 */ }
        ids.root = await ensure(FOLDER, null);
        ids.photos = await ensure('photos', ids.root);
        ids.backup = await ensure('backup', ids.root);
        ids.data = await find('data.json', ids.root, false);
        if (ids.data) {
          const r = await api(API + '/files/' + ids.data + '?alt=media');
          const d = await r.json();
          data = { v: d.v || 1, trips: d.trips || [], places: d.places || [], family: d.family || [] };
        }
        weeklyBackup();
      },
      async load() { return JSON.parse(JSON.stringify({ trips: data.trips, places: data.places, family: data.family })); },
      saveTrip: (t) => { upsert(data.trips, JSON.parse(JSON.stringify(t))); return flush(); },
      deleteTrip: (id) => { data.trips = data.trips.filter((x) => x.id !== id); return flush(); },
      savePlace: (p) => { upsert(data.places, JSON.parse(JSON.stringify(p))); return flush(); },
      deletePlace: (id) => { data.places = data.places.filter((x) => x.id !== id); return flush(); },
      saveFamily: (f) => { data.family = JSON.parse(JSON.stringify(f)); return flush(); },
      putPhoto: (blob, name) => upload({ name: name || blob.name || 'photo.jpg', parents: [ids.photos] }, blob),
      photoUrl: (id) => urls[id] || '',
      getPhotoBlob: async (id) => (await api(API + '/files/' + id + '?alt=media')).blob(),
      async preloadPhotos(list) {
        for (const id of list) {
          if (!id || urls[id]) continue;
          try { const r = await api(API + '/files/' + id + '?alt=media'); urls[id] = URL.createObjectURL(await r.blob()); } catch (e) { /* 다음에 다시 */ }
        }
      }
    };
  }

  window.FTStores = { local: () => { const s = LocalStore(); s.switchable = true; return s; } };

  /* ---------- 고르기 ---------- */
  window.openStore = async function () {
    const cfg = window.APP_CONFIG || {};
    if (cfg.googleClientId && location.protocol === 'https:' && !(window.claude && window.claude.use)) {
      let mode = ''; try { mode = localStorage.getItem('ft.mode') || ''; } catch (e) { /* 무시 */ }
      if (mode === 'local') { const s = LocalStore(); s.switchable = true; return s; }
      return DriveStore(cfg.googleClientId);
    }
    for (let i = 0; i < 15 && !(window.claude && window.claude.use); i++) await new Promise((r) => setTimeout(r, 100));
    if (window.claude && typeof window.claude.use === 'function') {
      try {
        const [db, user] = await Promise.all([withTimeout(window.claude.use('db'), 10000), withTimeout(window.claude.use('user'), 10000)]);
        const uid = db && user ? await user.id() : null;
        if (db && uid) {
          const assets = await withTimeout(window.claude.use('assets'), 10000);
          return CloudStore(db, assets, uid);
        }
      } catch (e) { /* 아래 기기 저장으로 */ }
    }
    try { if (window.indexedDB) return LocalStore(); } catch (e) { /* 저장 불가 */ }
    return null;
  };
})();
