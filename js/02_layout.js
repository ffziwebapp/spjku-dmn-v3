/* ── 02 · TATA LETAK & PERPINDAHAN HALAMAN (satu halaman, tanpa muat ulang) ── */

const PAGES = {};   // rute → fungsi gambar(params)

const ROUTES = {
  'dashboard': { title: 'Dashboard', sub: 'Keadaan anggaran dan yang perlu dikerjakan hari ini', group: 'Publik', icon: 'bi-grid-1x2' },
  'ang-berjalan': { title: 'Monitoring Anggaran', group: 'Publik', icon: 'bi-graph-up', parent: 'ang' },
  'ang-sp2d': { title: 'Monitoring Anggaran', group: 'Publik', icon: 'bi-bank', parent: 'ang' },
  'ang-gap': { title: 'Monitoring Anggaran', group: 'Publik', icon: 'bi-arrow-left-right', parent: 'ang' },
  'ang-revisi': { title: 'Monitoring Anggaran', group: 'Publik', icon: 'bi-clock-history', parent: 'ang' },
  'ang-ops': { title: 'Monitoring Anggaran', group: 'Publik', icon: 'bi-building-gear', parent: 'ang' },
  'perwab': { title: 'Monitoring Perwab', group: 'Publik', icon: 'bi-clipboard2-check' },
  'ws-home': { title: 'Beranda Kerja', group: 'Ruang Kerja', icon: 'bi-house-door', auth: true },
  'trx-input': { title: 'Input Transaksi', group: 'Ruang Kerja', icon: 'bi-plus-square', auth: true, perm: ['trx.create'] },
  'trx-list': { title: 'Monitoring Perwab', group: 'Publik', icon: 'bi-clipboard2-check', auth: true, perm: ['view.sensitive'], hidden: true },
  'trx-antrian': { title: 'Antrian Kelengkapan', group: 'Ruang Kerja', icon: 'bi-ui-checks', auth: true, perm: ['doc.check'] },
  'aju-ls': { title: 'Pengajuan', group: 'Ruang Kerja', icon: 'bi-send', auth: true, perm: ['batch.ls'], parent: 'aju', tab: 'Pengajuan LS' },
  'aju-bku': { title: 'Pengajuan', group: 'Ruang Kerja', icon: 'bi-journal-text', auth: true, perm: ['batch.bku'], parent: 'aju', tab: 'BKU GUP' },
  'aju-riwayat': { title: 'Pengajuan', group: 'Ruang Kerja', icon: 'bi-clipboard-data', auth: true, perm: ['batch.ls', 'batch.bku', 'perwab.status'], parent: 'aju', tab: 'Monitoring Ajuan' },
  'perwab-status': { title: 'Status SPP / SP2D', group: 'Ruang Kerja', icon: 'bi-patch-check', auth: true, perm: ['perwab.status'] },
  'ws-revisi': { title: 'Revisi Anggaran', group: 'Ruang Kerja', icon: 'bi-arrow-left-right', auth: true, perm: ['budget.revise', 'budget.revise_close'] },
  'trx-kinerja': { title: 'Kinerja PIC Keuangan', group: 'Ruang Kerja', icon: 'bi-person-badge', auth: true, perm: ['trx.edit'] },
  'sp2d-impor': { title: 'Impor SP2D SAKTI', group: 'Ruang Kerja', icon: 'bi-cloud-arrow-up', auth: true, perm: ['sp2d.import'] },
  'libur': { title: 'Hari Libur', group: 'Ruang Kerja', icon: 'bi-calendar2-x', auth: true, perm: ['holiday.manage'] },
  'adm-peta': { title: 'Pemetaan Tim/PIC', group: 'Admin', icon: 'bi-diagram-2', auth: true, perm: ['map.kelola'] },
  'adm-notif': { title: 'Notifikasi WhatsApp', group: 'Admin', icon: 'bi-whatsapp', auth: true, perm: ['notif.kelola'] },
  'adm-ai': { title: 'Penyedia AI', group: 'Admin', icon: 'bi-stars', auth: true, sa: true, baru: true },
  'adm-users': { title: 'Pengguna', group: 'Admin', icon: 'bi-people', auth: true, perm: ['admin.users'] },
  'adm-akses': { title: 'Hak Akses', group: 'Admin', icon: 'bi-shield-lock', auth: true, perm: ['admin.access'] },
  'adm-master': { title: 'Master Data', group: 'Admin', icon: 'bi-database', auth: true, perm: ['admin.master'] },
  'adm-anggaran': { title: 'Kode Anggaran dan Pagu', group: 'Admin', icon: 'bi-diagram-3', auth: true, perm: ['admin.anggaran'] },
  'adm-ta': { title: 'Tahun Anggaran', group: 'Admin', icon: 'bi-calendar-range', auth: true, perm: ['admin.ta'] },
  'adm-migrasi': { title: 'Pindah Data', group: 'Admin', icon: 'bi-box-arrow-in-down', auth: true, perm: ['admin.migrasi'] },
  'adm-pantau': { title: 'Pantau Sistem', group: 'Admin', icon: 'bi-activity', auth: true, sa: true, v32: true },
  'adm-backup': { title: 'Database dan Backup', group: 'Admin', icon: 'bi-hdd-stack', auth: true, perm: ['admin.backup'] },
  'adm-riwayat': { title: 'Riwayat Data', group: 'Admin', icon: 'bi-arrow-counterclockwise', auth: true, perm: ['admin.log'], v32: true },
  'adm-tampilan': { title: 'Tampilan', group: 'Admin', icon: 'bi-palette', auth: true, perm: ['admin.tampilan'] },
  'adm-settings': { title: 'Pengaturan Sistem', group: 'Admin', icon: 'bi-sliders', auth: true, perm: ['admin.settings'] },
  'adm-log': { title: 'Log Aktivitas', group: 'Admin', icon: 'bi-clock-history', auth: true, perm: ['admin.log'] }
};

function canRoute(r) {
  const R = ROUTES[r];
  if (!R) return false;
  if (!R.auth) return true;
  if (!isLogged()) return false;
  if (R.sa && !isSA() || R.baru && !serverBaru() || R.v32 && !server32()) return false;
  return !R.perm || anyPerm(R.perm);
}

function reducedMotion() { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }

/** Perpindahan halaman (satu-satunya jalan). Data sudah ada di perangkat, jadi tidak ada permintaan ke server. */
function go(route, params, opts) {
  opts = opts || {};
  if (route === 'trx-list') { route = 'perwab'; params = trxListParamsToPerwab(params); }
  if (!ROUTES[route]) route = 'dashboard';
  const R = ROUTES[route];
  if (R.auth && !isLogged()) { App.openLogin({ next: route, params }); return; }
  if (!canRoute(route)) { toast('warning', 'Akses ditolak', 'Peran Anda tidak memiliki akses ke halaman ' + R.title + '.'); route = isLogged() ? 'ws-home' : 'dashboard'; }
  if (!opts.noHistory && S.route && S.route !== route) S.history.push({ route: S.route, params: S.params });
  if (S.history.length > 30) S.history.shift();
  closeOverlays();
  const changed = S.route !== route || !!opts.instant;
  if (S.route !== route) S.admShown = null;
  S.route = route;
  S.params = params || {};
  store.set('lastRoute', { route, params: S.params }, true);
  closeSidebar();
  App.tutupFab();
  const run = (mode) => {
    renderPage(mode);
    window.scrollTo({ top: 0 });
    if (changed && !opts.instant) { const v = document.getElementById('view'); try { v.focus({ preventScroll: true }); } catch (e) { /* abaikan */ } umumkan('Halaman ' + ROUTES[S.route].title); }
  };
  if (changed && !opts.instant && document.startViewTransition && !reducedMotion() && document.visibilityState === 'visible') {
    try {
      const root = document.documentElement;
      root.classList.add('vt-on');
      const vt = document.startViewTransition(() => run('vt'));
      const off = () => root.classList.remove('vt-on');
      (vt.finished || Promise.resolve()).then(off, off);
      if (vt.ready) vt.ready.catch(() => null);
      return;
    } catch (e) { document.documentElement.classList.remove('vt-on'); /* jatuh ke animasi biasa */ }
  }
  run(changed && !opts.instant ? 'fade' : 'none');
}
App.go = go;
/** Tutup dialog & panel rincian yang masih terbuka saat berpindah halaman. */
function closeOverlays() {
  try {
    document.querySelectorAll('.modal.show').forEach(m => { const i = bootstrap.Modal.getInstance(m); if (i && !m.querySelector('.spinner-border')) i.hide(); });
    document.querySelectorAll('.panel-t.show').forEach(m => { const i = bootstrap.Modal.getInstance(m); if (i) i.hide(); });
  } catch (e) { /* abaikan */ }
}
App.back = function () { const h = S.history.pop(); if (h) go(h.route, h.params, { noHistory: true }); else go('dashboard'); };

/** Judul & satu baris keterangan di kepala halaman. */
function setJudul(t, sub) {
  const a = document.getElementById('tbTitle'), b = document.getElementById('tbSub');
  if (a) a.textContent = t || '';
  if (b) { b.textContent = sub || ''; b.title = sub || ''; }
  const s = S.boot.settings || {};
  document.title = (t ? t + ' · ' : '') + (s.app_nama || 'SPJKU DMN');
}

/** mode: 'fade' (animasi CSS), 'vt' (View Transition sudah berjalan), 'none' (gambar ulang tanpa animasi). */
function renderPage(mode) {
  destroyCharts();
  const view = document.getElementById('view');
  view.classList.remove('view-enter');
  if (mode === 'fade') { void view.offsetWidth; view.classList.add('view-enter'); }
  const R = ROUTES[S.route];
  document.documentElement.dataset.rute = S.route;
  setJudul(R.title, R.sub || '');
  updateActiveNav();
  try {
    const fn = PAGES[S.route];
    if (!fn) { view.innerHTML = emptyState('bi-cone-striped', 'Halaman belum tersedia'); return; }
    fn(S.params || {});
    const tab = view.querySelector('.subtabs .subtab.active'); if (tab && tab.parentElement.scrollWidth > tab.parentElement.clientWidth) tab.parentElement.scrollLeft = tab.offsetLeft - 40;
  } catch (e) {
    console.error(e);
    view.innerHTML = `<div class="alert-x danger"><div class="ai"><i class="bi bi-bug"></i></div><div><b>Halaman ini gagal ditampilkan.</b><div class="small">${esc(e.message)}. Data Anda tetap aman.</div>
      <button type="button" class="btn btn-sm btn-outline mt-2" onclick="App.rerender()">Coba lagi</button></div></div>`;
  }
}
/** Gambar ulang halaman aktif tanpa animasi; fokus papan ketik tetap di tempatnya. */
function rerender() {
  if (!PAGES[S.route]) return;
  const a = document.activeElement, view = document.getElementById('view');
  const kunci = a && view.contains(a) ? kunciFokus(a) : '';
  renderPage('none');
  if (kunci) { const el = view.querySelector(kunci); if (el && document.activeElement !== el) { try { el.focus({ preventScroll: true }); } catch (e) { /* abaikan */ } } }
}
function kunciFokus(a) {
  if (a.id) return '#' + CSS.escape(a.id);
  for (const k of ['data-fk', 'data-sort', 'data-chk', 'data-page']) if (a.getAttribute(k) !== null) return `[${k}="${CSS.escape(a.getAttribute(k))}"]`;
  const oc = a.getAttribute('onclick');
  return oc ? `[onclick="${CSS.escape(oc)}"]` : '';
}
App.rerender = rerender;
function umumkan(t) { const e = document.getElementById('pengumum'); if (e) { e.textContent = ''; setTimeout(() => { e.textContent = t; }, 30); } }

// ── Sidebar dinamis ───────────────────────────────────────────────────
function navLink(route, label, badgeHtml) {
  if (!canRoute(route) || ROUTES[route].hidden) return '';
  const lbl = label || ROUTES[route].title;
  return `<button type="button" class="sb-link" data-route="${route}" data-parent="${ROUTES[route].parent || ''}" onclick="App.go('${route}')"><i class="bi ${ROUTES[route].icon}" aria-hidden="true"></i><span class="lbl ellipsis">${esc(lbl)}</span>${badgeHtml || ''}</button>`;
}
function renderNav() {
  const nav = document.getElementById('sbNav');
  const d = S.snap[S.ta];
  const telat = d ? d.trx.filter(isLateT).length : 0;
  let h = `<div class="sb-section"><span class="lbl">Publik</span></div>
    ${navLink('dashboard')}${navLink('ang-berjalan', 'Monitoring Anggaran')}
    ${navLink('perwab', 'Monitoring Perwab', telat ? `<span class="sb-badge" aria-label="${telat} berkas lewat tenggat">${telat > 999 ? '999+' : telat}</span>` : '')}`;
  if (isLogged()) {
    const aju = ['aju-ls', 'aju-bku', 'aju-riwayat'].filter(canRoute)[0];
    h += `<div class="sb-section"><span class="lbl">Ruang Kerja</span></div>${navLink('ws-home')}${navLink('trx-input')}${navLink('trx-antrian')}
      ${aju ? navLink(aju, 'Pengajuan') : ''}${['perwab-status', 'ws-revisi', 'trx-kinerja', 'sp2d-impor', 'libur'].map(r => navLink(r)).join('')}`;
    const adm = Object.keys(ROUTES).filter(r => r.indexOf('adm-') === 0 && canRoute(r));
    if (adm.length) {
      const buka = store.get('sbAdmin', true);
      h += `<button type="button" class="sb-section" aria-expanded="${buka}" onclick="App.lipatAdmin()"><span class="lbl">Admin</span><i class="bi bi-chevron-down chev" aria-hidden="true"></i></button><div id="sbAdmin" ${buka ? '' : 'hidden'}>${adm.map(r => navLink(r)).join('')}</div>`;
    }
  }
  h += `<button type="button" class="sb-link only-mobile" onclick="App.toggleTheme()"><i class="bi bi-circle-half" aria-hidden="true"></i><span class="lbl">Ganti terang atau gelap</span></button>`;
  if (nav.dataset.isi !== h) { nav.innerHTML = h; nav.dataset.isi = h; }
  renderTarget(d);
  updateActiveNav();
  renderAksiCepat();
  renderBottomNav();
}
App.lipatAdmin = function () {
  const on = !store.get('sbAdmin', true);
  store.set('sbAdmin', on);
  const b = document.querySelector('#sbNav button.sb-section'), a = document.getElementById('sbAdmin');
  if (b) b.setAttribute('aria-expanded', on);
  if (a) a.hidden = !on;
};
/** Kartu kecil target triwulan di kaki sidebar. */
function renderTarget(d) {
  const el = document.getElementById('sbTarget');
  if (!el) return;
  if (!d) { el.innerHTML = ''; return; }
  const r = rekapData(d, {}), t = targetTriwulan();
  el.innerHTML = `<div class="sb-target"><div class="st-r"><span>Target triwulan ${t.romawi}</span><span>${t.target}%</span></div>${barHtml(r.pct, { thin: true, label: 'Serapan Non Ops' })}<small>Serapan Non Ops ${fmtPct(r.pct)}</small></div>`;
}
function updateActiveNav() {
  const R = ROUTES[S.route] || {};
  document.querySelectorAll('#sbNav .sb-link').forEach(b => {
    const on = b.dataset.route === S.route || (b.dataset.parent && b.dataset.parent === R.parent);
    b.classList.toggle('active', !!on);
    if (on) { b.setAttribute('aria-current', 'page'); const n = document.getElementById('sbNav'), r = b.getBoundingClientRect(), k = n.getBoundingClientRect(); if (r.height && (r.bottom > k.bottom || r.top < k.top)) n.scrollTop += r.bottom > k.bottom ? r.bottom - k.bottom + 40 : r.top - k.top - 40; } else b.removeAttribute('aria-current');
  });
  document.querySelectorAll('#bottomNav button[data-k]').forEach(b => {
    const k = b.dataset.k;
    const on = (k === 'dashboard' && S.route === 'dashboard') || (k === 'ang' && R.parent === 'ang') || (k === 'perwab' && S.route === 'perwab');
    b.classList.toggle('active', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
}

/** Aksi cepat: satu kelompok ringkas di kanan kepala halaman. */
function renderAksiCepat() {
  const el = document.getElementById('aksiCepat');
  if (!el) return;
  if (!isLogged()) { el.innerHTML = `<button type="button" class="btn btn-primary tb-masuk" onclick="App.openLogin()"><i class="bi bi-box-arrow-in-right" aria-hidden="true"></i>Masuk</button>`; return; }
  const aju = ['aju-ls', 'aju-bku', 'aju-riwayat'].filter(canRoute)[0];
  const ik = (nama, icon, fn) => `<button type="button" class="ik" data-nama="${attr(nama)}" aria-label="${attr(nama)}" onclick="${fn}"><i class="bi ${icon}" aria-hidden="true"></i></button>`;
  el.innerHTML = `<div class="aksi" role="group" aria-label="Aksi cepat">${canRoute('trx-input') ? `<button type="button" class="utama" onclick="App.go('trx-input')"><i class="bi bi-plus-lg" aria-hidden="true"></i>Input</button>` : ''}
    ${canRoute('trx-antrian') ? ik('Antrian Kelengkapan', 'bi-ui-checks', "App.go('trx-antrian')") : ''}${aju ? ik('Pengajuan', 'bi-send', `App.go('${aju}')`) : ''}${ik('Laporan', 'bi-download', 'App.menuLaporan()')}</div>`;
}

function renderBottomNav() {
  const tb = (k, icon, label, fn) => `<button type="button" data-k="${k}" onclick="${fn}"><i class="bi ${icon}" aria-hidden="true"></i>${label}</button>`;
  const log = isLogged();
  document.getElementById('bottomNav').innerHTML = tb('dashboard', 'bi-grid-1x2', 'Dashboard', "App.go('dashboard')") + tb('ang', 'bi-graph-up', 'Anggaran', "App.go('ang-berjalan')") +
    (log ? `<button type="button" class="tambah" id="fabBtn" aria-label="Tambah atau unduh" aria-haspopup="menu" aria-expanded="false" onclick="App.fab()"><i class="bi bi-plus-lg" aria-hidden="true"></i></button>` : '') +
    tb('perwab', 'bi-clipboard2-check', 'Perwab', "App.go('perwab')") + (log ? tb('menu', 'bi-list', 'Menu', 'App.openSidebar()') : tb('masuk', 'bi-box-arrow-in-right', 'Masuk', 'App.openLogin()'));
  updateActiveNav();
}
/** Tombol + di tengah menu bawah (HP): empat baris 44px. */
App.fab = function () {
  if (document.querySelector('.fab-menu')) { App.tutupFab(); return; }
  const boleh = canRoute('trx-input');
  const rd = document.createElement('div'); rd.className = 'fab-redup'; rd.onclick = App.tutupFab;
  const m = document.createElement('div'); m.className = 'fab-menu'; m.setAttribute('role', 'menu');
  const b = (icon, label, fn) => `<button type="button" role="menuitem" onclick="App.tutupFab();${fn}"><i class="bi ${icon}" aria-hidden="true"></i>${label}</button>`;
  m.innerHTML = (boleh ? b('bi-camera', 'Foto kuitansi', "App.go('trx-input',{pintu:'foto'})") + b('bi-file-earmark-pdf', 'PDF Digika', "App.go('trx-input',{pintu:'pdf'})") + b('bi-pencil', 'Isi manual', "App.go('trx-input',{pintu:'manual'})") + '<hr>' : '') +
    b('bi-download', 'Laporan', 'App.menuLaporan()');
  document.body.append(rd, m);
  document.getElementById('fabBtn').setAttribute('aria-expanded', 'true');
  m.addEventListener('keydown', e => {
    const list = [...m.querySelectorAll('button')], i = list.indexOf(document.activeElement);
    if (e.key === 'Escape') { App.tutupFab(); document.getElementById('fabBtn').focus(); }
    if (e.key === 'ArrowDown') { e.preventDefault(); list[(i + 1) % list.length].focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); list[(i - 1 + list.length) % list.length].focus(); }
  });
  m.querySelector('button').focus({ preventScroll: true });
};
App.tutupFab = function () { document.querySelectorAll('.fab-menu,.fab-redup').forEach(e => e.remove()); const b = document.getElementById('fabBtn'); if (b) b.setAttribute('aria-expanded', 'false'); };

App.openSidebar = function () { document.getElementById('sidebar').classList.add('show'); document.getElementById('sidebarBackdrop').classList.add('show'); const p = document.getElementById('sbPin'); if (p) { p.innerHTML = '<i class="bi bi-x-lg" aria-hidden="true"></i>'; p.setAttribute('aria-label', 'Tutup menu'); p.focus({ preventScroll: true }); } };
function isDesktop() { try { return matchMedia('(min-width: 768px)').matches; } catch (e) { return true; } }
function closeSidebar() { document.getElementById('sidebar').classList.remove('show', 'peek'); document.getElementById('sidebarBackdrop').classList.remove('show'); }
/** Nyala (232px) atau Mati (rel 68px). Pilihan diingat di perangkat. */
function applySidebarMini(on) {
  document.documentElement.classList.toggle('sb-mini', !!on);
  const b = document.getElementById('btnMenu'), p = document.getElementById('sbPin');
  if (b) { b.innerHTML = `<i class="bi ${on ? 'bi-layout-sidebar-inset' : 'bi-layout-sidebar'}" aria-hidden="true"></i>`; b.setAttribute('aria-label', on ? 'Buka sidebar' : 'Ciutkan sidebar'); b.setAttribute('aria-pressed', !on); }
  if (p && isDesktop()) { p.innerHTML = '<i class="bi bi-pin-angle" aria-hidden="true"></i>'; p.setAttribute('aria-label', 'Kunci sidebar tetap terbuka'); }
}
function sidebarAwal() { let kecil = false; try { kecil = matchMedia('(max-width: 1199.98px)').matches; } catch (e) { /* abaikan */ } return store.get('sbMini', kecil); }
App.toggleSidebar = function () {
  if (!isDesktop()) { App.openSidebar(); return; }
  const on = !document.documentElement.classList.contains('sb-mini');
  store.set('sbMini', on);
  document.getElementById('sidebar').classList.remove('peek');
  applySidebarMini(on);
  setTimeout(() => Object.keys(S.charts).forEach(k => { try { S.charts[k].resize(); } catch (e) { /* abaikan */ } }), 260);
};
/** Rel disorot: buka setelah 100 ms, tutup 250 ms setelah ditinggalkan. Fokus papan ketik juga membuka, Esc menutup. */
function bindSidebarHover() {
  const sb = document.getElementById('sidebar'), panel = document.getElementById('sbPanel');
  let t = null;
  const mini = () => isDesktop() && document.documentElement.classList.contains('sb-mini');
  const buka = (ms) => { clearTimeout(t); t = setTimeout(() => { if (mini()) sb.classList.add('peek'); }, ms); };
  const tutup = (ms) => { clearTimeout(t); t = setTimeout(() => { if (!sb.contains(document.activeElement) || !document.activeElement.matches(':focus-visible')) sb.classList.remove('peek'); }, ms); };
  panel.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') buka(100); });
  panel.addEventListener('pointerleave', () => tutup(250));
  sb.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) buka(0); });
  sb.addEventListener('focusout', e => { if (!sb.contains(e.relatedTarget)) tutup(0); });
  sb.addEventListener('keydown', e => { if (e.key === 'Escape') { clearTimeout(t); sb.classList.remove('peek'); if (!isDesktop()) closeSidebar(); document.getElementById('btnMenu').focus(); } });
  document.getElementById('sbPin').onclick = () => { if (!isDesktop()) { closeSidebar(); return; } store.set('sbMini', false); sb.classList.remove('peek'); applySidebarMini(false); };
}

// ── Pengguna ──────────────────────────────────────────────────────────
function renderAuthArea() {
  const el = document.getElementById('authArea');
  renderAksiCepat();
  if (!isLogged()) {
    el.innerHTML = `<button type="button" class="sb-link" onclick="App.openLogin()"><i class="bi bi-box-arrow-in-right" aria-hidden="true"></i><span class="lbl">Masuk</span></button>`;
    return;
  }
  const u = S.user, kd = store.get('kedip', true);
  el.innerHTML = `<div class="dropup">
    <button type="button" class="user-chip" data-bs-toggle="dropdown" aria-expanded="false" aria-label="Menu pengguna, ${attr(u.nama)}">
      <span class="av" aria-hidden="true">${esc(initials(u.nama))}</span><span class="meta"><b class="ellipsis">${esc(u.nama)}</b><small class="ellipsis">${esc(u.nama_peran)}${u.tim_kode ? ' · ' + esc(u.tim_kode) : ''}</small></span></button>
    <ul class="dropdown-menu">
      <li><button type="button" class="dropdown-item" onclick="App.go('ws-home')"><i class="bi bi-house-door" aria-hidden="true"></i>Beranda Kerja</button></li>
      <li><button type="button" class="dropdown-item" onclick="App.openChangePassword()"><i class="bi bi-key" aria-hidden="true"></i>Ganti password</button></li>
      <li><button type="button" class="dropdown-item" role="switch" aria-checked="${kd}" onclick="App.toggleKedip()"><i class="bi ${kd ? 'bi-toggle-on' : 'bi-toggle-off'}" aria-hidden="true"></i>Kedip penanda</button></li>
      ${App.bisaPasang && App.bisaPasang() ? `<li><button type="button" class="dropdown-item" onclick="App.pasangAplikasi()"><i class="bi bi-phone" aria-hidden="true"></i>Pasang di perangkat</button></li>` : ''}
      <li><hr class="dropdown-divider"></li>
      <li><button type="button" class="dropdown-item" onclick="App.logout()"><i class="bi bi-box-arrow-right" aria-hidden="true"></i>Keluar</button></li>
    </ul></div>`;
}
App.toggleKedip = function () {
  const on = !store.get('kedip', true);
  store.set('kedip', on);
  document.documentElement.classList.toggle('tanpa-kedip', !on);
  renderAuthArea();
  toast('info', on ? 'Kedip penanda dinyalakan' : 'Kedip penanda dimatikan', 'Pilihan ini diingat di perangkat ini.');
};

function renderTaSelect() {
  const sel = document.getElementById('taSelect');
  const list = (S.boot.ta || []).filter(t => t.status !== 'DISIAPKAN' || isSA());
  if (!list.some(t => Number(t.tahun) === S.ta)) list.push({ tahun: S.ta, status: 'AKTIF' });
  sel.innerHTML = list.sort((a, b) => b.tahun - a.tahun).map(t => `<option value="${t.tahun}" ${Number(t.tahun) === S.ta ? 'selected' : ''}>${t.tahun}${t.status === 'DISIAPKAN' ? ' (disiapkan)' : ''}</option>`).join('');
}
/** Ganti tahun: satu permintaan, satu gambar ulang (PRD E4). */
App.gantiTa = function (ta) {
  S.ta = Number(ta); S.taChosen = true;
  document.getElementById('taSelect').value = String(S.ta);
  rerender();                       // langsung tampil bila sudah pernah dibuka
  Sync.run({ label: 'Memuat data TA ' + S.ta + '…', show: !S.snap[S.ta] }).then(() => { renderNav(); rerender(); });
};

function bindShell() {
  document.getElementById('btnMenu').onclick = App.toggleSidebar;
  bindSidebarHover();
  try { matchMedia('(max-width: 1199.98px)').addEventListener('change', () => applySidebarMini(sidebarAwal())); } catch (e) { /* abaikan */ }
  document.getElementById('sidebarBackdrop').onclick = closeSidebar;
  document.getElementById('btnTheme').onclick = App.toggleTheme;
  document.getElementById('taSelect').onchange = (e) => App.gantiTa(e.target.value);
  const gs = document.getElementById('globalSearch');
  gs.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const q = gs.value.trim();
    if (!q) return;
    if (/^\d{4}[.\s]/.test(q) && /[A-Z]{3}/i.test(q)) go('ang-berjalan', { q });
    else go('perwab', { q });
    document.getElementById('tbSearch').classList.remove('open');
  });
  document.getElementById('btnSearchMobile').onclick = () => {
    const box = document.getElementById('tbSearch');
    box.classList.toggle('open');
    if (box.classList.contains('open')) gs.focus();
  };
  gs.addEventListener('blur', () => setTimeout(() => document.getElementById('tbSearch').classList.remove('open'), 150));
  try {
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (!store.get('theme', null)) { applyTheme(currentTheme(), true); rerender(); } });
  } catch (e) { /* abaikan */ }
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && !/input|textarea|select/i.test(document.activeElement.tagName)) { e.preventDefault(); gs.focus(); }
  });
}

/** Judul halaman masuk ke kepala tetap di atas; yang dikembalikan hanya baris tombol halaman (dan tab bila serumpun). */
function pageHead(o) {
  const R = ROUTES[S.route] || {};
  const polos = (h) => { const d = document.createElement('div'); d.innerHTML = h || ''; return d.textContent.trim(); };
  setJudul(o.title || R.title, polos(o.sub));
  const tab = R.parent === 'aju' ? subTabHtml(['aju-ls', 'aju-bku', 'aju-riwayat'].filter(canRoute).map(r => [r, ROUTES[r].tab])) : '';
  return `${tab}${o.actions ? `<div class="page-actions">${o.actions}</div>` : ''}`;
}
function subTabHtml(list) {
  return `<nav class="subtabs" aria-label="Bagian halaman">${list.map(t => `<button type="button" class="subtab ${t[0] === S.route ? 'active' : ''}" ${t[0] === S.route ? 'aria-current="page"' : ''} data-fk="tab-${t[0]}" onclick="App.go('${t[0]}')">${esc(t[1])}</button>`).join('')}</nav>`;
}
