/* ══════════════════════════════════════════════════════════════════════
 * SPJKU DMN v3 · Service worker: menyimpan BERKAS TAMPILAN saja.
 * Data anggaran dan transaksi (alamat Google Apps Script) tidak pernah lewat
 * sini dan tidak pernah disimpan. Naikkan VERSI setiap kali berkas diubah.
 * ══════════════════════════════════════════════════════════════════════ */
const VERSI = 'spjku3-3.2.1-4';
const HALAMAN = ['00_core', '01_ui', '02_layout', '03_data', '04_login', '05_parsers', '06_rekap', '10_dashboard', '11_anggaran', '12_perwab', '13_laporan', '20_ws_home', '21_trx_form', '22_trx_input', '23_trx_list', '24_pengajuan', '25_revisi', '26_sp2d_libur', '27_kinerja', '30_admin', '31_admin_anggaran', '32_admin_sistem', '33_admin_v3', '34_admin_ai', '35_admin_pantau', '99_init'];
const INTI = ['./index.html', './css/style.css', './vendor/huruf.css', './vendor/bootstrap.min.css', './vendor/bootstrap-icons.min.css', './vendor/bootstrap.bundle.min.js', './vendor/chart.umd.js', './manifest.json', './ikon/ikon-192.png']
  .concat(HALAMAN.map(n => './js/' + n + '.js'))
  .concat(['bootstrap-icons', 'plus-jakarta-sans-latin-400-normal', 'plus-jakarta-sans-latin-500-normal', 'plus-jakarta-sans-latin-600-normal', 'plus-jakarta-sans-latin-700-normal', 'plus-jakarta-sans-latin-800-normal'].map(n => './vendor/fonts/' + n + '.woff2'));

self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSI).then(c => Promise.all(INTI.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => null))))); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.indexOf('spjku3-') === 0 && k !== VERSI).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', (e) => { if (e.data === 'GANTI') self.skipWaiting(); });

self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || u.href.indexOf(new URL('./', self.registration.scope).href) !== 0) return;   // server GAS & situs lain: langsung ke jaringan
  if (r.mode === 'navigate') {       // halaman: jaringan dulu agar versi baru langsung terpakai, cadangan dari simpanan saat offline
    e.respondWith(fetch(r).then(j => { if (j.ok) { const s = j.clone(); caches.open(VERSI).then(c => c.put('./index.html', s)); } return j; }).catch(() => caches.match('./index.html', { ignoreSearch: true })));
    return;
  }
  if (/\/js\/config\.js$/.test(u.pathname)) { e.respondWith(fetch(r).then(j => { const s = j.clone(); if (j.ok) caches.open(VERSI).then(c => c.put(r, s)); return j; }).catch(() => caches.match(r))); return; }
  e.respondWith(caches.open(VERSI).then(c => c.match(r).then(ada => {        // berkas lain: simpanan dulu, disegarkan di latar
    const baru = fetch(r).then(j => { if (j.ok) c.put(r, j.clone()); return j; });
    if (ada) { baru.catch(() => null); return ada; }
    return baru.catch(() => c.match(r, { ignoreSearch: true }).then(x => x || Response.error()));
  })));
});
