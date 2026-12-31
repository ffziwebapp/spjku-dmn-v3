/* ── 33 · ADMIN v3: Pemetaan Tim/PIC dan Notifikasi WhatsApp ───────────── */

// ═════ Pemetaan Tim/PIC per komponen (PRD F3) ═════
// Satu baris per komponen. Subkomponen yang timnya berbeda ditambahkan sebagai pengecualian. Kode anggaran dan transaksi mengikuti.
PAGES['adm-peta'] = () => withSnap(() => withAdmin('map.list', {}, renderPeta));
function renderPeta(r) {
  const st = S.state.peta = S.state.peta || { q: '', tim: '', belum: false, ubah: {}, buka: {} };
  st.asal = indexByKey(r.rows, 'kunci'); drawPeta();
}
/** Susun komponen dan subkomponen Non Ops dari pagu yang ada di perangkat. */
function petaKomponen() {
  const d = snap(), real = realisasiMap(d.trx), o = {};
  d.ang.forEach(a => {
    if (a.klas === 'OPS') return;
    const s = a.kode.split('.'), kk = s.slice(0, 4).join('.'), ks = s.slice(0, 5).join('.'), k = o[kk] = o[kk] || { kunci: kk, nama: a.u_komp || kk, pagu: 0, real: 0, sub: {} }, b = k.sub[ks] = k.sub[ks] || { kunci: ks, huruf: s[4], nama: a.u_sub || '', pagu: 0, kode: 0 }, n = (real[a.kode] || {}).real || 0;
    k.pagu += a.efektif; k.real += n; b.pagu += a.efektif; b.kode++;
  });
  return Object.keys(o).sort().map(k => o[k]);
}
/** Isi pemetaan yang tampil: perubahan yang belum disimpan didahulukan. null = tidak ada. */
function petaIsi(kunci) { const st = S.state.peta, u = st.ubah[kunci]; return u ? (u.hapus ? null : u) : st.asal[kunci] || null; }
function petaUbah(kunci, isi) {
  const st = S.state.peta, a = st.asal[kunci];
  if (isi.hapus ? !a : a && a.tim_id === isi.tim_id && (a.pic_id || '') === (isi.pic_id || '')) delete st.ubah[kunci]; else st.ubah[kunci] = Object.assign({ kunci }, isi);
}
/** Pemetaan yang berlaku untuk suatu subkomponen: pengaturannya sendiri, selain itu ikut komponennya. */
function petaSub(s) { return petaIsi(s) || petaIsi(s.split('.').slice(0, 4).join('.')) || {}; }
function petaBelumLengkap(k) { return Object.keys(k.sub).some(s => !petaSub(s).tim_id); }
function drawPeta() {
  if (S.route !== 'adm-peta') return;
  const st = S.state.peta, semua = petaKomponen(), belum = semua.filter(petaBelumLengkap).length, q = st.q.toLowerCase();
  const rows = semua.filter(k => { const subs = Object.keys(k.sub); return (!st.belum || petaBelumLengkap(k)) && (!st.tim || subs.some(s => petaSub(s).tim_id === st.tim)) && (!q || (k.kunci + ' ' + k.nama + ' ' + subs.map(s => k.sub[s].nama).join(' ')).toLowerCase().indexOf(q) >= 0); });
  const pilih = (kunci, nama, m, kosong) => `<select class="form-select" id="pt-${attr(kunci)}" aria-label="Tim untuk ${attr(nama)}" onchange="App.petaTim('${attr(kunci)}',this.value)">${selectOpts((S.boot.tim || []).filter(t => t.aktif !== false || t.tim_id === m.tim_id).map(t => ({ value: t.tim_id, label: t.kode })), m.tim_id || '', { empty: kosong || 'Pilih tim' })}</select><select class="form-select" id="pp-${attr(kunci)}" aria-label="PIC untuk ${attr(nama)}" ${m.tim_id ? '' : 'disabled'} onchange="App.petaPic('${attr(kunci)}',this.value)">${selectOpts(m.tim_id ? M.picOpts(m.tim_id) : [], m.pic_id || '', { empty: 'Tanpa PIC' })}</select>`;
  const baris = (k) => {
    const subs = Object.keys(k.sub).sort(), berubah = st.ubah[k.kunci] || subs.some(s => st.ubah[s]), kepala = `<b>${esc(k.nama)}</b><div class="cell-sub"><span class="mono">${esc(k.kunci)}</span> · pagu ${rpShort(k.pagu)}${petaBelumLengkap(k) ? ' ' + badge('warning', 'Belum ada tim') : ''}</div>`;
    if (subs.length < 2) return `<article class="peta-baris ${berubah ? 'berubah' : ''}"><div class="peta-isi"><div class="min-w-0">${kepala}</div>${pilih(k.kunci, k.nama, petaSub(subs[0]))}</div></article>`;
    const buka = !!st.buka[k.kunci], tim = timUrut([...new Set(subs.map(s => petaSub(s).tim_id || ''))]), rata = [...new Set(subs.map(s => (petaSub(s).tim_id || '') + '|' + (petaSub(s).pic_id || '')))];
    return `<article class="peta-baris ${berubah ? 'berubah' : ''}"><button type="button" class="peta-kepala" id="pk-${attr(k.kunci)}" aria-expanded="${buka}" onclick="App.petaBuka('${attr(k.kunci)}')"><span class="min-w-0">${kepala}</span>${timGabung(tim)}<span class="peta-n">${fmtNum(subs.length)} subkomponen <i class="bi bi-chevron-${buka ? 'up' : 'down'}" aria-hidden="true"></i></span></button>
      ${buka ? `<div class="peta-sub"><div class="peta-isi rata"><div class="min-w-0">Samakan semua subkomponen</div>${pilih(k.kunci, 'semua subkomponen ' + k.nama, rata.length === 1 ? { tim_id: rata[0].split('|')[0], pic_id: rata[0].split('|')[1] } : {}, rata.length === 1 ? '' : 'Berbeda-beda')}</div>${subs.map(s => { const b = k.sub[s]; return `<div class="peta-isi"><div class="min-w-0"><b>${esc(b.huruf)}${b.nama ? '. ' + esc(b.nama) : ''}</b><div class="cell-sub">${fmtNum(b.kode)} kode · pagu ${rpShort(b.pagu)}</div></div>${pilih(s, 'subkomponen ' + b.huruf, petaSub(s))}</div>`; }).join('')}</div>` : ''}</article>`;
  };
  document.getElementById('view').innerHTML = admHead('Pemetaan Tim/PIC', 'Atur per komponen, atau per subkomponen bila timnya berbeda. Kode anggaran dan transaksinya mengikuti sendiri', `<button type="button" class="btn btn-ghost" onclick="App.petaSusun()">Susun dari data lama</button>`) +
    (Object.keys(st.asal).length ? '' : `<div class="alert-x info mb-3"><div class="ai"><i class="bi bi-diagram-2" aria-hidden="true"></i></div><div class="flex-grow-1"><b>Pemetaan TA ${S.ta} belum dibuat</b><div class="small">Bisa disusun otomatis dari tim yang sudah melekat di tiap kode anggaran, lalu Anda periksa.</div></div><button type="button" class="btn btn-sm btn-primary" onclick="App.petaSusun()">Susun otomatis</button></div>`) +
    ringkasBar(`${fmtNum(semua.length)} komponen`, `${fmtNum(semua.filter(k => new Set(Object.keys(k.sub).map(s => petaSub(s).tim_id || '')).size > 1).length)} dipegang beberapa tim`, rbChip(st.belum, belum ? 'warning' : 'success', belum ? 'bi-exclamation-triangle' : 'bi-check2-circle', belum ? `${fmtNum(belum)} belum ada tim` : 'Semua sudah ada tim', 'App.petaAtur({belum:!S.state.peta.belum})')) + `
    <section class="card-x"><div class="filter-bar f-aju"><input type="search" class="form-control" id="ptQ" style="max-width:340px" placeholder="Cari komponen atau kode" aria-label="Cari komponen atau kode" value="${attr(st.q)}" onchange="App.petaAtur({q:this.value})"><select class="form-select" id="ptTim" style="max-width:200px" aria-label="Tim" onchange="App.petaAtur({tim:this.value})">${selectOpts(M.timOpts(), st.tim, { empty: 'Semua tim' })}</select></div>
      <div class="peta">${rows.map(baris).join('') || emptyState('bi-diagram-2', 'Tidak ada komponen yang cocok')}</div></section><div id="petaBawah">${petaBawah()}</div>`;
}
function petaBawah() { const n = Object.keys(S.state.peta.ubah).length; return n ? bilahAju(`<b>${fmtNum(n)} perubahan</b><span>Belum disimpan. Lihat dulu dampaknya ke angka tiap tim</span>`, `<button type="button" class="btn btn-ghost" onclick="S.state.peta.ubah={};drawPeta()">Buang</button><button type="button" class="btn btn-primary" id="petaLihat" onclick="App.petaDampak()">Lihat dampak <i class="bi bi-arrow-right" aria-hidden="true"></i></button>`) : ''; }
App.petaAtur = function (o) { Object.assign(S.state.peta, o); petaGambar(); };
function petaGambar(fokus) { const a = fokus || (document.activeElement || {}).id; drawPeta(); const e = a && document.getElementById(a); if (e) e.focus({ preventScroll: true }); }
App.petaBuka = function (k) { const b = S.state.peta.buka; if (b[k]) delete b[k]; else b[k] = 1; petaGambar('pk-' + k); };
/** Atur tim/PIC. Subkomponen yang sama dengan komponennya tidak perlu dicatat sendiri; mengatur komponen berarti menyamakan semua subkomponennya. */
function petaAturSatu(k, tim, pic) {
  const st = S.state.peta;
  if (k.split('.').length === 4) {
    petaUbah(k, { tim_id: tim, pic_id: pic });
    new Set(Object.keys(st.asal).concat(Object.keys(st.ubah)).filter(x => x.startsWith(k + '.'))).forEach(x => petaUbah(x, { hapus: true }));
  } else {
    const induk = petaIsi(k.split('.').slice(0, 4).join('.'));
    if (induk && induk.tim_id === tim && (induk.pic_id || '') === pic) petaUbah(k, { hapus: true }); else petaUbah(k, { tim_id: tim, pic_id: pic });
  }
}
App.petaTim = function (k, v) { if (v) petaAturSatu(k, v, ''); else toast('info', 'Pilih salah satu tim'); petaGambar(v ? 'pp-' + k : 'pt-' + k); };
App.petaPic = function (k, v) { const m = k.split('.').length === 5 ? petaSub(k) : petaIsi(k) || petaSub(Object.keys(petaKomponen().find(x => x.kunci === k).sub)[0]); petaAturSatu(k, m.tim_id, v); petaGambar('pp-' + k); };
/** Tabel dampak per tim: pagu dan realisasi sebelum dan sesudah. Jumlah seluruhnya harus tetap sama. */
function petaTabelDampak(x) {
  const beda = (a, b) => a === b ? rp(b) : `${rp(b)}<div class="cell-sub ${b < a ? 'neg' : ''}">${b > a ? '+' : '-'}${rpShort(Math.abs(b - a))}</div>`;
  return `<p>${fmtNum(x.kode_pindah_tim)} kode dan ${fmtNum(x.trx_pindah_tim)} transaksi pindah tim${x.kode_pindah_pic || x.trx_pindah_pic ? `, ${fmtNum(x.kode_pindah_pic)} kode dan ${fmtNum(x.trx_pindah_pic)} transaksi hanya ganti PIC` : ''}. Jumlah keseluruhan tidak berubah.</p>
    <div class="tbl-wrap border rounded-3"><table class="tbl compact"><thead><tr><th scope="col">Tim</th><th scope="col" class="r">Pagu sekarang</th><th scope="col" class="r">Menjadi</th><th scope="col" class="r">Realisasi sekarang</th><th scope="col" class="r">Menjadi</th></tr></thead><tbody>${x.per_tim.map(t => `<tr><td>${t.tim_id ? chipTim(t.tim_id) : 'Belum ada tim'}</td><td class="r">${rp(t.pagu_sebelum)}</td><td class="r">${beda(t.pagu_sebelum, t.pagu_sesudah)}</td><td class="r">${rp(t.real_sebelum)}</td><td class="r">${beda(t.real_sebelum, t.real_sesudah)}</td></tr>`).join('')}</tbody><tfoot><tr><td>Jumlah</td><td class="r">${rp(sumBy(x.per_tim, t => t.pagu_sebelum))}</td><td class="r">${rp(sumBy(x.per_tim, t => t.pagu_sesudah))}</td><td class="r">${rp(sumBy(x.per_tim, t => t.real_sebelum))}</td><td class="r">${rp(sumBy(x.per_tim, t => t.real_sesudah))}</td></tr></tfoot></table></div>${x.belum ? `<p class="small text-muted mt-2 mb-0">${fmtNum(x.belum)} kode masih belum punya tim.</p>` : ''}`;
}
App.petaDampak = async function () {
  const st = S.state.peta, rows = Object.keys(st.ubah).map(k => st.ubah[k]), b = document.getElementById('petaLihat'); b.disabled = true; b.innerHTML = '<span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Menghitung…';
  try {
    const x = await api('map.pratinjau', { rows });
    modal({ title: 'Dampak ' + rows.length + ' perubahan', icon: 'bi-diagram-2', size: 'lg', body: petaTabelDampak(x), buttons: [{ label: 'Kembali', close: true }, { label: 'Simpan pemetaan', cls: 'btn-primary', icon: 'bi-check2', onClick: (c) => {
      c.hide(); Saving.start('Menyimpan pemetaan…'); const lama = st.asal, asal = Object.assign({}, st.asal); rows.forEach(r => { if (r.hapus) delete asal[r.kunci]; else asal[r.kunci] = r; }); st.asal = asal; st.ubah = {}; drawPeta();
      api('map.simpan', { rows }, { silent: true }).then(r => { Saving.done(); AdmCache.set(AdmCache.key('map.list', {}), { rows: r.rows }); st.asal = indexByKey(r.rows, 'kunci'); drawPeta(); toast('success', 'Pemetaan disimpan', `${fmtNum(r.hasil.kode)} kode dan ${fmtNum(r.hasil.trx)} transaksi disesuaikan.`); },
        e => { Saving.done(false); st.asal = lama; rows.forEach(r => { st.ubah[r.kunci] = r; }); drawPeta(); toast('danger', 'Pemetaan belum tersimpan', e.message); });
    } }] });
  } catch (e) { toast('danger', 'Dampak belum bisa dihitung', e.message); }
  if (document.getElementById('petaBawah')) document.getElementById('petaBawah').innerHTML = petaBawah();
};
/** Susun pemetaan awal dari Tim/PIC yang melekat di kode akun. Subkomponen yang campur dipilih manual. */
App.petaSusun = async function () {
  const m = modal({ title: 'Susun dari data lama', icon: 'bi-diagram-2', size: 'lg', static: true, body: '<div class="sk sk-line"></div><div class="sk sk-line"></div><div class="sk sk-line"></div>', buttons: [{ label: 'Batal', close: true }, { label: 'Pakai susunan ini', cls: 'btn-primary', icon: 'bi-check2', onClick: async (c) => {
    if (!c._x) return; const pilihan = {}; let kurang = null; c.el.querySelectorAll('[data-pl]').forEach(s => { if (!s.value && !kurang) kurang = s; pilihan[s.dataset.pl] = s.value; }); if (kurang) { kurang.classList.add('is-invalid'); kurang.focus(); toast('warning', 'Masih ada yang belum dipilih'); return; }
    const b = c.el.querySelector('.modal-footer .btn-primary'); b.disabled = true;
    try { const r = await api('map.migrasi', { tulis: true, pilihan, timpa: !!(c.el.querySelector('#ptTimpa') || {}).checked }); c.hide(); S.state.peta.ubah = {}; toast('success', 'Pemetaan tersusun', `${fmtNum(r.komponen)} komponen, ${fmtNum(r.subkomponen)} pengecualian.`); rerender(); } catch (e) { b.disabled = false; toast('danger', 'Belum tersimpan', e.message); }
  } }] }), isi = m.el.querySelector('.modal-body');
  try {
    const x = m._x = await api('map.migrasi', { tulis: false }), nama = (p) => { const v = p.split('|'); return M.timKode(v[0]) + (v[1] ? ', ' + M.picKode(v[1]) : ''); };
    isi.innerHTML = `<p>Terbentuk <b>${fmtNum(x.komponen)} komponen</b> dan <b>${fmtNum(x.subkomponen)} pengecualian</b> dari tim yang melekat di kode anggaran.</p>
      ${x.perluDipilih.length ? `<h3 class="judul-kartu">Pilih timnya</h3><p class="small text-muted">Kode di subkomponen ini sekarang dipegang lebih dari satu tim.</p>${x.perluDipilih.map(p => `<div class="mb-3"><label class="form-label" for="pl-${attr(p.kunci)}">${esc(p.uraian || p.komponen)} <span class="mono text-muted">${esc(p.kunci)}</span></label><select class="form-select" id="pl-${attr(p.kunci)}" data-pl="${attr(p.kunci)}">${selectOpts(p.pilihan.map(o => ({ value: o.pasangan, label: `${nama(o.pasangan)} (${o.kode.length} kode, ${rpText(o.pagu)})` })), '', { empty: 'Pilih tim' })}</select></div>`).join('')}` : ''}
      ${x.kosong.length ? `<p class="small text-muted">${fmtNum(x.kosong.length)} komponen belum punya tim sama sekali, bisa diisi setelah ini.</p>` : ''}${x.picSalah.length ? `<p class="small text-muted">${fmtNum(x.picSalah.length)} PIC bukan anggota timnya, jadi dikosongkan.</p>` : ''}${petaTabelDampak(x.dampak)}
      ${x.sudahAda ? `<div class="form-check mt-3"><input class="form-check-input" type="checkbox" id="ptTimpa"><label class="form-check-label" for="ptTimpa">Ganti ${fmtNum(x.sudahAda)} baris pemetaan yang sudah ada</label></div>` : ''}`;
  } catch (e) { isi.innerHTML = emptyState('bi-exclamation-triangle', 'Belum bisa disusun', e.message); }
};

// ═════ Notifikasi WhatsApp (PRD F7) ═════
const NOTIF_TAB = [['kontak', 'Kontak'], ['atur', 'Pengaturan'], ['hari', 'Pratinjau hari ini'], ['riwayat', 'Riwayat']];
PAGES['adm-notif'] = (p) => { const st = S.state.nt = S.state.nt || { tab: 'kontak' }; if (p && p.tab) { st.tab = p.tab; S.params = {}; } withAdmin('notif.kontakList', {}, renderNotif); };
App.ntTab = function (t) { S.state.nt.tab = t; renderNotif(S.state.ntData); const b = document.querySelector(`[data-fk="nt-${t}"]`); if (b) b.focus(); };
function noTampil(no) { no = String(no || ''); return no.indexOf('62') === 0 ? '0' + no.slice(2, 5) + '-' + no.slice(5, 9) + '-' + no.slice(9) : no; }
function renderNotif(r) {
  S.state.ntData = r; if (S.route !== 'adm-notif') return;
  const st = S.state.nt, mode = r.mode || 'MATI', ket = { MATI: 'Pengingat sedang mati', SIMULASI: 'Mode simulasi, pesan hanya dicatat', KIRIM: 'Pengingat dikirim tiap pagi hari kerja' }[mode];
  document.getElementById('view').innerHTML = admHead('Notifikasi WhatsApp', ket) + `<nav class="subtabs" aria-label="Bagian notifikasi">${NOTIF_TAB.filter(t => t[0] !== 'atur' || hasPerm('admin.settings')).map(t => `<button type="button" class="subtab ${st.tab === t[0] ? 'active' : ''}" ${st.tab === t[0] ? 'aria-current="true"' : ''} data-fk="nt-${t[0]}" onclick="App.ntTab('${t[0]}')">${t[1]}</button>`).join('')}</nav><div id="ntIsi"></div>`;
  ({ kontak: ntKontak, atur: ntAtur, hari: ntHari, riwayat: ntRiwayat })[st.tab](r);
}
/** Semua orang yang seharusnya punya nomor: pengguna Pengelola Keuangan dan setiap PIC Kegiatan. */
function ntOrang(r) {
  const per = {}; r.rows.forEach(k => { (per[k.jenis + '|' + k.ref_id] = per[k.jenis + '|' + k.ref_id] || []).push(k); });
  const o = (S.users || []).filter(u => u.aktif !== false && u.role_id !== 'PIC_KEGIATAN').map(u => ({ jenis: 'PIC_KEUANGAN', ref_id: u.id, nama: u.nama, ket: u.nama_peran || 'PIC Keuangan' })).concat((S.boot.pic || []).filter(p => p.aktif !== false).map(p => ({ jenis: 'PIC_KEGIATAN', ref_id: p.pic_id, nama: p.nama && p.nama !== p.kode ? p.nama : 'PIC ' + p.kode, ket: 'PIC Kegiatan, ' + (M.timKode(p.tim_id) || 'tanpa tim') })));
  const out = []; o.forEach(x => { const ks = per[x.jenis + '|' + x.ref_id]; delete per[x.jenis + '|' + x.ref_id]; (ks || [null]).forEach(k => out.push(Object.assign({ id: k ? k.kontak_id : x.jenis + x.ref_id, k }, x))); });
  Object.keys(per).forEach(kk => per[kk].forEach(k => out.push({ id: k.kontak_id, k, jenis: k.jenis, ref_id: k.ref_id, nama: k.nama, ket: 'Akun atau PIC lama' })));
  return out;
}
function ntKontak(r) {
  const rows = ntOrang(r), kosong = rows.filter(x => !x.k).length, today = todayISO();
  document.getElementById('ntIsi').innerHTML = (kosong ? `<div class="alert-x info mb-3"><div class="ai"><i class="bi bi-telephone" aria-hidden="true"></i></div><div><b>${fmtNum(kosong)} orang belum punya nomor</b><div class="small">Mereka tidak menerima pengingat sampai nomornya diisi.</div></div></div>` : '') + '<section class="card-x"><div id="tblNt"></div></section>';
  const saklar = (x) => x.k ? `<div class="form-switch"><input class="form-check-input" type="checkbox" role="switch" id="nk-${attr(x.id)}" aria-label="Kirim pengingat ke ${attr(x.nama)}" ${x.k.aktif ? 'checked' : ''} onchange="App.ntAktif('${attr(x.id)}',this.checked)"></div>` : '', jeda = (x) => x.k && x.k.jeda_sampai && x.k.jeda_sampai >= today ? badge('neutral', 'Dijeda sampai ' + tglPendek(x.k.jeda_sampai), { icon: 'bi-pause-fill' }) : '';
  const aksi = (x) => `<button type="button" class="btn btn-sm ${x.k ? 'btn-ghost' : 'btn-outline'}" onclick="App.ntEdit('${attr(x.id)}')">${x.k ? 'Ubah' : 'Isi nomor'}</button>`;
  Tbl.render('tblNt', { rows, pageSize: 0, defaultSort: { key: 'nama', dir: 1 }, emptyIcon: 'bi-person-lines-fill', emptyText: 'Belum ada PIC',
    card: x => `<div class="trx-card"><div class="d-flex justify-content-between gap-2"><span><b>${esc(x.nama)}</b><div class="cell-sub">${esc(x.ket)}</div></span>${saklar(x)}</div><div class="tc-row"><span class="${x.k ? 'mono' : 'text-muted'}">${x.k ? esc(noTampil(x.k.no_wa)) : 'Belum ada nomor'}</span>${aksi(x)}</div>${jeda(x)}</div>`,
    cols: [{ key: 'nama', label: 'Nama', render: x => `<b>${esc(x.nama)}</b><div class="cell-sub">${esc(x.ket)}</div>` }, { key: 'no', label: 'Nomor WhatsApp', sortVal: x => x.k ? x.k.no_wa : '', render: x => x.k ? `<span class="mono">${esc(noTampil(x.k.no_wa))}</span>` : '<span class="text-muted">belum ada</span>' }, { key: 'aktif', label: 'Dikirimi', sortVal: x => x.k ? (x.k.aktif ? 0 : 1) : 2, render: x => saklar(x) + jeda(x) }, { key: '_a', label: '', align: 'r', noSort: true, render: aksi }] });
  if (!S.users) loadUsers().then(() => { if (S.route === 'adm-notif' && S.state.nt.tab === 'kontak' && S.users) ntKontak(S.state.ntData); });
}
function ntSimpan(kontak, teks) {
  const r = S.state.ntData, lama = r.rows; r.rows = lama.filter(k => k.kontak_id !== kontak.kontak_id).concat(Object.assign({ kontak_id: 'baru' }, kontak)); ntKontak(r);
  api('notif.kontakSave', { kontak }, { silent: true }).then(x => { r.rows = x.rows; AdmCache.set(AdmCache.key('notif.kontakList', {}), r); if (S.route === 'adm-notif' && S.state.nt.tab === 'kontak') ntKontak(r); toast('success', teks); }, e => { r.rows = lama; if (S.route === 'adm-notif' && S.state.nt.tab === 'kontak') ntKontak(r); toast('danger', 'Kontak belum tersimpan', e.message); });
}
App.ntAktif = function (id, on) { const k = S.state.ntData.rows.find(x => x.kontak_id === id); if (k) ntSimpan(Object.assign({}, k, { aktif: on }), on ? k.nama + ' akan dikirimi pengingat' : k.nama + ' tidak dikirimi lagi'); };
App.ntEdit = function (id) {
  const x = ntOrang(S.state.ntData).find(o => o.id === id), k = x.k || {};
  modal({ title: x.nama, icon: 'bi-whatsapp', body: `<div class="mb-3"><label class="form-label" for="nkNo">Nomor WhatsApp</label><input class="form-control" id="nkNo" type="tel" inputmode="tel" autocomplete="off" placeholder="081234567890" value="${attr(k.no_wa ? noTampil(k.no_wa) : '')}"><div class="invalid-msg d-none" id="nkErr" role="alert"></div></div><div class="mb-3"><label class="form-label" for="nkNama">Nama sapaan di pesan</label><input class="form-control" id="nkNama" value="${attr(k.nama || x.nama)}"></div><div><label class="form-label" for="nkJeda">Jeda sampai tanggal, misalnya saat cuti</label><input type="date" class="form-control" id="nkJeda" min="${todayISO()}" value="${attr(k.jeda_sampai || '')}"></div>`,
    buttons: [k.kontak_id ? { label: 'Hapus nomor', cls: 'btn-ghost text-danger me-auto', onClick: async (c) => { c.hide(); if (await confirmDialog({ title: 'Hapus nomor ' + x.nama + '?', message: 'Pengingat tidak akan dikirim sampai nomornya diisi lagi.', danger: true, confirmText: 'Hapus' })) { const r = await apiT('notif.kontakSave', { hapus: k.kontak_id }); S.state.ntData.rows = r.rows; ntKontak(S.state.ntData); toast('success', 'Nomor dihapus'); } } } : null, { label: 'Batal', close: true }, { label: 'Simpan', cls: 'btn-primary', icon: 'bi-check2', onClick: (c) => {
      const no = c.el.querySelector('#nkNo').value.replace(/[^\d]/g, '').replace(/^0/, '62').replace(/^8/, '628'), err = c.el.querySelector('#nkErr'); if (!/^628\d{7,12}$/.test(no)) { err.innerHTML = '<i class="bi bi-exclamation-circle" aria-hidden="true"></i>Nomornya belum benar. Contoh 081234567890.'; err.classList.remove('d-none'); c.el.querySelector('#nkNo').focus(); return; }
      c.hide(); ntSimpan({ kontak_id: k.kontak_id, jenis: x.jenis, ref_id: x.ref_id, nama: c.el.querySelector('#nkNama').value.trim() || x.nama, no_wa: no, aktif: k.aktif !== false, jeda_sampai: c.el.querySelector('#nkJeda').value }, 'Nomor ' + x.nama + ' disimpan');
    } }].filter(Boolean) });
};
/** Isian rahasia: nilainya tidak pernah tampil, hanya diganti atau dihapus. */
function rahasiaHtml(kunci, info, ket) {
  return `<div class="rahasia" data-kunci="${kunci}"><label class="form-label" for="rh-${kunci}">${esc(info.label)}</label><div class="d-flex gap-2"><input type="password" class="form-control mono" id="rh-${kunci}" autocomplete="new-password" spellcheck="false" placeholder="${info.ada ? attr(info.tampil) : 'Belum diisi'}"><button type="button" class="btn btn-outline" onclick="App.rahasiaSimpan('${kunci}')">${info.ada ? 'Ganti' : 'Simpan'}</button>${info.ada ? `<button type="button" class="btn btn-ghost text-danger" onclick="App.rahasiaHapus('${kunci}')">Hapus</button>` : ''}</div><div class="help">${ket}</div></div>`;
}
App.rahasiaSimpan = async function (kunci) {
  const el = document.getElementById('rh-' + kunci), v = el.value.trim(); if (!v) { el.focus(); toast('warning', 'Tempel kuncinya dulu'); return; }
  try { const r = await api('sistem.rahasiaSave', { kunci, nilai: v }); el.value = ''; toast('success', r.rahasia[kunci].label + ' tersimpan', 'Tersimpan aman di server, tidak ditampilkan lagi.'); App.rahasiaBaru(r); } catch (e) { toast('danger', 'Belum tersimpan', e.message); }
};
App.rahasiaHapus = async function (kunci) {
  if (!(await confirmDialog({ title: 'Hapus kunci ini?', message: kunci === 'GEMINI_API_KEY' ? 'Baca foto dan analisis AI ikut dimatikan.' : 'Pengingat berhenti dikirim.', danger: true, confirmText: 'Hapus' }))) return;
  try { const r = await api('sistem.rahasiaSave', { kunci, nilai: '__HAPUS__' }); toast('success', 'Kunci dihapus'); App.rahasiaBaru(r); } catch (e) { toast('danger', 'Belum terhapus', e.message); }
};
App.rahasiaBaru = function (r) {
  if (S.state.ntData) { S.state.ntData.rahasia = r.rahasia.FONNTE_TOKEN; S.state.ntData.mode = r.settings.notif_mode; } if (S.state.rahasia) Object.assign(S.state.rahasia, { rahasia: r.rahasia }); S.boot.settings.ai_aktif = r.settings.ai_aktif;
  if (S.route === 'adm-notif') renderNotif(S.state.ntData); else if (S.route === 'adm-settings') drawAiSet();
};
function ntAtur(r) {
  const el = document.getElementById('ntIsi'), gambar = (x) => {
    const s = x.settings, mode = s.notif_mode || 'MATI', M3 = [['MATI', 'Mati', 'Tidak ada yang disusun atau dikirim.'], ['SIMULASI', 'Simulasi', 'Pesan disusun dan dicatat di Riwayat, tanpa dikirim. Pakai ini dulu untuk memeriksa isinya.'], ['KIRIM', 'Kirim', 'Pesan benar-benar dikirim lewat Fonnte tiap pagi hari kerja.']];
    S.state.ntSet = x;
    el.innerHTML = `<div class="grid-2"><section class="card-x pad"><h2 class="judul-kartu mb-3">Mode pengingat</h2><div class="seg mb-2" style="grid-template-columns:repeat(3,1fr)" role="group" aria-label="Mode pengingat">${M3.map(m => `<button type="button" class="${mode === m[0] ? 'on' : ''}" aria-pressed="${mode === m[0]}" onclick="App.ntMode('${m[0]}')">${m[1]}</button>`).join('')}</div><p class="small text-muted">${M3.find(m => m[0] === mode)[2]}</p>
        <div class="row g-3 mt-1"><div class="col-6"><label class="form-label" for="ns_notif_jam">Jam kirim</label><select class="form-select" id="ns_notif_jam" data-ns="notif_jam">${selectOpts([5, 6, 7, 8, 9, 10, 11].map(j => ({ value: j, label: 'Pukul ' + ('0' + j).slice(-2) + '.00' })), Number(s.notif_jam) || 7)}</select></div><div class="col-6"><label class="form-label" for="ns_notif_maks_baris">Berkas per pesan</label><input type="number" min="1" max="40" class="form-control" id="ns_notif_maks_baris" data-ns="notif_maks_baris" value="${attr(s.notif_maks_baris)}"></div>
          <div class="col-12"><label class="form-label" for="ns_notif_mulai_tgl">Hanya kegiatan yang selesai sejak</label><input type="date" class="form-control" id="ns_notif_mulai_tgl" data-ns="notif_mulai_tgl" value="${attr(s.notif_mulai_tgl)}"></div><div class="col-12"><label class="form-label" for="ns_url_aplikasi">Alamat aplikasi di akhir pesan</label><input type="url" class="form-control" id="ns_url_aplikasi" data-ns="url_aplikasi" placeholder="https://…" value="${attr(s.url_aplikasi)}"><button type="button" class="btn btn-sm btn-ghost mt-1" onclick="document.getElementById('ns_url_aplikasi').value=location.origin+location.pathname">Pakai alamat halaman ini</button></div></div>
        <button type="button" class="btn btn-primary mt-3" onclick="App.ntSetSimpan()">Simpan pengaturan</button></section>
      <section class="card-x pad"><h2 class="judul-kartu mb-3">Sambungan Fonnte</h2>${isSA() ? rahasiaHtml('FONNTE_TOKEN', r.rahasia, 'Salin dari menu Device di fonnte.com. Setelah disimpan, tokennya tidak bisa dilihat lagi di sini.') : `<p class="text-muted">Token ${r.rahasia.ada ? 'sudah diisi' : 'belum diisi'}. Hanya Super Admin yang bisa mengubahnya.</p>`}
        <hr><h3 class="judul-kartu">Kirim pesan uji</h3><p class="small text-muted">Hanya dikirim ke nomor Anda sendiri yang ada di daftar Kontak.</p><button type="button" class="btn btn-outline" id="ntUji" ${r.rahasia.ada ? '' : 'disabled'} onclick="App.ntUji()"><i class="bi bi-send" aria-hidden="true"></i> Kirim uji ke nomor saya</button></section></div>`;
  };
  if (S.state.ntSet) gambar(S.state.ntSet); else el.innerHTML = '<section class="card-x pad"><div class="sk sk-line"></div><div class="sk sk-line"></div></section>';
  api('adm.settings.get', {}, { silent: true }).then(x => { if (S.route === 'adm-notif' && S.state.nt.tab === 'atur' && !(S.state.ntSet && S.viewTouched)) gambar(x); }).catch(e => { if (!S.state.ntSet) el.innerHTML = emptyState('bi-exclamation-triangle', 'Pengaturan belum bisa dimuat', e.message); });
}
App.ntSetSimpan = async function (tambahan) {
  const o = Object.assign({}, tambahan); document.querySelectorAll('[data-ns]').forEach(e => { o[e.dataset.ns] = e.value; });
  try { const x = await api('adm.settings.save', { settings: o }); S.state.ntSet = x; S.viewTouched = false; S.state.ntData.mode = x.settings.notif_mode; renderNotif(S.state.ntData); toast('success', 'Pengaturan disimpan'); } catch (e) { toast('danger', 'Pengaturan belum tersimpan', e.message); }
};
App.ntMode = async function (m) {
  if (m === S.state.ntSet.settings.notif_mode) return;
  if (m === 'KIRIM') { const n = S.state.ntData.rows.filter(k => k.aktif).length; if (!S.state.ntData.rahasia.ada) { toast('warning', 'Isi token Fonnte dulu'); return; } if (!(await confirmDialog({ title: 'Mulai mengirim pengingat?', message: `Mulai pagi hari kerja berikutnya, pesan WhatsApp dikirim ke ${n} nomor yang aktif bila ada berkas yang perlu diurus. Sebaiknya periksa dulu Pratinjau hari ini.`, confirmText: 'Mulai kirim' }))) return; }
  App.ntSetSimpan({ notif_mode: m });
};
App.ntUji = async function () { const b = document.getElementById('ntUji'); b.disabled = true; try { const r = await api('notif.uji', {}); toast(r.status === 'TERKIRIM' ? 'success' : 'warning', r.status === 'TERKIRIM' ? 'Pesan uji diterima Fonnte' : 'Pesan uji belum terkirim', r.tujuan + '. ' + r.respon); } catch (e) { toast('danger', 'Belum bisa mengirim uji', e.message); } b.disabled = false; };
function ntHari() {
  const el = document.getElementById('ntIsi'), gambar = (x) => {
    const st = S.state.nt, i = Math.min(st.pilih || 0, Math.max(0, x.pesan.length - 1)), p = x.pesan[i];
    el.innerHTML = `${ringkasBar(x.pesan.length ? `${fmtNum(x.pesan.length)} orang akan dikirimi` : 'Tidak ada yang perlu dikirimi', x.hariKerja ? tglIndo(x.tanggal) : tglIndo(x.tanggal) + ', hari libur, jadi pengingat tidak dikirim')}
      ${x.pesan.length ? `<div class="wa-2"><section class="card-x"><div class="daftar-kerja p-2">${x.pesan.map((m, j) => `<button type="button" class="${j === i ? 'on' : ''}" aria-pressed="${j === i}" onclick="S.state.nt.pilih=${j};App.ntPilih()"><span class="min-w-0 flex-grow-1"><b>${esc(m.nama)}</b><small class="mono">${esc(noTampil(m.no))}</small></span><span>${fmtNum(m.jumlah)} berkas</span></button>`).join('')}</div></section><section class="card-x pad"><h2 class="judul-kartu mb-2">Pesan untuk ${esc(p.nama)}</h2><div class="wa-latar"><div class="wa-gelembung">${esc(p.isi)}</div></div></section></div>` : ''}
      ${x.tanpaNomor.length ? `<section class="card-x pad mt-3"><h2 class="judul-kartu">Punya berkas, tetapi belum ada nomornya</h2><p class="mb-2">${x.tanpaNomor.map(t => `${esc(t.nama)} <span class="text-muted">(${fmtNum(t.jumlah)} berkas)</span>`).join(', ')}</p><button type="button" class="btn btn-sm btn-outline" onclick="App.ntTab('kontak')">Isi nomornya</button></section>` : ''}`;
  };
  App.ntPilih = () => gambar(S.state.ntHari);
  if (S.state.ntHari) gambar(S.state.ntHari); else el.innerHTML = '<section class="card-x pad"><div class="sk sk-line"></div><div class="sk sk-line"></div><div class="sk sk-line"></div></section>';
  api('notif.pratinjau', {}, { silent: true }).then(x => { S.state.ntHari = x; if (S.route === 'adm-notif' && S.state.nt.tab === 'hari') gambar(x); }).catch(e => { if (!S.state.ntHari) el.innerHTML = emptyState('bi-exclamation-triangle', 'Pratinjau belum bisa disusun', e.message); });
}
const NT_ST = { TERKIRIM: ['success', 'Diterima Fonnte'], SIMULASI: ['neutral', 'Simulasi'], ANTRI: ['info', 'Menunggu'], GAGAL: ['danger', 'Gagal'], TIDAK_PASTI: ['warning', 'Tidak pasti'], BATAL: ['neutral', 'Dibatalkan'] };
function ntRiwayat() {
  const el = document.getElementById('ntIsi'), gambar = (x) => {
    el.innerHTML = ringkasBar(`${fmtNum(x.rows.length)} pesan`, 'sejak ' + tglIndo(x.dari), Object.keys(NT_ST).filter(k => x.hitung[k]).map(k => badge(NT_ST[k][0], fmtNum(x.hitung[k]) + ' ' + NT_ST[k][1].toLowerCase())).join('')) + (x.hitung.TIDAK_PASTI ? '<p class="small text-muted">Tidak pasti berarti sambungan putus sebelum ada jawaban. Cek dulu di Fonnte sebelum mengirim ulang supaya tidak dobel.</p>' : '') + '<section class="card-x"><div id="tblNr"></div></section>';
    const bisa = (r) => r.status === 'GAGAL' || r.status === 'TIDAK_PASTI';
    Tbl.render('tblNr', { rows: x.rows.map(r => Object.assign({ id: r.notif_id }, r)), pageSize: 30, selectable: x.rows.some(bisa), canSelect: bisa, onRow: id => App.ntIsiPesan(id), namaBaris: r => r.nama, emptyIcon: 'bi-chat-dots', emptyText: 'Belum ada pesan', emptySub: 'Riwayat terisi setelah mode Simulasi atau Kirim berjalan.',
      bulk: () => `<button type="button" class="btn btn-sm btn-primary" onclick="App.ntUlangi(false)">Kirim ulang</button><button type="button" class="btn btn-sm btn-ghost" onclick="App.ntUlangi(true)">Batalkan</button>`,
      cols: [{ key: 'dibuat_at', label: 'Waktu', render: r => `<span class="nowrap">${esc(tglPendek(r.tanggal))}</span><div class="cell-sub">${esc(String(r.dikirim_at || r.dibuat_at).slice(11, 16))}${r.jenis === 'UJI' ? ', uji' : ''}</div>` }, { key: 'nama', label: 'Penerima', render: r => `<b>${esc(r.nama)}</b><div class="cell-sub mono">${esc(noTampil(r.tujuan))}</div>` }, { key: 'jumlah_trx', label: 'Berkas', align: 'r', render: r => fmtNum(r.jumlah_trx) }, { key: 'status', label: 'Status', render: r => badge((NT_ST[r.status] || ['neutral'])[0], (NT_ST[r.status] || ['', r.status])[1]) + (r.status === 'GAGAL' || r.status === 'TIDAK_PASTI' ? `<div class="cell-sub">${esc(r.respon)}</div>` : '') }] });
  };
  if (S.state.ntRw) gambar(S.state.ntRw); else el.innerHTML = '<section class="card-x pad"><div class="sk sk-line"></div><div class="sk sk-line"></div></section>';
  App.ntMuatRw = () => api('notif.riwayat', {}, { silent: true }).then(x => { S.state.ntRw = x; if (S.route === 'adm-notif' && S.state.nt.tab === 'riwayat') gambar(x); }); App.ntMuatRw().catch(e => { if (!S.state.ntRw) el.innerHTML = emptyState('bi-exclamation-triangle', 'Riwayat belum bisa dimuat', e.message); });
}
App.ntIsiPesan = function (id) { const r = S.state.ntRw.rows.find(x => x.notif_id === id); modal({ title: 'Pesan untuk ' + r.nama, icon: 'bi-chat-dots', body: `<div class="wa-latar"><div class="wa-gelembung">${esc(r.isi)}</div></div>${r.respon ? `<p class="small text-muted mt-2 mb-0">${esc(r.respon)}</p>` : ''}`, buttons: [{ label: 'Tutup', close: true }] }); };
App.ntUlangi = async function (batal) {
  const ids = Tbl.selected('tblNr'); if (!batal && !(await confirmDialog({ title: `Kirim ulang ${ids.length} pesan?`, message: 'Pesan yang statusnya tidak pasti mungkin sebenarnya sudah masuk.', confirmText: 'Kirim ulang' }))) return;
  try { const r = await api('notif.ulangi', { ids, batal }); Tbl.clearSel('tblNr'); toast('success', fmtNum(r.jumlah) + (batal ? ' pesan dibatalkan' : ' pesan dikirim ulang')); App.ntMuatRw(); } catch (e) { toast('danger', batal ? 'Belum bisa dibatalkan' : 'Belum terkirim', e.message); }
};
