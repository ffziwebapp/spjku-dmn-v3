/* ── 27 · KINERJA PIC KEUANGAN ─────────────────────────────────────────── */
/*
 * Setiap transaksi otomatis ditandai PIC Keuangan = akun yang menginput.
 * Halaman ini merekap per PIC: berapa kegiatan yang masih belum lengkap, yang lewat tenggat,
 * ketepatan waktu kelengkapan, dan rata-rata lama melengkapi berkas (hari kerja).
 */

PAGES['trx-kinerja'] = (p) => withWs((w) => {
  renderKinerja(w, p);
  if (!S.users) loadUsers().then(() => { if (S.route === 'trx-kinerja') renderKinerja(ws()); });
});

const WD_MEMO = {};
/** Jumlah hari kerja dari a (eksklusif) sampai b (inklusif); 0 bila b ≤ a. */
function hariKerjaAntara(a, b) {
  if (!a || !b) return null;
  a = String(a).slice(0, 10); b = String(b).slice(0, 10);
  if (b <= a) return 0;
  const k = a + '|' + b;
  if (k in WD_MEMO) return WD_MEMO[k];
  let n = 0, d = a, g = 0;
  while (d < b && g < 400) { d = isoAdd(d, 1); if (isWorkday(d)) n++; g++; }
  return (WD_MEMO[k] = n);
}

function kinerjaState(p) {
  const st = S.state.kin = S.state.kin || { from: '', to: '', jenis: '', tim: '', basis: 'selesai', sort: 'belum' };
  if (p && p.from !== undefined) { st.from = p.from; S.params = {}; }
  return st;
}
App.kinSet = function (k, v) { kinerjaState()[k] = v; renderKinerja(ws()); };

function kinerjaRows(w, st) {
  const tgl = (t) => st.basis === 'input' ? String(t.created_at || '').slice(0, 10) : t.tgl_selesai;
  const list = w.trx.filter(t => (!st.jenis || t.jenis === st.jenis) && (!st.tim || t.tim_id === st.tim) &&
    (!st.from || tgl(t) >= st.from) && (!st.to || tgl(t) <= st.to));
  const by = {};
  list.forEach(t => {
    const k = t.pic_keuangan_id || '_';
    const r = by[k] || (by[k] = { id: k, total: 0, nilai: 0, belumUpd: 0, belumLkp: 0, lengkap: 0, diajukan: 0, sp2d: 0, tf: 0, late: 0, due: 0, tepat: 0, nLkpDl: 0, hk: 0, nHk: 0, sample: t });
    r.total++; r.nilai += Number(t.nilai) || 0;
    if (t.status_perwab === 'PROSES' && t.status_kelengkapan === 'BELUM_DIUPDATE') r.belumUpd++;
    else if (t.status_perwab === 'PROSES' && t.status_kelengkapan === 'BELUM_LENGKAP') r.belumLkp++;
    else r.lengkap++;
    if (t.batch_id || t.status_perwab !== 'PROSES') r.diajukan++;
    if (t.status_perwab === 'SP2D') r.sp2d++;
    if (t.tgl_tf) r.tf++;
    const lv = dueLevel(t);
    if (lv === 'late') r.late++; else if (lv === 'h0' || lv === 'hn') r.due++;
    if (t.tgl_lengkap && t.deadline_kelengkapan) { r.nLkpDl++; if (String(t.tgl_lengkap).slice(0, 10) <= t.deadline_kelengkapan) r.tepat++; }
    if (t.tgl_lengkap && t.tgl_selesai) { const h = hariKerjaAntara(t.tgl_selesai, t.tgl_lengkap); if (h !== null) { r.hk += h; r.nHk++; } }
  });
  return Object.keys(by).map(k => {
    const r = by[k];
    const u = k === '_' ? null : M.user(k);
    r.nama = u ? u.nama : (k === '_' ? 'Tanpa PIC (data lama)' : (r.sample.created_by || 'Akun ' + k));
    r.peran = u ? u.nama_peran : '';
    r.aktif = u ? u.aktif !== false : true;
    r.belum = r.belumUpd + r.belumLkp;
    r.pctLengkap = pctOf(r.lengkap, r.total);
    r.pctTepat = r.nLkpDl ? pctOf(r.tepat, r.nLkpDl) : null;
    r.rataHk = r.nHk ? r.hk / r.nHk : null;
    return r;
  });
}

function renderKinerja(w, p) {
  if (S.route !== 'trx-kinerja') return;
  const st = kinerjaState(p), rows = kinerjaRows(w, st), J = (k) => sumBy(rows, r => r[k]), T = { total: J('total'), belum: J('belum'), late: J('late'), due: J('due'), lengkap: J('lengkap'), tepat: J('tepat'), dl: J('nLkpDl'), hk: J('hk'), nHk: J('nHk') };
  const hk = (v) => v === null ? '<span class="text-muted">belum ada</span>' : v.toFixed(1).replace('.', ',') + ' hari', nol = (v, cls) => v ? `<b class="${cls || ''}">${fmtNum(v)}</b>` : '<span class="text-muted">0</span>';
  document.getElementById('view').innerHTML = pageHead({ title: 'Kinerja PIC Keuangan', sub: `Dihitung per akun yang menginput. Batas melengkapi berkas ${S.boot.settings.sla_kelengkapan_hari} hari kerja`,
    actions: `<button type="button" class="btn btn-outline" onclick="App.kinExport()"><i class="bi bi-file-earmark-excel" aria-hidden="true"></i> Unduh Excel</button>` }) + `
    <div class="kpi-grid mb-3">
      ${kpi({ label: 'PIC Keuangan', html: fmtNum(rows.filter(r => r.id !== '_').length), foot: `${fmtNum(T.total)} transaksi` })}
      ${kpi({ label: 'Belum lengkap', html: fmtNum(T.belum), foot: `${fmtPct(pctOf(T.belum, T.total))} dari transaksi`, onclick: "App.kinDrill('','BELUM')" })}
      ${kpi({ label: 'Lewat tenggat', html: fmtNum(T.late), foot: T.due ? `${fmtNum(T.due)} lagi segera jatuh tempo` : 'Tidak ada yang mendekati', onclick: "App.kinDrill('','','SEGERA')" })}
      ${kpi({ label: 'Lengkap tepat waktu', html: T.dl ? fmtPct(pctOf(T.tepat, T.dl)) : 'Belum ada', foot: T.nHk ? `Rata-rata ${(T.hk / T.nHk).toFixed(1).replace('.', ',')} hari kerja` : 'Belum ada berkas lengkap' })}</div>
    <section class="card-x mb-3 no-print"><div class="filter-bar f-utama" data-lain="">
      <div class="f-item tetap"><label for="kBasis">Dasar tanggal</label><select id="kBasis" class="form-select" onchange="App.kinSet('basis',this.value)">${selectOpts([{ value: 'selesai', label: 'Selesai kegiatan' }, { value: 'input', label: 'Tanggal input' }], st.basis)}</select></div>
      <div class="f-item narrow tetap"><label for="kFrom">Dari</label><input type="date" id="kFrom" class="form-control" value="${attr(st.from)}" onchange="App.kinSet('from',this.value)"></div><div class="f-item narrow tetap"><label for="kTo">Sampai</label><input type="date" id="kTo" class="form-control" value="${attr(st.to)}" onchange="App.kinSet('to',this.value)"></div>
      <div class="f-item narrow tetap"><label for="kJ">Jenis</label><select id="kJ" class="form-select" onchange="App.kinSet('jenis',this.value)">${selectOpts(['SPD', 'JP', 'PLSG', 'SKT'].map(x => ({ value: x, label: x })), st.jenis, { empty: 'Semua' })}</select></div>
      <div class="f-item narrow tetap"><label for="kT">Tim</label><select id="kT" class="form-select" onchange="App.kinSet('tim',this.value)">${selectOpts(M.timOpts(true), st.tim, { empty: 'Semua' })}</select></div>
      ${st.from || st.to || st.jenis || st.tim ? '<button type="button" class="btn btn-ghost align-self-end" onclick="S.state.kin=null;App.rerender()">Hapus filter</button>' : ''}</div></section>
    <section class="card-x mb-3"><div class="card-h"><h2 class="judul-kartu">Rekap per PIC</h2></div><div id="tblKin"></div></section>
    <section class="card-x"><div class="card-h"><h2 class="judul-kartu">Kelengkapan berkas per PIC</h2><span class="card-sub">Jumlah transaksi</span></div><div class="card-b"><div style="position:relative;height:${Math.max(200, Math.min(560, rows.length * 40 + 70))}px"><canvas id="chKin" role="img" aria-label="Diagram kelengkapan berkas per PIC Keuangan. Angkanya sama dengan tabel di atas."></canvas></div></div></section>`;
  Tbl.render('tblKin', {
    rows, pageSize: 0, defaultSort: { key: 'belum', dir: -1 }, emptyIcon: 'bi-people', emptyText: 'Belum ada transaksi pada periode ini', onRow: (id) => App.kinDrill(id, 'BELUM'),
    card: r => `<div class="trx-card" data-k="${attr(r.id)}"><button type="button" class="tc-buka" data-buka="${attr(r.id)}"><b>${esc(r.nama)}</b><small>${fmtNum(r.total)} transaksi, ${rpShort(r.nilai)}</small></button><div class="tc-row"><span>Belum lengkap <b>${fmtNum(r.belum)}</b></span><span class="${r.late ? 'neg' : ''}">Lewat tenggat <b>${fmtNum(r.late)}</b></span></div>${progressRow(r.pctLengkap, 'Lengkap ' + r.nama)}<div class="tc-row small"><span>Tepat waktu ${r.pctTepat === null ? 'belum ada' : fmtPct(r.pctTepat)}</span><span>Rata-rata ${hk(r.rataHk)}</span></div></div>`,
    cols: [
      { key: 'nama', label: 'PIC Keuangan', render: r => `<b>${esc(r.nama)}</b>${r.peran || !r.aktif ? `<div class="cell-sub">${esc(r.peran || '')}${r.aktif ? '' : ', nonaktif'}</div>` : ''}` }, { key: 'total', label: 'Transaksi', align: 'r', render: r => `<b>${fmtNum(r.total)}</b><div class="cell-sub">${rpShort(r.nilai)}</div>` },
      { key: 'belum', label: 'Belum lengkap', align: 'r', render: r => nol(r.belum) + (r.belumUpd ? `<div class="cell-sub">${fmtNum(r.belumUpd)} belum diceklis</div>` : '') }, { key: 'late', label: 'Lewat tenggat', align: 'r', render: r => nol(r.late, 'neg') }, { key: 'due', label: 'Segera', align: 'r', render: r => nol(r.due) },
      { key: 'pctLengkap', label: 'Lengkap', render: r => `<div style="min-width:110px">${progressRow(r.pctLengkap, 'Lengkap ' + r.nama)}</div>` }, { key: 'pctTepat', label: 'Tepat waktu', align: 'r', sortVal: r => r.pctTepat === null ? -1 : r.pctTepat, render: r => r.pctTepat === null ? hk(null) : `<b>${fmtPct(r.pctTepat)}</b><div class="cell-sub">${r.tepat} dari ${r.nLkpDl}</div>` },
      { key: 'rataHk', label: 'Rata-rata', align: 'r', sortVal: r => r.rataHk === null ? 999 : r.rataHk, render: r => `<span class="nowrap">${hk(r.rataHk)}</span>` }, { key: 'tf', label: 'Selesai transfer', align: 'r', render: r => nol(r.tf) }],
    footer: rows.length ? `<tr><td>Semua PIC</td><td class="r">${fmtNum(T.total)}</td><td class="r">${fmtNum(T.belum)}</td><td class="r">${fmtNum(T.late)}</td><td class="r">${fmtNum(T.due)}</td><td>${fmtPct(pctOf(T.lengkap, T.total))}</td><td class="r">${T.dl ? fmtPct(pctOf(T.tepat, T.dl)) : ''}</td><td class="r nowrap">${T.nHk ? hk(T.hk / T.nHk) : ''}</td><td class="r">${fmtNum(J('tf'))}</td><td></td></tr>` : ''
  });
  const th = chartTheme(), cr = rows.slice().sort((a, b) => b.total - a.total).slice(0, 14), ds = (label, k, warna) => ({ label, data: cr.map(r => r[k]), backgroundColor: warna, borderColor: th.surface, borderWidth: { right: 2 }, maxBarThickness: 22 });
  mkChart('chKin', { type: 'bar', data: { labels: cr.map(r => r.nama.length > 26 ? r.nama.slice(0, 25) + '…' : r.nama), datasets: [ds('Belum diceklis', 'belumUpd', th.track), ds('Belum lengkap', 'belumLkp', th.warning), ds('Lengkap', 'lengkap', th.success)] },
    options: { indexAxis: 'y', plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, usePointStyle: true } } }, scales: { x: { stacked: true, ticks: { precision: 0 } }, y: { stacked: true, grid: { display: false } } }, onClick: (e, els) => { if (els && els[0]) App.kinDrill(cr[els[0].index].id, els[0].datasetIndex === 2 ? '' : 'BELUM'); } } });
}

/** Buka Daftar Transaksi terfilter per PIC Keuangan (default: yang belum lengkap). */
App.kinDrill = function (picId, kel, flag) {
  Tbl.resetPage('tblTrx');
  const st = kinerjaState();
  go('perwab', { picKeu: picId || '', kel: kel || '', flag: flag || '', jenis: st.jenis || '', tim: st.tim || '' });
};

App.kinExport = async function () {
  const XLSX = await ensureXlsx();
  const st = kinerjaState();
  const rows = kinerjaRows(ws(), st).sort((a, b) => b.belum - a.belum);
  const data = rows.map(r => ({
    'PIC Keuangan': r.nama, 'Peran': r.peran, 'Total Transaksi': r.total, 'Nilai': r.nilai, 'Belum Diupdate': r.belumUpd, 'Belum Lengkap': r.belumLkp,
    'Total Belum Lengkap': r.belum, 'Lewat Tenggat': r.late, 'Mendekati Tenggat': r.due, 'Lengkap/Lanjut': r.lengkap, '% Lengkap': r.pctLengkap === null ? '' : Math.round(r.pctLengkap * 10) / 10,
    'Tepat Waktu': r.tepat, 'Berkas Lengkap (bertenggat)': r.nLkpDl, '% Tepat Waktu': r.pctTepat === null ? '' : Math.round(r.pctTepat * 10) / 10,
    'Rata-rata Melengkapi (HK)': r.rataHk === null ? '' : Math.round(r.rataHk * 10) / 10, 'SP2D': r.sp2d, 'Sudah TF': r.tf
  }));
  const wb = XLSX.utils.book_new();
  const wsx = XLSX.utils.json_to_sheet(data);
  wsx['!cols'] = Object.keys(data[0] || { a: 1 }).map((k, i) => ({ wch: i === 0 ? 34 : Math.max(12, k.length + 2) }));
  XLSX.utils.book_append_sheet(wb, wsx, 'Kinerja PIC');
  // Lembar rincian: transaksi belum lengkap per PIC
  const det = ws().trx.filter(t => t.status_perwab === 'PROSES' && t.status_kelengkapan !== 'LENGKAP').map(t => ({
    'PIC Keuangan': M.picKeuNama(t), 'No. Register': t.no_register, 'Jenis': t.jenis, 'Uraian': t.uraian, 'Tgl Selesai': t.tgl_selesai,
    'Status': (ST_KEL[t.status_kelengkapan] || {}).label, 'Kurang': (t.kurangList || []).join(', '), 'Tenggat': t.deadline_kelengkapan,
    'Penanda': (() => { const i = tenggatInfo(t); return !i || !i.level ? '' : i.level === 'late' ? 'Lewat tenggat' : i.level === 'h0' ? 'Hari ini' : 'H-' + i.n; })(), 'Nilai': t.nilai
  })).sort((a, b) => cmp(a['PIC Keuangan'], b['PIC Keuangan']) || cmp(a.Tenggat, b.Tenggat));
  const ws2 = XLSX.utils.json_to_sheet(det);
  ws2['!cols'] = [{ wch: 28 }, { wch: 20 }, { wch: 7 }, { wch: 60 }, { wch: 12 }, { wch: 16 }, { wch: 16 }, { wch: 12 }, { wch: 14 }, { wch: 14 }];
  XLSX.utils.book_append_sheet(wb, ws2, 'Belum Lengkap');
  XLSX.writeFile(wb, `Kinerja PIC Keuangan TA ${S.ta} - ${todayISO()}.xlsx`);
  toast('success', 'Ekspor selesai', rows.length + ' PIC dan ' + det.length + ' transaksi yang belum lengkap.');
};
