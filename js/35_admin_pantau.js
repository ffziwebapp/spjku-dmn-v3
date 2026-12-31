/* SPJKU DMN v3.2 — Admin: Pantau Sistem, Database dan Backup, Riwayat Data. */
'use strict';

/** Server sudah versi 3.2 ke atas? (halaman ini disembunyikan pada server lama) */
function serverMin(a, b, c) { const v = String(S.serverVersion || (S.boot || {}).version || '').split('.').map(x => Number(x) || 0); return (v[0] - a || v[1] - b || (v[2] || 0) - c) >= 0; }
function server32() { return serverMin(3, 2, 0); }
function ukuran(b) { b = Number(b) || 0; const f = (x, d) => x.toFixed(d).replace('.', ','); return b >= 1073741824 ? f(b / 1073741824, 1) + ' GB' : b >= 1048576 ? f(b / 1048576, b < 10485760 ? 1 : 0) + ' MB' : fmtNum(Math.round(b / 1024)) + ' KB'; }
function juta(n) { return n >= 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + ' juta' : n >= 1e4 ? fmtNum(Math.round(n / 1000)) + ' ribu' : fmtNum(n); }
function jamTgl(t) { return t ? `${tglPendek(t)} ${String(t).slice(11, 16)}` : 'belum pernah'; }

// ═════ Pantau Sistem ═════
const PANTAU = {
  supabase: ['Database Supabase', 'bi-database'], cadangan: ['Backup', 'bi-hdd-stack'], drive: ['Google Drive', 'bi-google'], sheets: ['Google Sheets', 'bi-table'], fonnte: ['WhatsApp Fonnte', 'bi-whatsapp'],
  ai: ['Penyedia AI', 'bi-stars'], email: ['Email peringatan', 'bi-envelope'], jadwal: ['Jadwal otomatis', 'bi-alarm']
};
const PANTAU_ST = { aman: ['aman', 'Aman'], perhatian: ['kuning', 'Perlu perhatian'], bahaya: ['minus', 'Bermasalah'], gagal: ['minus', 'Tidak bisa diperiksa'], mati: ['nol', 'Tidak dipakai'] };
const KERJA_NAMA = { malam: 'Cadangan harian', harian: 'Hitung tenggat', periksa: 'Pemeriksaan pagi', mingguan: 'Backup mingguan', bulanan: 'Backup bulanan dan hari libur', hangat: 'Jaga kecepatan (5 menit)' };

PAGES['adm-pantau'] = () => withAdmin('sistem.pantau', {}, renderPantau);
function renderPantau(r) {
  S.state.pantau = r; const buka = S.state.pantauBuka = S.state.pantauBuka || {};
  const perlu = r.bagian.filter(b => ['bahaya', 'gagal', 'perhatian'].includes(b.status)), berat = perlu.some(b => b.status !== 'perhatian');
  document.getElementById('view').innerHTML = admHead('Pantau Sistem', `Kuota dan kesehatan semua layanan yang dipakai aplikasi. Diperiksa ${esc(String(r.at).slice(11, 16))} WIB`, `<button type="button" class="btn btn-outline" onclick="App.pantauUlang(this)"><i class="bi bi-arrow-clockwise" aria-hidden="true"></i> Periksa lagi</button>`) +
    `<div class="pantau-kabar ${perlu.length ? (berat ? 'bahaya' : 'perhatian') : 'aman'} mb-3" role="status"><i class="bi ${perlu.length ? 'bi-exclamation-triangle-fill' : 'bi-check-circle-fill'}" aria-hidden="true"></i><div><b>${perlu.length ? `${fmtNum(perlu.length)} hal perlu dilihat` : 'Semua layanan berjalan baik'}</b><span>${perlu.length ? esc(perlu.map(b => PANTAU[b.id][0]).join(', ')) : 'Tidak ada yang perlu dikerjakan sekarang.'}</span></div></div>
    <section class="card-x pantau">${r.bagian.map(b => pantauBaris(b, r, buka[b.id])).join('')}</section>
    <p class="cell-sub mt-3 mb-0">Versi server ${esc(r.versi)}, versi tampilan ${esc(APP_BUILD)}.${Langsung.terakhir ? ` Sinkron terakhir dari perangkat ini ${fmtNum(Langsung.terakhir)} milidetik.` : ''}</p>`;
}
/** Satu layanan satu baris: keadaannya, pemakaian dibanding batasnya, dan kalimat pentingnya. */
function pantauBaris(b, r, buka) {
  const n = PANTAU[b.id], st = PANTAU_ST[b.status] || PANTAU_ST.gagal, m = pantauUkur(b), pct = m && m.batas ? Math.min(100, m.pakai / m.batas * 100) : null;
  return `<details class="pt-baris ${b.status}" ${buka ? 'open' : ''} ontoggle="S.state.pantauBuka['${b.id}']=this.open"><summary><i class="bi ${n[1]} pt-ikon" aria-hidden="true"></i><span class="pt-nama"><b>${n[0]}</b><span>${esc(b.ket || pantauKet(b))}</span></span>
      <span class="pt-ukur">${m ? `<span class="angka">${m.teks}</span>${pct === null ? '' : `<span class="pt-bar" role="img" aria-label="Terpakai ${Math.round(pct)} persen"><i style="width:${Math.max(1.5, pct).toFixed(1)}%"></i></span>`}` : ''}</span>
      <span class="pt-st">${ikonStatus([[st[0], st[1]]])}<span>${st[1]}</span></span><i class="bi bi-chevron-down pt-panah" aria-hidden="true"></i></summary><div class="pt-isi">${b.status === 'gagal' ? `<p class="mb-0">${esc(b.ket)}</p>` : pantauRinci(b, r)}</div></details>`;
}
function pantauUkur(b) {
  if (b.status === 'gagal') return null;
  if ((b.id === 'supabase' || b.id === 'drive') && b.pakai) return { pakai: b.pakai, batas: b.batas, teks: ukuran(b.pakai) + (b.batas ? ' dari ' + ukuran(b.batas) : '') };
  if (b.id === 'sheets' && b.berkas) return { pakai: b.berkas[0].sel, batas: b.batas, teks: `${juta(b.berkas[0].sel)} dari 10 juta sel` };
  if (b.id === 'fonnte' && isFinite(b.kuota) && b.kuota !== null) return { teks: `Sisa ${fmtNum(b.kuota)} pesan` };
  if (b.id === 'ai' && b.rows) return { teks: `${fmtNum(b.hari)} kali hari ini` };
  if (b.id === 'email' && b.sisa !== undefined) return { teks: `Sisa ${fmtNum(b.sisa)} email hari ini` };
  if (b.id === 'jadwal' && b.menit !== undefined) return { pakai: b.menit, batas: b.menit_batas, teks: `${String(b.menit).replace('.', ',')} dari ${fmtNum(b.menit_batas)} menit` };
  if (b.id === 'cadangan' && b.harian) return { teks: waktuRelatif(b.harian.at) };
  return null;
}
function pantauKet(b) {
  if (b.id === 'supabase') return b.diam ? `Terakhir ada perubahan data ${b.diam.hari ? fmtNum(b.diam.hari) + ' hari lalu' : 'hari ini'}` : '';
  if (b.id === 'cadangan') return b.harian ? `${fmtNum(b.harian.trx)} transaksi, sudah dibaca ulang dan cocok` : '';
  if (b.id === 'drive') return 'Penyimpanan akun Google pemilik aplikasi';
  if (b.id === 'sheets') return S.state.pantau.mode === 'SUPABASE' ? 'Tempat salinan setiap malam' : 'Tempat data aplikasi disimpan sekarang';
  if (b.id === 'fonnte') return `${b.paket ? 'Paket ' + b.paket : 'Terhubung'}${b.habis ? ', berakhir ' + tglIndo(b.habis) : ''}`;
  if (b.id === 'ai') return `${fmtNum(b.siap)} penyedia siap, saling menggantikan`;
  if (b.id === 'email') return 'Dikirim hanya bila ada yang perlu perhatian';
  if (b.id === 'jadwal') return 'Waktu kerja otomatis hari ini';
  return '';
}
function pantauRinci(b, r) {
  const kv = (x) => `<dl class="kv pt-kv">${x.filter(y => y[1] !== '' && y[1] !== undefined && y[1] !== null).map(y => `<dt>${y[0]}</dt><dd>${y[1]}</dd>`).join('')}</dl>`, tombol = (...x) => `<div class="d-flex flex-wrap gap-2 mt-3">${x.filter(Boolean).join('')}</div>`, ke = (rute, t) => canRoute(rute) ? `<button type="button" class="btn btn-sm btn-outline" onclick="App.go('${rute}')">${t}</button>` : '', luar = (u, t) => `<a class="btn btn-sm btn-ghost" href="${attr(u)}" target="_blank" rel="noopener">${t} <i class="bi bi-box-arrow-up-right" aria-hidden="true"></i></a>`;
  if (b.id === 'supabase') {
    if (!b.diam) return `<p class="mb-0">Data masih disimpan di Google Sheets. Aplikasi bisa dipindah ke Supabase supaya lebih cepat dan riwayat datanya lengkap.</p>${tombol(ke('adm-backup', 'Buka Database dan Backup'))}`;
    const d = b.diam;
    return kv([['Perubahan data terakhir', `${esc(jamTgl(d.akhir))}${d.oleh ? ' oleh ' + esc(d.oleh) : ''}`], ['Batas diam', r.mode === 'SUPABASE' ? `${esc(tglIndo(d.beku))}. Paket gratis dibekukan bila 7 hari tidak dipakai, dan email pengingat dikirim 2 hari sebelumnya` : ''], ['Aktivitas otomatis', d.jaga ? esc(jamTgl(d.jaga)) : 'Mulai malam ini'], ['Kecepatan jawaban', `${fmtNum(b.balasan)} milidetik dari server${Langsung.terakhir ? `, ${fmtNum(Langsung.terakhir)} milidetik dari perangkat ini` : ''}`], ['Sambungan', b.koneksi_maks ? `${fmtNum(b.koneksi)} dari ${fmtNum(b.koneksi_maks)}` : '']]) +
      `<h3 class="pt-sub">Isi terbesar</h3><div class="pt-tabel">${b.tabel.map(t => `<div><span>${esc(TABEL_NAMA[t.tabel] || t.tabel)}</span><span class="angka">${fmtNum(t.baris)} baris</span><span class="angka">${ukuran(t.byte)}</span></div>`).join('')}</div>` + tombol(ke('adm-backup', 'Buka Database dan Backup'), luar('https://supabase.com/dashboard/project/' + (String(b.url).match(/\/\/([a-z0-9]+)\./) || [])[1], 'Buka Supabase'));
  }
  if (b.id === 'cadangan') return kv([['Cadangan harian', b.harian ? `${esc(jamTgl(b.harian.at))}, ${ukuran(b.harian.byte)}, ${fmtNum(b.harian.trx)} transaksi senilai ${rpText(b.harian.nilai)}` : 'Belum pernah'], ['Salinan Google Sheets', b.cermin ? `${esc(jamTgl(b.cermin.at))}, ${b.cermin.ok ? 'isinya cocok dengan Supabase' : 'bermasalah'}` : ''], ['Backup mingguan', b.mingguan ? esc(jamTgl(b.mingguan)) : 'Belum pernah']]) + tombol(ke('adm-backup', 'Buka Database dan Backup'));
  if (b.id === 'drive') return kv([['Terpakai', ukuran(b.pakai)], ['Kapasitas', b.batas ? ukuran(b.batas) : 'Tidak dibatasi'], ['Sisa', b.batas ? ukuran(b.batas - b.pakai) : '']]) + `<p class="cell-sub mb-0">Termasuk Gmail dan Google Foto milik akun yang sama.</p>` + tombol(luar('https://one.google.com/storage', 'Rincian pemakaian'));
  if (b.id === 'sheets') return `<div class="pt-tabel dua">${b.berkas.map(x => `<div><span>${esc(x.nama)}</span><span class="angka">${fmtNum(x.sel)} sel</span></div>`).join('')}</div><p class="cell-sub mt-2 mb-0">Batas 10 juta sel berlaku untuk setiap berkas Google Sheets, termasuk sel yang masih kosong.</p>`;
  if (b.id === 'fonnte') return b.status === 'mati' ? `<p class="mb-0">${esc(b.ket)} Isi di menu Notifikasi WhatsApp bila ingin mengirim pengingat.</p>${tombol(ke('adm-notif', 'Buka Notifikasi WhatsApp'))}` : kv([['Perangkat', `${esc(b.nama || '')} ${esc(b.nomor)}`], ['Sambungan', b.terhubung ? 'Terhubung' : 'Terputus'], ['Paket', esc(b.paket)], ['Berakhir', b.habis ? esc(tglIndo(b.habis)) : ''], ['Pengingat', { MATI: 'Sedang mati', SIMULASI: 'Simulasi, pesan hanya dicatat', KIRIM: 'Dikirim tiap pagi hari kerja' }[b.mode] || '']]) + tombol(ke('adm-notif', 'Buka Notifikasi WhatsApp'), luar('https://md.fonnte.com/', 'Buka Fonnte'));
  if (b.id === 'ai') return `<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th scope="col">Penyedia</th><th scope="col">Keadaan</th><th scope="col" class="r">Hari ini</th><th scope="col" class="r">7 hari</th><th scope="col" class="r">Gagal</th></tr></thead><tbody>${b.rows.map(x => `<tr><td><b>${esc(x.nama)}</b><div class="cell-sub mono">${esc(x.model)}</div></td><td>${!x.kunci ? badge('neutral', 'Belum ada kunci') : !x.aktif ? badge('neutral', 'Dimatikan') : x.akhir === 'KUOTA' ? badge('warning', 'Jatah habis') : x.akhir && x.akhir !== 'OK' ? badge('warning', 'Terakhir gagal') : badge('success', 'Siap')}</td><td class="r">${fmtNum(x.hari)}</td><td class="r">${fmtNum(x.minggu)}</td><td class="r">${fmtNum(x.gagal)}</td></tr>`).join('')}</tbody></table></div>
      <p class="cell-sub mt-2 mb-0">Sisa jatah resmi tidak dibagikan oleh penyedianya, jadi yang tampil adalah pemakaian dari aplikasi ini. Batas per orang ${fmtNum(b.batas_orang)} kali sehari.</p>${tombol(ke('adm-ai', 'Buka Penyedia AI'))}`;
  if (b.id === 'email') return `<form onsubmit="App.pantauEmail(event)"><div class="form-switch mb-3"><input class="form-check-input" type="checkbox" role="switch" id="peOn" ${r.email.aktif ? 'checked' : ''}><label class="form-check-label" for="peOn">Kirim email bila ada yang perlu perhatian</label></div>
      <label class="form-label" for="peKe">Penerima, pisahkan dengan koma</label><input class="form-control" id="peKe" value="${attr(r.email.alamat || '')}" placeholder="${attr(b.tujuan || '')}" autocomplete="off"><p class="cell-sub mt-1">Kosong berarti ke pemilik aplikasi, ${esc(b.tujuan)}.${b.akhir ? ` Email terakhir ${esc(jamTgl(b.akhir.at))}: ${esc(b.akhir.subjek)}.` : ''}</p>
      <div class="d-flex flex-wrap gap-2"><button type="submit" class="btn btn-sm btn-primary">Simpan</button><button type="button" class="btn btn-sm btn-outline" onclick="App.pantauEmailUji(this)">Kirim email uji</button></div></form>`;
  if (b.id === 'jadwal') return `<div class="pt-tabel tiga">${b.kerja.map(k => `<div><span>${KERJA_NAMA[k.nama] || k.nama}</span><span>${k.at ? esc(jamTgl(k.at)) : 'Belum pernah jalan'}</span><span>${k.at ? (k.ok ? badge('success', (k.ms / 1000).toFixed(k.ms < 10000 ? 1 : 0).replace('.', ',') + ' detik') : badge('danger', 'Gagal', { title: k.ket })) : ''}</span>${k.at && !k.ok ? `<p class="cell-sub mb-0">${esc(k.ket)}</p>` : ''}</div>`).join('')}</div>
      ${b.kurang.length ? `<p class="mt-2 mb-0">Belum terpasang: ${esc(b.kurang.join(', '))}.</p>` : ''}${tombol('<button type="button" class="btn btn-sm btn-outline" onclick="App.pantauJadwal(this)">Pasang ulang jadwal</button>')}`;
  return '';
}
App.pantauUlang = async function (b) {
  if (b) { b.disabled = true; b.innerHTML = '<span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Memeriksa…'; }
  try { const r = await api('sistem.pantau', {}, { silent: true, timeout: 120000 }); AdmCache.set(AdmCache.key('sistem.pantau', {}), r); if (S.route === 'adm-pantau') { renderPantau(r); umumkan('Pemeriksaan selesai'); } }
  catch (e) { toast('danger', 'Belum bisa diperiksa', e.message); if (S.route === 'adm-pantau') renderPantau(S.state.pantau); }
};
App.pantauEmail = async function (e) {
  e.preventDefault(); const on = document.getElementById('peOn').checked, ke = document.getElementById('peKe').value.trim();
  try { await api('adm.settings.save', { settings: { email_aktif: on ? 'Y' : 'N', email_pengingat: ke } }, { silent: true }); toast('success', 'Pengaturan email disimpan'); App.pantauUlang(); } catch (x) { toast('danger', 'Belum tersimpan', x.message); }
};
App.pantauEmailUji = async function (b) { b.disabled = true; try { const r = await api('sistem.emailUji', {}, { silent: true }); toast('success', 'Email uji dikirim', 'Ke ' + r.tujuan + '. Periksa juga folder spam.'); } catch (e) { toast('danger', 'Email belum terkirim', e.message); } b.disabled = false; };
App.pantauJadwal = async function (b) { b.disabled = true; try { await api('adm.system.triggers', {}, { silent: true, timeout: 120000 }); toast('success', 'Jadwal otomatis terpasang'); App.pantauUlang(); } catch (e) { b.disabled = false; toast('danger', 'Belum terpasang', e.message); } };

// ═════ Database dan Backup ═════
const TABEL_NAMA = { TRANSAKSI: 'Transaksi', ANGGARAN: 'Kode anggaran', PEMETAAN: 'Pemetaan Tim/PIC', BATCH: 'Pengajuan', BATCH_ITEM: 'Isi pengajuan', USULAN_REVISI: 'Usulan revisi', USULAN_REVISI_ITEM: 'Isi usulan revisi', PAGU_HISTORI: 'Riwayat pagu', SP2D_IMPOR: 'Impor SAKTI', SP2D_REALISASI: 'Realisasi SAKTI', LOG: 'Log aktivitas', COUNTER: 'Nomor seri',
  USERS: 'Pengguna', ROLES: 'Peran', PERMISSIONS: 'Hak akses', TIM: 'Tim', PIC: 'PIC', JENIS_PENGELUARAN: 'Jenis pengeluaran', DOKUMEN: 'Dokumen', MATRIKS_KELENGKAPAN: 'Syarat kelengkapan', METODE_PERWAB: 'Metode perwab', TEMPLATE: 'Template uraian', HARI_LIBUR: 'Hari libur', SETTINGS: 'Pengaturan', TAHUN_ANGGARAN: 'Tahun anggaran', ASET: 'Logo', KONTAK_WA: 'Kontak WhatsApp', NOTIF_ANTREAN: 'Antrean WhatsApp', AI_LOG: 'Pemakaian AI', PENYEDIA_AI: 'Penyedia AI', RIWAYAT_DATA: 'Riwayat perubahan' };
const DB_TAB = [['backup', 'Backup'], ['simpan', 'Tempat penyimpanan']];
PAGES['adm-backup'] = (p) => {
  if (!server32()) return withAdmin('adm.backup.list', {}, renderBackup);
  const st = S.state.dbh = S.state.dbh || { tab: 'backup' }; if (p && p.tab) { st.tab = p.tab; S.params = {}; }
  if (st.tab === 'simpan' && !isSA()) st.tab = 'backup';
  return st.tab === 'simpan' ? withAdmin('db.info', {}, renderSimpan) : withAdmin('db.harianList', {}, renderHarian);
};
App.dbTab = function (t) { S.state.dbh.tab = t; S.admShown = ''; PAGES['adm-backup'](); const b = document.querySelector(`[data-fk="db-${t}"]`); if (b) b.focus(); };
function dbKepala(aksi) { return admHead('Database dan Backup', 'Tempat data disimpan, cadangannya, dan cara memulihkannya', aksi || '') + (isSA() ? `<nav class="subtabs" aria-label="Bagian database">${DB_TAB.map(t => `<button type="button" class="subtab ${S.state.dbh.tab === t[0] ? 'active' : ''}" ${S.state.dbh.tab === t[0] ? 'aria-current="true"' : ''} data-fk="db-${t[0]}" onclick="App.dbTab('${t[0]}')">${t[1]}</button>`).join('')}</nav>` : ''); }
function hNama(n) { const m = String(n).match(/(\d{4}-\d{2}-\d{2}) (\d{2})\.(\d{2})(?: \((.+)\))?/); return m ? { t: `${tglIndo(m[1])}, ${m[2]}.${m[3]}`, k: m[4] || '' } : { t: n, k: '' }; }

function renderHarian(r) {
  S.state.harian = r; const a = r.akhir;
  document.getElementById('view').innerHTML = dbKepala(`<button type="button" class="btn btn-primary" onclick="App.harianBuat(this)">Buat cadangan sekarang</button>`) + `
    <section class="card-x mb-3"><div class="card-h"><div><h2 class="judul-kartu mb-0">Cadangan harian</h2><p class="cell-sub mb-0">Dibuat tiap malam, berisi semua data, dan langsung dibaca ulang untuk memastikan tidak rusak. Disimpan 30 hari terakhir.${a ? ` Terakhir ${esc(waktuRelatif(a.at))}.` : ''}</p></div></div><div id="tblHr"></div></section>
    <section class="card-x mb-3"><div class="card-h"><div class="flex-grow-1"><h2 class="judul-kartu mb-0">Backup Google Sheets</h2><p class="cell-sub mb-0">Salinan yang bisa dibuka langsung di Google Sheets. Otomatis tiap Minggu (8 terakhir) dan tiap awal bulan (12 terakhir).</p></div><button type="button" class="btn btn-sm btn-outline" onclick="App.bkRun(this)">Buat backup</button></div><div id="tblBk">${skeleton('table')}</div></section>
    <div class="card-x pad border-danger-soft"><div class="d-flex gap-3 align-items-start flex-wrap"><div class="flex-grow-1 min-w-0"><h2 class="judul-kartu text-danger mb-1">Kosongkan data TA ${S.ta}</h2><p class="small text-muted mb-0">Menghapus transaksi, dan bila dipilih juga kode anggaran. Backup dibuat lebih dulu, log tetap ada.</p></div><button type="button" class="btn btn-danger" onclick="App.bkReset()">Kosongkan…</button></div></div>`;
  Tbl.render('tblHr', { rows: r.rows.map(x => Object.assign({ _w: hNama(x.nama) }, x)), pageSize: 7, emptyText: 'Belum ada cadangan harian', emptySub: 'Cadangan pertama dibuat nanti malam, atau buat sekarang.', cols: [
    { key: 'nama', label: 'Dibuat', render: x => `<b class="small">${esc(x._w.t)}</b>${x._w.k ? `<div class="cell-sub">${esc(x._w.k.replace(/^./, c => c.toUpperCase()))}</div>` : ''}` },
    { key: 'trx', label: 'Transaksi', cls: 'r', num: true, render: x => x.trx === undefined ? '' : `${fmtNum(x.trx)}<div class="cell-sub">${rpShort(x.nilai)}</div>` },
    { key: 'byte', label: 'Ukuran', cls: 'r', render: x => ukuran(x.byte) },
    { key: '_a', label: '', noSort: true, render: x => isSA() ? `<div class="d-flex gap-2 justify-content-end">${iconBtn('bi-download', 'Unduh cadangan', `App.harianUnduh('${x.id}')`)}<button type="button" class="btn btn-sm btn-outline" onclick="App.harianBuka('${x.id}')">Pulihkan…</button></div>` : '' }] });
  api('adm.backup.list', {}, { silent: true }).then(l => { if (S.route === 'adm-backup' && document.getElementById('tblBk')) tabelBackup(l); }, e => { const t = document.getElementById('tblBk'); if (t) t.innerHTML = `<div class="p-3 small text-danger">${esc(e.message)}</div>`; });
}
App.harianBuat = async function (b) {
  b.disabled = true; b.innerHTML = '<span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Membuat dan memeriksa…';
  try { const r = await api('db.harianBuat', {}, { silent: true, timeout: 360000 }); AdmCache.set(AdmCache.key('db.harianList', {}), r); toast('success', 'Cadangan jadi dan sudah diperiksa', `${fmtNum(r.akhir.trx)} transaksi, ${rpText(r.akhir.nilai)}`); if (S.route === 'adm-backup') renderHarian(r); }
  catch (e) { toast('danger', 'Cadangan belum jadi', e.message); if (S.route === 'adm-backup') renderHarian(S.state.harian); }
};
App.harianUnduh = async function (id) { const r = await apiT('db.harianUnduh', { id }, { timeout: 360000 }); downloadB64(r.name, r.b64, r.mime); toast('success', 'Cadangan diunduh', 'Isinya memuat data pengguna. Simpan di tempat yang aman.'); };
/** Bandingkan dulu isi cadangan dengan data sekarang, baru pilih mau memulihkan semuanya atau sebagian. */
App.harianBuka = async function (id) {
  const m = modal({ title: 'Pulihkan dari cadangan', icon: 'bi-arrow-counterclockwise', size: 'lg', body: '<div class="sk sk-line"></div>'.repeat(5), buttons: [{ label: 'Batal', close: true }, { label: 'Pulihkan', cls: 'btn-danger', icon: 'bi-arrow-counterclockwise', onClick: async (c) => {
    const p = [...c.el.querySelectorAll('[data-hp]:checked')].map(x => x.value), semua = p.length === c.el.querySelectorAll('[data-hp]').length;
    if (!p.length) { toast('warning', 'Pilih data yang dipulihkan'); return; }
    if (c.el.querySelector('#hpK').value.trim().toUpperCase() !== 'PULIHKAN') { const i = c.el.querySelector('#hpK'); i.classList.add('is-invalid'); i.focus(); return; }
    const b = c.el.querySelector('.modal-footer .btn-danger'); b.disabled = true; b.innerHTML = '<span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Memulihkan…';
    try { const r = await api('db.harianPulihkan', { id, tabel: semua ? [] : p, konfirmasi: 'RESTORE' }, { silent: true, timeout: 360000 }); c.hide(); toast('success', 'Data dipulihkan', `${fmtNum(r.tabel)} jenis data. Keadaan sebelumnya ikut dicadangkan.`); Sync.run({ segar: true }); AdmCache.clear(); rerender(); }
    catch (e) { b.disabled = false; b.textContent = 'Pulihkan'; toast('danger', 'Belum bisa dipulihkan', e.message); }
  } }] }), isi = m.el.querySelector('.modal-body');
  try {
    const r = await api('db.harianIsi', { id }, { silent: true, timeout: 120000 }), baris = r.rows.filter(x => !/:LOG$/.test(x.kunci) && x.kini !== null), w = hNama(r.nama), nm = (k) => { const [d, t] = k.split(':'); return (TABEL_NAMA[t] || t) + (d === 'M' ? '' : ' TA ' + d.slice(1)); };
    isi.innerHTML = `<p>Cadangan <b>${esc(w.t)}</b>, ${fmtNum(r.hitung.trx)} transaksi senilai ${rpText(r.hitung.nilai)}. Data yang dicentang <b>diganti seluruhnya</b> dengan isi cadangan ini. Keadaan sekarang dicadangkan lebih dulu, dan log aktivitas tidak pernah ditimpa.</p>
      <div class="d-flex gap-2 mb-2"><button type="button" class="btn btn-sm btn-ghost" onclick="App.hpSemua(this,true)">Pilih semua</button><button type="button" class="btn btn-sm btn-ghost" onclick="App.hpSemua(this,false)">Kosongkan pilihan</button></div>
      <div class="hp-daftar">${baris.map(x => `<label><input type="checkbox" class="form-check-input" data-hp value="${attr(x.kunci)}"><span>${esc(nm(x.kunci))}</span><span class="angka">${fmtNum(x.jumlah)} baris</span><span class="cell-sub angka">${x.jumlah === x.kini ? 'sekarang sama' : `sekarang ${fmtNum(x.kini)}`}</span></label>`).join('')}</div>
      <label class="form-label mt-3" for="hpK">Ketik <b class="mono">PULIHKAN</b> untuk melanjutkan</label><input class="form-control" id="hpK" autocomplete="off">`;
  } catch (e) { isi.innerHTML = emptyState('bi-exclamation-triangle', 'Cadangan belum bisa dibaca', e.message); }
};
App.hpSemua = function (b, on) { b.closest('.modal-body').querySelectorAll('[data-hp]').forEach(x => { x.checked = on; }); };

// ── Tempat penyimpanan ────────────────────────────────────────────────
function renderSimpan(i) {
  S.state.dbi = i; const sb = i.mode === 'SUPABASE', langkah = sb ? 0 : i.tersambung ? 3 : 1;
  const kini = `<section class="card-x pad mb-3 simpan-kini"><i class="bi ${sb ? 'bi-lightning-charge' : 'bi-table'}" aria-hidden="true"></i><div class="flex-grow-1 min-w-0"><h2 class="judul-kartu mb-1">Data disimpan di ${sb ? 'Supabase' : 'Google Sheets'}</h2><p class="mb-0">${sb ? `Sejak ${esc(tglIndo(i.sejak))}. Tampilan membaca langsung dari Supabase, dan setiap malam seluruh isinya disalin ke Google Sheets.` : i.tersambung ? 'Proyek Supabase sudah tersambung, tetapi belum dipakai.' : 'Bisa dipindah ke Supabase supaya lebih cepat, tahan data besar, dan riwayat perubahannya lengkap. Bisa dikembalikan kapan saja.'}</p></div></section>`;
  const berjalan = i.berjalan ? `<div class="alert-x warning mb-3"><div class="ai"><i class="bi bi-hourglass-split" aria-hidden="true"></i></div><div class="flex-grow-1"><b>Proses pindah belum selesai</b><div class="small">Dimulai oleh ${esc(i.berjalan.oleh)}. Selama itu tidak ada yang bisa menyimpan data.</div></div><button type="button" class="btn btn-sm btn-outline" onclick="App.dbBatal()">Batalkan proses</button></div>` : '';
  const pindah = `<section class="card-x pad mb-3"><h2 class="judul-kartu mb-3">Pindah ke Supabase</h2><ol class="langkah-db">
      <li class="${langkah > 1 ? 'beres' : 'kini'}"><div><h3>Siapkan proyek Supabase</h3><p>Buat proyek baru di <a href="https://supabase.com/dashboard/new" target="_blank" rel="noopener">supabase.com</a>, pilih wilayah Singapore. Buka SQL Editor, tempel seluruh isi berkas <span class="mono">SETUP_SUPABASE.sql</span> dari paket, lalu tekan Run sampai muncul tulisan "SETUP SELESAI".</p></div></li>
      <li class="${langkah > 1 ? 'beres' : 'kini'}"><div><h3>Sambungkan</h3>${i.tersambung ? `<p>Tersambung ke <span class="mono">${esc(i.url.replace('https://', ''))}</span>. <button type="button" class="btn btn-xs btn-ghost" onclick="App.dbUbahSambungan()">Ganti proyek</button></p>` : ''}<form id="dbSam" class="${i.tersambung ? 'd-none' : ''}" onsubmit="App.dbSambung(event)">
        <label class="form-label" for="dbUrl">Project URL</label><input class="form-control mono mb-1" id="dbUrl" placeholder="https://abcdefghijklmnopqrst.supabase.co" value="${attr(i.url)}" autocomplete="off" spellcheck="false"><p class="cell-sub">Di Supabase: tombol Connect di bagian atas, atau Integrations, Data API.</p>
        <label class="form-label" for="dbKunci">Publishable key</label><input class="form-control mono mb-1" id="dbKunci" placeholder="sb_publishable_…" autocomplete="off" spellcheck="false"><p class="cell-sub">Di Supabase: Settings, API Keys. Ini kunci yang memang boleh terlihat. Jangan pakai Secret key.</p>
        <div class="alasan-ragu d-none" id="dbSalah" role="alert"></div><button type="submit" class="btn btn-primary" id="dbSamB">Sambungkan</button></form></div></li>
      <li class="${langkah === 3 ? 'kini' : ''}"><div><h3>Salin, cocokkan, dan nyalakan</h3><p>Semua data disalin lalu dibandingkan huruf demi huruf. Bila ada satu saja yang berbeda, aplikasi tetap memakai Google Sheets. Biasanya 2 sampai 5 menit, dan selama itu orang lain belum bisa menyimpan.</p><button type="button" class="btn btn-primary" ${i.tersambung ? '' : 'disabled'} onclick="App.dbPindah('SUPABASE')">Mulai pindah</button></div></li></ol></section>`;
  const balik = `<section class="card-x pad mb-3"><h2 class="judul-kartu mb-1">Kembali ke Google Sheets</h2><p>Seluruh data di Supabase disalin ke Google Sheets, dicocokkan, lalu aplikasi memakai Google Sheets lagi. Tidak ada yang hilang, dan bisa dipindah lagi ke Supabase kapan saja.</p><button type="button" class="btn btn-outline" onclick="App.dbPindah('SHEETS')">Kembali ke Google Sheets</button></section>
    <section class="card-x pad"><h2 class="judul-kartu mb-1">Bila Supabase tidak bisa dibuka sama sekali</h2><p>Aplikasi bisa langsung memakai salinan Google Sheets terakhir${i.cermin ? ` (${esc(jamTgl(i.cermin.at))})` : ''}. Perubahan sesudah jam itu tidak ikut, jadi pakai hanya saat darurat.</p><button type="button" class="btn btn-danger" onclick="App.dbDarurat()">Pakai salinan terakhir…</button></section>`;
  document.getElementById('view').innerHTML = dbKepala() + kini + berjalan + (sb ? balik : pindah);
}
function dbTerima(i) { AdmCache.set(AdmCache.key('db.info', {}), i); if (S.route === 'adm-backup' && S.state.dbh.tab === 'simpan') renderSimpan(i); }
App.dbUbahSambungan = function () { const f = document.getElementById('dbSam'); f.classList.toggle('d-none'); if (!f.classList.contains('d-none')) document.getElementById('dbUrl').focus(); };
App.dbSambung = async function (e) {
  e.preventDefault(); const b = document.getElementById('dbSamB'), s = document.getElementById('dbSalah'), url = document.getElementById('dbUrl').value.trim(), kunci = document.getElementById('dbKunci').value.trim();
  b.disabled = true; b.innerHTML = '<span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Menyambungkan…'; s.classList.add('d-none');
  try { const i = await api('db.sambung', { url, kunci }, { silent: true, timeout: 120000 }); toast('success', 'Supabase tersambung', `${fmtNum(i.cek.tabel)} tabel siap diisi.`); dbTerima(i); }
  catch (x) { s.innerHTML = `<i class="bi bi-exclamation-circle" aria-hidden="true"></i><span>${esc(x.message)}</span>`; s.classList.remove('d-none'); b.disabled = false; b.textContent = 'Sambungkan'; }
};
App.dbBatal = async function () { if (!(await confirmDialog({ title: 'Batalkan proses pindah?', message: 'Aplikasi tetap memakai tempat penyimpanan yang sekarang. Tidak ada data yang berubah.', confirmText: 'Batalkan proses' }))) return; dbTerima(await apiT('db.batal', {})); toast('success', 'Proses dibatalkan'); };
/** Salin satu per satu sambil menampilkan kemajuannya. Terputus di tengah: tabel itu diulang, tidak pernah dobel. */
App.dbPindah = async function (arah) {
  const ke = arah === 'SUPABASE' ? 'Supabase' : 'Google Sheets';
  if (!(await confirmDialog({ title: 'Pindah ke ' + ke + ' sekarang?', html: `Pilih waktu saat tidak ada yang sedang menginput. Selama proses, orang lain masih bisa melihat data tetapi belum bisa menyimpan.${arah === 'SUPABASE' ? ' Backup lengkap dibuat lebih dulu.' : ''}`, confirmText: 'Mulai' }))) return;
  const m = modal({ title: 'Memindahkan ke ' + ke, icon: 'bi-database', static: true, body: `<div class="pindah-maju"><div class="d-flex justify-content-between"><b id="dpT">Menyiapkan…</b><span class="angka" id="dpP">0%</span></div><div class="pt-bar besar"><i id="dpB" style="width:0"></i></div><p class="cell-sub mb-0" id="dpK">Jangan tutup halaman ini.</p></div>`, buttons: [] });
  const g = (id) => m.el.querySelector('#' + id), maju = (t, x, k) => { g('dpT').textContent = t; g('dpP').textContent = Math.round(x) + '%'; g('dpB').style.width = x + '%'; if (k !== undefined) g('dpK').textContent = k; };
  const panggil = async (a, p, n) => { for (let i = 0; ; i++) { try { return await api(a, p, { silent: true, timeout: 350000 }); } catch (e) { if (i >= n || !/NETWORK|TIMEOUT|BAD_RESPONSE|DB_PUTUS|BUSY/.test(e.code)) throw e; await new Promise(r => setTimeout(r, 2000 * (i + 1))); } } };
  let trx = 0, nilai = 0, baris = 0;
  try {
    maju(arah === 'SUPABASE' ? 'Membuat backup…' : 'Menyiapkan…', 3); const mulai = await panggil('db.mulai', { arah }, 0), n = mulai.tabel.length;
    for (let i = 0; i < n; i++) { const t = mulai.tabel[i]; maju(`${TABEL_NAMA[t.tabel] || t.tabel}${t.db === 'M' ? '' : ' TA ' + t.db}`, 8 + i / n * 86, `${i} dari ${n} selesai, ${fmtNum(baris)} baris sudah cocok`); const r = await panggil('db.salin', { arah, db: t.db, tabel: t.tabel }, 2); baris += r.jumlah; if (r.trx) { trx += r.trx; nilai += r.nilai; } }
    maju('Menyalakan…', 96, `${n} dari ${n} selesai, ${fmtNum(baris)} baris sudah cocok`); const info = await panggil('db.nyalakan', { arah }, 0);
    maju('Selesai', 100); m.hide(); AdmCache.clear(); Langsung.jeda = 0; dbTerima(info); await Sync.run({ segar: true }); Sync.later(1500);
    modal({ title: 'Sudah memakai ' + ke, icon: 'bi-check-circle', body: `<p class="mb-0">${fmtNum(baris)} baris dari ${n} jenis data disalin dan semuanya cocok.${trx ? ` Termasuk ${fmtNum(trx)} transaksi senilai ${rpText(nilai)}.` : ''}${arah === 'SUPABASE' ? ' Backup sebelum pindah tersimpan di daftar Backup Google Sheets.' : ''}</p>`, buttons: [{ label: 'Selesai', cls: 'btn-primary', close: true }] });
  } catch (e) {
    let info = null; try { info = await api('db.batal', {}, { silent: true }); } catch (x) { /* kedaluwarsa sendiri 20 menit */ }
    m.hide(); if (info) dbTerima(info); modal({ title: 'Belum jadi dipindah', icon: 'bi-exclamation-triangle', body: `<p>${esc(e.message)}</p><p class="mb-0">Aplikasi tetap memakai ${arah === 'SUPABASE' ? 'Google Sheets' : 'Supabase'} dan tidak ada data yang berubah. Proses ini aman diulang.</p>`, buttons: [{ label: 'Tutup', cls: 'btn-primary', close: true }] });
  }
};
App.dbDarurat = async function () {
  const i = S.state.dbi; if (!(await confirmDialog({ title: 'Pakai salinan terakhir?', html: `Hanya untuk keadaan darurat. Perubahan setelah <b>${esc(i.cermin ? jamTgl(i.cermin.at) : 'salinan terakhir')}</b> tidak ikut.`, danger: true, typeToConfirm: 'DARURAT', confirmText: 'Pakai salinan' }))) return;
  dbTerima(await apiT('db.darurat', { konfirmasi: 'DARURAT' }, { timeout: 120000, errTitle: 'Belum bisa' })); AdmCache.clear(); toast('success', 'Aplikasi memakai Google Sheets'); Sync.run({ segar: true });
};

// ═════ Riwayat Data ═════
const RW_AKSI = { TAMBAH: ['success', 'Ditambah'], UBAH: ['info', 'Diubah'], HAPUS: ['danger', 'Dihapus'], 'GANTI ISI': ['warning', 'Diganti seluruhnya'] };
const RW_LABEL = { tim_id: 'Tim', pic_id: 'PIC', pagu_awal: 'Pagu awal', pagu_definitif: 'Pagu definitif', pagu_usulan: 'Pagu usulan', dihapus: 'Dihapus', terkunci: 'Terkunci', status_perwab: 'Status perwab', status_kelengkapan: 'Status kelengkapan', metode_perwab: 'Metode perwab', label_batch: 'Pengajuan', aktif: 'Aktif', value: 'Isi pengaturan', jumlah_baris: 'Jumlah baris', flag_sla: 'Tanda tenggat', deadline_kelengkapan: 'Batas kelengkapan', deadline_pengajuan: 'Batas pengajuan', tgl_lengkap: 'Tanggal lengkap', no_wa: 'Nomor WhatsApp', nama: 'Nama', kode: 'Kode', alasan_hapus: 'Alasan hapus', siap_diajukan_at: 'Siap diajukan', updated_at: 'Waktu ubah' };
const RW_SEPI = { nilai_bersih: 1, tim_kode_snapshot: 1, updated_at: 1, updated_by: 1, versi: 1, ubah_ke: 1, batch_id: 1, pic_keuangan_id: 1, ai_info: 1 };
function rwLabel(k) { return FIELD_LABEL[k] || RW_LABEL[k] || (/^dok_/.test(k) ? 'Berkas ' + (((S.boot.dokumen || []).find(d => 'dok_' + d.kode === k) || {}).nama || k.slice(4)) : k.replace(/_/g, ' ').replace(/^./, c => c.toUpperCase())); }
function rwNilai(k, v) {
  if (v === null || v === undefined || v === '') return 'kosong';
  if (v === true) return 'Ya'; if (v === false) return 'Tidak';
  if (k === 'tim_id') return M.timKode(v) || v; if (k === 'pic_id') return M.picKode(v) || v;
  if (/^(nilai|nilai_bersih|pagu_|pph|ppn|total_)/.test(k)) return rpText(Number(v) || 0);
  if (/^\d{4}-\d{2}-\d{2}/.test(v)) return String(v).length > 10 ? jamTgl(v) : tglPendek(v);
  const t = typeof v === 'object' ? JSON.stringify(v) : String(v); return t.length > 160 ? t.slice(0, 160) + '…' : t;
}
PAGES['adm-riwayat'] = (p) => {
  const st = S.state.rw = S.state.rw || { tabel: 'TRANSAKSI', aksi: '', oleh: '', dari: '', sampai: '', q: '' }; if (p && p.q) { Object.assign(st, { q: p.q, tabel: 'TRANSAKSI', aksi: '', oleh: '', dari: '', sampai: '' }); S.params = {}; }
  document.getElementById('view').innerHTML = admHead('Riwayat Data', 'Setiap perubahan: siapa, kapan, dan dari berapa menjadi berapa') + `
    <form class="card-x mb-3 no-print" onsubmit="event.preventDefault();App.rwMuat()"><div class="filter-bar"><div class="f-item wide"><label for="rwQ">Cari</label><input type="search" id="rwQ" class="form-control" value="${attr(st.q)}" placeholder="No. Register, uraian, atau nilai lama"></div>
      <div class="f-item"><label for="rwT">Data</label><select id="rwT" class="form-select">${selectOpts(['TRANSAKSI', 'ANGGARAN', 'PEMETAAN', 'BATCH', 'USULAN_REVISI', 'USERS', 'PERMISSIONS', 'SETTINGS', 'TIM', 'PIC', 'HARI_LIBUR', 'KONTAK_WA'].map(k => ({ value: k, label: TABEL_NAMA[k] })), st.tabel, { empty: 'Semua data' })}</select></div>
      <div class="f-item narrow"><label for="rwA">Perubahan</label><select id="rwA" class="form-select">${selectOpts(['TAMBAH', 'UBAH', 'HAPUS'].map(k => ({ value: k, label: RW_AKSI[k][1] })), st.aksi, { empty: 'Semua' })}</select></div>
      <div class="f-item narrow"><label for="rwO">Oleh</label><select id="rwO" class="form-select">${selectOpts((S.users || []).map(u => ({ value: u.username, label: u.nama })).concat([{ value: 'sistem', label: 'Otomatis oleh aplikasi' }, { value: 'langsung di Supabase', label: 'Langsung di Supabase' }]), st.oleh, { empty: 'Siapa saja' })}</select></div>
      <div class="f-item narrow"><label for="rwD">Dari</label><input type="date" id="rwD" class="form-control" value="${attr(st.dari)}"></div><div class="f-item narrow"><label for="rwS">Sampai</label><input type="date" id="rwS" class="form-control" value="${attr(st.sampai)}"></div>
      <button type="submit" class="btn btn-primary align-self-end">Tampilkan</button></div></form><section class="card-x" id="rwIsi" aria-live="polite">${skeleton('table')}</section>`;
  App.rwMuat();
};
App.rwMuat = async function (lanjut) {
  const st = S.state.rw, v = (id) => (document.getElementById(id) || {}).value || '', el = document.getElementById('rwIsi');
  if (!lanjut) Object.assign(st, { q: v('rwQ').trim(), tabel: v('rwT'), aksi: v('rwA'), oleh: v('rwO'), dari: v('rwD'), sampai: v('rwS'), rows: [] });
  try {
    const r = await api('riwayat.list', { q: st.q, tabel: st.tabel, aksi: st.aksi, oleh: st.oleh, dari: st.dari, sampai: st.sampai, sebelum_no: lanjut ? st.rows[st.rows.length - 1].no : '', batas: 60 }, { silent: true, timeout: 120000 });
    if (S.route !== 'adm-riwayat' || !el.isConnected) return;
    st.rows = (lanjut ? st.rows : []).concat(r.rows); st.sumber = r.sumber; st.lagi = r.sumber === 'SUPABASE' && r.rows.length === 60; rwGambar();
  } catch (e) { if (el.isConnected) el.innerHTML = emptyState('bi-exclamation-triangle', 'Riwayat belum bisa dimuat', e.message); }
};
function rwIsian(r) { const k = [...new Set(Object.keys(r.sebelum || {}).concat(Object.keys(r.sesudah || {})))].filter(x => !RW_SEPI[x]); return k; }
function rwGambar() {
  const st = S.state.rw, el = document.getElementById('rwIsi'); let hari = '';
  el.innerHTML = (st.sumber === 'SHEETS' ? `<p class="rw-catatan">Selama data disimpan di Google Sheets, riwayat diambil dari log aktivitas. Setelah pindah ke Supabase, setiap perubahan tercatat lengkap dan bisa dikembalikan satu per satu.</p>` : '') + (st.rows.length ? `<ol class="rw">${st.rows.map((r, i) => {
    const h = String(r.waktu).slice(0, 10), kepala = h !== hari ? `<li class="rw-hari"><h2>${esc(tglIndo(h))}</h2></li>` : ''; hari = h; const a = RW_AKSI[r.aksi] || ['neutral', logAksi(r.aksi)], k = r.aksi === 'HAPUS' ? [] : rwIsian(r), orang = (S.users || []).find(u => u.username === r.oleh);
    return kepala + `<li><button type="button" onclick="App.rwBuka(${i})"><time>${esc(String(r.waktu).slice(11, 16))}</time><span class="rw-isi"><span class="rw-judul"><b>${esc(r.judul || r.kunci || TABEL_NAMA[r.tabel] || r.tabel)}</b>${badge(a[0], a[1], { icon: { TAMBAH: 'bi-plus-lg', UBAH: 'bi-pencil', HAPUS: 'bi-trash' }[r.aksi] || 'bi-clock-history' })}<span class="cell-sub">${esc(TABEL_NAMA[r.tabel] || r.tabel)}${r.ket ? ', ' + esc(String(r.ket).slice(0, 90)) : ''}</span></span>
      ${k.length ? `<span class="rw-ubah">${k.slice(0, 3).map(x => `<span>${esc(rwLabel(x))}: <s>${esc(rwNilai(x, (r.sebelum || {})[x]).slice(0, 60))}</s> <i class="bi bi-arrow-right" aria-label="menjadi"></i> ${esc(rwNilai(x, (r.sesudah || {})[x]).slice(0, 60))}</span>`).join('')}${k.length > 3 ? `<span class="cell-sub">dan ${k.length - 3} isian lain</span>` : ''}</span>` : ''}</span><span class="rw-oleh">${esc(orang ? orang.nama : r.oleh === 'sistem' ? 'Otomatis' : r.oleh || '-')}</span></button></li>`;
  }).join('')}</ol>${st.lagi ? '<div class="p-3 text-center"><button type="button" class="btn btn-outline" onclick="this.disabled=true;App.rwMuat(true)">Tampilkan yang lebih lama</button></div>' : ''}` : emptyState('bi-clock-history', 'Tidak ada perubahan yang cocok', 'Ubah saringannya, atau kosongkan tanggalnya.'));
}
const RW_BISA = ['TRANSAKSI', 'ANGGARAN', 'PEMETAAN', 'TIM', 'PIC', 'SETTINGS', 'TEMPLATE', 'HARI_LIBUR', 'DOKUMEN', 'MATRIKS_KELENGKAPAN', 'METODE_PERWAB', 'JENIS_PENGELUARAN', 'KONTAK_WA', 'USULAN_REVISI'];
App.rwBuka = function (i) {
  const r = S.state.rw.rows[i], k = rwIsian(r), hapus = r.aksi === 'HAPUS', bisa = isSA() && r.no && RW_BISA.includes(r.tabel) && (hapus || r.aksi === 'UBAH');
  modal({ title: `${(RW_AKSI[r.aksi] || ['', logAksi(r.aksi)])[1]}: ${r.judul || r.kunci || TABEL_NAMA[r.tabel]}`, icon: 'bi-clock-history', size: 'lg',
    body: `<p>${esc(jamTgl(r.waktu))} oleh <b>${esc(r.oleh || '-')}</b>. ${esc(TABEL_NAMA[r.tabel] || r.tabel)}${r.ket ? ', ' + esc(r.ket) : ''}.</p>${k.length ? `<div class="tbl-wrap border rounded-3"><table class="tbl compact"><thead><tr><th scope="col">Isian</th><th scope="col">${hapus ? 'Isi sebelum dihapus' : 'Sebelum'}</th>${hapus ? '' : '<th scope="col">Sesudah</th>'}</tr></thead><tbody>${k.filter(x => !hapus || (r.sebelum[x] !== '' && r.sebelum[x] !== null && r.sebelum[x] !== 0 && r.sebelum[x] !== false)).map(x => `<tr><td>${esc(rwLabel(x))}</td><td>${esc(rwNilai(x, (r.sebelum || {})[x]))}</td>${hapus ? '' : `<td><b>${esc(rwNilai(x, (r.sesudah || {})[x]))}</b></td>`}</tr>`).join('')}</tbody></table></div>` : '<p class="mb-0 text-muted">Data baru. Isinya bisa dilihat di halaman datanya.</p>'}`,
    buttons: [{ label: 'Tutup', close: true }].concat(bisa ? [{ label: hapus ? 'Munculkan lagi' : 'Kembalikan ke isi sebelumnya', cls: 'btn-primary', icon: 'bi-arrow-counterclockwise', onClick: async (c) => {
      const b = c.el.querySelector('.modal-footer .btn-primary'), kirim = (paksa) => api('riwayat.kembalikan', { no: r.no, paksa: !!paksa }, { silent: true });
      b.disabled = true;
      try { try { await kirim(); } catch (e) { if (e.code !== 'SUDAH_BERUBAH') throw e; if (!(await confirmDialog({ title: 'Sudah diubah lagi setelahnya', message: 'Isian ini sudah punya nilai yang lebih baru. Tetap kembalikan ke nilai lama?', confirmText: 'Tetap kembalikan' }))) { b.disabled = false; return; } await kirim(true); } c.hide(); toast('success', hapus ? 'Data dimunculkan lagi' : 'Isi sebelumnya dikembalikan', r.judul || r.kunci); App.rwMuat(); }
      catch (e) { b.disabled = false; toast('danger', 'Belum bisa dikembalikan', e.message); }
    } }] : []) });
};
