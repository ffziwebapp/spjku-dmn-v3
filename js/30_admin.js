/* ── 30 · ADMIN: pengguna, hak akses, master data ─────────────────────── */

/**
 * Cache data menu admin (memori + perangkat): menu dibuka SEKETIKA dari data terakhir,
 * lalu diperiksa ke server di latar dan digambar ulang hanya bila ada perubahan.
 */
const AdmCache = {
  mem: {},
  key(action, payload) { return action + '|' + S.ta + '|' + JSON.stringify(payload || {}); },
  async get(k) {
    if (this.mem[k]) return this.mem[k];
    const v = uidKey() ? await Local.get('adm:' + uidKey() + ':' + k) : null;
    if (v) this.mem[k] = { data: v.data, json: JSON.stringify(v.data), at: 0, ep: -1 };
    return this.mem[k] || null;
  },
  set(k, data) {
    const json = JSON.stringify(data);
    this.mem[k] = { data, json, at: Date.now(), ep: WRITE_EPOCH };
    if (uidKey() && json.length < 3e6) Local.later('adm:' + uidKey() + ':' + k, data);
  },
  clear() { this.mem = {}; }
};
const ADM_LABEL = { 'sistem.pantau': 'Memeriksa semua layanan…', 'db.info': 'Memuat keadaan database…', 'db.harianList': 'Memuat daftar cadangan…', 'adm.users.list': 'Memuat data pengguna…', 'adm.roles.get': 'Memuat hak akses…', 'adm.master.get': 'Memuat master data…', 'adm.ang.list': 'Memuat kode anggaran & pagu…',
  'adm.ta.list': 'Memuat tahun anggaran…', 'adm.backup.list': 'Memuat daftar backup…', 'adm.settings.get': 'Memuat pengaturan…', 'adm.log.list': 'Memuat log aktivitas…', 'map.list': 'Memuat pemetaan…', 'notif.kontakList': 'Memuat kontak…' };
async function withAdmin(action, payload, render) {
  const view = document.getElementById('view');
  const route = S.route;
  const k = AdmCache.key(action, payload);
  const c = await AdmCache.get(k);
  if (S.route !== route) return;
  // Setelah menyimpan di halaman yang sama: biarkan tampilan sekarang, tunggu data baru (tanpa kedip data lama)
  const keep = c && c.ep !== WRITE_EPOCH && S.admShown === route;
  if (c && !keep) { S.viewTouched = false; render(c.data); S.admShown = route; }
  else if (!c) view.innerHTML = inlineLoader(ADM_LABEL[action] || 'Memuat data…', 'table');
  // Masih segar (≤ 20 dtk & tidak ada penulisan sejak itu) → tidak perlu ke server
  if (c && c.ep === WRITE_EPOCH && Date.now() - c.at < 20000) return;
  try {
    const r = await api(action, payload || {}, { silent: !!c && !keep });
    const json = JSON.stringify(r);
    const changed = !c || c.json !== json || keep;
    AdmCache.set(k, r);
    if (S.route !== route) return;
    // Jangan menimpa isian yang sedang diketik pengguna
    if (changed && !(c && S.viewTouched && !keep)) { S.viewTouched = false; render(r); S.admShown = route; }
  } catch (e) {
    if (S.route !== route) return;
    if (c) SyncPill.fail(e.message);
    else view.innerHTML = `<div class="alert-x danger"><div class="ai"><i class="bi bi-exclamation-triangle" aria-hidden="true"></i></div><div><b>Gagal memuat data</b><div class="small">${esc(e.message)}</div><button type="button" class="btn btn-sm btn-outline mt-2" onclick="App.rerender()"><i class="bi bi-arrow-clockwise" aria-hidden="true"></i> Coba lagi</button></div></div>`;
  }
}
// Tandai bila pengguna mulai mengisi/mengubah sesuatu di halaman (agar pembaruan latar tidak menimpa isian)
['input', 'change'].forEach(ev => document.addEventListener(ev, (e) => { if (e.target && e.target.closest && e.target.closest('#view')) S.viewTouched = true; }, true));
/** Ambil data menu admin di waktu senggang (satu permintaan) agar pindah menu admin instan. */
const Prefetch = {
  done: false,
  async admin() {
    if (this.done || !isLogged()) return;
    const map = [['adm-users', 'adm.users.list'], ['adm-akses', 'adm.roles.get'], ['adm-master', 'adm.master.get'], ['adm-anggaran', 'adm.ang.list'], ['adm-settings', 'adm.settings.get'], ['adm-ta', 'adm.ta.list'], ['adm-peta', 'map.list'], ['adm-notif', 'notif.kontakList']]
      .filter(m => canRoute(m[0]));
    if (!map.length) return;
    this.done = true;
    const res = await apiMulti(map.map(m => ({ action: m[1] })), { silent: true }).catch(() => null);
    if (!res) { this.done = false; return; }
    res.forEach((r, i) => { if (r.ok) AdmCache.set(AdmCache.key(map[i][1], {}), r.data); });
  }
};
function admHead(title, sub, actions) { return pageHead({ title, sub, actions }); }

// ═════ Pengguna ═════
PAGES['adm-users'] = () => withAdmin('adm.users.list', {}, renderUsers);
function renderUsers(r) {
  S.state.users = r;
  const roles = indexByKey(r.roles, 'role_id');
  document.getElementById('view').innerHTML = admHead('Pengguna', 'Akun terkunci 15 menit setelah 5 kali salah password',
    `<button type="button" class="btn btn-primary" onclick="App.userEdit()"><i class="bi bi-person-plus" aria-hidden="true"></i> Tambah pengguna</button>`) + `
    <div class="kpi-grid mb-3">${Object.keys(S.boot.kelompok).map(k => kpi({ label: S.boot.kelompok[k], html: fmtNum(r.users.filter(u => u.aktif && (roles[u.role_id] || {}).kelompok_login === k).length), foot: 'akun aktif' })).join('')}
      ${kpi({ label: 'Terkunci / nonaktif', html: fmtNum(r.users.filter(u => u.terkunci || !u.aktif).length) })}</div>
    <div class="card-x"><div id="tblUsers"></div></div>`;
  Tbl.render('tblUsers', {
    rows: r.users, pageSize: 50, emptyText: 'Belum ada pengguna',
    cols: [
      { key: 'nama', label: 'Pengguna', render: u => `<div class="d-flex gap-2 align-items-center"><span class="av" style="width:34px;height:34px;border-radius:50%;background:var(--gradient-soft);color:#fff;display:grid;place-items:center;font-weight:800;font-size:.78rem;flex:none">${esc(initials(u.nama))}</span><div><b>${esc(u.nama)}</b><div class="cell-sub">${esc(u.username)}${u.nip ? ' · ' + esc(u.nip) : ''}</div></div></div>` },
      { key: 'role_id', label: 'Peran', render: u => `${esc((roles[u.role_id] || {}).nama_peran || u.role_id)}<div class="cell-sub">${esc(S.boot.kelompok[(roles[u.role_id] || {}).kelompok_login] || '')}</div>` },
      { key: 'tim_id', label: 'Tim', render: u => u.tim_id ? chipTim(u.tim_id) : '' },
      { key: 'email', label: 'Email', render: u => `<span class="small">${esc(u.email || '')}</span>` },
      { key: 'aktif', label: 'Status', render: u => `<div class="d-flex flex-column gap-1 align-items-start">${u.aktif ? badge('success', 'Aktif') : badge('neutral', 'Nonaktif')}${u.terkunci ? badge('danger', 'Terkunci', { icon: 'bi-lock' }) : ''}${u.wajib_ganti_pw ? badge('warning', 'Wajib ganti password') : ''}</div>` },
      { key: 'login_terakhir', label: 'Login terakhir', render: u => `<span class="small">${esc(u.login_terakhir ? waktuRelatif(u.login_terakhir) : 'belum pernah')}</span>` },
      { key: '_a', label: '', noSort: true, render: u => `<div class="d-flex gap-1">${iconBtn('bi-pencil', 'Ubah ' + u.nama, `App.userEdit('${u.id}')`)}${iconBtn('bi-key', 'Buat password baru untuk ' + u.nama, `App.userReset('${u.id}')`)}${u.terkunci ? iconBtn('bi-unlock', 'Buka kunci ' + u.nama, `App.userUnlock('${u.id}')`) : ''}</div>` }
    ]
  });
}
function indexByKey(arr, k) { const m = {}; (arr || []).forEach(x => { m[x[k]] = x; }); return m; }
function showTempPw(user, pw) {
  modal({
    title: 'Password sementara', icon: 'bi-key',
    body: `<div class="alert-x info mb-3"><div class="ai"><i class="bi bi-shield-lock" aria-hidden="true"></i></div><div class="small">Sampaikan langsung ke <b>${esc(user)}</b>. Password ini hanya tampil sekali dan harus diganti saat pertama masuk.</div></div>
      <div class="input-group"><input class="form-control mono fw-bold" style="font-size:1.1rem" value="${attr(pw)}" readonly id="tmpPw" aria-label="Password sementara"><button type="button" class="btn btn-outline" onclick="copyText(document.getElementById('tmpPw').value)"><i class="bi bi-clipboard" aria-hidden="true"></i> Salin</button></div>`,
    buttons: [{ label: 'Selesai', cls: 'btn-primary', close: true }]
  });
}
App.userEdit = function (id) {
  const r = S.state.users;
  const u = id ? r.users.find(x => x.id === id) : { aktif: true, role_id: 'PIC_KEUANGAN' };
  const groups = Object.keys(S.boot.kelompok);
  modal({
    title: id ? 'Ubah pengguna' : 'Tambah pengguna', icon: 'bi-person-gear', size: 'lg',
    body: `<div class="row g-3">
      <div class="col-md-6"><label class="form-label" for="uU">Username <span class="req">*</span></label><input class="form-control" id="uU" value="${attr(u.username || '')}" placeholder="Misalnya bendahara.sdmo"><div class="help">Huruf kecil, angka, titik, atau tanda minus.</div></div>
      <div class="col-md-6"><label class="form-label" for="uN">Nama lengkap <span class="req">*</span></label><input class="form-control" id="uN" value="${attr(u.nama || '')}"></div>
      <div class="col-md-6"><label class="form-label" for="uNip">NIP</label><input class="form-control" id="uNip" value="${attr(u.nip || '')}"></div>
      <div class="col-md-6"><label class="form-label" for="uE">Email</label><input type="email" class="form-control" id="uE" value="${attr(u.email || '')}"><div class="help">Dipakai untuk membagikan BKU di Google Sheet.</div></div>
      <div class="col-md-6"><label class="form-label" for="uR">Peran <span class="req">*</span></label><select class="form-select" id="uR" onchange="document.getElementById('uTimWrap').classList.toggle('d-none', !/KEGIATAN/.test(this.selectedOptions[0].dataset.k))">
        ${groups.map(g => `<optgroup label="${attr(S.boot.kelompok[g])}">${r.roles.filter(x => x.kelompok_login === g).map(x => `<option value="${attr(x.role_id)}" data-k="${g}" ${x.role_id === u.role_id ? 'selected' : ''}>${esc(x.nama_peran)}</option>`).join('')}</optgroup>`).join('')}</select></div>
      <div class="col-md-6 ${(r.roles.find(x => x.role_id === u.role_id) || {}).kelompok_login === 'PENGELOLA_KEGIATAN' ? '' : 'd-none'}" id="uTimWrap"><label class="form-label" for="uT">Tim <span class="req">*</span></label><select class="form-select" id="uT">${selectOpts(M.timOpts(), u.tim_id || '', { empty: 'Pilih tim' })}</select></div>
      ${id ? '' : `<div class="col-md-6"><label class="form-label" for="uP">Password awal</label><input class="form-control" id="uP" placeholder="Kosongkan supaya dibuat otomatis"></div>`}
      <div class="col-12"><div class="form-check form-switch"><input class="form-check-input" type="checkbox" id="uA" ${u.aktif ? 'checked' : ''}><label class="form-check-label" for="uA">Akun aktif</label></div></div></div>`,
    buttons: [{ label: 'Batal', close: true }, { label: 'Simpan', cls: 'btn-primary', icon: 'bi-check2', onClick: async (c) => {
      const g = (x) => (c.el.querySelector('#' + x) || {}).value;
      const user = { id: id || undefined, username: g('uU'), nama: g('uN'), nip: g('uNip'), email: g('uE'), role_id: g('uR'), tim_id: g('uT') || '', aktif: c.el.querySelector('#uA').checked, password: g('uP') || undefined };
      const res = await apiT('adm.users.save', { user });
      c.hide(); toast('success', 'Pengguna disimpan', res.user.username);
      if (res.tempPassword) showTempPw(res.user.username, res.tempPassword);
      rerender();
    } }]
  });
};
App.userReset = async function (id) {
  const u = S.state.users.users.find(x => x.id === id);
  if (!(await confirmDialog({ title: 'Buat password baru untuk ' + u.nama + '?', message: 'Password lamanya tidak bisa dipakai lagi, dan akun yang terkunci ikut dibuka.', confirmText: 'Buat password baru' }))) return;
  const r = await apiT('adm.users.resetPw', { id });
  showTempPw(u.username, r.tempPassword);
  rerender();
};
App.userUnlock = async function (id) { await apiT('adm.users.unlock', { id }); toast('success', 'Akun dibuka'); rerender(); };

// ═════ Hak Akses ═════
PAGES['adm-akses'] = () => withAdmin('adm.roles.get', {}, renderAkses);
function renderAkses(r) {
  S.state.akses = { roles: r.roles.map(x => Object.assign({}, x)), matrix: JSON.parse(JSON.stringify(r.matrix)), perms: r.permissions };
  drawAkses();
}
function drawAkses() {
  const a = S.state.akses;
  const groups = [...new Set(a.perms.map(p => p.grup))];
  document.getElementById('view').innerHTML = admHead('Hak Akses', 'Centang yang boleh dilakukan tiap peran. Super Admin selalu punya semuanya',
    `<button type="button" class="btn btn-outline" onclick="App.roleAdd()"><i class="bi bi-plus-lg" aria-hidden="true"></i> Tambah peran</button><button type="button" class="btn btn-primary" onclick="App.aksesSave()"><i class="bi bi-check2" aria-hidden="true"></i> Simpan hak akses</button>`) + `
    <div class="card-x"><div class="tbl-wrap max-h"><table class="tbl matrix compact">
      <thead><tr><th class="sticky-1" style="min-width:280px">Hak akses</th>${a.roles.map(r => `<th style="min-width:110px"><div>${esc(r.nama_peran)}</div><div class="cell-sub text-none" style="text-transform:none">${esc(S.boot.kelompok[r.kelompok_login] || '')}</div></th>`).join('')}</tr></thead>
      <tbody>${groups.map(g => `<tr><td class="sticky-1 fw-bold" colspan="${a.roles.length + 1}" style="background:var(--surface-2)">${esc(g)}</td></tr>` + a.perms.filter(p => p.grup === g).map(p => `<tr><td class="sticky-1"><div class="small fw-semibold">${esc(p.label)}</div></td>
        ${a.roles.map(r => `<td><input type="checkbox" class="form-check-input" ${r.role_id === 'SUPER_ADMIN' ? 'checked disabled' : ((a.matrix[r.role_id] || []).indexOf(p.key) >= 0 ? 'checked' : '')} onchange="App.aksesToggle('${r.role_id}','${p.key}',this.checked)" aria-label="${attr(r.nama_peran + ', ' + p.label)}"></td>`).join('')}</tr>`).join('')).join('')}</tbody></table></div></div>
    <div class="help mt-2">PIC Kegiatan tetap hanya bisa menyentuh kode Non Ops timnya, dan kode Ops hanya bisa direvisi Super Admin.</div>`;
}
App.aksesToggle = function (role, key, on) {
  const m = S.state.akses.matrix;
  m[role] = (m[role] || []).filter(k => k !== key);
  if (on) m[role].push(key);
};
App.roleAdd = function () {
  modal({
    title: 'Tambah peran', icon: 'bi-person-badge',
    body: `<div class="mb-3"><label class="form-label" for="rId">Kode peran <span class="req">*</span></label><input class="form-control mono" id="rId" placeholder="Misalnya VERIFIKATOR"></div>
      <div class="mb-3"><label class="form-label" for="rN">Nama peran <span class="req">*</span></label><input class="form-control" id="rN"></div>
      <div class="mb-3"><label class="form-label" for="rK">Kelompok login</label><select class="form-select" id="rK">${selectOpts(Object.keys(S.boot.kelompok).map(k => ({ value: k, label: S.boot.kelompok[k] })), 'PENGELOLA_KEUANGAN')}</select></div>
      <div><label class="form-label" for="rD">Keterangan</label><input class="form-control" id="rD"></div>`,
    buttons: [{ label: 'Batal', close: true }, { label: 'Tambah', cls: 'btn-primary', onClick: (c) => {
      const id = c.el.querySelector('#rId').value.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_');
      if (!id || !c.el.querySelector('#rN').value.trim()) { toast('warning', 'Isi kode dan nama peran'); return; }
      S.state.akses.roles.push({ role_id: id, nama_peran: c.el.querySelector('#rN').value.trim(), kelompok_login: c.el.querySelector('#rK').value, deskripsi: c.el.querySelector('#rD').value, sistem: false });
      S.state.akses.matrix[id] = ['view.public', 'view.sensitive'];
      c.hide(); drawAkses();
    } }]
  });
};
App.aksesSave = async function () {
  const a = S.state.akses;
  const r = await apiT('adm.roles.save', { roles: a.roles, matrix: a.matrix });
  toast('success', 'Hak akses disimpan');
  renderAkses(r);
};

// ═════ Master Data ═════
PAGES['adm-master'] = () => withAdmin('adm.master.get', {}, renderMaster);
function renderMaster(r) {
  S.state.master = S.state.master || { tab: 'TIM' };
  S.state.masterData = JSON.parse(JSON.stringify(r));
  drawMaster();
}
const MASTER_TABS = [['TIM', 'Tim dan PIC', 'bi-people'], ['JENIS_PENGELUARAN', 'Jenis Pengeluaran', 'bi-tags'], ['DOKUMEN', 'Dokumen', 'bi-file-earmark'],
  ['MATRIKS_KELENGKAPAN', 'Matriks Kelengkapan', 'bi-grid-3x3'], ['METODE_PERWAB', 'Metode Perwab', 'bi-signpost'], ['TEMPLATE', 'Template Uraian', 'bi-chat-square-text']];
function drawMaster() {
  const tab = S.state.master.tab, D = S.state.masterData;
  let body = '';
  const inpCell = (tbl, i, k, type, extra) => `<input ${type === 'color' ? 'type="color" class="form-control form-control-color"' : `type="${type || 'text'}" class="form-control form-control-sm"`} value="${attr(type === 'color' && !warnaTimAman(D[tbl][i][k]) ? WARNA_TIM[i % WARNA_TIM.length] : D[tbl][i][k] === undefined ? '' : D[tbl][i][k])}" aria-label="${({ kode: 'Kode', nama: 'Nama', warna: 'Warna', urutan: 'Urutan', pola_no_register: 'Pola' })[k] || k} ${attr(D[tbl][i].kode || 'baru')}" onchange="App.mSet('${tbl}',${i},'${k}',this.${type === 'checkbox' ? 'checked' : 'value'})" ${extra || ''}>`;
  const chk = (tbl, i, k) => `<input type="checkbox" class="form-check-input" aria-label="${k === 'aktif' ? 'Aktif' : 'Berseri'} ${attr(D[tbl][i].nama || D[tbl][i].kode)}" ${D[tbl][i][k] ? 'checked' : ''} onchange="App.mSet('${tbl}',${i},'${k}',this.checked)">`;
  if (tab === 'TIM') {
    body = `<div class="card-x mb-3"><div class="card-h"><h2 class="judul-kartu">Tim</h2><div class="d-flex gap-2"><button type="button" class="btn btn-sm btn-outline" onclick="App.mAdd('TIM')"><i class="bi bi-plus" aria-hidden="true"></i> Tambah tim</button><button type="button" class="btn btn-sm btn-primary" onclick="App.mSave('TIM')"><i class="bi bi-check2" aria-hidden="true"></i> Simpan tim</button></div></div>
      <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th scope="col">Kode</th><th scope="col">Nama tim</th><th scope="col">Warna</th><th scope="col">Urutan</th><th scope="col">Aktif</th></tr></thead><tbody>
      ${D.TIM.map((t, i) => `<tr><td style="width:110px">${inpCell('TIM', i, 'kode')}</td><td>${inpCell('TIM', i, 'nama')}</td><td style="width:70px">${inpCell('TIM', i, 'warna', 'color')}</td><td style="width:90px">${inpCell('TIM', i, 'urutan', 'number')}</td><td>${chk('TIM', i, 'aktif')}</td></tr>`).join('')}</tbody></table></div>
      <div class="card-f"><span class="help m-0">Matikan tim yang tidak dipakai lagi. Riwayat transaksinya tetap ada. Merah, kuning, dan hijau khusus untuk status.</span></div></div>
      <div class="card-x"><div class="card-h"><h2 class="judul-kartu">PIC (sub-bagian)</h2><div class="d-flex gap-2"><button type="button" class="btn btn-sm btn-outline" onclick="App.mAdd('PIC')"><i class="bi bi-plus" aria-hidden="true"></i> Tambah PIC</button><button type="button" class="btn btn-sm btn-primary" onclick="App.mSave('PIC')"><i class="bi bi-check2" aria-hidden="true"></i> Simpan PIC</button></div></div>
      <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th scope="col">Kode</th><th scope="col">Nama</th><th scope="col">Tim</th><th scope="col">Urutan</th><th scope="col">Aktif</th></tr></thead><tbody>
      ${D.PIC.map((p, i) => `<tr><td style="width:110px">${inpCell('PIC', i, 'kode')}</td><td>${inpCell('PIC', i, 'nama')}</td><td style="width:200px"><select class="form-select form-select-sm" aria-label="Tim untuk ${attr(p.kode || 'PIC baru')}" onchange="App.mSet('PIC',${i},'tim_id',this.value)">${selectOpts(D.TIM.map(t => ({ value: t.tim_id, label: t.kode })), p.tim_id, { empty: 'Tanpa tim' })}</select></td><td style="width:90px">${inpCell('PIC', i, 'urutan', 'number')}</td><td>${chk('PIC', i, 'aktif')}</td></tr>`).join('')}</tbody></table></div></div>`;
  } else if (tab === 'JENIS_PENGELUARAN') {
    body = `<div class="card-x"><div class="card-h"><h2 class="judul-kartu">Jenis pengeluaran</h2><button type="button" class="btn btn-sm btn-primary" onclick="App.mSave('JENIS_PENGELUARAN')"><i class="bi bi-check2" aria-hidden="true"></i> Simpan</button></div>
      <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th scope="col">Kode</th><th scope="col">Nama</th><th scope="col">Pola nomor register</th><th scope="col">Aktif</th></tr></thead><tbody>
      ${D.JENIS_PENGELUARAN.map((j, i) => `<tr><td><b>${esc(j.kode)}</b></td><td>${inpCell('JENIS_PENGELUARAN', i, 'nama')}</td><td>${inpCell('JENIS_PENGELUARAN', i, 'pola_no_register', 'text', 'class="form-control form-control-sm mono"')}</td><td>${chk('JENIS_PENGELUARAN', i, 'aktif')}</td></tr>`).join('')}</tbody></table></div></div>`;
  } else if (tab === 'DOKUMEN') {
    body = `<div class="card-x"><div class="card-h"><h2 class="judul-kartu">Dokumen kelengkapan</h2><button type="button" class="btn btn-sm btn-primary" onclick="App.mSave('DOKUMEN')"><i class="bi bi-check2" aria-hidden="true"></i> Simpan</button></div>
      <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th scope="col">Kode</th><th scope="col">Nama dokumen</th><th scope="col">Urutan</th><th scope="col">Aktif</th></tr></thead><tbody>
      ${D.DOKUMEN.map((d, i) => `<tr><td><b class="mono">${esc(d.kode)}</b></td><td>${inpCell('DOKUMEN', i, 'nama')}</td><td style="width:90px">${inpCell('DOKUMEN', i, 'urutan', 'number')}</td><td>${chk('DOKUMEN', i, 'aktif')}</td></tr>`).join('')}</tbody></table></div></div>`;
  } else if (tab === 'MATRIKS_KELENGKAPAN') {
    const jenis = D.JENIS_PENGELUARAN.map(j => j.kode), doks = D.DOKUMEN.map(d => d.kode);
    const has = (j, d) => D.MATRIKS_KELENGKAPAN.some(m => m.jenis === j && m.dok_kode === d && m.wajib);
    body = `<div class="card-x"><div class="card-h"><h2 class="judul-kartu">Matriks kelengkapan</h2><button type="button" class="btn btn-sm btn-primary" onclick="App.mSaveMatriks()"><i class="bi bi-check2" aria-hidden="true"></i> Simpan matriks</button></div>
      <div class="tbl-wrap"><table class="tbl matrix"><thead><tr><th scope="col">Jenis</th>${doks.map(d => `<th title="${attr(M.dokNama(d))}">${esc(d)}</th>`).join('')}</tr></thead><tbody>
      ${jenis.map(j => `<tr><td><b>${esc(j)}</b></td>${doks.map(d => `<td><input type="checkbox" class="form-check-input mx-chk" data-j="${j}" data-d="${d}" ${has(j, d) ? 'checked' : ''} aria-label="${j} wajib ${d}"></td>`).join('')}</tr>`).join('')}</tbody></table></div>
      <div class="card-f"><span class="help m-0">Setelah disimpan, kelengkapan semua transaksi yang belum terkunci dihitung ulang.</span></div></div>`;
  } else if (tab === 'METODE_PERWAB') {
    body = `<div class="card-x"><div class="card-h"><h2 class="judul-kartu">Metode perwab</h2><div class="d-flex gap-2"><button type="button" class="btn btn-sm btn-outline" onclick="App.mAdd('METODE_PERWAB')"><i class="bi bi-plus" aria-hidden="true"></i> Tambah</button><button type="button" class="btn btn-sm btn-primary" onclick="App.mSave('METODE_PERWAB')"><i class="bi bi-check2" aria-hidden="true"></i> Simpan</button></div></div>
      <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th scope="col">Kode</th><th scope="col">Nama</th><th scope="col">Kelompok</th><th scope="col">Berseri</th><th scope="col">Urutan</th><th scope="col">Aktif</th></tr></thead><tbody>
      ${D.METODE_PERWAB.map((m, i) => `<tr><td style="width:140px">${m._new ? inpCell('METODE_PERWAB', i, 'kode') : `<b class="mono">${esc(m.kode)}</b>`}</td><td>${inpCell('METODE_PERWAB', i, 'nama')}</td><td style="width:120px"><select class="form-select form-select-sm" aria-label="Kelompok ${attr(m.kode || 'metode baru')}" onchange="App.mSet('METODE_PERWAB',${i},'kelompok',this.value)">${selectOpts([{ value: 'GUP', label: 'GUP' }, { value: 'LS', label: 'LS' }], m.kelompok)}</select></td><td>${chk('METODE_PERWAB', i, 'berseri')}</td><td style="width:90px">${inpCell('METODE_PERWAB', i, 'urutan', 'number')}</td><td>${chk('METODE_PERWAB', i, 'aktif')}</td></tr>`).join('')}</tbody></table></div></div>`;
  } else if (tab === 'TEMPLATE') {
    body = `<div class="alert-x info mb-3"><div class="ai"><i class="bi bi-braces" aria-hidden="true"></i></div><div class="small">Kata dalam kurung kurawal diganti otomatis: <span class="mono">{no_st} {tgl_st} {daftar_no_st} {daftar_tgl_st} {nama} {nama_pertama} {uraian} {uraian_pertama} {no_kuitansi} {tgl_kuitansi} {daftar_no_kuitansi} {daftar_tgl_kuitansi} {uraian_sk_ringkas} {bulan_pembayaran} {tahun_pembayaran} {no_sk} {tgl_sk} {kode_unit} {tgl} {penyedia}</span></div></div>
      <div class="card-x"><div class="card-h"><h2 class="judul-kartu">Template uraian SPP & BKU</h2><button type="button" class="btn btn-sm btn-primary" onclick="App.mSave('TEMPLATE')"><i class="bi bi-check2" aria-hidden="true"></i> Simpan template</button></div>
      <div class="card-b d-flex flex-column gap-3">${D.TEMPLATE.map((t, i) => `<div><label class="form-label" for="tpl-${i}">${esc(t.nama)}</label>
        <textarea class="form-control" rows="2" id="tpl-${i}" onchange="App.mSet('TEMPLATE',${i},'teks_template',this.value)">${esc(t.teks_template)}</textarea><div class="help">Terakhir diubah ${esc(t.updated_by)}, ${esc(tglPendek(t.updated_at))}</div></div>`).join('')}</div></div>`;
  }
  document.getElementById('view').innerHTML = admHead('Master Data', 'Daftar tim, dokumen, metode, dan template yang dipakai seluruh aplikasi') +
    `<div class="subtabs">${MASTER_TABS.map(t => `<button type="button" class="subtab ${tab === t[0] ? 'active' : ''}" onclick="S.state.master.tab='${t[0]}';drawMaster()">${t[1]}</button>`).join('')}</div>` + body;
}
App.mSet = function (tbl, i, k, v) {
  if (k === 'warna' && !warnaTimAman(v)) { toast('warning', 'Pilih warna lain', 'Merah, kuning, dan hijau dipakai untuk status. Pilih biru, ungu, toska, atau abu-abu.'); drawMaster(); return; }
  S.state.masterData[tbl][i][k] = (k === 'urutan') ? Number(v) : v;
};
App.mAdd = function (tbl) {
  const D = S.state.masterData;
  const row = tbl === 'TIM' ? { tim_id: '', kode: '', nama: '', warna: '#0069D9', urutan: D.TIM.length + 1, aktif: true }
    : tbl === 'PIC' ? { pic_id: '', kode: '', nama: '', tim_id: '', urutan: D.PIC.length + 1, aktif: true }
      : { kode: '', nama: '', kelompok: 'GUP', berseri: true, aktif: true, urutan: D.METODE_PERWAB.length + 1, _new: true };
  D[tbl].push(row); drawMaster();
};
async function afterMasterSave() {
  const boot = await api('pub.bootstrap', {}, { silent: true });
  S.boot = Object.assign(S.boot, boot); HOLIDAY_SET = null;
  Local.later('boot', S.boot);
  Sync.markStale();
}
App.mSave = async function (tbl) {
  const rows = S.state.masterData[tbl].map(r => { const o = Object.assign({}, r); delete o._new; return o; });
  const r = await apiT('adm.master.save', { table: tbl, rows });
  S.state.masterData[tbl] = r[tbl];
  toast('success', 'Data disimpan');
  await afterMasterSave(); drawMaster();
};
App.mSaveMatriks = async function () {
  const rows = Array.from(document.querySelectorAll('.mx-chk')).map(c => ({ jenis: c.dataset.j, dok_kode: c.dataset.d, wajib: c.checked }));
  const r = await apiT('adm.master.save', { table: 'MATRIKS_KELENGKAPAN', rows });
  S.state.masterData.MATRIKS_KELENGKAPAN = r.MATRIKS_KELENGKAPAN;
  toast('success', 'Matriks disimpan', 'Kelengkapan transaksi dihitung ulang.');
  await afterMasterSave(); drawMaster();
};
