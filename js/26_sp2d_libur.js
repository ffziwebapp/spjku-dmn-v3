/* ── 26 · IMPOR SP2D SAKTI (GLP039) DAN HARI LIBUR ────────────────────── */

const IMP_LANGKAH = ['Pilih berkas', 'Periksa', 'Selesai'];
PAGES['sp2d-impor'] = () => { S.state.imp = S.state.imp || { step: 1 }; renderImpor(); api('sp2d.history', {}, { silent: true }).then(h => { S.state.impHist = h; drawImpHist(); }).catch(() => null); };
function renderImpor() {
  if (S.route !== 'sp2d-impor') return;
  const st = S.state.imp, g = st.parsed, cocok = g && g.total && Math.abs(g.total.pagu - g.sum.pagu) <= 1 && Math.abs(g.total.real - g.sum.real) <= 1;
  const satu = () => `<section class="card-x pad mb-3"><label class="dropzone d-block" id="impDz" for="impFile"><i class="bi bi-file-earmark-excel" aria-hidden="true"></i><span class="fw-bold d-block mt-2">${g ? 'Ganti berkas' : 'Pilih laporan GLP039 dari SAKTI'}</span><span class="small text-muted d-block">Laporan Realisasi SP2D, format .xlsx, .xls, atau .csv</span><input type="file" id="impFile" class="visually-hidden" accept=".xlsx,.xls,.csv"></label>
      ${g ? `<div class="file-item mt-3 mb-3"><i class="bi bi-file-earmark-excel" aria-hidden="true"></i><span class="fi-meta"><b>${esc(st.fileName)}</b><small class="d-block text-muted">${fmtNum(g.rows.length)} akun terbaca</small></span>${cocok ? badge('success', 'Total cocok') : badge('warning', 'Total perlu dicek')}</div>
        <div class="kpi-grid mb-3">${kpi({ label: 'Pagu', value: g.sum.pagu })}${kpi({ label: 'Diblokir', value: g.sum.lock })}${kpi({ label: 'Realisasi SP2D', value: g.sum.real, foot: fmtPct(pctOf(g.sum.real, g.sum.pagu), 2) + ' dari pagu' })}${kpi({ label: 'Sisa', value: g.sum.sisa })}</div>
        ${g.warnings.length ? `<div class="alert-x warning mb-3"><div class="ai"><i class="bi bi-exclamation-triangle" aria-hidden="true"></i></div><div><b>Perlu dicek</b><ul class="small mb-0 ps-3">${g.warnings.map(w => `<li>${esc(w)}</li>`).join('')}</ul></div></div>` : ''}
        <details class="mb-3"><summary>Lihat 15 baris pertama</summary><div class="tbl-wrap border rounded-3 mt-2"><table class="tbl compact"><thead><tr><th scope="col">Akun</th><th scope="col" class="r">Pagu</th><th scope="col" class="r">Diblokir</th><th scope="col" class="r">Realisasi</th><th scope="col" class="r">Sisa</th></tr></thead><tbody>${g.rows.slice(0, 15).map(r => `<tr><td>${esc(r.u_akun)}<div class="cell-sub mono">${esc(r.kode)}</div></td><td class="r">${rp(r.pagu)}</td><td class="r">${rp(r.lock)}</td><td class="r">${rp(r.real)}</td><td class="r">${rp(r.sisa)}</td></tr>`).join('')}</tbody></table></div></details>
        <div class="d-flex gap-3 align-items-end flex-wrap"><div style="flex:0 1 240px"><label class="form-label" for="impPer">Periode data</label><input class="form-control" id="impPer" value="${attr(st.periode || g.periode)}" placeholder="Misalnya Oktober 2026" oninput="S.state.imp.periode=this.value"></div><button type="button" class="btn btn-primary ms-auto" id="impSend" onclick="App.impSend()">Bandingkan dengan data sekarang <i class="bi bi-arrow-right" aria-hidden="true"></i></button></div><div class="progress-x mt-3 d-none" id="impProg"><span style="width:0%"></span></div>` : ''}</section>`;
  const tiga = () => `<section class="card-x pad selesai mb-3"><span class="k-icon tone-success"><i class="bi bi-check-lg" aria-hidden="true"></i></span><h2>Realisasi SP2D sudah diperbarui</h2><p class="text-muted">${esc(st.result.impor.periode)}, ${fmtNum(st.result.impor.jumlah_baris_akun)} akun, realisasi <b class="angka">${rpText(st.result.impor.total_realisasi)}</b>${st.result.master.ditambah ? `<br>${fmtNum(st.result.master.ditambah)} kode baru ditambahkan` : ''}${st.result.master.paguBerubah ? `<br>${fmtNum(st.result.master.paguBerubah)} pagu diperbarui` : ''}</p><div class="d-flex gap-2 justify-content-center flex-wrap"><button type="button" class="btn btn-primary" onclick="App.go('ang-sp2d')">Lihat Realisasi SP2D</button><button type="button" class="btn btn-outline" onclick="App.go('ang-gap')">Analisis GAP</button><button type="button" class="btn btn-ghost" onclick="S.state.imp=null;App.rerender()">Impor berkas lain</button></div></section>`;
  document.getElementById('view').innerHTML = pageHead({ title: 'Impor SP2D SAKTI', sub: 'Data baru dipakai setelah Anda periksa dan simpan' }) + langkahAju(st.step, IMP_LANGKAH) + (st.step === 1 ? satu() : st.step === 2 ? impPreviewHtml(st.preview) : tiga()) +
    `<section class="card-x"><div class="card-h"><h2 class="judul-kartu">Riwayat impor</h2></div><div id="tblImpHist"><div class="card-b"><div class="sk sk-line"></div><div class="sk sk-line"></div></div></div></section>`;
  const inp = document.getElementById('impFile'), dz = document.getElementById('impDz');
  if (inp) {
    inp.onchange = () => { if (inp.files[0]) App.impRead(inp.files[0]); };
    ['dragenter', 'dragover'].forEach(e => dz.addEventListener(e, ev => { ev.preventDefault(); dz.classList.add('over'); })); ['dragleave', 'drop'].forEach(e => dz.addEventListener(e, ev => { ev.preventDefault(); dz.classList.remove('over'); }));
    dz.addEventListener('drop', ev => { const f = ev.dataTransfer.files[0]; if (f) App.impRead(f); });
  }
  drawImpHist();
}
function drawImpHist() {
  if (!document.getElementById('tblImpHist') || !S.state.impHist) return;
  Tbl.render('tblImpHist', { rows: S.state.impHist.map(h => Object.assign({ id: h.impor_id }, h)), pageSize: 20, emptyIcon: 'bi-bank', emptyText: 'Belum pernah impor',
    cols: [{ key: 'periode', label: 'Periode', render: h => `<b>${esc(h.periode || 'Tanpa periode')}</b><div class="cell-sub">${esc(h.nama_file)}</div>` }, { key: 'tgl_impor', label: 'Diimpor', render: h => `<span class="nowrap">${esc(tglPendek(h.tgl_impor))}</span><div class="cell-sub">${esc(h.oleh)}</div>` },
      { key: 'jumlah_baris_akun', label: 'Akun', align: 'r', render: h => fmtNum(h.jumlah_baris_akun) }, { key: 'total_pagu_sakti', label: 'Pagu', align: 'r', render: h => rp(h.total_pagu_sakti) }, { key: 'total_realisasi', label: 'Realisasi', align: 'r', render: h => rp(h.total_realisasi) },
      { key: 'status', label: 'Status', render: h => h.status === 'AKTIF' ? badge('success', 'Dipakai sekarang') : badge('neutral', 'Lama') }] });
}
App.impRead = async function (file) {
  toast('info', 'Membaca berkas…');
  try {
    const XLSX = await ensureXlsx(), g = Glp039Parser.parse(XLSX, XLSX.read(await fileToArrayBuffer(file), { type: 'array' }));
    if (!g.rows.length) throw new Error('Tidak ada baris akun yang terbaca. Pastikan berkasnya laporan GLP039.');
    Object.assign(S.state.imp, { parsed: g, fileName: file.name, file, periode: '' }); renderImpor();
  } catch (e) { toast('danger', 'Berkas tidak bisa dibaca', e.message); }
};
App.impSend = async function () {
  const st = S.state.imp, g = st.parsed, btn = document.getElementById('impSend'), asli = btn.innerHTML, prog = document.getElementById('impProg');
  btn.disabled = true; prog.classList.remove('d-none');
  const set = (p, t) => { prog.firstElementChild.style.width = p + '%'; btn.innerHTML = `<span class="spinner-border spinner-border-sm" aria-hidden="true"></span> ${t}`; };
  try {
    set(5, 'Menyiapkan…');
    const b64 = st.file.size <= 10 * 1024 * 1024 ? await fileToB64(st.file) : '', periode = String(st.periode || g.periode || '').trim();
    const mulai = await api('sp2d.begin', { nama_file: st.fileName, periode, total: g.total, format: g.format, b64, mime: st.file.type }, { silent: true }), bagian = [];
    for (let i = 0; i < g.rows.length; i += 150) bagian.push(g.rows.slice(i, i + 150));
    for (let i = 0; i < bagian.length; i++) { set(10 + Math.round((i / bagian.length) * 75), `Mengirim ${i + 1} dari ${bagian.length}…`); await api('sp2d.chunk', { impor_id: mulai.impor_id, n: i, rows: bagian[i] }, { silent: true }); }
    set(92, 'Membandingkan…');
    st.preview = await api('sp2d.preview', { impor_id: mulai.impor_id, chunks: bagian.length }); Object.assign(st, { imporId: mulai.impor_id, chunks: bagian.length, step: 2 });
    renderImpor(); window.scrollTo({ top: 0 });
  } catch (e) { toast('danger', 'Belum bisa dibandingkan', e.message); btn.disabled = false; btn.innerHTML = asli; prog.classList.add('d-none'); }
};
function impPreviewHtml(p) {
  const daftar = (judul, n, kosong, id, teks, tabel) => `<section class="card-x"><div class="card-h"><h2 class="judul-kartu">${judul}</h2>${n ? badge('info', fmtNum(n)) : ''}</div><div class="card-b pt-0">${n ? `<div class="form-check mb-2"><input class="form-check-input" type="checkbox" id="${id}" checked><label class="form-check-label" for="${id}">${teks}</label></div><div class="tbl-wrap border rounded-3" style="max-height:280px;overflow:auto">${tabel}</div>` : `<p class="text-muted mb-0">${kosong}</p>`}</div></section>`;
  return `<div class="kpi-grid mb-3">${kpi({ label: 'Akun terbaca', html: fmtNum(p.jumlah) })}${kpi({ label: 'Pagu', value: p.total.pagu })}${kpi({ label: 'Realisasi', value: p.total.real })}${kpi({ label: 'Pemeriksaan total', html: p.cocokTotal === null ? 'Tidak ada baris total' : p.cocokTotal ? badge('success', 'Cocok') : badge('danger', 'Tidak cocok'), foot: p.barisSisaTidakCocok ? `${fmtNum(p.barisSisaTidakCocok)} baris sisanya tidak cocok` : 'Sisa tiap baris cocok' })}</div>
    <div class="grid-2 mb-3">${daftar('Kode yang belum ada', p.unknown.length, 'Semua kode sudah terdaftar.', 'impAdd', 'Tambahkan ke daftar kode anggaran', `<table class="tbl compact"><tbody>${p.unknown.map(u => `<tr><td>${esc(u.uraian)}<div class="cell-sub mono">${esc(u.kode)}</div></td><td class="r">${rp(u.pagu)}</td></tr>`).join('')}</tbody></table>`)}
      ${daftar('Pagu yang berubah', p.changes.length, 'Tidak ada pagu yang berubah.', 'impPagu', 'Perbarui pagu dan catat riwayatnya', `<table class="tbl compact"><thead><tr><th scope="col">Akun</th><th scope="col" class="r">Lama</th><th scope="col" class="r">Baru</th></tr></thead><tbody>${p.changes.map(c => `<tr><td>${esc(c.uraian)}<div class="cell-sub mono">${esc(c.kode)}${c.usulan !== null && c.usulan !== undefined ? ', ada usulan revisi' : ''}</div></td><td class="r">${rp(c.lama)}</td><td class="r"><b>${rp(c.baru)}</b></td></tr>`).join('')}</tbody></table>`)}</div>
    ${p.revisiCocok.length ? `<section class="card-x pad mb-3"><h2 class="judul-kartu">Usulan revisi yang pagunya sudah sama</h2><p class="small text-muted">Yang dicentang akan ditandai sudah terbit.</p>${p.revisiCocok.map(u => `<div class="form-check"><input class="form-check-input imp-rev" type="checkbox" value="${attr(u.usulan_id)}" id="r${attr(u.usulan_id)}" checked><label class="form-check-label" for="r${attr(u.usulan_id)}"><b>${esc(u.no_usulan)}</b>, Tim ${esc(M.timKode(u.tim_id) || 'Ops')}, tambah ${rpText(u.total_tambah)}</label></div>`).join('')}</section>` : ''}
    ${p.opsRows ? `<p class="small text-muted">${fmtNum(p.opsRows)} baris Ops disimpan sebagai pembanding. Realisasi Ops tetap dihitung dari transaksi.</p>` : ''}
    <div class="d-flex gap-2 justify-content-end mb-3"><button type="button" class="btn btn-outline" onclick="S.state.imp.step=1;App.rerender()">Kembali</button><button type="button" class="btn btn-primary" id="impCommit" onclick="App.impCommit()">Simpan dan pakai data ini</button></div>`;
}
App.impCommit = async function () {
  const st = S.state.imp, btn = document.getElementById('impCommit'), cek = (id) => !!(document.getElementById(id) || {}).checked;
  btn.disabled = true; btn.innerHTML = '<span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Menyimpan…';
  try {
    st.result = await api('sp2d.commit', { impor_id: st.imporId, chunks: st.chunks, addUnknown: cek('impAdd'), applyPagu: cek('impPagu'), closeRevisi: [...document.querySelectorAll('.imp-rev:checked')].map(x => x.value) }, { timeout: 360000 });
    st.step = 3; renderImpor(); window.scrollTo({ top: 0 }); toast('success', 'Impor tersimpan', st.result.impor.periode);
    api('sp2d.history', {}, { silent: true }).then(h => { S.state.impHist = h; drawImpHist(); }).catch(() => null);
  } catch (e) { toast('danger', 'Impor belum tersimpan', e.message); btn.disabled = false; btn.textContent = 'Simpan dan pakai data ini'; }
};

// ═════ Hari libur ═════
PAGES['libur'] = () => renderLibur();
const HARI_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
function renderLibur() {
  if (S.route !== 'libur') return;
  const kini = Number(todayISO().slice(0, 4)), st = S.state.lib = S.state.lib || { tahun: kini }, semua = S.boot.libur || [], all = semua.filter(l => String(l.tanggal).slice(0, 4) === String(st.tahun));
  const tahun = [...new Set(semua.map(l => Number(String(l.tanggal).slice(0, 4))).concat([kini, kini + 1]))].sort(), n = all.filter(l => l.aktif).length;
  document.getElementById('view').innerHTML = pageHead({ title: 'Hari Libur', sub: 'Dipakai menghitung hari kerja untuk semua tenggat berkas',
    actions: `<button type="button" class="btn btn-outline" id="lbSync" onclick="App.liburSync()"><i class="bi bi-arrow-repeat" aria-hidden="true"></i> Ambil dari kalender</button><button type="button" class="btn btn-primary" onclick="App.liburEdit()"><i class="bi bi-plus-lg" aria-hidden="true"></i> Tambah libur</button>` }) + `
    <nav class="subtabs" aria-label="Tahun">${tahun.map(y => `<button type="button" class="subtab ${y === st.tahun ? 'active' : ''}" ${y === st.tahun ? 'aria-current="true"' : ''} data-fk="lb-${y}" onclick="S.state.lib.tahun=${y};App.rerender()">${y}</button>`).join('')}</nav>
    ${ringkasBar(`${fmtNum(n)} hari libur`, `${fmtNum(all.filter(l => l.sumber === 'KALENDER').length)} dari kalender, ${fmtNum(all.filter(l => l.sumber === 'MANUAL').length)} ditambah sendiri`)}<section class="card-x"><div id="tblLib"></div></section>`;
  const aksi = (l) => `<span class="d-inline-flex">${iconBtn('bi-pencil', 'Ubah ' + l.keterangan, `App.liburEdit('${l.id}')`)}${l.aktif || l.sumber !== 'KALENDER' ? iconBtn(l.sumber === 'KALENDER' ? 'bi-eye-slash' : 'bi-trash3', (l.sumber === 'KALENDER' ? 'Matikan ' : 'Hapus ') + l.keterangan, `App.liburDel('${l.id}')`) : ''}</span>`;
  Tbl.render('tblLib', { rows: all, pageSize: 0, defaultSort: { key: 'tanggal', dir: 1 }, emptyIcon: 'bi-calendar3', emptyText: 'Belum ada hari libur ' + st.tahun, emptySub: 'Ambil libur nasional dari kalender, lalu tambahkan cuti bersama bila belum ada.',
    cols: [{ key: 'tanggal', label: 'Tanggal', render: l => `<b class="nowrap">${esc(tglIndo(l.tanggal))}</b><div class="cell-sub">${HARI_ID[new Date(l.tanggal + 'T00:00:00').getDay()]}</div>` }, { key: 'keterangan', label: 'Keterangan', render: l => `${esc(l.keterangan)}${l.aktif ? '' : ' ' + badge('neutral', 'Tidak dihitung')}` },
      { key: 'sumber', label: 'Asal', render: l => l.sumber === 'KALENDER' ? 'Kalender' : 'Ditambah sendiri' }, { key: '_a', label: '', align: 'r', noSort: true, render: aksi }] });
}
function afterLibur(rows) { S.boot.libur = rows; HOLIDAY_SET = null; renderLibur(); Sync.markStale(); }
/** Tampil seketika; dikembalikan bila server menolak. */
function liburKirim(aksi, p, sementara, teks) {
  const lama = S.boot.libur; S.boot.libur = sementara(lama || []); HOLIDAY_SET = null; renderLibur(); Saving.start('Menyimpan hari libur…');
  api(aksi, p, { silent: true }).then(r => { Saving.done(); toast('success', teks, 'Tenggat berkas ikut dihitung ulang.'); afterLibur(r.rows); }, e => { Saving.done(false); S.boot.libur = lama; HOLIDAY_SET = null; renderLibur(); toast('danger', 'Hari libur belum tersimpan', e.message); });
}
App.liburEdit = function (id) {
  const l = id ? (S.boot.libur || []).find(x => x.id === id) : { tanggal: '', keterangan: '', aktif: true };
  modal({ title: id ? 'Ubah hari libur' : 'Tambah hari libur', icon: 'bi-calendar-plus',
    body: `<div class="mb-3"><label class="form-label" for="lbT">Tanggal</label><input type="date" class="form-control" id="lbT" value="${attr(l.tanggal)}"></div><div class="mb-3"><label class="form-label" for="lbK">Keterangan</label><input class="form-control" id="lbK" value="${attr(l.keterangan)}" placeholder="Misalnya Cuti Bersama Idulfitri"></div>
      <div class="form-check form-switch"><input class="form-check-input" type="checkbox" role="switch" id="lbA" ${l.aktif ? 'checked' : ''}><label class="form-check-label" for="lbA">Dihitung sebagai hari libur</label></div>`,
    buttons: [{ label: 'Batal', close: true }, { label: 'Simpan', cls: 'btn-primary', icon: 'bi-check2', onClick: (c) => {
      const t = c.el.querySelector('#lbT'), k = c.el.querySelector('#lbK'), aktif = c.el.querySelector('#lbA').checked; if (!t.value) { t.focus(); toast('warning', 'Isi tanggalnya'); return; } if (!k.value.trim()) { k.focus(); toast('warning', 'Isi keterangannya'); return; }
      const baru = { id: id || 'baru', tanggal: t.value, keterangan: k.value.trim(), aktif, sumber: l.sumber || 'MANUAL' }; c.hide(); S.state.lib.tahun = Number(t.value.slice(0, 4));
      liburKirim('libur.save', { id, tanggal: baru.tanggal, keterangan: baru.keterangan, aktif }, rows => rows.filter(x => x.id !== id).concat(Object.assign({}, l, baru)), 'Hari libur disimpan');
    } }] });
};
App.liburDel = async function (id) {
  const l = (S.boot.libur || []).find(x => x.id === id), kal = l.sumber === 'KALENDER';
  if (!(await confirmDialog({ title: kal ? 'Matikan hari libur ini?' : 'Hapus hari libur ini?', message: `${tglIndo(l.tanggal)}, ${l.keterangan}. ${kal ? 'Tetap tercatat, tetapi dihitung sebagai hari kerja.' : 'Tanggal ini kembali dihitung sebagai hari kerja.'}`, danger: !kal, confirmText: kal ? 'Matikan' : 'Hapus' }))) return;
  liburKirim('libur.delete', { id }, rows => kal ? rows.map(x => x.id === id ? Object.assign({}, x, { aktif: false }) : x) : rows.filter(x => x.id !== id), kal ? 'Hari libur dimatikan' : 'Hari libur dihapus');
};
App.liburSync = async function () {
  const b = document.getElementById('lbSync'), th = S.state.lib.tahun; b.disabled = true; b.innerHTML = '<span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Mengambil…';
  try { const r = await api('libur.sync', { tahun: th }); toast('success', 'Kalender ' + th + ' sudah diambil', fmtNum(r.jumlah) + ' tanggal libur.'); afterLibur(r.rows); } catch (e) { toast('danger', 'Kalender belum bisa diambil', e.message); renderLibur(); }
};
