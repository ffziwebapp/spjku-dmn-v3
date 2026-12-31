/* ── 31 · ADMIN: kode anggaran & pagu, tahun anggaran ─────────────────── */

PAGES['adm-anggaran'] = () => withAdmin('adm.ang.list', {}, renderAdmAng);
function renderAdmAng(r) {
  S.state.admAng = S.state.admAng || { tab: 'NON_OPS', q: '', tim: '', akun: [], unmapped: false };
  if (!Array.isArray(S.state.admAng.akun)) S.state.admAng.akun = [];
  S.state.admAngData = r;
  drawAdmAng();
}
App.aaSet = function (k, v) { S.state.admAng[k] = v; if (k === 'tab') { S.state.admAng.akun = []; S.state.admAng.unmapped = false; Tbl.clearSel('tblAdmAng'); } Tbl.resetPage('tblAdmAng'); drawAdmAng(); };
App.aaSearch = debounce(function (v) { App.aaSet('q', v); const el = document.getElementById('aaQ'); if (el) { el.focus(); try { el.setSelectionRange(v.length, v.length); } catch (e) { /* abaikan */ } } }, 250);
function drawAdmAng() {
  const st = S.state.admAng, r = S.state.admAngData;
  const akunOf = (a) => a.akun || String(a.kode_lengkap || '').split('.')[5] || '';
  const rows = r.rows.filter(a => a.klasifikasi === st.tab && (!st.tim || a.tim_id === st.tim) &&
    (!st.akun.length || st.akun.indexOf(akunOf(a)) >= 0) && (!st.unmapped || !a.tim_id) &&
    (!st.q || (a.kode_lengkap + ' ' + a.uraian_akun + ' ' + a.uraian_komp + ' ' + a.uraian_subkomp).toLowerCase().indexOf(st.q.toLowerCase()) >= 0)).map(a => Object.assign({ id: a.kode_lengkap }, a));
  S.state.admAngRows = rows.map(a => a.id);
  const all = r.rows.filter(a => a.klasifikasi === st.tab);
  const ef = (a) => a.pagu_usulan !== null && a.pagu_usulan !== '' && a.pagu_usulan !== undefined ? a.pagu_usulan : a.pagu_definitif;
  const tanpaTim = all.filter(a => st.tab === 'NON_OPS' && !a.tim_id && a.aktif).length;
  // Pilihan filter kode akun (6 digit terakhir) — bisa pilih lebih dari satu
  const akunCnt = {}, akunUr = {};
  all.forEach(a => { const k = akunOf(a); if (!k) return; akunCnt[k] = (akunCnt[k] || 0) + 1; if (!akunUr[k] && a.uraian_akun) akunUr[k] = a.uraian_akun; });
  const akunOpts = Object.keys(akunCnt).sort().map(k => ({ value: k, label: k + (akunUr[k] ? ' ' + akunUr[k] : ''), sub: akunCnt[k] + ' kode anggaran' }));
  const canMap = hasPerm('admin.anggaran');
  document.getElementById('view').innerHTML = admHead('Kode Anggaran dan Pagu', 'Tim dan PIC Non Ops mengikuti Pemetaan Tim/PIC',
    `<button type="button" class="btn btn-outline" onclick="App.angImport()"><i class="bi bi-upload" aria-hidden="true"></i> Impor Excel</button>
     ${st.tab === 'NON_OPS' ? (canRoute('adm-peta') ? `<button type="button" class="btn btn-outline" onclick="App.go('adm-peta')"><i class="bi bi-diagram-2" aria-hidden="true"></i> Atur tim</button>` : '') : `<button type="button" class="btn btn-outline" onclick="App.angSeedOps()"><i class="bi bi-box-arrow-in-down" aria-hidden="true"></i> Muat kode Ops bawaan</button>`}
     <button type="button" class="btn btn-primary" onclick="App.angEdit()"><i class="bi bi-plus-lg" aria-hidden="true"></i> Tambah kode</button>`) + `
    <div class="subtabs">${[['NON_OPS', 'Non Ops'], ['OPS', 'Ops']].map(t => `<button type="button" class="subtab ${st.tab === t[0] ? 'active' : ''}" onclick="App.aaSet('tab','${t[0]}')">${t[1]}<span class="count">${r.rows.filter(a => a.klasifikasi === t[0]).length}</span></button>`).join('')}</div>
    <div class="kpi-grid mb-3">${kpi({ label: 'Pagu definitif', value: sumBy(all, a => a.pagu_definitif) })}${kpi({ label: 'Pagu efektif', value: sumBy(all, ef), cls: '' })}
      ${kpi({ label: 'Realisasi berjalan', value: sumBy(all, a => a.realisasi) })}${kpi({ label: st.tab === 'NON_OPS' ? 'Kode tanpa tim' : 'Jumlah kode', html: fmtNum(st.tab === 'NON_OPS' ? tanpaTim : all.length), onclick: st.tab === 'NON_OPS' && tanpaTim ? `App.aaSet('unmapped', !S.state.admAng.unmapped)` : '', foot: st.tab === 'NON_OPS' && tanpaTim ? (st.unmapped ? 'Sedang ditampilkan' : 'Tekan untuk melihat') : '' })}</div>
    <div class="card-x mb-3 no-print"><div class="filter-bar">
      <div class="f-item wide"><label for="aaQ">Cari</label><div class="search-box"><i class="bi bi-search" aria-hidden="true"></i><input id="aaQ" class="form-control" value="${attr(st.q)}" placeholder="Kode atau uraian" oninput="App.aaSearch(this.value)"></div></div>
      <div class="f-item"><label for="aaAkun">Kode akun</label>${comboHtml('aaAkun', { options: akunOpts, value: st.akun, multi: true, placeholder: 'Semua akun', searchPlaceholder: 'Ketik kode akun atau uraian', onChange: v => App.aaSet('akun', v) })}</div>
      ${st.tab === 'NON_OPS' ? `<div class="f-item"><label for="aaT">Tim</label><select id="aaT" class="form-select" onchange="App.aaSet('tim',this.value)">${selectOpts([{ value: '', label: 'Semua' }].concat(M.timOpts(true)), st.tim)}</select></div>
      <div class="f-item" style="flex:0 0 auto;min-width:0"><div class="form-check form-switch mb-2"><input class="form-check-input" type="checkbox" id="aaUn" ${st.unmapped ? 'checked' : ''} onchange="App.aaSet('unmapped',this.checked)"><label class="form-check-label small" for="aaUn">Belum ada tim saja</label></div></div>` : ''}
      ${st.q || st.tim || st.akun.length || st.unmapped ? `<div class="f-item" style="flex:0 0 auto;min-width:0"><button type="button" class="btn btn-outline" onclick="Object.assign(S.state.admAng,{q:'',tim:'',akun:[],unmapped:false});drawAdmAng()"><i class="bi bi-x-circle" aria-hidden="true"></i> Hapus filter</button></div>` : ''}</div></div>
    <div class="card-x"><div class="card-h"><h2 class="judul-kartu">Daftar kode</h2><span class="card-sub">${fmtNum(rows.length)} kode</span></div><div id="tblAdmAng"></div></div>`;
  Tbl.render('tblAdmAng', {
    rows, pageSize: 50, defaultSort: { key: 'kode_lengkap', dir: 1 }, emptyText: 'Belum ada kode', emptySub: st.tab === 'OPS' ? 'Tekan Muat kode Ops bawaan.' : 'Impor dari GLP039, atau tambah satu per satu.',
    selectable: canMap && st.tab === 'OPS',
    bulk: (ids) => `<button type="button" class="btn btn-sm btn-primary" onclick="App.angBulkTim(Tbl.selected('tblAdmAng'))"><i class="bi bi-people" aria-hidden="true"></i> Atur tim ${ids.length} kode</button>
      ${ids.length < rows.length ? `<button type="button" class="btn btn-sm btn-ghost" onclick="App.aaSelectAll()">Pilih semua ${fmtNum(rows.length)} kode</button>` : ''}`,
    cols: [
      { key: 'kode_lengkap', label: 'Akun', sticky: true, width: '250px', render: a => `<b>${esc(a.uraian_akun)}</b>${a.aktif ? '' : ' ' + badge('neutral', 'Nonaktif')}<div class="cell-sub mono">${esc(a.kode_lengkap)}</div>` },
      { key: 'tim_id', label: 'Tim / PIC', sortVal: a => M.timKode(a.tim_id), render: a => a.tim_id ? `${chipTim(a.tim_id)}${a.pic_id ? '<div class="cell-sub">' + esc(M.picKode(a.pic_id)) + '</div>' : ''}` : (st.tab === 'NON_OPS' ? badge('warning', 'Belum ada tim') : '<span class="text-muted">Bersama</span>') },
      { key: 'pagu_definitif', label: 'Pagu', align: 'r', render: a => rp(a.pagu_definitif) + (Number(a.pagu_awal) !== Number(a.pagu_definitif) ? `<div class="cell-sub">awal ${rpText(a.pagu_awal)}</div>` : '') },
      { key: 'pagu_usulan', label: 'Usulan revisi', align: 'r', render: a => a.pagu_usulan !== null && a.pagu_usulan !== '' && a.pagu_usulan !== undefined ? `<b>${rp(a.pagu_usulan)}</b>` : '<span class="text-muted">tidak ada</span>' },
      { key: 'realisasi', label: 'Realisasi', align: 'r', render: a => `${rp(a.realisasi)}<div class="cell-sub">${fmtNum(a.jumlah_trx)} transaksi</div>` },
      { key: '_a', label: '', noSort: true, render: a => `<div class="d-flex gap-1">${iconBtn('bi-pencil', 'Ubah ' + a.kode_lengkap, `App.angEdit('${a.kode_lengkap}')`)}${iconBtn('bi-clock-history', 'Riwayat pagu ' + a.kode_lengkap, `App.angHist('${a.kode_lengkap}')`)}${iconBtn(a.jumlah_trx ? 'bi-slash-circle' : 'bi-trash3', (a.jumlah_trx ? 'Matikan ' : 'Hapus ') + a.kode_lengkap, `App.angDel('${a.kode_lengkap}',${a.jumlah_trx})`, 'text-danger')}</div>` }
    ]
  });
}
App.aaSelectAll = function () {
  const st = S.state.tbl_tblAdmAng;
  if (!st) return;
  (S.state.admAngRows || []).forEach(id => st.sel.add(id));
  Tbl.syncSel('tblAdmAng');
};
/** Simpan hasil ubah kode anggaran: tampilan admin, cache menu, dan data publik di memori diperbarui seketika. */
function angApplyResult(res, changed) {
  S.state.admAngData = res;
  AdmCache.set(AdmCache.key('adm.ang.list', {}), res);
  const d = snap();
  if (d && changed) {
    changed.forEach(c => { const a = d.angIdx[c.kode_lengkap]; if (a) { if (c.tim_id !== undefined) a.tim = c.tim_id; if (c.pic_id !== undefined) a.pic = c.pic_id; } });
  }
  Sync.markStale();
}
/** Tag Tim/PIC untuk banyak kode anggaran sekaligus. */
App.angBulkTim = function (ids) {
  if (!ids || !ids.length) return;
  const st = S.state.admAng;
  modal({
    title: 'Atur tim untuk ' + ids.length + ' kode Ops', icon: 'bi-people',
    body: `<div class="small text-muted mb-3">Kode terpilih: <span class="mono">${ids.slice(0, 4).map(esc).join(', ')}</span>${ids.length > 4 ? ', dan ' + (ids.length - 4) + ' lainnya' : ''}</div>
      <div class="mb-3"><label class="form-label" for="abTim">Tim ${st.tab === 'NON_OPS' ? '<span class="req">*</span>' : ''}</label><select class="form-select" id="abTim" onchange="document.getElementById('abPic').innerHTML=selectOpts(M.picOpts(this.value),'',{empty:'Tanpa PIC'})">${selectOpts(M.timOpts(), '', { empty: 'Bersama, tanpa tim' })}</select></div>
      <div><label class="form-label" for="abPic">PIC</label><select class="form-select" id="abPic"><option value="">Tanpa PIC</option></select></div>`,
    buttons: [{ label: 'Batal', close: true }, { label: 'Terapkan', cls: 'btn-primary', icon: 'bi-check2', onClick: async (c) => {
      const tim = c.el.querySelector('#abTim').value, pic = c.el.querySelector('#abPic').value;
      if (st.tab === 'NON_OPS' && !tim) { toast('warning', 'Pilih tim'); return; }
      const rows = ids.map(k => ({ kode_lengkap: k, tim_id: tim, pic_id: pic }));
      // Optimistis: tabel & data publik berubah seketika; server menyimpan di latar (dikembalikan bila gagal)
      const data = S.state.admAngData;
      const before = {};
      data.rows.forEach(a => { if (ids.indexOf(a.kode_lengkap) >= 0) { before[a.kode_lengkap] = { tim_id: a.tim_id, pic_id: a.pic_id }; a.tim_id = tim; a.pic_id = pic; } });
      c.hide();
      Tbl.clearSel('tblAdmAng');
      angApplyResult(data, rows);
      drawAdmAng();
      Saving.start('Menyimpan ' + ids.length + ' kode…');
      (async () => {
        let res = null;
        for (let i = 0; i < rows.length; i += 300) res = await api('adm.ang.save', { rows: rows.slice(i, i + 300) }, { silent: true });
        return res;
      })().then(res => {
        Saving.done();
        if (res) { angApplyResult(res, rows); if (S.route === 'adm-anggaran') drawAdmAng(); }
        toast('success', ids.length + ' kode disimpan');
      }, (e) => {
        Saving.done(false);
        data.rows.forEach(a => { const b = before[a.kode_lengkap]; if (b) Object.assign(a, b); });
        angApplyResult(data, Object.keys(before).map(k => Object.assign({ kode_lengkap: k }, before[k])));
        if (S.route === 'adm-anggaran') drawAdmAng();
        toast('danger', 'Tim belum tersimpan', e.message);
      });
    } }]
  });
};
App.angHist = function (kode) {
  const hs = S.state.admAngData.histori.filter(h => h.kode_lengkap === kode).sort((a, b) => a.versi_ke - b.versi_ke);
  modal({ title: 'Riwayat pagu ' + kode, icon: 'bi-clock-history', body: hs.length ? `<ul class="timeline">${hs.map(h => `<li><div class="tl-t">${esc(h.label)} · ${rp(h.pagu_sesudah)}</div><div class="tl-s">${h.versi_ke ? 'dari ' + rpText(h.pagu_sebelum) + ', ' : ''}${esc(h.ref_id || ({ IMPOR_RKAKL: 'impor Excel', IMPOR_SAKTI: 'impor SAKTI', MANUAL: 'diubah manual', AWAL: 'pagu awal' })[h.sumber] || String(h.sumber || '').toLowerCase().replace(/_/g, ' '))}, ${esc(tglPendek(h.tanggal))} oleh ${esc(h.oleh)}</div></li>`).join('')}</ul>` : emptyState('bi-clock', 'Belum ada riwayat'), buttons: [{ label: 'Tutup', close: true }] });
};
App.angEdit = function (kode) {
  const a = kode ? S.state.admAngData.rows.find(x => x.kode_lengkap === kode) : { aktif: true, tim_id: '', pic_id: '' };
  modal({
    title: kode ? 'Ubah kode ' + kode : 'Tambah kode anggaran', icon: 'bi-diagram-3', size: 'lg',
    body: `<div class="row g-3">
      <div class="col-md-8"><label class="form-label" for="akK">Kode lengkap <span class="req">*</span></label><input class="form-control mono" id="akK" value="${attr(a.kode_lengkap || '')}" ${kode ? 'readonly' : ''} placeholder="4493.AAG.001.051.A.521211"></div>
      <div class="col-md-4"><span class="form-label">Status</span><div class="form-check form-switch mt-2"><input class="form-check-input" type="checkbox" id="akA" ${a.aktif ? 'checked' : ''}><label class="form-check-label" for="akA">Aktif</label></div></div>
      <div class="col-md-6"><label class="form-label" for="akU">Uraian akun</label><input class="form-control" id="akU" value="${attr(a.uraian_akun || '')}"></div>
      <div class="col-md-6"><label class="form-label" for="akUs">Uraian subkomponen</label><input class="form-control" id="akUs" value="${attr(a.uraian_subkomp || '')}"></div>
      <div class="col-md-6"><label class="form-label" for="akUk">Uraian komponen</label><input class="form-control" id="akUk" value="${attr(a.uraian_komp || '')}"></div>
      <div class="col-md-6"><label class="form-label" for="akUr">Uraian RO</label><input class="form-control" id="akUr" value="${attr(a.uraian_ro || '')}"></div>
      <div class="col-md-6"><label class="form-label" for="akUo">Uraian KRO</label><input class="form-control" id="akUo" value="${attr(a.uraian_kro || '')}"></div>
      <div class="col-md-6"><label class="form-label" for="akUg">Uraian kegiatan</label><input class="form-control" id="akUg" value="${attr(a.uraian_keg || '')}"></div>
      ${kode && a.klasifikasi === 'OPS' ? `<div class="col-md-6"><label class="form-label" for="akT">Tim</label><select class="form-select" id="akT" onchange="document.getElementById('akP').innerHTML=selectOpts(M.picOpts(this.value),'',{empty:'Tanpa PIC'})">${selectOpts(M.timOpts(true), a.tim_id, { empty: 'Bersama, tanpa tim' })}</select></div>
      <div class="col-md-6"><label class="form-label" for="akP">PIC</label><select class="form-select" id="akP">${selectOpts(M.picOpts(a.tim_id, true), a.pic_id, { empty: 'Tanpa PIC' })}</select></div>` : `<div class="col-12"><div class="tim-info"><i class="bi bi-diagram-2" aria-hidden="true"></i><span>${a.tim_id ? chipTim(a.tim_id) + (a.pic_id ? ' ' + esc(M.picKode(a.pic_id)) : '') : 'Tim mengikuti pemetaan komponennya'}</span>${canRoute('adm-peta') ? `<button type="button" class="btn btn-sm btn-ghost ms-auto" data-bs-dismiss="modal" onclick="App.go('adm-peta')">Atur di Pemetaan</button>` : ''}</div></div>`}
      <div class="col-md-6"><label class="form-label" for="akPd">Pagu</label><div class="input-rp"><span aria-hidden="true">Rp</span><input type="text" inputmode="numeric" data-rp class="form-control angka" id="akPd" value="${fmtNum(a.pagu_definitif || 0)}"></div></div>
      <div class="col-md-6"><label class="form-label" for="akAl">Alasan perubahan pagu</label><input class="form-control" id="akAl" placeholder="Misalnya nomor revisi DIPA"></div></div>`,
    buttons: [{ label: 'Batal', close: true }, { label: 'Simpan', cls: 'btn-primary', icon: 'bi-check2', onClick: async (c) => {
      const g = (x) => (c.el.querySelector('#' + x) || {}).value;
      const k = ParseUtil.kode(g('akK'));
      if (!k) { toast('warning', 'Kode belum lengkap', 'Contoh 4493.AAG.001.051.A.521211'); return; }
      const res = await apiT('adm.ang.save', { rows: [{ kode_lengkap: k, uraian_akun: g('akU'), uraian_subkomp: g('akUs'), uraian_komp: g('akUk'), uraian_ro: g('akUr'), uraian_kro: g('akUo'), uraian_keg: g('akUg'),
        tim_id: g('akT') === undefined ? a.tim_id : g('akT'), pic_id: g('akP') === undefined ? a.pic_id : g('akP'), pagu_definitif: rpNum(g('akPd')), aktif: c.el.querySelector('#akA').checked }], alasan: g('akAl') });
      c.hide(); toast('success', 'Kode disimpan', k); angApplyResult(res); drawAdmAng();
    } }]
  });
};
App.angDel = async function (kode, used) {
  if (!(await confirmDialog({ title: (used ? 'Matikan ' : 'Hapus ') + kode + '?', message: used ? 'Kode ini sudah dipakai transaksi, jadi hanya dimatikan.' : 'Kode ini belum dipakai transaksi.', danger: true, confirmText: used ? 'Matikan' : 'Hapus' }))) return;
  await apiT('adm.ang.delete', { kode });
  toast('success', 'Kode diperbarui'); Sync.markStale(); rerender();
};
App.angSeedOps = async function () {
  const r = await apiT('adm.ang.seedOps', {});
  toast('success', 'Kode Ops dimuat', r.ditambah + ' kode baru.'); Sync.markStale(); rerender();
};

/** Impor struktur & pagu: GLP039 dikenali otomatis; selain itu Excel dengan kolom KODE, URAIAN, PAGU, TIM, PIC. */
App.angImport = function () {
  modal({
    title: 'Impor kode anggaran dan pagu', icon: 'bi-upload', size: 'lg',
    body: `<p class="small text-muted">Pakai laporan <b>GLP039</b>, atau Excel dengan kolom KODE, URAIAN AKUN, dan PAGU di baris pertama. Tim mengikuti Pemetaan Tim/PIC.</p>
      <input type="file" class="form-control mb-3" id="aiF" aria-label="Berkas Excel" accept=".xlsx,.xls,.csv">
      <div id="aiInfo"></div>
      <div class="form-check"><input class="form-check-input" type="checkbox" id="aiNew" checked><label class="form-check-label small" for="aiNew">Tambahkan kode yang belum ada</label></div>
      <div class="form-check"><input class="form-check-input" type="checkbox" id="aiPagu" checked><label class="form-check-label small" for="aiPagu">Perbarui pagu dan catat riwayatnya</label></div>
      <div class="progress-x mt-3 d-none" id="aiProg"><span style="width:0%"></span></div>`,
    onShow: (c) => {
      c.el.querySelector('#aiF').onchange = async (e) => {
        const f = e.target.files[0]; c._rows = []; if (!f) return;
        try {
          const XLSX = await ensureXlsx();
          const wb = XLSX.read(await fileToArrayBuffer(f), { type: 'array' });
          let rows = [], src = '';
          try { const g = Glp039Parser.parse(XLSX, wb); rows = g.rows; src = 'GLP039 ' + g.periode; } catch (err) { rows = []; }
          if (!rows.length) {
            const aoa = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' });
            const h = (aoa[0] || []).map(x => String(x).trim().toUpperCase());
            const ix = (re) => h.findIndex(x => re.test(x));
            const iK = ix(/^KODE/), iU = ix(/URAIAN/), iP = ix(/PAGU/), iT = ix(/^TIM/), iC = ix(/^PIC/), iY = ix(/^(TA|TAHUN)\b/);
            if (iK < 0) throw new Error('Kolom KODE tidak ditemukan.');
            // Berkas yang menyebut tahunnya tidak boleh masuk ke tahun lain
            const thn = iY >= 0 ? aoa.slice(1).map(r => Number(r[iY]) || 0).find(Boolean) : 0;
            if (thn && thn !== S.ta) throw new Error(`Berkas ini untuk TA ${thn}, sedangkan yang sedang dibuka TA ${S.ta}. Ganti pilihan TA di kanan atas ke ${thn}, lalu ulangi.`);
            const nama = [['u_keg', /URAIAN KEGIATAN/], ['u_kro', /URAIAN KRO/], ['u_ro', /URAIAN RO/], ['u_komp', /URAIAN KOMPONEN/], ['u_sub', /URAIAN SUBKOMPONEN/]].map(([k, re]) => [k, ix(re)]).filter(x => x[1] >= 0);
            rows = aoa.slice(1).map(r => ({ kode: ParseUtil.kode(r[iK]), u_akun: iU >= 0 ? r[iU] : '', pagu: iP >= 0 ? ParseUtil.money(r[iP]) : undefined, tim_kode: iT >= 0 ? r[iT] : '', pic_kode: iC >= 0 ? r[iC] : '', ...Object.fromEntries(nama.map(([k, i]) => [k, r[i]])) })).filter(r => r.kode);
            src = 'Excel';
          }
          if (rows.some(r => /[A-Z]/.test(r.kode.split('.')[2])) && !serverMin(3, 2, 1)) throw new Error('Kode RO berhuruf seperti Z12 baru dikenal server versi 3.2.1. Perbarui berkas Kode di Apps Script dulu, lalu ulangi.');
          c._rows = rows;
          c.el.querySelector('#aiInfo').innerHTML = `<div class="alert-x success mb-3"><div class="ai"><i class="bi bi-check2" aria-hidden="true"></i></div><div class="small"><b>${fmtNum(rows.length)} kode terbaca</b> dari ${esc(src)} untuk <b>TA ${S.ta}</b>, total pagu ${rpText(sumBy(rows, r => r.pagu || 0))}</div></div>`;
        } catch (err) { c.el.querySelector('#aiInfo').innerHTML = `<div class="alert-x danger mb-3"><div class="ai"><i class="bi bi-x" aria-hidden="true"></i></div><div class="small">${esc(err.message)}</div></div>`; }
      };
    },
    buttons: [{ label: 'Batal', close: true }, { label: 'Impor', cls: 'btn-primary', icon: 'bi-upload', onClick: async (c) => {
      const rows = c._rows || [];
      if (!rows.length) { toast('warning', 'Pilih berkasnya dulu'); return; }
      const prog = c.el.querySelector('#aiProg'); prog.classList.remove('d-none');
      const tot = { ditambah: 0, diperbarui: 0, paguBerubah: 0 };
      for (let i = 0; i < rows.length; i += 400) {
        const r = await apiT('adm.ang.import', { rows: rows.slice(i, i + 400), addNew: c.el.querySelector('#aiNew').checked, applyPagu: c.el.querySelector('#aiPagu').checked, sumber: 'IMPOR_RKAKL' });
        Object.keys(tot).forEach(k => { tot[k] += r[k]; });
        prog.firstElementChild.style.width = Math.min(100, ((i + 400) / rows.length) * 100) + '%';
      }
      c.hide(); toast('success', 'Impor selesai', `${tot.ditambah} kode baru, ${tot.paguBerubah} pagu berubah`); Sync.markStale(); rerender();
    } }]
  });
};
// ═════ Tahun Anggaran ═════
PAGES['adm-ta'] = () => withAdmin('adm.ta.list', {}, renderTa);
function renderTa(list) {
  const ST = { AKTIF: ['success', 'Aktif'], SEBELUMNYA: ['primary', 'Sebelumnya'], DISIAPKAN: ['warning', 'Disiapkan'], DIARSIPKAN: ['neutral', 'Diarsipkan'] };
  document.getElementById('view').innerHTML = admHead('Tahun Anggaran', 'Aplikasi memuat TA aktif dan satu TA sebelumnya. Yang lebih lama diarsipkan',
    `<button type="button" class="btn btn-primary" onclick="App.taCreate()"><i class="bi bi-plus-lg" aria-hidden="true"></i> Buat TA baru</button>`) + `
    <div class="row g-3">${list.map(t => `<div class="col-md-6 col-xl-4"><div class="card-x pad h-100">
      <div class="d-flex justify-content-between align-items-start mb-2"><div><div class="small text-muted">Tahun Anggaran</div><div class="fw-bold" style="font-size:1.75rem">${t.tahun}</div></div>${badge(ST[t.status][0], ST[t.status][1])}</div>
      ${t.status !== 'DIARSIPKAN' ? `<dl class="kv small dua"><dt>Transaksi</dt><dd>${fmtNum(t.jumlah_trx || 0)}</dd><dt>Kode anggaran</dt><dd>${fmtNum(t.jumlah_kode || 0)}</dd><dt>Dibuat</dt><dd>${esc(tglPendek(t.dibuat_at))}</dd></dl>
        <div class="d-flex gap-2 flex-wrap mt-3">${t.url ? `<a class="btn btn-sm btn-outline" href="${attr(t.url)}" target="_blank" rel="noopener"><i class="bi bi-box-arrow-up-right" aria-hidden="true"></i> Buka Google Sheet</a>` : ''}
        ${t.status !== 'AKTIF' ? `<button type="button" class="btn btn-sm btn-primary" onclick="App.taActive(${t.tahun})"><i class="bi bi-check2-circle" aria-hidden="true"></i> Jadikan aktif</button>` : ''}
        ${t.status === 'SEBELUMNYA' || t.status === 'DISIAPKAN' ? `<button type="button" class="btn btn-sm btn-outline text-danger" onclick="App.taArchive(${t.tahun})"><i class="bi bi-archive" aria-hidden="true"></i> Arsipkan</button>` : ''}</div>`
        : `<div class="small text-muted">Diarsipkan ${esc(tglPendek(t.diarsipkan_at))}. ${esc(t.catatan || '')}</div>`}</div></div>`).join('')}</div>`;
}
App.taCreate = function () {
  modal({
    title: 'Buat tahun anggaran baru', icon: 'bi-calendar-plus',
    body: `<div class="mb-3"><label class="form-label" for="tyY">Tahun <span class="req">*</span></label><input type="number" class="form-control" id="tyY" value="${S.ta + 1}"></div>
      <div class="form-check"><input class="form-check-input" type="checkbox" id="tyS" checked><label class="form-check-label small" for="tyS">Salin kode anggaran dan pemetaan tim dari TA aktif. Pagunya 0 sampai diimpor</label></div>
      <div class="help mt-2">Nomor seri GUP dan LS mulai dari 1. TA ini belum dipakai sampai dijadikan aktif.</div>`,
    buttons: [{ label: 'Batal', close: true }, { label: 'Buat', cls: 'btn-primary', onClick: async (c) => {
      const r = await apiT('adm.ta.create', { tahun: Number(c.el.querySelector('#tyY').value), salinStruktur: c.el.querySelector('#tyS').checked });
      c.hide(); toast('success', 'TA dibuat'); renderTa(r); refreshBootTa();
    } }]
  });
};
async function refreshBootTa() { const b = await api('pub.bootstrap', {}, { silent: true }); S.boot = Object.assign(S.boot, b); renderTaSelect(); }
App.taActive = async function (y) {
  if (!(await confirmDialog({ title: 'Jadikan TA ' + y + ' aktif?', message: 'Transaksi baru akan masuk ke TA ' + y + '. TA yang sekarang tetap bisa dibuka.', confirmText: 'Jadikan aktif' }))) return;
  const r = await apiT('adm.ta.setActive', { tahun: y });
  toast('success', 'TA aktif: ' + y);
  await refreshBootTa(); S.ta = y; S.ws = {}; S.snap = {}; renderTaSelect(); renderTa(r);
};
App.taArchive = async function (y) {
  if (!(await confirmDialog({ title: 'Arsipkan TA ' + y + '?', html: `Data TA ${y} disalin ke Excel dan Google Sheet di folder <b>08 Arsip TA</b>, lalu <b>dikeluarkan dari aplikasi</b>. Berkas databasenya dipindah ke sampah Drive.`, danger: true, typeToConfirm: String(y), confirmText: 'Arsipkan' }))) return;
  const r = await apiT('adm.ta.archive', { tahun: y, konfirmasi: String(y) }, { timeout: 360000 });
  toast('success', 'TA ' + y + ' diarsipkan');
  await refreshBootTa(); if (S.ta === y) { S.ta = Number(S.boot.settings.ta_aktif); renderTaSelect(); } renderTa(r);
};
