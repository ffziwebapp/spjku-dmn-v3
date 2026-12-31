/* ── 32 · ADMIN: migrasi, backup, tampilan, pengaturan, log ───────────── */

// ═════ Migrasi data Excel lama (PRD Lampiran C) ═════
const MIG_FIELDS = [
  ['no', 'No (baris induk)', /^NO\.?$/],
  ['tgl_mulai', 'Tgl Mulai', /TGL\.? ?MULAI/],
  ['tgl_selesai', 'Tgl Selesai', /TGL\.? ?SELESAI/],
  ['tim', 'TIM', /^TIM$/],
  ['uraian', 'Uraian Kegiatan', /URAIAN/],
  ['tempat', 'Kota/Hotel', /KOTA|HOTEL|TEMPAT/],
  ['jenis', 'JENIS', /^JENIS/],
  ['no_register', 'No SPD / Register', /NO\.? ?SPD|REGISTER/],
  ['no_st', 'No ST', /^NO\.? ?ST$/],
  ['tgl_st', 'Tgl ST', /^TGL\.? ?ST$/],
  ['mak', 'MAK / Kode', /^MAK$|^KODE/],
  ['nilai', 'NILAI', /^NILAI$/],
  ['metode', 'Metode Perwab', /METODE/],
  ['no_spp', 'No SPP', /NO\.? ?SPP/],
  ['status_spp', 'Status SPP', /STATUS SPP/],
  ['tgl_spp', 'Tgl SPP', /TGL\.?_? ?SPP/],
  ['tgl_sp2d', 'Tgl SP2D', /TGL\.?_? ?SP2D/],
  ['no_sp2d', 'No SP2D', /NO\.? ?SP2D/],
  ['tgl_tf', 'Tgl TF (transfer)', /^TGL\.?_? ?TF$/]
];
const MIG_DOCS = ['ST', 'LT', 'LP', 'NM', 'DH', 'UD', 'PP', 'PG'];
const MIG_NOTE_COLS = /^(SP|VALIDASI LS|STATUS BUPOT|STATUS DOKUMEN|PAJAK|VERIF)$/;
const MIG_JENIS_DEF = { SPJ: 'SPD', PMT: 'SPD', SPD: 'SPD', NRM: 'JP', JP: 'JP', KSM: 'PLSG|KSM', KDP: 'PLSG|KDP', PLS: 'PLSG|PL_LAIN', PLSG: 'PLSG|PL_LAIN', SKT: 'SKT', HON: 'SKT' };
const MIG_JENIS_OPTS = [{ value: 'SPD', label: 'SPD, Perjalanan Dinas' }, { value: 'JP', label: 'JP, Narasumber' }, { value: 'PLSG|KSM', label: 'PLSG, Konsumsi' },
  { value: 'PLSG|KDP', label: 'PLSG, Kudapan' }, { value: 'PLSG|PL_LAIN', label: 'PLSG, PL Lainnya' }, { value: 'SKT', label: 'SKT, Honor SK' }];

const normH = (h) => String(h == null ? '' : h).replace(/\s+/g, ' ').trim().toUpperCase();
function xlDate(v) {
  if (v === null || v === undefined || v === '') return '';
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'number') { if (v > 20000 && v < 80000) return new Date(Math.round((v - 25569) * 864e5)).toISOString().slice(0, 10); return ''; }
  return ParseUtil.toISO(String(v)) || '';
}

PAGES['adm-migrasi'] = (p) => { S.state.mig = S.state.mig || { step: 1 }; const st = S.state.pindah = S.state.pindah || { tab: 'v2' }; if (p && p.tab) { st.tab = p.tab; S.params = {}; } withSnap(() => st.tab === 'v2' ? drawV2() : drawMig()); };
function pindahTab() { const t = S.state.pindah.tab; return `<nav class="subtabs" aria-label="Sumber data">${[['v2', 'Dari SPJKU DMN v2.2'], ['excel', 'Dari Excel lama']].map(x => `<button type="button" class="subtab ${t === x[0] ? 'active' : ''}" ${t === x[0] ? 'aria-current="true"' : ''} data-fk="pd-${x[0]}" onclick="S.state.pindah.tab='${x[0]}';App.rerender()">${x[1]}</button>`).join('')}</nav>`; }

// ═════ Salin data dari v2.2 (hanya membaca v2.2, aman diulang) ═════
const V2_NAMA = { TIM: 'Tim', PIC: 'PIC', JENIS_PENGELUARAN: 'Jenis pengeluaran', DOKUMEN: 'Dokumen', MATRIKS_KELENGKAPAN: 'Matriks kelengkapan', METODE_PERWAB: 'Metode perwab', TEMPLATE: 'Template uraian', HARI_LIBUR: 'Hari libur', ROLES: 'Peran', PERMISSIONS: 'Hak akses', USERS: 'Pengguna', SETTINGS: 'Pengaturan', ASET: 'Logo',
  ANGGARAN: 'Kode anggaran', PAGU_HISTORI: 'Riwayat pagu', BATCH: 'Pengajuan', BATCH_ITEM: 'Isi pengajuan', USULAN_REVISI: 'Usulan revisi', USULAN_REVISI_ITEM: 'Isi usulan revisi', SP2D_IMPOR: 'Impor SP2D', SP2D_REALISASI: 'Realisasi SP2D', COUNTER: 'Nomor seri', TRANSAKSI: 'Transaksi', LOG: 'Log aktivitas' };
function drawV2() {
  if (S.route !== 'adm-migrasi') return;
  const st = S.state.v2 = S.state.v2 || { alamat: '' }, r = st.pindai, tabel = (judul, list, ta) => `<section class="card-x mb-3"><div class="card-h"><h2 class="judul-kartu">${judul}</h2></div><div class="tbl-wrap"><table class="tbl compact"><thead><tr><th scope="col">Data</th><th scope="col" class="r">Ada di v2.2</th><th scope="col" class="r">Akan ditambah</th><th scope="col" class="r">Akan diperbarui</th><th scope="col" class="r">Sudah sama</th><th scope="col">Status</th></tr></thead><tbody>${list.map(m => { const h = (st.hasil || {})[(ta || '') + m.tabel]; return `<tr><td>${V2_NAMA[m.tabel] || m.tabel}</td><td class="r">${fmtNum(m.sumber)}</td><td class="r">${fmtNum((h && h.ok ? h.ok : m).baru)}</td><td class="r">${fmtNum((h && h.ok ? h.ok : m).berubah)}</td><td class="r">${fmtNum((h && h.ok ? h.ok : m).lewat)}</td><td>${!h ? '' : h === 'jalan' ? '<span class="spinner-border spinner-border-sm" role="status"><span class="visually-hidden">Menyalin</span></span>' : h.ok ? badge('success', 'Tersalin') : badge('danger', 'Gagal') + `<div class="cell-sub">${esc(h.galat)}</div>`}</td></tr>`; }).join('')}</tbody></table></div></section>`;
  document.getElementById('view').innerHTML = admHead('Pindah Data', 'Aplikasi v2.2 dan datanya hanya dibaca, tidak diubah') + pindahTab() + `
    <section class="card-x pad mb-3"><label class="form-label" for="v2Url">Alamat spreadsheet DB_MASTER milik v2.2</label><div class="d-flex gap-2 flex-wrap"><input class="form-control" style="flex:1 1 360px" id="v2Url" type="url" placeholder="https://docs.google.com/spreadsheets/d/…" value="${attr(st.alamat)}" oninput="S.state.v2.alamat=this.value" ${st.jalan ? 'disabled' : ''}><button type="button" class="btn ${r ? 'btn-outline' : 'btn-primary'}" id="v2Pindai" onclick="App.v2Pindai()" ${st.jalan ? 'disabled' : ''}>${r ? 'Pindai ulang' : 'Pindai dulu'}</button></div><div class="help">Buka dari Pengaturan Sistem di v2.2, tombol DB_MASTER. Harus di akun Google yang sama. Boleh diulang kapan saja, yang sudah sama dilewati.</div></section>
    ${r ? `${r.peringatan.length ? `<div class="alert-x warning mb-3"><div class="ai"><i class="bi bi-exclamation-triangle" aria-hidden="true"></i></div><div><b>Perlu diperhatikan</b><ul class="small mb-0 ps-3">${r.peringatan.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div></div>` : ''}
      ${st.selesai ? `<div class="alert-x success mb-3"><div class="ai"><i class="bi bi-check2-circle" aria-hidden="true"></i></div><div class="flex-grow-1"><b>Data sudah tersalin</b><div class="small">Lanjutkan dengan menyusun pemetaan tim per komponen.</div></div><button type="button" class="btn btn-sm btn-primary" onclick="App.go('adm-peta')">Atur pemetaan</button></div>` : ''}
      ${r.ta.map(y => tabel(`TA ${y.tahun}${y.trx ? `, ${fmtNum(y.trx)} transaksi senilai ${rpText(y.nilai)}` : ''}`, y.tabel, y.tahun)).join('')}${tabel('Data induk', r.master, '')}
      <div class="aju-bawah"><div><b>${esc(r.nama)}</b><span>${st.jalan ? `Menyalin ${fmtNum(st.ke)} dari ${fmtNum(st.total)} tabel. Biarkan halaman ini terbuka` : 'Periksa jumlahnya, lalu salin'}</span></div><div class="ms-auto"><button type="button" class="btn btn-primary" onclick="App.v2Salin()" ${st.jalan ? 'disabled' : ''}>${st.jalan ? '<span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Menyalin…' : st.selesai ? 'Salin lagi' : 'Salin semua'}</button></div></div>` : ''}`.replace(/<button type="button" class=/g, '<button type="button" class=');
}
App.v2Pindai = async function () {
  const st = S.state.v2, b = document.getElementById('v2Pindai'); if (!/[\w-]{6,}/.test(st.alamat)) { document.getElementById('v2Url').focus(); toast('warning', 'Tempel alamat spreadsheetnya dulu'); return; }
  b.disabled = true; b.innerHTML = '<span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Memindai…';
  try { st.pindai = await api('v2.pindai', { alamat: st.alamat }, { timeout: 360000 }); st.hasil = {}; st.selesai = false; } catch (e) { toast('danger', 'Belum bisa dipindai', e.message); } drawV2();
};
App.v2Salin = async function () {
  const st = S.state.v2, r = st.pindai, antre = r.master.map(m => ({ tabel: m.tabel })).concat(...r.ta.map(y => y.tabel.map(m => ({ tabel: m.tabel, ta: y.tahun }))));
  if (!(await confirmDialog({ title: 'Salin data dari v2.2?', message: 'Data di v2.2 tidak diubah. Transaksi yang sudah Anda ubah di v3 tidak ditimpa.', confirmText: 'Salin semua' }))) return;
  Object.assign(st, { jalan: true, selesai: false, hasil: {}, total: antre.length, ke: 0 }); let gagal = 0;
  for (const q of antre) {
    const k = (q.ta || '') + q.tabel; st.ke++; st.hasil[k] = 'jalan'; drawV2();
    try { st.hasil[k] = { ok: await api('v2.salin', { alamat: st.alamat, tabel: q.tabel, ta: q.ta }, { silent: true, timeout: 360000 }) }; } catch (e) { st.hasil[k] = { galat: e.message }; gagal++; }
  }
  st.jalan = false; st.selesai = !gagal; drawV2(); toast(gagal ? 'warning' : 'success', gagal ? gagal + ' tabel belum tersalin' : 'Semua data tersalin', gagal ? 'Tekan Salin lagi untuk mengulang yang gagal.' : ''); AdmCache.clear(); Sync.run({ force: true, segar: true });
};

// ═════ Dari Excel lama ═════
function migSteps(cur) { return langkahAju(cur, ['Pilih berkas', 'Cocokkan kolom', 'Periksa', 'Selesai']); }
function drawMig() {
  const m = S.state.mig;
  const head = admHead('Pindah Data', 'Transaksi dari sheet DETIL PENGELUARAN masuk ke TA ' + S.ta,
    m.step > 1 ? `<button type="button" class="btn btn-ghost" onclick="App.migReset()">Mulai ulang</button>` : '') + (m.step === 1 ? pindahTab() : '');
  let body = '';
  if (m.step === 1) {
    body = `<div class="card-x pad">
      <div class="dropzone" id="migDrop" tabindex="0" role="button" aria-label="Pilih berkas Excel">
        <i class="bi bi-file-earmark-spreadsheet" aria-hidden="true"></i><div class="fw-bold mt-2">Pilih berkas Excel lama</div><div class="small text-muted">Format .xlsx atau .xls, boleh juga ditarik ke sini</div>
        <input type="file" id="migFile" accept=".xlsx,.xls" class="d-none"></div>
      <div class="alert-x info mt-3"><div class="ai"><i class="bi bi-info-lg" aria-hidden="true"></i></div><div class="small">
        Pastikan <button type="button" class="tautan" onclick="App.go('adm-anggaran')">kode anggaran</button> dan <button type="button" class="tautan" onclick="App.go('adm-peta')">pemetaan tim</button> sudah ada. Baris yang kode anggarannya tidak dikenal tetap masuk, lalu ditandai perlu diperbaiki.</div></div></div>`;
  } else if (m.step === 2) {
    const opts = [{ value: '', label: 'Tidak dipakai' }].concat(m.headers.map((h, i) => ({ value: i, label: (h || '(kolom ' + (i + 1) + ')') })));
    body = `<div class="card-x pad mb-3"><div class="row g-3 align-items-end">
        <div class="col-md-5"><label class="form-label" for="migSheet">Sheet</label><select id="migSheet" class="form-select" onchange="App.migSheet(this.value)">${selectOpts(m.sheets.map(s => ({ value: s, label: s })), m.sheet)}</select></div>
        <div class="col-md-3"><label class="form-label" for="migHdr">Baris header</label><input type="number" min="1" id="migHdr" class="form-control" value="${m.hdr + 1}" onchange="App.migHdr(this.value)"></div>
        <div class="col-md-4 small text-muted">${esc(m.fileName)}, ${fmtNum(migDataRows().length)} baris transaksi<div class="cell-sub">Baris kosong dan baris keterangan dilewati</div></div></div></div>
      <div class="row g-3">
        <div class="col-lg-7"><div class="card-x pad h-100"><h2 class="judul-kartu mb-3">Kolom di Excel</h2>
          <div class="row g-2">${MIG_FIELDS.map(f => `<div class="col-sm-6"><label class="form-label small mb-1" for="mf_${f[0]}">${esc(f[1])}${['tgl_mulai', 'uraian', 'jenis', 'nilai'].includes(f[0]) ? ' <span class="req">*</span>' : ''}</label>
            <select class="form-select form-select-sm" id="mf_${f[0]}" onchange="App.migMap('${f[0]}',this.value)">${selectOpts(opts, m.map[f[0]] === undefined ? '' : m.map[f[0]])}</select></div>`).join('')}</div>
          <div class="mt-3 small"><b>Dokumen yang terbaca</b> ${MIG_DOCS.map(d => m.docMap[d] !== undefined ? badge('success', d) : badge('neutral', d + ' tidak ada')).join(' ')}</div>
          <div class="mt-2 small"><b>Masuk ke catatan</b> ${m.noteCols.length ? m.noteCols.map(i => `<span class="chip-doc">${esc(m.headers[i])}</span>`).join(' ') : '<span class="text-muted">tidak ada</span>'}</div></div></div>
        <div class="col-lg-5"><div class="card-x pad mb-3"><h2 class="judul-kartu mb-1">Tim</h2><p class="small text-muted mb-2">Cocokkan kode tim lama dengan tim sekarang.</p>
          ${m.timVals.length ? m.timVals.map(v => `<div class="d-flex gap-2 align-items-center mb-2"><span class="mono small" style="width:76px">${esc(v.k)}</span><span class="small text-faint" style="width:52px">${v.n}×</span>
            <select class="form-select form-select-sm" aria-label="Petakan tim ${attr(v.k)}" onchange="App.migTim('${attr(v.k)}',this.value)">${selectOpts((S.boot.tim || []).map(t => ({ value: t.kode, label: t.kode + ', ' + t.nama })), m.timMap[v.k], { empty: 'Tanpa tim' })}</select></div>`).join('') : '<div class="small text-faint">Kolom tim belum dipilih.</div>'}</div>
          <div class="card-x pad"><h2 class="judul-kartu mb-1">Jenis pengeluaran</h2><p class="small text-muted mb-2">Cocokkan jenis lama dengan jenis sekarang.</p>
          ${m.jenisVals.length ? m.jenisVals.map(v => `<div class="d-flex gap-2 align-items-center mb-2"><span class="mono small" style="width:76px">${esc(v.k || '(kosong)')}</span><span class="small text-faint" style="width:52px">${v.n}×</span>
            <select class="form-select form-select-sm" aria-label="Petakan jenis ${attr(v.k)}" onchange="App.migJenis('${attr(v.k)}',this.value)">${selectOpts(MIG_JENIS_OPTS, m.jenisMap[v.k], { empty: 'Lewati barisnya' })}</select></div>`).join('') : '<div class="small text-faint">Kolom jenis belum dipilih.</div>'}</div></div></div>
      <div class="d-flex justify-content-end gap-2 mt-3"><button type="button" class="btn btn-primary" onclick="App.migPreview()"><i class="bi bi-eye" aria-hidden="true"></i> Periksa hasilnya</button></div>`;
  } else if (m.step === 3) {
    const v = m.val;
    body = `<div class="kpi-grid mb-3">${kpi({ label: 'Siap dipindah', html: fmtNum(v.ok.length), foot: rpText(sumBy(v.ok, r => r.nilai)) })}
        ${kpi({ label: 'Dilewati', html: fmtNum(v.err.length), foot: 'Datanya tidak lengkap' })}
        ${kpi({ label: 'Kode perlu diperbaiki', html: fmtNum(v.mak), foot: 'Kosong atau tidak dikenal' })}
        ${kpi({ label: 'Register sementara', html: fmtNum(v.legacy), foot: 'Nomor lamanya tidak standar' })}</div>
      ${v.dupReg.length ? `<div class="alert-x warning mb-3"><div class="ai"><i class="bi bi-exclamation-lg" aria-hidden="true"></i></div><div class="small"><b>${v.dupReg.length} nomor register ganda</b> akan dilewati: ${v.dupReg.slice(0, 8).map(esc).join(', ')}${v.dupReg.length > 8 ? ', …' : ''}</div></div>` : ''}
      <div class="card-x mb-3"><div class="card-h"><h2 class="judul-kartu">Pratinjau</h2><div class="seg" role="tablist">
        ${[['all', 'Semua'], ['warn', 'Peringatan'], ['err', 'Dilewati']].map(t => `<button type="button" class="${m.pv === t[0] ? 'on' : ''}" onclick="S.state.mig.pv='${t[0]}';drawMig()">${t[1]}</button>`).join('')}</div></div><div id="tblMig"></div></div>
      <div class="card-x pad"><div class="form-check mb-2"><input class="form-check-input" type="checkbox" id="migBk" ${m.backup !== false ? 'checked' : ''} onchange="S.state.mig.backup=this.checked">
        <label class="form-check-label" for="migBk"><b>Buat backup dulu.</b> Salinannya disimpan di folder 07 Backup.</label></div>
        <div class="d-flex justify-content-between flex-wrap gap-2 mt-3"><button type="button" class="btn btn-outline" onclick="S.state.mig.step=2;drawMig()"><i class="bi bi-arrow-left" aria-hidden="true"></i> Kembali</button>
        <button type="button" class="btn btn-primary" onclick="App.migRun()" ${v.ok.length ? '' : 'disabled'}><i class="bi bi-box-arrow-in-down" aria-hidden="true"></i> Pindahkan ${fmtNum(v.ok.length)} baris ke TA ${S.ta}</button></div></div>`;
  } else if (m.step === 4) {
    const r = m.res;
    body = `<div class="card-x pad mb-3"><div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2"><b id="migPhase">${esc(r.phase || '')}</b><span class="small text-muted">${fmtNum(r.sent)} / ${fmtNum(r.total)} baris</span></div>
        <div class="progress-x"><span style="width:${r.total ? (r.sent / r.total) * 100 : 0}%"></span></div></div>
      ${r.done ? `<div class="kpi-grid mb-3">${kpi({ label: 'Dipindahkan', html: fmtNum(r.diimpor) })}${kpi({ label: 'Dilewati', html: fmtNum(r.dilewati.length) })}
        ${kpi({ label: 'Kode perlu diperbaiki', html: fmtNum(r.perbaikanMak) })}${kpi({ label: 'Pengajuan lama', html: fmtNum(r.batchBaru) })}</div>
        ${r.backup ? `<div class="alert-x success mb-3"><div class="ai"><i class="bi bi-hdd-stack" aria-hidden="true"></i></div><div class="small">Backup sebelum dipindah: <b>${esc(r.backup)}</b></div></div>` : ''}
        <div class="row g-3"><div class="col-lg-6"><div class="card-x h-100"><div class="card-h"><h2 class="judul-kartu">Baris dilewati</h2>
          <button type="button" class="btn btn-sm btn-outline" onclick="App.migExportSkip()" ${r.dilewati.length + m.val.err.length ? '' : 'disabled'}><i class="bi bi-download" aria-hidden="true"></i> Ekspor</button></div><div id="tblMigSkip"></div></div></div>
        <div class="col-lg-6"><div class="card-x h-100"><div class="card-h"><h2 class="judul-kartu">Jumlah per kode</h2><span class="small text-muted">Excel dibanding aplikasi</span></div><div id="tblMigVer"></div></div></div></div>
        <div class="d-flex gap-2 justify-content-end mt-3"><button type="button" class="btn btn-outline" onclick="App.go('perwab',{perbaikan:true})"><i class="bi bi-wrench" aria-hidden="true"></i> Perbaiki kode</button>
          <button type="button" class="btn btn-primary" onclick="App.migReset()"><i class="bi bi-plus-lg" aria-hidden="true"></i> Pindah berkas lain</button></div>` : ''}`;
  }
  document.getElementById('view').innerHTML = head + migSteps(m.step) + body;
  if (m.step === 1) {
    const dz = document.getElementById('migDrop'), fi = document.getElementById('migFile');
    dz.onclick = () => fi.click();
    dz.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fi.click(); } };
    dz.ondragover = (e) => { e.preventDefault(); dz.classList.add('over'); };
    dz.ondragleave = () => dz.classList.remove('over');
    dz.ondrop = (e) => { e.preventDefault(); dz.classList.remove('over'); if (e.dataTransfer.files[0]) migLoad(e.dataTransfer.files[0]); };
    fi.onchange = () => { if (fi.files[0]) migLoad(fi.files[0]); };
  }
  if (m.step === 3) migTable();
  if (m.step === 4 && m.res.done) migReport();
}
App.migReset = () => { S.state.mig = { step: 1 }; drawMig(); };
async function migLoad(file) {
  const dz = document.getElementById('migDrop');
  dz.innerHTML = '<span class="spinner-border text-primary"></span><b class="mt-2">Membaca berkas…</b>';
  try {
    const XLSX = await ensureXlsx();
    const wb = XLSX.read(await fileToArrayBuffer(file), { type: 'array' });
    const m = S.state.mig;
    m.wb = wb; m.fileName = file.name; m.sheets = wb.SheetNames;
    App.migSheet(wb.SheetNames.find(n => /DETIL PENGELUARAN/i.test(n)) || wb.SheetNames[0], true);
    m.step = 2; drawMig();
  } catch (e) { toast('danger', 'Gagal membaca berkas', e.message); App.migReset(); }
}
App.migSheet = function (name, silent) {
  const m = S.state.mig;
  m.sheet = name;
  m.aoa = XLSX.utils.sheet_to_json(m.wb.Sheets[name], { header: 1, defval: '', raw: true });
  let h = m.aoa.findIndex(r => r.some(x => /URAIAN/.test(normH(x))) && r.some(x => normH(x) === 'NILAI'));
  App.migHdr((h < 0 ? 0 : h) + 1, true);
  if (!silent) drawMig();
};
App.migHdr = function (n, silent) {
  const m = S.state.mig;
  m.hdr = Math.max(0, Math.min(m.aoa.length - 1, Number(n) - 1));
  m.headers = (m.aoa[m.hdr] || []).map(normH);
  m.map = {};
  MIG_FIELDS.forEach(f => { const i = m.headers.findIndex(h => f[2].test(h)); if (i >= 0) m.map[f[0]] = i; });
  m.docMap = {}; MIG_DOCS.forEach(d => { const i = m.headers.indexOf(d); if (i >= 0) m.docMap[d] = i; });
  m.noteCols = m.headers.map((h, i) => MIG_NOTE_COLS.test(h) ? i : -1).filter(i => i >= 0);
  migScanVals();
  if (!silent) drawMig();
};
App.migMap = function (k, v) { const m = S.state.mig; if (v === '') delete m.map[k]; else m.map[k] = Number(v); migScanVals(); drawMig(); };
App.migTim = (k, v) => { S.state.mig.timMap[k] = v; };
App.migJenis = (k, v) => { S.state.mig.jenisMap[k] = v; };
/** Baris data bermakna: punya JENIS atau NILAI > 0 (baris sisa rumus/kosong & baris keterangan diabaikan). */
function migDataRows(all) {
  const m = S.state.mig;
  const iJ = m.map.jenis, iN = m.map.nilai;
  return m.aoa.slice(m.hdr + 1).map((r, i) => ({ r, baris: m.hdr + 2 + i })).filter(x => {
    if (!x.r.some(c => c !== '' && c !== null)) return false;
    const j = iJ === undefined ? '' : String(x.r[iJ] || '').trim();
    const n = iN === undefined ? 0 : (ParseUtil.money(x.r[iN]) || 0);
    x.data = j !== '' || n > 0;
    return all || x.data;
  });
}
/** Ambil kode anggaran dari teks bebas, mis. "ROUM 4492.EBA.994.002.T.524114". */
function migKode(t) {
  const k = ParseUtil.kode(t);
  if (k) return k;
  const m = String(t || '').toUpperCase().match(/\d{4}[.\s]+[A-Z]{3}[.\s]+\d{3}[.\s]+\d{3}[.\s]+[A-Z0-9]{1,3}[.\s]+\d{6}/);
  return m ? ParseUtil.kode(m[0]) : '';
}
function migScanVals() {
  const m = S.state.mig;
  const rows = migDataRows();
  const count = (col, norm) => { const c = {}; if (col === undefined) return []; rows.forEach(x => { const k = norm(x.r[col]); if (k !== null) c[k] = (c[k] || 0) + 1; }); return Object.keys(c).map(k => ({ k, n: c[k] })).sort((a, b) => b.n - a.n); };
  const known = new Set((S.boot.tim || []).map(t => t.kode));
  m.timMap = m.timMap || {}; m.jenisMap = m.jenisMap || {};
  m.timVals = count(m.map.tim, v => { const k = String(v || '').replace(/\s+/g, '').toUpperCase(); return k || null; });
  m.timVals.forEach(v => { if (m.timMap[v.k] === undefined) m.timMap[v.k] = known.has(v.k) ? v.k : (v.k === 'RPDT' ? 'RBL' : ''); });
  m.jenisVals = count(m.map.jenis, v => String(v || '').trim().toUpperCase());
  m.jenisVals.forEach(v => { if (m.jenisMap[v.k] === undefined) m.jenisMap[v.k] = MIG_JENIS_DEF[v.k] || ''; });
}
/** Susun baris migrasi dari Excel sesuai pemetaan (pewarisan tanggal baris induk, LEGACY-, ceklis, catatan). */
function migBuild() {
  const m = S.state.mig, mp = m.map;
  const g = (r, k) => mp[k] === undefined ? '' : r[mp[k]];
  const angIdx = (snap() || {}).angIdx || {};
  const ws0 = ws();
  const existing = new Set(ws0 ? ws0.trx.map(t => String(t.no_register).toUpperCase()) : []);
  const seen = {};
  let parent = {};
  const out = { ok: [], err: [], mak: 0, legacy: 0, dupReg: [] };
  migDataRows(true).forEach(({ r, baris, data }) => {
    const issues = [], warn = [];
    const noVal = String(g(r, 'no')).trim();
    let tglM = xlDate(g(r, 'tgl_mulai')), tglS = xlDate(g(r, 'tgl_selesai'));
    if (noVal !== '' || (tglM && mp.no === undefined)) parent = { tglM: tglM, tglS: tglS };
    if (!data) return; // baris keterangan/kosong: hanya dipakai sebagai induk tanggal
    if (!tglM) tglM = parent.tglM || '';
    if (!tglS) tglS = parent.tglS || tglM;
    const jRaw = String(g(r, 'jenis')).trim().toUpperCase();
    const jm = (m.jenisMap[jRaw] || '').split('|');
    const jenis = jm[0] || '', sub = jm[1] || '';
    let uraian = ParseUtil.clean(g(r, 'uraian')), penyedia = '';
    if (jenis === 'PLSG' && uraian.lastIndexOf(' / ') > 0) { const i = uraian.lastIndexOf(' / '); penyedia = uraian.slice(i + 3).trim(); uraian = uraian.slice(0, i).trim(); }
    const nilai = ParseUtil.money(g(r, 'nilai')) || 0;
    const regRaw = ParseUtil.clean(g(r, 'no_register'));
    let reg = regRaw, legacy = false;
    if (!/^\d{4}-(SPD|JP|PLSG)-\d{6}$/i.test(regRaw)) { reg = 'LEGACY-' + baris; legacy = true; }
    const makRaw = ParseUtil.clean(g(r, 'mak'));
    const kode = migKode(makRaw);
    const timK = String(g(r, 'tim') || '').replace(/\s+/g, '').toUpperCase();
    const tglSp2d = xlDate(g(r, 'tgl_sp2d'));
    const stRaw = String(g(r, 'status_spp')).toUpperCase();
    const noSpp = ParseUtil.clean(g(r, 'no_spp'));
    const status = tglSp2d || /SP2D/.test(stRaw) ? 'SP2D' : (/SPP/.test(stRaw) || (noSpp && /\d/.test(noSpp))) ? 'SPP' : 'PROSES';
    const dok = {}; MIG_DOCS.forEach(d => { if (m.docMap[d] !== undefined) dok[d] = Number(r[m.docMap[d]]) > 0; });
    const notes = [];
    if (legacy) notes.push('No. lama: ' + (regRaw || '(kosong)'));
    m.noteCols.forEach(i => { const v = r[i]; if (v !== '' && v !== null && v !== 0 && v !== false) notes.push(m.headers[i] + ': ' + (typeof v === 'number' && /TGL/.test(m.headers[i]) ? xlDate(v) : String(v).trim())); });
    if (!jenis) issues.push('Jenis "' + (jRaw || 'kosong') + '" tidak dipetakan');
    if (!(nilai > 0)) issues.push('Nilai kosong/0');
    if (!tglM) issues.push('Tanggal kosong');
    if (!uraian) warn.push('Uraian kosong');
    const makBad = !kode || !angIdx[kode];
    if (makBad) warn.push('Kode perlu diperbaiki: ' + (makRaw || '(kosong)'));
    if (legacy) warn.push('Register sementara');
    if (timK && !m.timMap[timK]) warn.push('Tim ' + timK + ' belum dicocokkan');
    const rec = { _baris: baris, jenis, sub_tag: sub, no_register: reg, tgl_mulai: tglM, tgl_selesai: tglS, tim_kode: m.timMap[timK] || '', uraian, tempat: ParseUtil.clean(g(r, 'tempat')),
      nama_penyedia: penyedia, no_st: ParseUtil.clean(g(r, 'no_st')), tgl_st: xlDate(g(r, 'tgl_st')), kode_anggaran: kode || makRaw, nilai, metode_label: ParseUtil.clean(g(r, 'metode')),
      no_spp: noSpp, tgl_spp: xlDate(g(r, 'tgl_spp')), status_perwab: status, tgl_sp2d: tglSp2d, no_sp2d: ParseUtil.clean(g(r, 'no_sp2d')), tgl_tf: status === 'SP2D' ? xlDate(g(r, 'tgl_tf')) : '', dok, ceklis_ada: Object.keys(dok).length > 0,
      catatan: notes.join(' · '), _warn: warn, _err: issues };
    if (issues.length) { out.err.push(rec); return; }
    const key = reg.toUpperCase();
    if (seen[key] || existing.has(key)) out.dupReg.push(reg);
    seen[key] = 1;
    if (makBad) out.mak++;
    if (legacy) out.legacy++;
    out.ok.push(rec);
  });
  return out;
}
App.migPreview = async function () {
  const m = S.state.mig;
  const miss = ['tgl_mulai', 'uraian', 'jenis', 'nilai'].filter(k => m.map[k] === undefined);
  if (miss.length) { toast('warning', 'Pemetaan belum lengkap', 'Kolom wajib: ' + miss.map(k => MIG_FIELDS.find(f => f[0] === k)[1]).join(', ')); return; }
  try { await loadWs(); } catch (e) { /* lanjut tanpa cek duplikat aplikasi */ }
  m.val = migBuild(); m.pv = 'all'; m.step = 3; drawMig();
};
function migTable() {
  const m = S.state.mig, v = m.val;
  const rows = (m.pv === 'err' ? v.err : m.pv === 'warn' ? v.ok.filter(r => r._warn.length) : v.ok.concat(v.err)).map(r => Object.assign({ id: 'b' + r._baris }, r));
  Tbl.render('tblMig', {
    rows, pageSize: 25, defaultSort: { key: '_baris', dir: 1 }, emptyText: 'Tidak ada baris',
    rowCls: r => r._err.length ? 'st-late' : '',
    cols: [
      { key: '_baris', label: 'Baris', render: r => `<span class="mono small">${r._baris}</span>` },
      { key: 'no_register', label: 'No. Register', sticky: true, render: r => `<span class="mono small nowrap">${esc(r.no_register)}</span>` },
      { key: 'jenis', label: 'Jenis', render: r => r.jenis ? tagJenis(r.jenis) + (r.sub_tag ? `<div class="cell-sub">${esc(M.subTag[r.sub_tag])}</div>` : '') : '' },
      { key: 'tgl_mulai', label: 'Tanggal', render: r => `<span class="small nowrap">${esc(tglRentang(r.tgl_mulai, r.tgl_selesai))}</span>` },
      { key: 'uraian', label: 'Uraian', render: r => `<div class="tbl-uraian"><div class="t1 small clamp-2">${esc(r.uraian)}</div><div class="t2">${esc(r.tim_kode || 'Tanpa tim')}${r.nama_penyedia ? ', ' + esc(r.nama_penyedia) : ''}</div></div>` },
      { key: 'kode_anggaran', label: 'Kode', render: r => `<span class="mono small kode-wrap">${kodeWbr(r.kode_anggaran || 'kosong')}</span>` },
      { key: 'nilai', label: 'Nilai', align: 'r', render: r => rp(r.nilai) },
      { key: 'status_perwab', label: 'Status', render: r => stPerwabBadge(r.status_perwab) + (r.metode_label ? `<div class="cell-sub">${esc(r.metode_label)}</div>` : '') },
      { key: '_w', label: 'Catatan', noSort: true, render: r => r._err.map(e => badge('danger', e, { icon: 'bi-x-circle' })).concat(r._warn.map(w => badge('warning', w))).join(' ') || badge('success', 'Siap') }
    ]
  });
}
App.migRun = async function () {
  const m = S.state.mig, rows = m.val.ok;
  if (!(await confirmDialog({ title: 'Pindahkan ' + fmtNum(rows.length) + ' transaksi?', html: `Masuk ke <b>TA ${S.ta}</b>. Yang sudah SPP atau SP2D langsung terkunci.${m.backup !== false ? ' Backup dibuat lebih dulu.' : ''}`, confirmText: 'Pindahkan' }))) return;
  m.step = 4;
  m.res = { phase: 'Menyiapkan…', sent: 0, total: rows.length, diimpor: 0, dilewati: [], perbaikanMak: 0, batchBaru: 0, done: false };
  drawMig();
  const upd = () => { if (S.route === 'adm-migrasi' && m.step === 4) drawMig(); };
  try {
    if (m.backup !== false) { m.res.phase = 'Membuat backup…'; upd(); const b = await apiT('adm.backup.run', { jenis: 'sebelum migrasi' }, { timeout: 360000 }); m.res.backup = b.name; }
    for (let i = 0; i < rows.length; i += 250) {
      m.res.phase = 'Memindahkan baris ' + (i + 1) + ' sampai ' + Math.min(rows.length, i + 250) + '…'; upd();
      const part = rows.slice(i, i + 250).map(r => { const o = Object.assign({}, r); delete o._warn; delete o._err; return o; });
      const r = await apiT('adm.migrasi.import', { rows: part }, { timeout: 360000 });
      m.res.diimpor += r.diimpor; m.res.perbaikanMak += r.perbaikanMak; m.res.batchBaru += r.batchBaru; m.res.dilewati = m.res.dilewati.concat(r.dilewati);
      m.res.sent = Math.min(rows.length, i + 250);
    }
    m.res.phase = 'Memuat ulang data…'; upd();
    await refreshData({ rerender: false });
    m.res.phase = 'Selesai'; m.res.done = true; upd();
    toast('success', 'Data sudah dipindahkan', fmtNum(m.res.diimpor) + ' transaksi masuk.');
  } catch (e) {
    m.res.phase = 'Terhenti. ' + e.message + ' Baris yang sudah terkirim tetap tersimpan.'; m.res.done = true; upd();
  }
}
function migReport() {
  const m = S.state.mig, r = m.res;
  const skip = r.dilewati.map(x => ({ id: 's' + x.baris + x.no_register, baris: x.baris, no_register: x.no_register, alasan: x.alasan }))
    .concat(m.val.err.map(x => ({ id: 'e' + x._baris, baris: x._baris, no_register: x.no_register, alasan: x._err.join('; ') })));
  Tbl.render('tblMigSkip', { rows: skip, pageSize: 10, emptyText: 'Tidak ada baris dilewati',
    cols: [{ key: 'baris', label: 'Baris' }, { key: 'no_register', label: 'No. Register', render: x => `<span class="mono small">${esc(x.no_register)}</span>` }, { key: 'alasan', label: 'Alasan', render: x => `<span class="small">${esc(x.alasan)}</span>` }] });
  const skipped = new Set(r.dilewati.map(x => String(x.baris)));
  const fileSum = {};
  m.val.ok.filter(x => !skipped.has(String(x._baris))).forEach(x => { const k = migKode(x.kode_anggaran) || '(perlu perbaikan)'; fileSum[k] = (fileSum[k] || 0) + x.nilai; });
  const real = realisasiMap(((ws() || {}).trx || []).filter(t => !t.dihapus));
  const ver = Object.keys(fileSum).map(k => ({ id: k, kode: k, file: fileSum[k], app: k === '(perlu perbaikan)' ? null : ((real[k] || {}).real || 0) }));
  Tbl.render('tblMigVer', { rows: ver, pageSize: 10, defaultSort: { key: 'kode', dir: 1 }, emptyText: 'Tidak ada data',
    cols: [{ key: 'kode', label: 'Kode', render: x => `<span class="mono small nowrap">${esc(x.kode)}</span>` }, { key: 'file', label: 'Berkas', align: 'r', render: x => rp(x.file) },
      { key: 'app', label: 'Aplikasi', align: 'r', render: x => x.app === null ? '' : rp(x.app) },
      { key: '_d', label: '', noSort: true, render: x => x.app === null ? badge('warning', 'Perbaiki') : x.app === x.file ? badge('success', 'Cocok') : badge('info', 'Selisih ' + rpText(x.app - x.file), { title: 'Selisih dapat berasal dari transaksi yang sudah ada sebelumnya' }) }] });
}
App.migExportSkip = async function () {
  const XLSX = await ensureXlsx();
  const m = S.state.mig;
  const rows = m.res.dilewati.map(x => [x.baris, x.no_register, x.alasan]).concat(m.val.err.map(x => [x._baris, x.no_register, x._err.join('; ')]));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Baris Excel', 'No. Register', 'Alasan']].concat(rows)), 'Dilewati');
  XLSX.writeFile(wb, 'Migrasi_dilewati_' + todayISO() + '.xlsx');
};

// ═════ Backup & Restore ═════
PAGES['adm-backup'] = () => withAdmin('adm.backup.list', {}, renderBackup);
function renderBackup(list) {
  const auto = list.filter(b => /^\[OTOMATIS\]/.test(b.name)).length;
  document.getElementById('view').innerHTML = admHead('Backup dan Pemulihan', 'Otomatis tiap Minggu pukul 02.00, disimpan ' + (S.boot.settings.backup_simpan || '8') + ' yang terakhir',
    `<button type="button" class="btn btn-primary" onclick="App.bkRun(this)">Buat backup sekarang</button>`) + `
    <div class="kpi-grid mb-3">${kpi({ label: 'Backup terakhir', html: esc(list[0] ? waktuRelatif(list[0].created) : 'Belum ada') })}${kpi({ label: 'Tersimpan', html: fmtNum(list.length), foot: fmtNum(auto) + ' otomatis' })}</div>
    <div class="card-x mb-3"><div id="tblBk"></div></div>
    <div class="card-x pad border-danger-soft"><div class="d-flex gap-3 align-items-start flex-wrap"><div class="flex-grow-1 min-w-0"><h3 class="h6 fw-bold text-danger mb-1">Kosongkan data TA ${S.ta}</h3>
      <p class="small text-muted mb-0">Menghapus transaksi, dan bila dipilih juga kode anggaran. Backup dibuat lebih dulu, log tetap ada.</p></div>
      <button type="button" class="btn btn-danger" onclick="App.bkReset()">Kosongkan…</button></div></div>`;
  Tbl.render('tblBk', {
    rows: list, pageSize: 20, emptyText: 'Belum ada backup', emptySub: 'Backup pertama dibuat otomatis hari Minggu, atau buat sekarang.',
    cols: [
      { key: 'name', label: 'Backup', render: b => `<b class="small">${esc(b.name)}</b><div class="cell-sub">${esc(b.desc || '')}</div>` },
      { key: 'created', label: 'Dibuat', render: b => `<span class="nowrap">${esc(tglPendek(b.created))}</span><div class="cell-sub">${esc(String(b.created).slice(11, 16))}</div>` },
      { key: 'files', label: 'Isi', noSort: true, render: b => b.files.map(f => `<button type="button" class="chip-doc" onclick="App.bkDownload('${f.id}')" title="Unduh .xlsx"><i class="bi bi-download" aria-hidden="true"></i> ${esc(f.name)}</button>`).join(' ') },
      { key: '_a', label: '', noSort: true, render: b => `<button type="button" class="btn btn-sm btn-outline" onclick="App.bkRestore('${b.id}','${attr(b.name)}')"><i class="bi bi-arrow-counterclockwise" aria-hidden="true"></i> Pulihkan</button>` }
    ]
  });
}
App.bkRun = async function (b) {
  b.disabled = true; b.innerHTML = '<span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Membuat backup…';
  try { const r = await api('adm.backup.run', { jenis: 'manual' }, { silent: true, timeout: 360000 }); toast('success', 'Backup dibuat', r.name); } catch (e) { toast('danger', 'Backup belum jadi', e.message); }
  if (S.route === 'adm-backup') rerender();
};
App.bkDownload = async function (id) {
  const r = await apiT('adm.backup.download', { fileId: id }, { timeout: 360000 });
  downloadB64(r.name, r.b64, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
};
App.bkRestore = async function (id, name) {
  if (!(await confirmDialog({ title: 'Pulihkan dari backup?', html: `Data sekarang <b>diganti</b> dengan isi <b>${esc(name)}</b>. Keadaan sekarang dibackup lebih dulu.`, danger: true, typeToConfirm: 'PULIHKAN', confirmText: 'Pulihkan' }))) return;
  const r = await apiT('adm.backup.restore', { folderId: id, konfirmasi: 'RESTORE' }, { timeout: 360000 });
  toast('success', 'Data dipulihkan', r.restored.join(', '));
  S.snap = {}; S.ws = {}; await refreshBootTa(); rerender();
};
App.bkReset = function () {
  modal({
    title: 'Kosongkan data TA ' + S.ta, icon: 'bi-exclamation-octagon',
    body: `<div class="alert-x danger mb-3"><div class="ai"><i class="bi bi-exclamation-lg" aria-hidden="true"></i></div><div class="small">Data yang dipilih dihapus. Backup dibuat lebih dulu.</div></div>
      <div class="form-check mb-2"><input class="form-check-input" type="radio" name="rsS" id="rsT" value="transaksi" checked><label class="form-check-label" for="rsT"><b>Transaksi saja</b><br><span class="small text-muted">Termasuk pengajuan, revisi, impor SP2D, dan nomor seri</span></label></div>
      <div class="form-check mb-3"><input class="form-check-input" type="radio" name="rsS" id="rsA" value="semua"><label class="form-check-label" for="rsA"><b>Semua data TA ini</b><br><span class="small text-muted">Termasuk kode anggaran dan riwayat pagu</span></label></div>
      <label class="form-label" for="rsK">Ketik <b class="mono">RESET</b> untuk melanjutkan</label><input class="form-control" id="rsK" autocomplete="off">`,
    buttons: [{ label: 'Batal', close: true }, { label: 'Kosongkan', cls: 'btn-danger', icon: 'bi-trash3', onClick: async (c) => {
      if (c.el.querySelector('#rsK').value.trim() !== 'RESET') { toast('warning', 'Ketik RESET dulu'); return; }
      const r = await apiT('adm.backup.reset', { scope: c.el.querySelector('input[name=rsS]:checked').value, konfirmasi: 'RESET' }, { timeout: 360000 });
      c.hide(); toast('success', 'Data dikosongkan', 'Backup: ' + r.backup); S.snap = {}; S.ws = {}; rerender();
    } }]
  });
};

// ═════ Tampilan ═════
// [kunci, label, jenis isian, bantuan]. Jenis: '' satu baris · ta banyak baris · yn ya/tidak · kartu pilihan kartu halaman masuk
const TAMPILAN_FORM = [
  ['Identitas dan menu samping', [['app_nama', 'Nama aplikasi'], ['app_subjudul', 'Sub judul di bawah nama'], ['app_kepanjangan', 'Kepanjangan'], ['instansi_nama', 'Nama instansi'], ['instansi_induk', 'Instansi induk']]],
  ['Header dan banner dashboard', [['header_judul', 'Judul header', '', 'Kosong berarti "Dashboard"'], ['header_ket', 'Keterangan header', '', 'Kosong berarti otomatis: Non Ops TA berjalan'], ['sapaan_aktif', 'Sapaan "Selamat pagi, …!"', 'yn'], ['kutipan_aktif', 'Kutipan di bawah sapaan', 'yn'],
    ['kutipan', 'Daftar kutipan, satu baris satu kutipan', 'kutip', 'Ditampilkan bergantian. Kosongkan untuk memakai kutipan bawaan.']]],
  ['Halaman masuk', [['teks_login_judul', 'Judul besar', 'ta'], ['teks_login_tagline', 'Kalimat di bawah judul', 'ta'], ['login_form_judul', 'Judul formulir'], ['login_form_ket', 'Keterangan formulir'], ['login_kartu', 'Tiga kartu angka', 'kartu']]],
  ['Footer', [['teks_footer', 'Teks footer', 'ta', 'Tahun, nama aplikasi, dan versi ditambahkan sendiri.']]]
];
/** Isian yang baru dikenal server v3.1. Di server lama kolomnya tampil terkunci dengan penjelasan. */
const TAMPILAN_BARU = ['header_judul', 'header_ket', 'sapaan_aktif', 'kutipan_aktif', 'kutipan', 'login_form_judul', 'login_form_ket', 'login_kartu'];
/** Server sudah versi 3.1 (mengenal penyedia AI, analisis GAP, dan pengaturan teks). */
function serverBaru() { return serverKenal('header_judul'); }
function serverKenal(k) { return (S.boot.settings || {})[k] !== undefined; }
function tpIsian(f, s) {
  const [k, label, jenis, bantu] = f, kunci = TAMPILAN_BARU.indexOf(k) >= 0 && !serverKenal(k) ? 'disabled' : '', id = 'tp_' + k, v = k === 'teks_login_judul' ? loginJudul(s) : s[k] || '', lebar = jenis === 'ta' || jenis === 'kutip' || jenis === 'kartu' ? 'col-12' : 'col-md-6';
  if (jenis === 'kartu') {
    const p = pilihanKartu(s.login_kartu === '-' ? '-' : s.login_kartu), o = [{ value: '', label: 'Jangan tampilkan' }].concat(Object.keys(KARTU_LOGIN).map(x => ({ value: x, label: KARTU_LOGIN[x].label })));
    return `<div class="col-12"><div class="form-label" id="tpKartuL">${label}</div><div class="row g-2" role="group" aria-labelledby="tpKartuL">${[0, 1, 2].map(i => `<div class="col-sm-4"><select class="form-select tp-kartu" aria-label="Kartu ${i + 1}" ${kunci} onchange="App.tpLive()">${selectOpts(o, p[i] || '')}</select></div>`).join('')}</div><div class="help">Hanya angka yang memang sudah terbuka di dashboard umum.</div></div>`;
  }
  const isi = jenis === 'yn' ? `<select class="form-select" id="${id}" data-k="${k}" ${kunci}>${selectOpts([{ value: 'Y', label: 'Tampilkan' }, { value: 'N', label: 'Sembunyikan' }], /^n/i.test(v) ? 'N' : 'Y')}</select>`
    : jenis === 'ta' || jenis === 'kutip' ? `<textarea class="form-control" rows="${jenis === 'kutip' ? 7 : 2}" id="${id}" data-k="${k}" ${kunci}>${esc(jenis === 'kutip' ? v || KUTIPAN.join('\n') : v)}</textarea>`
      : `<input class="form-control" id="${id}" data-k="${k}" value="${attr(v || (kunci ? '' : { login_form_judul: 'Masuk ke ruang kerja', login_form_ket: 'Pakai akun yang dibuat Super Admin.' }[k] || ''))}" ${kunci}>`;
  return `<div class="${lebar}"><label class="form-label" for="${id}">${esc(label)}</label>${isi}${bantu ? `<div class="help">${esc(bantu)}</div>` : ''}</div>`;
}
const TAMPILAN_DEF = { warna_primer: '#0069D9', warna_sekunder: '#0092FF', warna_navy: '#0060CC' };
PAGES['adm-tampilan'] = () => {
  const s = Object.assign({}, S.boot.settings);
  S.state.tp = { s, logo: S.boot.logo || '', logoChanged: false };
  const v = document.getElementById('view');
  v.innerHTML = admHead('Tampilan', 'Berlaku untuk semua pengunjung setelah disimpan',
    `<button type="button" class="btn btn-outline" onclick="App.tpReset()"><i class="bi bi-arrow-counterclockwise" aria-hidden="true"></i> Warna bawaan</button><button type="button" class="btn btn-primary" onclick="App.tpSave()"><i class="bi bi-check2" aria-hidden="true"></i> Simpan tampilan</button>`) + `
    <div class="row g-3"><div class="col-xl-7">
      <div class="card-x pad mb-3"><h2 class="judul-kartu mb-3">Logo</h2><div class="d-flex gap-3 align-items-center flex-wrap">
        <div class="logo-prev" id="tpLogoBox">${tpLogoHtml()}</div>
        <div class="min-w-0"><div class="d-flex gap-2 flex-wrap"><label class="btn btn-outline btn-sm mb-0" for="tpLogo"><i class="bi bi-upload" aria-hidden="true"></i> Unggah logo</label>
          <input type="file" id="tpLogo" class="d-none" accept="image/png,image/jpeg,image/webp"><button type="button" class="btn btn-ghost btn-sm text-danger" onclick="App.tpLogoDel()"><i class="bi bi-trash3" aria-hidden="true"></i> Hapus</button></div>
          <div class="help mt-1">PNG, JPG, atau WebP. Diperkecil otomatis.</div></div></div>
        <div class="mt-3"><label class="form-label" for="tp_favicon_url">Alamat ikon tab peramban, boleh kosong</label><input class="form-control" id="tp_favicon_url" data-k="favicon_url" value="${attr(s.favicon_url || '')}" placeholder="https://…/favicon.png"></div></div>
      ${serverKenal('kutipan') ? '' : `<div class="alert-x info mb-3"><div class="ai"><i class="bi bi-cloud-arrow-up" aria-hidden="true"></i></div><div><b>Sebagian isian menunggu server diperbarui</b><div class="small">Kolom sapaan, kutipan, header, dan kartu halaman masuk terbuka setelah kode Apps Script terbaru dipasang.</div></div></div>`}
      ${TAMPILAN_FORM.map(g => `<div class="card-x pad mb-3"><h2 class="judul-kartu mb-3">${g[0]}</h2><div class="row g-3">${g[1].map(f => tpIsian(f, s)).join('')}</div></div>`).join('')}
      <div class="card-x pad"><h2 class="judul-kartu mb-3">Warna dan tema</h2><div class="row g-3">
        ${[['warna_primer', 'Utama'], ['warna_sekunder', 'Pendamping'], ['warna_navy', 'Ujung gradien']].map(c => `<div class="col-sm-4"><label class="form-label" for="tp_${c[0]}">${c[1]}</label>
          <div class="input-group"><input type="color" class="form-control form-control-color" id="tpc_${c[0]}" value="${attr(s[c[0]] || TAMPILAN_DEF[c[0]])}" aria-label="Pilih warna ${c[1]}" oninput="document.getElementById('tp_${c[0]}').value=this.value;App.tpLive()">
          <input class="form-control mono" id="tp_${c[0]}" data-k="${c[0]}" value="${attr(s[c[0]] || TAMPILAN_DEF[c[0]])}" maxlength="7"><div class="invalid-msg d-none" id="tpe_${c[0]}" role="alert"></div></div></div>`).join('')}
        <div class="col-sm-6"><label class="form-label" for="tp_tema_default">Tema bawaan</label><select class="form-select" id="tp_tema_default" data-k="tema_default">${selectOpts([{ value: 'ikuti', label: 'Ikuti perangkat' }, { value: 'terang', label: 'Terang' }, { value: 'gelap', label: 'Gelap' }], s.tema_default || 'ikuti')}</select></div>
        <div class="col-sm-6"><label class="form-label" for="tp_warna_tim">Warna tim, pisahkan dengan koma</label><input class="form-control mono small" id="tp_warna_tim" data-k="warna_tim" value="${attr(s.warna_tim || '')}"></div></div></div>
    </div><div class="col-xl-5"><div class="sticky-panel"><div class="small fw-bold text-muted mb-2">Pratinjau</div><div id="tpPrev"></div></div></div></div>`;
  v.querySelectorAll('[data-k]').forEach(el => el.addEventListener('input', App.tpLive));
  document.getElementById('tpLogo').onchange = (e) => { if (e.target.files[0]) tpLogoLoad(e.target.files[0]); };
  App.tpLive();
};
function tpLogoHtml() { const l = S.state.tp.logo; return l ? `<img src="${attr(l)}" alt="Pratinjau logo">` : '<i class="bi bi-bank2" aria-hidden="true"></i>'; }
function tpRead() {
  const s = Object.assign({}, S.state.tp.s);
  document.querySelectorAll('#view [data-k]').forEach(el => { s[el.dataset.k] = el.value; });
  const kk = [...document.querySelectorAll('#view .tp-kartu')]; if (kk.length) s.login_kartu = [...new Set(kk.map(e => e.value).filter(Boolean))].join(',') || '-';
  return s;
}
/** Kontras warna terhadap putih (WCAG); tulisan tombol butuh 4,5 ke atas. */
function kontrasPutih(h) { const f = (i) => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return 1.05 / (.2126 * f(1) + .7152 * f(3) + .0722 * f(5) + .05); }
App.tpLive = function () {
  const s = tpRead(), l = S.state.tp.logo;
  const ok = (c, d) => /^#[0-9a-f]{6}$/i.test(c || '') ? c : d;
  const p = ok(s.warna_primer, TAMPILAN_DEF.warna_primer), c = ok(s.warna_sekunder, TAMPILAN_DEF.warna_sekunder), n = ok(s.warna_navy, TAMPILAN_DEF.warna_navy);
  [['warna_primer', p], ['warna_navy', n]].forEach(x => { const e = document.getElementById('tpe_' + x[0]), k = kontrasPutih(x[1]); if (e) { e.classList.toggle('d-none', k >= 4.5); e.innerHTML = '<i class="bi bi-exclamation-circle" aria-hidden="true"></i>Terlalu terang, tulisan putih di atasnya sulit dibaca. Pilih yang lebih gelap.'; } });
  ['warna_primer', 'warna_sekunder', 'warna_navy'].forEach(k => { const el = document.getElementById('tp_' + k); if (el) el.classList.toggle('is-invalid', !/^#[0-9a-f]{6}$/i.test(el.value)); const cc = document.getElementById('tpc_' + k); if (cc && /^#[0-9a-f]{6}$/i.test(el.value)) cc.value = el.value; });
  const grad = `linear-gradient(135deg, ${n}, ${p})`;
  const kt = daftarKutipan(s.kutipan), logo = `<span class="tp-logo" style="background:${grad}">${l ? `<img src="${attr(l)}" alt="">` : '<i class="bi bi-bank2" aria-hidden="true"></i>'}</span>`;
  document.getElementById('tpPrev').innerHTML = `<div class="tp-prev">
    <div class="tp-side"><div class="tp-brand">${logo}<div class="min-w-0"><b class="ellipsis d-block">${esc(s.app_nama)}</b><small class="ellipsis d-block">${esc(s.app_subjudul)}</small></div></div>
      <div class="tp-nav"><span class="on" style="background:${grad}"><i class="bi bi-grid-1x2" aria-hidden="true"></i> Dashboard</span><span><i class="bi bi-graph-up" aria-hidden="true"></i> Monitoring Anggaran</span><span><i class="bi bi-clipboard2-check" aria-hidden="true"></i> Monitoring Perwab</span></div></div>
    <div class="tp-main"><b class="d-block">${esc(s.header_judul || 'Dashboard')}</b><small class="text-muted d-block mb-2">${esc(s.header_ket || 'Non Ops TA ' + S.ta)}</small>
      <div class="tp-banner" style="background:linear-gradient(105deg, ${n}, ${p} 60%, ${c})">${/^n/i.test(s.sapaan_aktif || 'Y') ? '' : `<b>${sapaan()}, ${esc(String(S.user.nama).split(' ')[0])}!</b>`}${/^n/i.test(s.kutipan_aktif || 'Y') ? '' : `<span>${esc(kt[0])}</span>`}<i class="btn btn-xs btn-putih">Rincian Anggaran</i></div>
      <div class="tp-btns"><span class="btn btn-sm" style="background:${p};color:#fff">Simpan</span><span class="btn btn-sm btn-outline">Batal</span></div>
      <div class="tp-foot small">© ${new Date().getFullYear()} ${esc(s.teks_footer)}</div></div></div>
    <div class="small fw-bold text-muted mt-3 mb-2">Halaman masuk</div>
    <div class="login-kiri tp-masuk"><div class="lk-merek"><span class="sb-logo" style="background:${grad}">${l ? `<img src="${attr(l)}" alt="">` : '<i class="bi bi-bank2" aria-hidden="true"></i>'}</span>${esc(s.app_nama)}</div>
      <div><p class="lk-besar">${esc(loginJudul(s))}</p><p class="lk-tag">${esc(s.teks_login_tagline || LOGIN_TAG)}</p></div>${loginAngka(s.login_kartu || '')}</div>
    <p class="small text-muted mt-2 mb-0">Kutipan bergantian dari ${fmtNum(kt.length)} baris.</p>`;
};
async function tpLogoLoad(file) {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) { toast('warning', 'Format logo tidak didukung', 'Gunakan PNG, JPG, atau WEBP.'); return; }
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    const max = 256, k = Math.min(1, max / Math.max(img.width, img.height));
    const cv = document.createElement('canvas');
    cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    let data = cv.toDataURL(file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png', 0.9);
    if (data.length > 380000) data = cv.toDataURL('image/webp', 0.85);
    URL.revokeObjectURL(url);
    if (data.length > 390000) { toast('warning', 'Logo terlalu besar', 'Gunakan gambar yang lebih sederhana.'); return; }
    S.state.tp.logo = data; S.state.tp.logoChanged = true;
    document.getElementById('tpLogoBox').innerHTML = tpLogoHtml(); App.tpLive();
  };
  img.onerror = () => { URL.revokeObjectURL(url); toast('danger', 'Gagal membaca gambar'); };
  img.src = url;
}
App.tpLogoDel = function () { S.state.tp.logo = ''; S.state.tp.logoChanged = true; document.getElementById('tpLogoBox').innerHTML = tpLogoHtml(); App.tpLive(); };
App.tpReset = function () {
  Object.keys(TAMPILAN_DEF).forEach(k => { document.getElementById('tp_' + k).value = TAMPILAN_DEF[k]; document.getElementById('tpc_' + k).value = TAMPILAN_DEF[k]; });
  App.tpLive(); toast('info', 'Warna bawaan dipakai', 'Tekan Simpan tampilan untuk menerapkan.');
};
App.tpSave = async function () {
  const s = tpRead();
  const bad = ['warna_primer', 'warna_sekunder', 'warna_navy'].filter(k => !/^#[0-9a-f]{6}$/i.test(s[k]));
  if (bad.length) { toast('warning', 'Kode warna belum benar', 'Contoh #0069D9.'); return; }
  if (kontrasPutih(s.warna_primer) < 4.5 || kontrasPutih(s.warna_navy) < 4.5) { toast('warning', 'Warnanya terlalu terang', 'Tulisan putih di tombol jadi sulit dibaca.'); return; }
  if (!String(s.app_nama || '').trim()) { toast('warning', 'Nama aplikasi wajib diisi'); return; }
  const keys = ['app_nama', 'app_kepanjangan', 'app_subjudul', 'instansi_nama', 'instansi_induk', 'warna_primer', 'warna_sekunder', 'warna_navy', 'tema_default',
    'teks_login_judul', 'teks_login_tagline', 'teks_footer', 'favicon_url', 'warna_tim'].concat(TAMPILAN_BARU.filter(serverKenal));
  const payload = { settings: {} };
  keys.forEach(k => { payload.settings[k] = s[k] || ''; });
  if (payload.settings.kutipan === KUTIPAN.join('\n')) payload.settings.kutipan = '';      // kutipan bawaan tidak perlu disimpan
  if (S.state.tp.logoChanged) payload.logo = S.state.tp.logo;
  const b = await apiT('adm.tampilan.save', payload);
  S.boot = Object.assign(S.boot, b);
  S.state.tp.logoChanged = false;
  applyBranding(); applyTheme(currentTheme()); applyFavicon();
  toast('success', 'Tampilan disimpan', 'Berlaku untuk semua pengunjung.');
};
function applyFavicon() {
  const u = S.boot.settings.favicon_url;
  const href = u && /^https:\/\//.test(u) ? u : (S.boot.logo || '');
  if (!href) return; // pertahankan ikon bawaan index.html
  let l = document.querySelector('link[rel="icon"]');
  if (!l) { l = document.createElement('link'); l.rel = 'icon'; document.head.appendChild(l); }
  l.href = href;
}

// ═════ Pengaturan sistem ═════
const SET_GROUPS = [
  ['Tenggat dan batas angka', 'bi-stopwatch', ['sla_kelengkapan_hari', 'sla_pengajuan_hari', 'pengingat_hari', 'ambang_sisa_kuning', 'ambang_rekonsiliasi', 'kelipatan_revisi', 'target_serapan_tw']],
  ['Penandatangan', 'bi-pen', ['ppk_nama', 'ppk_nip', 'bendahara_nama', 'bendahara_nip', 'kota_ttd']],
  ['Satker dan kode kegiatan', 'bi-building', ['satker_kode', 'satker_nama', 'kode_unit_uraian', 'kode_keg_ops', 'kode_keg_nonops']],
  ['Data umum dan keamanan', 'bi-shield-check', ['kolom_publik', 'sesi_menit', 'backup_simpan']],
  ['Kepala BKU', 'bi-journal-text', ['bku_kementerian', 'bku_unit_org', 'bku_provinsi', 'bku_satker', 'bku_template_id', 'bku_bagikan_email']]
];
const SET_NUM = ['sla_kelengkapan_hari', 'sla_pengajuan_hari', 'pengingat_hari', 'ambang_sisa_kuning', 'ambang_rekonsiliasi', 'kelipatan_revisi', 'sesi_menit', 'backup_simpan'];
PAGES['adm-settings'] = () => withAdmin('adm.settings.get', {}, renderSettings);
function renderSettings(r) {
  S.state.set = r;
  const defs = {}; r.defs.forEach(d => { defs[d.key] = d; });
  const s = r.settings;
  const field = (k) => {
    const d = defs[k] || { ket: k, def: '' };
    const v = s[k] === undefined ? d.def : s[k];
    let input;
    if (k === 'bku_bagikan_email') input = `<select class="form-select" id="st_${k}" data-k="${k}">${selectOpts([{ value: 'Y', label: 'Ya' }, { value: 'N', label: 'Tidak' }], v)}</select>`;
    else if (k === 'kolom_publik') input = `<div class="d-flex flex-wrap gap-3 pt-1" id="st_${k}">${['tempat', 'no_st', 'tgl_st', 'kode_anggaran', 'no_spp'].map(c => `<div class="form-check"><input class="form-check-input kp" type="checkbox" id="kp_${c}" value="${c}" ${String(v).split(',').includes(c) ? 'checked' : ''}><label class="form-check-label small" for="kp_${c}">${c}</label></div>`).join('')}</div>`;
    else input = `<input class="form-control ${/nip|kode|_id$/.test(k) ? 'mono' : ''}" id="st_${k}" data-k="${k}" ${SET_NUM.includes(k) ? 'type="number" min="0"' : ''} value="${attr(v)}">`;
    return `<div class="${k === 'kolom_publik' || /^bku_(kementerian|unit|satker)|template/.test(k) ? 'col-12' : 'col-md-6'}"><label class="form-label" for="st_${k}">${esc(d.ket)}</label>${input}</div>`;
  };
  document.getElementById('view').innerHTML = admHead('Pengaturan Sistem', 'Mengubah batas hari ikut menghitung ulang semua tenggat',
    `<button type="button" class="btn btn-primary" onclick="App.setSave()"><i class="bi bi-check2" aria-hidden="true"></i> Simpan pengaturan</button>`) + `
    <div class="row g-3"><div class="col-xl-8">${isSA() ? '<div class="card-x pad mb-3" id="aiSet"></div>' : ''}${SET_GROUPS.map(g => `<div class="card-x pad mb-3"><h2 class="judul-kartu mb-3">${g[0]}</h2><div class="row g-3">${g[2].map(field).join('')}</div></div>`).join('')}
      <div class="card-x pad mb-3"><h2 class="judul-kartu mb-3">Letak sel template BKU</h2>
        <p class="small text-muted">Kosongkan untuk memakai tata letak bawaan. Hanya perlu diisi bila template BKU-nya diganti.</p>
        <textarea class="form-control mono small" id="st_bku_map" aria-label="Letak sel template BKU" data-k="bku_map" rows="10" spellcheck="false">${esc(s.bku_map ? JSON.stringify(JSON.parse(s.bku_map), null, 2) : '')}</textarea>
        <div class="d-flex gap-2 mt-2"><button type="button" class="btn btn-sm btn-outline" onclick="App.setBkuCheck()"><i class="bi bi-check2-square" aria-hidden="true"></i> Periksa</button><span class="small align-self-center" id="bkuMsg"></span></div></div></div>
    <div class="col-xl-4"><div class="sticky-panel"><div class="card-x pad" id="sysInfo">${'<div class="sk sk-line"></div>'.repeat(5)}</div></div></div></div>`;
  loadSysInfo(); muatAiSet();
}
/** Kartu AI: saklar, model, batas harian, kunci tersamar, dan pemakaian bulan ini. */
function muatAiSet() { if (!isSA()) return; if (S.state.rahasia) drawAiSet(); api('sistem.rahasiaInfo', {}, { silent: true }).then(x => { S.state.rahasia = x; drawAiSet(); }).catch(() => null); }
function drawAiSet() {
  const el = document.getElementById('aiSet'), x = S.state.rahasia; if (!el || !x) return;
  if (serverBaru()) {
    const nyala = S.boot.settings.ai_aktif === 'Y';
    el.innerHTML = `<div class="d-flex flex-wrap align-items-center gap-3"><div class="flex-grow-1"><h2 class="judul-kartu">Baca foto dan analisis AI ${badge(nyala ? 'success' : 'neutral', nyala ? 'Menyala' : 'Mati')}</h2><p class="small text-muted mb-0">Penyedia, urutan, model, kunci API, dan batas harian diatur di halamannya sendiri.</p></div><button type="button" class="btn btn-outline" onclick="App.go('adm-ai')"><i class="bi bi-stars" aria-hidden="true"></i> Buka Penyedia AI</button></div>`;
    return;
  }
  const s = S.state.set.settings, k = x.rahasia.GEMINI_API_KEY, p = x.ai, on = (S.boot.settings.ai_aktif || s.ai_aktif) === 'Y';
  el.innerHTML = `<div class="d-flex align-items-start gap-3 mb-2"><div class="flex-grow-1"><h2 class="judul-kartu">Baca foto dan analisis AI</h2><p class="small text-muted mb-0">Foto kuitansi dikirim ke Google Gemini untuk dibaca, tidak disimpan di aplikasi.</p></div><div class="form-switch"><input class="form-check-input" type="checkbox" role="switch" id="aiOn" ${on ? 'checked' : ''} ${k.ada ? '' : 'disabled'} onchange="App.aiSaklar(this.checked)"><label class="form-check-label" for="aiOn">${on ? 'Menyala' : 'Mati'}</label></div></div>
    <div class="row g-3"><div class="col-12">${rahasiaHtml('GEMINI_API_KEY', k, 'Buat di aistudio.google.com dengan penagihan aktif. Pada kunci gratis, isi dokumen bisa dipakai Google untuk memperbaiki produknya. Setelah disimpan, kuncinya tidak bisa dilihat lagi di sini.')}</div>
    <div class="col-md-5"><label class="form-label" for="st_ai_model">Model utama</label><input class="form-control mono" id="st_ai_model" data-k="ai_model" value="${attr(s.ai_model)}"></div><div class="col-md-4"><label class="form-label" for="st_ai_model_cadangan">Model cadangan</label><input class="form-control mono" id="st_ai_model_cadangan" data-k="ai_model_cadangan" value="${attr(s.ai_model_cadangan)}"></div><div class="col-md-3"><label class="form-label" for="st_ai_batas_harian">Batas per orang per hari</label><input type="number" min="0" class="form-control" id="st_ai_batas_harian" data-k="ai_batas_harian" value="${attr(s.ai_batas_harian)}"></div></div>
    <p class="small text-muted mb-0 mt-3">Bulan ini ${p.jumlah ? `dipakai ${fmtNum(p.jumlah)} kali untuk ${fmtNum(p.halaman)} halaman, ${fmtNum(p.token_masuk + p.token_keluar)} token${p.gagal ? ', ' + fmtNum(p.gagal) + ' gagal' : ''}` : 'belum dipakai'}.</p>`;
}
App.aiSaklar = async function (on) {
  try { const r = await api('adm.settings.save', { settings: { ai_aktif: on ? 'Y' : 'N' } }); S.state.set = r; S.boot.settings.ai_aktif = r.settings.ai_aktif; toast('success', on ? 'AI menyala' : 'AI dimatikan'); } catch (e) { toast('danger', 'Belum bisa diubah', e.message); }
  drawAiSet();
};
async function loadSysInfo(action) {
  const box = document.getElementById('sysInfo');
  try {
    const i = await api(action || 'adm.system.info', {}, { silent: !action, timeout: 120000 });
    if (!document.getElementById('sysInfo')) return;
    const need = [['trgHarian', 'Tenggat harian'], ['trgMingguan', 'Backup mingguan'], ['trgBulanan', 'Kalender libur'], ['trgPagi', 'Pengingat pagi']];
    box.innerHTML = `<h2 class="judul-kartu mb-3">Informasi sistem</h2>
      <dl class="kv small"><dt>Versi</dt><dd>${esc(i.version)}</dd><dt>Template BKU</dt><dd>${i.bkuTemplate ? 'Template sendiri' : 'Bawaan'}</dd>
        <dt>Tugas otomatis</dt><dd>${need.map(t => i.triggers.includes(t[0]) ? badge('success', t[1]) : badge('danger', t[1] + ' mati')).join(' ')}</dd></dl>
      <div class="d-grid gap-2 mt-3">${i.urls.folder ? `<a class="btn btn-sm btn-outline" href="${attr(i.urls.folder)}" target="_blank" rel="noopener"><i class="bi bi-folder2-open" aria-hidden="true"></i> Folder di Google Drive</a>` : ''}
        <a class="btn btn-sm btn-outline" href="${attr(i.urls.master)}" target="_blank" rel="noopener"><i class="bi bi-database" aria-hidden="true"></i> Database induk</a>
        ${i.urls.ta.map(t => `<a class="btn btn-sm btn-outline" href="${attr(t.url)}" target="_blank" rel="noopener"><i class="bi bi-table" aria-hidden="true"></i> Database TA ${t.tahun}</a>`).join('')}
        <button type="button" class="btn btn-sm btn-outline" onclick="loadSysInfo('adm.system.triggers')"><i class="bi bi-alarm" aria-hidden="true"></i> Pasang ulang tugas otomatis</button>
        <button type="button" class="btn btn-sm btn-outline" onclick="App.setRecalc()"><i class="bi bi-arrow-repeat" aria-hidden="true"></i> Hitung ulang semua tenggat</button></div>`;
  } catch (e) { if (box) box.innerHTML = `<div class="small text-danger">${esc(e.message)}</div>`; }
}
App.setRecalc = async function () {
  const r = await apiT('adm.system.recalc', {});
  toast('success', 'Selesai', r.berubah + ' transaksi diperbarui.'); Sync.run({ force: true, segar: true });
};
App.setBkuCheck = function () {
  const el = document.getElementById('st_bku_map'), msg = document.getElementById('bkuMsg');
  if (!el.value.trim()) { msg.innerHTML = badge('info', 'Memakai tata letak bawaan'); return true; }
  try {
    const m = JSON.parse(el.value);
    if (!m.kolom || !m.kepala || !m.baris_awal) throw new Error('Bagian kepala, kolom, atau baris_awal belum ada');
    msg.innerHTML = badge('success', 'Bisa dipakai'); el.classList.remove('is-invalid'); return true;
  } catch (e) { msg.innerHTML = badge('danger', e.message); el.classList.add('is-invalid'); return false; }
};
App.setSave = async function () {
  if (!App.setBkuCheck()) { toast('warning', 'Letak sel BKU belum benar'); return; }
  const out = {};
  document.querySelectorAll('#view [data-k]').forEach(el => { out[el.dataset.k] = el.value.trim(); });
  out.kolom_publik = [...document.querySelectorAll('#view .kp:checked')].map(c => c.value).join(',');
  const tw = String(out.target_serapan_tw || '').split(',').map(Number);
  if (tw.length !== 4 || tw.some(x => !isFinite(x) || x < 0 || x > 100)) { toast('warning', 'Target triwulan belum benar', 'Isi empat angka persen, misalnya 15,40,60,93.'); return; }
  const sesi = Number(out.sesi_menit);
  if (!(sesi >= 10 && sesi <= 360)) { toast('warning', 'Lama masuk harus 10 sampai 360 menit'); return; }
  const r = await apiT('adm.settings.save', { settings: out }, { timeout: 360000 });
  toast('success', 'Pengaturan disimpan');
  const b = await api('pub.bootstrap', {}, { silent: true }); S.boot = Object.assign(S.boot, b); Sync.markStale();
  renderSettings(r);
};

// ═════ Log aktivitas ═════
PAGES['adm-log'] = () => {
  S.state.logF = S.state.logF || { from: '', to: '', username: '', aksi: '', entitas: '', q: '' };
  document.getElementById('view').innerHTML = admHead('Log Aktivitas', 'Siapa mengubah apa, dan kapan',
    `<button type="button" class="btn btn-outline" onclick="App.logExport()"><i class="bi bi-file-earmark-excel" aria-hidden="true"></i> Unduh Excel</button>`) + `
    <div class="card-x mb-3 no-print"><div class="filter-bar">
      <div class="f-item narrow"><label for="lgF">Dari</label><input type="date" id="lgF" class="form-control" value="${attr(S.state.logF.from)}"></div>
      <div class="f-item narrow"><label for="lgT">Sampai</label><input type="date" id="lgT" class="form-control" value="${attr(S.state.logF.to)}"></div>
      <div class="f-item"><label for="lgU">Pengguna</label><input id="lgU" class="form-control" value="${attr(S.state.logF.username)}" placeholder="Nama akun"></div>
      <div class="f-item"><label for="lgA">Aksi</label><select id="lgA" class="form-select"><option value="">Semua</option>${Object.keys(LOG_AKSI).map(a => `<option value="${a}">${LOG_AKSI[a]}</option>`).join('')}</select></div>
      <div class="f-item wide"><label for="lgQ">Cari</label><input id="lgQ" class="form-control" value="${attr(S.state.logF.q)}" placeholder="Kata di ringkasan"></div>
      <button type="button" class="btn btn-primary align-self-end" onclick="App.logLoad()">Terapkan</button></div></div>
    <div class="card-x"><div class="card-h"><span class="small text-muted" id="lgInfo"></span></div><div id="tblLog">${skeleton('table')}</div></div>`;
  App.logLoad();
};
const LOG_AKSI = { CREATE: 'Tambah', UPDATE: 'Ubah', DELETE: 'Hapus', RESTORE: 'Pulihkan', LOGIN: 'Masuk', LOGOUT: 'Keluar', LOGIN_GAGAL: 'Gagal masuk', CEKLIS: 'Ceklis', TAG_METODE: 'Tag metode', GENERATE: 'Buat pengajuan', BERKAS: 'Berkas siap', BERKAS_GAGAL: 'Berkas gagal', FINAL: 'Finalkan', BATAL: 'Batalkan', IMPORT: 'Impor', MIGRASI: 'Pindah data', SALIN_V2: 'Salin dari v2.2', BACKUP: 'Backup', RESET: 'Kosongkan data', PAGU_TERBIT: 'Pagu terbit', UNLOCK: 'Buka kunci', TRIGGER: 'Tugas otomatis', RECALC: 'Hitung ulang', RAHASIA: 'Ganti kunci', PEMETAAN: 'Pemetaan', SPP_BATCH: 'Isi No. SPP', SP2D_BATCH: 'Isi SP2D', TF_BATCH: 'Isi transfer', NOTIF_UJI: 'Uji WhatsApp', NOTIF_ULANG: 'Kirim ulang WhatsApp', NOTIF_BATAL: 'Batalkan WhatsApp' };
function logAksi(a) { return LOG_AKSI[a] || String(a || '').toLowerCase().replace(/_/g, ' ').replace(/^./, c => c.toUpperCase()); }
App.logLoad = async function () {
  const g = (id) => (document.getElementById(id) || {}).value || '';
  S.state.logF = { from: g('lgF'), to: g('lgT'), username: g('lgU').trim(), aksi: g('lgA').trim().toUpperCase(), entitas: '', q: g('lgQ').trim() };
  try {
    const r = await api('adm.log.list', { filter: S.state.logF, limit: 1000 });
    if (S.route !== 'adm-log') return;
    S.state.logRows = r.rows.map((l, i) => Object.assign({ id: 'l' + i }, l));
    document.getElementById('lgInfo').textContent = `${fmtNum(r.rows.length)} catatan terbaru dari ${fmtNum(r.total)}`;
    Tbl.render('tblLog', {
      rows: S.state.logRows, pageSize: 50, defaultSort: { key: 'ts', dir: -1 }, emptyText: 'Tidak ada log',
      cols: [
        { key: 'ts', label: 'Waktu', render: l => `<span class="nowrap">${esc(tglPendek(l.ts))}</span><div class="cell-sub">${esc(String(l.ts).slice(11, 16))}</div>` },
        { key: 'username', label: 'Pengguna', render: l => `<b class="small">${esc(l.username || 'sistem')}</b>` },
        { key: 'aksi', label: 'Aksi', render: l => badge(/DELETE|RESET|GAGAL/.test(l.aksi) ? 'danger' : /CREATE|RESTORE/.test(l.aksi) ? 'success' : 'neutral', logAksi(l.aksi), { icon: 'bi-dot' }) },
        { key: 'ringkasan', label: 'Ringkasan', render: l => `<span class="clamp-2">${esc(l.ringkasan)}</span><div class="cell-sub">${esc(V2_NAMA[l.entitas] || String(l.entitas || '').toLowerCase().replace(/_/g, ' '))}</div>` },
        { key: '_d', label: '', noSort: true, render: l => l.data_sebelum || l.data_sesudah ? iconBtn('bi-eye', 'Lihat perubahan', `App.logDetail('${l.id}')`) : '' }
      ]
    });
  } catch (e) { const t = document.getElementById('tblLog'); if (t) t.innerHTML = `<div class="p-3 small text-danger">${esc(e.message)}</div>`; }
};
App.logDetail = function (id) {
  const l = S.state.logRows.find(x => x.id === id);
  const b = jsonSafe(l.data_sebelum), a = jsonSafe(l.data_sesudah);
  const diff = b && a && !Array.isArray(a) ? logDiffHtml(l).replace('<details class="small mt-1">', '<details class="small mt-1" open>') : '';
  modal({ title: logAksi(l.aksi), icon: 'bi-clock-history', size: 'lg',
    body: `<div class="small text-muted mb-2">${esc(tglPendek(l.ts))} ${esc(String(l.ts).slice(11, 16))}, ${esc(l.username)}. ${esc(l.ringkasan)}</div>${diff ||
      `<div class="row g-2"><div class="col-md-6"><div class="small fw-bold mb-1">Sebelum</div><pre class="code-box">${esc(b ? JSON.stringify(b, null, 2) : 'kosong')}</pre></div><div class="col-md-6"><div class="small fw-bold mb-1">Sesudah</div><pre class="code-box">${esc(a ? JSON.stringify(a, null, 2) : 'kosong')}</pre></div></div>`}`,
    buttons: [{ label: 'Tutup', close: true }] });
};
function jsonSafe(s) { if (!s) return null; if (typeof s === 'object') return s; try { return JSON.parse(s); } catch (e) { return { nilai: s }; } }
App.logExport = async function () {
  const rows = S.state.logRows || [];
  if (!rows.length) { toast('info', 'Tidak ada log untuk diekspor'); return; }
  const XLSX = await ensureXlsx();
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows.map(l => ({ Waktu: l.ts, Pengguna: l.username, Aksi: l.aksi, Entitas: l.entitas, ID: l.entitas_id, Ringkasan: l.ringkasan, Sebelum: typeof l.data_sebelum === 'object' ? JSON.stringify(l.data_sebelum) : l.data_sebelum, Sesudah: typeof l.data_sesudah === 'object' ? JSON.stringify(l.data_sesudah) : l.data_sesudah }))), 'Log');
  XLSX.writeFile(wb, 'Log_Aktivitas_TA' + S.ta + '_' + todayISO() + '.xlsx');
};

// ── Data yang digambar menu admin (termasuk hasil simpan) selalu disimpan ke cache menu ──
(function () {
  const W = (action, fn) => function (r) {
    try {
      const k = AdmCache.key(action, {});
      if (r && typeof r === 'object' && !(AdmCache.mem[k] && AdmCache.mem[k].data === r)) AdmCache.set(k, r);
      S.admShown = S.route;
    } catch (e) { /* abaikan */ }
    return fn.apply(this, arguments);
  };
  renderUsers = W('adm.users.list', renderUsers);
  renderAkses = W('adm.roles.get', renderAkses);
  renderMaster = W('adm.master.get', renderMaster);
  renderAdmAng = W('adm.ang.list', renderAdmAng);
  renderTa = W('adm.ta.list', renderTa);
  renderBackup = W('adm.backup.list', renderBackup);
  renderSettings = W('adm.settings.get', renderSettings);
})();
