/* ── 03 · DATA: snapshot publik, data ruang kerja, agregasi & pohon ──── */

function rowsToObjs(t) {
  if (!t || !t.rows) return [];
  const cols = t.cols;
  return t.rows.map(r => { const o = {}; for (let i = 0; i < cols.length; i++) o[cols[i]] = r[i]; return o; });
}

function kodeSplit(k) {
  const p = String(k || '').split('.');
  return { keg: p[0] || '', kro: p[1] || '', ro: p[2] || '', komp: p[3] || '', sub: p[4] || '', akun: p[5] || '' };
}
function kelompokBelanja(akun) {
  const a = String(akun || '').slice(0, 3);
  return { '521': 'Belanja Barang (521)', '522': 'Belanja Jasa (522)', '523': 'Pemeliharaan (523)', '524': 'Perjalanan (524)', '532': 'Belanja Modal (532)' }[a] || ('Lainnya (' + a + ')');
}

/** Olah bagian anggaran dari server (kode, SP2D, revisi, riwayat pagu). Transaksi diisi oleh applyTrx. */
function processAng(raw) {
  const ang = rowsToObjs(raw.ang).map(a => {
    a.pagu_def = Number(a.pagu_def) || 0;
    a.pagu_usul = a.pagu_usul === null || a.pagu_usul === '' || a.pagu_usul === undefined ? null : Number(a.pagu_usul);
    a.efektif = a.pagu_usul !== null ? a.pagu_usul : a.pagu_def;
    Object.assign(a, kodeSplit(a.kode));
    a.kKomp = [a.keg, a.kro, a.ro, a.komp].join('.');
    a.kSub = a.kKomp + '.' + a.sub;
    return a;
  });
  const angIdx = {}; ang.forEach(a => { angIdx[a.kode] = a; });
  const sp2dRows = rowsToObjs(raw.sp2d).map(r => Object.assign(r, kodeSplit(r.kode)));
  const sp2dIdx = {}; sp2dRows.forEach(r => { sp2dIdx[r.kode] = r; });
  return { ta: raw.ta, ang, angIdx, trx: [], sp2d: { meta: raw.sp2d.meta, rows: sp2dRows }, sp2dIdx,
    trend: raw.sp2dTrend || [], revisi: raw.revisi || [], histori: rowsToObjs(raw.histori), lastUpdate: '', ver: 1 };
}

// ══ Penyimpanan lokal (IndexedDB) ═══════════════════════════════════════
// Data terakhir disimpan di perangkat agar membuka/memuat ulang aplikasi langsung tampil,
// lalu diperbarui diam-diam dari server. Data ruang kerja (sensitif) terikat pada sesi:
// dihapus saat keluar, saat sesi berakhir, atau saat tab dibuka tanpa sesi.
const LOCAL_V = 'v3';
const Local = {
  mem: {}, dbp: null,
  open() {
    if (this.dbp) return this.dbp;
    this.dbp = new Promise(res => {
      let done = false;
      const fin = (db) => { if (!done) { done = true; res(db); } };
      try {
        if (!window.indexedDB) return fin(null);
        const rq = indexedDB.open('spjku-dmn-v3', 1);
        rq.onupgradeneeded = () => { try { rq.result.createObjectStore('kv'); } catch (e) { /* abaikan */ } };
        rq.onsuccess = () => fin(rq.result);
        rq.onerror = () => fin(null);
        rq.onblocked = () => fin(null);
        setTimeout(() => fin(null), 2500);
      } catch (e) { fin(null); }
    });
    return this.dbp;
  },
  async get(k) {
    if (k in this.tq) { const d = this.tq[k]; return { lv: LOCAL_V, at: Date.now(), data: typeof d === 'function' ? d() : d }; }
    if (k in this.mem) return this.mem[k];
    const db = await this.open();
    if (!db) return undefined;
    return new Promise(res => {
      try {
        const rq = db.transaction('kv', 'readonly').objectStore('kv').get(k);
        rq.onsuccess = () => { const v = rq.result; res(v && v.lv === LOCAL_V ? v : undefined); };
        rq.onerror = () => res(undefined);
      } catch (e) { res(undefined); }
    });
  },
  async set(k, data) {
    const v = { lv: LOCAL_V, at: Date.now(), data };
    this.mem[k] = v;
    const db = await this.open();
    if (!db) return;
    try { db.transaction('kv', 'readwrite').objectStore('kv').put(v, k); } catch (e) { /* kuota/privat: memori saja */ }
  },
  async del(prefix) {
    [this.mem, this.tq].forEach(o => Object.keys(o).forEach(k => { if (k.indexOf(prefix) === 0) delete o[k]; }));
    const db = await this.open();
    if (!db) return;
    try {
      const os = db.transaction('kv', 'readwrite').objectStore('kv');
      const rq = os.openCursor();
      rq.onsuccess = () => { const c = rq.result; if (!c) return; if (String(c.key).indexOf(prefix) === 0) c.delete(); c.continue(); };
    } catch (e) { /* abaikan */ }
  },
  /** Hapus semua data milik pengguna (ruang kerja, akun, admin). */
  purgeUser() { ['ws:', 'adm:'].forEach(p => this.del(p)); },
  // Penyimpanan tertunda (menghindari tulis berulang saat banyak pembaruan beruntun).
  // data boleh berupa fungsi: baru dihitung saat peramban senggang, jadi tidak ikut memperlambat klik.
  tq: {}, tt: null,
  later(k, data) {
    this.tq[k] = data; delete this.mem[k];
    clearTimeout(this.tt);
    this.tt = setTimeout(() => { if (window.requestIdleCallback) requestIdleCallback(() => this.tuntas(), { timeout: 2500 }); else this.tuntas(); }, 700);
  },
  tuntas() { clearTimeout(this.tt); const q = this.tq; this.tq = {}; Object.keys(q).forEach(x => this.set(x, typeof q[x] === 'function' ? q[x]() : q[x])); }
};
window.addEventListener('pagehide', () => { try { Local.tuntas(); } catch (e) { /* abaikan */ } });
function uidKey() { return S.user ? S.user.id : ''; }
function markWarm() { try { localStorage.setItem('spjku3_warm', LOCAL_V); } catch (e) { /* abaikan */ } }

// ══ Penerapan data dari server / perangkat ═════════════════════════════
// Satu sumber data (PRD E2): server mengirim bagian-bagian bercap versi. Yang tidak berubah tidak dikirim lagi,
// dan untuk transaksi hanya baris yang berubah yang datang.
const CAP = { boot: '', users: '', me: '', ta: {} };      // cap versi yang dimiliki perangkat; ta[tahun] = {ang, trx, batch, batchIsi}
const RAW = { ang: {} };
function capTa(ta) { return CAP.ta[ta] || (CAP.ta[ta] = { ang: '', trx: '', batch: '', batchIsi: '' }); }

function applyBoot(b) {
  S.boot = b || { settings: {} };
  S.boot.settings = S.boot.settings || {};
  if (!S.taChosen) S.ta = Number(S.boot.settings.ta_aktif) || new Date().getFullYear();
  HOLIDAY_SET = null;
  try { store.set('brand', { nama: S.boot.settings.app_nama || '', sub: S.boot.settings.app_subjudul || '', tema: S.boot.settings.tema_default || '' }); } catch (e) { /* abaikan */ }
  cacheLogo(S.boot.logo);
}
/** Simpan logo instansi di perangkat → layar pemuatan berikutnya langsung memakai logo yang sama dengan aplikasi. */
function cacheLogo(logo) {
  try {
    const v = logo && /^data:image\//.test(logo) ? logo : '';
    if ((localStorage.getItem('spjku3_logo') || '') === v) return;
    if (v) localStorage.setItem('spjku3_logo', v); else localStorage.removeItem('spjku3_logo');
  } catch (e) { /* abaikan (kuota penuh / mode privat) */ }
}
function applyAng(ta, raw) {
  const lama = S.snap[ta];
  RAW.ang[ta] = raw;
  const d = processAng(raw);
  if (lama) { d.trx = lama.trx; d.lastUpdate = lama.lastUpdate; d.ver = lama.ver + 1; }
  S.snap[ta] = d;
  if (S.ws[ta]) turunkanUmum(ta);
}
/** Kolom yang tidak terlihat bedanya di layar: jawaban server yang hanya mengubah kolom ini tidak perlu menggambar ulang halaman. */
const KOLOM_DIAM = { versi: 1, updated_at: 1, updated_by: 1, ubah_ke: 1, flag_sla: 1, tgl_lengkap: 1, kurangList: 1, pajak: 1, created_at: 1 };
function bedaTampil(a, b) {
  if (!a || !b) return true;
  const n = (k, v) => v === null || v === undefined || v === false || v === 0 || v === '0' ? '' : k === 'siap_diajukan_at' ? String(v).slice(0, 10) : typeof v === 'object' ? JSON.stringify(v) : String(v);
  return Object.keys(b).some(k => !KOLOM_DIAM[k] && n(k, a[k]) !== n(k, b[k]));
}
/** Terapkan bagian transaksi: {cap, cols, penuh:[…]} atau {cap, cols, ubah:[…]} (termasuk yang dihapus). Hasil: true bila ada yang terlihat berubah. */
function applyTrx(ta, part) {
  const w = S.ws[ta] = S.ws[ta] || { trx: [], byId: {}, batches: [], cols: part.cols };
  w.cols = part.cols;
  if (part.penuh) {
    w.trx = rowsToObjs({ cols: part.cols, rows: part.penuh }).map(enrichTrx);
    w.byId = {}; w.trx.forEach(t => { w.byId[t.id] = t; });
  } else {
    let hapus = false, beda = false;
    rowsToObjs({ cols: part.cols, rows: part.ubah || [] }).forEach(t => {
      const x = w.byId[t.id];
      if (t.dihapus) { if (x) { delete w.byId[t.id]; hapus = true; } return; }
      enrichTrx(t);
      if (!beda && bedaTampil(x, t)) beda = true;
      if (x) { Object.keys(x).forEach(k => { if (!(k in t)) delete x[k]; }); Object.assign(x, t); }
      else { w.trx.push(t); w.byId[t.id] = t; }
    });
    if (hapus) w.trx = w.trx.filter(t => w.byId[t.id]);
    if (!beda && !hapus) return false;
  }
  turunkanUmum(ta);
  return true;
}
/** Bentuk ringkas (nama kolom pendek) untuk dashboard & monitoring, diturunkan dari data yang sama. */
function turunkanUmum(ta) {
  const w = S.ws[ta], d = S.snap[ta];
  if (!w || !d) return;
  let last = '';
  d.trx = w.trx.map(t => { if (String(t.updated_at || '') > last) last = t.updated_at; return pubRowFromTrx(t); });
  d.lastUpdate = last;
  d.ver = (d.ver || 0) + 1;
}
/** Simpan di perangkat. Data pengguna terikat sesi ('ws:') dan dihapus saat keluar; data umum disimpan terpisah. */
function awalanLokal() { return isLogged() ? 'ws:' + S.user.id + ':' : 'umum:'; }
function simpanLokal(ta) {
  const p = awalanLokal(), w = S.ws[ta], c = capTa(ta);
  if (RAW.ang[ta]) Local.later(p + 'ang:' + ta, { cap: c.ang, raw: RAW.ang[ta] });
  if (w && w.cols) Local.later(p + 'trx:' + ta, () => ({ cap: c.trx, cols: w.cols, rows: w.trx.map(t => w.cols.map(k => t[k])) }));
  if (isLogged() && w) Local.later(p + 'batch:' + ta, () => ({ cap: c.batch, isi: c.batchIsi, batches: w.batches }));
  if (isLogged() && S.users) Local.later(p + 'users', { cap: CAP.users, users: S.users });
  markWarm();
}
function saveWsLocal(ta) { simpanLokal(ta); }
async function muatLokal(ta, uid) {
  const p = uid ? 'ws:' + uid + ':' : 'umum:';
  const [ang, trx, batch, users] = await Promise.all([Local.get(p + 'ang:' + ta), Local.get(p + 'trx:' + ta), uid ? Local.get(p + 'batch:' + ta) : null, uid ? Local.get(p + 'users') : null]);
  if (!ang || !trx) return false;
  const c = capTa(ta);
  applyAng(ta, ang.data.raw); c.ang = ang.data.cap;
  if (users) { S.users = users.data.users; CAP.users = users.data.cap; }
  applyTrx(ta, { cols: trx.data.cols, penuh: trx.data.rows }); c.trx = trx.data.cap;
  if (batch) { S.ws[ta].batches = batch.data.batches || []; c.batch = batch.data.cap; c.batchIsi = batch.data.isi; }
  return true;
}

/**
 * Terapkan jawaban aksi sync. Hasil: true bila ada yang berubah.
 * o.lewatiTrx: ada simpanan yang belum selesai → bagian transaksi & batch tidak disentuh (akan dikejar sinkron berikutnya).
 */
function terapkanSync(r, o) {
  o = o || {};
  if (!r) return false;
  const ta = Number(r.ta), c = capTa(ta);
  let ubah = false, terima = false;
  if (r.at) { S.dataAt = r.at; store.set('dataAt', r.at); }
  if (r.today) { if (S.boot.today !== r.today) ubah = true; S.boot.today = r.today; }
  if (r.boot) {
    const taLama = S.ta;
    applyBoot(Object.assign({}, r.boot.isi, { today: r.today }));
    CAP.boot = r.boot.cap;
    Local.later('boot', { cap: r.boot.cap, isi: r.boot.isi });
    if (S.ws[ta]) S.ws[ta].trx.forEach(enrichTrx);
    if (S.snap[ta]) turunkanUmum(ta);
    try { applyBranding(); renderTaSelect(); } catch (e) { /* abaikan */ }
    if (taLama !== S.ta && !S.snap[S.ta]) Sync.later(50);
    ubah = true;
  }
  if (r.me) {
    setSession({ token: S.token, user: r.me.isi.user, perms: r.me.isi.perms });
    CAP.me = r.me.cap; ubah = true;
    renderAuthArea();
  }
  if (r.ang) { applyAng(ta, r.ang.isi); c.ang = r.ang.cap; ubah = true; }
  if (r.users) { S.users = r.users.isi || []; CAP.users = r.users.cap; ubah = true; }
  if (!o.lewatiTrx) {
    if (r.trx) { if (applyTrx(ta, r.trx)) ubah = true; c.trx = r.trx.cap; terima = true; }
    if (r.batch) {
      if (!r.batch.sama) { S.ws[ta] = S.ws[ta] || { trx: [], byId: {}, batches: [] }; S.ws[ta].batches = r.batch.isi || []; c.batchIsi = r.batch.sidik; ubah = true; }
      c.batch = r.batch.cap; terima = true;
    }
  }
  if (ubah || terima) simpanLokal(ta);
  return ubah;
}

/** Muat data TA aktif bila belum ada di memori. */
function loadSnapshot(force) {
  if (S.snap[S.ta] && !force) return Promise.resolve(S.snap[S.ta]);
  const ta = S.ta;
  return Sync.run({ force: true, lempar: true }).then(() => { if (!S.snap[ta]) throw apiErr('Data tahun anggaran ' + ta + ' belum tersedia.', 'KOSONG'); return S.snap[ta]; });
}
function snap() { return S.snap[S.ta] || null; }

function dataErrorHtml(msg, e) {
  return `<div class="alert-x danger"><div class="ai"><i class="bi bi-wifi-off"></i></div><div><b>${esc(msg)}</b>
    <div class="small">${esc(e.message)}</div><button class="btn btn-sm btn-outline mt-2" onclick="App.rerender()"><i class="bi bi-arrow-clockwise"></i> Coba lagi</button></div></div>`;
}

/** Render halaman publik: langsung dari data yang ada; bila belum ada, tampilkan pesan "Memuat data anggaran…". */
async function withSnap(render) {
  const view = document.getElementById('view');
  const route = S.route;
  if (snap()) { render(snap()); Sync.maybe(); return; }
  view.innerHTML = skeleton();
  try {
    const d = await loadSnapshot();
    if (S.route !== route) return;
    render(d);
  } catch (e) {
    if (S.route !== route) return;
    view.innerHTML = dataErrorHtml('Data anggaran belum dapat dimuat.', e);
  }
}

// ── Data ruang kerja (transaksi lengkap, batch) ──────────────────────
function wsAllowed() { return isLogged() && hasPerm('view.sensitive'); }
async function loadWs(force) {
  const ta = S.ta;
  if (S.ws[ta] && capTa(ta).trx && !force) return S.ws[ta];
  await loadSnapshot(true);
  return S.ws[ta];
}
function ws() { return wsAllowed() ? S.ws[S.ta] || null : null; }
/** Daftar akun (nama PIC Keuangan) ikut dalam sinkron. */
function loadUsers() { return S.users ? Promise.resolve(S.users) : Sync.run({}).then(() => S.users || []); }
function enrichTrx(t) {
  const req = M.wajib(t.jenis);
  t.kurangList = t.ceklis_diupdate ? req.filter(d => t['dok_' + d] !== true) : req.slice();
  t.pajak = (Number(t.pph21) || 0) + (Number(t.pph22) || 0) + (Number(t.pph23) || 0) + (Number(t.pph4_2) || 0) + (Number(t.ppn) || 0);
  return t;
}

/** Baris snapshot publik dari baris transaksi lengkap (sama dengan pubSnapshot_ di server). */
function pubRowFromTrx(t) {
  const opt = String((S.boot.settings || {}).kolom_publik || '').split(',').map(x => x.trim());
  const req = M.wajib(t.jenis);
  const has = (k) => opt.indexOf(k) >= 0;
  return {
    id: t.id, jenis: t.jenis, no_reg: t.no_register, tgl_mulai: t.tgl_mulai, tgl_selesai: t.tgl_selesai, tim: t.tim_id, pic: t.pic_id,
    uraian: t.uraian, sub_tag: t.sub_tag_plsg, klas: t.klasifikasi, kode: t.kode_anggaran, nilai: Number(t.nilai) || 0,
    st_kel: t.status_kelengkapan, kurang: t.ceklis_diupdate ? req.filter(d => t['dok_' + d] !== true).join(',') : '',
    metode: t.metode_perwab, label_batch: t.label_batch, diajukan: t.batch_id ? 1 : 0, st_perwab: t.status_perwab, flag: t.flag_sla,
    dl_kel: t.deadline_kelengkapan, dl_aju: t.deadline_pengajuan, siap_at: t.siap_diajukan_at ? String(t.siap_diajukan_at).slice(0, 10) : '',
    tempat: has('tempat') ? t.tempat : '', no_st: has('no_st') ? t.no_st : '', tgl_st: has('tgl_st') ? t.tgl_st : '', no_spp: has('no_spp') ? t.no_spp : '',
    tgl_sp2d: t.tgl_sp2d, sumber: t.sumber_input, created_at: String(t.created_at || '').slice(0, 10), penyedia: t.jenis === 'PLSG' ? t.nama_penyedia : '', tgl_tf: t.tgl_tf
  };
}
/** Terapkan perubahan satu transaksi ke snapshot publik di memori (tampil seketika tanpa memuat ulang). */
function snapPatchTrx(rec) {
  const d = S.snap[S.ta];
  if (!d || !rec || !rec.id) return;
  d.ver = (d.ver || 0) + 1;
  const i = d.trx.findIndex(x => x.id === rec.id);
  if (rec.dihapus) { if (i >= 0) d.trx.splice(i, 1); return; }
  const row = pubRowFromTrx(rec);
  if (i >= 0) d.trx[i] = row; else d.trx.push(row);
}
/** Perbarui salinan lokal setelah server berhasil menyimpan (tampil seketika). */
function wsUpsert(rec) {
  if (!rec) return;
  const w = ws();
  if (w) {
    enrichTrx(rec);
    if (w.byId[rec.id]) Object.assign(w.byId[rec.id], rec);
    else { w.trx.push(rec); w.byId[rec.id] = rec; }
    if (rec.dihapus) { w.trx = w.trx.filter(t => t.id !== rec.id); delete w.byId[rec.id]; }
  }
  snapPatchTrx(w && w.byId[rec.id] ? w.byId[rec.id] : rec);
}
function wsRemove(ids) {
  [].concat(ids || []).forEach(id => {
    const w = ws();
    const t = w && w.byId[id];
    if (t) { t.dihapus = true; wsUpsert(t); }
    else snapPatchTrx({ id, dihapus: true });
  });
}
/** Ganti/tambah satu batch di data lokal. */
function wsBatchUpsert(b) {
  const w = ws();
  if (!w || !b || !b.batch_id) return;
  const i = (w.batches || []).findIndex(x => x.batch_id === b.batch_id);
  if (i >= 0) w.batches[i] = Object.assign(w.batches[i], b); else w.batches.unshift(b);
}

/**
 * Setelah penulisan berhasil: perbarui tampilan SEKETIKA dari data lokal,
 * lalu sinkronkan diam-diam dengan server beberapa detik kemudian.
 * o: {rows, removed, batch, rerender}
 */
const NO_AUTO_RERENDER = { 'trx-input': 1, 'ws-revisi': 1, 'sp2d-impor': 1, 'adm-migrasi': 1, 'adm-tampilan': 1, 'adm-peta': 1, 'adm-notif': 1, 'adm-ai': 1, 'adm-settings': 1, 'adm-master': 1 };
function afterWrite(o) {
  o = o || {};
  if (S.homeLog) S.homeLog.at = 0;   // aktivitas terbaru di Beranda Kerja disegarkan saat dibuka lagi
  let beda = !!(o.removed || o.batch || !o.rows);
  (o.rows || []).forEach(r => { S.verKita(r); if (!beda) { const w = ws(); beda = bedaTampil(w && w.byId[r.id], r); } wsUpsert(r); });
  if (o.removed) wsRemove(o.removed);
  if (o.batch) wsBatchUpsert(o.batch);
  saveWsLocal(S.ta);
  try { renderNav(); } catch (e) { /* abaikan */ }
  if (o.rerender !== false && beda && !NO_AUTO_RERENDER[S.route]) rerender();   // jawaban server sama dengan yang sudah tampil → layar tidak digambar dua kali
  // Drawer detail yang sedang terbuka ikut diperbarui
  (o.rows || []).forEach(r => { if (r && r.id && document.querySelector(`.panel-t[data-trx="${r.id}"]`) && typeof repaintTrxDetail === 'function') repaintTrxDetail(r.id); });
  if (!Sync.menyusul) Sync.later(o.delay || 2500);     // jawaban simpan biasanya sudah membawa perubahan terbaru
}
/** Kompatibel dengan pemanggil lama: tidak lagi mengosongkan data; segarkan di latar & render ulang bila berubah. */
function refreshData(opts) {
  opts = opts || {};
  return Sync.run({ label: opts.label, force: true }).then(changed => { if (opts.rerender && !changed) rerender(); return changed; });
}
App.refresh = function () {
  Sync.run({ label: 'Memuat ulang data…', force: true, show: true, segar: true })
    .then(() => toast('success', 'Data diperbarui'), () => null);
};

// ══ Simpan optimistis: perubahan tampil seketika, server menyusul di latar ══
/** Penanda "Menyimpan… → Tersimpan" (pengguna tetap bisa bekerja). */
const Saving = {
  n: 0, t: null,
  start(label) { this.n++; clearTimeout(this.t); SyncPill.show(label || 'Menyimpan perubahan…'); },
  done(ok) {
    this.n = Math.max(0, this.n - 1);
    if (this.n) return;
    if (ok === false) { SyncPill.hide(); return; }
    SyncPill.ok('Tersimpan');
    this.t = setTimeout(() => { if (!this.n) SyncPill.hide(); }, 1500);
  }
};
/**
 * Versi yang dihasilkan simpanan dari tab ini. Bila formulir dibuka di versi 3 lalu tab ini sendiri menaikkannya ke 4, simpanan berikutnya
 * boleh memakai versi 4. Versi yang dinaikkan orang lain tidak tercatat di sini → server menolak dan isian dibandingkan.
 */
const VER_KITA = {};
S.verKita = function (r) { if (r && r.id) (VER_KITA[r.id] = VER_KITA[r.id] || {})[Number(r.versi)] = 1; };
function versiKirim(id, v) { if (v === undefined || v === '') return undefined; let n = Number(v); const m = VER_KITA[id] || {}; while (m[n + 1]) n++; return n; }
/** Antrean per transaksi: simpan berurutan agar nomor versi selalu cocok (tidak bentrok). */
const TRX_Q = {};
function trxQueue(ids, fn) {
  ids = [].concat(ids);
  const prev = Promise.all(ids.map(i => TRX_Q[i] || Promise.resolve()));
  const p = prev.then(() => fn());
  const tail = p.catch(() => null);
  ids.forEach(i => { TRX_Q[i] = tail; });
  return p;
}
function rowsBefore(ids) {
  const w = ws(), m = {};
  [].concat(ids).forEach(i => { const t = w && w.byId[i]; if (t) m[i] = JSON.parse(JSON.stringify(t)); });
  return m;
}
function rowsRestore(before, ids) {
  const w = ws();
  (ids || Object.keys(before)).forEach(i => {
    const t = w && w.byId[i], b = before[i];
    if (!t || !b) return;
    Object.keys(t).forEach(k => { if (!(k in b)) delete t[k]; });
    Object.assign(t, b);
    wsUpsert(t);
  });
}
function addWorkdays(iso, n) {
  if (!iso) return '';
  let d = String(iso).slice(0, 10), c = 0, g = 0;
  while (c < n && g < 400) { d = isoAdd(d, 1); if (isWorkday(d)) c++; g++; }
  return d;
}
/** Hitung ulang status kelengkapan & tenggat di perangkat (sama dengan server; server tetap penentu akhir). */
function localKelengkapan(t) {
  const req = M.wajib(t.jenis);
  const kurang = req.filter(d => t['dok_' + d] !== true);
  t.status_kelengkapan = !t.ceklis_diupdate ? 'BELUM_DIUPDATE' : (kurang.length ? 'BELUM_LENGKAP' : 'LENGKAP');
  if (t.status_kelengkapan === 'LENGKAP') { if (!t.siap_diajukan_at) t.siap_diajukan_at = todayISO() + ' 00:00:00'; }
  else if (!t.batch_id && t.status_perwab === 'PROSES') t.siap_diajukan_at = '';
  const s = S.boot.settings || {};
  t.deadline_kelengkapan = t.tgl_selesai ? addWorkdays(t.tgl_selesai, Number(s.sla_kelengkapan_hari) || 3) : '';
  t.deadline_pengajuan = t.siap_diajukan_at ? addWorkdays(String(t.siap_diajukan_at).slice(0, 10), Number(s.sla_pengajuan_hari) || 5) : '';
  t.flag_sla = '';
  return enrichTrx(t);
}
/** Terapkan isian formulir ke salinan lokal (turunan dihitung seperti di server). */
function localApplyForm(t, o) {
  const skip = { id: 1, versi: 1, ceklis: 1, file_sumber_ids: 1 };
  Object.keys(o).forEach(k => { if (!skip[k]) t[k] = o[k]; });
  ['pph21', 'pph22', 'pph23', 'pph4_2', 'ppn', 'nilai'].forEach(k => { t[k] = Math.max(0, Number(t[k]) || 0); });
  t.nilai_bersih = t.nilai - (t.pph21 + t.pph22 + t.pph23 + t.pph4_2 + t.ppn);
  const a = snap() && snap().angIdx[t.kode_anggaran];
  if (a) { t.klasifikasi = a.klas || t.klasifikasi; if (a.klas !== 'OPS') { t.tim_id = a.tim || ''; t.pic_id = a.pic || ''; } }
  t.tim_kode_snapshot = M.timKode(t.tim_id);
  if (o.ceklis) { Object.keys(o.ceklis).forEach(d => { t['dok_' + d] = !!o.ceklis[d]; }); t.ceklis_diupdate = true; }
  localKelengkapan(t);
  t.updated_at = nowStr(); t.updated_by = S.user ? S.user.username : t.updated_by;
  return t;
}
/** Tandai sebentar baris yang baru diubah, supaya langsung terlihat perubahannya sudah masuk. */
function kilatBaris(ids) {
  [].concat(ids || []).slice(0, 60).forEach(id => document.querySelectorAll(`#view [data-k="${id}"]`).forEach(el => { el.classList.remove('baru-ubah'); void el.offsetWidth; el.classList.add('baru-ubah'); }));
}
/** Setelah perubahan lokal: gambar ulang halaman & rincian terkait tanpa menunggu server. */
function afterLocal(ids) {
  saveWsLocal(S.ta);
  try { renderNav(); } catch (e) { /* abaikan */ }
  if (!NO_AUTO_RERENDER[S.route]) { rerender(); kilatBaris(ids); }
  [].concat(ids || []).forEach(id => { if (document.querySelector(`.panel-t[data-trx="${id}"]`) && typeof repaintTrxDetail === 'function') repaintTrxDetail(id, true); });
}

// ══ Sinkronisasi latar ══════════════════════════════════════════════════
/** Halaman yang aman dirender ulang otomatis saat data baru tiba (tanpa formulir yang sedang diisi). */
const LIVE_ROUTES = { 'dashboard': 1, 'ang-berjalan': 1, 'ang-sp2d': 1, 'ang-gap': 1, 'ang-revisi': 1, 'ang-ops': 1, 'perwab': 1, 'ws-home': 1,
  'trx-antrian': 1, 'trx-kinerja': 1, 'aju-riwayat': 1, 'perwab-status': 1 };
/** Render ulang halaman aktif tanpa mengganggu pengguna (tidak saat mengetik / dropdown terbuka). */
function softRerender() {
  if (!LIVE_ROUTES[S.route] || !PAGES[S.route]) return;
  const a = document.activeElement;
  const typing = a && a.closest && a.closest('#view') && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type !== 'checkbox' && a.type !== 'radio';
  if (typing || document.querySelector('.combo-pop') || document.querySelector('#view .dropdown-menu.show')) {
    clearTimeout(S.softT);
    S.softT = setTimeout(softRerender, 1500);
    return;
  }
  const y = window.scrollY;
  rerender();
  if (Math.abs(window.scrollY - y) > 2) window.scrollTo(0, y);
}

/**
 * Baca langsung dari Supabase (hanya bila server memakainya; alamatnya datang dari server, bukan dari config.js).
 * Isinya sudah disaring menurut hak akses. Bila ada bagian yang basi atau Supabase tidak menjawab, Apps Script yang membalas.
 */
const Langsung = {
  jeda: 0, terakhir: 0,
  alamat() { const x = (S.boot || {}).sb; return x && x.kunci && /^https:\/\/[a-z0-9]+\.supabase\.co$/.test(x.url) && Date.now() > this.jeda ? x : null; },
  async minta(ta, punya) {
    const x = this.alamat(); if (!x) return null;
    const c = new AbortController(), t = setTimeout(() => c.abort(), 9000), t0 = performance.now(), h = { apikey: x.kunci, 'Content-Type': 'application/json' };
    if (!/^sb_/.test(x.kunci)) h.Authorization = 'Bearer ' + x.kunci;
    try {
      const r = await fetch(x.url + '/rest/v1/rpc/spjku_sinkron', { method: 'POST', headers: h, credentials: 'omit', cache: 'no-store', signal: c.signal, body: JSON.stringify({ p_token: S.token || '', p_ta: ta || null, p_punya: punya }) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const d = await r.json(); this.terakhir = Math.round(performance.now() - t0); PERF.push({ action: 'sync langsung', ms: this.terakhir, server: 0, ok: true });
      if (d.mati) { this.jeda = Date.now() + 60000; return null; }
      return d;
    } catch (e) { this.jeda = Date.now() + 120000; PERF.push({ action: 'sync langsung', ms: Math.round(performance.now() - t0), server: 0, ok: false }); return null; } finally { clearTimeout(t); }
  }
};
const Sync = {
  busy: null, lagi: false, lastAt: 0, laterT: null, pillT: null, menyusul: false,
  /** Cap versi yang dimiliki perangkat untuk TA aktif; server hanya membalas yang berbeda. */
  punya() { const c = capTa(S.ta); return { ta: S.ta, boot: CAP.boot, ang: c.ang, trx: c.trx, batch: c.batch, batchIsi: c.batchIsi, users: CAP.users, me: CAP.me }; },
  /** Minta penyegaran segera (mis. setelah admin mengubah data master). */
  markStale() { this.lastAt = 0; this.later(300); },
  later(ms) { clearTimeout(this.laterT); this.laterT = setTimeout(() => this.run({ quiet: true }), ms || 2500); },
  /** Dipanggil saat berpindah menu & berkala: paling cepat 60 detik sekali, hanya bila tab terlihat. */
  maybe() { if (this.busy || document.visibilityState === 'hidden' || Date.now() - this.lastAt < 60000) return; this.run({ quiet: true }); },
  sibuk() { return Saving.n > 0 || WRITE_JALAN > 0; },
  /**
   * Satu permintaan kecil → hanya bagian yang berubah. Hasil: Promise<boolean berubah>.
   * o: {label, show, quiet, segar (muat penuh), lempar (galat diteruskan ke pemanggil)}
   */
  run(o) {
    o = o || {};
    if (this.busy) { this.lagi = true; return this.busy.then(() => { if (!this.lagi) return false; this.lagi = false; return this.run(o); }); }
    const ta = S.ta, ep = WRITE_EPOCH, tok = S.token;
    const punya = this.punya();
    if (o.segar) { punya.ang = punya.trx = punya.batch = punya.batchIsi = punya.boot = ''; }
    clearTimeout(this.pillT);
    this.pillT = setTimeout(() => { if (!Saving.n) SyncPill.show(o.label || 'Memperbarui data…'); }, o.quiet ? 4000 : (o.show ? 0 : 600));
    const cepat = o.segar ? Promise.resolve(null) : Langsung.minta(ta, punya);
    this.busy = cepat.then(d => {
      if (!d) return api('sync', { ta, punya }, { silent: true });
      if (!d.perlu) return d;
      // Sebagian basi: yang sudah ada dipakai dulu, sisanya disusun Apps Script sekaligus diterbitkan untuk pembuka berikutnya
      if (d.ta && tok === S.token && ta === S.ta && ep === WRITE_EPOCH && !this.sibuk() && terapkanSync(d)) { try { renderNav(); } catch (e) { /* abaikan */ } softRerender(); }
      return api('sync', { ta, punya: ta === S.ta && tok === S.token ? this.punya() : punya, terbit: d.perlu }, { silent: true });
    }).then(r => {
      clearTimeout(this.pillT);
      if (tok !== S.token) return false;                                     // sudah keluar / berganti akun
      const usang = ep !== WRITE_EPOCH || this.sibuk();                      // ada simpanan baru di tengah jalan
      const ubah = terapkanSync(r, { lewatiTrx: usang });
      if (usang) this.later(1500);
      this.lastAt = Date.now();
      if (!Saving.n && !/ok/.test((document.getElementById('syncPill') || {}).className || '')) SyncPill.hide();
      if (ubah && ta === S.ta) { try { renderNav(); } catch (e) { /* abaikan */ } softRerender(); }
      return ubah;
    }, e => {
      clearTimeout(this.pillT);
      if (o.lempar) { SyncPill.hide(); throw e; }
      if (e.code !== 'AUTH') SyncPill.fail(e.message);
      return false;
    }).finally(() => { this.busy = null; });
    return this.busy;
  },
  /** Perubahan yang menumpang di jawaban simpan (tanpa permintaan kedua). */
  tumpangan(r) {
    this.menyusul = true;
    const ep = WRITE_EPOCH, lain = WRITE_JALAN > 1;          // masih ada simpanan lain di jalan → isi ini bisa lebih lama dari jawabannya
    const coba = (n) => {
      if (this.sibuk()) { if (n < 40) { setTimeout(() => coba(n + 1), 50); return; } this.menyusul = false; this.later(1500); return; }
      this.menyusul = false;
      clearTimeout(this.laterT);
      const usang = lain || ep !== WRITE_EPOCH, ubah = terapkanSync(r, { lewatiTrx: usang });
      if (usang) this.later(600);
      this.lastAt = Date.now();
      if (ubah) { try { renderNav(); } catch (e) { /* abaikan */ } softRerender(); }
    };
    setTimeout(() => coba(0), 40);
  }
};
// Penyegaran berkala adaptif: 60 detik saat aktif, 180 detik bila tidak disentuh > 2 menit, berhenti saat tab tersembunyi
const Detak = { at: Date.now() };
['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, () => { Detak.at = Date.now(); }, { passive: true, capture: true }));
setInterval(() => { if (Date.now() - Detak.at < 120000 || Date.now() - Sync.lastAt > 180000) Sync.maybe(); }, 20000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(() => Sync.maybe(), 300); });
window.addEventListener('online', () => { pitaPutus(); Sync.later(200); });
window.addEventListener('offline', () => pitaPutus());
/** Pemberitahuan tetap selama internet terputus: data terakhir masih bisa dibaca, menyimpan belum bisa. */
function pitaPutus() {
  let e = document.getElementById('pitaPutus');
  if (navigator.onLine !== false) { if (e) e.remove(); return; }
  if (e) return;
  e = document.createElement('div'); e.id = 'pitaPutus'; e.className = 'pita-putus'; e.setAttribute('role', 'status');
  e.innerHTML = '<i class="bi bi-wifi-off" aria-hidden="true"></i><span>Internet terputus. Data terakhir bisa dibaca, belum bisa menyimpan.</span>';
  document.body.appendChild(e);
}
document.addEventListener('DOMContentLoaded', () => pitaPutus());

/** Penanda kecil "Memperbarui data…" di pojok — aplikasi tetap bisa dipakai. */
const SyncPill = {
  el() {
    let e = document.getElementById('syncPill');
    if (!e) {
      e = document.createElement('div');
      e.id = 'syncPill'; e.className = 'sync-pill'; e.setAttribute('role', 'status'); e.setAttribute('aria-live', 'polite');
      document.body.appendChild(e);
    }
    return e;
  },
  show(text) {
    const e = this.el();
    e.className = 'sync-pill on';
    e.innerHTML = `<span class="il-spin" aria-hidden="true"></span><span>${esc(text)}</span>`;
  },
  hide() { const e = document.getElementById('syncPill'); if (e) e.classList.remove('on'); },
  ok(text) {
    const e = this.el();
    e.className = 'sync-pill on ok';
    e.innerHTML = `<i class="bi bi-check2-circle"></i><span>${esc(text)}</span>`;
  },
  fail(msg) {
    const e = this.el();
    e.className = 'sync-pill on fail';
    e.innerHTML = `<i class="bi bi-wifi-off"></i><span title="${attr(msg || '')}">Gagal memperbarui data</span><button type="button" onclick="App.refresh()">Coba lagi</button><button type="button" class="x" aria-label="Tutup" onclick="SyncPill.hide()"><i class="bi bi-x"></i></button>`;
    clearTimeout(this.t);
    this.t = setTimeout(() => this.hide(), 9000);
  }
};

// ── Agregasi realisasi ────────────────────────────────────────────────
/** Filter transaksi publik/ruang kerja menurut tim & periode (tgl selesai). */
function filterTrx(list, f) {
  f = f || {};
  return list.filter(t => {
    if (f.tim && (t.tim || t.tim_id) !== f.tim) return false;
    const tgl = t.tgl_selesai;
    if (f.from && tgl < f.from) return false;
    if (f.to && tgl > f.to) return false;
    if (f.klas && (t.klas || t.klasifikasi) !== f.klas) return false;
    return true;
  });
}
/** Realisasi per kode + rincian status perwab. */
function realisasiMap(list) {
  const m = {};
  list.forEach(t => {
    const k = t.kode || t.kode_anggaran;
    if (!k) return;
    const r = m[k] || (m[k] = { real: 0, n: 0, proses: 0, spp: 0, sp2d: 0, nProses: 0, nSpp: 0, nSp2d: 0 });
    r.real += t.nilai; r.n++;
    const st = t.st_perwab || t.status_perwab;
    if (st === 'SP2D') { r.sp2d += t.nilai; r.nSp2d++; } else if (st === 'SPP') { r.spp += t.nilai; r.nSpp++; } else { r.proses += t.nilai; r.nProses++; }
  });
  return m;
}

/**
 * Bangun pohon Kegiatan → KRO → RO → Komponen → Subkomponen → Akun.
 * rows: item akun {kode, keg..akun, u_*}; vals(row) → objek nilai yang dijumlahkan ke atas.
 */
function buildTree(rows, vals, uraianOf) {
  const roots = [], idx = {};
  const LV = ['keg', 'kro', 'ro', 'komp', 'sub', 'akun'];
  rows.forEach(r => {
    const v = vals(r);
    let parent = null, prefix = '';
    LV.forEach((lv, i) => {
      prefix = i === 0 ? r.keg : prefix + '.' + r[lv];
      let n = idx[prefix];
      if (!n) {
        n = idx[prefix] = { id: prefix, lvl: i, code: i === 0 ? r.keg : (i === 2 ? r.kro + '.' + r.ro : (i === 4 ? r.komp + '.' + r.sub : r[lv])), label: uraianOf(r, lv) || '', vals: {}, children: [], row: i === 5 ? r : null };
        if (parent) parent.children.push(n); else roots.push(n);
      } else if (!n.label) n.label = uraianOf(r, lv) || '';
      Object.keys(v).forEach(k => { n.vals[k] = (n.vals[k] || 0) + (Number(v[k]) || 0); });
      parent = n;
    });
  });
  const sortRec = (arr) => { arr.sort((a, b) => cmp(a.id, b.id)); arr.forEach(n => sortRec(n.children)); };
  sortRec(roots);
  return { roots, idx };
}
function angUraian(a, lv) {
  return { keg: a.u_keg, kro: a.u_kro, ro: a.u_ro, komp: a.u_komp, sub: a.u_sub, akun: a.u_akun }[lv] || '';
}
