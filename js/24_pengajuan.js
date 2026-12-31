/* ── 24 · PENGAJUAN: LS, BKU GUP, MONITORING AJUAN, STATUS SPP/SP2D ──── */
// Tiga langkah: pilih transaksi, periksa, berkas. Data disimpan lebih dulu, berkas dibuat setelahnya (PRD F6).

function langkahAju(n, nama) {
  return `<ol class="langkah mb-3" aria-label="Langkah">${(nama || ['Pilih transaksi', 'Periksa', 'Berkas']).map((t, i) => `<li class="${i + 1 < n ? 'lewat' : i + 1 === n ? 'kini' : ''}" ${i + 1 === n ? 'aria-current="step"' : ''}><span class="o">${i + 1 < n ? '<i class="bi bi-check-lg" aria-hidden="true"></i>' : i + 1}</span>${t}</li>`).join('')}</ol>`;
}
/** Bilah bawah: jumlah dan total berjalan selalu terlihat. */
function bilahAju(isi, tombol) { return `<div class="aju-bawah" role="region" aria-label="Ringkasan pilihan"><div aria-live="polite">${isi}</div><div class="ms-auto d-flex gap-2">${tombol}</div></div>`; }
function dasarTrx(t) {
  if (t.jenis === 'PLSG') return `Kuitansi ${esc(t.no_kuitansi || 'belum diisi')}${t.tgl_kuitansi ? ', ' + esc(tglPendek(t.tgl_kuitansi)) : ''}`;
  if (t.jenis === 'SKT') return `SK ${esc(t.no_sk || 'belum diisi')}${t.bulan_pembayaran ? ', ' + esc(bulanNama(t.bulan_pembayaran)) + ' ' + esc(t.tahun_pembayaran || '') : ''}`;
  return `ST ${esc(t.no_st || 'belum diisi')}${t.tgl_st ? ', ' + esc(tglPendek(t.tgl_st)) : ' <span class="neg">tanggal ST kosong</span>'}`;
}
const kolomAju = (tag) => [
  { key: 'uraian', label: 'Kegiatan', width: '260px', render: t => `<b class="clamp-2">${esc(t.uraian)}</b><div class="cell-sub">${esc(t.no_register)}${t.jenis === 'JP' && (t.nama_narasumber || t.penerima) ? ' · ' + esc(t.nama_narasumber || t.penerima) : ''}</div>` },
  { key: 'tgl_mulai', label: 'Tanggal', render: t => `<span class="nowrap">${esc(tglRentang(t.tgl_mulai, t.tgl_selesai))}</span>` },
  { key: '_dasar', label: 'Dasar', noSort: true, render: t => `<span class="small">${dasarTrx(t)}</span>` },
  { key: 'tim_id', label: 'Tim', sortVal: t => M.timKode(t.tim_id), render: t => t.tim_id ? chipTim(t.tim_id) : '<span class="chip-tim">Ops</span>' }
].concat(tag ? [{ key: 'metode_perwab', label: 'Metode', render: t => badge(t.metode_perwab === 'LSB' ? 'primary' : 'violet', t.metode_perwab === 'LSB' ? 'LS Bendahara' : 'LS Pihak Ketiga', { icon: 'bi-tag' }) }] : [{ key: 'pajak', label: 'Pajak', align: 'r', render: t => t.pajak ? rp(t.pajak) : '0' }])
  .concat([{ key: 'nilai', label: 'Nilai', align: 'r', render: t => `<b>${rp(t.nilai)}</b>` }]);
const kartuAju = (cid) => (t) => { const sel = Tbl.selected(cid).indexOf(t.id) >= 0; return `<div class="trx-card ${sel ? 'sel' : ''}" data-k="${attr(t.id)}"><label class="tc-top" style="cursor:pointer"><input type="checkbox" class="form-check-input m-0" data-chk="${attr(t.id)}" ${sel ? 'checked' : ''} aria-label="Pilih ${attr(t.uraian)}"><span class="tc-reg">${esc(t.no_register)}</span><b class="ms-auto angka">${rpText(t.nilai)}</b></label><b class="clamp-3">${esc(t.uraian)}</b><div class="small text-muted mt-1">${dasarTrx(t)}</div></div>`; };
function ajuCatatan(unregN, belumTag) {
  const b = (jenis, icon, judul, teks, tombol, fn) => `<div class="alert-x ${jenis} mb-3"><div class="ai"><i class="bi ${icon}" aria-hidden="true"></i></div><div class="flex-grow-1"><b>${judul}</b><div class="small">${teks}</div></div><button type="button" class="btn btn-sm btn-outline" onclick="${fn}">${tombol}</button></div>`;
  return (unregN ? b('info', 'bi-exclamation-diamond', `${fmtNum(unregN)} transaksi belum ada register`, 'Isi nomor register dari Digika dulu, baru bisa diajukan.', 'Lihat', "App.go('perwab',{perwab:'UNREG'})") : '') +
    (belumTag ? b('info', 'bi-tag', `${fmtNum(belumTag)} berkas lengkap belum ditag metode`, 'Tag metodenya supaya muncul di sini.', 'Tag metode', "App.go('perwab',{siap:1})") : '');
}

// ═════ Pengajuan LS ═════
PAGES['aju-ls'] = () => withWs(renderLs, true);
App.lsAtur = function (o) { const st = S.state.ls; if (o.jenis && o.jenis !== st.jenis) Tbl.clearSel('tblLs'); Object.assign(st, o); if (!('langkah' in o)) st.preview = null; rerender(); };
function renderLs(w) {
  const st = S.state.ls = S.state.ls || { jenis: '', metode: '', q: '', langkah: 1, preview: null };
  const judul = (sub) => pageHead({ title: 'Pengajuan LS', sub });
  if (st.langkah === 3 && st.hasil) return renderHasilAju(judul('Data tersimpan, berkas menyusul'), st, 'ls');
  const siap = w.trx.filter(t => t.status_kelengkapan === 'LENGKAP' && !t.batch_id && t.status_perwab === 'PROSES'), ls = siap.filter(t => ['LSB', 'LSP'].indexOf(t.metode_perwab) >= 0), cand = ls.filter(t => !isUnreg(t.no_register)), cnt = groupSum(cand, t => t.jenis);
  if (!st.jenis) st.jenis = ['SPD', 'JP', 'PLSG', 'SKT'].find(j => cnt[j]) || 'SPD';
  if (st.langkah === 2 && st.preview) return renderLsPeriksa(judul('Cek uraian SPP dan rekapnya sebelum disimpan'), st, w);
  st.langkah = 1;
  const rows = cand.filter(t => t.jenis === st.jenis && (!st.metode || t.metode_perwab === st.metode) && (!st.q || (t.uraian + ' ' + t.no_register).toLowerCase().indexOf(st.q.toLowerCase()) >= 0));
  document.getElementById('view').innerHTML = judul('Satu pengajuan untuk satu jenis pengeluaran dan satu metode') + langkahAju(1) + ajuCatatan(ls.length - cand.length, siap.filter(t => !t.metode_perwab).length) + `
    <section class="card-x"><div class="filter-bar f-aju"><div class="seg seg-4" role="group" aria-label="Jenis pengeluaran">${['SPD', 'JP', 'PLSG', 'SKT'].map(j => `<button type="button" class="${st.jenis === j ? 'on' : ''}" aria-pressed="${st.jenis === j}" title="${attr(M.jenisNama(j))}" onclick="App.lsAtur({jenis:'${j}'})">${j} <small>${cnt[j] || 0}</small></button>`).join('')}</div>
      <select class="form-select" style="max-width:210px" aria-label="Metode" id="lsMet" onchange="App.lsAtur({metode:this.value})">${selectOpts([{ value: 'LSB', label: 'LS Bendahara' }, { value: 'LSP', label: 'LS Pihak Ketiga' }], st.metode, { empty: 'Semua metode LS' })}</select>
      <input class="form-control" type="search" id="lsQ" style="max-width:260px" placeholder="Cari kegiatan atau register" aria-label="Cari kegiatan atau register" value="${attr(st.q)}" onchange="App.lsAtur({q:this.value})"></div><div id="tblLs"></div></section><div id="lsBawah"></div>`;
  Tbl.render('tblLs', { rows, selectable: true, pageSize: 100, card: kartuAju('tblLs'), emptyIcon: 'bi-inbox', emptyText: 'Belum ada berkas ' + st.jenis + ' yang siap', emptySub: 'Yang muncul di sini sudah lengkap, bertag LS, dan belum diajukan.', onSelect: () => { st.preview = null; lsBawah(); }, cols: kolomAju(true) });
  lsBawah();
}
function lsBawah() {
  const el = document.getElementById('lsBawah'), w = ws(); if (!el) return;
  const sel = Tbl.selected('tblLs').map(i => w.byId[i]).filter(Boolean), campur = new Set(sel.map(t => t.metode_perwab)).size > 1, tanpaSt = sel.filter(t => (t.jenis === 'SPD' || t.jenis === 'JP') && !t.tgl_st).length;
  if (sel.length && !campur) lsSiapkan(sel.map(t => t.id));
  el.innerHTML = !sel.length ? '' : bilahAju(`<b class="angka">${rpText(sumBy(sel, t => t.nilai))}</b><span>${fmtNum(sel.length)} transaksi${campur ? '. <span class="neg">Pilih satu metode saja, LS Bendahara atau LS Pihak Ketiga</span>' : tanpaSt ? `. <span class="neg">${tanpaSt} belum punya tanggal ST</span>` : ''}</span>`,
    `<button type="button" class="btn btn-ghost" onclick="Tbl.clearSel('tblLs');Tbl.semua();lsBawah()">Batal pilih</button><button type="button" class="btn btn-primary" id="lsLanjut" ${campur ? 'disabled' : ''} onclick="App.lsPreview()">Periksa <i class="bi bi-arrow-right" aria-hidden="true"></i></button>`);
}
/** Uraian SPP disusun lebih dulu di latar begitu pilihan berhenti berubah, supaya tombol Periksa langsung terbuka. */
const LS_SIAP = { kunci: '', p: null, t: null };
function lsKunci(ids) { return S.ta + '|' + WRITE_EPOCH + '|' + ids.slice().sort().join(','); }
function lsAmbil(ids) {
  const k = lsKunci(ids);
  if (LS_SIAP.kunci !== k || !LS_SIAP.p) { LS_SIAP.kunci = k; LS_SIAP.p = api('batch.lsPreview', { ids }, { silent: true }); LS_SIAP.p.catch(() => { if (LS_SIAP.kunci === k) LS_SIAP.p = null; }); }
  return LS_SIAP.p;
}
function lsSiapkan(ids) { clearTimeout(LS_SIAP.t); LS_SIAP.t = setTimeout(() => { if (S.route === 'aju-ls' && lsKunci(Tbl.selected('tblLs')) === lsKunci(ids)) lsAmbil(ids); }, 900); }
App.lsPreview = async function () {
  const st = S.state.ls, b = document.getElementById('lsLanjut') || document.getElementById('lsUlang');
  if (b) { b.disabled = true; b.innerHTML = '<span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Menyusun…'; }
  try { st.preview = JSON.parse(JSON.stringify(await lsAmbil(Tbl.selected('tblLs')))); st.preview.asli = st.preview.uraian; st.langkah = 2; } catch (e) { toast('danger', 'Uraian SPP belum bisa disusun', e.message); }
  if (S.route === 'aju-ls') { rerender(); window.scrollTo({ top: 0 }); }
};
function renderLsPeriksa(kepala, st) {
  const pv = st.preview;
  document.getElementById('view').innerHTML = kepala + langkahAju(2) + `<div class="aju-2"><section class="card-x pad"><h2 class="judul-kartu mb-2"><label for="lsUraian">Uraian SPP</label></h2>
      <textarea class="form-control" id="lsUraian" rows="9" oninput="S.state.ls.preview.uraian=this.value">${esc(pv.uraian)}</textarea>
      <div class="d-flex gap-2 mt-2"><button type="button" class="btn btn-sm btn-outline" onclick="copyText(document.getElementById('lsUraian').value)"><i class="bi bi-clipboard" aria-hidden="true"></i> Salin</button><button type="button" class="btn btn-sm btn-ghost" onclick="S.state.ls.preview.uraian=S.state.ls.preview.asli;App.rerender()">Kembalikan susunan awal</button></div></section>
    <section class="card-x"><div class="card-h"><h2 class="judul-kartu">Rekap ${esc(M.jenisNama(pv.jenis))}</h2>${badge(pv.metode === 'LSB' ? 'primary' : 'violet', pv.metode === 'LSB' ? 'LS Bendahara' : 'LS Pihak Ketiga', { icon: 'bi-tag' })}</div>
      <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th scope="col">No</th><th scope="col">Kegiatan</th><th scope="col">Kode anggaran</th><th scope="col" class="r">Nilai</th></tr></thead><tbody>${pv.rekap.map(r => `<tr><td>${r.no}</td><td style="min-width:200px">${esc(r.uraian)}<div class="cell-sub">${esc(r.no_register)}</div></td><td class="mono small"><span class="kode-wrap">${kodeWbr(r.kode_anggaran)}</span></td><td class="r">${rp(r.nilai)}</td></tr>`).join('')}</tbody><tfoot><tr><td colspan="3">Total</td><td class="r">${rp(pv.total)}</td></tr></tfoot></table></div></section></div>` +
    bilahAju(`<b class="angka">${rpText(pv.total)}</b><span>${fmtNum(pv.rekap.length)} transaksi. Bisa dibatalkan selama belum ada No. SPP</span>`, `<button type="button" class="btn btn-outline" onclick="App.lsAtur({langkah:1})">Kembali</button><button type="button" class="btn btn-primary" id="lsSaveBtn" onclick="App.lsSave()">Buat pengajuan</button>`);
}
App.lsSave = async function () {
  const st = S.state.ls, ids = Tbl.selected('tblLs'), b = document.getElementById('lsSaveBtn');
  if (!ids.length) { App.lsAtur({ langkah: 1 }); return; }
  if (b) { b.disabled = true; b.innerHTML = '<span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Menyimpan…'; }
  try {
    const r = await api('batch.lsSave', { ids, uraian: st.preview.uraian.trim() });
    st.hasil = { id: r.batch.batch_id, berkas: null }; st.langkah = 3; st.preview = null; Tbl.clearSel('tblLs');
    afterWrite({ rows: r.rows, batch: r.batch });
    buatBerkas(r.batch.batch_id, true);
  } catch (e) { toast('danger', 'Pengajuan belum tersimpan', e.message); if (b) { b.disabled = false; b.textContent = 'Buat pengajuan'; } }
};

// ═════ Berkas pengajuan (dibuat setelah data tersimpan) ═════
const BERKAS = {};   // batch_id → {jalan, hasil, galat} untuk tab ini
/** Minta server membuat PDF/BKU. Pengguna boleh pindah menu; hasilnya menunggu di Monitoring Ajuan. */
async function buatBerkas(id, unduh) {
  if (BERKAS[id] && BERKAS[id].jalan) return;
  const x = BERKAS[id] = { jalan: true }, gambar = () => { if (['aju-ls', 'aju-bku', 'aju-riwayat'].indexOf(S.route) >= 0) rerender(); };
  gambar();
  try {
    const r = await api('batch.buatBerkas', { batch_id: id }, { silent: true, timeout: 360000 });
    x.hasil = r; wsBatchUpsert(r.batch);
    if (unduh && r.pdf && r.batch.kelompok === 'LS') downloadB64(r.pdf.name, r.pdf.b64, 'application/pdf');
    toast('success', 'Berkas ' + r.batch.label + ' siap', r.batch.kelompok === 'LS' ? 'PDF sudah diunduh.' : '');
  } catch (e) {
    x.galat = e.message; if (e.data && e.data.batch) wsBatchUpsert(e.data.batch);
    toast('warning', 'Berkas belum jadi', 'Datanya sudah aman. Tekan "Buat ulang berkas" untuk mencoba lagi.');
  }
  x.jalan = false; saveWsLocal(S.ta); gambar();
}
App.buatBerkas = (id) => buatBerkas(id);
function stBerkas(b) {
  const x = BERKAS[b.batch_id];
  if (b.historis || b.status === 'DIBATALKAN') return '';
  if (x && x.jalan) return 'JALAN';
  if (b.status_berkas === 'GAGAL' || (b.status_berkas === 'MENYIAPKAN' && Date.now() - new Date(String(b.updated_at || '').replace(' ', 'T')).getTime() > 180000)) return 'ULANG';
  return b.status_berkas === 'MENYIAPKAN' ? 'JALAN' : 'SIAP';
}
App.unduhHasil = function (id, jenis) { const h = (BERKAS[id] || {}).hasil; if (h && h[jenis]) downloadB64(h[jenis].name, h[jenis].b64, jenis === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); else App.batchFile(id, jenis); };
function renderHasilAju(kepala, st, kunci) {
  const b = ((ws() || {}).batches || []).find(x => x.batch_id === st.hasil.id);
  if (!b) { st.langkah = 1; st.hasil = null; rerender(); return; }
  const s = stBerkas(b), h = (BERKAS[b.batch_id] || {}), url = (h.hasil || {}).sheetUrl || (b.file_sheet_id ? 'https://docs.google.com/spreadsheets/d/' + b.file_sheet_id + '/edit' : '');
  document.getElementById('view').innerHTML = kepala + langkahAju(3) + `<section class="card-x pad selesai"><span class="k-icon ${s === 'JALAN' ? 'tone-primary' : s === 'ULANG' ? 'tone-due' : 'tone-success'}">${s === 'JALAN' ? '<span class="spinner-border" aria-hidden="true"></span>' : `<i class="bi ${s === 'ULANG' ? 'bi-exclamation-lg' : 'bi-check-lg'}" aria-hidden="true"></i>`}</span>
    <h2>${esc(b.label)} tersimpan</h2><p class="mb-1"><b class="angka">${rpText(b.total_bruto)}</b> untuk ${fmtNum(b.jumlah_trx)} transaksi${b.status === 'DRAFT' ? ', masih draf' : ''}</p>
    <p class="text-muted" role="status">${s === 'JALAN' ? `Menyiapkan berkas. ${b.kelompok === 'LS' ? 'PDF terunduh sendiri begitu jadi' : 'BKU biasanya selesai dalam 20 sampai 40 detik'}. Anda boleh membuka menu lain.` : s === 'ULANG' ? 'Datanya sudah aman, hanya berkasnya yang belum jadi.' : 'Berkas siap diunduh.'}</p>
    <div class="d-flex gap-2 justify-content-center flex-wrap mb-3">${s === 'ULANG' ? `<button type="button" class="btn btn-primary" onclick="App.buatBerkas('${b.batch_id}')"><i class="bi bi-arrow-clockwise" aria-hidden="true"></i> Buat ulang berkas</button>` : s === 'SIAP' ? `<button type="button" class="btn btn-primary" onclick="App.unduhHasil('${b.batch_id}','pdf')"><i class="bi bi-file-earmark-pdf" aria-hidden="true"></i> Unduh PDF</button>${b.kelompok === 'GUP' ? `<button type="button" class="btn btn-outline" onclick="App.unduhHasil('${b.batch_id}','xlsx')"><i class="bi bi-file-earmark-excel" aria-hidden="true"></i> Unduh Excel</button>${url ? `<a class="btn btn-outline" href="${attr(url)}" target="_blank" rel="noopener"><i class="bi bi-box-arrow-up-right" aria-hidden="true"></i> Buka Google Sheet</a>` : ''}` : ''}` : ''}</div>
    <div class="d-flex gap-2 justify-content-center flex-wrap"><button type="button" class="btn btn-ghost" onclick="Object.assign(S.state.${kunci},{langkah:1,hasil:null});App.rerender()">Buat pengajuan lagi</button><button type="button" class="btn btn-ghost" onclick="App.go('aju-riwayat',{id:'${b.batch_id}'})">Buka Monitoring Ajuan</button></div></section>`;
}

// ═════ BKU GUP ═════
PAGES['aju-bku'] = (p) => withWs((w) => renderBku(w, p), true);
App.bkuAtur = function (o) { const st = S.state.bku; if (o.metode && o.metode !== st.metode) Tbl.clearSel('tblBku'); Object.assign(st, o); rerender(); };
function renderBku(w, p) {
  const gup = (S.boot.metode || []).filter(m => m.kelompok === 'GUP' && m.aktif), st = S.state.bku = S.state.bku || { metode: (gup[0] || {}).kode || 'GUP', saldo: '', tgl: todayISO(), preview: null, draftId: '', langkah: 1 };
  if (p && p.draft) {
    const b = (w.batches || []).find(x => x.batch_id === p.draft);
    if (b) { Object.assign(st, { metode: b.metode, saldo: b.saldo_awal, tgl: b.tgl_bku, draftId: b.batch_id, preview: null, langkah: 1, hasil: null }); S.state.tbl_tblBku = { page: 1, sel: new Set(b.items), sortKey: null, sortDir: 1 }; }
    S.params = {};
  }
  const judul = (sub) => pageHead({ title: 'BKU GUP', sub });
  if (st.langkah === 3 && st.hasil) return renderHasilAju(judul('Data tersimpan, berkas menyusul'), st, 'bku');
  if (st.langkah === 2) return renderBkuPeriksa(judul('Isi saldo awal dan tanggal, lalu cek lembar BKU'), st);
  const siap = w.trx.filter(t => t.status_kelengkapan === 'LENGKAP' && t.status_perwab === 'PROSES' && (!t.batch_id || t.batch_id === st.draftId)), semua = siap.filter(t => t.metode_perwab === st.metode), cand = semua.filter(t => !isUnreg(t.no_register));
  const cnt = groupSum(siap.filter(t => !isUnreg(t.no_register)), t => t.metode_perwab), draft = st.draftId ? (w.batches || []).find(b => b.batch_id === st.draftId) : null;
  document.getElementById('view').innerHTML = judul('Nomor seri diberikan otomatis menurut jenis GUP') + langkahAju(1) + ajuCatatan(semua.length - cand.length, siap.filter(t => !t.metode_perwab).length) +
    (draft ? `<div class="alert-x warning mb-3"><div class="ai"><i class="bi bi-arrow-repeat" aria-hidden="true"></i></div><div class="flex-grow-1"><b>Memperbarui draf ${esc(draft.label)}</b><div class="small">Nomornya tetap. Transaksi yang tidak dicentang keluar dari draf ini.</div></div><button type="button" class="btn btn-sm btn-outline" onclick="Tbl.clearSel('tblBku');App.bkuAtur({draftId:''})">Tidak jadi</button></div>` : '') + `
    <section class="card-x"><div class="filter-bar f-aju"><div class="seg" style="grid-template-columns:repeat(${gup.length},1fr)" role="group" aria-label="Jenis GUP">${gup.map(m => `<button type="button" class="${st.metode === m.kode ? 'on' : ''}" aria-pressed="${st.metode === m.kode}" ${draft ? 'disabled' : ''} onclick="App.bkuAtur({metode:'${m.kode}'})">${esc(m.nama)} <small>${cnt[m.kode] || 0}</small></button>`).join('')}</div>
      <button type="button" class="btn btn-ghost ms-auto" onclick="App.go('aju-riwayat',{kel:'GUP'})">Riwayat BKU</button></div><div id="tblBku"></div></section><div id="bkuBawah"></div>`;
  Tbl.render('tblBku', { rows: cand, selectable: true, pageSize: 100, card: kartuAju('tblBku'), defaultSort: { key: 'tgl_mulai', dir: 1 }, emptyIcon: 'bi-inbox', emptyText: 'Belum ada berkas ' + M.metodeNama(st.metode) + ' yang siap', emptySub: 'Yang muncul di sini sudah lengkap, bertag metode ini, dan belum diajukan.', onSelect: bkuBawah, cols: kolomAju(false) });
  bkuBawah();
}
function bkuBawah() {
  const el = document.getElementById('bkuBawah'); if (!el) return;
  const sel = Tbl.selected('tblBku').map(i => ws().byId[i]).filter(Boolean), pajak = sumBy(sel, t => t.pajak);
  el.innerHTML = !sel.length ? '' : bilahAju(`<b class="angka">${rpText(sumBy(sel, t => t.nilai))}</b><span>${fmtNum(sel.length)} transaksi${pajak ? ', pajak ' + rpText(pajak) : ''}</span>`, `<button type="button" class="btn btn-ghost" onclick="Tbl.clearSel('tblBku');Tbl.semua();bkuBawah()">Batal pilih</button><button type="button" class="btn btn-primary" onclick="App.bkuAtur({langkah:2,preview:null});window.scrollTo({top:0})">Periksa <i class="bi bi-arrow-right" aria-hidden="true"></i></button>`);
}
function renderBkuPeriksa(kepala, st) {
  const sel = Tbl.selected('tblBku').map(i => ws().byId[i]).filter(Boolean), bruto = sumBy(sel, t => t.nilai), sisa = (Number(st.saldo) || 0) - bruto;
  document.getElementById('view').innerHTML = kepala + langkahAju(2) + `<section class="card-x pad mb-3"><div class="row g-3 align-items-end">
      <div class="col-md-4"><label class="form-label" for="bkuSaldo">Saldo awal BKU <span class="req" aria-hidden="true">*</span></label><div class="input-rp"><span aria-hidden="true">Rp</span><input type="text" inputmode="numeric" class="form-control angka" id="bkuSaldo" data-rp value="${st.saldo === '' ? '' : fmtNum(st.saldo)}" aria-required="true" onchange="App.bkuIsi()"></div><div class="invalid-msg d-none" id="bkuSaldoErr" role="alert">Isi saldo awal, boleh 0.</div></div>
      <div class="col-md-4"><label class="form-label" for="bkuTgl">Tanggal BKU <span class="req" aria-hidden="true">*</span></label><input type="date" class="form-control" id="bkuTgl" value="${attr(st.tgl)}" aria-required="true" onchange="App.bkuIsi()"></div>
      <div class="col-md-4"><div class="tf-bersih d-flex justify-content-between"><span>Sisa akhir</span><b class="angka ${sisa < 0 ? 'neg' : ''}" id="bkuSisa">${rpText(sisa)}</b></div></div></div></section>
    <section class="card-x" id="bkuPrev">${st.preview ? bkuLembar(st) : '<div class="card-b pt-3">' + '<div class="sk sk-line"></div>'.repeat(6) + '</div>'}</section>` +
    bilahAju(`<b class="angka">${rpText(bruto)}</b><span>${fmtNum(sel.length)} transaksi, ${esc(M.metodeNama(st.metode))}</span>`, `<button type="button" class="btn btn-outline" onclick="App.bkuAtur({langkah:1})">Kembali</button><button type="button" class="btn btn-outline" data-bku onclick="App.bkuGenerate(false)">Simpan draf</button><button type="button" class="btn btn-primary" data-bku onclick="App.bkuGenerate(true)">Buat BKU</button>`);
  if (!st.preview) bkuMuat();
}
App.bkuIsi = function () {
  const st = S.state.bku, el = document.getElementById('bkuSaldo');
  st.saldo = el.value.trim() === '' ? '' : rpNum(el.value); st.tgl = document.getElementById('bkuTgl').value;
  const sisa = (Number(st.saldo) || 0) - sumBy(Tbl.selected('tblBku').map(i => ws().byId[i]).filter(Boolean), t => t.nilai), s = document.getElementById('bkuSisa');
  s.textContent = rpText(sisa); s.classList.toggle('neg', sisa < 0); if (st.saldo !== '') document.getElementById('bkuSaldoErr').classList.add('d-none');
  bkuMuat();
};
async function bkuMuat() {
  const st = S.state.bku, n = st.urut = (st.urut || 0) + 1, el = document.getElementById('bkuPrev'); if (el) el.classList.add('memuat');
  try { const r = await api('batch.bkuPreview', { metode: st.metode, ids: Tbl.selected('tblBku'), saldo_awal: Number(st.saldo) || 0, tgl_bku: st.tgl || todayISO(), batch_id: st.draftId || undefined }, { silent: true }); if (n !== st.urut) return; st.preview = r; }
  catch (e) { if (n !== st.urut) return; const x = document.getElementById('bkuPrev'); if (x) { x.classList.remove('memuat'); x.innerHTML = emptyState('bi-exclamation-triangle', 'Pratinjau belum bisa disusun', e.message, '<button type="button" class="btn btn-outline" onclick="App.bkuIsi()">Coba lagi</button>'); } return; }
  const x = document.getElementById('bkuPrev'); if (x) { x.classList.remove('memuat'); x.innerHTML = bkuLembar(st); }
}
function bkuLembar(st) {
  const r = st.preview, k = r.kepala, sel = (v) => v ? rp(v) : '', pj = [['pph21', 'PPh 21'], ['pph22', 'PPh 22'], ['pph23', 'PPh 23'], ['ppn', 'PPN'], ['pph4_2', 'PPh 4(2)']].filter(x => r.rows.some(y => y[x[0]]));
  return `<div class="card-h"><h2 class="judul-kartu">Lembar BKU ${esc(r.labelBerikut || '')}</h2></div><div class="card-b pt-0"><dl class="kv small mb-3">${[['Kementerian', k.kementerian], ['Unit organisasi', k.unit], ['Provinsi', k.provinsi], ['Satuan kerja', k.satker], ['Tahun anggaran', k.ta], ['PPK', k.ppk_nama + (k.ppk_nip ? ', NIP ' + k.ppk_nip : '')], ['Bendahara', k.bendahara_nama + (k.bendahara_nip ? ', NIP ' + k.bendahara_nip : '')]].map(x => `<dt>${x[0]}</dt><dd>${esc(x[1])}</dd>`).join('')}</dl></div>
    <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th scope="col">No SPD</th><th scope="col">Uraian</th><th scope="col">Penerima</th><th scope="col">MAK</th><th scope="col" class="r">Penerimaan</th><th scope="col" class="r">Pengeluaran</th><th scope="col" class="r">Sisa</th>${pj.map(x => `<th scope="col" class="r">${x[1]}</th>`).join('')}<th scope="col" class="r">Nilai bersih</th></tr></thead>
      <tbody>${r.rows.map(x => `<tr class="${['total', 'saldo', 'kwitansi'].indexOf(x.tipe) >= 0 ? 'fw-bold' : ''}"><td class="small nowrap">${esc(x.no_spd || '')}</td><td style="min-width:260px">${esc(x.uraian)}</td><td class="small">${esc(x.penerima || '')}</td><td class="mono small nowrap">${esc(x.mak || '')}</td><td class="r">${sel(x.penerimaan)}</td><td class="r">${sel(x.pengeluaran)}</td><td class="r">${x.sisa !== null && x.sisa !== undefined ? rp(x.sisa) : ''}</td>${pj.map(z => `<td class="r">${sel(x[z[0]])}</td>`).join('')}<td class="r">${sel(x.bersih)}</td></tr>`).join('')}</tbody></table></div>`;
}
App.bkuGenerate = async function (final) {
  const st = S.state.bku, ids = Tbl.selected('tblBku'); App.bkuIsi();
  if (st.saldo === '') { document.getElementById('bkuSaldoErr').classList.remove('d-none'); document.getElementById('bkuSaldo').focus(); return; }
  if (!st.tgl) { document.getElementById('bkuTgl').focus(); toast('warning', 'Isi tanggal BKU'); return; }
  if (final && !(await confirmDialog({ title: 'Buat BKU?', message: `${ids.length} transaksi dengan saldo awal ${rpText(st.saldo)}, tanggal ${tglIndo(st.tgl)}. Setelah jadi, isinya tidak bisa diubah. Kalau masih ragu, simpan sebagai draf dulu.`, confirmText: 'Buat BKU' }))) return;
  const tb = [...document.querySelectorAll('[data-bku]')]; tb.forEach(b => { b.disabled = true; });
  Saving.start('Menyimpan BKU…');
  try {
    const r = await api('batch.bkuGenerate', { metode: st.metode, ids, saldo_awal: Number(st.saldo), tgl_bku: st.tgl, batch_id: st.draftId || undefined, final: !!final }, { silent: true });
    Saving.done(); Object.assign(st, { draftId: '', preview: null, langkah: 3, hasil: { id: r.batch.batch_id }, saldo: '' }); Tbl.clearSel('tblBku');
    afterWrite({ rows: r.rows, batch: r.batch }); if (S.route === 'aju-bku') window.scrollTo({ top: 0 });
    buatBerkas(r.batch.batch_id);
  } catch (e) { Saving.done(false); tb.forEach(b => { b.disabled = false; }); toast('danger', 'BKU belum tersimpan', e.message); }
};

// ═════ Aksi pada satu pengajuan ═════
function batchAksi(b) {
  const bisa = b.kelompok === 'LS' ? hasPerm('batch.ls') : hasPerm('batch.bku'), s = stBerkas(b), a = [['bi-list-ul', 'Lihat transaksi', `App.batchItems('${b.batch_id}')`]];
  if (s === 'ULANG' && bisa) a.push(['bi-arrow-clockwise', 'Buat ulang berkas', `App.buatBerkas('${b.batch_id}')`]);
  if (b.file_pdf_id) a.push(['bi-file-earmark-pdf', 'Lihat PDF', `App.batchFile('${b.batch_id}','pdf')`]);
  if (b.file_xlsx_id) a.push(['bi-file-earmark-excel', 'Unduh Excel', `App.batchFile('${b.batch_id}','xlsx')`]);
  if (b.file_sheet_id) a.push(['bi-box-arrow-up-right', 'Buka Google Sheet', `window.open('https://docs.google.com/spreadsheets/d/${attr(b.file_sheet_id)}/edit','_blank','noopener')`]);
  if (b.status === 'DRAFT' && bisa) a.push(['bi-pencil', 'Ubah isi draf', `App.go('aju-bku',{draft:'${b.batch_id}'})`], ['bi-check2-circle', 'Finalkan BKU', `App.batchFinal('${b.batch_id}')`]);
  if (b.status !== 'DIBATALKAN' && !b.no_spp && !b.historis && bisa) a.push(['bi-x-circle', 'Batalkan pengajuan', `App.batchCancel('${b.batch_id}')`, 'text-danger']);
  return a;
}
function batchTombol(b) {
  const a = batchAksi(b), utama = a.slice(0, 1).concat(a.filter(x => x[1] === 'Buat ulang berkas' || x[1] === 'Lihat PDF').slice(0, 1)), lain = a.filter(x => utama.indexOf(x) < 0);
  return `<div class="d-flex align-items-center justify-content-end">${utama.map(x => iconBtn(x[0], x[1], x[2])).join('')}${lain.length ? `<div class="dropdown"><button type="button" class="buka" data-bs-toggle="dropdown" data-bs-popper-config='{"strategy":"fixed"}' aria-expanded="false" aria-label="Aksi lain ${attr(b.label)}"><i class="bi bi-three-dots-vertical" aria-hidden="true"></i></button><ul class="dropdown-menu dropdown-menu-end">${lain.map(x => `<li><button type="button" class="dropdown-item ${x[3] || ''}" onclick="${attr(x[2])}"><i class="bi ${x[0]} me-2" aria-hidden="true"></i>${x[1]}</button></li>`).join('')}</ul></div>` : ''}</div>`;
}
App.batchFile = async function (id, type) { const r = await apiT('batch.file', { batch_id: id, type }); if (type === 'pdf') previewFile(r); else downloadB64(r.name, r.b64, r.mime); };
App.batchItems = function (id) {
  const w = ws(), b = (w.batches || []).find(x => x.batch_id === id), rows = (b.items || []).map(i => w.byId[i]).filter(Boolean), kv = (k, v) => v ? `<dt>${k}</dt><dd>${v}</dd>` : '';
  modal({
    title: b.label, icon: 'bi-send', size: 'xl',
    body: `<div class="d-flex flex-wrap gap-2 align-items-center mb-3">${tahapBadge(b)}<span class="text-muted">${esc(M.metodeNama(b.metode))}${b.jenis_pengeluaran ? ', ' + esc(M.jenisNama(b.jenis_pengeluaran)) : ''}</span></div>
      <dl class="kv mb-3">${kv('No. SPP', esc(b.no_spp))}${kv('Tanggal SP2D', b.tgl_sp2d && esc(tglIndo(b.tgl_sp2d)))}${kv('Tanggal BKU', b.tgl_bku && esc(tglIndo(b.tgl_bku)))}${kv('Saldo awal', b.kelompok === 'GUP' && !b.historis ? rpText(b.saldo_awal) : '')}${kv('Pajak', b.total_pajak ? rpText(b.total_pajak) : '')}${kv('Dibuat', esc(tglPendek(b.created_at)) + ' oleh ' + esc(b.created_by))}</dl>
      ${b.uraian_spp ? `<div class="code-box mb-3">${esc(b.uraian_spp)}</div>` : ''}<div class="tbl-wrap max-h border rounded-3"><table class="tbl compact"><thead><tr><th scope="col">Kegiatan</th><th scope="col">Kode anggaran</th><th scope="col" class="r">Nilai</th><th scope="col">SP2D</th><th scope="col">Transfer</th></tr></thead>
      <tbody>${rows.map(t => `<tr><td style="min-width:220px"><button type="button" class="tautan" onclick="App.trxDetail('${t.id}')">${esc(t.uraian)}</button><div class="cell-sub">${esc(t.no_register)}</div></td><td class="mono small"><span class="kode-wrap">${kodeWbr(t.kode_anggaran)}</span></td><td class="r">${rp(t.nilai)}</td><td class="nowrap">${t.tgl_sp2d ? esc(tglPendek(t.tgl_sp2d)) : '<span class="text-muted">belum</span>'}</td><td class="nowrap">${t.tgl_tf ? esc(tglPendek(t.tgl_tf)) : '<span class="text-muted">belum</span>'}</td></tr>`).join('')}</tbody>
      <tfoot><tr><td colspan="2">${fmtNum(rows.length)} transaksi</td><td class="r">${rp(sumBy(rows, t => t.nilai))}</td><td colspan="2"></td></tr></tfoot></table></div>`,
    buttons: [{ label: 'Tutup', close: true }]
  });
};
/** Isi No. SPP atau tanggal SP2D langsung di baris. Berlaku untuk seluruh transaksi di pengajuan itu, dan menguncinya. */
S.isiAju = {};
function isiCepat(b, k) {
  const v = b[k] || '', d = S.isiAju[b.batch_id + k], spp = k === 'no_spp', buka = d !== undefined, boleh = hasPerm('perwab.status') && !b.historis && b.status !== 'DIBATALKAN' && b.status !== 'DRAFT', id = 'ic-' + k + '-' + b.batch_id, nama = spp ? 'No. SPP' : 'Tanggal SP2D';
  if (!boleh || (!spp && !b.no_spp)) return v ? `<span class="nowrap">${esc(spp ? v : tglPendek(v))}</span>` : `<span class="text-muted small">${b.historis || b.status === 'DIBATALKAN' ? '' : b.status === 'DRAFT' ? 'finalkan dulu' : spp ? 'belum diisi' : 'menunggu SPP'}</span>`;
  if (v && !buka) return `<span class="nowrap">${esc(spp ? v : tglPendek(v))}</span><button type="button" class="buka kecil" aria-label="Ubah ${nama} ${attr(b.label)}" onclick="S.isiAju['${b.batch_id}${k}']='${attr(v)}';Tbl.semua();document.getElementById('${id}').focus()"><i class="bi bi-pencil" aria-hidden="true"></i></button>`;
  return `<form class="isi-cepat" onsubmit="event.preventDefault();App.batchIsi('${b.batch_id}','${k}')"><input class="form-control form-control-sm" ${spp ? 'type="text" placeholder="Isi No. SPP"' : 'type="date"'} id="${id}" value="${attr(buka ? d : v)}" aria-label="${nama} ${attr(b.label)}" oninput="S.isiAju['${b.batch_id}${k}']=this.value;this.nextElementSibling.hidden=!this.value"><button type="submit" class="btn btn-sm btn-primary" ${buka && d ? '' : 'hidden'} aria-label="Simpan ${nama} ${attr(b.label)}"><i class="bi bi-check-lg" aria-hidden="true"></i></button></form>`;
}
App.batchIsi = function (id, k) {
  const w = ws(), b = (w.batches || []).find(x => x.batch_id === id), v = String(document.getElementById('ic-' + k + '-' + id).value || '').trim(), s = k === 'no_spp' ? 'SPP' : 'SP2D';
  if (!v) return;
  delete S.isiAju[id + k];
  if (v === (b[k] || '')) { Tbl.semua(); return; }
  const p = { batch_id: id, status: s, no_spp: s === 'SPP' ? v : b.no_spp, tgl_sp2d: s === 'SP2D' ? v : '' }, ids = (b.items || []).filter(i => w.byId[i]), before = rowsBefore(ids), bLama = JSON.parse(JSON.stringify(b));
  ids.forEach(i => { const t = w.byId[i]; t.no_spp = p.no_spp; if (s === 'SP2D') { t.status_perwab = 'SP2D'; t.tgl_sp2d = v; } else if (t.status_perwab === 'PROSES') t.status_perwab = 'SPP'; t.terkunci = true; wsUpsert(t); });
  wsBatchUpsert(Object.assign({}, b, { no_spp: p.no_spp }, s === 'SP2D' ? { tgl_sp2d: v, tahap: b.tahap === 'SELESAI' ? 'SELESAI' : 'PROSES_TF' } : {}));
  afterLocal(ids); Saving.start('Menyimpan status…');
  api('batch.setSpp', p, { silent: true }).then(r => { Saving.done(); toast('success', b.label + (s === 'SPP' ? ' punya No. SPP' : ' sudah SP2D'), r.gagal && r.gagal.length ? r.gagal.join('; ') : `${fmtNum(r.jumlah)} transaksi ikut diperbarui`); afterWrite({ rows: r.rows || [], batch: r.batch }); },
    (e) => { Saving.done(false); rowsRestore(before); wsBatchUpsert(bLama); S.isiAju[id + k] = v; afterLocal(ids); toast('danger', 'Status belum tersimpan', e.message); });
};
/** Bendahara: isi tanggal transfer (TF) per transaksi atau sekaligus satu batch → batch Selesai bila semua terisi. */
App.batchTf = function (id) {
  const w = ws();
  const b = (w.batches || []).find(x => x.batch_id === id);
  if (!b) return;
  const rows = (b.items || []).map(i => w.byId[i]).filter(Boolean);
  const sp2d = rows.filter(t => t.status_perwab === 'SP2D');
  const minDate = sp2d.map(t => t.tgl_sp2d).filter(Boolean).sort().pop() || '';
  modal({
    title: 'Tanggal transfer ' + b.label, icon: 'bi-arrow-left-right', size: 'lg',
    body: `<p class="small text-muted">Isi tanggal dana ditransfer ke penerima. Pengajuan selesai bila semua tanggal terisi.${sp2d.length < rows.length ? ` ${rows.length - sp2d.length} transaksi belum SP2D dan dilewati.` : ''}</p>
      <div class="d-flex flex-wrap gap-2 align-items-end mb-3"><div><label class="form-label" for="tfAll">Isi semua dengan tanggal</label><input type="date" class="form-control" id="tfAll" value="${attr(todayISO())}" min="${attr(minDate)}"></div>
        <button type="button" class="btn btn-outline" id="tfApply"><i class="bi bi-arrow-down-square"></i> Isi semua</button>
        <button type="button" class="btn btn-ghost" id="tfClear">Kosongkan</button></div>
      <div class="tbl-wrap max-h"><table class="tbl compact tbl-tf"><thead><tr><th scope="col">Kegiatan</th><th scope="col" class="r">Nilai</th><th scope="col">SP2D</th><th scope="col">Tanggal transfer</th></tr></thead><tbody>
        ${sp2d.map(t => `<tr><td><div class="clamp-2">${esc(t.uraian)}</div><div class="cell-sub">${esc(t.no_register)}</div></td><td class="r">${rpText(t.nilai)}</td><td class="small nowrap">${esc(tglPendek(t.tgl_sp2d))}</td>
          <td><input type="date" class="form-control form-control-sm" data-tf="${attr(t.id)}" value="${attr(t.tgl_tf || '')}" min="${attr(t.tgl_sp2d || '')}" style="min-width:150px" aria-label="Tanggal transfer ${attr(t.no_register)}"></td></tr>`).join('') || `<tr><td colspan="4">${emptyState('bi-hourglass', 'Belum ada transaksi yang SP2D', 'Isi tanggal SP2D pengajuan ini lebih dulu.')}</td></tr>`}</tbody></table></div>`,
    onShow: (c) => {
      c.el.querySelector('#tfApply').onclick = () => { const v = c.el.querySelector('#tfAll').value; if (!v) { toast('warning', 'Pilih tanggal'); return; } c.el.querySelectorAll('[data-tf]').forEach(i => { if (!i.min || v >= i.min) i.value = v; }); };
      c.el.querySelector('#tfClear').onclick = () => c.el.querySelectorAll('[data-tf]').forEach(i => { i.value = ''; });
    },
    buttons: [{ label: 'Batal', close: true }, { label: 'Simpan tanggal', cls: 'btn-primary', icon: 'bi-check2', onClick: async (c) => {
      const items = Array.from(c.el.querySelectorAll('[data-tf]')).map(i => ({ id: i.dataset.tf, tgl_tf: i.value }))
        .filter(it => { const t = w.byId[it.id]; return (t.tgl_tf || '') !== it.tgl_tf; });
      if (!items.length) { toast('info', 'Tidak ada perubahan'); return; }
      const bad = items.find(it => it.tgl_tf && w.byId[it.id].tgl_sp2d && it.tgl_tf < w.byId[it.id].tgl_sp2d);
      if (bad) { toast('warning', 'Tanggal transfer lebih awal dari SP2D', w.byId[bad.id].no_register); return; }
      // Tampil seketika (optimistis), server menyimpan di latar
      const ids = items.map(it => it.id), before = rowsBefore(ids), bBefore = JSON.parse(JSON.stringify(b));
      items.forEach(it => { const t = w.byId[it.id]; t.tgl_tf = it.tgl_tf; t.tf_by = it.tgl_tf ? S.user.username : ''; wsUpsert(t); });
      const sisa = (b.items || []).map(i => w.byId[i]).filter(t => t && t.status_perwab === 'SP2D' && !t.tgl_tf).length;
      wsBatchUpsert(Object.assign({}, b, { n_tf: (b.items || []).filter(i => w.byId[i] && w.byId[i].tgl_tf).length }, !sisa && b.tahap === 'PROSES_TF' ? { tahap: 'SELESAI' } : {}));
      c.hide(); afterLocal(ids);
      Saving.start('Menyimpan tanggal transfer…');
      api('batch.setTf', { batch_id: id, items }, { silent: true }).then(r => {
        Saving.done();
        toast('success', 'Tanggal transfer tersimpan', r.batch && r.batch.tahap === 'SELESAI' ? b.label + ' selesai' : (r.gagal && r.gagal.length ? r.gagal.join('; ') : ''));
        afterWrite({ rows: r.rows || [], batch: r.batch });
      }, (e) => { Saving.done(false); rowsRestore(before); wsBatchUpsert(bBefore); afterLocal(ids); toast('danger', 'Tanggal transfer belum tersimpan', e.message); });
    } }]
  });
};
App.batchFinal = async function (id) {
  const b = (ws().batches || []).find(x => x.batch_id === id);
  if (!(await confirmDialog({ title: 'Finalkan ' + b.label + '?', message: 'Setelah final, isinya tidak bisa diubah lagi. Pembatalan masih bisa selama belum ada No. SPP.', confirmText: 'Finalkan' }))) return;
  const lama = JSON.parse(JSON.stringify(b)); wsBatchUpsert(Object.assign({}, b, { status: 'FINAL', tahap: 'INPUT_SAKTI' })); afterLocal();
  api('batch.finalize', { batch_id: id }, { silent: true }).then(r => { toast('success', b.label + ' sudah final'); afterWrite({ batch: r && r.batch }); }, e => { wsBatchUpsert(lama); afterLocal(); toast('danger', 'Belum bisa difinalkan', e.message); });
};
App.batchCancel = async function (id) {
  const b = (ws().batches || []).find(x => x.batch_id === id), alasan = await confirmDialog({ title: 'Batalkan ' + b.label + '?', message: 'Transaksinya kembali ke daftar siap diajukan.', danger: true, confirmText: 'Batalkan pengajuan', reason: 'Alasan pembatalan' });
  if (!alasan) return;
  Saving.start('Membatalkan…');
  api('batch.cancel', { batch_id: id, alasan }, { silent: true }).then(x => { Saving.done(); toast('success', b.label + ' dibatalkan'); if (x && x.rows) afterWrite({ rows: x.rows, batch: x.batch }); else refreshData({ rerender: true }); }, e => { Saving.done(false); toast('danger', 'Belum bisa dibatalkan', e.message); });
};

// ═════ Monitoring Ajuan ═════
PAGES['aju-riwayat'] = (p) => withWs((w) => renderRiwayat(w, p));
App.rwAtur = function (o) { Object.assign(S.state.rw, o); Tbl.resetPage('tblRw'); rerender(); };
function transferSel(b) {
  if (b.tahap !== 'PROSES_TF' && b.tahap !== 'SELESAI') return '';
  const n = (b.items || []).length, bisa = hasPerm('batch.bku') && !b.historis;
  return b.tahap === 'SELESAI' ? `<span class="nowrap">${b.tgl_tf ? esc(tglPendek(b.tgl_tf)) : 'selesai'}</span>${bisa ? `<button type="button" class="buka kecil" aria-label="Ubah tanggal transfer ${attr(b.label)}" onclick="App.batchTf('${b.batch_id}')"><i class="bi bi-pencil" aria-hidden="true"></i></button>` : ''}`
    : bisa ? `<button type="button" class="btn btn-sm btn-outline nowrap" onclick="App.batchTf('${b.batch_id}')">Isi transfer <small>${b.n_tf || 0}/${n}</small></button>` : `<span class="nowrap">${b.n_tf || 0} dari ${n}</span>`;
}
function renderRiwayat(w, p) {
  const st = S.state.rw = S.state.rw || { kel: '', tahap: '', q: '', spp: '' }, all = w.batches || [];
  if (p && (p.kel || p.id)) { Object.assign(st, { kel: p.kel || '', tahap: '', q: '', spp: '' }); S.params = p.id ? { id: p.id } : {}; }
  const rows = all.filter(b => (!st.kel || b.kelompok === st.kel) && (!st.tahap || b.tahap === st.tahap) && (!st.spp || b.no_spp === st.spp) && (!st.q || (b.label + ' ' + (b.no_spp || '') + ' ' + (b.uraian_spp || '')).toLowerCase().indexOf(st.q.toLowerCase()) >= 0)).map(b => Object.assign({ id: b.batch_id }, b));
  const n = (k) => all.filter(b => b.tahap === k && !b.historis).length, aktif = rows.filter(b => b.status !== 'DIBATALKAN'), chip = (k, cls, icon, teks) => n(k) || st.tahap === k ? rbChip(st.tahap === k, cls, icon, `${fmtNum(n(k))} ${teks}`, `App.rwAtur({tahap:'${st.tahap === k ? '' : k}'})`) : '';
  const spp = [...new Set(all.map(b => b.no_spp).filter(Boolean))].sort().reverse().map(x => ({ value: x, label: x, sub: all.filter(b => b.no_spp === x).map(b => b.label).join(', ') }));
  const tanpaSpp = all.filter(b => b.tahap === 'INPUT_SAKTI' && !b.no_spp && !b.historis).length;
  document.getElementById('view').innerHTML = pageHead({ title: 'Monitoring Ajuan', sub: tanpaSpp ? `${fmtNum(tanpaSpp)} pengajuan menunggu No. SPP` : 'Semua pengajuan sudah punya No. SPP' }) +
    ringkasBar(rpText(sumBy(aktif, b => b.total_bruto)), `${fmtNum(aktif.length)} pengajuan`, chip('DRAFT', 'neutral', 'bi-pencil', 'draf') + chip('INPUT_SAKTI', 'neutral', 'bi-keyboard', 'input SAKTI') + chip('PROSES_TF', 'warning', 'bi-hourglass-split', 'menunggu transfer') + chip('SELESAI', 'success', 'bi-check2-circle', 'selesai')) + `
    <section class="card-x"><div class="filter-bar f-utama" data-lain=""><div class="f-item wide tetap"><label for="rwQ">Cari</label><input id="rwQ" type="search" class="form-control" value="${attr(st.q)}" placeholder="Nomor pengajuan atau uraian SPP" onchange="App.rwAtur({q:this.value})"></div>
      <div class="f-item tetap"><label for="rwSpp">No. SPP</label>${comboHtml('rwSpp', { options: spp, value: st.spp, placeholder: 'Semua No. SPP', allLabel: 'Semua No. SPP', searchPlaceholder: 'Ketik nomor SPP', onChange: v => App.rwAtur({ spp: v }) })}</div>
      <div class="f-item narrow tetap"><label for="rwK">Kelompok</label><select id="rwK" class="form-select" onchange="App.rwAtur({kel:this.value})">${selectOpts([{ value: 'LS', label: 'LS' }, { value: 'GUP', label: 'BKU GUP' }], st.kel, { empty: 'Semua' })}</select></div>
      <div class="f-item narrow tetap"><label for="rwS">Status</label><select id="rwS" class="form-select" onchange="App.rwAtur({tahap:this.value})">${selectOpts(['DRAFT', 'INPUT_SAKTI', 'PROSES_TF', 'SELESAI', 'DIBATALKAN'].map(k => ({ value: k, label: BATCH_TAHAP[k].label })), st.tahap, { empty: 'Semua' })}</select></div>
      ${st.spp || st.q || st.kel || st.tahap ? '<button type="button" class="btn btn-ghost align-self-end" onclick="S.state.rw=null;App.rerender()">Hapus filter</button>' : ''}</div><div id="tblRw"></div></section>`;
  const nama = (b) => `<button type="button" class="tautan" onclick="App.batchItems('${b.batch_id}')">${esc(b.label)}</button><div class="cell-sub">${esc(M.metodeNama(b.metode))}${b.jenis_pengeluaran ? ', ' + esc(b.jenis_pengeluaran) : ''}${b.historis ? ', data lama' : ''}</div>`;
  const status = (b) => tahapBadge(b) + (stBerkas(b) === 'JALAN' ? '<div class="cell-sub"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Menyiapkan berkas</div>' : stBerkas(b) === 'ULANG' ? '<div class="cell-sub neg">Berkas belum jadi</div>' : '');
  Tbl.render('tblRw', {
    rows, pageSize: 30, defaultSort: { key: 'created_at', dir: -1 }, emptyIcon: 'bi-send', emptyText: all.length ? 'Tidak ada pengajuan yang cocok' : 'Belum ada pengajuan', rowCls: b => p && p.id === b.batch_id ? 'sel' : '',
    card: b => `<div class="trx-card ${p && p.id === b.batch_id ? 'sel' : ''}" data-k="${attr(b.batch_id)}"><div class="tc-top"><span class="min-w-0">${nama(b)}</span><span class="ms-auto">${status(b)}</span></div><div class="tc-row"><b class="angka">${rpText(b.total_bruto)}</b><span>${fmtNum(b.jumlah_trx)} transaksi</span></div>
      <dl class="kv kv-isi">${b.historis && !b.no_spp ? '' : `<dt>No. SPP</dt><dd>${isiCepat(b, 'no_spp')}</dd><dt>SP2D</dt><dd>${isiCepat(b, 'tgl_sp2d')}</dd>`}${transferSel(b) ? `<dt>Transfer</dt><dd>${transferSel(b)}</dd>` : ''}</dl>${batchTombol(b)}</div>`,
    cols: [{ key: 'label', label: 'Pengajuan', render: nama }, { key: 'created_at', label: 'Tanggal', render: b => `<span class="nowrap">${esc(tglPendek(b.tgl_bku || b.tgl_batch))}</span>` }, { key: 'total_bruto', label: 'Nilai', align: 'r', render: b => `<b>${rp(b.total_bruto)}</b><div class="cell-sub">${fmtNum(b.jumlah_trx)} transaksi</div>` },
      { key: 'tahap', label: 'Status', sortVal: b => ['DRAFT', 'INPUT_SAKTI', 'PROSES_TF', 'SELESAI', 'DIBATALKAN'].indexOf(b.tahap), render: status }, { key: 'no_spp', label: 'No. SPP', width: '170px', render: b => isiCepat(b, 'no_spp') }, { key: 'tgl_sp2d', label: 'Tanggal SP2D', width: '150px', render: b => isiCepat(b, 'tgl_sp2d') },
      { key: 'n_tf', label: 'Transfer', render: transferSel }, { key: '_a', label: '', noSort: true, render: batchTombol }]
  });
}

// ═════ Status SPP / SP2D per transaksi ═════
PAGES['perwab-status'] = (p) => withWs((w) => renderStatusPage(w, p));
App.psAtur = function (o) { Object.assign(S.state.ps, o); Tbl.clearSel('tblPs'); Tbl.resetPage('tblPs'); rerender(); };
function renderStatusPage(w, p) {
  const st = S.state.ps = S.state.ps || { tab: '', q: '' };
  if (p && p.tab) { st.tab = p.tab; S.params = {}; }
  const tabs = [['siap', 'Belum diajukan', t => t.status_perwab === 'PROSES' && !t.batch_id && t.status_kelengkapan === 'LENGKAP'], ['spp', 'Menunggu SPP', t => t.status_perwab === 'PROSES' && !!t.batch_id],
    ['sp2d', 'Menunggu SP2D', t => t.status_perwab === 'SPP'], ['tf', 'Menunggu transfer', t => t.status_perwab === 'SP2D' && !t.tgl_tf], ['selesai', 'Selesai', t => t.status_perwab === 'SP2D' && !!t.tgl_tf], ['nosp2d', 'No. SP2D kosong, data lama', t => !!t.flag_no_sp2d]].map(x => x.concat(w.trx.filter(x[2]).length)).filter(x => x[0] !== 'nosp2d' || x[3] || st.tab === 'nosp2d');
  const cur = tabs.find(x => x[0] === st.tab) || tabs.slice(1).find(x => x[3]) || tabs[0], cari = st.q.toLowerCase(), rows = w.trx.filter(cur[2]).filter(t => !cari || (t.uraian + ' ' + t.no_register + ' ' + (t.no_spp || '') + ' ' + (t.label_batch || '')).toLowerCase().indexOf(cari) >= 0);
  const aksi = { siap: ['SPP', 'SP2D'], spp: ['SPP', 'SP2D'], sp2d: ['SP2D'], tf: ['TF'], selesai: ['TF'], nosp2d: ['SP2D'] }[cur[0]], teks = { SPP: 'Isi No. SPP', SP2D: 'Isi tanggal SP2D', TF: 'Isi tanggal transfer' };
  document.getElementById('view').innerHTML = pageHead({ title: 'Status SPP / SP2D', sub: 'Per transaksi. Untuk satu pengajuan sekaligus, isi di Monitoring Ajuan' }) + `
    <nav class="subtabs" aria-label="Status">${tabs.map(x => `<button type="button" class="subtab ${cur[0] === x[0] ? 'active' : ''}" ${cur[0] === x[0] ? 'aria-current="true"' : ''} data-fk="ps-${x[0]}" onclick="App.psAtur({tab:'${x[0]}'})">${x[1]} <span class="count">${fmtNum(x[3])}</span></button>`).join('')}</nav>
    <section class="card-x"><div class="filter-bar"><input id="psQ" type="search" class="form-control" style="max-width:360px" value="${attr(st.q)}" placeholder="Cari kegiatan, register, No. SPP" aria-label="Cari kegiatan, register, No. SPP" onchange="App.psAtur({q:this.value})"></div><div id="tblPs"></div></section>`;
  Tbl.render('tblPs', {
    rows, selectable: hasPerm('perwab.status') || hasPerm('batch.bku'), pageSize: 50, emptyIcon: 'bi-check2-all', emptyText: 'Tidak ada transaksi di tahap ini', onRow: id => App.trxDetail(id),
    bulk: () => aksi.filter(a => a !== 'TF' || hasPerm('batch.bku')).map((a, i) => `<button type="button" class="btn btn-sm ${i ? 'btn-outline' : 'btn-primary'}" onclick="App.trxStatus(Tbl.selected('tblPs'),'${a}')">${teks[a]}</button>`).join('') + (hasPerm('trx.edit_locked') && cur[0] !== 'siap' && cur[0] !== 'spp' ? `<button type="button" class="btn btn-sm btn-ghost" onclick="App.trxStatus(Tbl.selected('tblPs'),'PROSES')">Buka kunci</button>` : ''),
    card: t => kartuTrx(pubRowFromTrx(t), { pilih: true, sel: Tbl.selected('tblPs').indexOf(t.id) >= 0, isi: `<div class="tc-row"><span>${esc(t.label_batch || 'Belum diajukan')}</span><span>${t.no_spp ? 'SPP ' + esc(t.no_spp) : ''}${t.tgl_sp2d ? ' · SP2D ' + esc(tglPendek(t.tgl_sp2d)) : ''}</span></div>` }),
    cols: [{ key: 'uraian', label: 'Kegiatan', width: '260px', render: t => `<b class="clamp-2">${esc(t.uraian)}</b><div class="cell-sub">${regTeks(t.no_register)} · ${esc(t.jenis)} · ${esc(M.timKode(t.tim_id) || 'Ops')}</div>` },
      { key: 'label_batch', label: 'Pengajuan', render: t => t.label_batch ? esc(t.label_batch) : `<span class="text-muted">${t.metode_perwab ? esc(M.metodeNama(t.metode_perwab)) : 'belum ditag'}</span>` }, { key: 'nilai', label: 'Nilai', align: 'r', render: t => `<b>${rp(t.nilai)}</b>` },
      { key: 'no_spp', label: 'No. SPP', render: t => t.no_spp ? esc(t.no_spp) : '<span class="text-muted">belum</span>' }, { key: 'tgl_sp2d', label: 'SP2D', render: t => t.tgl_sp2d ? `<span class="nowrap">${esc(tglPendek(t.tgl_sp2d))}</span>${t.no_sp2d ? `<div class="cell-sub">${esc(t.no_sp2d)}</div>` : ''}` : '<span class="text-muted">belum</span>' },
      { key: 'tgl_tf', label: 'Transfer', render: t => t.tgl_tf ? `<span class="nowrap">${esc(tglPendek(t.tgl_tf))}</span>` : '<span class="text-muted">belum</span>' }, { key: 'status_perwab', label: 'Status', render: t => stPerwabBadge(t.status_perwab, t.tgl_tf) }]
  });
}
