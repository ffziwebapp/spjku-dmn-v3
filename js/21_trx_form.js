/* ── 21 · FORMULIR, RINCIAN, CEKLIS, METODE, STATUS TRANSAKSI ─────────── */

const FIELD_LABEL = {
  jenis: 'Jenis pengeluaran', no_register: 'No. Register', tgl_dokumen: 'Tanggal dokumen', sub_tag_plsg: 'Jenis pengadaan', uraian: 'Uraian kegiatan',
  tgl_mulai: 'Tanggal mulai', tgl_selesai: 'Tanggal selesai', tempat: 'Tempat', no_st: 'No. Surat Tugas', tgl_st: 'Tanggal Surat Tugas',
  no_sk: 'No. SK', tgl_sk: 'Tanggal SK', uraian_sk: 'Uraian SK lengkap', uraian_sk_ringkas: 'Uraian SK ringkas', tgl_realisasi: 'Tanggal realisasi',
  bulan_pembayaran: 'Bulan pembayaran', tahun_pembayaran: 'Tahun pembayaran', jumlah_anggota: 'Jumlah anggota', no_kuitansi: 'No. Kuitansi',
  tgl_kuitansi: 'Tanggal kuitansi', kode_anggaran: 'Kode anggaran', nilai: 'Nilai bruto', penerima: 'Penerima',
  jumlah_pelaksana: 'Jumlah pelaksana', nama_narasumber: 'Nama narasumber', nama_penyedia: 'Penyedia',
  pph21: 'PPh 21', pph22: 'PPh 22', pph23: 'PPh 23', pph4_2: 'PPh 4(2)', ppn: 'PPN', tim_id: 'Tim', pic_id: 'PIC', catatan: 'Catatan',
  pic_keuangan: 'PIC Keuangan', metode: 'Metode perwab', batch: 'Batch pengajuan', no_spp: 'No. SPP', tgl_sp2d: 'Tanggal SP2D',
  no_sp2d: 'No. SP2D', tgl_tf: 'Tanggal transfer', pajak: 'Pajak', rincian_barang: 'Rincian barang', nilai_bersih: 'Nilai bersih', sumber: 'Sumber input', dibuat: 'Dibuat', diubah: 'Diubah'
};

const PAJAK = ['ppn', 'pph21', 'pph22', 'pph23', 'pph4_2'], PAJAK_JENIS = { JP: ['pph21'], SKT: ['pph21'], PLSG: ['ppn', 'pph22', 'pph23', 'pph4_2'], SPD: ['pph21', 'pph22', 'pph23', 'pph4_2', 'ppn'] };
/** Isian rupiah: titik ribuan muncul sendiri saat mengetik. */
function rpNum(v) { return Number(String(v === null || v === undefined ? '' : v).replace(/[^\d]/g, '')) || 0; }
document.addEventListener('input', (e) => {
  const el = e.target;
  if (!el.dataset || el.dataset.rp === undefined) return;
  const sisa = el.value.length - (el.selectionStart || 0), n = rpNum(el.value);
  el.value = n ? fmtNum(n) : '';
  const p = Math.max(0, el.value.length - sisa); try { el.setSelectionRange(p, p); } catch (x) { /* abaikan */ }
}, true);

/**
 * Formulir transaksi.
 * opts: {id, lockJenis, allowUnreg, status:{field:'ok'|'warn'|'miss'} (PDF Digika), conflicts, showCeklis, ceklis, ceklisSaran, subTagNote,
 *        foto:{dari:{field:1}, ragu:{field:alasan}, cek:{field:bool}, saranKode}} (hasil baca foto)
 */
function trxFormHtml(t, opts) {
  opts = opts || {};
  const id = opts.id || 'tf', st = opts.status || {}, cf = opts.conflicts || {}, ft = opts.foto || null, j = t.jenis || '';
  const v = (k) => t[k] === null || t[k] === undefined ? '' : t[k];
  const alasan = (k) => ft && (ft.ragu[k] || (k === 'tgl_mulai' && !t.tgl_kuitansi ? '' : '')) || '';
  const tanda = (k) => {
    if (ft && ft.dari[k]) return alasan(k) ? `<span class="dari-foto ragu"><i class="bi bi-exclamation-triangle-fill" aria-hidden="true"></i>periksa</span>` : `<span class="dari-foto"><i class="bi bi-camera" aria-hidden="true"></i>dari foto</span>`;
    if (opts.status && st[k] === 'ok') return `<span class="dari-foto"><i class="bi bi-file-earmark-check" aria-hidden="true"></i>dari PDF</span>`;
    if (opts.status && st[k] === 'warn') return `<span class="dari-foto ragu"><i class="bi bi-exclamation-triangle-fill" aria-hidden="true"></i>periksa</span>`;
    return '';
  };
  const req = (k) => ['no_register', 'tgl_mulai', 'tgl_selesai', 'uraian', 'kode_anggaran', 'nilai', 'jenis'].indexOf(k) >= 0 || (j === 'SKT' && ['no_sk', 'bulan_pembayaran'].indexOf(k) >= 0);
  const lbl = (k, teks) => `<label class="form-label" for="${id}-${k}">${esc(teks || FIELD_LABEL[k] || k)}${req(k) ? ' <span class="req" aria-hidden="true">*</span>' : ''}${tanda(k)}</label>`;
  const bawah = (k) => `${alasan(k) ? `<div class="alasan-ragu"><i class="bi bi-info-circle" aria-hidden="true"></i><span>${esc(alasan(k))}</span></div>` : ''}
    ${ft && ft.cek[k] !== undefined ? `<label class="cek-isian"><input type="checkbox" class="form-check-input m-0" data-cek="${k}" ${ft.cek[k] ? 'checked' : ''}> Sudah cocok dengan foto</label>` : ''}
    ${cf[k] && cf[k].length > 1 ? `<div class="alasan-ragu"><span>Berbeda antar berkas, pilih: ${cf[k].map(c => `<button type="button" class="btn btn-xs btn-outline" onclick="App.tfPick('${id}','${k}',${attr(JSON.stringify(String(c.value)))})">${esc(String(c.value).slice(0, 40))}</button>`).join(' ')}</span></div>` : ''}<div class="invalid-msg d-none" data-err="${k}" role="alert"></div>`;
  const ragu = (k) => (ft && ft.dari[k] && alasan(k)) || st[k] === 'warn' ? 'isian-ragu' : '';
  const inp = (k, type, col, atr) => `<div class="${col} ${ragu(k)}">${lbl(k)}<input type="${type}" class="form-control" id="${id}-${k}" name="${k}" value="${attr(v(k))}" ${req(k) ? 'aria-required="true"' : ''} ${atr || ''}>${bawah(k)}</div>`;
  const uang = (k, col) => `<div class="${col} ${ragu(k)}">${lbl(k)}<div class="input-rp"><span aria-hidden="true">Rp</span><input type="text" inputmode="numeric" class="form-control angka" id="${id}-${k}" name="${k}" data-rp value="${Number(v(k)) ? fmtNum(v(k)) : ''}" ${req(k) ? 'aria-required="true"' : ''} oninput="App.tfBersih('${id}')"></div>${bawah(k)}</div>`;
  const ta = (k, rows) => `<div class="col-12 ${ragu(k)}">${lbl(k)}<textarea class="form-control" id="${id}-${k}" name="${k}" rows="${rows || 2}">${esc(v(k))}</textarea>${bawah(k)}</div>`;
  const bagian = (judul, isi) => `<fieldset class="tf-bagian"><legend>${judul}</legend><div class="row g-3">${isi}</div></fieldset>`;
  const barang = jsonParseSafe(t.rincian_barang, []) || [], dkh = jsonParseSafe(t.rincian_dkh, []) || [];
  const tabel = (judul, list, kol) => `<div class="col-12"><div class="form-label">${judul}${tanda('rincian_barang')}</div><div class="tbl-wrap border rounded-3"><table class="tbl compact"><thead><tr><th scope="col">Nama</th><th scope="col" class="r">Jumlah</th><th scope="col" class="r">Harga</th><th scope="col" class="r">Total</th></tr></thead><tbody>${list.map(x => `<tr><td>${esc(x.nama)}</td><td class="r">${esc(String(x[kol]).replace('.', ','))} ${esc(x.satuan || '')}</td><td class="r">${rpText(x.harga)}</td><td class="r">${rpText(x.total)}</td></tr>`).join('')}</tbody><tfoot><tr><td>Jumlah</td><td></td><td></td><td class="r">${rpText(sumBy(list, x => x.total))}</td></tr></tfoot></table></div>${ft && ft.ragu.rincian_barang ? `<div class="alasan-ragu"><i class="bi bi-info-circle" aria-hidden="true"></i><span>${esc(ft.ragu.rincian_barang)}</span></div>` : ''}</div>`;
  const pj = PAJAK_JENIS[j] || PAJAK_JENIS.SPD, pjIsi = PAJAK.filter(k => pj.indexOf(k) >= 0 || Number(t[k]) > 0);
  const unreg = t.id && isUnreg(t.no_register);
  return `<form id="${id}" class="trx-form" novalidate autocomplete="off" onsubmit="return false">
    <input type="hidden" name="id" value="${attr(v('id'))}"><input type="hidden" name="versi" value="${attr(v('versi'))}"><input type="hidden" name="rincian_barang" value="${attr(barang.length ? JSON.stringify(barang) : '')}">${dkh.length ? `<input type="hidden" name="rincian_dkh" value="${attr(JSON.stringify(dkh))}">` : ''}
    ${bagian('Jenis dan register', `
      <div class="col-md-6 ${ragu('jenis')}">${lbl('jenis')}<select class="form-select" id="${id}-jenis" name="jenis" ${opts.lockJenis ? 'disabled' : ''} onchange="App.tfJenis('${id}',this.value)">${selectOpts((S.boot.jenis || []).filter(x => x.aktif).map(x => ({ value: x.kode, label: x.kode + ' · ' + x.nama })), j, { empty: 'Pilih jenis' })}</select>${bawah('jenis')}</div>
      ${inp('no_register', 'text', 'col-md-6', `onblur="App.tfDup('${id}')" placeholder="${j === 'SKT' ? 'Dibuat otomatis dari No. SK' : t.unregistered ? 'Dibuat sementara oleh aplikasi' : 'Misalnya 0102-SPD-260337'}" ${t.unregistered && j !== 'SKT' ? 'disabled' : ''} ${unreg ? 'data-unreg="1"' : ''}`)}
      ${unreg ? `<div class="col-12"><p class="small text-muted mb-0">Ganti <b>${esc(t.no_register)}</b> dengan nomor register dari Digika bila SPBy-nya sudah keluar.</p></div>` : ''}
      ${opts.allowUnreg && j !== 'SKT' ? `<div class="col-12"><label class="cek-isian" for="${id}-unreg"><input type="checkbox" class="form-check-input m-0" id="${id}-unreg" ${t.unregistered ? 'checked' : ''} onchange="App.tfUnreg('${id}', this.checked)"> Belum ada SPBy keluaran Digika, nomornya menyusul</label></div>` : ''}
      ${j === 'PLSG' ? `<div class="col-12"><div class="form-label" id="${id}-stl">${FIELD_LABEL.sub_tag_plsg}</div><div class="seg" role="group" aria-labelledby="${id}-stl">${['KSM', 'KDP', 'PL_LAIN'].map(k => `<button type="button" class="${v('sub_tag_plsg') === k ? 'on' : ''}" aria-pressed="${v('sub_tag_plsg') === k}" data-v="${k}" onclick="App.tfSeg(this)">${esc(M.subTag[k])}</button>`).join('')}</div><input type="hidden" name="sub_tag_plsg" value="${attr(v('sub_tag_plsg'))}">${opts.subTagNote ? `<div class="alasan-ragu"><span>${esc(opts.subTagNote)}</span></div>` : ''}</div>` : ''}
      <div class="col-12" id="${id}-dup"></div>`)}
    ${bagian('Kegiatan', `
      ${j === 'SKT' ? inp('no_sk', 'text', 'col-md-6', 'placeholder="Misalnya 356 Tahun 2026"') + inp('tgl_sk', 'date', 'col-md-6') + ta('uraian_sk', 2) + ta('uraian_sk_ringkas', 1) +
        `<div class="col-6 col-md-4">${lbl('bulan_pembayaran')}<select class="form-select" id="${id}-bulan_pembayaran" name="bulan_pembayaran">${selectOpts(BULAN_ID.map((b, i) => ({ value: i + 1, label: b })), v('bulan_pembayaran'), { empty: 'Pilih bulan' })}</select>${bawah('bulan_pembayaran')}</div>` + inp('tahun_pembayaran', 'number', 'col-6 col-md-4', 'placeholder="Otomatis"') + inp('jumlah_anggota', 'number', 'col-6 col-md-4', 'min="0"') + inp('tgl_realisasi', 'date', 'col-6 col-md-4') : ''}
      ${ta('uraian', 2)}
      ${inp('tgl_mulai', 'date', 'col-6')}${inp('tgl_selesai', 'date', 'col-6')}
      ${j !== 'SKT' ? inp('tempat', 'text', 'col-md-6') : ''}${inp('tgl_dokumen', 'date', 'col-md-6')}
      ${j === 'SPD' || j === 'JP' ? inp('no_st', 'text', 'col-md-6', 'placeholder="Misalnya 502/SJ.2/OT.03.01/10/2026"') + inp('tgl_st', 'date', 'col-md-6') : ''}
      ${j === 'PLSG' || t.no_kuitansi || (ft && ft.dari.no_kuitansi) ? inp('no_kuitansi', 'text', 'col-md-6') + inp('tgl_kuitansi', 'date', 'col-md-6') : ''}
      ${barang.length ? tabel('Rincian barang', barang, 'jumlah') : ''}${dkh.length ? tabel('Rincian dari Digika', dkh, 'volume') : ''}`)}
    ${bagian('Anggaran', `
      ${uang('nilai', 'col-md-5')}
      <div class="col-md-7 ${ragu('kode_anggaran')}">${lbl('kode_anggaran')}<div class="ac-wrap"><input class="form-control mono" id="${id}-kode_anggaran" name="kode_anggaran" data-ac="kode" role="combobox" aria-required="true" aria-autocomplete="list" aria-expanded="false" autocomplete="off" spellcheck="false" value="${attr(v('kode_anggaran'))}" placeholder="Ketik kode atau uraian akun" oninput="App.tfKode('${id}')"></div>
        ${ft && ft.saranKode && !v('kode_anggaran') ? `<div class="alasan-ragu"><span>Di dokumen tertulis <button type="button" class="btn btn-xs btn-outline mono" onclick="App.tfPick('${id}','kode_anggaran','${attr(ft.saranKode)}')">${esc(ft.saranKode)}</button> Tekan untuk memakainya.</span></div>` : ''}${bawah('kode_anggaran')}</div>
      <div class="col-12" id="${id}-kodeinfo" aria-live="polite"></div>
      <div class="col-12" id="${id}-timbox"></div>`)}
    ${bagian('Penerima dan pajak', `
      ${inp('penerima', 'text', 'col-md-6')}${j === 'SPD' ? inp('jumlah_pelaksana', 'number', 'col-md-6', 'min="0"') : ''}${j === 'JP' ? inp('nama_narasumber', 'text', 'col-md-6') : ''}${j === 'PLSG' || t.nama_penyedia ? inp('nama_penyedia', 'text', 'col-md-6') : ''}
      ${pjIsi.map(k => uang(k, 'col-6 col-md-3')).join('')}
      <div class="col-12"><div class="d-flex justify-content-between align-items-center tf-bersih"><span>Nilai setelah pajak</span><b class="angka" id="${id}-bersih">${rpText((Number(v('nilai')) || 0) - PAJAK.reduce((a, k) => a + (Number(t[k]) || 0), 0))}</b></div>${ft && ft.ragu.pajak ? `<div class="alasan-ragu"><i class="bi bi-info-circle" aria-hidden="true"></i><span>${esc(ft.ragu.pajak)}</span></div>` : ''}</div>`)}
    ${opts.showCeklis && j && M.wajib(j).length ? bagian('Kelengkapan berkas', `<div class="col-12">${opts.ceklisSaran ? '<p class="small text-muted mb-2">Yang tercentang ditemukan di dokumen. Sesuaikan bila perlu.</p>' : ''}<div class="dok-pilih">${M.wajib(j).map(dk => `<label class="dok-cek"><input type="checkbox" class="form-check-input m-0" name="ck_${dk}" ${(opts.ceklis || {})[dk] ? 'checked' : ''}> ${esc(M.dokNama(dk))}</label>`).join('')}</div>
      <div class="form-check form-switch mt-2"><input class="form-check-input" type="checkbox" role="switch" id="${id}-simpanCeklis" ${hasPerm('doc.check') ? 'checked' : 'disabled'}><label class="form-check-label" for="${id}-simpanCeklis">Simpan ceklis ini bersama transaksi</label></div></div>`) : ''}
    ${bagian('Catatan', ta('catatan', 2).replace(/<label[\s\S]*?<\/label>/, `<label class="visually-hidden" for="${id}-catatan">Catatan</label>`))}
  </form>`;
}
function jsonParseSafe(s, d) { if (!s) return d; if (typeof s === 'object') return s; try { return JSON.parse(s); } catch (e) { return d; } }


/** Baca nilai formulir → objek transaksi. */
function readTrxForm(id) {
  const f = document.getElementById(id), o = {};
  f.querySelectorAll('[name]').forEach(el => { if (el.type !== 'checkbox') o[el.name] = el.dataset.rp !== undefined ? rpNum(el.value) : el.value.trim ? el.value.trim() : el.value; });
  ['jumlah_pelaksana', 'jumlah_anggota', 'bulan_pembayaran', 'tahun_pembayaran', 'versi'].forEach(k => { if (o[k] !== undefined) o[k] = o[k] === '' ? (k === 'versi' ? undefined : 0) : Number(o[k]); });
  if (/^\d+-[a-z]+-/i.test(o.no_register || '')) o.no_register = o.no_register.toUpperCase();
  if (o.rincian_barang !== undefined) o.rincian_barang = jsonParseSafe(o.rincian_barang, []);
  const ur = document.getElementById(id + '-unreg');
  if (ur && ur.checked && o.jenis !== 'SKT') { o.unregistered = true; o.no_register = ''; }
  const ck = {}, ckEl = f.querySelectorAll('input[name^="ck_"]'), sc = document.getElementById(id + '-simpanCeklis');
  ckEl.forEach(el => { ck[el.name.slice(3)] = el.checked; });
  if (ckEl.length && sc && sc.checked) o.ceklis = ck;
  if (!o.id) delete o.id;
  return o;
}

/** Validasi di perangkat (server tetap memeriksa ulang). Pesan muncul tepat di bawah isiannya. */
function validateTrxForm(id, o) {
  const errs = {}, d = snap(), f = document.getElementById(id);
  if (!o.jenis) errs.jenis = 'Pilih jenis pengeluaran.';
  if (!o.no_register && o.jenis !== 'SKT' && !o.unregistered) errs.no_register = f.querySelector(`#${id}-unreg`) ? 'Isi nomor register, atau centang "Belum ada SPBy".' : 'Isi nomor register.';
  const regEl = f.querySelector('[name="no_register"]');
  if (o.no_register && isUnreg(o.no_register) && !(regEl && regEl.dataset.unreg && regEl.defaultValue.toUpperCase() === o.no_register.toUpperCase())) errs.no_register = 'Awalan UNREG- hanya dibuat oleh aplikasi. Isi nomor register dari Digika.';
  if (!o.uraian && !(o.jenis === 'SKT' && (o.uraian_sk || o.uraian_sk_ringkas))) errs.uraian = 'Isi uraian kegiatan.';
  if (!o.tgl_mulai) errs.tgl_mulai = 'Isi tanggal mulai.';
  if (!o.tgl_selesai) errs.tgl_selesai = 'Isi tanggal selesai.';
  if (o.tgl_mulai && o.tgl_selesai && o.tgl_mulai > o.tgl_selesai) errs.tgl_selesai = 'Tanggal selesai tidak boleh sebelum tanggal mulai.';
  if (!(o.nilai > 0)) errs.nilai = 'Isi nilai lebih dari 0.';
  const k = ParseUtil.kode(o.kode_anggaran);
  if (!k) errs.kode_anggaran = 'Pilih kode anggaran dari daftar.';
  else if (d && !d.angIdx[k]) errs.kode_anggaran = 'Kode ini tidak ada di pagu TA ' + S.ta + '.';
  else o.kode_anggaran = k;
  if (o.jenis === 'SKT' && !o.no_sk) errs.no_sk = 'Isi nomor SK.';
  if (o.jenis === 'SKT' && !o.bulan_pembayaran) errs.bulan_pembayaran = 'Pilih bulan pembayaran.';
  if (PAJAK.reduce((a, x) => a + (Number(o[x]) || 0), 0) > o.nilai && o.nilai > 0) errs.nilai = 'Total pajak lebih besar dari nilai.';
  f.querySelectorAll('[data-cek]').forEach(el => { if (!el.checked && !errs[el.dataset.cek]) errs[el.dataset.cek] = 'Cocokkan dengan foto, lalu centang "Sudah cocok dengan foto".'; });
  f.querySelectorAll('[data-err]').forEach(el => { el.classList.add('d-none'); el.textContent = ''; });
  f.querySelectorAll('.is-invalid').forEach(el => { el.classList.remove('is-invalid'); el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); });
  Object.keys(errs).forEach(key => {
    const el = f.querySelector(`[data-err="${key}"]`), inp = document.getElementById(id + '-' + key);
    if (el) { el.innerHTML = `<i class="bi bi-exclamation-circle" aria-hidden="true"></i>${esc(errs[key])}`; el.id = `${id}-err-${key}`; el.classList.remove('d-none'); }
    if (inp) { inp.classList.add('is-invalid'); inp.setAttribute('aria-invalid', 'true'); if (el) inp.setAttribute('aria-describedby', el.id); }
  });
  const urut = [...f.querySelectorAll('[data-err]')].map(e => e.dataset.err).find(x => errs[x]);
  if (urut) { const el = document.getElementById(id + '-' + urut); if (el) { el.scrollIntoView({ block: 'center' }); el.focus({ preventScroll: true }); } }
  return !Object.keys(errs).length;
}
/** Sisa pagu kode setelah transaksi ini; negatif berarti minus. */
function sisaSetelah(o) {
  const d = snap(), k = ParseUtil.kode(o.kode_anggaran), a = d && d.angIdx[k];
  if (!a) return null;
  return a.efektif - sumBy(d.trx.filter(t => t.kode === k && t.id !== o.id), t => t.nilai) - (Number(o.nilai) || 0);
}
async function setujuMinus(o) {
  const s = sisaSetelah(o);
  if (s === null || s >= 0) return true;
  return confirmDialog({ title: 'Kode ini akan minus', message: `Setelah disimpan, sisa ${o.kode_anggaran} menjadi ${rpText(s)}. Transaksi tetap bisa disimpan, tetapi pagunya perlu direvisi.`, confirmText: 'Tetap simpan', early: true });
}

// ── Interaksi formulir ────────────────────────────────────────────────
App.tfSeg = function (btn) {
  btn.parentElement.querySelectorAll('button').forEach(b => { b.classList.toggle('on', b === btn); b.setAttribute('aria-pressed', b === btn); });
  const h = btn.parentElement.parentElement.querySelector('input[name="sub_tag_plsg"]'); h.value = btn.dataset.v; h.dispatchEvent(new Event('input', { bubbles: true }));
};
App.tfPick = function (id, k, val) { const el = document.getElementById(id + '-' + k); if (el) { el.value = val; el.dispatchEvent(new Event('input', { bubbles: true })); el.focus(); AC.close(); } };
App.tfBersih = function (id) {
  const g = (k) => rpNum((document.getElementById(id + '-' + k) || {}).value), el = document.getElementById(id + '-bersih');
  if (el) el.textContent = rpText(g('nilai') - PAJAK.reduce((a, k) => a + g(k), 0));
  App.tfKode(id);
};
/** Keterangan di bawah kode: akun, sisa pagu setelah transaksi ini, dan Tim/PIC dari pemetaan. */
App.tfKode = function (id) {
  const el = document.getElementById(id + '-kode_anggaran'), info = document.getElementById(id + '-kodeinfo'), box = document.getElementById(id + '-timbox');
  if (!el || !info) return;
  const k = ParseUtil.kode(el.value), d = snap(), a = d && k && d.angIdx[k], f = document.getElementById(id), g = (n) => (f.querySelector(`[name="${n}"]`) || {}).value || '';
  const tim = g('tim_id') || (f.parentElement._awal || {}).tim_id || '', pic = g('pic_id') || (f.parentElement._awal || {}).pic_id || '';
  if (!a) {
    info.innerHTML = k ? '<span class="neg small">Kode ini tidak ada di pagu TA ' + S.ta + '.</span>' : '';
    box.innerHTML = '<div class="tim-info"><i class="bi bi-diagram-2" aria-hidden="true"></i><span>Tim dan PIC terisi sendiri setelah kode anggaran dipilih.</span></div>'; box.dataset.k = ''; return;
  }
  el.classList.remove('is-invalid');
  const sisa = sisaSetelah({ id: g('id'), kode_anggaran: k, nilai: rpNum(g('nilai')) });
  info.innerHTML = `<div class="kode-info"><span><b>${esc(a.u_akun)}</b><small>${esc(a.u_komp || '')}</small></span><span class="text-end"><small>Sisa setelah transaksi ini</small><b class="angka ${sisa < 0 ? 'neg' : ''}">${rpText(sisa)}</b></span>${sisa < 0 ? badge('danger', 'Akan minus') : sisa < (Number(S.boot.settings.ambang_sisa_kuning) || 1e6) ? badge('warning', 'Hampir habis') : ''}</div>`;
  if (box.dataset.k === k) return;
  box.dataset.k = k;
  box.innerHTML = a.klas === 'OPS' ? `<div class="row g-3"><div class="col-md-6"><label class="form-label" for="${id}-tim_id">Tim, boleh dikosongkan untuk Ops</label><select class="form-select" id="${id}-tim_id" name="tim_id" onchange="App.tfTim('${id}')">${selectOpts(M.timOpts(), tim, { empty: 'Tanpa tim' })}</select></div>
      <div class="col-md-6"><label class="form-label" for="${id}-pic_id">PIC</label><select class="form-select" id="${id}-pic_id" name="pic_id">${selectOpts(tim ? M.picOpts(tim) : [], pic, { empty: 'Tanpa PIC' })}</select></div></div>`
    : `<div class="tim-info"><i class="bi bi-diagram-2" aria-hidden="true"></i>${a.tim ? `<span>${chipTim(a.tim)}${a.pic ? ' <span class="ms-1">' + esc(M.picKode(a.pic)) + '</span>' : ''}</span><small>Mengikuti pemetaan kode anggaran</small>` : '<span>Kode ini belum dipetakan ke tim. Tetap bisa disimpan, Super Admin dapat mengaturnya nanti.</span>'}</div><input type="hidden" name="tim_id" value="${attr(a.tim || '')}"><input type="hidden" name="pic_id" value="${attr(a.pic || '')}">`;
};
App.tfUnreg = function (id, on) {
  const el = document.getElementById(id + '-no_register');
  if (!el) return;
  if (on) { el.dataset.prev = el.value; el.value = ''; el.disabled = true; el.placeholder = 'Dibuat sementara oleh aplikasi'; el.classList.remove('is-invalid'); const box = document.getElementById(id + '-dup'); if (box) box.innerHTML = ''; }
  else { el.disabled = false; el.value = el.dataset.prev || ''; el.placeholder = 'Misalnya 0102-SPD-260337'; el.focus(); }
};
App.tfTim = function (id) { const t = document.getElementById(id + '-tim_id').value; document.getElementById(id + '-pic_id').innerHTML = selectOpts(t ? M.picOpts(t) : [], '', { empty: 'Tanpa PIC' }); };
App.tfDup = function (id) {
  const f = document.getElementById(id);
  const reg = (f.querySelector('[name="no_register"]') || {}).value;
  const box = document.getElementById(id + '-dup');
  if (!reg || !box || isUnreg(reg)) { if (box && isUnreg(reg)) box.innerHTML = ''; return; }
  const myId = (f.querySelector('[name="id"]') || {}).value;
  if (ws()) {
    const d = ws().trx.find(t => String(t.no_register).toUpperCase() === reg.toUpperCase() && t.id !== myId);
    box.innerHTML = d ? `<div class="alert-x danger"><div class="ai"><i class="bi bi-files"></i></div><div><b>Nomor register ini sudah dipakai</b><div class="small">${esc(tglPendek(d.tgl_mulai))} · ${esc(d.uraian.slice(0, 80))}</div>
      <button type="button" class="btn btn-sm btn-outline mt-1" onclick="App.trxDetail('${d.id}')">Lihat transaksi</button></div></div>` : '';
  }
};
App.tfJenis = function (id, j) {
  const o = readTrxForm(id), holder = document.getElementById(id).parentElement, opts = holder._opts || {};
  o.jenis = j;
  if (opts.foto) document.querySelectorAll(`#${id} [data-cek]`).forEach(c => { opts.foto.cek[c.dataset.cek] = c.checked; });
  mountTrxForm(holder, o, Object.assign({}, opts, { id, ceklis: o.ceklis || opts.ceklis }));
  const el = document.getElementById(id + '-jenis'); if (el) el.focus();
  holder.dispatchEvent(new Event('input', { bubbles: true }));
};
function tfHapusSalah(f, k) {
  if (!k) return;
  const e = f.querySelector(`[data-err="${k}"]`), i = f.querySelector(`[name="${k}"]`);
  if (e) { e.classList.add('d-none'); e.textContent = ''; }
  if (i) { i.classList.remove('is-invalid'); i.removeAttribute('aria-invalid'); i.removeAttribute('aria-describedby'); }
}
function mountTrxForm(holderId, t, opts) {
  const holder = typeof holderId === 'string' ? document.getElementById(holderId) : holderId;
  holder._opts = opts; holder._awal = { tim_id: t.tim_id, pic_id: t.pic_id };
  holder.innerHTML = trxFormHtml(t, opts);
  App.tfKode(opts.id || 'tf');
  // Pesan salah hilang begitu isiannya dibenahi atau kotak "Sudah cocok dengan foto" dicentang
  if (!holder._bersih) { holder._bersih = true; holder.addEventListener('change', (e) => { const x = e.target; tfHapusSalah(holder, x.dataset.cek ? (x.checked ? x.dataset.cek : '') : x.name); }); holder.addEventListener('input', (e) => { if (!e.target.dataset.cek && e.target.classList.contains('is-invalid')) tfHapusSalah(holder, e.target.name); }); }
}

// ── Rincian transaksi (di tengah layar, dua kolom) ───────────────────
/** Kepala rincian: penanda, judul, keterangan, nilai, dan tahapnya. */
function rcKepala(o) {
  return `<div class="rc-kepala"><div class="min-w-0"><div class="rc-tanda">${o.tanda}</div><h3>${esc(o.judul)}</h3><p>${o.sub}</p></div><div class="rc-nilai"><small>Nilai</small>${rpText(o.nilai)}</div>${o.langkah ? `<div class="rc-langkah">${o.langkah}</div>` : ''}</div>`;
}
/** Urutan baris yang sedang tampil di halaman, untuk tombol sebelumnya dan berikutnya. */
function navDaftar(id, buka) {
  const l = [...new Set([...document.querySelectorAll('#view [data-k]')].map(e => e.dataset.k))], i = l.indexOf(id);
  return i < 0 || l.length < 2 ? null : { i, n: l.length, ke: (a) => { if (l[i + a]) buka(l[i + a]); } };
}
/** Satu jendela rincian dipakai bergantian: menelusuri daftar tidak membuka jendela baru. */
let RC = null;
function tampilRincian(isi, id) {
  const atas = [...document.querySelectorAll('.modal.show')].pop();
  if (RC && atas === RC.el && RC.nav && isi.nav) { RC.isi(isi); RC.body.scrollTop = 0; RC.el.querySelector('.modal-title span').textContent = isi.title; }
  else RC = drawer(isi);
  RC.el.dataset.trx = id || '';
  return RC;
}
/** Tampil SEKETIKA dari data di perangkat; riwayat perubahan dimuat menyusul (aksi ringan trx.extra). */
S.extra = {};
function trxDetailIsi(t, extra) {
  const edit = hasPerm('trx.edit') && (!t.terkunci || hasPerm('trx.edit_locked')), ck = hasPerm('doc.check') && t.status_perwab === 'PROSES', st = hasPerm('perwab.status') && (t.status_perwab !== 'PROSES' || t.status_kelengkapan === 'LENGKAP'), b = (cls, icon, teks, fn) => `<button type="button" class="btn ${cls}" onclick="${fn}"><i class="bi ${icon}" aria-hidden="true"></i> ${teks}</button>`;
  return { title: 'Rincian transaksi', icon: 'bi-receipt', body: trxDetailHtml(t, extra),
    kaki: `${st ? b('btn-ghost me-auto', 'bi-patch-check', 'Status SPP/SP2D', `App.trxStatus(['${t.id}'])`) : ''}${ck ? b('btn-outline', 'bi-ui-checks', 'Ceklis', `App.trxCeklis('${t.id}')`) : ''}${edit ? b('btn-primary', 'bi-pencil', 'Ubah', `App.trxEdit('${t.id}')`) : ''}`,
    nav: navDaftar(t.id, k => App.trxDetail(k)) };
}
function trxDetailHtml(t, extra) {
  const kv = (k, v) => v === '' || v === null || v === undefined ? '' : `<dt>${esc(FIELD_LABEL[k] || k)}</dt><dd>${v}</dd>`;
  const SRC = { OTOMATIS: 'PDF Digika', MANUAL: 'Diisi manual', MIGRASI: 'Data lama', FOTO: 'Foto kuitansi', AI: 'Foto kuitansi' };
  const batch = t.batch_id ? ((ws() || {}).batches || []).find(b => b.batch_id === t.batch_id) || (extra && extra.batch) || null : null;
  const p = pubRowFromTrx(t), i = tenggatInfo(p), req = M.wajib(t.jenis), brg = jsonParseSafe(t.rincian_barang, []) || [], a = (snap() || { angIdx: {} }).angIdx[t.kode_anggaran] || {};
  return `${rcKepala({ tanda: `${flagBadge(p)}${tahapTrx(p)}${t.terkunci ? badge('neutral', 'Terkunci', { icon: 'bi-lock-fill' }) : ''}`, judul: t.uraian,
    sub: `${regTeks(t.no_register)} · ${esc(M.jenisNama(t.jenis))}${t.sub_tag_plsg ? ', ' + esc(M.subTag[t.sub_tag_plsg]) : ''}<br>${esc(tglRentang(t.tgl_mulai, t.tgl_selesai))}${t.tempat ? ', ' + esc(t.tempat) : ''}`, nilai: t.nilai, langkah: stepperHtml(p, true) })}
    <div class="rc-2"><div class="rc-k">
      <section><h4>Kelengkapan berkas</h4>${i ? `<p class="rc-ket">${i.kind === 'KELENGKAPAN' ? 'Harus lengkap' : 'Harus diajukan'} paling lambat ${esc(tglIndo(i.dl))}${i.sisa < 0 ? ', lewat ' + (-i.sisa) + ' hari kerja' : ''}.</p>` : ''}
        ${req.length ? `<div class="dok-pilih">${req.map(d => { const ada = t['dok_' + d] === true; return `<span class="dok-c ${ada ? 'ada' : ''}"><i class="bi ${ada ? 'bi-check-circle-fill' : 'bi-dash-circle'}" aria-hidden="true"></i>${esc(M.dokNama(d))}<span class="visually-hidden">${ada ? ' sudah ada' : ' belum ada'}</span></span>`; }).join('')}</div>` : '<p class="rc-ket mb-0">Tidak ada dokumen wajib.</p>'}</section>
      <section><h4>Data transaksi</h4><dl class="kv mb-0">
      ${kv('penerima', esc(t.penerima))}${kv('nama_narasumber', esc(t.nama_narasumber))}${kv('nama_penyedia', esc(t.nama_penyedia))}${kv('jumlah_pelaksana', t.jumlah_pelaksana || '')}${kv('no_st', esc(t.no_st))}${kv('tgl_st', esc(tglIndo(t.tgl_st)))}${kv('no_sk', esc(t.no_sk))}${kv('tgl_sk', esc(tglIndo(t.tgl_sk)))}
      ${kv('uraian_sk_ringkas', esc(t.uraian_sk_ringkas))}${kv('bulan_pembayaran', t.bulan_pembayaran ? esc(bulanNama(t.bulan_pembayaran)) + ' ' + t.tahun_pembayaran : '')}${kv('no_kuitansi', esc(t.no_kuitansi))}${kv('tgl_kuitansi', esc(tglIndo(t.tgl_kuitansi)))}
      ${kv('rincian_barang', brg.map(b => `${esc(b.nama)}, ${esc(String(b.jumlah).replace('.', ','))} ${esc(b.satuan || '')} <span class="cell-sub">${rpText(b.total)}</span>`).join('<br>'))}
      ${kv('pajak', t.pajak ? PAJAK.filter(k => Number(t[k])).map(k => FIELD_LABEL[k] + ' ' + rpText(t[k])).join('<br>') : '')}${kv('nilai_bersih', t.pajak ? rpText(t.nilai_bersih) : '')}${kv('catatan', esc(t.catatan))}
      ${kv('sumber', esc(SRC[t.sumber_input] || t.sumber_input))}${kv('dibuat', esc(tglPendek(t.created_at)) + ' oleh ' + esc(t.created_by))}${kv('diubah', esc(tglPendek(t.updated_at)) + ' oleh ' + esc(t.updated_by))}</dl></section></div>
    <div class="rc-k"><section><h4>Anggaran dan pengajuan</h4><dl class="kv mb-0">
      ${kv('kode_anggaran', `<span class="mono">${esc(t.kode_anggaran || 'belum diisi')}</span>${a.u_akun ? `<div class="cell-sub">${esc(a.u_akun)}</div>` : ''}`)}${kv('tim_id', t.klasifikasi === 'OPS' && !t.tim_id ? 'Ops, tanpa tim' : chipTim(t.tim_id) + (t.pic_id ? ' ' + esc(M.picKode(t.pic_id)) : ''))}${kv('pic_keuangan', esc(M.picKeuNama(t) || '–'))}
      ${kv('metode', t.metode_perwab ? esc(M.metodeNama(t.metode_perwab)) : '<span class="text-muted">belum ditag</span>')}${kv('batch', batch ? esc(batch.label) + ' ' + tahapBadge({ tahap: batch.tahap || (batch.status === 'DIBATALKAN' ? 'DIBATALKAN' : batch.status === 'DRAFT' ? 'DRAFT' : 'INPUT_SAKTI') }) : (t.label_batch ? esc(t.label_batch) : ''))}
      ${kv('no_spp', t.no_spp ? esc(t.no_spp) : (t.batch_id ? '<span class="text-muted">belum diisi</span>' : ''))}${kv('tgl_sp2d', t.tgl_sp2d ? esc(tglIndo(t.tgl_sp2d)) : (t.status_perwab === 'SPP' ? '<span class="text-muted">menunggu SP2D</span>' : ''))}
      ${kv('no_sp2d', t.no_sp2d ? esc(t.no_sp2d) : (t.flag_no_sp2d ? '<span class="neg">belum diisi</span>' : ''))}${kv('tgl_tf', t.tgl_tf ? esc(tglIndo(t.tgl_tf)) + (t.tf_by ? ` <span class="cell-sub">dicatat ${esc(t.tf_by)}</span>` : '') : (t.status_perwab === 'SP2D' ? '<span class="text-muted">menunggu Bendahara</span>' : ''))}</dl></section>
      <section data-extra="${attr(t.id)}">${trxExtraHtml(extra)}</section></div></div>`;
}
function trxExtraHtml(x) {
  const judul = '<h4>Riwayat perubahan</h4>';
  if (!x) return judul + '<div class="sk sk-line"></div><div class="sk sk-line" style="width:60%"></div>';
  if (x.error) return judul + `<p class="small text-muted mb-0">Riwayat belum dapat dimuat. <button type="button" class="btn btn-xs btn-outline" onclick="App.trxExtraReload('${attr(x.id)}')">Coba lagi</button></p>`;
  return `${(x.files || []).length ? `<h4>Berkas lama</h4><div class="file-list mb-3">${x.files.map(f => `<div class="file-item"><i class="bi ${/pdf/.test(f.mime) ? 'bi-file-earmark-pdf' : 'bi-image'}" aria-hidden="true"></i><div class="fi-meta ellipsis">${esc(f.name)}</div><button type="button" class="btn btn-sm btn-outline" onclick="App.fileView('${f.id}')">Lihat</button></div>`).join('')}</div>` : ''}
      ${judul}${(x.logs || []).length ? `<ul class="timeline mb-0">${x.logs.map(l => `<li><div class="tl-t">${esc(l.ringkasan)}</div><div class="tl-s">${esc(l.username)} · ${esc(tglPendek(l.ts))} ${esc(String(l.ts).slice(11, 16))}</div>${logDiffHtml(l)}</li>`).join('')}</ul>` : '<p class="text-muted small mb-0">Belum ada perubahan.</p>'}`;
}
/** Ambil riwayat & berkas (backend v2.1: trx.extra; versi lama: trx.get). */
async function fetchTrxExtra(id) {
  try {
    if (!S.noExtra) {
      try { const x = await api('trx.extra', { id }, { silent: true }); x.id = id; return x; }
      catch (e) { if (e.code === 'NOT_FOUND' && /tidak dikenal/i.test(e.message)) S.noExtra = true; else throw e; }
    }
    const r = await api('trx.get', { id }, { silent: true });
    wsUpsert(enrichTrx(r.trx));
    return { id, logs: r.logs, files: r.files, batch: r.batch, versi: r.trx.versi };
  } catch (e) { return { id, error: e.message }; }
}
function paintTrxExtra(id) {
  document.querySelectorAll(`[data-extra="${id}"]`).forEach(el => { el.innerHTML = trxExtraHtml(S.extra[id] || null); });
}
App.trxExtraReload = function (id) { delete S.extra[id]; paintTrxExtra(id); fetchTrxExtra(id).then(x => { S.extra[id] = x; paintTrxExtra(id); }); };
/** Gambar ulang drawer detail yang sedang terbuka (setelah transaksi diubah). localOnly: tanpa memuat ulang riwayat. */
function repaintTrxDetail(id, localOnly) {
  const t = ws() && ws().byId[id];
  if (!t) return;
  if (RC && RC.el.dataset.trx === id) { const y = RC.body.scrollTop; RC.isi(trxDetailIsi(t, S.extra[id] || null)); RC.body.scrollTop = y; }
  if (localOnly) return;
  delete S.extra[id];
  App.trxExtraReload(id);
}
App.trxDetail = async function (id) {
  if (!isLogged() || !hasPerm('view.sensitive')) return;
  let t = ws() && ws().byId[id];
  const dr = tampilRincian(t ? trxDetailIsi(t, S.extra[id] || null) : { title: 'Rincian transaksi', icon: 'bi-receipt', body: `<div class="p-4">${inlineLoader('Memuat rincian transaksi…', 'none')}${'<div class="sk sk-line"></div>'.repeat(6)}</div>` }, id);
  const masih = () => dr.el.dataset.trx === id && document.contains(dr.el);
  if (!t) {
    try {
      const r = await apiT('trx.get', { id });
      t = enrichTrx(r.trx); wsUpsert(t);
      S.extra[id] = { id, logs: r.logs, files: r.files, batch: r.batch };
      if (masih()) dr.isi(trxDetailIsi(t, S.extra[id]));
    } catch (e) { if (masih()) dr.hide(); }
    return;
  }
  // Riwayat diambil begitu berhenti di satu berkas (tidak untuk setiap berkas yang dilewati)
  await new Promise(r => setTimeout(r, dr.nav ? 250 : 0));
  if (!masih() || (S.extra[id] && !S.extra[id].error && Number(S.extra[id].versi) === Number(t.versi))) return;
  const x = await fetchTrxExtra(id);
  S.extra[id] = x;
  if (x.versi !== undefined && Number(x.versi) > Number(t.versi)) {
    // Data di server lebih baru (diubah pengguna lain) → segarkan rincian
    try { const r = await api('trx.get', { id }, { silent: true }); wsUpsert(enrichTrx(r.trx)); if (masih()) dr.isi(trxDetailIsi(ws().byId[id], x)); return; } catch (e) { /* tetap tampilkan data lokal */ }
  }
  paintTrxExtra(id);
};
function logDiffHtml(l) {
  const b = jsonParseSafe(l.data_sebelum, null), a = jsonParseSafe(l.data_sesudah, null);
  if (!b || !a || Array.isArray(a)) return '';
  const keys = Object.keys(Object.assign({}, b, a)).filter(k => k !== 'ids').slice(0, 12);
  if (!keys.length) return '';
  return `<details class="small mt-1"><summary class="text-muted">Lihat perubahan (${keys.length})</summary><table class="tbl compact diff-tbl mt-1"><tbody>${keys.map(k =>
    `<tr><td class="text-muted">${esc(FIELD_LABEL[k] || k)}</td><td class="diff-old">${esc(fmtLogVal(b[k]))}</td><td class="diff-new">${esc(fmtLogVal(a[k]))}</td></tr>`).join('')}</tbody></table></details>`;
}
function fmtLogVal(v) { if (v === null || v === undefined || v === '') return 'kosong'; if (v === true) return '✓'; if (v === false) return '✗'; return String(v).slice(0, 120); }
App.fileView = async function (fileId) {
  const r = await apiT('trx.fileData', { fileId });
  previewFile(r);
};

// ── Ubah transaksi ────────────────────────────────────────────────────
App.trxEdit = async function (id, prefill, asalLama) {
  const w = await loadWs();
  let t = w && w.byId[id];
  if (!t) { const r = await apiT('trx.get', { id }); t = enrichTrx(r.trx); }
  const sisa = document.getElementById('editHolder'); if (sisa) sisa.remove();   // formulir sebelumnya masih dalam animasi tutup
  const asal = asalLama || JSON.parse(JSON.stringify(t));               // keadaan saat formulir dibuka, untuk mengenali perubahan orang lain
  const m = modal({
    title: isUnreg(t.no_register) ? 'Isi nomor register' : 'Ubah transaksi', icon: 'bi-pencil-square', size: 'xl', static: true, noFocus: true,
    body: `${t.terkunci ? `<div class="alert-x warning mb-3"><div class="ai"><i class="bi bi-lock" aria-hidden="true"></i></div><div><b>Transaksi ini terkunci</b><div class="small">Statusnya sudah ${esc(t.status_perwab)}. Perubahan harus disertai alasan dan dicatat di log.</div></div></div>` : ''}<div id="editHolder"></div>`,
    buttons: [{ label: 'Batal', close: true }, { label: 'Simpan perubahan', cls: 'btn-primary', icon: 'bi-check2', onClick: async (c) => {
      const o = readTrxForm('tfEdit');
      o.id = t.id;
      if (!validateTrxForm('tfEdit', o)) return;
      const dup = ws() && ws().trx.find(x => x.id !== t.id && o.no_register && String(x.no_register).toUpperCase() === String(o.no_register).toUpperCase());
      if (dup) { App.tfDup('tfEdit'); document.getElementById('tfEdit-no_register').focus(); return; }
      if (!(await setujuMinus(o))) return;
      let alasan = '';
      if (t.terkunci) { alasan = await confirmDialog({ title: 'Alasan mengubah transaksi terkunci', message: 'Transaksi berstatus ' + t.status_perwab + '.', reason: 'Alasan', confirmText: 'Simpan' }); if (!alasan) return; }
      c.hide();
      saveTrxOptimistic(t.id, o, alasan, asal);
    } }]
  });
  mountTrxForm('editHolder', prefill ? Object.assign({}, t, prefill) : t, { id: 'tfEdit', lockJenis: true });
  if (isUnreg(t.no_register)) m.el.addEventListener('shown.bs.modal', () => { const el = document.getElementById('tfEdit-no_register'); if (el) { el.focus(); el.select(); } }, { once: true });
};

/**
 * Simpan perubahan: tampilan berubah SEKETIKA, server menyusul di latar.
 * Versi yang dikirim adalah versi saat formulir dibuka, sehingga perubahan orang lain tidak pernah tertimpa diam-diam.
 */
function saveTrxOptimistic(id, o, alasan, asal) {
  const before = rowsBefore([id]), t = ws() && ws().byId[id];
  if (t) { localApplyForm(t, o); wsUpsert(t); afterLocal([id]); }
  Saving.start('Menyimpan perubahan…');
  return trxQueue([id], () => api('trx.save', { trx: Object.assign({}, o, { versi: versiKirim(id, o.versi) }), alasanBuka: alasan }, { silent: true })).then(r => {
    Saving.done();
    S.verKita(r.trx);
    afterWrite({ rows: [r.trx], rerender: true });
  }, (e) => {
    Saving.done(false);
    rowsRestore(before);
    if (e.code === 'CONFLICT' && e.data && e.data.trx) { wsUpsert(enrichTrx(e.data.trx)); afterLocal([id]); bandingkan(id, o, alasan, asal || before[id] || {}, e.data.trx); return; }
    afterLocal([id]);
    toast('danger', 'Perubahan belum tersimpan', e.message);
    if (e.code !== 'AUTH' && e.code !== 'NOT_FOUND') App.trxEdit(id, o, asal);
  });
}
/** Nilai isian dalam bentuk yang bisa dibandingkan. */
function nilaiBanding(k, v) { if (v === null || v === undefined || v === false) return ''; if (typeof v === 'object' || k === 'rincian_barang' || k === 'rincian_dkh') { const j = JSON.stringify(typeof v === 'object' ? v : jsonParseSafe(v, []) || []); return j === '[]' || j === '{}' ? '' : j; } const s = String(v).trim(); return s === '0' ? '' : s; }
/** Data sudah diubah orang lain: tampilkan isian yang berbeda, lalu pilih (PRD F5/D3). */
function bandingkan(id, o, alasan, asal, kini) {
  const abai = { id: 1, versi: 1, ceklis: 1, unregistered: 1, ai_info: 1, sumber_input: 1 };
  const beda = Object.keys(o).filter(k => !abai[k] && nilaiBanding(k, o[k]) !== nilaiBanding(k, asal[k]) && nilaiBanding(k, o[k]) !== nilaiBanding(k, kini[k]));
  const gabung = Object.assign({}, o, { versi: kini.versi });
  Object.keys(o).forEach(k => { if (!abai[k] && nilaiBanding(k, o[k]) === nilaiBanding(k, asal[k]) && kini[k] !== undefined) gabung[k] = kini[k]; });
  const lihat = (k, v) => v === '' || v === null || v === undefined ? 'kosong' : PAJAK.concat('nilai').indexOf(k) >= 0 ? rpText(v) : /^tgl_/.test(k) ? tglIndo(v) : k === 'tim_id' ? M.timKode(v) : k === 'pic_id' ? M.picKode(v) : String(v).slice(0, 160);
  const siapa = kini.updated_by || 'pengguna lain';
  if (!beda.length) { toast('info', 'Memakai data terbaru', siapa + ' sudah mengubah transaksi ini, dan isian Anda tidak berbeda.'); return; }
  modal({
    title: 'Transaksi ini baru diubah ' + siapa, icon: 'bi-people', size: 'lg', static: true,
    body: `<p>${beda.length} isian Anda berbeda dengan data terbaru. Pilih mana yang dipakai. Isian lain tetap mengikuti data terbaru.</p>
      <div class="tbl-wrap border rounded-3"><table class="tbl"><thead><tr><th scope="col">Isian</th><th scope="col">Data terbaru</th><th scope="col">Isian Anda</th></tr></thead><tbody>${beda.map(k => `<tr><td>${esc(FIELD_LABEL[k] || k)}</td><td>${esc(lihat(k, kini[k]))}</td><td><b>${esc(lihat(k, o[k]))}</b></td></tr>`).join('')}</tbody></table></div>`,
    buttons: [{ label: 'Pakai data terbaru', close: true }, { label: 'Pakai isian saya', cls: 'btn-primary', icon: 'bi-check2', onClick: (c) => { c.hide(); saveTrxOptimistic(id, gabung, alasan, kini); } }]
  });
}

// ── Ceklis kelengkapan (panel) ────────────────────────────────────────
App.trxCeklis = async function (id) {
  const w = await loadWs(), t = w && w.byId[id];
  if (!t) return;
  const req = M.wajib(t.jenis), i = tenggatInfo(Object.assign({}, pubRowFromTrx(t), { diajukan: 0 })), versi = t.versi;
  const dr = drawer({ title: 'Ceklis kelengkapan', icon: 'bi-ui-checks', kecil: true, body: `<div class="p-3 px-4">
    <div class="fw-bold mb-1">${esc(t.uraian)}</div><div class="small text-muted mb-3">${regTeks(t.no_register)}${i ? ` · batas ${i.kind === 'KELENGKAPAN' ? 'lengkap' : 'ajukan'} ${esc(tglIndo(i.dl))}` : ''} ${flagBadge(pubRowFromTrx(t))}</div>
    <div class="d-grid gap-2" id="ckList">${req.map(d => `<label class="file-item" style="cursor:pointer;min-height:48px"><input type="checkbox" class="form-check-input m-0" id="ck-${d}" ${t['dok_' + d] === true ? 'checked' : ''}><span class="fi-meta">${esc(M.dokNama(d))}</span></label>`).join('') || '<p class="text-muted">Jenis ini tidak punya dokumen wajib.</p>'}</div>
    ${req.length ? '<button type="button" class="btn btn-sm btn-ghost mt-2" id="ckSemua">Centang semua</button>' : ''}<div class="mt-3" id="ckRes" aria-live="polite"></div></div>`, kaki: '<button type="button" class="btn btn-outline" data-bs-dismiss="modal">Batal</button><button type="button" class="btn btn-primary" id="ckSave">Simpan ceklis</button>' });
  const cek = (d) => dr.el.querySelector('#ck-' + d).checked;
  const upd = () => { const k = req.filter(d => !cek(d)); dr.el.querySelector('#ckRes').innerHTML = k.length ? `${stKelBadge('BELUM_LENGKAP')} <span class="small ms-1">Kurang ${esc(k.map(M.dokNama).join(', '))}</span>` : badge('success', 'Lengkap, siap diajukan'); };
  dr.el.querySelectorAll('#ckList input').forEach(x => { x.onchange = upd; });
  if (req.length) dr.el.querySelector('#ckSemua').onclick = () => { req.forEach(d => { dr.el.querySelector('#ck-' + d).checked = true; }); upd(); };
  upd();
  dr.el.querySelector('#ckSave').onclick = () => {
    const ceklis = {}; req.forEach(d => { ceklis[d] = cek(d); });
    dr.hide();
    const before = rowsBefore([id]);
    req.forEach(d => { t['dok_' + d] = ceklis[d]; });
    t.ceklis_diupdate = true;
    localKelengkapan(t); wsUpsert(t); afterLocal([id]);
    Saving.start('Menyimpan ceklis…');
    trxQueue([id], () => api('trx.checklist', { id, ceklis, versi: versiKirim(id, versi) }, { silent: true })).then(r => {
      Saving.done(); S.verKita(r.trx);
      afterWrite({ rows: [r.trx] });
    }, (e) => {
      Saving.done(false); rowsRestore(before); afterLocal([id]);
      if (e.code === 'CONFLICT') { toast('warning', 'Ceklis belum tersimpan', 'Transaksi ini baru diubah orang lain. Data terbaru sudah dimuat, silakan cek lagi.'); Sync.run({ force: true }); }
      else toast('danger', 'Ceklis belum tersimpan', e.message);
    });
  };
};

// ── Tagging metode (US-A6) ────────────────────────────────────────────
App.trxMetode = function (ids) {
  const opts = M.metodeOpts();
  modal({
    title: 'Tag metode ' + ids.length + ' transaksi', icon: 'bi-tag',
    body: `<p class="small text-muted">Hanya berkas yang sudah lengkap dan belum masuk pengajuan. Nomor seri GUP diberikan saat BKU dibuat.</p>
      <div class="d-flex flex-column gap-2">${opts.map(o => `<label class="file-item" style="cursor:pointer"><input type="radio" name="mtd" value="${o.value}" class="form-check-input m-0"><span class="fi-meta"><b>${esc(o.label)}</b><div class="cell-sub">${M.metode(o.value).kelompok === 'LS' ? 'Lewat Pengajuan LS' : 'Lewat BKU GUP oleh Bendahara'}</div></span></label>`).join('')}
      <label class="file-item" style="cursor:pointer"><input type="radio" name="mtd" value="" class="form-check-input m-0"><span class="fi-meta"><b>Kosongkan metode</b></span></label></div>`,
    buttons: [{ label: 'Batal', close: true }, { label: 'Simpan', cls: 'btn-primary', icon: 'bi-check2', onClick: async (c) => {
      const sel = c.el.querySelector('input[name="mtd"]:checked');
      if (!sel) { toast('warning', 'Pilih metode'); return; }
      const metode = sel.value;
      // Optimistis: terapkan aturan yang sama dengan server pada data lokal
      const w = ws();
      const ok = ids.filter(i => { const t = w && w.byId[i]; return t && !t.batch_id && !t.terkunci && (!metode || t.status_kelengkapan === 'LENGKAP') && !(metode === 'GUP_OPS' && t.klasifikasi !== 'OPS'); });
      const before = rowsBefore(ok);
      ok.forEach(i => { w.byId[i].metode_perwab = metode; wsUpsert(w.byId[i]); });
      c.hide(); clearTblSel(); afterLocal();
      Saving.start('Menyimpan metode…');
      trxQueue(ids, () => api('trx.tagMethod', { ids, metode }, { silent: true })).then(r => {
        Saving.done();
        const done = (r.rows || []).map(x => x.id);
        rowsRestore(before, ok.filter(i => done.indexOf(i) < 0));
        afterWrite({ rows: r.rows || [] });
        toast(r.jumlah ? 'success' : 'warning', r.jumlah + ' transaksi ditag ' + (metode ? M.metodeNama(metode) : 'tanpa metode'), r.dilewati.length ? 'Dilewati: ' + r.dilewati.slice(0, 3).join('; ') + (r.dilewati.length > 3 ? '…' : '') : '');
      }, (e) => { Saving.done(false); rowsRestore(before); afterLocal(); toast('danger', 'Metode belum tersimpan', e.message); });
    } }]
  });
};

// ── Status SPP / SP2D (US-A9) ─────────────────────────────────────────
App.trxStatus = function (ids, preset) {
  const w = ws();
  const rows = ids.map(i => w && w.byId[i]).filter(Boolean);
  const anySpp = rows.find(r => r.no_spp);
  const needSpp = rows.some(r => !r.no_spp);
  const modes = [['SPP', 'No. SPP'], ['SP2D', 'SP2D']].concat(hasPerm('batch.bku') ? [['TF', 'Transfer']] : []).concat([['PROSES', 'Buka kunci']]);
  const start = modes.some(m => m[0] === preset) ? preset : 'SPP';
  modal({
    title: 'Status ' + ids.length + ' transaksi', icon: 'bi-patch-check',
    body: `<p class="small text-muted">Urutannya No. SPP, tanggal SP2D, lalu tanggal transfer oleh Bendahara. Setelah ada SPP, transaksi terkunci.</p>
      <div class="seg mb-3" style="grid-template-columns:repeat(${modes.length},1fr)" role="group" aria-label="Status baru" id="stSeg">${modes.map(m => `<button type="button" data-v="${m[0]}" class="${start === m[0] ? 'on' : ''}">${m[1]}</button>`).join('')}</div>
      <div class="row g-3" id="stFields"></div>`,
    onShow: (c) => {
      const draw = (s) => {
        c.el.querySelectorAll('#stSeg button').forEach(b => { b.classList.toggle('on', b.dataset.v === s); b.setAttribute('aria-pressed', b.dataset.v === s); });
        const sppField = `<div class="col-md-7"><label class="form-label" for="stNoSpp">No. SPP ${s === 'SPP' || needSpp ? '<span class="req">*</span>' : ''}</label><input class="form-control" id="stNoSpp" value="${attr(anySpp ? anySpp.no_spp : '')}" placeholder="00411/SPP/…"></div>`;
        c.el.querySelector('#stFields').innerHTML = s === 'PROSES' ? `<div class="col-12"><div class="alert-x warning"><div class="ai"><i class="bi bi-unlock"></i></div><div class="small">Transaksi kembali ke tahap Proses. Alasannya dicatat di log.</div></div></div>
          <div class="col-12"><label class="form-label" for="stAlasan">Alasan <span class="req">*</span></label><textarea class="form-control" id="stAlasan" rows="2"></textarea></div>`
          : s === 'SPP' ? sppField
          : s === 'SP2D' ? `${needSpp ? sppField : ''}<div class="col-md-5"><label class="form-label" for="stTglSp2d">Tanggal SP2D <span class="req">*</span></label><input type="date" class="form-control" id="stTglSp2d" value="${attr((rows.find(r => r.tgl_sp2d) || {}).tgl_sp2d || '')}"></div>`
          : `<div class="col-12"><div class="alert-x info"><div class="ai"><i class="bi bi-arrow-left-right"></i></div><div class="small">Hanya berlaku untuk ${rows.filter(r => r.status_perwab === 'SP2D').length} transaksi yang sudah SP2D.</div></div></div>
             <div class="col-md-6"><label class="form-label" for="stTglTf">Tanggal transfer <span class="req">*</span></label><input type="date" class="form-control" id="stTglTf" value="${attr(todayISO())}"></div>`;
        c._st = s;
      };
      c.el.querySelectorAll('#stSeg button').forEach(b => b.onclick = () => draw(b.dataset.v));
      draw(start);
    },
    buttons: [{ label: 'Batal', close: true }, { label: 'Simpan status', cls: 'btn-primary', icon: 'bi-check2', onClick: async (c) => {
      const s = c._st;
      const g = (x) => { const el = c.el.querySelector('#' + x); return el ? el.value.trim() : ''; };
      const p = { ids, status: s, no_spp: g('stNoSpp'), tgl_sp2d: g('stTglSp2d'), tgl_tf: g('stTglTf'), alasan: g('stAlasan') };
      if (s === 'SPP' && !p.no_spp && needSpp) { toast('warning', 'No. SPP wajib diisi'); return; }
      if (s === 'SP2D' && !p.tgl_sp2d) { toast('warning', 'Tanggal SP2D wajib diisi'); return; }
      if (s === 'SP2D' && needSpp && !p.no_spp) { toast('warning', 'Isi No. SPP terlebih dahulu', 'Sebagian transaksi belum memiliki No. SPP.'); return; }
      if (s === 'TF' && !p.tgl_tf) { toast('warning', 'Isi tanggal transfer'); return; }
      if (s === 'PROSES' && !p.alasan) { toast('warning', 'Alasan wajib diisi'); return; }
      if (s === 'PROSES' && !hasPerm('trx.edit_locked')) { toast('warning', 'Akses ditolak', 'Membuka kunci butuh hak "Ubah transaksi terkunci".'); return; }
      // Optimistis: terapkan aturan status yang sama dengan server pada data lokal
      const before = rowsBefore(ids);
      const touched = [];
      rows.forEach(r => {
        if (s === 'SPP') { const ns = p.no_spp || r.no_spp; if (!ns || (r.status_perwab === 'SP2D' && !hasPerm('trx.edit_locked'))) return; r.no_spp = ns; r.status_perwab = 'SPP'; }
        else if (s === 'SP2D') { const ns = p.no_spp || r.no_spp; if (!ns) return; r.no_spp = ns; r.tgl_sp2d = p.tgl_sp2d; r.status_perwab = 'SP2D'; r.flag_no_sp2d = false; }
        else if (s === 'TF') { if (r.status_perwab !== 'SP2D' || (r.tgl_sp2d && p.tgl_tf < r.tgl_sp2d)) return; r.tgl_tf = p.tgl_tf; r.tf_by = S.user.username; }
        else r.status_perwab = 'PROSES';
        r.terkunci = r.status_perwab !== 'PROSES';
        touched.push(r.id); wsUpsert(r);
      });
      c.hide(); clearTblSel(); afterLocal(touched);
      Saving.start('Menyimpan status…');
      trxQueue(ids, () => api('perwab.setStatus', p, { silent: true })).then(r => {
        Saving.done();
        const done = (r.rows || []).map(x => x.id);
        rowsRestore(before, touched.filter(i => done.indexOf(i) < 0));
        afterWrite({ rows: r.rows || [] });
        toast('success', r.jumlah + ' transaksi → ' + ({ SPP: 'SPP', SP2D: 'SP2D', TF: 'sudah transfer', PROSES: 'Proses' }[s]), r.gagal && r.gagal.length ? 'Gagal: ' + r.gagal.join('; ') : '');
      }, (e) => { Saving.done(false); rowsRestore(before); afterLocal(touched); toast('danger', 'Status belum tersimpan', e.message); });
    } }]
  });
};

// ── Hapus (soft delete) ───────────────────────────────────────────────
App.trxHapus = async function (ids) {
  const alasan = await confirmDialog({ title: 'Hapus ' + ids.length + ' transaksi?', message: 'Super Admin masih bisa memulihkannya. Yang sudah masuk pengajuan atau sudah SPP tidak ikut terhapus.', danger: true, confirmText: 'Hapus', reason: 'Alasan penghapusan', early: true });
  if (!alasan) return;
  // Hilang dari daftar seketika (optimistis); dikembalikan bila server menolak
  const w = ws();
  const before = rowsBefore(ids.filter(i => { const t = w && w.byId[i]; return t && t.status_perwab === 'PROSES' && !t.batch_id; }));
  const local = Object.keys(before);
  document.querySelectorAll('.panel-t.show').forEach(el => { try { const oc = bootstrap.Modal.getInstance(el); if (oc) oc.hide(); } catch (e) { /* abaikan */ } });
  clearTblSel();
  if (local.length) { wsRemove(local); afterLocal(); }
  Saving.start('Menghapus ' + ids.length + ' transaksi…');
  api('trx.delete', { ids, alasan }, { silent: true }).then(r => {
    Saving.done();
    toast('success', r.jumlah + ' transaksi dihapus');
    afterWrite({ removed: ids });
  }, (e) => {
    Saving.done(false);
    Object.keys(before).forEach(i => { const b = before[i]; b.dihapus = false; wsUpsert(b); });
    afterLocal();
    toast('danger', 'Transaksi belum terhapus', e.message);
  });
};
