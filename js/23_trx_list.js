/* ── 23 · AKSI DAFTAR TRANSAKSI & ANTRIAN KELENGKAPAN ─────────────────── */

/** Filter tenggat: SEGERA (lewat), DUE (H-n s.d. Hari H), TINDAK (keduanya), H0 (Hari H), H1…Hn (tepat n hari kerja lagi). */
function flagMatch(t, flag) {
  const i = tenggatInfo(t), lv = i ? i.level : '';
  if (flag === 'SEGERA') return lv === 'late';
  if (flag === 'DUE') return lv === 'h0' || lv === 'hn';
  if (flag === 'TINDAK') return !!lv;
  if (flag === 'H0') return lv === 'h0';
  const m = /^H(\d+)$/.exec(flag);
  if (m) return lv === 'hn' && i.n === Number(m[1]);
  return true;
}
App.trxRestore = async function (id) {
  const r = await apiT('trx.restore', { id });
  toast('success', 'Transaksi dipulihkan');
  S.state.tlDeleted = (S.state.tlDeleted || []).filter(t => t.id !== id);
  if (r && r.trx) afterWrite({ rows: [r.trx] }); else { await refreshData(); rerender(); }
};
/** Tim & PIC transaksi Ops boleh diisi tangan; Non Ops selalu mengikuti pemetaan kodenya. */
App.trxBulkTim = function (semua) {
  const w = ws(), ids = semua.filter(i => { const t = w && w.byId[i]; return t && t.klasifikasi === 'OPS' && (!t.terkunci || hasPerm('trx.edit_locked')); });
  if (!ids.length) { toast('info', 'Tidak ada transaksi Ops yang bisa diubah', 'Tim transaksi Non Ops mengikuti pemetaan kode anggarannya.'); return; }
  modal({
    title: 'Tim untuk ' + ids.length + ' transaksi Ops', icon: 'bi-people',
    body: `${ids.length < semua.length ? `<p class="small text-muted">${semua.length - ids.length} transaksi lain dilewati karena Non Ops atau terkunci.</p>` : ''}<div class="mb-3"><label class="form-label" for="btTim">Tim</label><select class="form-select" id="btTim" onchange="document.getElementById('btPic').innerHTML=selectOpts(M.picOpts(this.value),'',{empty:'Tanpa PIC'})">${selectOpts(M.timOpts(), '', { empty: 'Pilih tim' })}</select></div>
      <div><label class="form-label" for="btPic">PIC</label><select class="form-select" id="btPic"><option value="">Tanpa PIC</option></select></div>`,
    buttons: [{ label: 'Batal', close: true }, { label: 'Simpan', cls: 'btn-primary', icon: 'bi-check2', onClick: async (c) => {
      const tim = c.el.querySelector('#btTim').value;
      if (!tim) { toast('warning', 'Pilih tim lebih dulu'); return; }
      const pic = c.el.querySelector('#btPic').value, tk = M.timKode(tim), before = rowsBefore(ids);
      ids.forEach(i => { Object.assign(w.byId[i], { tim_id: tim, tim_kode_snapshot: tk, pic_id: pic }); wsUpsert(w.byId[i]); });
      c.hide(); clearTblSel(); afterLocal();
      Saving.start('Menyimpan tim…');
      trxQueue(ids, () => api('trx.bulk', { op: 'tim', ids, value: { tim_id: tim, pic_id: pic } }, { silent: true })).then(r => {
        Saving.done(); afterWrite({ rows: r.rows || [] }); toast('success', r.jumlah + ' transaksi diperbarui', 'Tim ' + tk + (pic ? ' / ' + M.picKode(pic) : ''));
      }, (e) => { Saving.done(false); rowsRestore(before); afterLocal(); toast('danger', 'Tim belum tersimpan', e.message); });
    } }]
  });
};
/** Pindahkan PIC Keuangan (Super Admin): dipakai untuk transaksi impor yang tercatat atas nama pengimpor. */
App.trxPindahPic = function (ids) {
  const calon = (S.users || []).filter(u => u.aktif !== false && u.kelompok_login !== 'PENGELOLA_KEGIATAN' && u.role_id !== 'PIC_KEGIATAN');
  modal({
    title: 'Pindahkan PIC Keuangan', icon: 'bi-person-gear',
    body: `<p>${fmtNum(ids.length)} transaksi akan dipegang orang yang dipilih. Pengingat WhatsApp berikutnya juga pindah ke orang itu.</p>
      <div class="mb-3"><label class="form-label" for="ppU">PIC Keuangan baru <span class="req">*</span></label><select class="form-select" id="ppU">${selectOpts(calon.map(u => ({ value: u.id, label: u.nama })), '', { empty: 'Pilih orang' })}</select></div>
      <div><label class="form-label" for="ppA">Alasan <span class="req">*</span></label><textarea class="form-control" id="ppA" rows="2"></textarea></div>`,
    buttons: [{ label: 'Batal', close: true }, { label: 'Pindahkan', cls: 'btn-primary', icon: 'bi-check2', onClick: async (c) => {
      const user_id = c.el.querySelector('#ppU').value, alasan = c.el.querySelector('#ppA').value.trim();
      if (!user_id || !alasan) { toast('warning', 'Pilih orang dan isi alasannya'); return; }
      const w = ws(), before = rowsBefore(ids), nama = (calon.find(u => u.id === user_id) || {}).nama;
      Object.keys(before).forEach(i => { w.byId[i].pic_keuangan_id = user_id; wsUpsert(w.byId[i]); });
      c.hide(); clearTblSel(); afterLocal(ids);
      Saving.start('Memindahkan PIC Keuangan…');
      trxQueue(ids, () => api('trx.pindahPicKeuangan', { ids, user_id, alasan }, { silent: true })).then(r => {
        Saving.done(); toast('success', r.jumlah + ' transaksi dipindahkan', 'Ke ' + nama);
        if (!Sync.menyusul) refreshData({});
      }, (e) => { Saving.done(false); rowsRestore(before); afterLocal(); toast('danger', 'PIC Keuangan belum dipindahkan', e.message); });
    } }]
  });
};
/** Ekspor baris transaksi lengkap ke Excel (.xlsx). */
async function exportTrxXlsx(rows) {
  const XLSX = await ensureXlsx();
  const data = rows.map(t => ({
    'No. Register': t.no_register, 'Jenis': t.jenis, 'Sub-tag': t.sub_tag_plsg, 'Klasifikasi': t.klasifikasi === 'OPS' ? 'Ops' : 'Non Ops',
    'Tgl Mulai': t.tgl_mulai, 'Tgl Selesai': t.tgl_selesai, 'Tim': M.timKode(t.tim_id), 'PIC': M.picKode(t.pic_id), 'Uraian': t.uraian, 'Tempat': t.tempat,
    'No. ST': t.no_st, 'Tgl ST': t.tgl_st, 'No. SK': t.no_sk, 'MAK': t.kode_anggaran, 'Nilai Bruto': t.nilai, 'PPh 21': t.pph21, 'PPh 22': t.pph22, 'PPh 23': t.pph23,
    'PPh 4(2)': t.pph4_2, 'PPN': t.ppn, 'Nilai Bersih': t.nilai_bersih, 'Penerima': t.penerima, 'Penyedia': t.nama_penyedia, 'No. Kuitansi': t.no_kuitansi,
    'Status Kelengkapan': (ST_KEL[t.status_kelengkapan] || {}).label, 'Kurang': (t.kurangList || []).join(', '), 'Tenggat Kelengkapan': t.deadline_kelengkapan,
    'Metode': M.metodeNama(t.metode_perwab), 'Batch': t.label_batch, 'Status Perwab': t.status_perwab, 'No. SPP': t.no_spp,
    'Tgl SP2D': t.tgl_sp2d, 'Tgl TF': t.tgl_tf, 'No. SP2D': t.no_sp2d, 'Tenggat': (() => { const i = tenggatInfo(t); return !i || !i.level ? '' : i.level === 'late' ? 'Segera Proses!' : i.level === 'h0' ? 'Hari H' : 'H-' + i.n; })(),
    'PIC Keuangan': M.picKeuNama(t), 'Sumber': t.sumber_input, 'Catatan': t.catatan, 'Dibuat': t.created_at, 'Diubah': t.updated_at, 'Oleh': t.updated_by
  }));
  const wb = XLSX.utils.book_new();
  if (!data.length) { toast('info', 'Tidak ada baris untuk diunduh'); return; }
  const wsx = XLSX.utils.json_to_sheet(data);
  wsx['!cols'] = Object.keys(data[0] || { a: 1 }).map(k => ({ wch: Math.min(48, Math.max(10, k.length + 2)) }));
  XLSX.utils.book_append_sheet(wb, wsx, 'Transaksi');
  XLSX.writeFile(wb, `Transaksi SPJKU DMN TA ${S.ta} - ${todayISO()}.xlsx`);
  toast('success', 'Ekspor selesai', fmtNum(rows.length) + ' baris.');
}
/** Kosongkan pilihan pada tabel yang sedang tampil (setelah aksi massal berhasil). */
function clearTblSel() { Object.keys(TBL_REG).forEach(cid => { if (document.getElementById(cid)) Tbl.clearSel(cid); }); }

// ═════ Antrian Kelengkapan ═════
const AQ_BERSIH = () => ({ jenis: '', tim: '', kel: '', q: '', mine: false });
PAGES['trx-antrian'] = (p) => withWs((w, d) => renderAntrian(w, d, p), true);
App.aqSet = function (k, v) { S.state.aq[k] = v; S.params = {}; Tbl.resetPage('tblAq'); rerender(); };
App.aqCari = debounce(function (v) { const el = document.getElementById('aqQ'), pos = el ? el.selectionStart : 0; App.aqSet('q', v); const n = document.getElementById('aqQ'); if (n) { n.focus({ preventScroll: true }); try { n.setSelectionRange(pos, pos); } catch (e) { /* abaikan */ } } }, 250);
function renderAntrian(w, d, p) {
  if (p && Object.keys(p).length) { S.state.aq = Object.assign(AQ_BERSIH(), p); Tbl.clearSel('tblAq'); S.params = {}; }
  const st = S.state.aq = S.state.aq || AQ_BERSIH(), u = S.user;
  const dasar = w.trx.filter(t => t.status_perwab === 'PROSES' && !t.batch_id && t.status_kelengkapan !== 'LENGKAP' && (!st.jenis || t.jenis === st.jenis) && (!st.tim || t.tim_id === st.tim) &&
    (!st.mine || t.pic_keuangan_id === u.id || t.created_by === u.username) && (!st.q || (t.uraian + ' ' + t.no_register + ' ' + (t.penerima || '')).toLowerCase().indexOf(st.q.toLowerCase()) >= 0));
  const rows = dasar.filter(t => !st.kel || (st.kel === 'SEGERA' ? isLateT(t) : t.status_kelengkapan === st.kel)).sort((a, b) => (isLateT(b) - isLateT(a)) || cmp(a.deadline_kelengkapan, b.deadline_kelengkapan));
  S.state.aqRows = rows.map(t => t.id);
  const nK = (k) => dasar.filter(t => k === 'SEGERA' ? isLateT(t) : t.status_kelengkapan === k).length, canBulk = hasPerm('doc.check'), pub = (t) => pubRowFromTrx(t);
  const chip = (k, cls, icon, teks) => rbChip(st.kel === k, cls + (k === 'SEGERA' && nK(k) ? ' kedip' : ''), icon, `${teks} <span class="cn">${fmtNum(nK(k))}</span>`, `App.aqSet('kel','${st.kel === k ? '' : k}')`);
  setJudul('Antrian Kelengkapan', 'Tekan nama dokumen untuk mencatat sudah ada. Tersimpan otomatis');
  document.getElementById('view').innerHTML = `
    ${ringkasBar(fmtNum(rows.length) + ' berkas', rows.length ? rpShort(sumBy(rows, t => t.nilai)) : '', chip('SEGERA', 'lewat', 'bi-alarm-fill', 'Segera Proses!') + chip('BELUM_LENGKAP', 'due', 'bi-file-earmark-minus-fill', 'Belum lengkap') + chip('BELUM_DIUPDATE', 'neutral', 'bi-dash-circle', 'Belum diupdate'))}
    <div class="card-x mb-3 no-print"><div class="filter-bar">
      <div class="f-item"><label for="aqT">Tim</label><select id="aqT" class="form-select" onchange="App.aqSet('tim',this.value)">${selectOpts([{ value: '', label: 'Semua tim' }].concat(M.timOpts(true)), st.tim)}</select></div>
      <div class="f-item"><label for="aqJ">Jenis</label><select id="aqJ" class="form-select" onchange="App.aqSet('jenis',this.value)">${selectOpts([{ value: '', label: 'Semua jenis' }].concat(['SPD', 'JP', 'PLSG', 'SKT'].map(j => ({ value: j, label: j + ' · ' + JENIS_NAMA[j] }))), st.jenis)}</select></div>
      <div class="f-item wide"><label for="aqQ">Cari</label><div class="search-box"><i class="bi bi-search" aria-hidden="true"></i><input type="search" id="aqQ" class="form-control" value="${attr(st.q)}" oninput="App.aqCari(this.value)" placeholder="Uraian, register, atau penerima"></div></div>
      <div class="f-item tetap"><div class="form-check form-switch"><input class="form-check-input" type="checkbox" role="switch" id="aqM" ${st.mine ? 'checked' : ''} onchange="App.aqSet('mine',this.checked)"><label class="form-check-label" for="aqM">Input saya</label></div></div>
      ${st.tim || st.jenis || st.q || st.kel || st.mine ? `<div class="f-item tetap"><button type="button" class="btn btn-ghost" onclick="S.state.aq=null;App.rerender()">Hapus semua</button></div>` : ''}</div></div>
    <div class="card-x"><div id="tblAq"></div></div>`;
  const kunci = (t) => t.terkunci && !hasPerm('trx.edit_locked');
  Tbl.render('tblAq', {
    rows, pageSize: 50, emptyIcon: 'bi-check2-all', emptyText: st.q || st.tim || st.jenis || st.kel || st.mine ? 'Tidak ada yang cocok' : 'Semua berkas sudah lengkap', emptySub: st.kel ? 'Hapus saringan untuk melihat berkas lain.' : '',
    selectable: canBulk, canSelect: t => !kunci(t), onRow: id => App.trxDetail(id), namaBaris: t => t.uraian,
    bulk: (ids) => `<button type="button" class="btn btn-sm btn-primary" onclick="App.aqBulkLengkap(Tbl.selected('tblAq'))"><i class="bi bi-check2-all" aria-hidden="true"></i> Tandai lengkap</button>${ids.length < rows.length ? `<button type="button" class="btn btn-sm btn-ghost" onclick="App.aqSelectAll()">Pilih semua ${fmtNum(rows.length)}</button>` : ''}`,
    cols: [
      { key: 'uraian', label: 'Kegiatan', render: t => `<div class="tbl-uraian"><div class="t1 clamp-2" title="${attr(t.uraian)}">${esc(t.uraian)}</div><div class="t2">${regTeks(t.no_register)} · ${esc(t.jenis)} · ${esc(tglRentang(t.tgl_mulai, t.tgl_selesai))}</div></div>` },
      { key: 'tim_id', label: 'Tim', sortVal: t => M.timKode(t.tim_id), render: t => t.klasifikasi === 'OPS' && !t.tim_id ? '<span class="chip-tim">Ops</span>' : chipTim(t.tim_id) },
      { key: 'nilai', label: 'Nilai', align: 'r', render: t => rp(t.nilai) },
      { key: '_doc', label: 'Dokumen wajib', noSort: true, render: t => `<div class="dok-pilih" data-aqd="${t.id}">${aqChips(t)}</div>` },
      { key: 'deadline_kelengkapan', label: 'Tenggat', render: t => `<div data-aqs="${t.id}">${tenggatSel(pub(t))}</div>` }],
    card: t => kartuTrx(pub(t), { pilih: canBulk, kunci: kunci(t), sel: Tbl.selected('tblAq').indexOf(t.id) >= 0, isi: `<div class="dok-pilih mt-2" data-aqd="${t.id}">${aqChips(t)}</div><div class="tc-row"><span>Batas lengkap ${esc(tglPendek(t.deadline_kelengkapan))}</span></div>` })
  });
}
/** Dokumen wajib sebagai tombol bertanda: hijau sudah ada, oranye masih kurang. Selalu menyebut namanya. */
function aqChips(t) {
  const boleh = hasPerm('doc.check') && (!t.terkunci || hasPerm('trx.edit_locked'));
  return M.wajib(t.jenis).map(d => { const ada = t['dok_' + d] === true; return `<button type="button" class="dok-c ${ada ? 'ada' : ''}" aria-pressed="${ada}" ${boleh ? `onclick="App.aqToggle('${t.id}','${d}')"` : 'disabled'}><i class="bi ${ada ? 'bi-check-circle-fill' : 'bi-circle'}" aria-hidden="true"></i>${esc(M.dokNama(d))}</button>`; }).join('') || '<span class="text-muted small">Tidak ada dokumen wajib</span>';
}
const AQ_CHAIN = {}, AQ_N = {};
function aqPaint(t) {
  document.querySelectorAll(`[data-aqd="${t.id}"]`).forEach(el => { el.innerHTML = aqChips(t); });
  document.querySelectorAll(`[data-aqs="${t.id}"]`).forEach(el => { el.innerHTML = t.status_kelengkapan === 'LENGKAP' ? badge('success', 'Lengkap') : tenggatSel(pubRowFromTrx(t)); });
}
/** Centang instan (optimistic UI) + sinkron latar belakang; dibatalkan bila server gagal. */
App.aqToggle = function (id, d) {
  const t = ws().byId[id];
  if (!t) return;
  const before = {}, beforeSt = t.status_kelengkapan, beforeUpd = t.ceklis_diupdate;
  M.wajib(t.jenis).forEach(k => { before[k] = t['dok_' + k] === true; });
  const ceklis = Object.assign({}, before, { [d]: !before[d] });
  M.wajib(t.jenis).forEach(k => { t['dok_' + k] = ceklis[k]; });
  t.ceklis_diupdate = true;
  const kurang = M.wajib(t.jenis).filter(k => !ceklis[k]);
  t.status_kelengkapan = kurang.length ? 'BELUM_LENGKAP' : 'LENGKAP';
  enrichTrx(t);
  aqPaint(t);
  const urut = AQ_N[id] = (AQ_N[id] || 0) + 1;       // centang beruntun: hanya jawaban terakhir yang dipakai
  AQ_CHAIN[id] = (AQ_CHAIN[id] || Promise.resolve()).then(() => api('trx.checklist', { id, ceklis }, { silent: true }))
    .then(r => { if (AQ_N[id] !== urut) return; wsUpsert(r.trx); S.verKita(r.trx); saveWsLocal(S.ta); if (r.trx.status_kelengkapan === 'LENGKAP') toast('success', 'Berkas lengkap', (isUnreg(r.trx.no_register) ? r.trx.uraian.slice(0, 50) : r.trx.no_register) + ' siap diajukan.'); renderNav(); Sync.later(4000); })
    .catch(e => {
      if (AQ_N[id] !== urut) return;
      M.wajib(t.jenis).forEach(k => { t['dok_' + k] = before[k]; });
      t.status_kelengkapan = beforeSt; t.ceklis_diupdate = beforeUpd;
      enrichTrx(t);
      aqPaint(t);
      toast('danger', 'Ceklis gagal disimpan', e.message);
    });
};

/** Pilih seluruh transaksi di antrian (lintas halaman tabel). */
App.aqSelectAll = function () {
  const st = S.state.tbl_tblAq;
  if (!st) return;
  (S.state.aqRows || []).forEach(id => { const t = ws() && ws().byId[id]; if (t && (!t.terkunci || hasPerm('trx.edit_locked'))) st.sel.add(id); });
  Tbl.syncSel('tblAq');
};
/** Tandai SEMUA dokumen wajib lengkap untuk transaksi terpilih (ceklis massal). */
App.aqBulkLengkap = async function (ids) {
  if (!ids || !ids.length) return;
  const w = ws();
  const list = ids.map(i => w.byId[i]).filter(Boolean);
  const jenis = groupSum(list, t => t.jenis);
  const ok = await confirmDialog({
    title: 'Tandai ' + ids.length + ' transaksi lengkap?', confirmText: 'Ya, tandai lengkap',
    html: `<p class="mb-2">Semua dokumen wajibnya dicatat <b>ada</b>, lalu tenggat pengajuan mulai dihitung.</p>
      <ul class="small text-muted mb-0 ps-3">${Object.keys(jenis).map(j => `<li>${jenis[j]} ${esc(j)}: ${esc(M.wajib(j).map(M.dokNama).join(', '))}</li>`).join('')}</ul>`
  });
  if (!ok) return;
  // Tampil lengkap seketika; dikembalikan bila server menolak
  const bisa = list.filter(t => !t.terkunci || hasPerm('trx.edit_locked')), before = rowsBefore(bisa.map(t => t.id));
  bisa.forEach(t => { M.wajib(t.jenis).forEach(d => { t['dok_' + d] = true; }); t.ceklis_diupdate = true; localKelengkapan(t); wsUpsert(t); });
  Tbl.clearSel('tblAq'); afterLocal(bisa.map(t => t.id));
  Saving.start('Menyimpan ' + fmtNum(ids.length) + ' ceklis…');
  trxQueue(ids, () => api('trx.checklistBulk', { ids }, { silent: true })).then(r => {
    Saving.done(); const jadi = (r.rows || []).map(x => x.id);
    rowsRestore(before, Object.keys(before).filter(i => jadi.indexOf(i) < 0));
    toast('success', r.jumlah + ' transaksi ditandai lengkap', r.dilewati && r.dilewati.length ? 'Dilewati: ' + r.dilewati.join(', ') : 'Siap diajukan.');
    afterWrite({ rows: r.rows || [] });
  }, (e) => { Saving.done(false); rowsRestore(before); afterLocal(); toast('danger', 'Ceklis massal belum tersimpan', e.message); });
};
