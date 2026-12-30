/* ── 13 · LAPORAN: bulanan pimpinan, rekap Excel, bukti dukung, lengkap (PRD F9) ── */
// Semua disusun di peramban dari rumus yang sama dengan layar (06_rekap.js), jadi tidak memakai kuota server.

const LAPORAN = [
  { k: 'pimpinan', icon: 'bi-file-earmark-pdf', judul: 'Bulanan untuk pimpinan', ket: 'PDF 2 sampai 3 halaman: kesimpulan, angka utama, rekap tim dan PIC, dan yang perlu diputuskan', masuk: true },
  { k: 'rekap', icon: 'bi-file-earmark-excel', judul: 'Rekap anggaran', ket: 'Excel: per tim, per PIC, dan per akun belanja, dengan rumus jumlah' },
  { k: 'dukung', icon: 'bi-file-earmark-minus', judul: 'Kekurangan bukti dukung', ket: 'Dokumen yang belum ada, dikelompokkan per PIC Kegiatan', masuk: true, dua: true },
  { k: 'lengkap', icon: 'bi-journal-text', judul: 'Laporan realisasi lengkap', ket: 'PDF: realisasi, SP2D SAKTI, status berkas, komposisi, dan sisa per tim' }
];
/** Saringan laporan. PIC Kegiatan selalu dibatasi pada timnya. */
function rptFilter(st, k) {
  const terkunci = isLogged() && S.user.role_id === 'PIC_KEGIATAN' && k !== 'rekap' && k !== 'lengkap', y = S.ta, m = Number(st.bulan) || 0;
  return { tim: terkunci ? S.user.tim_id : st.tim || '', from: st.dari || '', to: m ? isoAdd(`${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, '0')}-01`, -1) : '' };
}
App.menuLaporan = function () {
  if (!snap()) { toast('info', 'Data masih dimuat', 'Coba sebentar lagi.'); return; }
  const f = dashFilter(), st = S.state.lap = { bulan: f.st.m2 || '', tim: f.tim || '', dari: f.from || '' }, kini = S.ta === Number(todayISO().slice(0, 4)) ? Number(todayISO().slice(5, 7)) : 12;
  const m = modal({ title: 'Unduh laporan', icon: 'bi-download', size: 'lg', body: `<div class="row g-3 mb-3"><div class="col-6"><label class="form-label" for="lpB">Sampai bulan</label><select class="form-select" id="lpB">${selectOpts(BULAN_ID.slice(0, kini).map((b, i) => ({ value: i + 1, label: b + ' ' + S.ta })), st.bulan, { empty: 'Data terbaru' })}</select></div><div class="col-6"><label class="form-label" for="lpT">Tim</label><select class="form-select" id="lpT">${selectOpts(M.timOpts(), st.tim, { empty: 'Semua tim' })}</select></div></div>
    <div class="daftar-lap">${LAPORAN.map(l => { const kunci = l.masuk && !isLogged(); return `<div class="lap ${kunci ? 'kunci' : ''}"><i class="bi ${l.icon}" aria-hidden="true"></i><div class="flex-grow-1 min-w-0"><b>${l.judul}</b><div class="small text-muted">${kunci ? 'Masuk dulu untuk membuat laporan ini' : l.ket}</div></div>${kunci ? '' : l.dua ? `<span class="d-flex gap-2"><button type="button" class="btn btn-sm btn-outline" data-lap="${l.k}" data-bentuk="xlsx">Excel</button><button type="button" class="btn btn-sm btn-outline" data-lap="${l.k}" data-bentuk="pdf">PDF</button></span>` : `<button type="button" class="btn btn-sm btn-outline" data-lap="${l.k}" data-bentuk="${l.k === 'rekap' ? 'xlsx' : 'pdf'}">${l.k === 'rekap' ? 'Excel' : 'PDF'}</button>`}</div>`; }).join('')}</div>
    ${st.dari ? `<p class="small text-muted mt-3 mb-0">Mengikuti pilihan di dashboard, dihitung sejak ${esc(tglIndo(st.dari))}. <button type="button" class="tautan" id="lpAwal">Hitung sejak awal tahun</button></p>` : ''}` });
  m.el.querySelector('#lpB').onchange = (e) => { st.bulan = e.target.value; }; m.el.querySelector('#lpT').onchange = (e) => { st.tim = e.target.value; };
  const aw = m.el.querySelector('#lpAwal'); if (aw) aw.onclick = () => { st.dari = ''; aw.closest('p').remove(); };
  m.el.querySelectorAll('[data-lap]').forEach(b => { b.onclick = async () => { const k = b.dataset.lap, x = b.dataset.bentuk, ff = rptFilter(st, k); b.disabled = true; try { if (x === 'xlsx') { await (k === 'rekap' ? rekapExcel(ff) : dukungExcel(ff)); m.hide(); } else { m.hide(); setTimeout(() => App.pratinjauLap(k, ff), 250); } } catch (e) { console.error(e); toast('danger', 'Laporan belum bisa dibuat', e.message); } b.disabled = false; }; });
};
/** Tombol Excel di kartu rekap dashboard: saringannya sama dengan layar. */
App.unduhRekap = function () { const f = dashFilter(); rekapExcel({ tim: f.tim, from: f.from, to: f.to }).catch(e => toast('danger', 'Excel belum bisa dibuat', e.message)); };

// ── Bagian yang dipakai semua laporan cetak ───────────────────────────
function rptPeriode(f) { return f.from || f.to ? `${tglIndo(f.from || S.ta + '-01-01')} sampai ${tglIndo(f.to || S.ta + '-12-31')}` : `sampai ${tglIndo(todayISO())}`; }
function rptCakupan(f) { return f.tim ? 'Tim ' + M.timKode(f.tim) : 'semua tim'; }
function rptKop(judul, sub) {
  const s = S.boot.settings, logo = S.boot.logo;
  return `<div class="kop">${logo ? `<img src="${attr(logo)}" alt="">` : '<div class="kop-logo"><i class="bi bi-bank2"></i></div>'}<div><div class="k1">${esc(s.instansi_induk || '')}</div><div class="k2">${esc(s.instansi_nama || s.satker_nama || '')}</div><div class="k3">Satuan kerja ${esc(s.satker_kode || '')}, ${esc(s.satker_nama || '')}</div></div></div><div class="r-title">${judul}</div><div class="r-sub">${sub}</div>`;
}
function rptKaki() { const s = S.boot.settings; return `<div class="r-foot"><span>${esc(s.app_nama || 'SPJKU DMN')} v${esc(S.boot.version || APP_BUILD)}</span><span>Dibuat ${esc(tglIndo(todayISO()))} pukul ${esc(nowStr().slice(-5).replace(':', '.'))} WIB oleh ${esc(isLogged() ? S.user.nama : 'pengunjung')}</span></div>`; }
const rpx = (n) => (n < 0 ? '<span class="neg">' + rpText(n) + '</span>' : rpText(n));

// ── Laporan bulanan untuk pimpinan ────────────────────────────────────
/** Garis serapan kumulatif dibanding target triwulan (SVG, tajam saat dicetak). */
function rptGrafik(r, f) {
  const batas = f.to ? Number(f.to.slice(5, 7)) : 12, kum = kumulatifBulan(r).map((x, i) => i < batas ? x : null), t = targetTriwulan(), W = 660, H = 170, L = 34, B = 22, A = 10, maks = Math.max(100, ...kum.filter(Boolean).map(x => x.pct)), X = i => L + (W - L - 14) * i / 11, Y = p => A + (H - A - B) * (1 - p / maks), ada = kum.map((x, i) => x && [X(i), Y(x.pct), x.pct]).filter(Boolean), ujung = ada[ada.length - 1];
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Serapan kumulatif per bulan dibanding target triwulan">${[0, 25, 50, 75, 100].map(p => `<line x1="${L}" x2="${W - 14}" y1="${Y(p)}" y2="${Y(p)}" stroke="#D6E8F7" stroke-width="1"/><text x="${L - 6}" y="${Y(p) + 3}" font-size="9" text-anchor="end" fill="#45607F">${p}%</text>`).join('')}${BULAN_ID.map((b, i) => `<text x="${X(i)}" y="${H - 6}" font-size="9" text-anchor="middle" fill="#45607F">${b.slice(0, 3)}</text>`).join('')}
    ${t.list.map((p, i) => `<circle cx="${X(i * 3 + 2)}" cy="${Y(p)}" r="4" fill="#fff" stroke="#B45309" stroke-width="2"/><text x="${X(i * 3 + 2)}" y="${Y(p) - 8}" font-size="9" text-anchor="middle" fill="#7A5A00">${p}%</text>`).join('')}
    ${ada.length ? `<polyline points="${ada.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ')}" fill="none" stroke="#0069D9" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${ujung[0]}" cy="${ujung[1]}" r="4" fill="#0069D9"/><text x="${ujung[0]}" y="${ujung[1] - 9}" font-size="11" font-weight="700" text-anchor="${ujung[0] > W - 60 ? 'end' : 'middle'}" fill="#0058BD">${esc(fmtPct(ujung[2]))}</text>` : ''}</svg><div class="note"><span style="color:#0058BD">Garis biru</span> serapan kumulatif, <span style="color:#7A5A00">lingkaran</span> target akhir triwulan.</div>`;
}
/** Hal yang perlu diputuskan: fakta beserta angka dan timnya, tanpa menilai orang. */
function perluDiputuskan(d, r, f) {
  const tim = (id) => id ? 'Tim ' + M.timKode(id) : 'Belum ada tim', sisa = (n, m) => n > m ? `<tr><td colspan="3" class="c">Dan ${fmtNum(n - m)} lainnya, lihat di aplikasi</td></tr>` : '';
  const bag = (judul, n, isi, kosong) => `<h3>${judul}${n ? ` <span class="pill ${/minus|tenggat/.test(judul) ? 'd' : ''}">${fmtNum(n)}</span>` : ''}</h3>${n ? `<table><tbody>${isi}</tbody></table>` : `<div class="note">${kosong}</div>`}`;
  const minus = r.minus.slice().sort((a, b) => a.sisa - b.sisa), rendah = r.baris.filter(b => b.pagu > 0 && b.sisa > 0 && b.pagu >= 1e6).sort((a, b) => pctOf(a.real, a.pagu) - pctOf(b.real, b.pagu) || b.pagu - a.pagu).slice(0, 6), rev = d.revisi.filter(u => u.status === 'DIUSULKAN' && (!f.tim || u.tim_id === f.tim)), telat = r.telat.slice().sort((a, b) => tenggatInfo(a).sisa - tenggatInfo(b).sisa);
  const kode = (b, teks) => `<tr><td><b>${esc(b.a.u_akun)}</b><br><span class="mono">${esc(b.kode)}</span></td><td>${esc(tim(b.a.tim))}</td><td class="r">${teks}</td></tr>`;
  return bag('Kode anggaran minus', minus.length, minus.slice(0, 8).map(b => kode(b, `Kurang <b class="neg">${rpText(-b.sisa)}</b><br>pagu ${rpText(b.pagu)}`)).join('') + sisa(minus.length, 8), 'Tidak ada kode yang minus.') +
    bag('Kode dengan serapan terendah', rendah.length, rendah.map(b => kode(b, `<b>${rptPct(pctOf(b.real, b.pagu))}</b> dari ${rpText(b.pagu)}<br>sisa ${rpText(b.sisa)}`)).join(''), 'Belum ada pagu.') +
    bag('Usulan revisi yang belum ditutup', rev.length, rev.slice(0, 6).map(u => `<tr><td><b>${esc(u.no_usulan)}</b><br>diusulkan ${esc(tglIndo(u.tgl_usulan))}, ${u.items.length} kode</td><td>${u.klasifikasi === 'OPS' ? 'Ops' : esc(tim(u.tim_id))}</td><td class="r">Tambah ${rpText(u.total_tambah)}<br>kurang ${rpText(u.total_kurang)}</td></tr>`).join('') + sisa(rev.length, 6), 'Semua usulan sudah ditutup.') +
    bag('Berkas paling lama lewat tenggat', telat.length, telat.slice(0, 8).map(t => { const i = tenggatInfo(t); return `<tr><td><b>${esc(t.uraian)}</b><br>${esc(isLogged() ? (isUnreg(t.no_reg) ? 'Belum ada register' : t.no_reg) + ', ' : '')}${i.kind === 'KELENGKAPAN' ? 'batas lengkap' : 'batas ajukan'} ${esc(tglIndo(i.dl))}</td><td>${t.klas === 'OPS' ? 'Ops' : esc(tim(t.tim))}</td><td class="r"><b class="neg">${-i.sisa} hari kerja</b><br>${rpText(t.nilai)}</td></tr>`; }).join('') + sisa(telat.length, 8), 'Tidak ada berkas yang lewat tenggat.');
}
function pimpinanHtml(d, f) {
  const r = rekapData(d, f), k = kesimpulan(r), box = (l, v, x) => `<div class="r-box"><div class="l">${l}</div><div class="v">${v}</div><div class="f">${x}</div></div>`, bulan = f.to ? BULAN_ID[Number(f.to.slice(5, 7)) - 1] : BULAN_ID[Number(todayISO().slice(5, 7)) - 1];
  const kolom = '<th class="r">Pagu</th><th class="r">Realisasi</th><th class="r">Serapan</th><th class="r">Sudah cair</th><th class="r">Sisa</th>', angka = (g) => `<td class="r">${rpText(g.pagu)}</td><td class="r">${rpText(g.real)}</td><td class="r"><b>${rptPct(g.pct)}</b></td><td class="r">${rpText(g.cair)}</td><td class="r">${rpx(g.sisa)}</td>`;
  return `<div class="rpt">${rptKop(`Laporan Realisasi Anggaran ${esc(bulan)} ${S.ta}`, `Belanja Non Ops, ${esc(rptCakupan(f))}, ${esc(rptPeriode(f))}<br>Data per ${esc(waktuData())} WIB${d.sp2d.meta ? ', SP2D SAKTI periode ' + esc(d.sp2d.meta.periode) : ', SP2D SAKTI belum diimpor'}`)}
    <p class="r-simpul"><b>${esc(k.penuh)}</b> ${esc(k.jelas)}</p>
    <div class="r-sum">${box('Pagu', rpText(r.pagu), fmtNum(r.nKode) + ' kode anggaran')}${box('Realisasi', rpText(r.real), rptPct(r.pct) + ' dari pagu')}${box('Sudah cair', rpText(r.cair), r.adaCair ? rptPct(r.pctCair) + ' dari pagu' : 'Belum ada data SAKTI')}${box('Sisa', rpx(r.sisa), rptPct(pctOf(r.sisa, r.pagu)) + ' dari pagu')}</div>
    <h2>Serapan dibanding target</h2>${rptGrafik(r, f)}
    <h2>Rekap per tim</h2><table><thead><tr><th>Tim</th>${kolom}<th class="c">Kode minus</th></tr></thead><tbody>${r.perTim.map(g => `<tr><td>${esc(M.timKode(g.id) || 'Belum ada tim')}</td>${angka(g)}<td class="c">${g.nMinus || 0}</td></tr>`).join('')}</tbody><tfoot><tr><td>Jumlah</td>${angka(r)}<td class="c">${r.nMinus}</td></tr></tfoot></table>
    <h2>Rekap per PIC</h2><table><thead><tr><th>PIC</th><th>Tim</th>${kolom}<th class="c">Berkas belum lengkap</th></tr></thead><tbody>${r.perPic.map(g => `<tr><td>${esc(M.picKode(g.id) || 'Tanpa PIC')}</td><td>${esc(M.timKode(g.tim) || 'Belum ada tim')}</td>${angka(g)}<td class="c">${g.belum || 0}</td></tr>`).join('')}</tbody><tfoot><tr><td>Jumlah</td><td></td>${angka(r)}<td class="c">${sumBy(r.perPic, g => g.belum)}</td></tr></tfoot></table>
    <h2>Perlu diputuskan</h2>${perluDiputuskan(d, r, f)}${rptKaki()}</div>`;
}

// ── Kekurangan bukti dukung per PIC Kegiatan ──────────────────────────
function dukungRows(d, f) {
  return d.trx.filter(t => t.klas !== 'OPS' && t.st_perwab === 'PROSES' && t.st_kel !== 'LENGKAP' && (!f.tim || t.tim === f.tim) && (!f.from || t.tgl_selesai >= f.from) && (!f.to || t.tgl_selesai <= f.to)).map(t => {
    const i = tenggatInfo(t), a = d.angIdx[t.kode] || {}, kurang = t.st_kel === 'BELUM_DIUPDATE' ? M.wajib(t.jenis) : String(t.kurang || '').split(',').filter(Boolean);
    return { t, tim: a.tim || t.tim || '', pic: a.pic || t.pic || '', reg: isUnreg(t.no_reg) ? 'Belum ada register' : t.no_reg, dl: t.dl_kel || '', lewat: i && i.sisa < 0 ? -i.sisa : 0, kurang: kurang.map(M.dokNama), belumCek: t.st_kel === 'BELUM_DIUPDATE' };
  }).sort((x, y) => cmp(M.timKode(x.tim), M.timKode(y.tim)) || cmp(M.picKode(x.pic), M.picKode(y.pic)) || cmp(x.dl || '9', y.dl || '9'));
}
const picLabel = (x) => (M.picKode(x.pic) || 'Tanpa PIC') + ', Tim ' + (M.timKode(x.tim) || 'belum ada');
function dukungHtml(d, f) {
  const rows = dukungRows(d, f), grup = {}; rows.forEach(x => { (grup[picLabel(x)] = grup[picLabel(x)] || []).push(x); });
  return `<div class="rpt">${rptKop('Kekurangan Bukti Dukung', `Belanja Non Ops, ${esc(rptCakupan(f))}, ${esc(rptPeriode(f))}<br>Data per ${esc(waktuData())} WIB`)}<p class="r-simpul"><b>${rows.length ? `${fmtNum(rows.length)} berkas belum lengkap di ${Object.keys(grup).length} PIC.` : 'Semua berkas sudah lengkap.'}</b> ${rows.some(x => x.lewat) ? `${fmtNum(rows.filter(x => x.lewat).length)} di antaranya sudah lewat tenggat.` : ''}</p>
    ${Object.keys(grup).map(g => `<h2>${esc(g)} <span class="pill">${grup[g].length} berkas</span></h2><table><thead><tr><th style="width:21%">No. register</th><th>Kegiatan</th><th style="width:15%">Tenggat</th><th style="width:30%">Dokumen yang kurang</th></tr></thead><tbody>${grup[g].map(x => `<tr><td>${esc(x.reg)}</td><td>${esc(x.t.uraian)}</td><td>${x.dl ? esc(tglIndo(x.dl)) : 'belum ada'}${x.lewat ? `<br><b class="neg">lewat ${x.lewat} hari kerja</b>` : ''}</td><td>${x.belumCek ? 'Ceklis belum diisi. Yang wajib: ' : ''}${esc(x.kurang.join(', '))}</td></tr>`).join('')}</tbody></table>`).join('')}${rptKaki()}</div>`;
}

// ── Excel dengan angka asli dan rumus jumlah ──────────────────────────
/** Lembar dari kepala + baris; `jumlah` = nomor kolom yang dijumlah, `rumus` = {kolom: baris => rumus}. */
function lembar(XLSX, kepala, baris, o) {
  o = o || {}; const w = XLSX.utils.aoa_to_sheet([kepala].concat(baris)), n = baris.length, A = (c) => XLSX.utils.encode_col(c), uang = '#,##0;[Red]-#,##0';
  const pasang = (r, c, f, v, z) => { w[A(c) + r] = { t: 'n', f, v: v || 0, z: z || uang }; };
  baris.forEach((b, i) => { b.forEach((v, c) => { const s = w[A(c) + (i + 2)]; if (s && s.t === 'n') s.z = (o.persen || []).indexOf(c) >= 0 ? '0.0%' : uang; }); Object.keys(o.rumus || {}).forEach(c => pasang(i + 2, Number(c), o.rumus[c](i + 2), b[c], (o.persen || []).indexOf(Number(c)) >= 0 ? '0.0%' : uang)); });
  if (o.jumlah && n) {
    const r = n + 2; w['A' + r] = { t: 's', v: 'Jumlah' };
    o.jumlah.forEach(c => pasang(r, c, `SUM(${A(c)}2:${A(c)}${n + 1})`, sumBy(baris, b => Number(b[c]) || 0)));
    Object.keys(o.rumusJumlah || {}).forEach(c => pasang(r, Number(c), o.rumusJumlah[c](r), 0, (o.persen || []).indexOf(Number(c)) >= 0 ? '0.0%' : uang));
    w['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: r - 1, c: kepala.length - 1 } });
  }
  w['!cols'] = kepala.map((k, i) => ({ wch: (o.lebar || [])[i] || Math.max(14, String(k).length + 2) })); w['!autofilter'] = { ref: `A1:${A(kepala.length - 1)}${n + 1}` };
  return w;
}
function lembarKet(XLSX, judul, f, tambahan) {
  return Object.assign(XLSX.utils.aoa_to_sheet([['Keterangan', ''], ['Laporan', judul], ['Tahun anggaran', S.ta], ['Cakupan', rptCakupan(f)], ['Periode', rptPeriode(f)], ['Waktu data', waktuData() + ' WIB'], ['Dibuat', nowStr() + ' WIB oleh ' + (isLogged() ? S.user.nama : 'pengunjung')]].concat(tambahan || [])), { '!cols': [{ wch: 24 }, { wch: 70 }] });
}
const namaBerkas = (x, f) => `${x} TA ${S.ta}${f.tim ? ' ' + M.timKode(f.tim) : ''} - ${todayISO()}.xlsx`;
async function rekapExcel(f) {
  const XLSX = await ensureXlsx(), r = rekapData(snap(), f), wb = XLSX.utils.book_new(), pecah = (a) => (a || 0) / 100;
  const isi = (g) => [g.pagu, g.real, g.sisa, pecah(g.pct), g.cair, g.real - g.cair], kep = ['Pagu', 'Realisasi', 'Sisa', 'Serapan', 'Sudah cair', 'Belum cair'];
  const atur = (m, extra) => { const L = (i) => XLSX.utils.encode_col(m + i), rm = {}; rm[m + 2] = n => `${L(0)}${n}-${L(1)}${n}`; rm[m + 3] = n => `IF(${L(0)}${n}=0,0,${L(1)}${n}/${L(0)}${n})`; rm[m + 5] = n => `${L(1)}${n}-${L(4)}${n}`; const rj = {}; rj[m + 3] = rm[m + 3]; return Object.assign({ jumlah: [m, m + 1, m + 2, m + 4, m + 5], rumus: rm, rumusJumlah: rj, persen: [m + 3] }, extra); };
  const a = atur(2, { lebar: [14, 44] }); a.jumlah = a.jumlah.concat([8, 9]);
  XLSX.utils.book_append_sheet(wb, lembar(XLSX, ['Tim', 'Nama tim'].concat(kep, ['Kode minus', 'Kode hampir habis']), r.perTim.map(g => [M.timKode(g.id) || 'Belum ada tim', (M.tim(g.id) || {}).nama || ''].concat(isi(g), [g.nMinus, g.nTipis])), a), 'Per Tim');
  const b = atur(3, { lebar: [14, 32, 14] }); b.jumlah = b.jumlah.concat([9, 10]);
  XLSX.utils.book_append_sheet(wb, lembar(XLSX, ['PIC', 'Nama PIC', 'Tim'].concat(kep, ['Kode minus', 'Berkas belum lengkap']), r.perPic.map(g => [M.picKode(g.id) || 'Tanpa PIC', ((S.boot.pic || []).find(p => p.pic_id === g.id) || {}).nama || '', M.timKode(g.tim) || 'Belum ada tim'].concat(isi(g), [g.nMinus, g.belum])), b), 'Per PIC');
  XLSX.utils.book_append_sheet(wb, lembar(XLSX, ['Tim', 'Akun', 'Uraian akun'].concat(kep), r.perAkun.map(g => [M.timKode(g.tim) || 'Belum ada tim', g.id, g.nama || ''].concat(isi(g))), atur(3, { lebar: [14, 12, 46] })), 'Per Akun');
  XLSX.utils.book_append_sheet(wb, lembarKet(XLSX, 'Rekap anggaran Non Ops', f, [['Pagu', 'Pagu definitif, atau pagu usulan bila ada revisi yang belum terbit'], ['Realisasi', 'Semua transaksi yang tercatat menurut tanggal selesai kegiatan'], ['Sudah cair', snap().sp2d.meta ? 'Realisasi SP2D dari SAKTI periode ' + snap().sp2d.meta.periode : 'Data SP2D SAKTI belum diimpor']]), 'Keterangan');
  XLSX.writeFile(wb, namaBerkas('Rekap Anggaran', f)); toast('success', 'Rekap Excel diunduh');
}
async function dukungExcel(f) {
  const XLSX = await ensureXlsx(), rows = dukungRows(snap(), f), wb = XLSX.utils.book_new(), n = rows.length + 1;
  const rin = lembar(XLSX, ['PIC Kegiatan', 'Tim', 'No. register', 'Uraian', 'Jenis', 'Tanggal selesai', 'Tenggat', 'Hari kerja lewat', 'Dokumen yang kurang', 'Nilai', 'Keterangan'], rows.map(x => [M.picKode(x.pic) || 'Tanpa PIC', M.timKode(x.tim) || 'Belum ada tim', x.reg, x.t.uraian, x.t.jenis, x.t.tgl_selesai, x.dl, x.lewat, x.kurang.join(', '), x.t.nilai, x.belumCek ? 'Ceklis belum diisi' : '']), { jumlah: [9], lebar: [16, 12, 22, 60, 8, 14, 12, 16, 44, 16, 20] });
  const pic = [...new Set(rows.map(x => (M.picKode(x.pic) || 'Tanpa PIC') + '|' + (M.timKode(x.tim) || 'Belum ada tim')))], hit = (p, k) => rows.filter(x => (M.picKode(x.pic) || 'Tanpa PIC') + '|' + (M.timKode(x.tim) || 'Belum ada tim') === p && k(x));
  const q = `'Rincian'!`, ring = lembar(XLSX, ['PIC Kegiatan', 'Tim', 'Berkas belum lengkap', 'Lewat tenggat', 'Nilai'], pic.map(p => p.split('|').concat([hit(p, () => 1).length, hit(p, x => x.lewat).length, sumBy(hit(p, () => 1), x => x.t.nilai)])), { jumlah: [2, 3, 4], lebar: [18, 14, 22, 16, 18], rumus: { 2: i => `COUNTIFS(${q}$A$2:$A$${n},A${i},${q}$B$2:$B$${n},B${i})`, 3: i => `COUNTIFS(${q}$A$2:$A$${n},A${i},${q}$B$2:$B$${n},B${i},${q}$H$2:$H$${n},">0")`, 4: i => `SUMIFS(${q}$J$2:$J$${n},${q}$A$2:$A$${n},A${i},${q}$B$2:$B$${n},B${i})` } });
  XLSX.utils.book_append_sheet(wb, ring, 'Ringkasan'); XLSX.utils.book_append_sheet(wb, rin, 'Rincian'); XLSX.utils.book_append_sheet(wb, lembarKet(XLSX, 'Kekurangan bukti dukung Non Ops', f), 'Keterangan');
  XLSX.writeFile(wb, namaBerkas('Kekurangan Bukti Dukung', f)); toast('success', 'Excel diunduh', fmtNum(rows.length) + ' berkas belum lengkap.');
}

// ── Laporan realisasi lengkap (isi sama dengan v2.2) ──────────────────
function rptPct(p) { return fmtPct(p); }
function rptBar(p) {
  const w = p === null || !isFinite(p) ? 0 : Math.max(0, Math.min(100, p));
  return `<div class="rbar ${p > 100 ? 'over' : ''}"><span style="width:${w}%"></span></div>`;
}
/** Donat SVG (tajam saat dicetak) dengan label persentase. */
function svgDonut(rows, colors, size, center) {
  const total = rows.reduce((a, r) => a + (r.v || 0), 0);
  const R = 52, C = 2 * Math.PI * R, sz = size || 150;
  let off = 0;
  const arcs = total ? rows.map((r, i) => {
    const len = (r.v || 0) / total * C;
    const a = `<circle r="${R}" cx="70" cy="70" fill="none" stroke="${colors[i % colors.length]}" stroke-width="26" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-off}" transform="rotate(-90 70 70)"></circle>`;
    const mid = (off + len / 2) / C * 2 * Math.PI - Math.PI / 2;
    const pct = (r.v || 0) / total * 100;
    const lbl = pct >= 7 ? `<text x="${70 + R * Math.cos(mid)}" y="${70 + R * Math.sin(mid)}" fill="#fff" font-size="10" font-weight="800" text-anchor="middle" dominant-baseline="central">${Math.round(pct)}%</text>` : '';
    off += len;
    return a + lbl;
  }).join('') : `<circle r="${R}" cx="70" cy="70" fill="none" stroke="#E2E8F0" stroke-width="26"></circle>`;
  return `<svg width="${sz}" height="${sz}" viewBox="0 0 140 140" role="img" aria-label="Diagram komposisi">${arcs}
    <text x="70" y="66" text-anchor="middle" font-size="15" font-weight="800" fill="#0F1E33">${esc(center ? center[0] : '')}</text>
    <text x="70" y="82" text-anchor="middle" font-size="8.5" fill="#5B6B80">${esc(center ? center[1] : '')}</text></svg>`;
}

function reportHtml(d, f) {
  const s = S.boot.settings;
  const non = ringkasAnggaran(d, f, 'NON_OPS');
  const ops = ringkasAnggaran(d, { from: f.from, to: f.to }, 'OPS');
  const sp = sp2dRingkas(d, f.tim);
  const trxF = filterTrx(d.trx, { tim: f.tim, from: f.from, to: f.to });
  const teams = (S.boot.tim || []).filter(t => t.aktif && (!f.tim || t.tim_id === f.tim));
  const imp = d.sp2d.meta;
  const amb = Number(s.ambang_sisa_kuning) || 1000000;
  const periode = rptPeriode(f), cakupan = rptCakupan(f);

  // Per tim
  const perTim = teams.map(t => {
    const r = ringkasAnggaran(d, { tim: t.tim_id, from: f.from, to: f.to }, 'NON_OPS');
    const spT = sp2dRingkas(d, t.tim_id);
    let minus = 0, kuning = 0;
    r.angs.forEach(a => { const sisa = a.efektif - ((r.rm[a.kode] || {}).real || 0); if (sisa < 0) minus++; else if (a.efektif > 0 && sisa > 0 && sisa < amb) kuning++; });
    return { t, r, sp: spT, minus, kuning };
  });
  const totMinus = sumBy(perTim, x => x.minus), totKuning = sumBy(perTim, x => x.kuning);

  // Bulanan
  const bulanan = new Array(12).fill(0);
  non.trx.forEach(t => { const m = Number(String(t.tgl_selesai).slice(5, 7)); if (m >= 1 && m <= 12 && String(t.tgl_selesai).slice(0, 4) === String(S.ta)) bulanan[m - 1] += t.nilai; });
  let cum = 0;
  const m1 = f.from ? Number(f.from.slice(5, 7)) : 1, m2 = f.to ? Number(f.to.slice(5, 7)) : 12;
  const bulanRows = bulanan.map((v, i) => ({ i, v, cum: (cum += v) })).filter(x => x.i + 1 >= m1 && x.i + 1 <= m2);

  // Kelompok belanja
  const bel = groupSum(non.trx, t => kelompokBelanja((d.angIdx[t.kode] || {}).akun), t => t.nilai);
  const belK = Object.keys(bel).sort();

  // Status perwab
  const st = { PROSES: { n: 0, v: 0 }, PROSES_AJU: { n: 0, v: 0 }, SPP: { n: 0, v: 0 }, SP2D: { n: 0, v: 0 }, TF: { n: 0, v: 0 } };
  trxF.forEach(t => {
    const k = t.st_perwab === 'SP2D' ? (t.tgl_tf ? 'TF' : 'SP2D') : t.st_perwab === 'SPP' ? 'SPP' : (Number(t.diajukan) ? 'PROSES_AJU' : 'PROSES');
    st[k].n++; st[k].v += t.nilai;
  });
  const totV = sumBy(trxF, t => t.nilai), totN = trxF.length;
  const proses = trxF.filter(t => t.st_perwab === 'PROSES');
  const kel = groupSum(proses, t => t.st_kel);
  const late = trxF.filter(isLateT), due = trxF.filter(isDue);
  const lateK = late.filter(t => tenggatInfo(t).kind === 'KELENGKAPAN').length;

  // Komposisi jenis
  const comp = komposisiJenis(trxF);

  // Kode perlu perhatian
  const perhatian = non.angs.map(a => ({ a, real: (non.rm[a.kode] || {}).real || 0 })).map(x => Object.assign(x, { sisa: x.a.efektif - x.real }))
    .filter(x => x.sisa < 0 || (x.a.efektif > 0 && x.sisa > 0 && x.sisa < amb)).sort((x, y) => x.sisa - y.sisa).slice(0, 12);

  const box = (l, v, foot, cls) => `<div class="r-box"><div class="l">${esc(l)}</div><div class="v ${cls || ''}">${v}</div>${foot ? `<div class="f">${foot}</div>` : ''}</div>`;
  const rpx = (n) => (n < 0 ? '<span class="neg">' + rpText(n) + '</span>' : rpText(n));
  const gap = non.real - sp.real;

  return `<div class="rpt">
  ${rptKop('Laporan Monitoring Realisasi Anggaran<br>dan Pertanggungjawaban Keuangan', `Tahun Anggaran ${S.ta}, ${periode}, ${cakupan}<br>Data per ${waktuData()} WIB${imp ? ', SP2D SAKTI periode ' + imp.periode : ', SP2D SAKTI belum diimpor'}`)}

  <h2><span class="no"></span>Ringkasan</h2>
  <div class="r-sum">
    ${box('Pagu Efektif', rpText(non.pagu), non.angs.some(a => a.pagu_usul !== null) ? 'termasuk pagu usulan revisi' : 'pagu definitif DIPA/POK')}
    ${box('Realisasi Berjalan', rpText(non.real), rptPct(non.pct) + ' dari pagu efektif')}
    ${box('Realisasi SP2D (SAKTI)', rpText(sp.real), sp.ada ? rptPct(sp.pct) + ' dari pagu SAKTI' : 'belum diimpor')}
    ${box('Sisa Anggaran Efektif', rpx(non.sisa), rptPct(pctOf(non.sisa, non.pagu)) + ' dari pagu')}
  </div>
  <div class="r-sum">
    ${box('Belum cair (GAP)', rpx(gap), 'Proses ' + rpShort(st.PROSES.v + st.PROSES_AJU.v) + ', SPP ' + rpShort(st.SPP.v))}
    ${box('Jumlah Transaksi', fmtNum(totN) + ' kegiatan', rpText(totV))}
    ${box('Lewat tenggat', fmtNum(late.length) + ' berkas', fmtNum(due.length) + ' lagi segera jatuh tempo', late.length ? 'neg' : '')}
    ${box('Anggaran Operasional', rpText(ops.real), rptPct(ops.pct) + ' dari pagu ' + rpShort(ops.pagu))}
  </div>

  <h2><span class="no">I.</span>Realisasi Berjalan</h2>
  <div class="note">Realisasi dari transaksi yang tercatat di aplikasi (status Proses, SPP, dan SP2D) menurut tanggal selesai kegiatan.</div>
  <table><thead><tr><th style="width:28px" class="c">No</th><th>Tim</th><th class="r">Pagu Efektif</th><th class="r">Realisasi Berjalan</th><th class="r">%</th><th style="width:22%">Serapan</th></tr></thead>
    <tbody>${perTim.map((x, i) => `<tr><td class="c">${i + 1}</td><td>Tim ${esc(x.t.kode)}${x.t.nama && x.t.nama.replace(/^Tim /, '') !== x.t.kode ? ', ' + esc(x.t.nama) : ''}</td><td class="r">${rpText(x.r.pagu)}</td><td class="r">${rpText(x.r.real)}</td><td class="r">${rptPct(x.r.pct)}</td><td>${rptBar(x.r.pct)}</td></tr>`).join('')}</tbody>
    <tfoot><tr><td></td><td>Total</td><td class="r">${rpText(non.pagu)}</td><td class="r">${rpText(non.real)}</td><td class="r">${rptPct(non.pct)}</td><td>${rptBar(non.pct)}</td></tr></tfoot></table>
  <div class="two">
    <table><thead><tr><th>Bulan</th><th class="r">Realisasi</th><th class="r">Kumulatif</th><th class="r">% Pagu</th></tr></thead>
      <tbody>${bulanRows.map(x => `<tr><td>${esc(BULAN_ID[x.i])}</td><td class="r">${rpText(x.v)}</td><td class="r">${rpText(x.cum)}</td><td class="r">${rptPct(pctOf(x.cum, non.pagu))}</td></tr>`).join('')}</tbody></table>
    <table><thead><tr><th>Kelompok Belanja</th><th class="r">Realisasi</th><th class="r">%</th></tr></thead>
      <tbody>${belK.map(k => `<tr><td>${esc(k)}</td><td class="r">${rpText(bel[k])}</td><td class="r">${rptPct(pctOf(bel[k], non.real))}</td></tr>`).join('') || '<tr><td colspan="3" class="c">Belum ada realisasi</td></tr>'}</tbody>
      <tfoot><tr><td>Total</td><td class="r">${rpText(non.real)}</td><td class="r">${non.real ? '100%' : ''}</td></tr></tfoot></table>
  </div>

  <h2><span class="no">II.</span>Realisasi SP2D (Data Resmi SAKTI)</h2>
  ${sp.ada ? `<div class="note">Sumber: laporan GLP039 SAKTI periode ${esc(imp.periode)}. Sisa SAKTI adalah pagu dikurangi lock pagu dan realisasi.</div>
  <div class="r-sum">${box('Pagu SAKTI', rpText(sp.pagu))}${box('Lock Pagu', rpText(sp.lock))}${box('Realisasi SP2D', rpText(sp.real), rptPct(sp.pct))}${box('Sisa SAKTI', rpx(sp.sisa))}</div>
  <table><thead><tr><th style="width:28px" class="c">No</th><th>Tim</th><th class="r">Pagu SAKTI</th><th class="r">Realisasi SP2D</th><th class="r">% SP2D</th><th class="r">Realisasi Berjalan</th><th class="r">GAP</th></tr></thead>
    <tbody>${perTim.map((x, i) => `<tr><td class="c">${i + 1}</td><td>Tim ${esc(x.t.kode)}</td><td class="r">${rpText(x.sp.pagu)}</td><td class="r">${rpText(x.sp.real)}</td><td class="r">${rptPct(x.sp.pct)}</td><td class="r">${rpText(x.r.real)}</td><td class="r">${rpx(x.r.real - x.sp.real)}</td></tr>`).join('')}</tbody>
    <tfoot><tr><td></td><td>Total</td><td class="r">${rpText(sp.pagu)}</td><td class="r">${rpText(sp.real)}</td><td class="r">${rptPct(sp.pct)}</td><td class="r">${rpText(non.real)}</td><td class="r">${rpx(gap)}</td></tr></tfoot></table>`
    : '<div class="note">Belum ada data impor GLP039 SAKTI, realisasi SP2D dianggap Rp 0.</div>'}

  <h2><span class="no">III.</span>Status Pertanggungjawaban (Perwab)</h2>
  <div class="two">
    <table><thead><tr><th>Tahap</th><th class="r">Trx</th><th class="r">Nilai</th><th class="r">% Nilai</th></tr></thead><tbody>
      ${[['PROSES', 'Proses, belum diajukan'], ['PROSES_AJU', 'Proses, sudah diajukan'], ['SPP', 'SPP terbit'], ['SP2D', 'SP2D terbit, menunggu transfer'], ['TF', 'Selesai, sudah ditransfer']]
        .map(([k, l]) => `<tr><td>${l}</td><td class="r">${fmtNum(st[k].n)}</td><td class="r">${rpText(st[k].v)}</td><td class="r">${rptPct(pctOf(st[k].v, totV))}</td></tr>`).join('')}</tbody>
      <tfoot><tr><td>Total</td><td class="r">${fmtNum(totN)}</td><td class="r">${rpText(totV)}</td><td class="r">${totV ? '100%' : ''}</td></tr></tfoot></table>
    <table><thead><tr><th>Kelengkapan berkas (status Proses)</th><th class="r">Trx</th><th class="r">%</th></tr></thead><tbody>
      ${[['BELUM_DIUPDATE', 'Belum diupdate'], ['BELUM_LENGKAP', 'Belum lengkap'], ['LENGKAP', 'Lengkap / siap diajukan']].map(([k, l]) => `<tr><td>${l}</td><td class="r">${fmtNum(kel[k] || 0)}</td><td class="r">${rptPct(pctOf(kel[k] || 0, proses.length))}</td></tr>`).join('')}
      <tr><td>Lewat tenggat kelengkapan (${esc(s.sla_kelengkapan_hari)} hari kerja)</td><td class="r">${fmtNum(lateK)}</td><td></td></tr>
      <tr><td>Lewat tenggat pengajuan (${esc(s.sla_pengajuan_hari)} hari kerja)</td><td class="r">${fmtNum(late.length - lateK)}</td><td></td></tr>
      <tr><td>Jatuh tempo dalam ${pengingatHari()} hari kerja</td><td class="r">${fmtNum(due.length)}</td><td></td></tr></tbody></table>
  </div>

  <h2><span class="no">IV.</span>Komposisi per Jenis Pengeluaran</h2>
  <div class="comp">${svgDonut(comp.rows.map(r => ({ v: r.nilai })), JENIS_WARNA, 150, [fmtNum(comp.n), 'transaksi'])}
    <table><thead><tr><th>Jenis Pengeluaran</th><th class="r">Trx</th><th class="r">% Trx</th><th class="r">Nilai</th><th class="r">% Nilai</th></tr></thead><tbody>
      ${comp.rows.map((r, i) => `<tr><td><span style="display:inline-block;width:9px;height:9px;border-radius:2px;background:${JENIS_WARNA[i]};margin-right:6px"></span>${esc(r.jenis)}, ${esc(r.nama)}</td><td class="r">${fmtNum(r.n)}</td><td class="r">${rptPct(pctOf(r.n, comp.n))}</td><td class="r">${rpText(r.nilai)}</td><td class="r"><b>${rptPct(r.pct)}</b></td></tr>`).join('')}</tbody>
      <tfoot><tr><td>Total</td><td class="r">${fmtNum(comp.n)}</td><td class="r">${comp.n ? '100%' : ''}</td><td class="r">${rpText(comp.total)}</td><td class="r">${comp.total ? '100%' : ''}</td></tr></tfoot></table></div>

  <h2><span class="no">V.</span>Sisa Anggaran per Tim</h2>
  <table><thead><tr><th style="width:28px" class="c">No</th><th>Tim</th><th class="r">Pagu Efektif</th><th class="r">Realisasi</th><th class="r">Sisa Anggaran</th><th class="r">% Sisa</th><th class="c">Kode Minus</th><th class="c">Hampir Habis</th></tr></thead>
    <tbody>${perTim.map((x, i) => `<tr><td class="c">${i + 1}</td><td>Tim ${esc(x.t.kode)}${x.t.nama && x.t.nama.replace(/^Tim /, '') !== x.t.kode ? ', ' + esc(x.t.nama) : ''}</td><td class="r">${rpText(x.r.pagu)}</td><td class="r">${rpText(x.r.real)}</td><td class="r"><b>${rpx(x.r.sisa)}</b></td><td class="r">${rptPct(pctOf(x.r.sisa, x.r.pagu))}</td><td class="c">${x.minus ? `<span class="pill d">${x.minus}</span>` : '0'}</td><td class="c">${x.kuning ? `<span class="pill w">${x.kuning}</span>` : '0'}</td></tr>`).join('')}</tbody>
    <tfoot><tr><td></td><td>Total Non Ops</td><td class="r">${rpText(non.pagu)}</td><td class="r">${rpText(non.real)}</td><td class="r">${rpx(non.sisa)}</td><td class="r">${rptPct(pctOf(non.sisa, non.pagu))}</td><td class="c">${totMinus}</td><td class="c">${totKuning}</td></tr>
      <tr><td></td><td>Operasional (${esc(s.kode_keg_ops || '4492')})</td><td class="r">${rpText(ops.pagu)}</td><td class="r">${rpText(ops.real)}</td><td class="r">${rpx(ops.sisa)}</td><td class="r">${rptPct(pctOf(ops.sisa, ops.pagu))}</td><td></td><td></td></tr></tfoot></table>

  ${perhatian.length ? `<h2><span class="no">VI.</span>Kode Anggaran Perlu Perhatian</h2>
  <div class="note">Kode minus (segera revisi) dan kode dengan sisa &lt; ${rpText(amb)}.</div>
  <table><thead><tr><th>Kode</th><th>Uraian Akun</th><th>Tim</th><th class="r">Pagu Efektif</th><th class="r">Realisasi</th><th class="r">Sisa</th></tr></thead>
    <tbody>${perhatian.map(x => `<tr><td class="mono">${esc(x.a.kode)}</td><td>${esc(x.a.u_akun)}</td><td>${esc(M.timKode(x.a.tim))}</td><td class="r">${rpText(x.a.efektif)}</td><td class="r">${rpText(x.real)}</td><td class="r"><b>${rpx(x.sisa)}</b></td></tr>`).join('')}</tbody></table>` : ''}

  ${rptKaki()}
</div>`;
}


/** Pratinjau, lalu cetak atau simpan sebagai PDF lewat dialog cetak peramban (A4 tegak, bernomor halaman). */
App.pratinjauLap = function (k, f) {
  const d = snap(), judul = (LAPORAN.find(x => x.k === k) || {}).judul; let html;
  try { html = ({ pimpinan: pimpinanHtml, dukung: dukungHtml, lengkap: reportHtml })[k](d, f); } catch (e) { console.error(e); toast('danger', 'Laporan belum bisa disusun', e.message); return; }
  modal({ title: judul, icon: 'bi-file-earmark-pdf', size: 'xl', body: `<div class="rpt-preview" tabindex="0" aria-label="Pratinjau laporan"><div class="rpt-paper">${html}</div></div><p class="small text-muted mt-2 mb-0">Di jendela berikutnya, pilih "Simpan sebagai PDF" sebagai printernya.</p>`,
    buttons: [{ label: 'Tutup', close: true }, { label: 'Simpan PDF atau cetak', cls: 'btn-primary', icon: 'bi-printer', onClick: (c) => { c.hide(); setTimeout(() => printReportNow(html, `${judul} TA ${S.ta}${f.tim ? ' ' + M.timKode(f.tim) : ''} - ${todayISO()}`), 250); } }] });
};
App.printReport = function () { const f = dashFilter(); App.pratinjauLap('lengkap', { tim: f.tim, from: f.from, to: f.to }); };
function printReportNow(html, nama) {
  const root = document.getElementById('printRoot'), judul = document.title; root.innerHTML = html; document.body.classList.add('print-report'); if (nama) document.title = nama;
  const done = () => { document.body.classList.remove('print-report'); root.innerHTML = ''; document.title = judul; window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  Promise.all([...root.querySelectorAll('img')].map(i => i.complete ? null : new Promise(r => { i.onload = i.onerror = r; }))).then(() => setTimeout(() => window.print(), 60));
}
