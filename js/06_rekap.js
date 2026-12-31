/* ── 06 · RUMUS BERSAMA: satu tempat hitung untuk layar, laporan, dan ekspor (PRD bagian 5) ── */

/** Target serapan: triwulan berjalan & triwulan terakhir yang sudah selesai untuk TA yang dibuka. */
function targetTriwulan() {
  const list = String((S.boot.settings || {}).target_serapan_tw || '15,40,60,93').split(',').map(x => Number(x) || 0);
  while (list.length < 4) list.push(0);
  const th = todayISO(), y = Number(th.slice(0, 4));
  const tw = S.ta === y ? Math.ceil(Number(th.slice(5, 7)) / 3) : S.ta < y ? 4 : 1;
  const selesai = S.ta === y ? tw - 1 : S.ta < y ? 4 : 0;
  return { list, tw, romawi: ROMAWI[tw - 1], target: list[tw - 1], selesai, targetSelesai: selesai ? list[selesai - 1] : 0, romawiSelesai: selesai ? ROMAWI[selesai - 1] : '' };
}
const ROMAWI = ['I', 'II', 'III', 'IV'];

const REKAP_MEMO = new Map();
/**
 * Hitung sekali untuk satu keadaan data + saringan (PRD E3).
 * f: {tim, from, to, klas='NON_OPS'} → angka utama, rekap per tim / PIC / akun / komponen, kode minus & hampir habis, berkas bertenggat.
 */
function rekapData(d, f) {
  f = f || {};
  const klas = f.klas || 'NON_OPS';
  const kunci = [d.ta, d.ver, f.tim || '', f.from || '', f.to || '', klas, todayISO(), S.boot.settings.ambang_sisa_kuning, S.boot.settings.pengingat_hari].join('|');
  if (REKAP_MEMO.has(kunci) && REKAP_MEMO.get(kunci).d === d) return REKAP_MEMO.get(kunci).r;
  const amb = Number(S.boot.settings.ambang_sisa_kuning) || 1000000;
  const angs = d.ang.filter(a => a.klas === klas && (!f.tim || a.tim === f.tim));
  const punya = {}; angs.forEach(a => { punya[a.kode] = 1; });
  const trx = d.trx.filter(t => punya[t.kode] && (!f.from || t.tgl_selesai >= f.from) && (!f.to || t.tgl_selesai <= f.to));
  const rm = realisasiMap(trx);
  const kosong = () => ({ pagu: 0, real: 0, sisa: 0, cair: 0, nMinus: 0, nTipis: 0, nKode: 0, belum: 0 });
  const tambah = (g, b) => { g.pagu += b.pagu; g.real += b.real; g.cair += b.cair; g.nKode++; if (b.key === 'minus') g.nMinus++; if (b.key === 'kuning') g.nTipis++; };
  const r = Object.assign(kosong(), { baris: [], minus: [], tipis: [], kurangPagu: 0, trx, rm, angs });
  const tim = {}, pic = {}, akun = {}, komp = {};
  angs.forEach(a => {
    const real = (rm[a.kode] || {}).real || 0, pagu = a.efektif, sisa = pagu - real;
    const key = sisa < 0 ? 'minus' : sisa > 0 && sisa < amb ? 'kuning' : sisa === 0 ? 'habis' : 'normal';
    const b = { a, kode: a.kode, pagu, real, sisa, key, cair: Number((d.sp2dIdx[a.kode] || {}).real) || 0, n: (rm[a.kode] || {}).n || 0 };
    r.baris.push(b);
    tambah(r, b);
    if (key === 'minus') { r.minus.push(b); r.kurangPagu -= sisa; } else if (key === 'kuning') r.tipis.push(b);
    const t = a.tim || '';
    tambah(tim[t] = tim[t] || Object.assign(kosong(), { id: t }), b);
    const pk = t + '|' + (a.pic || '');
    tambah(pic[pk] = pic[pk] || Object.assign(kosong(), { id: a.pic || '', tim: t }), b);
    const ak = t + '|' + a.akun;
    tambah(akun[ak] = akun[ak] || Object.assign(kosong(), { id: a.akun, tim: t, nama: a.u_akun }), b);
    const k = komp[a.kKomp] = komp[a.kKomp] || Object.assign(kosong(), { id: a.kKomp, nama: a.u_komp, ro: a.u_ro, sub: {}, timSet: {}, picSet: {} });
    tambah(k, b); k.timSet[t] = 1; k.picSet[a.pic || ''] = 1;
    const sb = k.sub[a.kSub] = k.sub[a.kSub] || Object.assign(kosong(), { id: a.kSub, kode: a.sub, nama: a.u_sub, tim: t, pic: a.pic || '', akun: [] });
    tambah(sb, b); sb.akun.push(b);
  });
  trx.forEach(t => { if (t.st_perwab === 'PROSES' && t.st_kel !== 'LENGKAP') { const a = d.angIdx[t.kode]; const p = pic[(a.tim || '') + '|' + (a.pic || '')]; if (p) p.belum++; if (tim[a.tim || '']) tim[a.tim || ''].belum++; } });
  const tutup = (g) => { g.sisa = g.pagu - g.real; g.gap = g.real - g.cair; g.pct = pctOf(g.real, g.pagu); g.pctCair = pctOf(g.cair, g.pagu); return g; };
  const urutTim = (id) => { const i = (S.boot.tim || []).findIndex(x => x.tim_id === id); return i < 0 ? 999 : i; };
  tutup(r);
  r.perTim = Object.values(tim).map(tutup).sort((x, y) => urutTim(x.id) - urutTim(y.id));
  r.perPic = Object.values(pic).map(tutup).sort((x, y) => urutTim(x.tim) - urutTim(y.tim) || cmp(M.picKode(x.id), M.picKode(y.id)));
  r.perAkun = Object.values(akun).map(tutup).sort((x, y) => urutTim(x.tim) - urutTim(y.tim) || cmp(x.id, y.id));
  r.komponen = Object.values(komp).map(k => { k.sub = Object.values(k.sub).map(tutup).sort((x, y) => cmp(x.id, y.id)); k.sub.forEach(sb => sb.akun.sort((x, y) => cmp(x.kode, y.kode))); return tutup(k); }).sort((x, y) => cmp(x.id, y.id));
  // Berkas bertenggat: seluruh transaksi (Ops & Non Ops) tim itu, sama dengan yang tampil di Monitoring Perwab
  const berkas = d.trx.filter(t => !f.tim || t.tim === f.tim);
  r.telat = berkas.filter(isLateT); r.segera = berkas.filter(isDue);
  r.telatMaks = r.telat.reduce((m, t) => Math.max(m, -(tenggatInfo(t).sisa || 0)), 0);
  r.berkas = berkas;
  r.adaCair = !!d.sp2d.meta;
  if (REKAP_MEMO.size > 24) REKAP_MEMO.clear();
  REKAP_MEMO.set(kunci, { d, r });
  return r;
}

/** Kalimat kesimpulan dari aturan tetap (bukan AI): aturan pertama yang cocok dipakai (PRD F1). */
function kesimpulan(r) {
  const p = r.pct === null ? '0%' : fmtPct(r.pct, r.pct >= 99.95 ? 0 : 1).replace(',0%', '%'), t = targetTriwulan();
  const awal = 'Serapan ' + p;
  let isi, jelas;
  if (r.minus.length) { isi = `${r.minus.length} kode anggaran minus, perlu revisi pagu ${rpShort(r.kurangPagu)}.`; jelas = r.telat.length ? `${r.telat.length} berkas juga sudah lewat tenggat. Mulai dari yang paling lama.` : 'Belanja di kode itu sudah melewati batasnya. Usulkan tambahan pagu dari kode yang masih longgar.'; }
  else if (r.telat.length) { isi = `${r.telat.length} berkas sudah lewat tenggat.`; jelas = `Terlama ${r.telatMaks} hari kerja. Lengkapi berkasnya, lalu ajukan.`; }
  else if (t.selesai && r.pct !== null && r.pct < t.targetSelesai) return { serapan: awal, isi: `di bawah target triwulan ${t.romawiSelesai} sebesar ${t.targetSelesai}%.`, jelas: `Masih kurang ${(t.targetSelesai - r.pct).toFixed(1).replace('.', ',')} poin untuk menyamai target.`, penuh: `${awal}, di bawah target triwulan ${t.romawiSelesai} sebesar ${t.targetSelesai}%.` };
  else if (r.segera.length) { isi = `${r.segera.length} berkas jatuh tempo dalam ${pengingatHari()} hari kerja.`; jelas = 'Selesaikan sebelum tenggat agar tidak menumpuk.'; }
  else { isi = 'Tidak ada yang mendesak hari ini.'; jelas = 'Anggaran dan berkas dalam keadaan baik.'; }
  return { serapan: awal, isi, jelas, penuh: `${awal}. ${isi}` };
}

/** Empat hal yang perlu ditindaklanjuti. Angkanya selalu sama dengan jumlah baris di daftar yang dibuka (T6). */
function tindakan(r, tim) {
  const t = JSON.stringify(tim || '').replace(/"/g, "'");
  return [
    { k: 'minus', n: r.minus.length, icon: 'bi-graph-down-arrow', tone: 'tone-danger', judul: n => n + ' kode minus', sub: `Perlu tambahan pagu ${rpShort(r.kurangPagu)}`, pendek: 'Kode minus', kecil: 'kurang ' + rpShort(r.kurangPagu), fn: `App.keAnggaran('minus',${t})` },
    { k: 'telat', n: r.telat.length, icon: 'bi-alarm', tone: 'kedip', judul: n => n + ' berkas segera proses', sub: `Lewat tenggat, terlama ${r.telatMaks} hari kerja`, pendek: 'Segera proses', kecil: `terlama ${r.telatMaks} hari`, fn: `App.keBerkas('SEGERA',${t})` },
    { k: 'segera', n: r.segera.length, icon: 'bi-hourglass-split', tone: 'tone-due', judul: n => n + ' berkas jatuh tempo', sub: `Dalam ${pengingatHari()} hari kerja ke depan`, pendek: 'Jatuh tempo', kecil: `dalam ${pengingatHari()} hari`, fn: `App.keBerkas('DUE',${t})` },
    { k: 'tipis', n: r.tipis.length, icon: 'bi-battery-half', tone: 'tone-warning', judul: n => n + ' kode hampir habis', sub: `Sisa di bawah ${rpShort(Number(S.boot.settings.ambang_sisa_kuning) || 1000000)}`, pendek: 'Hampir habis', kecil: 'sisa < ' + rpShort(Number(S.boot.settings.ambang_sisa_kuning) || 1000000), fn: `App.keAnggaran('kuning',${t})` }
  ];
}
/** Dari dashboard ke daftar: selalu dengan saringan bersih. */
App.keBerkas = function (flag, tim) { S.state.pw = null; Tbl.resetPage('tblPw'); go('perwab', { flag, tim: tim || '' }); };
App.keAnggaran = function (st, tim, pic, akun) { S.state.angF = null; go('ang-berjalan', { st: st || '', tim: tim || '', pic: pic || '', akun: akun || '' }); };

/** Serapan kumulatif per bulan (persen dari pagu). */
function kumulatifBulan(r) {
  const b = Array(12).fill(0);
  r.trx.forEach(t => { const y = Number(String(t.tgl_selesai).slice(0, 4)), m = y < S.ta ? 0 : y > S.ta ? 11 : Number(String(t.tgl_selesai).slice(5, 7)) - 1; if (m >= 0) b[m] += t.nilai; });
  const kini = String(S.ta) === todayISO().slice(0, 4) ? Number(todayISO().slice(5, 7)) : S.ta < Number(todayISO().slice(0, 4)) ? 12 : 0;
  let k = 0;
  return b.map((v, i) => { k += v; return i < kini ? { rp: k, pct: r.pagu ? k / r.pagu * 100 : 0 } : null; });
}
/** Pertanggungjawaban: empat bagian yang saling lepas. */
function bagianPerwab(list) {
  const o = [{ k: 'cair', label: 'Sudah cair (SP2D)', warna: 'primary', n: 0, rp: 0 }, { k: 'spp', label: 'SPP', warna: 'teal', n: 0, rp: 0 }, { k: 'lengkap', label: 'Lengkap, belum SPP', warna: 'success', n: 0, rp: 0 }, { k: 'proses', label: 'Masih proses', warna: 'violet', n: 0, rp: 0 }];
  list.forEach(t => { const x = t.st_perwab === 'SP2D' ? o[0] : t.st_perwab === 'SPP' ? o[1] : t.st_kel === 'LENGKAP' ? o[2] : o[3]; x.n++; x.rp += t.nilai; });
  return o;
}

// ── Bentuk lama yang masih dipakai halaman anggaran & laporan ─────────
function trxAnggaran(d, f, klas) { return rekapData(d, Object.assign({}, f, { klas })).trx; }
function ringkasAnggaran(d, f, klas) { const r = rekapData(d, Object.assign({}, f, { klas })); return { pagu: r.pagu, real: r.real, sisa: r.sisa, pct: r.pct, rm: r.rm, trx: r.trx, angs: r.angs }; }
function sp2dRingkas(d, tim) {
  const r = rekapData(d, { tim });
  const kode = {}; r.angs.forEach(a => { kode[a.kode] = 1; });
  const t = { pagu: 0, lock: 0, real: 0, sisa: 0, ada: r.adaCair };
  d.sp2d.rows.forEach(x => { if (!kode[x.kode]) return; t.pagu += Number(x.pagu) || 0; t.lock += Number(x.lock) || 0; t.real += Number(x.real) || 0; t.sisa += Number(x.sisa) || 0; });
  t.pct = pctOf(t.real, t.pagu);
  return t;
}

/** Berkas yang belum punya SPP, dikelompokkan per tim: yang paling banyak lewat tenggat di atas. */
function belumSppPerTim(list) {
  const g = {};
  list.forEach(t => {
    if (t.st_perwab !== 'PROSES') return;
    const k = t.tim || '-', x = g[k] = g[k] || { tim: k, n: 0, rp: 0, telat: 0, maks: 0 }, i = tenggatInfo(t);
    x.n++; x.rp += t.nilai; if (i && i.level === 'late') { x.telat++; x.maks = Math.max(x.maks, -(i.sisa || 0)); }
  });
  return Object.values(g).sort((a, b) => b.telat - a.telat || b.rp - a.rp);
}

// ── Letak selisih SP2D ──────────────────────────────────────────────────
/** SAMA PERSIS dengan selisihSp2d di backend/Ai.gs, supaya tabel di layar dan analisis AI selalu sejalan. */
function selisihSp2d(kode, trx, tglImpor, rp) {
  const per = {}; trx.forEach(function (t) { (per[t.kode] = per[t.kode] || []).push(t); });
  const jml = function (l) { return l.reduce(function (a, t) { return a + t.nilai; }, 0); }, sama = function (a, b) { return Math.abs(a - b) < 1; };
  const l = kode.map(function (k) { return { kode: k.kode, app: k.app, sakti: k.sakti, selisih: Math.round(k.app - k.sakti) }; }).filter(function (k) { return k.selisih !== 0; });
  l.sort(function (a, b) { return Math.abs(b.selisih) - Math.abs(a.selisih) || (a.kode < b.kode ? -1 : 1); });
  l.forEach(function (k) {
    const t = per[k.kode] || [], cair = t.filter(function (x) { return x.st === 'SP2D'; }), spp = t.filter(function (x) { return x.st === 'SPP'; }), proses = t.filter(function (x) { return x.st !== 'SP2D' && x.st !== 'SPP'; });
    const lawan = l.filter(function (x) { return x !== k && sama(x.selisih, -k.selisih); })[0], butuh = Math.abs(k.selisih);
    const isi = function (jenis, teks, reg) { k.jenis = jenis; k.teks = teks; k.reg = reg || ''; };
    if (k.selisih < 0) {
      const pas = spp.concat(proses).filter(function (x) { return sama(x.nilai, butuh); });
      if (pas.length === 1) return isi('BELUM_DITANDAI', 'Berkas ' + pas[0].reg + ' nilainya sama persis dan belum ditandai SP2D', pas[0].reg);
      if (spp.length && sama(jml(spp), butuh)) return isi('BELUM_DITANDAI', spp.length + ' berkas berstatus SPP jumlahnya sama persis, kemungkinan SP2D-nya sudah terbit');
      if (lawan) return isi('TERTUKAR', 'Nilainya sama dengan selisih di ' + lawan.kode + ', kemungkinan salah kode', lawan.kode);
      if (spp.length) return isi('CEK_SPP', spp.length + ' berkas masih SPP senilai ' + rp(jml(spp)) + ', cek apakah SP2D-nya sudah terbit');
      if (proses.length) return isi('CEK_PROSES', proses.length + ' berkas masih proses senilai ' + rp(jml(proses)) + ', cek statusnya');
      return isi('BELUM_DICATAT', 'Tidak ada berkas yang cocok di aplikasi, kemungkinan belum dicatat');
    }
    const baru = cair.filter(function (x) { return tglImpor && x.tgl_sp2d && x.tgl_sp2d > tglImpor; });
    if (baru.length && sama(jml(baru), butuh)) return isi('LEBIH_BARU', baru.length + ' SP2D terbit setelah laporan SAKTI diimpor, selisihnya wajar');
    const pas = cair.filter(function (x) { return sama(x.nilai, butuh); });
    if (lawan) return isi('TERTUKAR', 'Nilainya sama dengan selisih di ' + lawan.kode + ', kemungkinan salah kode', lawan.kode);
    if (pas.length === 1) return isi('TIDAK_DI_SAKTI', 'Berkas ' + pas[0].reg + ' nilainya sama persis, cek apakah SP2D-nya benar sudah terbit', pas[0].reg);
    if (baru.length) return isi('LEBIH_BARU', baru.length + ' SP2D terbit setelah laporan SAKTI diimpor senilai ' + rp(jml(baru)) + ', sisanya perlu dicek');
    if (!k.sakti) return isi('TIDAK_DI_SAKTI', 'Belum ada realisasi di SAKTI, cek status ' + cair.length + ' berkas ini');
    return isi('CEK_NILAI', cair.length + ' berkas sudah SP2D, cek nilai bruto dan statusnya');
  });
  return l;
}
