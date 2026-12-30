/* ── 04 · LOGIN 3 KELOMPOK, SESI, GANTI PASSWORD ─────────────────────── */

const KELOMPOK_UI = [
  { key: 'SUPER_ADMIN', label: 'Super Admin' },
  { key: 'PENGELOLA_KEUANGAN', label: 'Keuangan', ket: 'Bendahara, PPK, Staff PPK, PIC Keuangan' },
  { key: 'PENGELOLA_KEGIATAN', label: 'Kegiatan', ket: 'PIC Kegiatan perwakilan tim' }
];
let LOGIN_NEXT = null, LOGIN_ASAL = null;

/** Tiga angka umum di panel kiri, dari data yang sudah ada di perangkat. Disembunyikan bila belum tersedia. */
function loginAngka() {
  const d = snap();
  if (!d) return '';
  const r = rekapData(d, {}), n = d.trx.length, lk = d.trx.filter(t => t.st_kel === 'LENGKAP' || t.st_perwab !== 'PROSES').length;
  const k = (l, p) => `<div><small>${l}</small><b>${fmtPct(p)}</b>${barHtml(p, { thin: true, label: l, cls: '' })}</div>`;
  return `<div class="lk-angka">${k('Serapan Non Ops', r.pct)}${k('Sudah cair (SP2D)', r.pctCair)}${k('Berkas lengkap', pctOf(lk, n))}</div>`;
}

App.openLogin = function (next) {
  LOGIN_NEXT = next || null;
  LOGIN_ASAL = document.activeElement;
  closeSidebar();
  warmUp('login');   // server sudah hangat saat tombol Masuk ditekan
  const s = S.boot.settings || {};
  const rem = store.get('remember', {});
  let sel = store.get('lastKelompok', rem.kelompok || 'PENGELOLA_KEUANGAN');
  const scr = document.getElementById('loginScreen');
  const besar = s.teks_login_judul && s.teks_login_judul !== 'Selamat Datang di SPJKU DMN' && s.teks_login_judul !== s.app_nama ? s.teks_login_judul : 'Anggaran jelas, berkas tuntas, keputusan cepat.';
  scr.innerHTML = `<div class="login-kotak">
    <section class="login-kiri" aria-label="Tentang aplikasi">
      <div class="lk-merek"><span class="sb-logo">${S.boot.logo ? `<img src="${attr(S.boot.logo)}" alt="">` : '<i class="bi bi-bank2" aria-hidden="true"></i>'}</span>${esc(s.app_nama || 'SPJKU DMN')}</div>
      <div><p class="lk-besar">${esc(besar)}</p><p class="lk-tag">${esc(s.teks_login_tagline || 'Realisasi anggaran, kelengkapan berkas, dan pengajuan dalam satu tempat.')}</p></div>
      ${loginAngka()}
    </section>
    <section class="login-kanan">
      <form id="loginForm" novalidate>
        <h2>Masuk ke ruang kerja</h2>
        <p class="text-muted mb-4">Pakai akun yang dibuat Super Admin.</p>
        <div class="form-label" id="lgKelL">Masuk sebagai</div>
        <div class="seg mb-1" role="radiogroup" aria-labelledby="lgKelL">${KELOMPOK_UI.map(k => `<button type="button" role="radio" data-kel="${k.key}" aria-checked="${k.key === sel}" tabindex="${k.key === sel ? 0 : -1}">${k.label}</button>`).join('')}</div>
        <div class="help mb-3" id="lgKet"></div>
        <div class="mb-3"><label class="form-label" for="lgUser">Username</label>
          <input class="form-control" id="lgUser" autocomplete="username" autocapitalize="none" spellcheck="false" required value="${attr(rem.username || '')}"></div>
        <div class="mb-2"><label class="form-label" for="lgPass">Password</label>
          <div class="pw-wrap"><input type="password" class="form-control" id="lgPass" autocomplete="current-password" required style="padding-right:48px">
            <button type="button" class="btn btn-ghost pw-eye" id="lgEye" aria-label="Tampilkan password" aria-pressed="false"><i class="bi bi-eye" aria-hidden="true"></i></button></div></div>
        <div class="form-check my-3"><input class="form-check-input" type="checkbox" id="lgRemember" ${rem.username ? 'checked' : ''}><label class="form-check-label" for="lgRemember">Ingat username di perangkat ini</label></div>
        <div id="loginAlert" role="alert"></div>
        <button type="submit" class="btn btn-primary btn-lg w-100" id="lgBtn">Masuk</button>
        <button type="button" class="btn btn-outline btn-lg w-100 mt-2" onclick="App.closeLogin()">Lihat dashboard tanpa login</button>
        <p class="help text-center mt-3 mb-0">Lupa password? Minta Super Admin membuat password baru.</p>
      </form>
    </section></div>`;
  scr.classList.remove('hidden');
  document.getElementById('app').inert = true; const lw = document.querySelector('.lewati'); if (lw) lw.inert = true;
  document.body.style.overflow = 'hidden';
  const seg = [...scr.querySelectorAll('.seg button')], u = document.getElementById('lgUser'), p = document.getElementById('lgPass'), btn = document.getElementById('lgBtn'), al = document.getElementById('loginAlert');
  const pilih = (k, fokus) => {
    sel = k;
    seg.forEach(x => { const on = x.dataset.kel === k; x.setAttribute('aria-checked', on); x.tabIndex = on ? 0 : -1; if (on && fokus) x.focus(); });
    document.getElementById('lgKet').textContent = (KELOMPOK_UI.find(x => x.key === k) || {}).ket || 'Pengelola sistem dan data induk';
  };
  pilih(sel);
  seg.forEach((b, i) => {
    b.onclick = () => pilih(b.dataset.kel);
    b.onkeydown = (e) => { const g = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (g) { e.preventDefault(); pilih(seg[(i + g + seg.length) % seg.length].dataset.kel, true); } };
  });
  const eye = document.getElementById('lgEye');
  eye.onclick = () => { const t = p.type === 'password'; p.type = t ? 'text' : 'password'; eye.innerHTML = `<i class="bi ${t ? 'bi-eye-slash' : 'bi-eye'}" aria-hidden="true"></i>`; eye.setAttribute('aria-pressed', t); eye.setAttribute('aria-label', t ? 'Sembunyikan password' : 'Tampilkan password'); p.focus(); };
  const galat = (t) => { al.innerHTML = t ? `<p class="login-galat"><i class="bi bi-exclamation-circle" aria-hidden="true"></i><span>${esc(t)}</span></p>` : ''; };
  document.getElementById('loginForm').onsubmit = async (e) => {
    e.preventDefault();
    if (btn.disabled) return;
    if (!u.value.trim() || !p.value) { galat('Isi username dan password dulu.'); (u.value.trim() ? p : u).focus(); return; }
    galat('');
    btn.disabled = true; btn.innerHTML = '<span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Memeriksa akun…';
    try {
      // Satu permintaan: login sekaligus membawa data ruang kerja → dashboard langsung siap
      const r = await api('auth.login', { kelompok: sel, username: u.value.trim(), password: p.value, ta: S.ta, punya: Object.assign(Sync.punya(), { trx: '', batch: '', batchIsi: '', users: '', me: '' }) });
      store.set('lastKelompok', sel);
      if (document.getElementById('lgRemember').checked) store.set('remember', { kelompok: sel, username: u.value.trim() }); else store.del('remember');
      await onLoggedIn(r);
    } catch (err) {
      galat(err.message);
      btn.disabled = false; btn.textContent = 'Masuk';
      p.select(); p.focus();
    }
  };
  setTimeout(() => { if (matchMedia('(min-width: 768px)').matches) (rem.username ? p : u).focus(); }, 50);
};
document.getElementById('loginScreen').addEventListener('keydown', (e) => { if (e.key === 'Escape') App.closeLogin(); });
App.closeLogin = function () {
  const scr = document.getElementById('loginScreen');
  scr.classList.add('hidden');
  scr.innerHTML = '';
  document.getElementById('app').inert = false; const lw = document.querySelector('.lewati'); if (lw) lw.inert = false;
  document.body.style.overflow = '';
  if (LOGIN_ASAL && document.contains(LOGIN_ASAL)) { try { LOGIN_ASAL.focus({ preventScroll: true }); } catch (e) { /* abaikan */ } }
  if (!isLogged() && ROUTES[S.route] && ROUTES[S.route].auth) go('dashboard');
};

function setSession(r) {
  S.token = r.token || S.token;
  S.user = r.user;
  S.perms = new Set(r.perms || []);
  store.set('token', S.token, true);
  // Disimpan per tab agar muat ulang halaman langsung masuk tanpa menunggu server
  store.set('sess', { user: S.user, perms: [...S.perms] }, true);
}
function landingRoute() { return canRoute('ws-home') ? 'ws-home' : 'dashboard'; }
async function onLoggedIn(r) {
  setSession(r);
  if (r.sync) { terapkanSync(r.sync); Sync.lastAt = Date.now(); }
  App.closeLogin();
  renderAuthArea(); renderNav(); renderTaSelect();
  toast('success', 'Selamat datang, ' + r.user.nama, r.user.nama_peran);
  if (r.mustChangePw) { const ok = await App.openChangePassword(true); if (!isLogged()) return; if (ok) await Sync.run({ force: true }); }
  const next = LOGIN_NEXT && canRoute(LOGIN_NEXT.next) ? LOGIN_NEXT : null;
  LOGIN_NEXT = null;
  go(next ? next.next : landingRoute(), next ? next.params : {});
  if (!r.sync && !r.mustChangePw) Sync.later(10);
  afterAppReady();
}

App.logout = async function () {
  api('auth.logout', {}, { silent: true }).catch(() => null);   // tidak perlu ditunggu
  toast('info', 'Anda sudah keluar', 'Data ruang kerja di perangkat ini sudah dihapus.');
  await kembaliUmum();
};

/** Ganti password (wajib pada login pertama). */
App.openChangePassword = function (wajib) {
  return new Promise(resolve => {
    let done = false;
    modal({
      title: wajib ? 'Ganti password (wajib)' : 'Ganti password', icon: 'bi-key', static: !!wajib,
      body: `${wajib ? '<div class="alert-x info mb-3"><div class="ai"><i class="bi bi-shield-check"></i></div><div><b>Login pertama</b><div class="small">Demi keamanan, ganti password sementara dari Super Admin sebelum melanjutkan.</div></div></div>' : ''}
        <div class="mb-3"><label class="form-label" for="cpOld">Password ${wajib ? 'sementara' : 'lama'} <span class="req">*</span></label><input type="password" class="form-control" id="cpOld" autocomplete="current-password"></div>
        <div class="mb-3"><label class="form-label" for="cpNew">Password baru <span class="req">*</span></label><input type="password" class="form-control" id="cpNew" autocomplete="new-password">
          <div class="help">Minimal 8 karakter, memuat huruf dan angka.</div></div>
        <div><label class="form-label" for="cpNew2">Ulangi password baru <span class="req">*</span></label><input type="password" class="form-control" id="cpNew2" autocomplete="new-password"></div>`,
      buttons: [wajib ? { label: 'Keluar', icon: 'bi-box-arrow-right', onClick: (c) => { c.hide(); App.logout(); } } : { label: 'Batal', close: true },
        { label: 'Simpan password', cls: 'btn-primary', icon: 'bi-check2', onClick: async (c) => {
          const o = c.el.querySelector('#cpOld').value, n = c.el.querySelector('#cpNew').value, n2 = c.el.querySelector('#cpNew2').value;
          if (!o || !n) { toast('warning', 'Lengkapi isian password'); return; }
          if (n !== n2) { toast('warning', 'Konfirmasi password tidak sama'); return; }
          if (n.length < 8 || !/[A-Za-z]/.test(n) || !/\d/.test(n)) { toast('warning', 'Password belum memenuhi syarat', 'Minimal 8 karakter dengan huruf dan angka.'); return; }
          const r = await apiT('auth.changePassword', { lama: o, baru: n });
          setSession({ token: r.token, user: r.user, perms: r.perms || [...S.perms] });
          done = true;
          toast('success', 'Password diperbarui', 'Perangkat lain yang memakai akun ini otomatis keluar.');
          c.hide();
        } }],
      onHide: () => resolve(done)
    });
  });
};
