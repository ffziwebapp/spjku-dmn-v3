/* ── 99 · LAYAR PEMUATAN & INISIALISASI ─────────────────────────────── */

/**
 * Layar pemuatan awal: HANYA persentase (tanpa daftar status), bergerak mulus dengan requestAnimationFrame.
 * Persentase merayap pelan selama menunggu server sehingga tidak pernah tampak macet, lalu menuju 100% saat data siap.
 * Dipakai hanya saat pertama kali membuka aplikasi di perangkat ini; berikutnya aplikasi langsung tampil dari data lokal.
 */
const Progress = {
  v: 0, target: 0, t0: 0, raf: 0, done: false, onDone: null, run: false,
  start() {
    if (this.run) return;
    this.run = true; this.t0 = performance.now(); this.target = 4;
    this.tick = this.tick.bind(this);
    this.raf = requestAnimationFrame(this.tick);
  },
  to(p) { this.target = Math.max(this.target, Math.min(96, p)); },
  tick(now) {
    const el = document.getElementById('bootPct'), bar = document.getElementById('bootBar');
    if (!el || !bar) { this.run = false; return; }
    if (!this.done) {
      const t = (now - this.t0) / 1000;
      this.target = Math.max(this.target, Math.min(92, 92 * (1 - Math.exp(-t / 7))));
    }
    this.v += (this.target - this.v) * (this.done ? 0.2 : 0.07);
    if (this.done && this.target - this.v < 0.5) this.v = this.target;
    const shown = Math.min(100, Math.floor(this.v));
    if (el.__v !== shown) { el.textContent = shown + '%'; el.__v = shown; el.setAttribute('aria-valuenow', shown); }
    bar.style.transform = 'scaleX(' + (this.v / 100).toFixed(4) + ')';
    if (!this.prog) this.prog = document.getElementById('bootProg');
    if (this.prog) this.prog.style.setProperty('--p', this.v.toFixed(2));
    if (this.done && this.v >= 100) {
      this.run = false;
      const cb = this.onDone; this.onDone = null;
      setTimeout(() => { if (cb) cb(); }, 140);
      return;
    }
    this.raf = requestAnimationFrame(this.tick);
  },
  finish(cb) {
    this.done = true; this.target = 100; this.onDone = cb;
    if (!this.run) { this.v = 100; if (cb) cb(); }
  },
  stop() { cancelAnimationFrame(this.raf); this.run = false; }
};

/** Gagal total di layar pemuatan: tampilkan pesan & tombol coba lagi. */
const Boot = {
  fail(title, msg, hint) {
    Progress.stop();
    document.documentElement.classList.remove('warm');
    const box = document.getElementById('bootError');
    const splash = document.getElementById('bootSplash');
    if (splash) splash.classList.add('has-error');
    if (!box) return;
    box.innerHTML = `<div class="be-title"><i class="bi bi-wifi-off"></i> ${esc(title)}</div><div class="be-msg">${esc(msg || '')}</div>
      ${hint ? `<div class="be-hint">${hint}</div>` : ''}
      <div class="d-flex gap-2 justify-content-center flex-wrap mt-3"><button class="btn btn-primary" onclick="location.reload()"><i class="bi bi-arrow-clockwise"></i> Coba lagi</button></div>`;
  }
};

function reloadBtn(cls) {
  return `<button class="btn ${cls || 'btn-primary'} mt-3" onclick="location.reload()"><i class="bi bi-arrow-clockwise"></i> Muat ulang</button>`;
}

/** Layar petunjuk bila aplikasi belum di-setup (database belum dibuat di Apps Script). */
function showSetupScreen(err) {
  document.getElementById('sbNav').innerHTML = '';
  document.getElementById('bottomNav').innerHTML = '';
  setJudul('Penyiapan', 'Server belum disiapkan');
  document.getElementById('view').innerHTML = `<div class="setup-card card-x pad">
    <div class="d-flex gap-3 align-items-start"><div class="kpi-ic"><i class="bi bi-tools"></i></div><div class="min-w-0">
      <h1 class="h4 fw-800 mb-1">Backend belum disiapkan</h1>
      <p class="text-muted mb-3">Frontend sudah terhubung ke Apps Script, tetapi database dan folder Drive belum dibuat. Pemilik skrip menjalankan penyiapan sekali dari editor Apps Script.</p></div></div>
    <ol class="setup-steps">
      <li>Buka proyek di <b>script.google.com</b>.</li>
      <li>Pilih fungsi <span class="mono">setup</span> pada daftar fungsi, lalu klik <b>▶ Jalankan</b> dan berikan izin.</li>
      <li>Salin <b>password sementara Super Admin</b> dari <i>Log eksekusi</i>.</li>
      <li>Muat ulang halaman ini, lalu masuk sebagai <span class="mono">superadmin</span>.</li></ol>
    ${err ? `<details class="small mt-3"><summary class="text-muted">Detail teknis</summary><pre class="code-box mt-2">${esc(err)}</pre></details>` : ''}
    ${reloadBtn()}</div>`;
}

/** Layar petunjuk bila js/config.js belum berisi URL backend. */
function showConfigScreen() {
  document.getElementById('sbNav').innerHTML = '';
  document.getElementById('bottomNav').innerHTML = '';
  setJudul('Penyiapan', 'Alamat server belum diisi');
  document.getElementById('view').innerHTML = `<div class="setup-card card-x pad">
    <div class="d-flex gap-3 align-items-start"><div class="kpi-ic"><i class="bi bi-plug"></i></div><div class="min-w-0">
      <h1 class="h4 fw-800 mb-1">Alamat backend belum diisi</h1>
      <p class="text-muted mb-3">Frontend ini membutuhkan URL Web App Google Apps Script (berakhiran <span class="mono">/exec</span>).</p></div></div>
    <ol class="setup-steps">
      <li>Di editor Apps Script: <b>Terapkan → Deployment baru → Aplikasi web</b>, <i>Jalankan sebagai: Saya</i>, <i>Akses: Siapa saja</i>. Salin URL <span class="mono">/exec</span>.</li>
      <li>Buka berkas <span class="mono">js/config.js</span> di folder frontend, isi <span class="mono">GAS_URL: 'https://script.google.com/macros/s/…/exec'</span>, lalu simpan.</li>
      <li>Kirim ulang ke GitHub (<span class="mono">git add .</span> → <span class="mono">git commit</span> → <span class="mono">git push</span>), tunggu 1–2 menit, lalu muat ulang halaman ini.</li></ol>
    ${reloadBtn()}</div>`;
}

/** Pertama kali di perangkat: ambil nama & logo instansi lewat permintaan kecil (paralel dengan data utama). */
function fetchBrandEarly() {
  try {
    const u = apiUrl();
    if (!u) return;
    fetch(u + (u.indexOf('?') >= 0 ? '&' : '?') + 'brand=1', { method: 'GET', credentials: 'omit' })
      .then(r => r.json()).then(j => { if (j && j.ok && j.data && !window.__SPJKU_READY__) applySplashBrand(j.data); }).catch(() => null);
  } catch (e) { /* abaikan */ }
}
function applySplashBrand(b) {
  const nm = document.getElementById('bootName'), sb = document.getElementById('bootSub'), box = document.getElementById('bootLogo');
  if (nm && b.nama) nm.textContent = b.nama;
  if (sb && b.sub) sb.textContent = b.sub;
  if (box && b.logo && /^data:image\//.test(b.logo) && !box.querySelector('img')) {
    const im = new Image(); im.alt = ''; im.onload = () => { box.innerHTML = ''; box.appendChild(im); box.className = 'logo-ring has-img'; }; im.src = b.logo;
  }
  cacheLogo(b.logo);
}

function hideSplash(instant) {
  window.__SPJKU_READY__ = true;
  const s = document.getElementById('bootSplash');
  if (!s) return;
  if (instant) { s.remove(); return; }
  s.classList.add('out');
  setTimeout(() => s.remove(), 400);
}

// Kesalahan tak tertangani → toast (kecuali sudah ditampilkan oleh apiT).
window.addEventListener('unhandledrejection', (e) => {
  const r = e.reason;
  if (r && (r.toasted || r.code === 'AUTH' || r.code === 'MUST_CHANGE_PW')) { e.preventDefault(); return; }
  if (r && r.message) { toast('danger', 'Terjadi kesalahan', r.message); e.preventDefault(); }
});
window.addEventListener('error', (e) => { if (e && e.message) console.error('[SPJKU]', e.message); });

/** Halaman pertama setelah aplikasi siap (rute terakhir di tab ini bila masih boleh dibuka). */
function goInitial() {
  const buka = new URLSearchParams(location.search).get('buka');
  if (buka) { try { history.replaceState(null, '', location.pathname); } catch (e) { /* abaikan */ } }
  if (buka && ROUTES[buka]) { go(buka, {}, { noHistory: true, instant: true }); if (S.route) return; go('dashboard', {}, { noHistory: true, instant: true }); return; }
  const last = store.get('lastRoute', null, true);
  const R = last && ROUTES[last.route];
  if (R && (!R.auth || canRoute(last.route))) go(last.route, last.params || {}, { noHistory: true, instant: true });
  else go('dashboard', {}, { noHistory: true, instant: true });
}

/** Terapkan pengaturan, tema, dan identitas setelah bootstrap tersedia. */
function applyBootUi() {
  applyTheme(currentTheme());
  applyBranding();
  applyFavicon();
  renderTaSelect();
}

async function initApp() {
  try {
    applyTheme(currentTheme());
    bindShell();
    applySidebarMini(sidebarAwal());
    if (!apiUrl()) { applyBrandColors(); showConfigScreen(); hideSplash(); return; }

    const tok = store.get('token', null, true), sess = tok ? store.get('sess', null, true) : null, masuk = !!(tok && sess && sess.user);
    if (!masuk) Local.purgeUser();   // tab tanpa sesi: jangan simpan data ruang kerja di perangkat
    const lokal = await Local.get('boot');
    let ada = false;
    if (lokal) {
      applyBoot(lokal.data.isi); CAP.boot = lokal.data.cap;
      if (masuk) setSession({ token: tok, user: sess.user, perms: sess.perms || [] });
      ada = await muatLokal(S.ta, masuk ? sess.user.id : '').catch(() => false);
    } else if (masuk) setSession({ token: tok, user: sess.user, perms: sess.perms || [] });

    if (ada) {
      S.dataAt = store.get('dataAt', '');
      // ── Mulai seketika dari data di perangkat; server diperiksa di latar ──
      const periksa = Sync.run({ quiet: true });
      applyBootUi(); renderAuthArea(); renderNav();
      S.tanpaAnim = true; goInitial(); hideSplash(true); setTimeout(() => { S.tanpaAnim = false; }, 800);
      periksa.then(() => afterAppReady());
      return;
    }

    // ── Pertama kali di perangkat ini: layar persentase, satu permintaan ─────
    document.documentElement.classList.remove('warm');
    Progress.start();
    let hasLogo = false;
    try { hasLogo = !!localStorage.getItem('spjku3_logo'); } catch (e) { /* abaikan */ }
    if (!hasLogo) fetchBrandEarly();
    S.ta = 0;                         // biarkan server memilih tahun anggaran aktif
    const ambil = () => api('sync', { ta: '', punya: Sync.punya() }, { silent: true, timeout: 120000 });
    let r;
    try {
      try { r = await ambil(); }
      catch (e) { if (e.code !== 'AUTH') throw e; bersihSesi(); r = await ambil(); }      // sesi lama sudah berakhir → data umum
    } catch (e) {
      S.ta = new Date().getFullYear();
      if (e.code === 'SETUP') { S.boot = { settings: {}, setupNeeded: true }; applyBrandColors(); showSetupScreen(e.message); Progress.finish(() => hideSplash()); return; }
      Boot.fail('Tidak dapat memuat aplikasi', e.message, /NETWORK|BAD_RESPONSE|TIMEOUT/.test(e.code)
        ? 'Periksa: (1) koneksi internet, (2) alamat <b>GAS_URL</b> di <b>js/config.js</b>, (3) akses Web App diatur ke <b>Siapa saja</b>.' : '');
      return;
    }
    Progress.to(88);
    S.ta = Number(r.ta);
    terapkanSync(r);
    if (r.boot) applySplashBrand({ nama: S.boot.settings.app_nama, sub: S.boot.settings.app_subjudul, logo: S.boot.logo });
    Sync.lastAt = Date.now();         // sudah terbaru: berpindah halaman tidak perlu memeriksa server lagi
    applyBootUi(); renderAuthArea(); renderNav();
    goInitial();
    Progress.finish(() => { hideSplash(); afterAppReady(); });
  } catch (e) {
    console.error(e);
    hideSplash();
    document.getElementById('view').innerHTML = `<div class="alert-x danger"><div class="ai"><i class="bi bi-bug"></i></div><div><b>Aplikasi gagal dimulai.</b><div class="small">${esc(e.message)}</div>
      ${reloadBtn('btn-sm btn-outline')}</div></div>`;
  }
}

/** Setelah aplikasi tampil: hal yang bisa menunggu dikerjakan saat senggang. */
function afterAppReady() {
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 1200));
  if (isLogged()) {
    idle(() => { ensureXlsx().catch(() => null); }, { timeout: 6000 });
    setTimeout(() => idle(() => { try { Prefetch.admin(); } catch (e) { /* abaikan */ } }, { timeout: 6000 }), 2500);
  }
}

/** Bootstrap & Chart.js dimuat paralel: gambar ulang grafik bila datang belakangan. */
function onLibReady() {
  if (window.Chart && S.chartWait) { S.chartWait = false; if (ROUTES[S.route]) rerender(); }
}
document.addEventListener('spjku:lib', onLibReady);
window.addEventListener('load', onLibReady);

// ── Pasang di perangkat (PWA) ─────────────────────────────────────────
// Service worker hanya menyimpan berkas tampilan; data dari server tidak pernah disimpan olehnya.
let TAWARAN_PASANG = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); TAWARAN_PASANG = e; renderAuthArea(); });
window.addEventListener('appinstalled', () => { TAWARAN_PASANG = null; renderAuthArea(); toast('success', 'Aplikasi terpasang', 'Buka lewat ikon SPJKU DMN di perangkat ini.'); });
function terpasang() { try { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) { return false; } }
function perangkatApple() { return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
App.bisaPasang = function () { return !terpasang() && (!!TAWARAN_PASANG || perangkatApple()); };
App.pasangAplikasi = async function () {
  if (TAWARAN_PASANG) { TAWARAN_PASANG.prompt(); await TAWARAN_PASANG.userChoice.catch(() => null); TAWARAN_PASANG = null; renderAuthArea(); return; }
  modal({ title: 'Pasang di iPhone atau iPad', icon: 'bi-phone', body: '<ol class="mb-0"><li>Buka alamat ini di <b>Safari</b>.</li><li>Tekan tombol <b>Bagikan</b> <i class="bi bi-box-arrow-up"></i> di bawah layar.</li><li>Pilih <b>Tambahkan ke Layar Utama</b>, lalu <b>Tambah</b>.</li></ol>', buttons: [{ label: 'Mengerti', cls: 'btn-primary', close: true }] });
};
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').then(reg => {
      reg.addEventListener('updatefound', () => {
        const w = reg.installing;
        if (w) w.addEventListener('statechange', () => {
          if (w.state === 'installed' && navigator.serviceWorker.controller) toast('info', 'Versi baru siap', 'Muat ulang untuk memakainya.', 12000, { label: 'Muat ulang', fn: () => { w.postMessage('GANTI'); location.reload(); } });
        });
      });
    }).catch(() => null);
  });
}

// Skrip dimuat dengan `defer`: DOM sudah siap saat berkas ini dijalankan.
(function start() {
  // Semua modul harus termuat (bila ada berkas js/ yang 404, penjaga di index.html menampilkan petunjuk struktur folder)
  const ok = typeof api === 'function' && typeof applyTheme === 'function' && typeof go === 'function' && typeof loadSnapshot === 'function' && typeof rekapData === 'function' &&
    typeof renderDashboard === 'function' && typeof renderPerwab === 'function' && typeof App.printReport === 'function';
  if (!ok) { console.error('[SPJKU] Modul aplikasi tidak lengkap — periksa folder js/ di repository.'); return; }
  window.__SPJKU_JS_OK__ = true;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initApp);
  else initApp();
})();
