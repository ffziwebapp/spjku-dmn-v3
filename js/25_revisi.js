/* ── 25 · USULAN REVISI ANGGARAN ──────────────────────────────────────── */
// Usulan langsung dipakai menghitung sisa (aturan v2.2), sampai pagunya terbit di SAKTI atau usulan dibatalkan.

PAGES['ws-revisi'] = () => withSnap(renderRevisiForm);
const rvKosong = () => ({ klas: 'NON_OPS', tim: isSA() ? '' : S.user.tim_id || '', rows: [{ arah: 'KURANG', kode: '', nilai: 0 }, { arah: 'TAMBAH', kode: '', nilai: 0 }], just: '' });
/** Kode yang boleh direvisi pengguna ini: PIC Kegiatan hanya Non Ops timnya; Super Admin semua. */
function rvBoleh(d) {
  const st = S.state.rv, sa = isSA(), o = {};
  d.ang.forEach(a => { if (sa ? a.klas === st.klas && (st.klas === 'OPS' || !st.tim || a.tim === st.tim) : a.klas !== 'OPS' && a.tim === S.user.tim_id) o[a.kode] = a; });
  return o;
}
function renderRevisiForm(d) {
  const sa = isSA(), st = S.state.rv = S.state.rv || rvKosong(), kel = Number(S.boot.settings.kelipatan_revisi) || 1000;
  const aktif = d.revisi.filter(u => u.status === 'DIUSULKAN' && (sa || u.tim_id === S.user.tim_id));
  const bagian = (arah, judul, ket) => `<section class="card-x pad"><h2 class="judul-kartu">${judul}</h2><p class="small text-muted mb-3">${ket}</p><div class="stack-s">${st.rows.map((r, i) => r.arah !== arah ? '' : `<div class="rv-baris" data-rv="${i}"><div class="d-flex gap-2 align-items-start"><div class="flex-grow-1 min-w-0"><label class="visually-hidden" for="rvK${i}">Kode anggaran</label><input class="form-control mono" id="rvK${i}" data-ac="kode" role="combobox" aria-autocomplete="list" aria-expanded="false" autocomplete="off" spellcheck="false" placeholder="Ketik kode atau uraian akun" value="${attr(r.kode)}" oninput="App.rvSet(${i},'kode',this.value)"></div>
        <div class="input-rp rv-nilai"><span aria-hidden="true">Rp</span><input type="text" inputmode="numeric" class="form-control angka" data-rp aria-label="Nilai" value="${r.nilai ? fmtNum(r.nilai) : ''}" oninput="App.rvSet(${i},'nilai',this.value)"></div><button type="button" class="buka" onclick="App.rvDel(${i})" aria-label="Hapus baris ini"><i class="bi bi-trash3" aria-hidden="true"></i></button></div><div class="rv-info" aria-live="polite"></div></div>`).join('')}</div>
      <button type="button" class="btn btn-sm btn-ghost mt-2" onclick="App.rvAdd('${arah}')"><i class="bi bi-plus-lg" aria-hidden="true"></i> Tambah kode</button></section>`;
  document.getElementById('view').innerHTML = pageHead({ title: 'Revisi Anggaran', sub: sa ? 'Ops dan Non Ops tidak bisa digeser dalam satu usulan' : `Kode Non Ops milik Tim ${M.timKode(S.user.tim_id) || S.user.tim_kode || ''}`, actions: `<button type="button" class="btn btn-ghost" onclick="App.go('ang-revisi')">Riwayat pagu</button>` }) + `
    ${sa ? `<div class="d-flex gap-2 flex-wrap mb-3"><div class="seg" style="grid-template-columns:1fr 1fr" role="group" aria-label="Klasifikasi">${[['NON_OPS', 'Non Ops'], ['OPS', 'Ops']].map(k => `<button type="button" class="${st.klas === k[0] ? 'on' : ''}" aria-pressed="${st.klas === k[0]}" style="padding:0 20px" onclick="App.rvLingkup({klas:'${k[0]}'})">${k[1]}</button>`).join('')}</div>${st.klas === 'NON_OPS' ? `<select class="form-select" style="max-width:220px" aria-label="Tim" id="rvTimS" onchange="App.rvLingkup({tim:this.value})">${selectOpts(M.timOpts(), st.tim, { empty: 'Semua tim' })}</select>` : ''}</div>` : ''}
    <div class="grid-2 mb-3">${bagian('KURANG', 'Dikurangi dari', 'Pagu kode ini berkurang. Tidak boleh melebihi sisanya.')}${bagian('TAMBAH', 'Ditambahkan ke', `Pagu kode ini bertambah. Nilainya kelipatan ${rpText(kel)}.`)}</div>
    <section class="card-x pad mb-3"><label class="form-label" for="rvJust">Alasan <span id="rvJustReq" class="text-muted fw-normal"></span></label><textarea class="form-control" id="rvJust" rows="2" oninput="S.state.rv.just=this.value" placeholder="Kenapa pagunya perlu digeser">${esc(st.just)}</textarea><div class="invalid-msg d-none" id="rvJustErr" role="alert"></div></section>
    <div id="rvBawah" class="aju-bawah"></div>
    ${aktif.length ? `<h2 class="judul-kartu mt-4 mb-2">Usulan yang menunggu terbit</h2><div class="stack">${aktif.map(u => kartuUsulan(u, d)).join('')}</div>` : ''}`;
  const boleh = rvBoleh(d); document.querySelectorAll('#view [data-ac="kode"]').forEach(el => { el._acLingkup = (k) => !!boleh[k]; });
  rvHitung();
}
/** Keterangan tiap baris dan jumlah di bawah, tanpa menggambar ulang isian yang sedang diketik. */
function rvHitung() {
  const d = snap(), st = S.state.rv, boleh = rvBoleh(d), rm = realisasiMap(d.trx), kel = Number(S.boot.settings.kelipatan_revisi) || 1000, sibuk = {}, dobel = groupSum(st.rows.filter(r => r.kode), r => ParseUtil.kode(r.kode) || r.kode);
  d.revisi.filter(u => u.status === 'DIUSULKAN').forEach(u => u.items.forEach(i => { sibuk[i.kode_lengkap] = u.no_usulan; }));
  st.rows.forEach((r, i) => {
    const k = ParseUtil.kode(r.kode), a = k && d.angIdx[k], sisa = a ? a.efektif - ((rm[k] || {}).real || 0) : 0, n = Number(r.nilai) || 0, el = document.querySelector(`[data-rv="${i}"]`); if (!el) return;
    r.galat = r.kode && !a ? 'Kode ini tidak ada di pagu.' : a && !boleh[k] ? 'Kode ini di luar tim atau klasifikasi yang dipilih.' : a && dobel[k] > 1 ? 'Kode ini sudah dipakai di baris lain.' : a && sibuk[k] ? `Masih ada di usulan ${sibuk[k]}.` : n % kel ? `Nilainya harus kelipatan ${rpText(kel)}.` : a && r.arah === 'KURANG' && n > sisa ? `Melebihi sisanya, ${rpText(sisa)}.` : '';
    el.querySelector('.rv-info').innerHTML = (a ? `<div><b>${esc(a.u_akun)}</b><span class="text-muted">, sisa ${rpText(sisa)}</span></div>${n ? `<div class="rv-ubah"><span>${rpText(a.efektif)}</span><i class="bi bi-arrow-right" aria-label="menjadi"></i><b>${rpText(a.efektif + (r.arah === 'TAMBAH' ? n : -n))}</b></div>` : ''}` : '') + (r.galat ? `<div class="invalid-msg"><i class="bi bi-exclamation-circle" aria-hidden="true"></i>${esc(r.galat)}</div>` : '');
    el.querySelectorAll('input').forEach((x, j) => x.classList.toggle('is-invalid', !!r.galat && (j === 0) === /^(Kode|Masih)/.test(r.galat)));
  });
  const jml = (x) => sumBy(st.rows.filter(r => r.arah === x), r => r.nilai), t = jml('TAMBAH'), k = jml('KURANG'), beda = t - k;
  document.getElementById('rvJustReq').innerHTML = beda ? '<span class="req">wajib, karena jumlahnya tidak seimbang</span>' : '(boleh kosong)';
  const html = `<div class="rv-jml" aria-live="polite"><span><small>Dikurangi</small><b class="angka">${rpText(k)}</b></span><span><small>Ditambahkan</small><b class="angka">${rpText(t)}</b></span><span><small>Selisih</small><b class="angka ${beda ? 'neg' : ''}">${rpText(beda)}</b></span></div>`, b = document.getElementById('rvBawah');
  if (b.dataset.isi) b.firstElementChild.outerHTML = html; else { b.innerHTML = html + `<div class="ms-auto d-flex gap-2"><button type="button" class="btn btn-ghost" onclick="S.state.rv=null;App.rerender()">Kosongkan</button><button type="button" class="btn btn-primary" id="rvSave" onclick="App.rvSave()">Simpan usulan</button></div>`; b.dataset.isi = 1; }
}
App.rvLingkup = function (o) { const st = S.state.rv; if (o.klas && o.klas !== st.klas) st.rows = rvKosong().rows; Object.assign(st, o); rerender(); };
App.rvAdd = function (arah) { S.state.rv.rows.push({ arah, kode: '', nilai: 0 }); rerender(); const el = document.getElementById('rvK' + (S.state.rv.rows.length - 1)); if (el) el.focus(); };
App.rvDel = function (i) { const st = S.state.rv, arah = st.rows[i].arah; st.rows.splice(i, 1); if (!st.rows.some(r => r.arah === arah)) st.rows.push({ arah, kode: '', nilai: 0 }); rerender(); };
App.rvSet = function (i, k, v) { S.state.rv.rows[i][k] = k === 'nilai' ? rpNum(v) : String(v).trim(); rvHitung(); };
App.rvSave = async function () {
  const st = S.state.rv, rows = st.rows.filter(r => r.kode || r.nilai), jml = (x) => sumBy(rows.filter(r => r.arah === x), r => r.nilai), salah = rows.findIndex(r => r.galat || !r.kode || !(r.nilai > 0)), err = document.getElementById('rvJustErr');
  if (!rows.length) { document.getElementById('rvK0').focus(); toast('warning', 'Isi kode dan nilainya dulu'); return; }
  if (salah >= 0) { const r = rows[salah], el = document.getElementById('rvK' + st.rows.indexOf(r)); if (el) { el.scrollIntoView({ block: 'center' }); (r.kode && !/^(Kode|Masih)/.test(r.galat || '') ? el.closest('.rv-baris').querySelector('[data-rp]') : el).focus(); } if (!r.galat) toast('warning', r.kode ? 'Isi nilainya' : 'Pilih kode anggarannya'); return; }
  const just = document.getElementById('rvJust').value.trim(), t = jml('TAMBAH'), k = jml('KURANG');
  err.classList.toggle('d-none', t === k || !!just); if (t !== k && !just) { err.innerHTML = '<i class="bi bi-exclamation-circle" aria-hidden="true"></i>Tulis alasannya, karena jumlah yang ditambah dan dikurangi berbeda.'; document.getElementById('rvJust').focus(); return; }
  if (!(await confirmDialog({ title: 'Simpan usulan revisi?', message: `Sisa anggaran ${rows.length} kode langsung dihitung dengan pagu usulan ini. Anda bisa membatalkannya sebelum pagunya terbit.`, confirmText: 'Simpan usulan', early: true }))) return;
  const b = document.getElementById('rvSave'); if (b) { b.disabled = true; b.innerHTML = '<span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Menyimpan…'; }
  try {
    const r = await api('ang.revisiSave', { tim_id: st.tim || '', items: rows.map(x => ({ kode: ParseUtil.kode(x.kode), arah: x.arah, nilai: Number(x.nilai) })), justifikasi: just });
    S.state.rv = null; toast('success', 'Usulan ' + r.usulan.no_usulan + ' tersimpan', 'Sisa anggaran sudah memakai pagu usulan.'); if (S.route === 'ws-revisi') go('ang-revisi');
  } catch (e) { toast('danger', 'Usulan belum tersimpan', e.message); if (b) { b.disabled = false; b.textContent = 'Simpan usulan'; } }
};
