/* SPJKU DMN v3.1 — Admin: Penyedia AI (urutan, model, kunci, uji sambungan). Kunci hanya dikirim sekali ke server, tidak pernah tampil kembali. */
'use strict';

PAGES['adm-ai'] = () => withAdmin('ai.list', {}, renderAi);
const aiP = (id) => S.state.aiD.penyedia.find(p => p.id === id);
/** Penyedia yang benar-benar akan dicoba lebih dulu. */
const aiUtama = () => S.state.aiD.penyedia.find(p => p.aktif && p.punyaKunci && p.lengkap && !p.dingin);
const aiSiapPakai = (p) => p.aktif && p.punyaKunci && p.lengkap;
function aiTerima(r) { S.state.aiD = r; AdmCache.set(AdmCache.key('ai.list', {}), r); if (S.route === 'adm-ai') renderAi(r); }

function renderAi(r) {
  S.state.aiD = r; S.state.aiKet = S.state.aiKet || {};
  const siap = r.penyedia.filter(aiSiapPakai), foto = siap.filter(p => p.gambar), pk = r.pakai;
  document.getElementById('view').innerHTML = admHead('Penyedia AI', 'Untuk membaca foto kuitansi, analisis dashboard, dan analisis GAP', `<button type="button" class="btn btn-outline" onclick="App.aiTambah()"><i class="bi bi-plus-lg" aria-hidden="true"></i> Tambah penyedia</button>`) + `
    <section class="card-x pad mb-3 ai-atas">
      <div class="form-switch"><input class="form-check-input" type="checkbox" role="switch" id="aiOn" ${r.aktif ? 'checked' : ''} ${siap.length ? '' : 'disabled'} onchange="App.aiNyala(this.checked)"><label class="form-check-label" for="aiOn"><b>${r.aktif ? 'AI menyala' : 'AI mati'}</b><span class="cell-sub d-block">${siap.length ? `${fmtNum(siap.length)} penyedia siap, ${fmtNum(foto.length)} bisa membaca foto` : 'Isi kunci API salah satu penyedia dulu'}</span></label></div>
      <div class="ai-batas"><label class="form-label mb-0" for="aiBatas">Batas per orang per hari</label><input type="number" min="0" class="form-control" id="aiBatas" value="${attr(r.batas_harian)}" onchange="App.aiBatas(this)"></div>
      <p class="cell-sub mb-0">Bulan ini ${pk.jumlah ? `dipakai ${fmtNum(pk.jumlah)} kali untuk ${fmtNum(pk.halaman)} halaman foto${pk.gagal ? `, ${fmtNum(pk.gagal)} kali dilewati karena gagal` : ''}` : 'belum dipakai'}.</p>
    </section>
    <p class="ai-cara"><i class="bi bi-arrow-down-up" aria-hidden="true"></i><span>Penyedia dicoba dari nomor 1. Kalau gagal atau jatahnya habis, aplikasi pindah sendiri ke nomor berikutnya. Yang jatahnya habis diistirahatkan 10 menit.</span></p>
    <ol class="ai-daftar">${r.penyedia.map(aiKartuPenyedia).join('')}</ol>`;
}
function aiKartuPenyedia(p, i, l) {
  const utama = aiUtama(), k = S.state.aiKet[p.id], tanda = [];
  if (utama && utama.id === p.id) tanda.push(badge('primary', 'Utama'));
  if (!p.punyaKunci) tanda.push(badge('neutral', 'Belum ada kunci')); else if (!p.lengkap) tanda.push(badge('warning', 'Account ID belum diisi'));
  else if (!p.aktif) tanda.push(badge('neutral', 'Dimatikan')); else if (p.dingin) tanda.push(badge('warning', 'Jatah habis, diistirahatkan')); else tanda.push(badge('success', 'Siap'));
  if (p.punyaKunci && !p.gambar) tanda.push(badge('neutral', 'Teks saja'));
  const pesan = k ? `<div class="ai-pesan ${k.jenis}">${k.jenis === 'tunggu' ? '<span class="spinner-border spinner-border-sm" aria-hidden="true"></span>' : `<i class="bi ${k.jenis === 'ok' ? 'bi-check-circle' : 'bi-exclamation-circle'}" aria-hidden="true"></i>`}<span>${esc(k.teks)}</span></div>`
    : p.galat ? `<div class="ai-pesan gagal"><i class="bi bi-exclamation-circle" aria-hidden="true"></i><span>${esc(p.galat)}</span></div>` : '';
  const pilih = (jenis, label, isi) => `<div class="ai-model"><span class="form-label">${label}</span><button type="button" class="ai-pilih" onclick="App.aiPilihModel('${attr(p.id)}','${jenis}')"><span class="mono">${esc(isi || 'Tidak dipakai')}</span><i class="bi bi-chevron-expand" aria-hidden="true"></i></button></div>`;
  return `<li class="ai-p${aiSiapPakai(p) ? '' : ' redup'}" data-ai="${attr(p.id)}">
    <div class="ai-no"><button type="button" aria-label="Naikkan ${attr(p.penyedia)}" ${i ? '' : 'disabled'} onclick="App.aiGeser('${attr(p.id)}',-1)"><i class="bi bi-chevron-up" aria-hidden="true"></i></button><b>${i + 1}</b><button type="button" aria-label="Turunkan ${attr(p.penyedia)}" ${i < l.length - 1 ? '' : 'disabled'} onclick="App.aiGeser('${attr(p.id)}',1)"><i class="bi bi-chevron-down" aria-hidden="true"></i></button></div>
    <div class="ai-isi">
      <div class="ai-nama"><h2>${esc(p.penyedia)}</h2>${tanda.join('')}${p.punyaKunci ? `<div class="form-switch ms-auto"><input class="form-check-input" type="checkbox" role="switch" id="ai-on-${attr(p.id)}" aria-label="Pakai ${attr(p.penyedia)}" ${p.aktif ? 'checked' : ''} onchange="App.aiAktif('${attr(p.id)}',this.checked)"></div>` : ''}</div>
      ${p.batas ? `<p class="cell-sub mb-0">${esc(p.batas)}</p>` : ''}
      ${p.preset === 'cloudflare' && !p.lengkap ? `<form class="ai-kunci" onsubmit="App.aiAkun(event,'${attr(p.id)}')"><label class="form-label" for="ai-ak-${attr(p.id)}">Account ID Cloudflare</label><div><input class="form-control mono" id="ai-ak-${attr(p.id)}" autocomplete="off" spellcheck="false" placeholder="32 huruf dan angka dari dashboard Cloudflare"><button type="submit" class="btn btn-outline">Simpan</button></div></form>` : ''}
      <form class="ai-kunci" onsubmit="App.aiKunci(event,'${attr(p.id)}')"><label class="form-label" for="ai-k-${attr(p.id)}">Kunci API</label><div><input type="password" class="form-control mono" id="ai-k-${attr(p.id)}" autocomplete="new-password" spellcheck="false" placeholder="${p.punyaKunci ? attr(p.kunci) : 'Tempel kunci API di sini'}"><button type="submit" class="btn ${p.punyaKunci ? 'btn-outline' : 'btn-primary'}">${p.punyaKunci ? 'Ganti' : 'Simpan'}</button></div>${p.kunciUrl && !p.punyaKunci ? `<a class="small" href="${attr(p.kunciUrl)}" target="_blank" rel="noopener">Buat kunci di ${esc(p.penyedia)} <i class="bi bi-box-arrow-up-right" aria-hidden="true"></i></a>` : ''}</form>
      ${p.punyaKunci ? `<div class="ai-models">${pilih('utama', 'Model', p.model)}${pilih('cadangan', 'Model cadangan', p.cadangan)}</div>` : ''}
      ${pesan}
      ${p.punyaKunci ? `<div class="ai-kaki"><span class="cell-sub">${p.ok || p.gagal ? `Hari ini ${fmtNum(p.hari)} kali${p.ms ? ', rata-rata ' + String((p.ms / 1000).toFixed(1)).replace('.', ',') + ' detik' : ''}` : 'Belum pernah dipakai'}</span><span class="ms-auto d-flex flex-wrap gap-2">${i ? `<button type="button" class="btn btn-sm btn-ghost" onclick="App.aiGeser('${attr(p.id)}',-99)">Jadikan utama</button>` : ''}<button type="button" class="btn btn-sm btn-ghost" onclick="App.aiUbah('${attr(p.id)}')">Lainnya</button><button type="button" class="btn btn-sm btn-outline" onclick="App.aiUji('${attr(p.id)}')"><i class="bi bi-plug" aria-hidden="true"></i> Uji sambungan</button></span></div>` : ''}
    </div></li>`;
}
const aiGambarUlang = () => { if (S.route === 'adm-ai') renderAi(S.state.aiD); };
function aiKet(id, jenis, teks) { if (jenis) S.state.aiKet[id] = { jenis, teks }; else delete S.state.aiKet[id]; aiGambarUlang(); if (jenis && jenis !== 'tunggu') umumkan(teks); }

App.aiNyala = async function (on) {
  const D = S.state.aiD; D.aktif = on; aiGambarUlang();
  try { const r = await api('adm.settings.save', { settings: { ai_aktif: on ? 'Y' : 'N' } }, { silent: true }); S.boot.settings.ai_aktif = r.settings.ai_aktif; S.state.set = r; AdmCache.set(AdmCache.key('ai.list', {}), D); toast('success', on ? 'AI menyala' : 'AI dimatikan'); }
  catch (e) { D.aktif = !on; aiGambarUlang(); toast('danger', 'Belum bisa diubah', e.message); }
};
App.aiBatas = async function (el) {
  const v = Math.max(0, Math.round(Number(el.value) || 0)); el.value = v;
  try { await api('adm.settings.save', { settings: { ai_batas_harian: String(v) } }, { silent: true }); S.state.aiD.batas_harian = String(v); toast('success', 'Batas harian disimpan'); } catch (e) { toast('danger', 'Belum tersimpan', e.message); }
};
/** Pindahkan urutan. Layar berubah seketika; -99 berarti ke paling atas. */
App.aiGeser = async function (id, arah) {
  const D = S.state.aiD, l = D.penyedia.slice(), i = l.findIndex(p => p.id === id), ke = arah < -1 ? 0 : i + arah; if (ke < 0 || ke >= l.length) return;
  const lama = D.penyedia, x = l.splice(i, 1)[0]; l.splice(ke, 0, x); D.penyedia = l; aiGambarUlang();
  const b = document.querySelector(`[data-ai="${CSS.escape(id)}"] .ai-no button:not(:disabled)`); if (b) b.focus();
  umumkan(x.penyedia + ' sekarang nomor ' + (ke + 1));
  try { await api('ai.simpan', { urutan: l.map(p => p.id) }, { silent: true }); AdmCache.set(AdmCache.key('ai.list', {}), D); } catch (e) { D.penyedia = lama; aiGambarUlang(); toast('danger', 'Urutan belum tersimpan', e.message); }
};
App.aiAktif = async function (id, on) {
  const p = aiP(id); p.aktif = on; aiGambarUlang();
  try { await api('ai.simpan', { id, aktif: on }, { silent: true }); AdmCache.set(AdmCache.key('ai.list', {}), S.state.aiD); } catch (e) { p.aktif = !on; aiGambarUlang(); toast('danger', 'Belum bisa diubah', e.message); }
};
App.aiKunci = async function (ev, id) {
  ev.preventDefault(); const el = document.getElementById('ai-k-' + id), v = el.value.trim(), nama = aiP(id).penyedia;
  if (!v) { el.focus(); toast('warning', 'Tempel kunci API-nya dulu'); return; }
  el.value = ''; aiKet(id, 'tunggu', 'Menyimpan kunci…');
  try {
    const r = await api('ai.kunci', { id, nilai: v }, { silent: true }); delete S.state.aiKet[id]; aiTerima(r);
    const p = aiP(id); if (p.lengkap) App.aiUji(id); else toast('success', 'Kunci ' + nama + ' tersimpan', 'Lanjutkan dengan Account ID-nya.');
  } catch (e) { aiKet(id, 'gagal', e.message); }
};
App.aiAkun = async function (ev, id) {
  ev.preventDefault(); const el = document.getElementById('ai-ak-' + id), v = el.value.trim(); if (!v) { el.focus(); return; }
  try { aiTerima(await api('ai.simpan', { id, account_id: v }, { silent: true })); if (aiP(id).punyaKunci) App.aiUji(id); } catch (e) { aiKet(id, 'gagal', e.message); }
};
App.aiUji = async function (id) {
  const p = aiP(id); aiKet(id, 'tunggu', 'Menguji ' + p.model + '…');
  try { const r = await api('ai.uji', { id }, { silent: true, timeout: 90000 }); p.dingin = r.ok ? false : p.dingin; if (r.ok) p.galat = ''; aiKet(id, r.ok ? 'ok' : 'gagal', r.pesan); } catch (e) { aiKet(id, 'gagal', e.message); }
};

/** Jendela pilih model: rekomendasi, daftar langsung dari penyedia, atau ketik sendiri. */
App.aiPilihModel = function (id, jenis) {
  const p = aiP(id), kat = S.state.aiD.katalog[p.preset] || { model: [] }, cad = jenis === 'cadangan', kini = cad ? p.cadangan : p.model, st = { q: '', l: null, galat: '' };
  const c = modal({ title: (cad ? 'Model cadangan ' : 'Model ') + p.penyedia, icon: 'bi-stars', body: `<p class="small text-muted">${cad ? 'Dicoba sekali lagi di penyedia yang sama bila model utamanya gagal, sebelum pindah penyedia.' : 'Model yang dipilih langsung disimpan dan diuji.'}</p>
      <input class="form-control mb-2" type="search" data-cari placeholder="Cari model" aria-label="Cari model" autocomplete="off"><div class="ai-list" data-l></div>
      <form class="ai-kunci mt-3" data-f><label class="form-label" for="aiManual">Atau ketik nama modelnya</label><div><input class="form-control mono" id="aiManual" autocomplete="off" spellcheck="false" placeholder="nama persis dari halaman ${attr(p.penyedia)}"><button type="submit" class="btn btn-outline">Pakai</button></div><div class="form-check mt-2"><input class="form-check-input" type="checkbox" id="aiMg" checked><label class="form-check-label small" for="aiMg">Bisa membaca foto</label></div></form>`,
    buttons: [cad && kini ? { label: 'Tanpa cadangan', cls: 'btn-ghost me-auto', onClick: (m) => { m.hide(); simpan(''); } } : null, { label: 'Tutup', close: true }].filter(Boolean) });
  const el = c.el, wadah = el.querySelector('[data-l]');
  const simpan = async (model, gambar) => {
    const lama = cad ? p.cadangan : p.model; if (model === lama) return;
    aiKet(id, 'tunggu', 'Menyimpan…');
    try { const r = await api('ai.simpan', cad ? { id, cadangan: model } : { id, model, gambar: gambar !== false }, { silent: true }); delete S.state.aiKet[id]; aiTerima(r); if (!cad) App.aiUji(id); else toast('success', model ? 'Model cadangan disimpan' : 'Model cadangan dikosongkan'); }
    catch (e) { aiKet(id, 'gagal', e.message); }
  };
  const baris = (m) => `<button type="button" data-m="${attr(m.id)}" data-g="${m.gambar === false ? 0 : 1}" ${m.id === kini ? 'aria-current="true"' : ''}><span><b class="mono">${esc(m.id)}</b>${m.ket ? `<small>${esc(m.ket)}</small>` : ''}</span><span class="ai-tag">${m.gratis ? badge('success', 'Gratis') : ''}${m.gambar === true ? badge('info', m.tebak ? 'Kemungkinan bisa foto' : 'Bisa foto') : m.gambar === false ? badge('neutral', 'Teks saja') : badge('neutral', 'Belum pasti bisa foto')}</span></button>`;
  const gambar = () => {
    const cocok = m => !st.q || (m.id + ' ' + (m.ket || '')).toLowerCase().includes(st.q), ada = {}; kat.model.forEach(m => { ada[m.id] = 1; });
    const rek = kat.model.filter(cocok), lain = (st.l || []).filter(m => !ada[m.id] && cocok(m));
    wadah.innerHTML = (rek.length ? `<h3>Rekomendasi</h3>${rek.map(baris).join('')}` : '') + (st.l ? (lain.length ? `<h3>Semua model ${esc(p.penyedia)}</h3>${lain.slice(0, 120).map(baris).join('')}${lain.length > 120 ? `<p class="small text-muted px-2">${fmtNum(lain.length - 120)} model lain. Ketik untuk mempersempit.</p>` : ''}` : rek.length ? '' : '<p class="small text-muted px-2">Tidak ada model yang cocok.</p>')
      : st.galat ? `<p class="small text-danger px-2">${esc(st.galat)}</p>` : '<div class="px-2 py-2"><div class="sk sk-line"></div><div class="sk sk-line"></div></div>');
  };
  gambar();
  el.querySelector('[data-cari]').addEventListener('input', e => { st.q = e.target.value.trim().toLowerCase(); gambar(); });
  wadah.addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (!b) return; c.hide(); simpan(b.dataset.m, b.dataset.g === '1'); });
  el.querySelector('[data-f]').addEventListener('submit', e => { e.preventDefault(); const v = el.querySelector('#aiManual').value.trim(); if (!v) return; const g = el.querySelector('#aiMg').checked; c.hide(); simpan(v, g); });
  if (!p.punyaKunci && p.preset !== 'openrouter') { st.galat = 'Simpan kunci API dulu untuk melihat semua modelnya.'; gambar(); return; }
  api('ai.model', { id }, { silent: true, timeout: 60000 }).then(r => { st.l = r.daftar; gambar(); }, e => { st.galat = e.message; gambar(); });
};
/** Nama, alamat, hapus kunci, dan hapus penyedia. */
App.aiUbah = function (id) {
  const p = aiP(id), lain = p.preset === 'lain', cf = p.preset === 'cloudflare';
  modal({ title: p.penyedia, icon: 'bi-stars', body: `<div class="mb-3"><label class="form-label" for="aiNm">Nama tampilan</label><input class="form-control" id="aiNm" value="${attr(p.penyedia)}"></div>${lain ? `<div class="mb-3"><label class="form-label" for="aiEp">Alamat API</label><input class="form-control mono" id="aiEp" value="${attr(p.endpoint)}"><div class="form-text">Kalau situsnya diganti, kunci lama dihapus supaya tidak terkirim ke tempat lain.</div></div>` : ''}${cf ? `<div class="mb-3"><label class="form-label" for="aiAk">Account ID Cloudflare</label><input class="form-control mono" id="aiAk" placeholder="Isi untuk mengganti" autocomplete="off"></div>` : ''}<div class="d-flex flex-wrap gap-2"><button type="button" class="btn btn-sm btn-ghost text-danger" data-hk>Hapus kunci API</button><button type="button" class="btn btn-sm btn-ghost text-danger" data-hp>Hapus penyedia ini</button></div>`,
    onShow: (inst) => {
      const el = inst.el;
      const tanya = async (judul, pesan, aksi, isi) => { inst.hide(); if (!(await confirmDialog({ title: judul, message: pesan, danger: true, confirmText: 'Hapus' }))) return; try { const r = await api(aksi, isi, { silent: true }); delete S.state.aiKet[id]; if (!r.penyedia.some(aiSiapPakai)) S.boot.settings.ai_aktif = r.aktif ? 'Y' : 'N'; aiTerima(r); toast('success', 'Terhapus'); } catch (e) { toast('danger', 'Belum terhapus', e.message); } };
      el.querySelector('[data-hk]').onclick = () => tanya('Hapus kunci API ' + p.penyedia + '?', 'Penyedia ini tidak dipakai sampai kuncinya diisi lagi.', 'ai.kunci', { id, nilai: '__HAPUS__' });
      el.querySelector('[data-hp]').onclick = () => tanya('Hapus ' + p.penyedia + '?', 'Kunci API-nya ikut dihapus.', 'ai.hapus', { id });
    },
    buttons: [{ label: 'Batal', close: true }, { label: 'Simpan', cls: 'btn-primary', icon: 'bi-check2', onClick: async (c) => {
      const isi = { id, penyedia: c.el.querySelector('#aiNm').value.trim() }; if (lain) isi.endpoint = c.el.querySelector('#aiEp').value.trim(); const ak = cf && c.el.querySelector('#aiAk').value.trim(); if (ak) isi.account_id = ak;
      try { const r = await apiT('ai.simpan', isi, { silent: true, errTitle: 'Belum tersimpan' }); c.hide(); aiTerima(r); toast('success', 'Tersimpan'); } catch (e) { /* pesan sudah tampil */ }
    } }] });
};
App.aiTambah = function () {
  const D = S.state.aiD, kat = D.katalog, opsi = Object.keys(kat).map(k => ({ value: k, label: kat[k].penyedia })).concat([{ value: 'lain', label: 'Lainnya (format OpenAI)' }]);
  modal({ title: 'Tambah penyedia AI', icon: 'bi-plus-lg', body: `<div class="mb-3"><label class="form-label" for="aiTp">Penyedia</label><select class="form-select" id="aiTp">${selectOpts(opsi, 'lain')}</select></div>
      <div data-lain><div class="mb-3"><label class="form-label" for="aiTn">Nama tampilan</label><input class="form-control" id="aiTn" placeholder="misalnya SambaNova"></div><div class="mb-3"><label class="form-label" for="aiTe">Alamat API</label><input class="form-control mono" id="aiTe" placeholder="https://api.contoh.com/v1" spellcheck="false"></div><div><label class="form-label" for="aiTm">Nama model</label><input class="form-control mono" id="aiTm" spellcheck="false"></div><div class="form-check mt-2"><input class="form-check-input" type="checkbox" id="aiTg"><label class="form-check-label small" for="aiTg">Bisa membaca foto</label></div></div>`,
    onShow: ({ el }) => { const s = el.querySelector('#aiTp'); s.onchange = () => el.querySelector('[data-lain]').classList.toggle('d-none', s.value !== 'lain'); },
    buttons: [{ label: 'Batal', close: true }, { label: 'Tambah', cls: 'btn-primary', icon: 'bi-plus-lg', onClick: async (c) => {
      const v = (i) => c.el.querySelector(i).value.trim(), k = v('#aiTp'), isi = k === 'lain' ? { penyedia: v('#aiTn'), endpoint: v('#aiTe'), model: v('#aiTm'), gambar: c.el.querySelector('#aiTg').checked } : { preset: k, model: kat[k].model[0].id };
      try { const r = await apiT('ai.simpan', isi, { silent: true, errTitle: 'Belum ditambahkan' }); c.hide(); aiTerima(r); const e = document.getElementById('ai-k-' + r.id); if (e) { e.scrollIntoView({ block: 'center' }); e.focus(); } } catch (e) { /* pesan sudah tampil */ }
    } }] });
};
