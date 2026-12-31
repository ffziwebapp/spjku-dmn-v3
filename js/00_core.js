/* ══════════════════════════════════════════════════════════════════════
 * SPJKU DMN v3, tampilan (GitHub Pages)
 * SPA satu halaman: navigasi internal tanpa reload. Backend = Google Apps Script
 * (REST JSON) yang dipanggil dengan fetch() ke CONFIG.GAS_URL (js/config.js).
 * Data publik & ruang kerja dimuat sekali saat layar pemuatan, disimpan di
 * memori, lalu difilter lokal (instan); penulisan memperbarui data di latar.
 * ══════════════════════════════════════════════════════════════════════ */

/* ── 00 · INTI: state, utilitas, panggilan server ─────────────────────── */

const App = window.App = {};
const CONFIG = window.SPJKU_CONFIG || {};
const APP_BUILD = '3.2.0';

const S = {
  boot: { settings: {} },   // diisi dari pub.bootstrap saat layar pemuatan
  token: null,
  user: null,
  perms: new Set(),
  ta: new Date().getFullYear(),
  snap: {},          // snapshot publik per TA (sudah diolah)
  snapLoading: {},
  ws: {},            // data ruang kerja per TA: {trx, byId, batches, at}
  users: null,       // daftar akun (nama PIC Keuangan) — dimuat saat masuk
  route: 'dashboard',
  params: {},
  history: [],
  charts: {},
  state: {}          // state per halaman (filter, sort, halaman)
};

// ── Penyimpanan aman (mode privat/peramban tertentu dapat memblokir storage) ──
const MEM_STORE = {};
const store = {
  get(k, def, session) {
    try { const v = (session ? sessionStorage : localStorage).getItem('spjku3_' + k); return v === null ? (k in MEM_STORE ? MEM_STORE[k] : def) : JSON.parse(v); }
    catch (e) { return k in MEM_STORE ? MEM_STORE[k] : def; }
  },
  set(k, v, session) {
    MEM_STORE[k] = v;
    try { (session ? sessionStorage : localStorage).setItem('spjku3_' + k, JSON.stringify(v)); } catch (e) { /* memori saja */ }
  },
  del(k, session) {
    delete MEM_STORE[k];
    try { (session ? sessionStorage : localStorage).removeItem('spjku3_' + k); } catch (e) { /* abaikan */ }
  }
};

// ── Format & teks ──────────────────────────────────────────────────────
const NBSP = ' ';
function esc(s) {
  return String(s === null || s === undefined ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function attr(s) { return esc(s); }
function fmtNum(n) {
  const v = Math.round(Number(n) || 0);
  return (v < 0 ? '-' : '') + Math.abs(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}
/** "Rp 4.865.000" sebagai teks (spasi tak-putus). */
function rpText(n) {
  const v = Math.round(Number(n) || 0);
  return (v < 0 ? '-Rp' : 'Rp') + NBSP + fmtNum(Math.abs(v));
}
/** Singkatan: Rp 3,94 M · Rp 206,9 Jt · Rp 850 Rb */
function rpShort(n) {
  const v = Number(n) || 0, a = Math.abs(v), s = v < 0 ? '-' : '';
  const f = (x, d) => x.toFixed(d).replace('.', ',').replace(/,0+$/, '');
  if (a >= 1e12) return s + 'Rp' + NBSP + f(a / 1e12, 2) + NBSP + 'T';
  if (a >= 1e9) return s + 'Rp' + NBSP + f(a / 1e9, 2) + NBSP + 'M';
  if (a >= 1e6) return s + 'Rp' + NBSP + f(a / 1e6, 1) + NBSP + 'Jt';
  if (a >= 1e3) return s + 'Rp' + NBSP + f(a / 1e3, 0) + NBSP + 'Rb';
  return s + 'Rp' + NBSP + fmtNum(a);
}
/** HTML rupiah satu baris + tooltip nilai penuh. */
function rp(n, cls) {
  return `<span class="rp ${cls || ''}" title="${rpText(n)}">${rpText(n)}</span>`;
}
/** Nilai KPI: penuh di ruang lebar, singkat di ruang sempit (container query). */
function rpKpi(n) {
  return `<span class="full" title="${rpText(n)}">${rpText(n)}</span><span class="short" title="${rpText(n)}">${rpShort(n)}</span>`;
}
/** Kode anggaran dengan titik pemenggalan (agar kolom MAK tidak melebar). */
function kodeWbr(k) {
  const p = String(k || '').split('.');
  return p.length === 6 ? esc(p.slice(0, 3).join('.')) + '.<wbr>' + esc(p.slice(3).join('.')) : esc(k || '');
}
function pctOf(a, b) { return Number(b) ? (Number(a) / Number(b)) * 100 : null; }
function fmtPct(p, d) {
  if (p === null || p === undefined || !isFinite(p)) return '–';
  return p.toFixed(d === undefined ? 1 : d).replace('.', ',') + '%';
}
function tglIndo(iso) {
  if (!iso) return '';
  const p = String(iso).slice(0, 10).split('-').map(Number);
  if (p.length < 3 || !p[0]) return String(iso);
  return p[2] + ' ' + BULAN_ID[p[1] - 1] + ' ' + p[0];
}
function tglPendek(iso) {
  if (!iso) return '';
  const p = String(iso).slice(0, 10).split('-');
  return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : String(iso);
}
function tglRentang(a, b) {
  if (!a) return tglPendek(b);
  if (!b || a === b) return tglPendek(a);
  return tglPendek(a) + ' – ' + tglPendek(b);
}
/** Rentang tanggal yang boleh terlipat di tanda "–" (kolom tabel lebih ramping). */
function tglRngHtml(a, b) {
  if (!a || !b || a === b) return `<span class="nowrap">${esc(tglPendek(a || b))}</span>`;
  return `<span class="tgl-rng"><span class="nowrap">${esc(tglPendek(a))}</span><span class="nowrap">– ${esc(tglPendek(b))}</span></span>`;
}
function waktuRelatif(ts) {
  if (!ts) return '';
  const d = new Date(String(ts).replace(' ', 'T') + '+07:00');
  const s = (Date.now() - d.getTime()) / 1000;
  if (s < 60) return 'baru saja';
  if (s < 3600) return Math.floor(s / 60) + ' menit lalu';
  if (s < 86400) return Math.floor(s / 3600) + ' jam lalu';
  if (s < 86400 * 7) return Math.floor(s / 86400) + ' hari lalu';
  return tglPendek(ts);
}
/** Tanggal hari ini (WIB). Pemformat dibuat sekali & hasil disimpan 30 detik — fungsi ini dipanggil ribuan kali per render. */
const TODAY_MEMO = { at: 0, v: '', fmt: null };
function todayISO() {
  const now = Date.now();
  if (now - TODAY_MEMO.at < 30000 && TODAY_MEMO.v) return TODAY_MEMO.v;
  try {
    if (!TODAY_MEMO.fmt) TODAY_MEMO.fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' });
    TODAY_MEMO.v = TODAY_MEMO.fmt.format(new Date(now));
  } catch (e) { TODAY_MEMO.v = new Date(now + 7 * 3600e3).toISOString().slice(0, 10); }
  TODAY_MEMO.at = now;
  return TODAY_MEMO.v;
}
let NOW_FMT = null;
function nowStr() {
  try {
    NOW_FMT = NOW_FMT || new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
    const p = NOW_FMT.formatToParts(new Date());
    const g = (t) => (p.find(x => x.type === t) || {}).value;
    return `${g('day')}/${g('month')}/${g('year')} ${g('hour')}:${g('minute')}`;
  } catch (e) { return new Date().toLocaleString('id-ID'); }
}
function initials(nama) { return String(nama || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(s => s[0].toUpperCase()).join(''); }
function debounce(fn, ms) { let t; return function (...a) { clearTimeout(t); t = setTimeout(() => fn.apply(this, a), ms || 250); }; }
function uid() { return 'u' + Math.random().toString(36).slice(2, 9); }
function bulanNama(n) { return BULAN_ID[(Number(n) || 1) - 1] || ''; }
function groupSum(arr, keyFn, valFn) {
  const m = {};
  arr.forEach(x => { const k = keyFn(x); m[k] = (m[k] || 0) + (valFn ? valFn(x) : 1); });
  return m;
}
function sumBy(arr, fn) { let t = 0; arr.forEach(x => { t += Number(fn(x)) || 0; }); return t; }
function cmp(a, b) { return a < b ? -1 : a > b ? 1 : 0; }

// ── Hari kerja (sinkron dengan server; libur dari bootstrap) ──────────
let HOLIDAY_SET = null;
function holidaySet() {
  if (!HOLIDAY_SET) { HOLIDAY_SET = {}; (S.boot.libur || []).forEach(l => { if (l.aktif) HOLIDAY_SET[l.tanggal] = l.keterangan; }); }
  return HOLIDAY_SET;
}
function isoAdd(iso, n) {
  const p = iso.split('-').map(Number);
  const d = new Date(Date.UTC(p[0], p[1] - 1, p[2]) + n * 864e5);
  return d.toISOString().slice(0, 10);
}
function isWorkday(iso) {
  const p = iso.split('-').map(Number);
  const dow = new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay();
  return dow !== 0 && dow !== 6 && !holidaySet()[iso];
}
/** Sisa hari kerja dari hari ini sampai tenggat (negatif bila lewat). Hasil di-memo per tanggal. */
let SISA_MEMO = { day: '', hs: null, m: {} };
function sisaHariKerja(deadline) {
  if (!deadline) return null;
  deadline = String(deadline).slice(0, 10);
  const today = todayISO();
  if (SISA_MEMO.day !== today || SISA_MEMO.hs !== HOLIDAY_SET) SISA_MEMO = { day: today, hs: holidaySet(), m: {} };
  if (deadline in SISA_MEMO.m) return SISA_MEMO.m[deadline];
  return (SISA_MEMO.m[deadline] = sisaHariKerjaRaw(deadline, today));
}
function sisaHariKerjaRaw(deadline, t) {
  if (t === deadline) return 0;
  let n = 0, d = t, g = 0;
  if (deadline > t) { while (d < deadline && g < 400) { d = isoAdd(d, 1); if (isWorkday(d)) n++; g++; } return n; }
  while (d > deadline && g < 400) { if (isWorkday(d)) n--; d = isoAdd(d, -1); g++; }
  return n;
}

// ── Indikator proses (bilah tipis di atas) ────────────────────────────
// Muncul hanya bila proses > 200 ms, tidak berkedip saat beberapa permintaan berurutan,
// dan selesai dengan mulus (penuh lalu memudar).
const Busy = {
  n: 0, shown: false, tShow: null, tEnd: null, tOff: null,
  el() { return document.getElementById('loadingLine'); },
  start() {
    this.n++;
    clearTimeout(this.tEnd);
    if (this.shown || this.tShow) return;
    this.tShow = setTimeout(() => {
      this.tShow = null;
      const el = this.el();
      if (!el || !this.n) return;
      clearTimeout(this.tOff);
      el.classList.remove('done');
      void el.offsetWidth;
      el.classList.add('on');
      this.shown = true;
    }, 200);
  },
  done() {
    this.n = Math.max(0, this.n - 1);
    if (this.n) return;
    clearTimeout(this.tEnd);
    this.tEnd = setTimeout(() => {
      if (this.n) return;
      if (this.tShow) { clearTimeout(this.tShow); this.tShow = null; }
      const el = this.el();
      if (!this.shown || !el) return;
      el.classList.add('done');
      this.tOff = setTimeout(() => { el.classList.remove('on', 'done'); this.shown = false; }, 450);
    }, 150);
  }
};
function loading(on) { if (on) Busy.start(); else Busy.done(); }

// ── Pengukur waktu permintaan (buka Console: SPJKU_PERF.table()) ───────
const PERF = [];
window.SPJKU_PERF = {
  log: PERF,
  table() { console.table(PERF.slice(-40)); },
  summary() {
    const m = {};
    PERF.forEach(p => { const x = m[p.action] = m[p.action] || { n: 0, total: 0, server: 0 }; x.n++; x.total += p.ms; x.server += p.server || 0; });
    console.table(Object.keys(m).map(k => ({ aksi: k, n: m[k].n, rata_total_ms: Math.round(m[k].total / m[k].n), rata_server_ms: Math.round(m[k].server / m[k].n) })));
  }
};

/** Aksi baca (aman diulang & digabung). */
const READ_RE = /^(ping|multi|sync|map\.(list|pratinjau)|notif\.(kontakList|pratinjau|riwayat)|sistem\.rahasiaInfo|ai\.(list|model)|v2\.pindai|pub\.(bootstrap|snapshot)|auth\.me|trx\.(list|get|extra|fileData)|batch\.(list|file)|ws\.(users|summary)|sp2d\.history|adm\.(users\.list|roles\.get|master\.get|ang\.list|ta\.list|backup\.list|settings\.get|log\.list|system\.info)|db\.(info|harianList|harianIsi)|riwayat\.list|sistem\.pantau)$/;
function isReadAction(a) { return READ_RE.test(a); }
/** Galat sementara dari layanan Google (layak dicoba ulang otomatis). */
function isTransient(err) {
  if (!err) return false;
  if (err.code === 'NETWORK' || err.code === 'TIMEOUT' || err.code === 'BAD_RESPONSE' || err.code === 'BUSY') return true;
  return (err.code === 'ERROR' || !err.code) && /service|timed out|sementara|internal|too many|terlalu banyak|address unavailable|exceeded|try again|coba lagi/i.test(String(err.message || ''));
}
const INFLIGHT = {};
let WRITE_EPOCH = 0, WRITE_JALAN = 0;
/** Aksi tulis yang memanggil layanan luar / membuat berkas: tidak diulang otomatis saat jaringan putus. */
const SEKALI_RE = /^(auth\.|trx\.bacaAi|dash\.analisis|gap\.analisis|ai\.(uji|kunci|simpan|hapus)|batch\.buatBerkas|adm\.backup\.|adm\.ta\.archive|libur\.sync|notif\.(uji|ulangi)|sistem\.|ang\.exportSheet|sp2d\.(begin|chunk)|adm\.system\.|db\.)/;
function ridBaru() { try { return crypto.randomUUID(); } catch (e) { return uid() + uid() + Date.now().toString(36); } }

function apiUrl() { return String(CONFIG.GAS_URL || '').trim(); }
/** Panaskan server lebih dulu (mis. saat layar login dibuka) — GET ringan tanpa data, maks. 1× per 4 menit per tab. */
function warmUp(scope) {
  try {
    const u = apiUrl();
    if (!u) return;
    const k = 'spjku3_warmup_' + scope, last = Number(sessionStorage.getItem(k) || 0);
    if (Date.now() - last < 240000) return;
    sessionStorage.setItem(k, String(Date.now()));
    fetch(u + (u.indexOf('?') >= 0 ? '&' : '?') + 'w=' + encodeURIComponent(scope), { method: 'GET', mode: 'no-cors', credentials: 'omit' }).catch(() => null);
  } catch (e) { /* abaikan */ }
}
function apiErr(msg, code, extra) { return Object.assign(new Error(msg), { code }, extra || {}); }

/**
 * Panggil backend: api('trx.save', {...}) → Promise(data).
 * POST text/plain (tanpa preflight CORS) berisi {action, token, payload}; respons JSON {ok, data, code, message}.
 * Error ditangani seragam (pesan Bahasa Indonesia); sesi kedaluwarsa → keluar otomatis.
 * opts: {silent, timeout(ms), retry(n) — hanya untuk aksi baca}
 */
function api(action, payload, opts) {
  opts = opts || {};
  payload = Object.assign({ ta: S.ta }, payload || {});
  const read = isReadAction(action);
  if (!read) {
    WRITE_EPOCH++;
    // ID unik: percobaan ulang tidak membuat data ganda. _sync: perubahan terbaru ikut dibalas dalam jawaban yang sama.
    if (!SEKALI_RE.test(action)) { payload._rid = ridBaru(); if (S.token && S.user) payload._sync = Sync.punya(); }
  }
  // Permintaan baca identik yang masih berjalan → menumpang (tidak dikirim dua kali)
  const dk = read ? WRITE_EPOCH + '|' + action + '|' + (S.token || '') + '|' + JSON.stringify(payload) : '';
  if (dk && INFLIGHT[dk]) return INFLIGHT[dk];
  if (!read) WRITE_JALAN++;
  const p = apiSend(action, payload, opts, read);
  if (!read) { const sls = () => { WRITE_JALAN = Math.max(0, WRITE_JALAN - 1); }; p.then(sls, sls); }
  if (dk) { INFLIGHT[dk] = p; const clr = () => { delete INFLIGHT[dk]; }; p.then(clr, clr); }
  return p;
}
function apiSend(action, payload, opts, read) {
  const url = apiUrl();
  if (!url) return Promise.reject(apiErr('Alamat backend (GAS_URL) belum diisi di berkas js/config.js.', 'NO_CONFIG'));
  if (!opts.silent) loading(true);
  const t0 = performance.now();
  let serverMs = 0;
  const BACKOFF = [900, 2500, 5000];
  const amanUlang = read || !!payload._rid;      // simpanan ber-ID aman dikirim ulang
  const tries = opts.retry !== undefined ? opts.retry : (read ? 2 : 3);
  const attempt = (left) => {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    let timedOut = false;
    const ms = opts.timeout || (Number(CONFIG.TIMEOUT_DETIK) || 300) * 1000;
    const timer = setTimeout(() => { timedOut = true; if (ctrl) ctrl.abort(); }, ms);
    return fetch(url, {
      method: 'POST', redirect: 'follow', cache: 'no-store', credentials: 'omit', signal: ctrl ? ctrl.signal : undefined,
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, token: S.token || '', payload })
    }).then(resp => resp.text().then(text => {
      clearTimeout(timer);
      let res;
      try { res = JSON.parse(text); }
      catch (e) {
        throw apiErr(resp.ok ? 'Server mengirim halaman, bukan data JSON. Pastikan Web App di-deploy dengan "Jalankan sebagai: Saya" dan "Siapa yang memiliki akses: Siapa saja", lalu salin URL /exec terbaru ke js/config.js.'
          : 'Server merespons ' + resp.status + '. Periksa URL backend di js/config.js.', 'BAD_RESPONSE');
      }
      serverMs = (res && res.ms) || 0;
      if (res && res.v) S.serverVersion = res.v;
      if (res && res.ok) { if (res.sync) Sync.tumpangan(res.sync); return res.data; }
      throw apiErr((res && res.message) || 'Terjadi kesalahan.', res && res.code, { data: res && res.data });
    }), (e) => {
      clearTimeout(timer);
      if (timedOut) throw apiErr('Server tidak merespons dalam ' + Math.round(ms / 1000) + ' detik. Periksa koneksi lalu coba lagi.', 'TIMEOUT');
      throw apiErr('Tidak dapat terhubung ke server. Periksa koneksi internet. Bila terus berulang, pastikan URL backend di js/config.js benar dan Web App dapat diakses "Siapa saja".', 'NETWORK');
    }).catch(err => {
      // Giliran tulis sibuk → belum ada yang tertulis, aman diulang untuk aksi apa pun
      if (left > 0 && (err.code === 'BUSY' || (amanUlang && isTransient(err))) && !(err.code === 'TIMEOUT' && opts.timeout)) {
        return new Promise(r => setTimeout(r, BACKOFF[Math.min(tries - left, BACKOFF.length - 1)])).then(() => attempt(left - 1));
      }
      throw err;
    });
  };
  const rec = (ok) => { PERF.push({ action: payload && payload.calls ? 'multi[' + payload.calls.map(c => c.action).join(',') + ']' : action, ms: Math.round(performance.now() - t0), server: serverMs, ok }); if (PERF.length > 300) PERF.shift(); };
  return attempt(tries).then(data => { rec(true); if (!opts.silent) loading(false); return data; }, err => {
    rec(false);
    if (!opts.silent) loading(false);
    if (err.code === 'AUTH' && S.token) handleSessionExpired(err.message);
    if (err.code === 'MUST_CHANGE_PW') setTimeout(() => App.openChangePassword(true), 50);
    throw err;
  });
}

/**
 * Beberapa aksi baca dalam SATU permintaan (aksi "multi" di backend v2.1) → [{ok, data, err}].
 * Bila backend masih versi lama, otomatis jatuh ke panggilan terpisah (paralel).
 */
async function apiMulti(calls, opts) {
  opts = opts || {};
  calls = calls.map(c => ({ action: c.action, payload: Object.assign({ ta: S.ta }, c.payload || {}) }));
  if (!S.noMulti && calls.length > 1) {
    try {
      const arr = await api('multi', { calls }, opts);
      if (Array.isArray(arr)) {
        const out = arr.map(r => r && r.ok ? { ok: true, data: r.data } : { ok: false, err: apiErr((r && r.message) || 'Terjadi kesalahan.', r && r.code, { data: r && r.data }) });
        const auth = out.find(o => !o.ok && o.err.code === 'AUTH');
        if (auth && S.token) handleSessionExpired(auth.err.message);
        return out;
      }
    } catch (e) {
      if (e.code === 'NOT_FOUND' || /tidak dikenal/i.test(e.message)) S.noMulti = true;
      else throw e;
    }
  }
  return Promise.all(calls.map(c => api(c.action, c.payload, Object.assign({}, opts, { silent: true })).then(d => ({ ok: true, data: d }), e => ({ ok: false, err: e }))));
}

/** Panggil server dan tampilkan toast error otomatis. */
async function apiT(action, payload, opts) {
  try { return await api(action, payload, opts); }
  catch (e) {
    if (e.code !== 'AUTH' && e.code !== 'MUST_CHANGE_PW' && !(opts && opts.quiet)) toast('danger', (opts && opts.errTitle) || 'Gagal', e.message);
    e.toasted = true;
    throw e;
  }
}

function handleSessionExpired(msg) {
  if (!S.token && !S.user) return;
  toast('warning', 'Sesi berakhir', msg || 'Silakan masuk kembali.');
  kembaliUmum();
}
/** Keluar dari ruang kerja: bersihkan data pengguna, tampilkan kembali data umum. */
async function kembaliUmum() {
  bersihSesi();
  renderAuthArea(); renderNav();
  let ada = false;
  try { ada = await muatLokal(S.ta, ''); } catch (e) { /* muat dari server */ }
  if (ada) renderNav();
  if (ROUTES[S.route] && !ROUTES[S.route].auth) rerender(); else go('dashboard');
  Sync.later(ada ? 800 : 10);
}

/** Lupakan sesi & semua data ruang kerja di perangkat ini, lalu muat kembali data umum. */
function bersihSesi() {
  S.token = null; S.user = null; S.perms = new Set(); S.ws = {}; S.users = null; S.homeLog = null; S.snap = {};
  CAP.ta = {}; CAP.me = ''; CAP.users = ''; RAW.ang = {};
  store.del('token', true); store.del('sess', true);
  try { Local.purgeUser(); AdmCache.clear(); } catch (e) { /* abaikan */ }
}
function hasPerm(k) { return S.perms.has(k); }
function anyPerm(list) { return list.some(k => S.perms.has(k)); }
function isLogged() { return !!S.token && !!S.user; }
function isSA() { return S.user && S.user.role_id === 'SUPER_ADMIN'; }

// ── Toast ──────────────────────────────────────────────────────────────
function toast(type, title, msg, ms, act) {
  const icons = { success: 'bi-check-circle-fill', danger: 'bi-x-octagon-fill', warning: 'bi-exclamation-triangle-fill', info: 'bi-info-circle-fill' };
  const el = document.createElement('div');
  el.className = 'toast-x ' + (type || 'info');
  el.setAttribute('role', type === 'danger' ? 'alert' : 'status');
  el.innerHTML = `<i class="bi ${icons[type] || icons.info} ti"></i><div class="min-w-0"><b>${esc(title)}</b>${msg ? `<span>${esc(msg)}</span>` : ''}</div>
    ${act ? `<button class="btn btn-sm btn-outline tx-act">${esc(act.label)}</button>` : ''}<button class="tx-close" aria-label="Tutup notifikasi"><i class="bi bi-x-lg"></i></button>`;
  const stack = document.getElementById('toastStack');
  stack.prepend(el);
  [...stack.children].slice(3).forEach(x => x.remove());      // paling banyak tiga, yang terbaru di atas
  const close = () => { el.classList.add('out'); setTimeout(() => el.remove(), 200); };
  el.querySelector('.tx-close').onclick = close;
  if (act) el.querySelector('.tx-act').onclick = () => { close(); act.fn(); };
  setTimeout(close, ms || (type === 'danger' ? 7000 : 4200));
}

// ── Modal, konfirmasi, drawer ─────────────────────────────────────────
/**
 * modal({title, icon, body, size, buttons:[{label, cls, icon, onClick(ctrl), close}], static, onShow})
 * → {el, body, hide, setBusy}
 */
function modal(o) {
  const id = uid(), pulang = ingatFokus();
  const wrap = document.createElement('div');
  wrap.innerHTML = `<div class="modal fade" id="${id}" tabindex="-1" aria-labelledby="${id}-t" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable ${o.size ? 'modal-' + o.size : ''}">
      <div class="modal-content">
        <div class="modal-header"><h5 class="modal-title" id="${id}-t">${o.icon ? `<i class="bi ${o.icon} text-primary"></i>` : ''}${esc(o.title || '')}</h5>
          <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Tutup"></button></div>
        <div class="modal-body"></div>
        ${o.buttons && o.buttons.length ? '<div class="modal-footer"></div>' : ''}
      </div></div></div>`;
  const el = wrap.firstElementChild;
  document.getElementById('modalRoot').appendChild(el);
  const body = el.querySelector('.modal-body');
  if (typeof o.body === 'string') body.innerHTML = o.body; else if (o.body) body.appendChild(o.body);
  const bs = window.bootstrap ? new bootstrap.Modal(el, { backdrop: o.static ? 'static' : true, keyboard: !o.static }) : lightOverlay(el, 'modal');
  // Bootstrap mengabaikan hide() selama animasi membuka → tunda sampai modal selesai tampil
  let shown = false, pendingHide = false;
  const ctrl = {
    el, body, hide: () => { if (shown || !window.bootstrap) bs.hide(); else pendingHide = true; },
    setBusy(btnIdx, busy) {
      const b = el.querySelectorAll('.modal-footer .btn')[btnIdx];
      if (!b) return;
      b.disabled = busy;
      if (busy) { b.dataset.html = b.innerHTML; b.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Memproses…'; }
      else if (b.dataset.html) b.innerHTML = b.dataset.html;
    }
  };
  if (o.buttons) {
    const f = el.querySelector('.modal-footer');
    o.buttons.forEach((b, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn ' + (b.cls || 'btn-outline');
      btn.innerHTML = (b.icon ? `<i class="bi ${b.icon}"></i>` : '') + esc(b.label);
      btn.onclick = async () => {
        if (b.close) { ctrl.hide(); return; }
        if (b.onClick) {
          ctrl.setBusy(i, true);
          try { const r = await b.onClick(ctrl); if (r !== false) { /* tetap terbuka bila handler tidak menutup */ } }
          catch (e) { if (e && e.message && !e.toasted) toast('danger', 'Gagal', e.message); }
          finally { ctrl.setBusy(i, false); }
        }
      };
      f.appendChild(btn);
    });
  }
  el.addEventListener('hidden.bs.modal', () => { if (o.onHide) o.onHide(); el.remove(); pulang(); });
  el.addEventListener('shown.bs.modal', () => {
    shown = true;
    if (pendingHide) { bs.hide(); return; }
    const first = el.querySelector('.modal-body input:not([type=hidden]):not([readonly]), .modal-body textarea, .modal-body select');
    if (first && !o.noFocus) first.focus();
    if (o.onShow) o.onShow(ctrl);
  });
  bs.show();
  return ctrl;
}

/** Cadangan sederhana bila Bootstrap JS belum/gagal dimuat dari CDN (modal & drawer tetap berfungsi). */
function lightOverlay(el, kind) {
  let bd = null;
  const api = {
    show() {
      bd = document.createElement('div');
      bd.className = (kind === 'modal' ? 'modal-backdrop' : 'offcanvas-backdrop') + ' fade show';
      document.body.appendChild(bd);
      if (kind === 'modal') el.style.display = 'block';
      el.classList.add('show');
      document.body.classList.add('modal-open');
      bd.onclick = () => { if (kind !== 'modal' || el.querySelector('.modal-dialog')) api.hide(); };
      setTimeout(() => el.dispatchEvent(new Event('shown.bs.' + kind)), 0);
    },
    hide() {
      el.classList.remove('show');
      if (kind === 'modal') el.style.display = 'none';
      if (bd) bd.remove();
      document.body.classList.remove('modal-open');
      el.dispatchEvent(new Event('hidden.bs.' + kind));
    }
  };
  el.addEventListener('click', (e) => { if (e.target.closest('[data-bs-dismiss]') || e.target === el) api.hide(); });
  return api;
}

function confirmDialog(o) {
  return new Promise(resolve => {
    let ok = false;
    const typed = o.typeToConfirm ? `<div class="mt-3"><label class="form-label" for="cfType">Ketik <b class="mono">${esc(o.typeToConfirm)}</b> untuk melanjutkan</label>
      <input class="form-control" id="cfType" autocomplete="off"></div>` : '';
    const reason = o.reason ? `<div class="mt-3"><label class="form-label" for="cfReason">${esc(o.reason)} <span class="req">*</span></label>
      <textarea class="form-control" id="cfReason" rows="2"></textarea></div>` : '';
    const m = modal({
      title: o.title || 'Konfirmasi', icon: o.danger ? 'bi-exclamation-triangle' : 'bi-question-circle', size: o.size,
      body: `<div class="${o.danger ? 'alert-x danger' : ''}">${o.danger ? '<div class="ai"><i class="bi bi-exclamation-lg"></i></div>' : ''}<div>${o.html || esc(o.message || '')}</div></div>${reason}${typed}`,
      buttons: [{ label: 'Batal', close: true }, {
        label: o.confirmText || 'Ya, lanjutkan', cls: o.danger ? 'btn-danger' : 'btn-primary', icon: o.danger ? 'bi-trash3' : 'bi-check2',
        onClick: (c) => {
          if (o.typeToConfirm && c.el.querySelector('#cfType').value.trim() !== o.typeToConfirm) { toast('warning', 'Konfirmasi belum sesuai', 'Ketik ' + o.typeToConfirm + ' persis.'); return; }
          if (o.reason) { const r = c.el.querySelector('#cfReason').value.trim(); if (!r) { toast('warning', 'Alasan wajib diisi'); return; } ok = r; }
          else ok = true;
          if (o.early) resolve(ok);   // lanjutkan seketika (jendela memudar sambil proses berjalan)
          c.hide();
        }
      }],
      onHide: () => resolve(ok)
    });
  });
}

/** Ingat tempat fokus sebelum jendela dibuka, lalu kembalikan setelah ditutup (juga bila barisnya digambar ulang). */
function ingatFokus() {
  const a = document.activeElement; if (!a || a === document.body) return () => {};
  const id = a.id, buka = a.dataset ? a.dataset.buka : '', oc = a.getAttribute('onclick');
  return () => {
    if (document.querySelector('.modal.show')) return;
    const kini = document.activeElement; if (kini && kini !== document.body && document.contains(kini)) return;
    let e = document.contains(a) ? a : id ? document.getElementById(id) : buka ? document.querySelector(`[data-buka="${CSS.escape(buka)}"]`) : oc ? [...document.querySelectorAll('#view [onclick], .topbar [onclick], #sidebar [onclick]')].find(x => x.getAttribute('onclick') === oc) : null;
    if (e) e.focus({ preventScroll: true });
  };
}
/**
 * Panel rincian di tengah layar (laptop) atau selembar penuh dari bawah (HP).
 * o: {title, icon, body, kaki (html tombol bawah), kecil (lebar 540px), nav: {i, n, ke(arah)} → tombol sebelumnya/berikutnya}
 */
function drawer(o) {
  const id = uid(), pulang = ingatFokus();
  const wrap = document.createElement('div');
  wrap.innerHTML = `<div class="modal fade panel-t ${o.kecil ? 'kecil' : ''}" id="${id}" tabindex="-1" aria-labelledby="${id}-t" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable"><div class="modal-content">
      <div class="modal-header"><h5 class="modal-title" id="${id}-t">${o.icon ? `<i class="bi ${o.icon} text-primary" aria-hidden="true"></i>` : ''}<span>${esc(o.title || '')}</span></h5><div class="pt-nav"></div>
        <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Tutup"></button></div>
      <div class="modal-body p-0" tabindex="0" role="region" aria-label="Isi ${attr(o.title || 'rincian')}"></div><div class="modal-footer pt-kaki"></div></div></div></div>`;
  const el = wrap.firstElementChild, body = el.querySelector('.modal-body'), kaki = el.querySelector('.pt-kaki'), nav = el.querySelector('.pt-nav');
  document.getElementById('modalRoot').appendChild(el);
  const bs = window.bootstrap ? new bootstrap.Modal(el) : lightOverlay(el, 'modal');
  let tampil = false, tunda = false;
  const c = {
    el, body,
    hide: () => { if (tampil || !window.bootstrap) bs.hide(); else tunda = true; },
    isi(x) { body.innerHTML = x.body || ''; kaki.innerHTML = x.kaki || ''; kaki.classList.toggle('d-none', !x.kaki); c.arah(x.nav); },
    /** Tombol sebelumnya dan berikutnya: menelusuri daftar tanpa menutup jendela. */
    arah(n) {
      c.nav = n && n.n > 1 ? n : null;
      nav.innerHTML = c.nav ? `<button type="button" class="buka" data-arah="-1" ${n.i <= 0 ? 'disabled' : ''} aria-label="Berkas sebelumnya" title="Sebelumnya (panah kiri)"><i class="bi bi-chevron-left" aria-hidden="true"></i></button><span class="angka">${fmtNum(n.i + 1)} dari ${fmtNum(n.n)}</span><button type="button" class="buka" data-arah="1" ${n.i >= n.n - 1 ? 'disabled' : ''} aria-label="Berkas berikutnya" title="Berikutnya (panah kanan)"><i class="bi bi-chevron-right" aria-hidden="true"></i></button>` : '';
    }
  };
  c.isi(o);
  nav.addEventListener('click', (e) => { const b = e.target.closest('[data-arah]'); if (b && !b.disabled && c.nav) { const a = Number(b.dataset.arah); c.nav.ke(a); const lagi = nav.querySelector(`[data-arah="${a}"]:not(:disabled)`) || nav.querySelector('[data-arah]:not(:disabled)'); if (lagi) lagi.focus(); } });
  el.addEventListener('keydown', (e) => { if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || !c.nav || e.altKey || e.ctrlKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return; const a = e.key === 'ArrowLeft' ? -1 : 1, k = c.nav.i + a; if (k >= 0 && k < c.nav.n) { e.preventDefault(); c.nav.ke(a); } });
  el.addEventListener('shown.bs.modal', () => { tampil = true; if (tunda) bs.hide(); });
  el.addEventListener('hidden.bs.modal', () => { if (o.onHide) o.onHide(); el.remove(); pulang(); });
  bs.show();
  return c;
}
// Jendela bertumpuk (rincian → ubah → konfirmasi): yang baru selalu di atas dan yang lama ikut meredup.
document.addEventListener('show.bs.modal', (e) => {
  const n = document.querySelectorAll('.modal.show').length;
  e.target.style.zIndex = n ? 1055 + n * 10 : '';
  if (n) setTimeout(() => { const b = [...document.querySelectorAll('.modal-backdrop')].pop(); if (b) b.style.zIndex = 1054 + n * 10; }, 0);
});
document.addEventListener('hidden.bs.modal', () => { if (document.querySelector('.modal.show')) document.body.classList.add('modal-open'); });

// ── Keterangan kecil saat simbol disorot, difokus, atau disentuh: <… data-tip="1 akun minus"> ──
const Tip = {
  el: null, dari: null,
  buka(t) {
    if (this.dari === t) return;
    this.tutup(); this.dari = t;
    const d = this.el = document.createElement('div'); d.className = 'tip-app'; d.setAttribute('aria-hidden', 'true'); d.textContent = t.dataset.tip;
    document.body.appendChild(d);
    const r = t.getBoundingClientRect(), w = d.offsetWidth, h = d.offsetHeight, atas = r.top - h - 8;
    d.style.left = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, innerWidth - w - 8)) + 'px';
    d.style.top = (atas > 6 ? atas : r.bottom + 8) + 'px';
  },
  tutup() { if (this.el) this.el.remove(); this.el = this.dari = null; }
};
document.addEventListener('pointerover', (e) => { if (e.pointerType === 'touch') return; const t = e.target.closest && e.target.closest('[data-tip]'); if (t) Tip.buka(t); else if (Tip.el && document.activeElement !== Tip.dari) Tip.tutup(); });
document.addEventListener('focusin', (e) => { const t = e.target.closest && e.target.closest('[data-tip]'); if (t && t === e.target) Tip.buka(t); else Tip.tutup(); });
document.addEventListener('focusout', () => Tip.tutup());
document.addEventListener('pointerup', (e) => { if (e.pointerType !== 'touch') return; const t = e.target.closest && e.target.closest('[data-tip]'); if (t && t !== Tip.dari) Tip.buka(t); else Tip.tutup(); });
document.addEventListener('scroll', () => Tip.tutup(), true);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') Tip.tutup(); }, true);

// ── Unduh, pratinjau, salin ──────────────────────────────────────────
function b64ToBlob(b64, mime) {
  const bin = atob(b64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime || 'application/octet-stream' });
}
function downloadBlob(name, blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
function downloadB64(name, b64, mime) { downloadBlob(name, b64ToBlob(b64, mime)); }

/** Pratinjau berkas di modal (bukan tab baru) dengan tombol Tutup & Unduh. */
function previewFile(f) {
  const blob = b64ToBlob(f.b64, f.mime);
  const url = URL.createObjectURL(blob);
  const isImg = /^image\//.test(f.mime);
  const body = isImg ? `<img src="${url}" alt="${attr(f.name)}" class="img-fluid rounded">` :
    /pdf/.test(f.mime) ? `<iframe class="pdf-frame" src="${url}" title="${attr(f.name)}"></iframe>` :
      `<div class="empty"><i class="bi bi-file-earmark"></i><b>${esc(f.name)}</b>Pratinjau tidak tersedia untuk jenis berkas ini.</div>`;
  modal({
    title: f.name, icon: isImg ? 'bi-image' : 'bi-file-earmark-pdf', size: 'xl', body,
    buttons: [{ label: 'Tutup', close: true }, { label: 'Unduh', cls: 'btn-primary', icon: 'bi-download', onClick: () => downloadBlob(f.name, blob) }],
    onHide: () => setTimeout(() => URL.revokeObjectURL(url), 1000)
  });
}

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); }
  catch (e) {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e2) { /* abaikan */ }
    ta.remove();
  }
  toast('success', 'Disalin', 'Teks disalin ke clipboard.');
}

// ── Pemuat pustaka CDN sesuai kebutuhan (versi dikunci) ──────────────
const LIBS = {};
function loadScript(url) {
  if (LIBS[url]) return LIBS[url];
  LIBS[url] = new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = url; s.async = true;
    s.onload = () => res(); s.onerror = () => { delete LIBS[url]; rej(new Error('Gagal memuat pustaka: ' + url)); };
    document.head.appendChild(s);
  });
  return LIBS[url];
}
async function ensurePdfJs() {
  await loadScript('vendor/pdf.min.js?v=3.11.174');
  const lib = window.pdfjsLib;
  lib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js?v=3.11.174';
  return lib;
}
/** Nama berkas aman untuk unduhan (ASCII, tanpa karakter terlarang). */
function safeFileName(n) { return String(n).replace(/[\u2013\u2014]/g, '-').replace(/[\\/:*?"<>|]/g, '-').replace(/[^\x20-\x7E]/g, '').replace(/\s+/g, ' ').trim(); }
async function ensureXlsx() {
  if (window.XLSX) return window.XLSX;
  // Versi terbaru dari situs resmi SheetJS; bila tidak terjangkau dipakai salinan di repositori
  try { await Promise.race([loadScript('https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js'), new Promise((r, j) => setTimeout(() => j(new Error('lambat')), 4000))]); } catch (e) { /* pakai cadangan */ }
  if (!window.XLSX) await loadScript('vendor/xlsx.full.min.js?v=0.18.5');
  return window.XLSX;
}
function fileToB64(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(',')[1]);
    r.onerror = () => rej(new Error('Gagal membaca berkas.'));
    r.readAsDataURL(file);
  });
}
function fileToArrayBuffer(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = () => rej(new Error('Gagal membaca berkas.'));
    r.readAsArrayBuffer(file);
  });
}

// ── Potongan UI umum ─────────────────────────────────────────────────
function skeleton(kind) {
  if (kind === 'dash') return `<div class="dash" aria-hidden="true"><div class="sk" style="height:250px;border-radius:22px"></div><div class="kpi-grid empat">${'<div class="sk sk-card"></div>'.repeat(4)}</div><div class="sk sk-block"></div></div>`;
  if (kind === 'kpi') return `<div class="kpi-grid mb-3">${'<div class="sk sk-card"></div>'.repeat(4)}</div>`;
  if (kind === 'table') return `<div class="card-x pad">${'<div class="sk sk-line"></div>'.repeat(8)}</div>`;
  return `<div class="kpi-grid mb-3">${'<div class="sk sk-card"></div>'.repeat(4)}</div><div class="sk sk-block mb-3"></div>${'<div class="sk sk-line"></div>'.repeat(6)}`;
}
/** Pemuat di dalam halaman (bukan layar pemuatan awal): pesan + kerangka ringan. */
function inlineLoader(msg, kind) {
  return `<div class="inline-loader" role="status" aria-live="polite"><span class="il-spin" aria-hidden="true"></span><span>${esc(msg || 'Memuat data…')}</span></div>${kind === 'none' ? '' : skeleton(kind)}`;
}
function emptyState(icon, title, sub, action) {
  return `<div class="empty"><i class="bi ${icon || 'bi-inbox'}"></i><b>${esc(title)}</b>${sub ? `<div class="small">${esc(sub)}</div>` : ''}${action || ''}</div>`;
}
function barHtml(p, opts) {
  opts = opts || {};
  const w = p === null || !isFinite(p) ? 0 : Math.max(0, Math.min(100, p));
  const cls = opts.cls !== undefined ? opts.cls : p > 100.0001 ? 'over' : '';
  return `<div class="bar ${opts.thin ? 'thin' : ''} ${cls}" role="progressbar" aria-valuenow="${w.toFixed(0)}" aria-valuemin="0" aria-valuemax="100" aria-label="${opts.label || 'Persentase'}"><span style="width:${w}%"></span></div>`;
}
function barRow(p, opts) { return `<div class="bar-row">${barHtml(p, opts)}<span class="pct">${fmtPct(p)}</span></div>`; }
/** Bilah progres pekerjaan (100% = selesai, hijau) — bukan serapan anggaran. */
function progressBar(p, label) {
  const w = p === null || !isFinite(p) ? 0 : Math.max(0, Math.min(100, p));
  return `<div class="bar thin ${w >= 100 ? 'ok' : ''}" role="progressbar" aria-valuenow="${w.toFixed(0)}" aria-valuemin="0" aria-valuemax="100" aria-label="${attr(label || 'Progres')}"><span style="width:${w}%"></span></div>`;
}
function progressRow(p, label) { return `<div class="bar-row">${progressBar(p, label)}<span class="pct">${fmtPct(p, 0)}</span></div>`; }
const IKON_NADA = { success: 'bi-check-circle-fill', warning: 'bi-exclamation-triangle-fill', due: 'bi-hourglass-split', 'due-h': 'bi-alarm-fill', danger: 'bi-exclamation-octagon-fill',
  violet: 'bi-arrow-repeat', teal: 'bi-file-earmark-text-fill', primary: 'bi-info-circle-fill', neutral: 'bi-dash-circle', tf: 'bi-check2-all', lewat: 'bi-alarm-fill' };
/** Penanda status: selalu ikon + kata. opts.pulse → "Segera Proses!" yang berkedip. */
function badge(tone, text, opts) {
  opts = opts || {};
  const cls = opts.pulse ? 'lewat kedip' : tone;
  return `<span class="badge-s ${cls}" ${opts.title ? `title="${attr(opts.title)}"` : ''}><i class="bi ${opts.icon || IKON_NADA[opts.pulse ? 'lewat' : tone] || 'bi-dot'}" aria-hidden="true"></i>${esc(text)}</span>`;
}
function kpi(o) {
  const tag = o.onclick ? 'button' : 'div';
  return `<${tag} class="kpi ${o.cls || ''} ${o.onclick ? 'clickable' : ''}" ${o.onclick ? `type="button" onclick="${o.onclick}"` : ''} ${o.pressed !== undefined ? `aria-pressed="${!!o.pressed}"` : ''}>
    <span class="k-label"><span class="ellipsis" title="${attr(o.label)}">${esc(o.label)}</span>${o.right || ''}</span>
    <span class="k-val">${o.html !== undefined ? o.html : rpKpi(o.value)}</span>
    ${o.foot ? `<span class="k-foot">${o.foot}</span>` : ''}</${tag}>`;
}
/** Tanda tanya kecil di samping istilah: penjelasan dibuka dengan sentuh, mouse, maupun papan ketik. */
const ISTILAH = {
  pagu: ['Pagu efektif', 'Batas belanja yang berlaku saat ini: pagu usulan revisi bila ada, selain itu pagu definitif.'],
  real: ['Realisasi berjalan', 'Jumlah nilai semua transaksi yang dicatat, termasuk yang belum cair.'],
  sp2d: ['Realisasi SP2D', 'Uang yang sudah cair menurut SAKTI, sampai periode impor terakhir.'],
  sisa: ['Sisa', 'Pagu efektif dikurangi realisasi berjalan. Bila minus, pagu perlu direvisi.'],
  gap: ['GAP', 'Realisasi berjalan dikurangi realisasi SP2D: sudah dibelanjakan tetapi belum cair.'],
  pct: ['Serapan', 'Realisasi berjalan dibagi pagu efektif, dalam persen.'],
  hk: ['HK (hari kerja)', 'Senin sampai Jumat, tidak termasuk hari libur dan cuti bersama.']
};
function istilah(k) { return `<button type="button" class="istilah" aria-label="Arti ${attr(ISTILAH[k][0])}" onclick="event.stopPropagation();App.istilah('${k}',this)"><i class="bi bi-question-circle" aria-hidden="true"></i></button>`; }
App.istilah = function (k, el) {
  document.querySelectorAll('.arti').forEach(e => e.remove());
  const r = el.getBoundingClientRect(), d = document.createElement('div');
  d.className = 'combo-pop arti'; d.setAttribute('role', 'status');
  d.style.cssText = `width:270px;padding:12px 14px;left:${Math.max(8, Math.min(r.left - 120, innerWidth - 278))}px;top:${r.bottom + 6}px`;
  d.innerHTML = `<b>${esc(ISTILAH[k][0])}</b><span class="small text-muted">${esc(ISTILAH[k][1])}</span>`;
  document.body.appendChild(d);
  const tutup = (e) => { if (e.type === 'keydown' && e.key !== 'Escape') return; d.remove(); document.removeEventListener('pointerdown', tutup, true); document.removeEventListener('keydown', tutup, true); window.removeEventListener('scroll', tutup, true); };
  setTimeout(() => { document.addEventListener('pointerdown', tutup, true); document.addEventListener('keydown', tutup, true); window.addEventListener('scroll', tutup, true); }, 0);
};
function chipTim(id, kosong) { const k = M.timKode(id); return `<span class="chip-tim"><span class="sw" style="background:${k ? M.timColor(id) : 'var(--border-input)'}"></span>${esc(k || kosong || 'Belum dipetakan')}</span>`; }
function tagJenis(j) { return `<span class="tag-jenis ${esc(j)}">${esc(j)}</span>`; }
function iconBtn(icon, label, onclick, cls) {
  return `<button class="btn btn-sm btn-ghost ${cls || ''}" onclick="${onclick}" title="${attr(label)}" aria-label="${attr(label)}"><i class="bi ${icon}"></i></button>`;
}
function selectOpts(list, val, opts) {
  opts = opts || {};
  return (opts.empty !== undefined ? `<option value="">${esc(opts.empty)}</option>` : '') +
    list.map(o => `<option value="${attr(o.value)}" ${String(o.value) === String(val) ? 'selected' : ''} ${o.disabled ? 'disabled' : ''}>${esc(o.label)}</option>`).join('');
}

// ── Master dari bootstrap ─────────────────────────────────────────────
/** Palet tim: keluarga dingin & netral. Merah, oranye, kuning, hijau dicadangkan untuk status. */
const WARNA_TIM = ['#0069D9', '#7C3AED', '#0F766E', '#BE185D', '#475569', '#4338CA', '#0E7490', '#7C4A21'];
const WARNA_LAMA = ['#006DB0', '#00ADE5', '#23307A', '#0F766E', '#F59E0B', '#5B21B6', '#DC2626', '#16A34A'];
function warnaTimAman(hex) {
  if (WARNA_LAMA.indexOf(String(hex).toUpperCase()) >= 0) return false;       // bawaan v2.2 → pakai palet baru
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return false;
  const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  if (mx - mn < 40) return true;                                              // abu-abu
  let h = mx === r ? ((g - b) / (mx - mn)) % 6 : mx === g ? (b - r) / (mx - mn) + 2 : (r - g) / (mx - mn) + 4;
  h = (h * 60 + 360) % 360;
  return h >= 165 && h <= 335;                                                // toska–biru–ungu–magenta
}
const M = {
  tim(id) { return (S.boot.tim || []).find(t => t.tim_id === id) || null; },
  timKode(id) { const t = M.tim(id); return t ? t.kode : ''; },
  timColor(id, i) {
    const t = M.tim(id);
    if (!t) return '#7690AB';
    const urut = (S.boot.tim || []).findIndex(x => x.tim_id === id);
    const c = t.warna && warnaTimAman(t.warna) ? t.warna : WARNA_TIM[Math.max(0, urut) % WARNA_TIM.length];
    return document.documentElement.getAttribute('data-theme') === 'dark' ? shade(c, .42) : c;
  },
  pic(id) { return (S.boot.pic || []).find(p => p.pic_id === id) || null; },
  picKode(id) { const p = M.pic(id); return p ? p.kode : ''; },
  timOpts(all) { return (S.boot.tim || []).filter(t => all || t.aktif).map(t => ({ value: t.tim_id, label: t.nama && t.nama !== t.kode ? t.kode + ' · ' + t.nama : t.kode })); },
  picOpts(timId, all) { return (S.boot.pic || []).filter(p => (all || p.aktif) && (!timId || p.tim_id === timId)).map(p => ({ value: p.pic_id, label: p.kode + (p.nama && p.nama !== p.kode ? ' · ' + p.nama : '') })); },
  metode(k) { return (S.boot.metode || []).find(m => m.kode === k) || null; },
  metodeNama(k) { const m = M.metode(k); return m ? m.nama : (k || ''); },
  metodeOpts(kelompok) { return (S.boot.metode || []).filter(m => m.aktif && (!kelompok || m.kelompok === kelompok)).map(m => ({ value: m.kode, label: m.nama })); },
  dokNama(k) { const d = (S.boot.dokumen || []).find(x => x.kode === k); return d ? d.nama : k; },
  wajib(jenis) { return (S.boot.matriks || {})[jenis] || []; },
  jenisNama(k) { const j = (S.boot.jenis || []).find(x => x.kode === k); return j ? j.nama : k; },
  subTag: { KSM: 'Konsumsi (KSM)', KDP: 'Kudapan (KDP)', PL_LAIN: 'PL Lainnya' },
  user(id) { return (S.users || []).find(u => u.id === id) || null; },
  /** Nama PIC Keuangan (akun penginput); cadangan ke username pembuat. */
  picKeuNama(t) { const u = M.user(t.pic_keuangan_id); return u ? u.nama : (t.created_by || ''); }
};
