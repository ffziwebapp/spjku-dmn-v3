/* ── 20 · BERANDA KERJA: antrean kerja setelah masuk ──────────────────── */

/** Halaman ruang kerja: langsung dari data yang ada di perangkat. */
async function withWs(render, needSnap) {
  const view = document.getElementById('view'), route = S.route;
  if (ws() && (!needSnap || snap())) { render(ws(), snap()); Sync.maybe(); return; }
  view.innerHTML = skeleton();
  try {
    await loadSnapshot(true);
    if (S.route !== route) return;
    if (!ws()) throw apiErr('Data ruang kerja belum tersedia untuk akun ini.', 'KOSONG');
    render(ws(), snap());
  } catch (e) {
    if (S.route !== route || e.code === 'AUTH') return;
    view.innerHTML = dataErrorHtml('Data ruang kerja belum dapat dimuat.', e);
  }
}

PAGES['ws-home'] = () => {
  if (S.user && S.user.kelompok_login === 'PENGELOLA_KEGIATAN') return withSnap(renderHomeKegiatan);
  withWs(renderHome, true);
};
App.homeMilik = function (v) { store.set('homeMilik', v); rerender(); };

/** Daftar pendek yang tiap barisnya tombol. */
function daftarTombol(list, kosong) { return list.length ? `<div class="daftar-kerja">${list.join('')}</div>` : kosong; }

function renderHome(w, d) {
  const u = S.user, milik = store.get('homeMilik', false) && w.trx.some(t => t.pic_keuangan_id === u.id);
  const semua = d.trx.filter(t => { if (!milik) return true; const x = w.byId[t.id]; return x && (x.pic_keuangan_id === u.id || x.created_by === u.username); });
  const ct = groupSum(semua, tahapKunci), telat = semua.filter(isLateT).length, segera = semua.filter(isDue).length, n = (k) => ct[k] || 0;
  const ke = (p) => `App.go('perwab',${JSON.stringify(Object.assign({}, p, milik ? { mine: true } : {})).replace(/"/g, "'")})`;
  const antri = (k) => canRoute('trx-antrian') ? `App.go('trx-antrian',{kel:'${k}'${milik ? ',mine:true' : ''}})` : ke({ tahap: k });
  const tanpaMetode = semua.filter(t => tahapKunci(t) === 'SIAP' && !t.metode).length;
  const kartu = (label, jml, nada, icon, fn, foot, kedip) => kpi({ label, html: fmtNum(jml), right: `<span class="k-icon ${jml ? nada : 'tone-neutral'} ${kedip && jml ? 'kedip' : ''}"><i class="bi ${icon}" aria-hidden="true"></i></span>`, onclick: fn, foot });
  const tenggat = semua.map(t => ({ t, i: tenggatInfo(t) })).filter(x => x.i).sort((a, b) => a.i.sisa - b.i.sisa || cmp(a.i.dl, b.i.dl)).slice(0, 8);
  const batch = (w.batches || []).filter(b => !b.historis && ['DRAFT', 'INPUT_SAKTI', 'PROSES_TF'].indexOf(b.tahap) >= 0).slice(0, 6);
  const langkah = (b) => b.tahap === 'DRAFT' ? 'Draft, finalkan BKU' : b.tahap === 'PROSES_TF' ? `Menunggu tanggal transfer ${b.n_tf || 0}/${(b.items || []).length}` : !b.no_spp ? 'Menunggu No. SPP' : 'Menunggu tanggal SP2D';
  const unreg = semua.filter(t => isUnreg(t.no_reg)).length, rusak = w.trx.filter(x => x.flag_no_sp2d || !x.kode_anggaran).length;
  const belumPeta = isSA() || hasPerm('map.kelola') ? d.ang.filter(a => a.klas === 'NON_OPS' && !a.tim).length : 0;
  const info = (jenis, icon, judul, teks, tombol, fn) => `<div class="alert-x ${jenis} mb-3"><div class="ai"><i class="bi ${icon}" aria-hidden="true"></i></div><div class="flex-grow-1"><b>${judul}</b><div class="small">${teks}</div></div><button type="button" class="btn btn-sm btn-outline" onclick="${fn}">${tombol}</button></div>`;
  setJudul(`${sapaan()}, ${String(u.nama).split(' ')[0]}`, `${telat ? fmtNum(telat) + ' berkas lewat tenggat' : 'Tidak ada berkas yang lewat tenggat'}${segera ? ', ' + fmtNum(segera) + ' segera jatuh tempo' : ''}. Data per ${waktuData()}`);
  document.getElementById('view').innerHTML = `
    ${w.trx.some(t => t.pic_keuangan_id === u.id) ? `<div class="page-actions justify-content-start"><div class="seg" style="grid-template-columns:auto auto" role="group" aria-label="Cakupan">${[[false, 'Semua berkas'], [true, 'Input saya']].map(x => `<button type="button" class="${milik === x[0] ? 'on' : ''}" aria-pressed="${milik === x[0]}" style="padding:0 18px" onclick="App.homeMilik(${x[0]})">${x[1]}</button>`).join('')}</div></div>` : ''}
    <div class="kpi-grid six mb-3">
      ${kartu('Segera Proses!', telat, 'tone-danger', 'bi-alarm', ke({ flag: 'SEGERA' }), segera ? `${segera} lagi segera jatuh tempo` : 'Lewat batas waktu', true)}
      ${kartu('Belum diupdate', n('BELUM_DIUPDATE'), 'tone-neutral', 'bi-hourglass', antri('BELUM_DIUPDATE'), 'Ceklis belum diisi')}
      ${kartu('Belum lengkap', n('BELUM_LENGKAP'), 'tone-due', 'bi-file-earmark-minus', antri('BELUM_LENGKAP'), 'Masih kurang dokumen')}
      ${kartu('Siap diajukan', n('SIAP'), 'tone-success', 'bi-check2-circle', ke({ tahap: 'SIAP' }), tanpaMetode ? `${tanpaMetode} belum ditag metode` : 'Tinggal dibuat pengajuan')}
      ${kartu('Menunggu SPP', n('DIAJUKAN'), 'tone-violet', 'bi-send-check', ke({ tahap: 'DIAJUKAN' }), 'Sudah masuk pengajuan')}
      ${kartu('Menunggu SP2D', n('SPP'), 'tone-teal', 'bi-hourglass-split', ke({ tahap: 'SPP' }), n('SP2D') ? `${n('SP2D')} menunggu transfer` : 'SPP sudah terbit')}
    </div>
    ${belumPeta ? info('warning', 'bi-diagram-2', `${fmtNum(belumPeta)} kode anggaran belum punya tim`, 'Transaksi di kode ini tidak masuk rekap tim mana pun.', 'Atur pemetaan', "App.go('adm-peta')") : ''}
    ${unreg ? info('info', 'bi-exclamation-diamond', `${fmtNum(unreg)} transaksi belum ada register`, 'Isi nomor register dari Digika bila SPBy-nya sudah keluar.', 'Lihat daftar', ke({ perwab: 'UNREG' })) : ''}
    ${rusak ? info('warning', 'bi-tools', `${fmtNum(rusak)} transaksi perlu diperbaiki`, 'Kode anggaran atau nomor SP2D-nya masih kosong.', 'Lihat daftar', "App.go('perwab',{perbaikan:true})") : ''}
    <div class="grid-2">
      <section class="card-x"><div class="card-h"><h2 class="judul-kartu">Tenggat terdekat</h2></div><div class="card-b pt-0">${daftarTombol(tenggat.map(({ t, i }) => `<button type="button" onclick="App.trxDetail('${t.id}')"><span class="dk-waktu ${i.level === 'late' ? 'neg' : ''}"><b>${i.sisa < 0 ? -i.sisa : i.sisa}</b><small>${i.sisa < 0 ? 'HK lewat' : i.sisa === 0 ? 'hari ini' : 'HK lagi'}</small></span>
          <span class="min-w-0 flex-grow-1"><b class="clamp-2">${esc(t.uraian)}</b><small>${i.kind === 'KELENGKAPAN' ? 'Batas lengkap' : 'Batas ajukan'} ${esc(tglPendek(i.dl))} · ${esc(M.timKode(t.tim) || 'Ops')}</small></span>${flagBadge(t)}</button>`), emptyState('bi-calendar2-check', 'Tidak ada tenggat yang berjalan', 'Semua berkas sudah diajukan.'))}</div></section>
      <div class="stack"><section class="card-x"><div class="card-h"><h2 class="judul-kartu">Pengajuan berjalan</h2>${canRoute('aju-riwayat') ? `<button type="button" class="btn btn-sm btn-ghost" onclick="App.go('aju-riwayat')">Lihat semua</button>` : ''}</div>
        <div class="card-b pt-0">${daftarTombol(batch.map(b => `<button type="button" onclick="${canRoute('aju-riwayat') ? `App.go('aju-riwayat',{id:'${b.batch_id}'})` : ke({ tahap: 'DIAJUKAN' })}"><span class="min-w-0 flex-grow-1"><b>${esc(b.label)}</b><small>${langkah(b)} · ${fmtNum(b.jumlah_trx)} berkas</small></span><span class="text-end"><b class="angka d-block">${rpShort(b.total_bruto)}</b>${tahapBadge(b)}</span></button>`), emptyState('bi-inbox', 'Tidak ada pengajuan yang berjalan'))}</div></section>
      <section class="card-x"><div class="card-h"><h2 class="judul-kartu">Aktivitas terbaru</h2></div><div class="card-b pt-0" id="homeLog">${S.homeLog ? homeLogHtml(S.homeLog.logs) : '<div class="sk sk-line"></div><div class="sk sk-line"></div>'}</div></section></div>
    </div>`;
  if (S.homeLog && Date.now() - S.homeLog.at < 45000) return;
  api('ws.summary', {}, { silent: true }).then(r => {
    S.homeLog = { at: Date.now(), logs: r.logs || [] };
    const el = document.getElementById('homeLog'); if (el) el.innerHTML = homeLogHtml(S.homeLog.logs);
  }).catch(() => { const el = document.getElementById('homeLog'); if (el && !S.homeLog) el.innerHTML = '<p class="text-muted small mb-0">Aktivitas belum dapat dimuat.</p>'; });
}
function homeLogHtml(logs) {
  return logs.length ? `<ul class="timeline mb-0">${logs.slice(0, 7).map(l => `<li><div class="tl-t">${esc(l.ringkasan)}</div><div class="tl-s">${esc(l.username)} · ${esc(waktuRelatif(l.ts))}</div></li>`).join('')}</ul>` : '<p class="text-muted small mb-0">Belum ada aktivitas.</p>';
}

/** Beranda PIC Kegiatan: anggaran tim, berkas tim yang kurang, dan usulan revisi. */
function renderHomeKegiatan(d) {
  const u = S.user, r = rekapData(d, { tim: u.tim_id }), rev = d.revisi.filter(x => x.tim_id === u.tim_id);
  const kritis = r.minus.concat(r.tipis).sort((a, b) => a.sisa - b.sisa).slice(0, 8);
  const kurang = r.berkas.filter(t => t.st_perwab === 'PROSES' && t.st_kel !== 'LENGKAP' && t.klas !== 'OPS').sort((a, b) => dueRank(a) - dueRank(b));
  const buka = (t) => ws() && ws().byId[t.id] ? `App.trxDetail('${t.id}')` : `App.pubDetail('${t.id}')`;
  setJudul(`${sapaan()}, ${String(u.nama).split(' ')[0]}`, `Tim ${u.tim_kode || '-'} TA ${S.ta}. Data per ${waktuData()}`);
  document.getElementById('view').innerHTML = `
    <div class="kpi-grid empat mb-3">${kpi({ label: 'Sisa anggaran tim', value: r.sisa, cls: r.sisa < 0 ? 'neg' : '', foot: `dari pagu ${rpShort(r.pagu)}`, onclick: `App.keAnggaran('','${u.tim_id}')` })}${kpi({ label: 'Realisasi berjalan', value: r.real, right: `<span class="pct-pill">${fmtPct(r.pct)}</span>`, foot: barHtml(r.pct, { thin: true, label: 'Serapan tim' }) })}
      ${kpi({ label: 'Berkas belum lengkap', html: fmtNum(kurang.length), foot: r.telat.length ? `${r.telat.length} lewat tenggat` : 'Belum ada yang lewat tenggat', onclick: `S.state.pw=null;App.go('perwab',{kel:'BELUM',tim:'${u.tim_id}'})` })}${kpi({ label: 'Usulan revisi berjalan', html: fmtNum(rev.filter(x => x.status === 'DIUSULKAN').length), foot: 'Menunggu pagu terbit', onclick: "App.go('ang-revisi')" })}</div>
    <div class="grid-2">
      <section class="card-x"><div class="card-h"><h2 class="judul-kartu">Bukti dukung yang masih kurang</h2></div><div class="card-b pt-0">${daftarTombol(kurang.slice(0, 8).map(t => `<button type="button" onclick="${buka(t)}"><span class="min-w-0 flex-grow-1"><b class="clamp-2">${esc(t.uraian)}</b><small>${berkasTeks(t, 4)}</small></span>${flagBadge(t)}</button>`), emptyState('bi-check2-circle', 'Semua berkas tim sudah lengkap'))}</div></section>
      <div class="stack"><section class="card-x"><div class="card-h"><h2 class="judul-kartu">Kode yang perlu diperhatikan</h2>${canRoute('ws-revisi') ? `<button type="button" class="btn btn-sm btn-primary" onclick="App.go('ws-revisi')">Usulkan revisi</button>` : ''}</div>
        <div class="card-b pt-0">${daftarTombol(kritis.map(x => `<button type="button" onclick="App.drillKode('${x.kode}')"><span class="min-w-0 flex-grow-1"><b class="clamp-2">${esc(x.a.u_akun)}</b><small class="mono">${esc(x.kode)}</small></span><span class="text-end"><b class="angka d-block ${x.sisa < 0 ? 'neg' : ''}">${rpText(x.sisa)}</b>${statusSisa(x.sisa, x.pagu).badge}</span></button>`), emptyState('bi-check2-circle', 'Semua kode tim aman'))}</div></section>
      <section class="card-x"><div class="card-h"><h2 class="judul-kartu">Usulan revisi tim</h2></div><div class="card-b pt-0">${daftarTombol(rev.slice(-5).reverse().map(x => { const s = REV_ST[x.status] || REV_ST.DIUSULKAN; return `<button type="button" onclick="App.go('ang-revisi')"><span class="min-w-0 flex-grow-1"><b>${esc(x.no_usulan)}</b><small>${esc(tglIndo(x.tgl_usulan))} · ${x.items.length} kode</small></span><span class="text-end"><b class="angka d-block">${rpShort(x.total_tambah)}</b>${badge(s[0], s[1], { icon: s[2] })}</span></button>`; }), emptyState('bi-inbox', 'Belum ada usulan revisi'))}</div></section></div>
    </div>`;
}
