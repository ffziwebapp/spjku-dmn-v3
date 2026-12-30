/* ── 12 · MONITORING PERWAB: setiap berkas dari input sampai transfer ───── */
// Umum: tampilan transparansi. Pengelola keuangan (hak view.sensitive): halaman yang sama, dengan centang,
// tag metode, status SPP/SP2D, ekspor, dan rincian lengkap.

PAGES['perwab'] = (p) => (wsAllowed() ? withWs(() => renderPerwab(snap(), p), true) : withSnap(d => renderPerwab(d, p)));

/** Parameter dari tautan lama "Daftar Transaksi" (trx-list) → saringan Monitoring Perwab. */
function trxListParamsToPerwab(p) { p = Object.assign({}, p || {}); if (p.flag === 'H1') p.flag = 'DUE'; return p; }

const PW_BERSIH = () => ({ jenis: '', q: '', from: '', to: '', tim: '', pic: '', reg: '', kodes: [], kel: '', perwab: '', tahap: '', flag: '', picKeu: '', metode: '', mine: false, siap: false, perbaikan: false, deleted: false, lain: false });
function perwabState(p) {
  if (p && Object.keys(p).length) {                       // dibuka dari kartu lain → selalu mulai dari saringan bersih
    const st = S.state.pw = PW_BERSIH();
    ['q', 'kel', 'perwab', 'tahap', 'flag', 'tim', 'pic', 'jenis', 'reg', 'picKeu', 'metode', 'siap', 'perbaikan', 'mine'].forEach(k => { if (p[k] !== undefined) st[k] = p[k]; });
    Tbl.resetPage('tblPw'); Tbl.clearSel('tblPw');
    S.params = {};
  }
  return S.state.pw = S.state.pw || PW_BERSIH();
}
App.pwSet = function (k, v) {
  const st = perwabState(); st[k] = v; if (k === 'tim') st.pic = '';
  Tbl.resetPage('tblPw');
  if (k === 'deleted') { App.pwLoadDeleted(); return; }
  rerender();
};
App.pwToggle = function (k, v) { App.pwSet(k, perwabState()[k] === v ? '' : v); };
App.pwBersih = function () { const lain = perwabState().lain; S.state.pw = Object.assign(PW_BERSIH(), { lain }); Tbl.resetPage('tblPw'); rerender(); };
App.pwSearch = debounce(function (v) { const el = document.getElementById('pwQ'), pos = el ? el.selectionStart : 0; App.pwSet('q', v); const n = document.getElementById('pwQ'); if (n) { n.focus({ preventScroll: true }); try { n.setSelectionRange(pos, pos); } catch (e) { /* abaikan */ } } }, 250);
App.pwLoadDeleted = async function () {
  const st = perwabState();
  if (st.deleted && !S.state.tlDeleted) { const r = await apiT('trx.list', { includeDeleted: true }); S.state.tlDeleted = rowsToObjs(r).filter(t => t.dihapus).map(enrichTrx); }
  rerender();
};
const DUE_RANK = { late: 0, h0: 1, hn: 2 };
function dueRank(t) { const i = tenggatInfo(t); return i && i.level ? DUE_RANK[i.level] * 1000 + (i.level === 'late' ? i.sisa : i.n || 0) : 99999; }

/** Tujuh tahap yang saling lepas: satu berkas selalu berada di tepat satu tahap. */
const PW_TAHAP = [['BELUM_DIUPDATE', 'Belum diupdate'], ['BELUM_LENGKAP', 'Belum lengkap'], ['SIAP', 'Siap diajukan'], ['DIAJUKAN', 'Diajukan'], ['SPP', 'SPP'], ['SP2D', 'SP2D'], ['TF', 'Sudah transfer']];
function tahapKunci(t) {
  if (t.st_perwab === 'SP2D') return t.tgl_tf ? 'TF' : 'SP2D';
  if (t.st_perwab === 'SPP') return 'SPP';
  if (Number(t.diajukan)) return 'DIAJUKAN';
  return t.st_kel === 'LENGKAP' ? 'SIAP' : t.st_kel === 'BELUM_LENGKAP' ? 'BELUM_LENGKAP' : 'BELUM_DIUPDATE';
}
function tahapTrx(t) {
  const k = tahapKunci(t);
  return k === 'TF' || k === 'SP2D' || k === 'SPP' ? stPerwabBadge(t.st_perwab, t.tgl_tf) : k === 'DIAJUKAN' ? badge('violet', 'Diajukan', { icon: 'bi-send-fill' }) : k === 'SIAP' ? badge('success', 'Siap diajukan') : badge('violet', 'Proses');
}
/** Kelengkapan sebagai teks: nama dokumen yang kurang selalu disebut. */
function berkasTeks(t, maks) {
  if (t.st_kel === 'LENGKAP' || t.st_perwab !== 'PROSES') return `<span class="dok-t ok"><i class="bi bi-check-circle-fill" aria-hidden="true"></i>Lengkap</span>`;
  if (t.st_kel === 'BELUM_DIUPDATE') return `<span class="dok-t"><i class="bi bi-dash-circle" aria-hidden="true"></i>Ceklis belum diisi</span>`;
  const k = String(t.kurang || '').split(',').filter(Boolean), n = maks || 2;
  return `<span class="dok-t kurang" title="${attr(k.map(M.dokNama).join(', '))}"><i class="bi bi-file-earmark-minus-fill" aria-hidden="true"></i><span>Kurang ${esc(k.slice(0, n).map(M.dokNama).join(', '))}${k.length > n ? ' dan ' + (k.length - n) + ' lagi' : ''}</span></span>`;
}
function tenggatSel(t) {
  const i = tenggatInfo(t);
  if (!i) return '<span class="text-muted">–</span>';
  return `<div class="nowrap">${esc(tglPendek(i.dl))}</div>${flagBadge(t) || `<div class="cell-sub">${i.kind === 'KELENGKAPAN' ? 'Batas lengkap' : 'Batas ajukan'}</div>`}`;
}
function regTeks(no) { return isUnreg(no) ? '<span class="belum-reg"><i class="bi bi-exclamation-diamond" aria-hidden="true"></i> Belum ada register</span>' : esc(no); }
/** Kartu transaksi di HP, dipakai Monitoring Perwab dan Antrian Kelengkapan. */
function kartuTrx(t, o) {
  o = o || {};
  const i = tenggatInfo(t);
  return `<div class="trx-card ${o.sel ? 'sel' : ''}" data-k="${attr(t.id)}"><div class="tc-top">${o.pilih ? `<input type="checkbox" class="form-check-input m-0" data-chk="${attr(t.id)}" ${o.sel ? 'checked' : ''} ${o.kunci ? 'disabled' : ''} aria-label="Pilih ${attr(t.uraian)}">` : ''}<span class="tc-reg">${regTeks(t.no_reg)}</span><span class="ms-auto">${flagBadge(t) || tahapTrx(t)}</span></div>
    <button type="button" class="tc-buka" data-buka="${attr(t.id)}"><b class="clamp-3">${esc(t.uraian)}</b><small>${esc(t.jenis)} · ${esc(tglRentang(t.tgl_mulai, t.tgl_selesai))}${t.penyedia ? ' · ' + esc(t.penyedia) : ''}</small></button>
    <div class="tc-row"><b class="angka">${rpText(t.nilai)}</b>${t.klas === 'OPS' && !t.tim ? '<span class="chip-tim">Ops</span>' : chipTim(t.tim)}</div>
    ${o.isi || `<div class="tc-row">${berkasTeks(t, 3)}${i ? `<span class="nowrap">${i.kind === 'KELENGKAPAN' ? 'Batas lengkap' : 'Batas ajukan'} ${esc(tglPendek(i.dl))}</span>` : ''}</div>`}${o.aksi || ''}</div>`;
}

function pwMatch(t, st, ignoreJenis) {
  if (!ignoreJenis && st.jenis && t.jenis !== st.jenis) return false;
  if (st.tim && (t.tim || '-') !== st.tim) return false;
  if (st.tahap && tahapKunci(t) !== st.tahap) return false;
  if (st.pic && t.pic !== st.pic) return false;
  if (st.from && t.tgl_selesai < st.from) return false;
  if (st.to && t.tgl_mulai > st.to) return false;
  if (st.reg && t.no_reg !== st.reg) return false;
  if (st.kodes && st.kodes.length && st.kodes.indexOf(t.kode) < 0) return false;
  if (st.kel === 'BELUM') { if (t.st_perwab !== 'PROSES' || t.st_kel === 'LENGKAP') return false; }
  else if (st.kel && t.st_kel !== st.kel) return false;
  if (st.perwab === 'UNREG' ? !isUnreg(t.no_reg) : st.perwab === 'TF' ? !(t.st_perwab === 'SP2D' && t.tgl_tf) : st.perwab === 'NOTF' ? !(t.st_perwab === 'SP2D' && !t.tgl_tf) : (st.perwab && t.st_perwab !== st.perwab)) return false;
  if (st.flag) {
    if (st.flag.indexOf('SEGERA_') === 0) { const i = tenggatInfo(t); if (!(i && i.level === 'late' && i.kind === st.flag.slice(7))) return false; }
    else if (!flagMatch(t, st.flag)) return false;
  }
  // Filter khusus pengelola (butuh data lengkap ruang kerja)
  const w = wsAllowed() && ws() ? ws().byId[t.id] : null;
  if (st.metode && (st.metode === '-' ? t.metode : t.metode !== st.metode)) return false;
  if (st.siap && !(t.st_perwab === 'PROSES' && t.st_kel === 'LENGKAP' && !Number(t.diajukan) && !isUnreg(t.no_reg))) return false;
  if (w) {
    if (st.picKeu && (st.picKeu === '_' ? w.pic_keuangan_id : w.pic_keuangan_id !== st.picKeu)) return false;
    if (st.mine && w.pic_keuangan_id !== S.user.id && w.created_by !== S.user.username) return false;
    if (st.perbaikan && !(w.flag_no_sp2d || !w.kode_anggaran)) return false;
  }
  if (st.q) {
    const q = st.q.toLowerCase();
    let hay = t.uraian + ' ' + t.no_reg + ' ' + (t.tempat || '') + ' ' + (t.penyedia || '') + ' ' + M.timKode(t.tim);
    if (w) hay += ' ' + [w.penerima, w.nama_narasumber, w.nama_penyedia, w.tempat, w.no_st, w.kode_anggaran, w.no_spp, w.catatan].join(' ');
    if (hay.toLowerCase().indexOf(q) < 0) return false;
  }
  return true;
}

function renderPerwab(d, p) {
  const st = perwabState(p), s = S.boot.settings, mgr = wsAllowed() && !!ws();
  const opt = mgr ? ['tempat', 'kode_anggaran', 'no_spp'] : String(s.kolom_publik || '').split(',').map(x => x.trim());
  const delMode = mgr && st.deleted;
  const srcAll = delMode ? (S.state.tlDeleted || []).map(pubRowFromTrx) : d.trx;
  // Hitungan potongan saringan selalu sama dengan jumlah baris yang akan tampil bila ditekan
  const tanpaFlag = srcAll.filter(t => pwMatch(t, Object.assign({}, st, { flag: '', tahap: '' })));
  const dgnTahap = tanpaFlag.filter(t => !st.tahap || tahapKunci(t) === st.tahap), dgnFlag = tanpaFlag.filter(t => !st.flag || pwMatch(t, Object.assign({}, st, { tahap: '' })));
  const rank = {}; dgnTahap.forEach(t => { rank[t.id] = dueRank(t); });
  const rows = dgnTahap.filter(t => !st.flag || pwMatch(t, st)).sort((a, b) => rank[a.id] - rank[b.id] || cmp(b.tgl_selesai, a.tgl_selesai) || cmp(b.no_reg, a.no_reg));
  S.state.pwRows = rows.map(t => t.id);
  const nh = pengingatHari(), nf = (f) => dgnTahap.filter(t => flagMatch(t, f)).length;
  const flagChip = (k, teks, cls, icon, n) => `<button type="button" class="rb-chip ${cls} ${k === 'SEGERA' && n ? 'kedip' : ''}" aria-pressed="${st.flag === k}" ${n || st.flag === k ? '' : 'disabled'} onclick="App.pwToggle('flag','${k}')"><i class="bi ${icon}" aria-hidden="true"></i>${teks} <span class="cn">${fmtNum(n)}</span></button>`;
  const chips = flagChip('SEGERA', 'Segera Proses!', 'lewat', 'bi-alarm-fill', nf('SEGERA')) + flagChip('H0', 'Hari H', 'due', 'bi-alarm-fill', nf('H0')) + Array.from({ length: nh }, (_, i) => flagChip('H' + (i + 1), 'H-' + (i + 1), 'due', 'bi-hourglass-split', nf('H' + (i + 1)))).join('');
  const ct = groupSum(dgnFlag, tahapKunci);
  const nLain = ['from', 'to', 'reg', 'kel', 'perwab', 'picKeu', 'metode', 'mine', 'siap', 'perbaikan', 'deleted'].filter(k => st[k]).length + (st.kodes.length ? 1 : 0);
  const aktif = nLain + ['q', 'tim', 'pic', 'jenis', 'tahap', 'flag'].filter(k => st[k]).length;
  const sel = (id, label, opts, val, k, cls) => `<div class="f-item ${cls || ''}"><label for="${id}">${label}</label><select id="${id}" class="form-select" onchange="App.pwSet('${k}',this.value)">${selectOpts(opts, val)}</select></div>`;
  const sak = (id, label, k) => `<div class="form-check form-switch"><input class="form-check-input" type="checkbox" role="switch" id="${id}" ${st[k] ? 'checked' : ''} onchange="App.pwSet('${k}',this.checked)"><label class="form-check-label" for="${id}">${label}</label></div>`;
  const unreg = d.trx.filter(t => isUnreg(t.no_reg)).length;
  setJudul('Monitoring Perwab', `${fmtNum(d.trx.length)} berkas TA ${S.ta}. Data per ${waktuData()}`);
  const userOpts = mgr ? [{ value: '', label: 'Semua' }].concat((S.users || []).filter(u => ws().trx.some(t => t.pic_keuangan_id === u.id)).map(u => ({ value: u.id, label: u.nama }))).concat(ws().trx.some(t => !t.pic_keuangan_id) || st.picKeu === '_' ? [{ value: '_', label: 'Tanpa PIC' }] : []) : [];
  document.getElementById('view').innerHTML = `
    ${ringkasBar(fmtNum(rows.length) + ' berkas', rpShort(sumBy(rows, t => t.nilai)), chips)}
    <div class="tahap-bar mb-3 no-print" role="group" aria-label="Saring menurut tahap"><button type="button" aria-pressed="${!st.tahap}" onclick="App.pwSet('tahap','')">Semua <span class="cn">${fmtNum(dgnFlag.length)}</span></button>${PW_TAHAP.map(x => `<button type="button" aria-pressed="${st.tahap === x[0]}" onclick="App.pwToggle('tahap','${x[0]}')">${x[1]} <span class="cn">${fmtNum(ct[x[0]] || 0)}</span></button>`).join('')}</div>
    <div class="card-x mb-3 no-print"><div class="filter-bar f-utama" data-lain="${st.lain}">
      ${sel('pwTim', 'Tim', [{ value: '', label: 'Semua tim' }].concat(M.timOpts(true)), st.tim, 'tim')}${sel('pwPic', 'PIC', [{ value: '', label: 'Semua PIC' }].concat(M.picOpts(st.tim, true)), st.pic, 'pic')}
      ${sel('pwJenis', 'Jenis', [{ value: '', label: 'Semua jenis' }].concat(['SPD', 'JP', 'PLSG', 'SKT'].map(j => ({ value: j, label: j + ' · ' + JENIS_NAMA[j] }))), st.jenis, 'jenis')}
      <div class="f-item wide"><label for="pwQ">Cari</label><div class="search-box"><i class="bi bi-search" aria-hidden="true"></i><input type="search" id="pwQ" class="form-control" value="${attr(st.q)}" placeholder="${mgr ? 'Uraian, register, penerima, no. ST, no. SPP' : 'Uraian, tempat, atau register'}" oninput="App.pwSearch(this.value)"></div></div>
      <div class="f-item tetap"><button type="button" class="btn btn-outline" aria-expanded="${st.lain}" data-fk="pwLain" onclick="App.pwSet('lain',${!st.lain})"><i class="bi bi-sliders" aria-hidden="true"></i> Filter lain${nLain ? ` <span class="pct-pill">${nLain}</span>` : ''}</button></div>
      ${aktif ? '<div class="f-item tetap"><button type="button" class="btn btn-ghost" onclick="App.pwBersih()">Hapus semua</button></div>' : ''}</div>
      ${st.lain ? `<div class="filter-bar pt-0"><div class="f-item narrow"><label for="pwFrom">Dari tanggal</label><input type="date" id="pwFrom" class="form-control" value="${attr(st.from)}" onchange="App.pwSet('from',this.value)"></div>
        <div class="f-item narrow"><label for="pwTo">Sampai tanggal</label><input type="date" id="pwTo" class="form-control" value="${attr(st.to)}" onchange="App.pwSet('to',this.value)"></div>
        <div class="f-item"><label for="pwKode">Kode anggaran</label>${pwKodeCombo(d, st)}</div>
        ${sel('pwKel', 'Kelengkapan', [{ value: '', label: 'Semua' }, { value: 'BELUM', label: 'Belum lengkap (semua)' }, { value: 'BELUM_DIUPDATE', label: 'Belum diupdate' }, { value: 'BELUM_LENGKAP', label: 'Belum lengkap' }, { value: 'LENGKAP', label: 'Lengkap' }], st.kel, 'kel')}
        ${sel('pwSt', 'Status perwab', [{ value: '', label: 'Semua' }, { value: 'PROSES', label: 'Proses' }, { value: 'SPP', label: 'SPP' }, { value: 'SP2D', label: 'SP2D' }, { value: 'NOTF', label: 'SP2D, menunggu transfer' }, { value: 'TF', label: 'Sudah transfer' }].concat(unreg ? [{ value: 'UNREG', label: 'Belum ada register' }] : []), st.perwab, 'perwab')}
        ${mgr ? sel('pwPk', 'PIC Keuangan', userOpts, st.picKeu, 'picKeu') + sel('pwMet', 'Metode', [{ value: '', label: 'Semua' }, { value: '-', label: 'Belum ditag' }].concat(M.metodeOpts()), st.metode, 'metode') : ''}
        ${mgr ? `<div class="f-item tetap">${sak('pwMine', 'Input saya', 'mine')}${sak('pwFix', 'Perlu perbaikan data', 'perbaikan')}${isSA() ? sak('pwDel', 'Yang dihapus', 'deleted') : ''}</div>` : ''}</div>` : ''}</div>
    ${mgr && unreg && !st.perwab ? `<div class="alert-x info mb-3 no-print"><div class="ai"><i class="bi bi-exclamation-diamond" aria-hidden="true"></i></div><div class="flex-grow-1"><b>${fmtNum(unreg)} transaksi belum ada register</b><div class="small">Isi nomor register dari Digika lewat tombol Ubah bila SPBy-nya sudah keluar.</div></div><button type="button" class="btn btn-sm btn-outline" onclick="App.go('perwab',{perwab:'UNREG'})">Tampilkan</button></div>` : ''}
    <section class="card-x mb-3"><div class="card-h"><h2 class="judul-kartu">${delMode ? 'Transaksi yang dihapus' : 'Daftar berkas'} <span class="card-sub">${rank && rows.length ? 'yang paling mendesak di atas' : ''}</span></h2><div class="d-flex gap-2 no-print">${mgr ? `<button type="button" class="btn btn-sm btn-outline" onclick="App.pwExport()"><i class="bi bi-file-earmark-excel" aria-hidden="true"></i> Excel</button>` : ''}<button type="button" class="btn btn-sm btn-outline" onclick="App.print('Monitoring Perwab')"><i class="bi bi-printer" aria-hidden="true"></i> Cetak</button></div></div><div id="tblPw"></div></section>
    <details class="card-x pad"><summary class="judul-kartu">Arti tahap, batas waktu, dan dokumen wajib</summary>
      <div class="grid-2 mt-3"><ul class="mb-0 ps-3"><li>Berkas wajib lengkap paling lambat <b>${esc(s.sla_kelengkapan_hari)} hari kerja</b> setelah kegiatan selesai.</li><li>Berkas lengkap diajukan paling lambat <b>${esc(s.sla_pengajuan_hari)} hari kerja</b> kemudian.</li><li>Hari kerja tidak termasuk Sabtu, Minggu, libur nasional, dan cuti bersama.</li><li>Pengingat muncul sejak H-${nh}. Lewat dari itu berubah menjadi <b>Segera Proses!</b></li><li>Setelah SP2D terbit, Bendahara mencatat tanggal transfer.</li></ul>
        <dl class="kv mb-0">${Object.keys(S.boot.matriks || {}).map(j => `<dt>${esc(j)}</dt><dd>${esc((S.boot.matriks[j] || []).map(M.dokNama).join(', '))}</dd>`).join('')}</dl></div></details>`;

  const W = (t) => (mgr ? ws().byId[t.id] : null) || null, buka = (id) => (W({ id }) ? App.trxDetail(id) : App.pubDetail(id));
  Tbl.render('tblPw', {
    rows, pageSize: 50, emptyIcon: 'bi-search', emptyText: 'Tidak ada berkas yang cocok', emptySub: 'Hapus sebagian saringan untuk melihat berkas lain.', selectable: mgr && !delMode && hasPerm('trx.edit') || (mgr && !delMode && (hasPerm('trx.tag_method') || hasPerm('perwab.status'))),
    onRow: delMode ? null : buka, namaBaris: t => t.uraian,
    cols: [
      { key: 'uraian', label: 'Kegiatan', render: t => { const w = W(t); return `<div class="tbl-uraian"><div class="t1 clamp-2" title="${attr(t.uraian)}">${esc(t.uraian)}</div><div class="t2">${regTeks(t.no_reg)} · ${esc(t.jenis)}${t.sub_tag ? ' ' + esc(t.sub_tag === 'PL_LAIN' ? 'PL' : t.sub_tag) : ''} · ${esc(tglRentang(t.tgl_mulai, t.tgl_selesai))}${w && w.terkunci ? ' · <i class="bi bi-lock-fill" aria-hidden="true"></i> terkunci' : ''}</div>${t.penyedia || (t.tempat && opt.indexOf('tempat') >= 0) ? `<div class="t2 ellipsis">${esc([t.penyedia, opt.indexOf('tempat') >= 0 ? t.tempat : ''].filter(Boolean).join(' · '))}</div>` : ''}${w && w.catatan && /PERLU PERBAIKAN/.test(w.catatan) ? `<div class="t2 neg">${esc(w.catatan)}</div>` : ''}</div>`; } },
      { key: 'tim', label: 'Tim dan PIC', sortVal: t => M.timKode(t.tim) + ' ' + M.picKode(t.pic), render: t => `${t.klas === 'OPS' && !t.tim ? '<span class="chip-tim">Ops</span>' : chipTim(t.tim)}${t.pic ? `<div class="cell-sub">${esc(M.picKode(t.pic))}</div>` : ''}${W(t) && M.picKeuNama(W(t)) ? `<div class="cell-sub ellipsis" style="max-width:130px" title="PIC Keuangan: ${attr(M.picKeuNama(W(t)))}">${esc(M.picKeuNama(W(t)))}</div>` : ''}` },
      { key: 'nilai', label: 'Nilai', align: 'r', render: t => `${rp(t.nilai)}${opt.indexOf('kode_anggaran') >= 0 && t.kode ? `<div class="cell-sub mono fw-normal" title="${attr((d.angIdx[t.kode] || {}).u_akun || '')}">${esc(t.kode.split('.').slice(-3).join('.'))}</div>` : ''}` },
      { key: 'st_kel', label: 'Berkas', render: t => berkasTeks(t) },
      { key: 'st_perwab', label: 'Tahap', sortVal: t => PW_TAHAP.findIndex(x => x[0] === tahapKunci(t)), render: t => `${tahapTrx(t)}${t.label_batch || t.metode ? `<div class="cell-sub">${esc(t.label_batch || M.metodeNama(t.metode))}</div>` : ''}${pwStatusSub(W(t) ? Object.assign({}, t, { no_spp: W(t).no_spp }) : t, opt)}` },
      { key: 'dl', label: 'Tenggat', sortVal: t => rank[t.id], render: tenggatSel }
    ].concat(mgr ? [{ key: '_a', label: '', noSort: true, render: t => delMode ? `<button type="button" class="btn btn-sm btn-outline" onclick="App.trxRestore('${t.id}')">Pulihkan</button>` : pwRowActs(t, W(t)) }] : []),
    bulk: (ids) => pwBulk(ids, rows.length),
    card: t => kartuTrx(t, { pilih: mgr && !delMode && hasPerm('trx.edit'), sel: Tbl.selected('tblPw').indexOf(t.id) >= 0, aksi: delMode ? `<button type="button" class="btn btn-sm btn-outline mt-2" onclick="App.trxRestore('${t.id}')">Pulihkan</button>` : mgr ? pwRowActs(t, W(t), true) : '' })
  });
}
function pwBulk(ids, total) {
  const w = ws(), ops = ids.filter(i => w && w.byId[i] && w.byId[i].klasifikasi === 'OPS').length, b = (cls, icon, teks, fn) => `<button type="button" class="btn btn-sm ${cls}" onclick="${fn}"><i class="bi ${icon}" aria-hidden="true"></i> ${teks}</button>`;
  return `${hasPerm('trx.tag_method') ? b('btn-primary', 'bi-tag', 'Tag metode', "App.trxMetode(Tbl.selected('tblPw'))") : ''}${hasPerm('perwab.status') ? b('btn-outline', 'bi-patch-check', 'Status SPP/SP2D', "App.trxStatus(Tbl.selected('tblPw'))") : ''}
    ${hasPerm('trx.edit') && ops ? b('btn-outline', 'bi-people', 'Tim Ops', "App.trxBulkTim(Tbl.selected('tblPw'))") : ''}${isSA() ? b('btn-outline', 'bi-person-gear', 'Pindahkan PIC Keuangan', "App.trxPindahPic(Tbl.selected('tblPw'))") : ''}
    ${b('btn-outline', 'bi-file-earmark-excel', 'Excel', "App.pwExport(Tbl.selected('tblPw'))")}${hasPerm('trx.delete') ? b('btn-soft-danger', 'bi-trash3', 'Hapus', "App.trxHapus(Tbl.selected('tblPw'))") : ''}
    ${ids.length < total ? `<button type="button" class="btn btn-sm btn-ghost" onclick="App.pwSelectAll()">Pilih semua ${fmtNum(total)}</button>` : ''}`;
}
function pwKodeCombo(d, st) {
  const n = groupSum(d.trx.filter(t => t.kode), t => t.kode);
  return comboHtml('pwKode', { options: Object.keys(n).sort().map(k => { const a = d.angIdx[k] || {}; return { value: k, label: k, sub: (a.u_akun || '') + ' · ' + n[k] + ' berkas' }; }), value: st.kodes, multi: true, placeholder: 'Semua kode', searchPlaceholder: 'Ketik kode atau uraian', onChange: v => App.pwSet('kodes', v) });
}
/** Tombol Ubah & Ceklis per baris (pengelola). */
function pwRowActs(t, w, kartu) {
  const edit = hasPerm('trx.edit') && w && (!w.terkunci || hasPerm('trx.edit_locked')), ck = hasPerm('doc.check') && w && w.status_perwab === 'PROSES';
  if (!edit && !ck) return '';
  const b = (icon, teks, fn) => kartu ? `<button type="button" class="btn btn-sm btn-outline" onclick="${fn}"><i class="bi ${icon}" aria-hidden="true"></i> ${teks}</button>` : `<button type="button" class="buka" onclick="${fn}" title="${teks}" aria-label="${teks}: ${attr(t.uraian)}"><i class="bi ${icon}" aria-hidden="true"></i></button>`;
  return `<div class="${kartu ? 'd-flex gap-2 mt-2' : 'nowrap'}">${edit ? b('bi-pencil', 'Ubah', `App.trxEdit('${t.id}')`) : ''}${ck ? b('bi-ui-checks', 'Ceklis', `App.trxCeklis('${t.id}')`) : ''}</div>`;
}
/** Pilih seluruh hasil filter (lintas halaman tabel). */
App.pwSelectAll = function () {
  const st = S.state.tbl_tblPw;
  if (!st) return;
  (S.state.pwRows || []).forEach(id => st.sel.add(id));
  Tbl.syncSel('tblPw');
};
/** Ekspor Excel: baris terpilih, atau seluruh hasil filter bila tidak ada yang dipilih. */
App.pwExport = function (ids) {
  const w = ws();
  if (!w) return;
  const st = perwabState();
  const pick = ids && ids.length ? ids : (S.state.pwRows || []);
  const src = st.deleted ? (S.state.tlDeleted || []) : w.trx;
  const idx = {}; src.forEach(t => { idx[t.id] = t; });
  return exportTrxXlsx(pick.map(id => idx[id]).filter(Boolean));
};

/** Keterangan di bawah tahap: No. SPP, tanggal SP2D, tanggal transfer. */
function pwStatusSub(t, opt) {
  const p = [];
  if (t.no_spp && opt.indexOf('no_spp') >= 0) p.push('SPP ' + esc(t.no_spp));
  if (t.tgl_tf) p.push('transfer ' + esc(tglPendek(t.tgl_tf))); else if (t.tgl_sp2d) p.push('terbit ' + esc(tglPendek(t.tgl_sp2d)));
  return p.length ? `<div class="cell-sub">${p.join(' · ')}</div>` : '';
}

/** Rincian transaksi untuk seksi publik (hanya kolom yang aman dipublikasikan). */
App.pubDetail = function (id) {
  const d = snap();
  const t = d && d.trx.find(x => x.id === id);
  if (!t) return;
  const s = S.boot.settings;
  const opt = String(s.kolom_publik || '').split(',').map(x => x.trim());
  const a = d.angIdx[t.kode] || {};
  const i = tenggatInfo(t);
  const req = M.wajib(t.jenis);
  const kurang = t.kurang ? String(t.kurang).split(',') : (t.st_kel === 'BELUM_DIUPDATE' ? req : []);
  const row = (k, v) => v === '' || v === null || v === undefined ? '' : `<dt>${esc(k)}</dt><dd>${v}</dd>`;
  drawer({
    title: 'Rincian kegiatan', icon: 'bi-clipboard2-check',
    body: `<div class="p-3 border-bottom" >
      <div class="d-flex gap-2 align-items-center flex-wrap mb-1">${tagJenis(t.jenis)}${t.sub_tag ? badge('neutral', M.subTag[t.sub_tag] || t.sub_tag) : ''}${t.klas === 'OPS' ? badge('neutral', 'Ops', { icon: 'bi-building' }) : ''}${flagBadge(t)}</div>
      <div class="fw-bold">${esc(t.no_reg)}</div>
      <div class="fw-semibold" style="font-size:1.02rem">${esc(t.uraian)}</div>
      <div class="d-flex justify-content-between align-items-end mt-2 gap-2"><span class="small text-muted">${esc(tglRentang(t.tgl_mulai, t.tgl_selesai))}</span><span class="fw-bold angka" style="font-size:1.25rem">${rp(t.nilai)}</span></div>
      <div class="mt-3">${stepperHtml(t, true)}</div></div>
    <div class="p-3">
      <b class="d-block mb-2">Data kegiatan</b>
      <dl class="kv mb-3">
        ${row('Jenis pengeluaran', esc(M.jenisNama(t.jenis)))}
        ${row('Tim / PIC', esc(M.timKode(t.tim) ? 'Tim ' + M.timKode(t.tim) : (t.klas === 'OPS' ? 'Ops' : 'belum ada')) + (t.pic ? ' / ' + esc(M.picKode(t.pic)) : ''))}
        ${t.tempat && opt.indexOf('tempat') >= 0 ? row('Lokasi', esc(t.tempat)) : ''}
        ${t.jenis === 'PLSG' && t.penyedia ? row('Penyedia / toko', esc(t.penyedia)) : ''}
        ${t.no_st && opt.indexOf('no_st') >= 0 ? row('Surat Tugas', esc(t.no_st) + (t.tgl_st ? ' · ' + esc(tglIndo(t.tgl_st)) : '')) : ''}
        ${opt.indexOf('kode_anggaran') >= 0 ? row('Kode anggaran (MAK)', `<span class="mono">${esc(t.kode || 'belum diisi')}</span>${a.u_akun ? `<div class="cell-sub">${esc(a.u_akun)}</div>` : ''}`) : ''}
        ${row('Nilai bruto', rp(t.nilai))}
      </dl>
      <div class="d-flex justify-content-between align-items-center mb-2"><b>Kelengkapan berkas</b>${stKelBadge(t.st_kel)}</div>
      ${req.length ? `<div class="file-list mb-2">${req.map(dk => { const ada = t.st_kel !== 'BELUM_DIUPDATE' && kurang.indexOf(dk) < 0; return `<div class="file-item" style="padding:8px 12px"><i class="bi ${ada ? 'bi-check-circle-fill' : 'bi-dash-circle'}" style="color:var(${ada ? '--success-text' : '--due-text'})" aria-hidden="true"></i><div class="fi-meta">${esc(M.dokNama(dk))}</div><span class="small fw-bold" style="color:${ada ? 'var(--success-text)' : 'var(--due-text)'}">${t.st_kel === 'BELUM_DIUPDATE' ? 'belum dicek' : ada ? 'ada' : 'belum ada'}</span></div>`; }).join('')}</div>` : '<div class="text-muted small mb-2">Tidak ada dokumen wajib.</div>'}
      <div class="small text-muted mb-3">${t.dl_kel ? 'Tenggat kelengkapan ' + esc(tglIndo(t.dl_kel)) : ''}${t.dl_aju ? ' · tenggat pengajuan ' + esc(tglIndo(t.dl_aju)) : ''}${i && i.level === 'hn' ? ` · <b style="color:var(--warning-text)">${i.n} hari kerja lagi</b>` : ''}</div>
      <div class="d-flex justify-content-between align-items-center mb-2"><b>Pengajuan & pencairan</b>${stPerwabBadge(t.st_perwab, t.tgl_tf)}</div>
      <dl class="kv mb-3">
        ${row('Metode perwab', t.metode ? esc(M.metodeNama(t.metode)) : '<span class="text-muted">belum ditentukan</span>')}
        ${row('Batch pengajuan', t.label_batch ? esc(t.label_batch) : (Number(t.diajukan) ? 'sudah diajukan' : ''))}
        ${t.no_spp && opt.indexOf('no_spp') >= 0 ? row('No. SPP', esc(t.no_spp)) : ''}
        ${row('Tanggal SP2D', t.tgl_sp2d ? esc(tglIndo(t.tgl_sp2d)) : '')}
        ${row('Tanggal transfer (TF)', t.tgl_tf ? esc(tglIndo(t.tgl_tf)) : (t.st_perwab === 'SP2D' ? '<span class="text-muted">menunggu transfer Bendahara</span>' : ''))}
      </dl>
      <div class="pub-note"><i class="bi bi-shield-check"></i><span>Nama penerima, rincian pajak, NIK/NIP, dan berkas sumber tidak ditampilkan untuk umum.</span></div>
      ${!isLogged() ? `<button class="btn btn-sm btn-outline mt-3" onclick="App.openLogin()"><i class="bi bi-box-arrow-in-right"></i> Masuk untuk rincian lengkap</button>` : ''}
    </div>`
  });
};
