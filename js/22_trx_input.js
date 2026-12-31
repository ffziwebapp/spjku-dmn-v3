/* ── 22 · INPUT TRANSAKSI: foto kuitansi · PDF Digika · isi manual ────── */
// Foto dan PDF hanya dipakai untuk mengisi formulir, lalu dibuang dari memori. Yang disimpan hanya datanya.

const INP_MAKS = 10, INP_SISI = 1600;
function inpBaru() { return { langkah: 'pintu', pintu: '', jenis: '', hal: [], files: [], form: null, status: null, conflicts: null, catatan: [], ceklis: {}, foto: null, ganda: null, aiPesan: '', membaca: false, saved: null, pilih: 0, besar: 1 }; }
function drafKunci() { return 'draf:' + uidKey() + ':' + S.ta; }
/** Simpan isian di perangkat (tanpa foto) agar tidak hilang bila pindah menu, ganti tema, atau peramban tertutup. */
const simpanDraf = debounce(() => {
  const st = S.state.inp;
  if (!st || st.langkah !== 'periksa' || !document.getElementById('tf')) return;
  st.form = readTrxForm('tf');
  if (st.foto) document.querySelectorAll('#tf [data-cek]').forEach(c => { st.foto.cek[c.dataset.cek] = c.checked; });
  Local.set(drafKunci(), { form: st.form, pintu: st.pintu, status: st.status, foto: st.foto, ceklis: st.form.ceklis || st.ceklis, catatan: st.catatan, sumber: st.sumber });
}, 350);
function hapusDraf() { Local.del(drafKunci()); }

PAGES['trx-input'] = (p) => {
  if (p && p.reset) { S.state.inp = null; S.params = {}; }
  withWs(async () => {
    if (!S.state.inp) {
      const d = await Local.get(drafKunci());
      if (S.route !== 'trx-input') return;
      S.state.inp = inpBaru();
      if (d && d.data && d.data.form && Object.keys(d.data.form).some(k => ['uraian', 'nilai', 'no_register', 'kode_anggaran', 'penerima'].indexOf(k) >= 0 && d.data.form[k])) Object.assign(S.state.inp, d.data, { langkah: 'periksa', hal: [], files: [], dariDraf: d.at });
    }
    if (p && p.pintu) { S.params = {}; const st = S.state.inp; if (st.langkah === 'pintu') { if (p.pintu === 'manual') { App.inpManual(); return; } st.pintu = p.pintu; } }
    renderInput();
  }, true);
};
App.inpReset = function () { inpBuang(S.state.inp); S.state.inp = inpBaru(); hapusDraf(); renderInput(); window.scrollTo({ top: 0 }); };
App.inpBuangDraf = async function () { if (await confirmDialog({ title: 'Buang isian ini?', message: 'Isian yang belum disimpan akan hilang.', confirmText: 'Buang', danger: true })) App.inpReset(); };
/** Buang foto dari memori. */
function inpBuang(st) { if (!st) return; (st.hal || []).forEach(h => { if (h.url) URL.revokeObjectURL(h.url); h.b64 = ''; }); st.hal = []; (st.files || []).forEach(f => { f.file = null; f.pages = null; try { if (f.doc) f.doc.destroy(); } catch (e) { /* abaikan */ } }); }

function renderInput() {
  const st = S.state.inp;
  if (S.route !== 'trx-input') return;
  setJudul('Input Transaksi', { pintu: 'Pilih cara mengisi. Foto dan PDF tidak disimpan', periksa: 'Periksa isian, lengkapi yang kosong, lalu simpan', selesai: 'Transaksi tercatat' }[st.langkah]);
  if (st.langkah === 'periksa') return renderPeriksa(st);
  if (st.langkah === 'selesai') return renderSelesai(st);
  if (!st.pintu) st.pintu = pintuAwal();
  const pintu = (k, icon, judul, ket) => `<button type="button" aria-pressed="${st.pintu === k}" data-fk="pt-${k}" onclick="${k === 'manual' ? 'App.inpManual()' : `App.inpPintu('${k}')`}"><span class="ic"><i class="bi ${icon}" aria-hidden="true"></i></span><span><b>${judul}</b><small>${ket}</small></span></button>`;
  const foto = st.pintu === 'foto', nOk = st.files.filter(f => f.status === 'ok').length;
  document.getElementById('view').innerHTML = `<div class="inp-2"><div class="min-w-0"><div class="pintu mb-3" role="group" aria-label="Cara mengisi">
      ${pintu('foto', 'bi-camera', 'Foto atau PDF pindaian', aiSiap() ? 'Kuitansi atau nota, dibaca AI' : 'Kuitansi, nota, atau faktur')}
      ${pintu('pdf', 'bi-file-earmark-pdf', 'PDF Digika', 'Dibaca di perangkat ini')}
      ${pintu('manual', 'bi-pencil', 'Isi manual', 'Ketik sendiri di formulir')}</div>
    <section class="card-x pad">
      <label class="dropzone besar" id="dz" for="dzInput"><i class="bi ${foto ? 'bi-images' : 'bi-file-earmark-arrow-up'}" aria-hidden="true"></i><span class="fw-bold d-block mt-2"><span class="hide-mobile">${foto ? 'Seret foto atau PDF ke sini, atau tekan untuk memilih' : 'Seret PDF Digika ke sini, atau tekan untuk memilih'}</span><span class="only-mobile">${foto ? 'Tekan untuk memilih foto atau PDF' : 'Tekan untuk memilih PDF Digika'}</span></span>
        <span class="small text-muted d-block">${foto ? `JPG, PNG, WebP, atau PDF. Paling banyak ${INP_MAKS} halaman untuk satu transaksi` : 'Boleh lebih dari satu berkas untuk transaksi yang sama, paling besar 10 MB per berkas'}</span>
        <input type="file" id="dzInput" class="visually-hidden" accept="${foto ? 'image/jpeg,image/png,image/webp,application/pdf,.pdf' : 'application/pdf,.pdf'}" multiple></label>
      ${foto ? '<label class="btn btn-primary w-100 mt-2 only-mobile" for="dzKamera"><i class="bi bi-camera" aria-hidden="true"></i> Potret sekarang</label><input type="file" id="dzKamera" aria-label="Potret sekarang" class="visually-hidden" accept="image/*" capture="environment">' : ''}
      ${foto && st.hal.length ? `<div class="foto-kecil mt-3" id="fotoKecil">${fotoKecil(st, true)}</div><p class="small text-muted mb-0">Urutkan halaman dengan tombol panah di bawah fotonya.</p>` : ''}
      ${!foto && st.files.length ? `<div class="file-list mt-3">${st.files.map(fileBaris).join('')}</div>` : ''}
      ${foto && !aiSiap() ? '<p class="small text-muted mt-3 mb-0"><i class="bi bi-info-circle" aria-hidden="true"></i> Baca foto otomatis belum dinyalakan Super Admin. Foto tetap bisa ditampilkan di samping formulir selama Anda mengetik.</p>' : ''}
      ${st.hal.length || nOk ? `<div class="d-flex gap-2 align-items-end flex-wrap mt-3 pt-3 border-top">
        <div style="flex:1 1 220px;max-width:320px"><label class="form-label" for="inpJenis">Jenis pengeluaran, bila sudah tahu</label><select id="inpJenis" class="form-select" onchange="App.inpJenis(this.value)">${selectOpts(['SPD', 'JP', 'PLSG', 'SKT'].map(j => ({ value: j, label: j + ' · ' + JENIS_NAMA[j] })), st.jenis, { empty: foto ? 'Biarkan dikenali sendiri' : 'Dikenali dari dokumen' })}</select></div>
        <button type="button" class="btn btn-primary ms-auto" onclick="${foto ? 'App.inpBaca()' : 'App.inpReview()'}">${foto ? (aiSiap() ? `Baca ${st.hal.length} halaman` : 'Lanjut mengisi') : 'Periksa isian'} <i class="bi bi-arrow-right" aria-hidden="true"></i></button></div>` : ''}
      ${!st.hal.length && !st.files.length ? `<ol class="inp-langkah">${[foto ? 'Pilih foto kuitansi, nota, atau faktur' : 'Pilih PDF dari Digika', 'Periksa isiannya, yang meragukan diberi tanda', 'Simpan. Yang disimpan datanya, berkasnya dibuang'].map((x, i) => `<li><b>${i + 1}</b><span>${x}</span></li>`).join('')}</ol>` : ''}
    </section>${inpSering()}</div><aside class="inp-sisi" aria-label="Catatan Anda">${inpRingkas()}${inpTerakhir()}</aside></div>`;
  const inp = document.getElementById('dzInput'), dz = document.getElementById('dz'), kam = document.getElementById('dzKamera');
  if (!inp) return;
  inp.onchange = () => { App.inpTambah([...inp.files]); inp.value = ''; };
  if (kam) kam.onchange = () => { App.inpTambah([...kam.files]); kam.value = ''; };
  ['dragenter', 'dragover'].forEach(e => dz.addEventListener(e, ev => { ev.preventDefault(); dz.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(e => dz.addEventListener(e, ev => { ev.preventDefault(); dz.classList.remove('over'); }));
  dz.addEventListener('drop', ev => App.inpTambah([...(ev.dataTransfer.files || [])]));
}
/** Pintu yang langsung terbuka: yang terakhir dipakai di perangkat ini. */
function pintuAwal() { const k = store.get('pintu', ''); return k === 'foto' || k === 'pdf' ? k : aiSiap() ? 'foto' : 'pdf'; }
/** Transaksi yang dicatat pengguna ini, terbaru di atas. */
function trxSaya() { const w = ws(), u = S.user; return w ? w.trx.filter(t => t.created_by === u.username).sort((a, b) => cmp(b.created_at, a.created_at)) : []; }
function inpRingkas() {
  const l = trxSaya(), h = todayISO(), hari = l.filter(t => String(t.created_at).slice(0, 10) === h), bulan = l.filter(t => String(t.created_at).slice(0, 7) === h.slice(0, 7)), kurang = l.filter(t => t.status_perwab === 'PROSES' && t.status_kelengkapan !== 'LENGKAP').length;
  const k = (label, n, ket) => `<div><small>${label}</small><b class="angka">${fmtNum(n)}</b><span>${ket}</span></div>`;
  return `<section class="card-x pad"><h2 class="judul-kartu">Input saya</h2><div class="inp-angka">${k('Hari ini', hari.length, hari.length ? rpShort(sumBy(hari, t => t.nilai)) : 'belum ada')}${k('Bulan ini', bulan.length, bulan.length ? rpShort(sumBy(bulan, t => t.nilai)) : 'belum ada')}${k('Belum lengkap', kurang, kurang ? 'perlu ceklis' : 'aman')}</div>
    ${kurang ? `<button type="button" class="btn btn-sm btn-outline w-100 mt-3" onclick="App.go('trx-antrian',{mine:true})">Buka antrian kelengkapan</button>` : ''}</section>`;
}
/** Lima catatan terakhir. "Pakai lagi" menyalin isinya ke formulir baru, tinggal mengisi register, tanggal, dan nilai. */
function inpTerakhir() {
  const saya = trxSaya(), l = (saya.length ? saya : ((ws() || {}).trx || []).slice().sort((a, b) => cmp(b.created_at, a.created_at))).slice(0, 5);
  return `<section class="card-x"><div class="card-h"><h2 class="judul-kartu">${saya.length ? 'Terakhir Anda catat' : 'Terakhir dicatat'}</h2></div>${l.length ? `<ul class="inp-akhir">${l.map(t => `<li><button type="button" class="ia-buka" onclick="App.trxDetail('${t.id}')"><b class="clamp-2">${esc(t.uraian)}</b><small>${esc(t.jenis)} · ${esc(tglPendek(t.created_at))} · ${rpShort(t.nilai)}</small></button><button type="button" class="btn btn-xs btn-outline" onclick="App.inpSalin('${t.id}')" aria-label="Pakai lagi isian ${attr(t.uraian)}">Pakai lagi</button></li>`).join('')}</ul>` : `<div class="card-b">${emptyState('bi-receipt', 'Belum ada transaksi', 'Yang Anda simpan akan muncul di sini.')}</div>`}</section>`;
}
/** Kode anggaran yang paling sering dipakai pengguna ini beserta sisa pagunya. */
function inpSering() {
  const d = snap(), n = groupSum(trxSaya().slice(0, 200), t => t.kode_anggaran), l = Object.keys(n).filter(k => k && d.angIdx[k]).sort((a, b) => n[b] - n[a]).slice(0, 4);
  if (!l.length) return '';
  const pakai = {}; d.trx.forEach(t => { if (l.indexOf(t.kode) >= 0) pakai[t.kode] = (pakai[t.kode] || 0) + t.nilai; });
  return `<section class="card-x pad mt-3"><h2 class="judul-kartu mb-1">Mulai dari kode yang sering dipakai</h2><p class="small text-muted mb-3">Formulir manual terbuka dengan kode, tim, dan PIC sudah terisi.</p><div class="inp-kode">${l.map(k => { const a = d.angIdx[k], sisa = a.efektif - (pakai[k] || 0); return `<button type="button" onclick="App.inpKode('${attr(k)}')"><b class="clamp-2">${esc(a.u_akun)}</b><span class="mono">${esc(k)}</span><small class="${sisa < 0 ? 'neg' : ''}">Sisa ${rpShort(sisa)}</small></button>`; }).join('')}</div></section>`;
}
function inpMulai(form, pesan) {
  inpBuang(S.state.inp); S.state.inp = Object.assign(inpBaru(), { pintu: 'manual', langkah: 'periksa', form, sumber: 'MANUAL' });
  renderInput(); window.scrollTo({ top: 0 }); if (pesan) toast('info', pesan[0], pesan[1]);
  const el = document.getElementById(form.jenis ? 'tf-no_register' : 'tf-jenis'); if (el) el.focus({ preventScroll: true });
}
App.inpKode = function (k) { inpMulai({ jenis: '', kode_anggaran: k }); };
App.inpSalin = function (id) {
  const t = ws() && ws().byId[id], o = {}; if (!t) return;
  ['jenis', 'sub_tag_plsg', 'uraian', 'tempat', 'kode_anggaran', 'penerima', 'nama_penyedia', 'nama_narasumber', 'tim_id', 'pic_id', 'jumlah_pelaksana', 'jumlah_anggota', 'uraian_sk', 'uraian_sk_ringkas', 'no_sk', 'tgl_sk'].forEach(k => { if (t[k]) o[k] = t[k]; });
  inpMulai(o, ['Isian disalin', 'Lengkapi nomor register, tanggal, dan nilainya.']);
};
App.inpPintu = function (k) { S.state.inp.pintu = k; store.set('pintu', k); renderInput(); const b = document.querySelector(`[data-fk="pt-${k}"]`); if (b) b.focus(); };
App.inpJenis = function (j) { const st = S.state.inp; st.jenis = j; st.files.forEach(f => { if (f.status === 'ok' && f.pages) f.parsed = DigikaParser.parse(f.pages, j || undefined); }); };
App.inpManual = function () { const st = S.state.inp; Object.assign(st, { pintu: 'manual', langkah: 'periksa', form: { jenis: st.jenis }, status: null, conflicts: null, foto: null, ceklis: {}, catatan: [], sumber: 'MANUAL' }); renderInput(); window.scrollTo({ top: 0 }); };
/** Kembali memilih cara; isian yang sudah diketik tetap disimpan sampai diganti. */
App.inpBack = function () { const st = S.state.inp; try { st.form = readTrxForm('tf'); } catch (e) { /* abaikan */ } st.langkah = 'pintu'; if (st.pintu === 'manual') st.pintu = ''; renderInput(); };

// ── Berkas ────────────────────────────────────────────────────────────
function fileBaris(f, i) {
  const s = f.status === 'reading' ? '<span class="small text-muted"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Membaca…</span>' : f.status === 'ok' ? badge('success', (f.parsed.jenis || 'Teks') + ' terbaca') : badge('danger', 'Belum terbaca');
  return `<div class="file-item flex-wrap"><i class="bi bi-file-earmark-pdf" aria-hidden="true"></i><div class="fi-meta"><div class="ellipsis fw-semibold">${esc(f.name)}</div>${f.err ? `<div class="small neg">${esc(f.err)}</div>` : ''}</div>${s}<button type="button" class="buka" onclick="App.inpHapusFile(${i})" aria-label="Keluarkan ${attr(f.name)}"><i class="bi bi-x-lg" aria-hidden="true"></i></button></div>`;
}
App.inpHapusFile = function (i) { S.state.inp.files.splice(i, 1); renderInput(); };
App.inpTambah = async function (files) {
  const st = S.state.inp;
  for (const file of files) {
    const pdf = /pdf/.test(file.type) || /\.pdf$/i.test(file.name);
    if (file.size > 25 * 1024 * 1024) { toast('warning', 'Berkas terlalu besar', file.name + ' lebih dari 25 MB.'); continue; }
    if (/heic|heif/i.test(file.type + file.name)) { toast('warning', 'Format HEIC belum bisa dibaca', 'Ubah dulu ke JPG, atau potret lewat tombol Potret sekarang.'); continue; }
    try {
      if (st.pintu === 'pdf') {
        if (!pdf) { toast('warning', 'Bukan PDF', 'Untuk foto, pakai pilihan Foto atau PDF pindaian.'); continue; }
        const f = { file, name: file.name, status: 'reading' };
        st.files.push(f); renderInput();
        await bacaPdfDigika(f, st);
        renderInput();
      } else if (pdf) { toast('info', 'Menyiapkan halaman PDF…'); await pdfKeGambar(file, st); renderInput(); }
      else {
        if (!/^image\//.test(file.type)) { toast('warning', 'Format tidak didukung', file.name + ' bukan foto atau PDF.'); continue; }
        if (st.hal.length >= INP_MAKS) { toast('warning', 'Sudah ' + INP_MAKS + ' halaman', 'Satu transaksi paling banyak ' + INP_MAKS + ' halaman.'); break; }
        st.hal.push(await kecilkan(await createImageBitmap(file, { imageOrientation: 'from-image' }))); renderInput();
      }
    } catch (e) { console.error(e); toast('danger', 'Berkas tidak bisa dibuka', file.name + ' mungkin rusak. Coba berkas lain.'); }
  }
};
/** Perkecil ke sisi terpanjang 1.600 piksel, JPEG mutu 80%. Sekaligus menilai apakah fotonya terlalu gelap. */
async function kecilkan(src, putar) {
  const w0 = src.width, h0 = src.height, k = Math.min(1, INP_SISI / Math.max(w0, h0)), w = Math.round(w0 * k), h = Math.round(h0 * k), c = document.createElement('canvas'), miring = putar % 180 !== 0 && putar;
  c.width = miring ? h : w; c.height = miring ? w : h;
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  if (putar) { x.translate(c.width / 2, c.height / 2); x.rotate(putar * Math.PI / 180); x.drawImage(src, -w / 2, -h / 2, w, h); } else x.drawImage(src, 0, 0, w, h);
  if (src.close) src.close();
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .8));
  const kecil = document.createElement('canvas'); kecil.width = kecil.height = 24; const kx = kecil.getContext('2d'); kx.drawImage(c, 0, 0, 24, 24);
  const px = kx.getImageData(0, 0, 24, 24).data; let terang = 0; for (let i = 0; i < px.length; i += 4) terang += .3 * px[i] + .59 * px[i + 1] + .11 * px[i + 2];
  return { id: uid(), url: URL.createObjectURL(blob), blob, w: c.width, h: c.height, gelap: terang / (px.length / 4) < 55 };
}
async function pdfKeGambar(file, st) {
  const lib = await ensurePdfJs(), doc = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false }).promise;
  for (let i = 1; i <= doc.numPages; i++) {
    if (st.hal.length >= INP_MAKS) { toast('warning', 'Hanya ' + INP_MAKS + ' halaman pertama yang dipakai'); break; }
    const pg = await doc.getPage(i), v1 = pg.getViewport({ scale: 1 }), vp = pg.getViewport({ scale: INP_SISI / Math.max(v1.width, v1.height) }), c = document.createElement('canvas');
    c.width = vp.width; c.height = vp.height;
    await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
    st.hal.push(await kecilkan(c));
  }
  doc.destroy();
}
async function bacaPdfDigika(f, st) {
  try {
    if (f.file.size > 10 * 1024 * 1024) throw new Error('Lebih dari 10 MB.');
    const lib = await ensurePdfJs(), r = await pdfToPages(lib, new Uint8Array(await f.file.arrayBuffer()));
    f.pages = r.pages; f.doc = r.doc;
    if (!r.pages.join('').trim()) {                                   // hasil pindai tanpa teks → pindah ke jalur foto
      st.files = st.files.filter(x => x !== f); st.pintu = 'foto';
      await pdfKeGambar(f.file, st);
      toast('info', 'PDF ini hasil pindaian', 'Halamannya dipindahkan ke pilihan foto.');
      return;
    }
    f.parsed = DigikaParser.parse(f.pages, st.jenis || undefined);
    if (!f.parsed.jenis) throw new Error('Jenis dokumennya tidak dikenali. Pilih jenis pengeluaran di bawah, atau isi manual.');
    f.status = 'ok';
  } catch (e) { f.status = 'err'; f.err = e.message; }
}
function fotoKecil(st, atur) {
  return st.hal.map((h, i) => `<div class="fk-satu"><button type="button" class="${!atur && st.pilih === i ? 'on' : ''}" onclick="App.fotoPilih(${i})" aria-label="Halaman ${i + 1}${h.gelap ? ', terlalu gelap' : ''}"><img src="${h.url}" alt=""><span class="no">${i + 1}</span>${h.gelap ? '<span class="gl"><i class="bi bi-exclamation-triangle-fill" aria-hidden="true"></i></span>' : ''}</button>
    ${atur ? `<div class="fk-alat"><button type="button" onclick="App.fotoGeser(${i},-1)" ${i ? '' : 'disabled'} aria-label="Majukan halaman ${i + 1}"><i class="bi bi-chevron-left" aria-hidden="true"></i></button><button type="button" onclick="App.fotoPutar(${i})" aria-label="Putar halaman ${i + 1}"><i class="bi bi-arrow-clockwise" aria-hidden="true"></i></button><button type="button" onclick="App.fotoHapus(${i})" aria-label="Hapus halaman ${i + 1}"><i class="bi bi-trash3" aria-hidden="true"></i></button><button type="button" onclick="App.fotoGeser(${i},1)" ${i < st.hal.length - 1 ? '' : 'disabled'} aria-label="Mundurkan halaman ${i + 1}"><i class="bi bi-chevron-right" aria-hidden="true"></i></button></div>` : ''}</div>`).join('') +
    (atur && st.hal.some(h => h.gelap) ? '<p class="small neg w-100 mb-0">Halaman bertanda segitiga terlalu gelap. Sebaiknya potret ulang.</p>' : '');
}
App.fotoGeser = function (i, d) { const h = S.state.inp.hal; const x = h.splice(i, 1)[0]; h.splice(i + d, 0, x); renderInput(); };
App.fotoHapus = function (i) { const h = S.state.inp.hal.splice(i, 1)[0]; URL.revokeObjectURL(h.url); renderInput(); };
App.fotoPutar = async function (i) { const st = S.state.inp, h = st.hal[i], b = await kecilkan(await createImageBitmap(h.blob), 90); URL.revokeObjectURL(h.url); st.hal[i] = b; if (st.langkah === 'periksa') gambarFoto(); else renderInput(); };
App.fotoPilih = function (i) { const st = S.state.inp; st.pilih = i; if (st.langkah === 'periksa') gambarFoto(); };
App.fotoBesar = function (d) { const st = S.state.inp; st.besar = d ? Math.max(1, Math.min(4, st.besar + d)) : 1; gambarFoto(); };

// ── Baca foto dengan AI ───────────────────────────────────────────────
App.inpBaca = async function () {
  const st = S.state.inp;
  Object.assign(st, { langkah: 'periksa', form: st.form && st.form.uraian ? st.form : { jenis: st.jenis }, status: null, conflicts: null, catatan: [], ceklis: {}, foto: null, ganda: null, aiPesan: '', pilih: 0, besar: 1, sumber: 'MANUAL' });
  if (!aiSiap()) { renderInput(); window.scrollTo({ top: 0 }); return; }
  st.membaca = true;
  renderInput(); window.scrollTo({ top: 0 });
  try {
    const halaman = [];
    for (const h of st.hal) halaman.push({ mime: 'image/jpeg', b64: await fileToB64(h.blob) });
    const r = await api('trx.bacaAi', { halaman, jenis: st.jenis }, { silent: true, timeout: 150000 });
    if (S.state.inp !== st) return;
    pakaiHasilFoto(st, r);
  } catch (e) { st.aiPesan = e.message; }
  st.membaca = false;
  if (S.route === 'trx-input' && S.state.inp === st) { renderInput(); umumkan(st.aiPesan ? 'Foto belum terbaca. ' + st.aiPesan : 'Foto selesai dibaca. Periksa isiannya.'); simpanDraf(); }
  else if (S.state.inp === st) toast(st.aiPesan ? 'warning' : 'success', st.aiPesan ? 'Foto belum terbaca' : 'Foto selesai dibaca', st.aiPesan || 'Isian menunggu diperiksa.', 12000, { label: 'Buka', fn: () => go('trx-input') });
};
/** Tabel Digika yang disalin AI dibaca ulang dengan DigikaParser, aturan yang sama dengan PDF Digika. */
function bacaBarisDigika(st, x) {
  if (!x.digika || !(x.baris || []).length) return null;
  const teks = x.baris.map(b => b.isi ? b.label + ' : ' + b.isi : b.label).join('\n');
  const p = DigikaParser.parse([teks], st.jenis || DigikaParser.detectJenis(teks) || x.jenis || undefined);
  return p.jenis ? p : null;
}
/** Isian AI masuk ke formulir dengan tanda; kode anggaran hanya disarankan, nilai & tanggal harus dicocokkan pengguna. */
function pakaiHasilFoto(st, r) {
  const x = r.isian, dk = bacaBarisDigika(st, x), f = { jenis: st.jenis || (dk && dk.jenis) || x.jenis || '' }, dari = {}, ragu = {};
  const isi = (k, v) => { if (v || v === 0 && k === 'nilai') { f[k] = v; if (v) dari[k] = 1; } };
  ['no_kuitansi', 'tgl_kuitansi', 'nama_penyedia', 'penerima', 'uraian', 'nilai'].concat(PAJAK).forEach(k => isi(k, x[k]));
  if (x.tgl_kuitansi && !x.digika) { f.tgl_mulai = f.tgl_selesai = x.tgl_kuitansi; dari.tgl_mulai = dari.tgl_selesai = 1; }
  ['no_register', 'tgl_dokumen', 'tgl_mulai', 'tgl_selesai', 'tempat', 'no_st', 'tgl_st'].forEach(k => isi(k, x[k]));
  if (x.jumlah_orang) isi(f.jenis === 'SKT' ? 'jumlah_anggota' : 'jumlah_pelaksana', x.jumlah_orang);
  if (f.tgl_mulai && !f.tgl_selesai) { f.tgl_selesai = f.tgl_mulai; dari.tgl_selesai = 1; }
  // Dokumen Digika: tabelnya dibaca dengan aturan yang sama seperti PDF Digika, jadi hasilnya didahulukan
  if (dk) Object.keys(dk.fields).forEach(k => { if (k !== 'kode_anggaran') isi(k, dk.fields[k].value); });
  if (dk && f.jenis === 'PLSG' && dk.subTagSaran) f.sub_tag_plsg = dk.subTagSaran;
  if ((x.rincian_barang || []).length) { f.rincian_barang = x.rincian_barang; dari.rincian_barang = 1; }
  if (!st.jenis && f.jenis) dari.jenis = 1;
  (r.ragu || []).forEach(q => { ragu[q.kolom === 'terbilang' ? 'nilai' : q.kolom] = q.alasan; });
  dari.nilai = 1;
  if (ragu.tgl_kuitansi) { ragu.tgl_mulai = ragu.tgl_kuitansi; dari.tgl_mulai = dari.tgl_kuitansi = 1; }
  st.form = f; st.ganda = r.ganda || null; st.sumber = 'FOTO';
  st.foto = { dari, ragu, cek: f.jenis === 'PLSG' && !x.digika ? { nilai: false, tgl_kuitansi: false } : { nilai: false, tgl_mulai: false }, saranKode: x.kode_anggaran || (dk && dk.fields.kode_anggaran && (snap() || { angIdx: {} }).angIdx[dk.fields.kode_anggaran.value] ? dk.fields.kode_anggaran.value : ''), dokumen: x.dokumen || [], sisa: r.sisa_harian, model: r.model, nRagu: Object.keys(ragu).filter(k => ['tgl_mulai', 'terbilang'].indexOf(k) < 0).length };
}
App.inpReview = function () {
  const st = S.state.inp, m = DigikaParser.merge(st.files.filter(f => f.status === 'ok').map(f => f.parsed)), form = { jenis: st.jenis || m.jenis || '' }, status = {};
  Object.keys(m.fields).forEach(k => { form[k] = m.fields[k].value; status[k] = m.fields[k].status; });
  if (form.jenis === 'PLSG' && !form.sub_tag_plsg) form.sub_tag_plsg = m.subTagSaran || '';
  if (m.dkh && m.dkh.length) form.rincian_dkh = m.dkh;
  const catatan = m.catatan.slice();
  if (st.jenis && m.jenis && st.jenis !== m.jenis) catatan.unshift('Jenis yang dipilih ' + st.jenis + ', sedangkan dokumennya terbaca ' + m.jenis + '.');
  Object.assign(st, { langkah: 'periksa', form, status, conflicts: m.conflicts, ceklis: m.ceklis, catatan, foto: null, sumber: 'OTOMATIS', subTagNote: form.jenis === 'PLSG' && !m.subTagSaran && m.dkh.length ? 'Rinciannya campuran makan dan kudapan. Pilih salah satu.' : '' });
  renderInput(); window.scrollTo({ top: 0 }); simpanDraf();
};

// ── Periksa isian ─────────────────────────────────────────────────────
function renderPeriksa(st) {
  const adaFoto = st.hal.length > 0, adaPdf = st.files.some(f => f.status === 'ok' && f.doc), dua = adaFoto || adaPdf, info = (jenis, icon, judul, isi) => `<div class="alert-x ${jenis} mb-3"><div class="ai"><i class="bi ${icon}" aria-hidden="true"></i></div><div><b>${judul}</b><div class="small">${isi}</div></div></div>`;
  document.getElementById('view').innerHTML = `
    ${st.dariDraf ? `<div class="alert-x info mb-3"><div class="ai"><i class="bi bi-clock-history" aria-hidden="true"></i></div><div class="flex-grow-1"><b>Isian terakhir Anda dikembalikan</b><div class="small">${st.pintu === 'foto' ? 'Fotonya tidak ikut disimpan. ' : ''}Lanjutkan, atau buang bila tidak dipakai.</div></div><button type="button" class="btn btn-sm btn-outline" onclick="App.inpBuangDraf()">Buang isian</button></div>` : ''}
    ${st.aiPesan ? info('warning', 'bi-camera', 'Foto belum terbaca', esc(st.aiPesan) + ' Fotonya tetap tampil di sini, jadi isian bisa diketik sambil melihatnya.' + (aiSiap() ? ' <button type="button" class="btn btn-xs btn-outline ms-1" onclick="App.inpBaca()">Baca lagi</button>' : '')) : ''}
    ${st.ganda ? info('warning', 'bi-files', 'Mungkin sudah pernah dicatat', `${st.ganda.sebab === 'register' ? 'Nomor register ini sudah dipakai' : 'Kuitansi dengan nomor dan nilai yang sama ada'} di ${esc(isUnreg(st.ganda.no_register) ? 'transaksi tanpa register' : st.ganda.no_register)}: ${esc(st.ganda.uraian)}. <button type="button" class="btn btn-xs btn-outline ms-1" onclick="App.trxDetail('${st.ganda.id}')">Lihat</button>`) : ''}
    ${(st.catatan || []).length ? info('warning', 'bi-exclamation-triangle', 'Perlu dicek', `<ul class="mb-0 ps-3">${st.catatan.map(c => `<li>${esc(c)}</li>`).join('')}</ul>`) : ''}
    <div class="${dua ? 'foto-2' : ''}">${dua ? `<section class="card-x pad foto-panel" id="fotoPanel" aria-label="${adaFoto ? 'Foto' : 'Dokumen'}"></section>` : ''}
      <section class="card-x" aria-label="Formulir transaksi"><div class="card-b pt-3" id="inpForm">${st.membaca ? `<div class="baca-ai" role="status"><span class="il-spin" aria-hidden="true"></span><div><b>Membaca ${st.hal.length} halaman…</b><div class="small text-muted">Biasanya selesai dalam 10 sampai 30 detik. Anda boleh membuka menu lain, hasilnya tetap menunggu di sini.</div></div></div>${'<div class="sk sk-line"></div>'.repeat(7)}` : ''}</div>
        ${st.membaca ? '' : `<div class="sticky-actions"><button type="button" class="btn btn-outline" onclick="App.inpBack()">Kembali</button><button type="button" class="btn btn-primary" id="inpSave" onclick="App.inpSave()">Simpan transaksi</button></div>`}</section></div>`;
  if (adaFoto) gambarFoto(); else if (adaPdf) gambarPdf(st);
  if (st.membaca) return;
  mountTrxForm('inpForm', st.form || {}, { id: 'tf', status: st.status, conflicts: st.conflicts, foto: st.foto, showCeklis: true, allowUnreg: st.sumber !== 'OTOMATIS', ceklis: (st.form && st.form.ceklis) || st.ceklis || {}, ceklisSaran: !!Object.keys(st.ceklis || {}).length && st.sumber === 'OTOMATIS', subTagNote: st.subTagNote });
  if (st.foto) document.getElementById('inpForm').insertAdjacentHTML('afterbegin', `<p class="small text-muted mb-3"><i class="bi bi-stars" aria-hidden="true"></i> Diisi dari foto${st.foto.dokumen.length ? ' (' + esc(st.foto.dokumen.join(', ').toLowerCase()) + ')' : ''}. ${st.foto.nRagu ? `<b>${st.foto.nRagu} isian</b> bertanda kuning perlu diperiksa.` : 'Tidak ada yang meragukan, tetapi nilai dan tanggal tetap perlu dicocokkan.'}${st.foto.sisa !== undefined ? ` Sisa hari ini ${fmtNum(st.foto.sisa)} kali baca.` : ''}</p>`);
  const h = document.getElementById('inpForm');
  h.addEventListener('input', simpanDraf); h.addEventListener('change', simpanDraf);
  if ((st.form || {}).no_register) App.tfDup('tf');
}
function gambarFoto() {
  const st = S.state.inp, el = document.getElementById('fotoPanel'), h = st.hal[st.pilih] || st.hal[0];
  if (!el || !h) return;
  const b = (icon, teks, fn, off) => `<button type="button" class="buka" onclick="${fn}" aria-label="${teks}" title="${teks}" ${off ? 'disabled' : ''}><i class="bi ${icon}" aria-hidden="true"></i></button>`;
  el.innerHTML = `<div class="d-flex align-items-center mb-2"><b class="flex-grow-1">Halaman ${st.pilih + 1} dari ${st.hal.length}</b>${b('bi-zoom-out', 'Perkecil', 'App.fotoBesar(-1)', st.besar <= 1)}${b('bi-zoom-in', 'Perbesar', 'App.fotoBesar(1)', st.besar >= 4)}${b('bi-arrow-clockwise', 'Putar', `App.fotoPutar(${st.pilih})`)}</div>
    <div class="foto-besar" tabindex="0" aria-label="Foto, bisa digulir"><img src="${h.url}" alt="Foto dokumen halaman ${st.pilih + 1}" style="width:${st.besar * 100}%;max-width:none"></div>${st.hal.length > 1 ? `<div class="foto-kecil">${fotoKecil(st)}</div>` : ''}`;
}
async function gambarPdf(st) {
  const el = document.getElementById('fotoPanel');
  el.innerHTML = '<b class="d-block mb-2">Dokumen Digika</b><div class="foto-besar" tabindex="0" aria-label="Dokumen, bisa digulir"></div>';
  const kotak = el.querySelector('.foto-besar');
  for (const f of st.files.filter(x => x.status === 'ok' && x.doc)) for (let p = 1; p <= Math.min(f.doc.numPages, 8); p++) {
    if (!document.contains(kotak)) return;
    try {
      const pg = await f.doc.getPage(p), vp = pg.getViewport({ scale: 1.4 }), c = document.createElement('canvas');
      c.width = vp.width; c.height = vp.height; c.style.cssText = 'width:100%;height:auto;margin-bottom:10px'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', f.name + ' halaman ' + p);
      kotak.appendChild(c); await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
    } catch (e) { return; }
  }
}

// ── Simpan ────────────────────────────────────────────────────────────
/** Layar "tersimpan" langsung tampil, server menyimpan di latar. Bila ditolak, formulir dibuka lagi lengkap dengan isiannya. */
App.inpSave = async function () {
  const st = S.state.inp, o = readTrxForm('tf');
  if (!validateTrxForm('tf', o)) { umumkan('Masih ada isian yang perlu diperbaiki.'); return; }
  const w = ws(), dup = w && o.no_register && w.trx.find(x => String(x.no_register).toUpperCase() === String(o.no_register).toUpperCase());
  if (dup) { App.tfDup('tf'); const el = document.getElementById('tf-no_register'); el.classList.add('is-invalid'); el.scrollIntoView({ block: 'center' }); el.focus({ preventScroll: true }); return; }
  if (st.ganda && !(await confirmDialog({ title: 'Mungkin sudah pernah dicatat', message: st.ganda.sebab === 'register' ? 'Nomor register di foto ini sudah dipakai transaksi lain. Tetap simpan sebagai transaksi baru?' : 'Kuitansi dengan nomor dan nilai yang sama sudah ada. Tetap simpan sebagai transaksi baru?', confirmText: 'Tetap simpan' }))) return;
  if (!(await setujuMinus(o))) return;
  if (st.foto) st.foto.cek = Object.keys(st.foto.cek).reduce((a, k) => (a[k] = true, a), {});
  o.sumber_input = st.sumber === 'FOTO' ? 'AI' : st.sumber || 'MANUAL';
  if (st.foto) o.ai_info = { model: st.foto.model, ragu: Object.keys(st.foto.ragu), diubah: Object.keys(st.foto.dari).filter(k => k !== 'rincian_barang' && nilaiBanding(k, o[k]) !== nilaiBanding(k, st.form[k])) };
  st.form = o; st.saved = Object.assign({ pending: true }, o); st.langkah = 'selesai';
  renderInput(); window.scrollTo({ top: 0 });
  const mine = st, here = () => S.route === 'trx-input' && S.state.inp === mine;
  Saving.start('Menyimpan transaksi…');
  api('trx.save', { trx: o }, { silent: true }).then(r => {
    Saving.done(); mine.saved = r.trx; hapusDraf(); inpBuang(mine);
    afterWrite({ rows: [r.trx], rerender: false });
    if (here()) renderInput(); else toast('success', 'Transaksi tersimpan', rpText(r.trx.nilai));
  }, (e) => {
    Saving.done(false);
    const buka = () => {
      mine.langkah = 'periksa'; mine.saved = null; S.state.inp = mine;
      if (S.route === 'trx-input') renderInput(); else go('trx-input');
      setTimeout(() => { simpanDraf(); if (e.code === 'DUPLICATE') { const box = document.getElementById('tf-dup'), el = document.getElementById('tf-no_register'); if (box) box.innerHTML = `<div class="alert-x danger"><div class="ai"><i class="bi bi-files" aria-hidden="true"></i></div><div><b>Nomor register ini sudah dipakai</b><div class="small">${esc(e.message)}</div></div></div>`; if (el) { el.classList.add('is-invalid'); el.focus(); } } }, 60);
    };
    if (here()) { buka(); toast('danger', 'Transaksi belum tersimpan', e.message + ' Isian Anda masih ada.'); }
    else toast('danger', 'Transaksi belum tersimpan', String(o.uraian || '').slice(0, 60) + '. ' + e.message, 15000, { label: 'Buka lagi', fn: buka });
  });
};
function renderSelesai(st) {
  const t = st.saved, lengkap = t.status_kelengkapan === 'LENGKAP', p = t.pending ? null : pubRowFromTrx(t);
  document.getElementById('view').innerHTML = `<section class="card-x pad selesai"><span class="k-icon ${t.pending ? 'tone-primary' : 'tone-success'}"><i class="bi ${t.pending ? 'bi-send-check' : 'bi-check-lg'}" aria-hidden="true"></i></span>
    <h2 role="status">${t.pending ? 'Transaksi dicatat' : 'Transaksi tersimpan'}</h2><p class="mb-1 fw-semibold">${esc(t.uraian)}</p>
    <p class="text-muted">${t.unregistered || isUnreg(t.no_register) ? 'Nomor register menyusul' : esc(t.no_register || 'Nomor register otomatis')} · <b class="angka">${rpText(t.nilai)}</b>${p ? '<br>' + (lengkap ? 'Berkas lengkap, siap diajukan.' : 'Berkas belum lengkap. Batasnya ' + esc(tglIndo(t.deadline_kelengkapan)) + '.') : '<br>Sedang dikirim ke server. Anda bisa langsung input lagi atau membuka menu lain.'}</p>
    <div class="d-flex gap-2 justify-content-center flex-wrap"><button type="button" class="btn btn-primary" onclick="App.inpReset()"><i class="bi bi-plus-lg" aria-hidden="true"></i> Input lagi</button>${p ? `${!lengkap && hasPerm('doc.check') ? `<button type="button" class="btn btn-outline" onclick="App.trxCeklis('${t.id}')">Isi ceklis</button>` : ''}<button type="button" class="btn btn-outline" onclick="App.trxDetail('${t.id}')">Lihat rincian</button>` : ''}</div></section>`;
}
