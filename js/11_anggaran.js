/* ── 11 · MONITORING ANGGARAN: Berjalan, SP2D, GAP, Revisi & Riwayat, Ops ─ */

const ANG_TABS = [['ang-berjalan', 'Realisasi Berjalan'], ['ang-sp2d', 'Realisasi SP2D'], ['ang-gap', 'Analisis GAP'], ['ang-revisi', 'Revisi dan Riwayat'], ['ang-ops', 'Anggaran Ops']];
function angShell(sub, body) { setJudul('Monitoring Anggaran', sub); return subTabHtml(ANG_TABS) + body; }

// ── Tabel bertingkat: Komponen → Subkomponen → Akun ───────────────────
// Uraian lebih dulu, kode kecil di bawahnya. Di HP menjadi kartu berisi tiga angka.
// cfg.cols: {label, istilah, r (rata kanan), html(n), v(n) → angka untuk kartu, bar(n) → persen, status(n) → {badge, bar}}
const TREE_REG = {};
function treeTop(cfg) { const out = []; const w = (l) => l.forEach(n => { if (n.lvl >= 3) out.push(n); else w(n.children); }); w(cfg.roots); return out; }
/** Anak yang ditampilkan. Tingkat "tanpa sub komponen" dilewati karena tidak menambah informasi. */
function anak(n) { return n.lvl === 3 && n.children.length === 1 && /^tanpa sub/i.test(n.children[0].label || '') ? n.children[0].children : n.children; }
function treeRender(id) {
  const cfg = TREE_REG[id], el = document.getElementById(id);
  if (!cfg || !el) return;
  const open = S.state['tree_' + id] || (S.state['tree_' + id] = new Set());
  const tops = treeTop(cfg);
  if (!tops.length) { el.innerHTML = emptyState(cfg.emptyIcon || 'bi-diagram-3', cfg.emptyText || 'Tidak ada kode anggaran sesuai saringan', cfg.emptySub || 'Ubah atau hapus saringan untuk melihat kode lain.'); return; }
  const isi = (c, n) => c.bar ? barRow(c.bar(n), { thin: true, label: c.label, cls: c.barCls ? c.barCls(n) : undefined }) : c.html ? c.html(n) : rp(c.v(n), c.v(n) < 0 ? 'neg' : '');
  const buka = (n) => open.has(n.id);
  const baris = [];
  const jalan = (l, k) => l.forEach(n => { n.dalam = k; baris.push(n); if (n.children.length && buka(n)) jalan(anak(n), k + 1); });
  jalan(tops, 0);
  const total = { lvl: -1, id: 'TOTAL', vals: {}, children: [], row: null, total: true };
  tops.forEach(t => Object.keys(t.vals).forEach(k => { total.vals[k] = (total.vals[k] || 0) + t.vals[k]; }));
  const nama = (n) => {
    const daun = !n.children.length, kode = n.lvl === 3 ? n.id : n.lvl === 4 ? n.code : n.id.split('.').pop();
    const teks = `<span class="min-w-0"><span class="clamp-2">${esc(n.label || '–')}</span><small class="mono" title="${attr(n.id)}">${esc(kode)}</small>${cfg.sub ? cfg.sub(n) || '' : ''}</span>`;
    return daun ? `<button type="button" class="rk-nama tn" data-fk="tn-${attr(n.id)}" data-daun="${attr(n.id)}"><i class="bi bi-dot" aria-hidden="true"></i>${teks}</button>`
      : `<button type="button" class="rk-nama tn" data-fk="tn-${attr(n.id)}" data-tg="${attr(n.id)}" aria-expanded="${buka(n)}"><i class="bi ${buka(n) ? 'bi-chevron-down' : 'bi-chevron-right'}" aria-hidden="true"></i>${teks}</button>`;
  };
  const tiga = cfg.cols.filter(c => c.v).slice(0, 3), cBar = cfg.cols.find(c => c.bar), cSt = cfg.cols.find(c => c.status), cTim = cfg.cols.find(c => c.tim);
  const kartu = (n) => {
    const daun = !n.children.length;
    return `<div class="ak ${n.lvl > 3 ? 'ak-anak' : ''}"><button type="button" class="ak-b" ${daun ? `data-daun="${attr(n.id)}"` : `data-tg="${attr(n.id)}" aria-expanded="${buka(n)}"`} data-fk="tk-${attr(n.id)}">
      <span class="ak-t"><b><i class="bi ${daun ? 'bi-list-ul' : buka(n) ? 'bi-chevron-down' : 'bi-chevron-right'}" aria-hidden="true"></i> ${esc(n.label || '–')}<small class="d-block text-muted fw-normal mono">${esc(n.lvl === 3 ? n.id : n.lvl === 4 ? 'Sub ' + n.code : n.id.split('.').pop())}</small></b>${cSt ? cSt.hp(n) : ''}</span>
      <span class="ak-3">${tiga.map(c => `<span class="${c.v(n) < 0 ? 'neg' : ''}"><small>${esc(c.label)}</small>${rpShort(c.v(n))}</span>`).join('')}</span>
      ${cBar ? isi(cBar, n) : ''}${cTim ? `<span class="ak-tim">${cTim.html(n)}</span>` : ''}</button></div>` + (!daun && buka(n) ? `<div class="ak-isi">${anak(n).map(kartu).join('')}</div>` : '');
  };
  el.innerHTML = `<div class="ang-tabel tbl-wrap"><table class="tbl tree tbl-ang"><thead><tr><th scope="col">Uraian</th>${cfg.cols.map(c => `<th scope="col" class="${c.v ? 'r' : ''} ${c.status ? 'sel-st' : ''}">${esc(c.label)}${c.istilah ? istilah(c.istilah) : ''}</th>`).join('')}</tr></thead>
    <tbody>${baris.map(n => `<tr class="lv-${n.lvl} ${n.lvl > 3 ? 'anak' : ''}" data-id="${attr(n.id)}"><td style="padding-left:${12 + n.dalam * 24}px">${nama(n)}</td>${cfg.cols.map(c => `<td class="${c.v ? 'r' : ''} ${c.bar ? 'sel-bar' : ''} ${c.status ? 'sel-st' : ''}">${isi(c, n)}</td>`).join('')}</tr>`).join('')}</tbody>
    <tfoot><tr><td>Total</td>${cfg.cols.map(c => `<td class="${c.v ? 'r' : ''}">${c.tim || c.status ? '' : isi(c, total)}</td>`).join('')}</tr></tfoot></table></div>
    <div class="ang-kartu">${tops.map(kartu).join('')}</div>`;
  if (!el.dataset.bound) {
    el.dataset.bound = '1';
    el.addEventListener('click', (ev) => {
      const c = TREE_REG[id], st = S.state['tree_' + id];
      if (ev.target.closest('.istilah, .sti[data-tip]')) return;
      const tg = ev.target.closest('[data-tg]'), daun = ev.target.closest('[data-daun]');
      const tr = tg || daun ? null : ev.target.closest('tr[data-id]');
      const n = c.idx[tg ? tg.dataset.tg : daun ? daun.dataset.daun : tr ? tr.dataset.id : ''];
      if (!n) return;
      if (!n.children.length) { if (c.onLeaf) c.onLeaf(n); return; }
      if (st.has(n.id)) st.delete(n.id); else st.add(n.id);
      const fk = (tg && tg.dataset.fk) || '';
      treeRender(id);
      if (fk) { const b = el.querySelector(`[data-fk="${CSS.escape(fk)}"]`); if (b) b.focus({ preventScroll: true }); }
    });
  }
}
function treeMount(id, cfg) {
  TREE_REG[id] = cfg;
  if (cfg.bukaSemua) S.state['tree_' + id] = new Set(Object.keys(cfg.idx));
  treeRender(id);
}
App.treeAll = function (id, open) { S.state['tree_' + id] = open ? new Set(Object.keys(TREE_REG[id].idx)) : new Set(); treeRender(id); };
function treeTools(id) {
  return `<div class="d-flex gap-2 flex-wrap no-print"><button type="button" class="btn btn-sm btn-ghost hide-mobile" onclick="App.treeAll('${id}',true)">Buka semua</button><button type="button" class="btn btn-sm btn-ghost hide-mobile" onclick="App.treeAll('${id}',false)">Tutup semua</button>
    <div class="dropdown"><button type="button" class="btn btn-sm btn-outline" data-bs-toggle="dropdown" aria-expanded="false"><i class="bi bi-download" aria-hidden="true"></i> Unduh</button>
      <ul class="dropdown-menu dropdown-menu-end"><li><button type="button" class="dropdown-item" onclick="App.treeExport('${id}','xlsx')"><i class="bi bi-file-earmark-excel" aria-hidden="true"></i> Excel</button></li>
        <li><button type="button" class="dropdown-item" onclick="App.treeExport('${id}','sheet')"><i class="bi bi-google" aria-hidden="true"></i> Google Sheet${isLogged() ? '' : ' (perlu masuk)'}</button></li>
        <li><button type="button" class="dropdown-item" onclick="App.print()"><i class="bi bi-printer" aria-hidden="true"></i> Cetak halaman ini</button></li></ul></div></div>`;
}
/** Tim & PIC suatu baris. Komponen yang subkomponennya dipegang beberapa tim menyebut semua timnya, sebarannya tampil di subkomponen. */
function timSet(n) {
  if (n._tim) return n._tim;
  const m = {}, w = (x) => { if (x.children.length) x.children.forEach(w); else { const k = (x.row.tim || '') + '|' + (x.row.pic || ''); m[k] = (m[k] || 0) + 1; } }; w(n);
  const k = Object.keys(m).sort((a, b) => m[b] - m[a]);
  return n._tim = { utama: k[0] || '|', n: k.length, tim: timUrut([...new Set(k.map(x => x.split('|')[0]))]) };
}
/** Urutan tim mengikuti urutan di master; yang belum dipetakan paling akhir. */
function timUrut(ids) { const u = (S.boot.tim || []).map(t => t.tim_id); return ids.sort((a, b) => (a ? u.indexOf(a) : 999) - (b ? u.indexOf(b) : 999)); }
/** "MKS/JFKD/RBL" dengan warna tiap tim. */
function timGabung(ids) { return `<span class="tim-gabung">${ids.map(t => `<span style="--tw:${attr(M.timColor(t))}">${esc(t ? M.timKode(t) : 'Belum')}</span>`).join('<i aria-hidden="true">/</i>')}</span>`; }
function kolTim(idx) {
  return { label: 'Tim dan PIC', tim: true, html: n => {
    if (n.total) return '';
    const t = timSet(n), [tim, pic] = t.utama.split('|'), satu = `${chipTim(tim)}${pic ? `<span class="cell-sub d-block">${esc(M.picKode(pic))}</span>` : ''}`;
    if (n.lvl === 3) return t.tim.length > 1 ? timGabung(t.tim) : t.n > 1 ? `${chipTim(tim)}<span class="cell-sub d-block">${t.n}&nbsp;PIC</span>` : satu;
    const p = n.id.split('.'), komp = idx[p.slice(0, 4).join('.')], sub = idx[p.slice(0, 5).join('.')];
    if (n.lvl === 4) return !komp || timSet(komp).n > 1 ? (t.tim.length > 1 ? timGabung(t.tim) : satu) : '';
    if (n.lvl === 5) return !sub || timSet(sub).n > 1 ? satu : '';
    return satu;
  } };
}
/** Status suatu baris: komponen & subkomponen menyebut jumlah kode bermasalah di dalamnya. */
function kolStatus() {
  return { label: 'Status', status: true, html: n => n.total ? '' : stNode(n).ikon, hp: n => stNode(n).ikonHp };
}
function stNode(n) { return n.children.length ? statusGabung({ pagu: n.vals.pagu, sisa: n.vals.pagu - n.vals.real, nMinus: n.vals.minus, nTipis: n.vals.tipis }) : statusSisa(n.vals.pagu - n.vals.real, n.vals.pagu); }

// ── Ekspor pohon anggaran (Excel / Google Sheet) ─────────────────────
const TREE_LV = ['Kegiatan', 'KRO', 'RO', 'Komponen', 'Sub Komponen', 'Akun'];
App.treeExport = function (id, kind) {
  const cfg = TREE_REG[id];
  if (!cfg || !cfg.xcols) { toast('warning', 'Ekspor belum tersedia untuk tabel ini'); return; }
  return exportTree(cfg, kind);
};
/** cfg: {roots, xcols:[{label, val(n), num, pct}], judul, xsub} — seluruh level diekspor (tidak bergantung buka/tutup). */
async function exportTree(cfg, kind) {
  const nodes = [];
  const walk = (arr) => arr.forEach(n => { nodes.push(n); walk(n.children); });
  walk(cfg.roots);
  if (!nodes.length) { toast('warning', 'Tidak ada data untuk diekspor'); return; }
  const tot = { lvl: -1, id: 'TOTAL', code: '', label: 'TOTAL', vals: {}, children: [], row: null };
  cfg.roots.forEach(r => Object.keys(r.vals).forEach(k => { tot.vals[k] = (tot.vals[k] || 0) + (Number(r.vals[k]) || 0); }));
  const cell = (c, n) => { const v = c.val(n); return v === null || v === undefined || (typeof v === 'number' && !isFinite(v)) ? '' : v; };
  const header = ['Level', 'Kode', 'Uraian'].concat(cfg.xcols.map(c => c.label));
  const rows = nodes.map(n => [TREE_LV[n.lvl] || '', n.id, '  '.repeat(n.lvl) + (n.label || '')].concat(cfg.xcols.map(c => cell(c, n))));
  rows.push(['', 'TOTAL', ''].concat(cfg.xcols.map(c => (c.num || c.pct) ? cell(c, tot) : '')));
  const levels = nodes.map(n => n.lvl).concat([0]);
  const numCols = [], pctCols = [];
  cfg.xcols.forEach((c, i) => { if (c.num) numCols.push(i + 3); if (c.pct) pctCols.push(i + 3); });
  const judul = cfg.judul || 'Rincian Anggaran';
  const sub = (cfg.xsub || '') + (cfg.xsub ? ' · ' : '') + 'Dicetak ' + nowStr() + ' WIB';
  if (kind === 'sheet') {
    if (!isLogged() || !hasPerm('view.sensitive')) { toast('info', 'Masuk diperlukan', 'Google Sheet dibuat di Drive aplikasi, jadi hanya untuk pengelola.'); App.openLogin(); return; }
    toast('info', 'Membuat Google Sheet…', 'Mohon tunggu, ' + fmtNum(rows.length) + ' baris.');
    const r = await apiT('ang.exportSheet', { judul, sub, header, rows, levels, numCols, pctCols }, { errTitle: 'Ekspor Google Sheet gagal' });
    modal({
      title: 'Google Sheet siap', icon: 'bi-google',
      body: `<div class="alert-x success mb-2"><div class="ai"><i class="bi bi-check2-circle"></i></div><div><b>${esc(judul)}</b><div class="small">${fmtNum(rows.length)} baris diekspor ke folder Laporan di Drive aplikasi${r.dibagikan ? ' dan dibagikan ke ' + esc(r.dibagikan) : ''}.</div></div></div>`,
      buttons: [{ label: 'Tutup', close: true }, { label: 'Buka Google Sheet', cls: 'btn-primary', icon: 'bi-box-arrow-up-right', onClick: (c) => { window.open(r.url, '_blank', 'noopener'); c.hide(); } }]
    });
    return;
  }
  const XLSX = await ensureXlsx();
  const s = S.boot.settings;
  const top = [[judul], [(s.satker_nama || s.instansi_nama || '') + ' · Satker ' + (s.satker_kode || '') + ' · TA ' + S.ta], [sub], []];
  const aoa = top.concat([header], rows.map(r => r.map((v, i) => pctCols.indexOf(i) >= 0 && v !== '' ? v / 100 : v)));
  const wsx = XLSX.utils.aoa_to_sheet(aoa);
  const r0 = top.length + 1;
  for (let ri = 0; ri < rows.length; ri++) {
    numCols.forEach(ci => { const a = XLSX.utils.encode_cell({ r: r0 + ri, c: ci }); if (wsx[a] && typeof wsx[a].v === 'number') wsx[a].z = '#,##0'; });
    pctCols.forEach(ci => { const a = XLSX.utils.encode_cell({ r: r0 + ri, c: ci }); if (wsx[a] && typeof wsx[a].v === 'number') wsx[a].z = '0.0%'; });
  }
  wsx['!cols'] = header.map((h, i) => ({ wch: i === 2 ? 60 : i === 1 ? 30 : Math.max(12, h.length + 2) }));
  wsx['!merges'] = [0, 1, 2].map(r => ({ s: { r, c: 0 }, e: { r, c: Math.min(header.length - 1, 6) } }));
  wsx['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: top.length, c: 0 }, e: { r: top.length + rows.length, c: header.length - 1 } }) };
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, wsx, 'Rincian');
  XLSX.writeFile(wb, safeFileName(`${judul} TA ${S.ta} - ${todayISO()}.xlsx`));
  toast('success', 'Ekspor Excel selesai', fmtNum(rows.length) + ' baris.');
}
const XC = {
  num: (label, key) => ({ label, num: true, val: n => Number(n.vals[key]) || 0 }),
  sisa: (label) => ({ label, num: true, val: n => (Number(n.vals.pagu) || 0) - (Number(n.vals.real) || 0) }),
  pct: (label, a, b) => ({ label, pct: true, val: n => { const p = pctOf(n.vals[a], n.vals[b]); return p === null ? '' : Math.round(p * 10) / 10; } })
};
function angFilterDesc(st) {
  const p = [];
  if (st.tim) p.push('Tim ' + (M.timKode(st.tim) || 'belum dipetakan'));
  if (st.pic) p.push('PIC ' + (M.picKode(st.pic) || 'belum dipetakan'));
  if (st.q) p.push('cari "' + st.q + '"');
  if (st.status) p.push('status ' + st.status);
  return p.length ? 'Filter: ' + p.join(', ') : 'Semua kode';
}
/** Dari Dashboard: ekspor rincian pohon anggaran (Non Ops) mengikuti filter tim dashboard. */
App.angExport = async function (what, kind) {
  const d = snap();
  if (!d) return;
  const tim = (S.state.dash || {}).tim || '';
  const rm = realisasiMap(trxAnggaran(d, {}, 'NON_OPS'));
  const list = d.ang.filter(a => a.klas === 'NON_OPS' && (!tim || a.tim === tim));
  const tree = buildTree(list, a => ({ pagu: a.efektif, real: (rm[a.kode] || {}).real || 0, proses: (rm[a.kode] || {}).proses || 0, spp: (rm[a.kode] || {}).spp || 0, sp2dApp: (rm[a.kode] || {}).sp2d || 0, sp2d: Number((d.sp2dIdx[a.kode] || {}).real) || 0 }), angUraian);
  return exportTree({
    roots: tree.roots, judul: 'Rincian Anggaran Non Ops, Realisasi Berjalan dan SP2D', xsub: tim ? 'Tim ' + M.timKode(tim) : 'Semua tim',
    xcols: [{ label: 'Tim / PIC', val: n => n.lvl === 5 && n.row ? (M.timKode(n.row.tim) || '') + (n.row.pic ? ' / ' + M.picKode(n.row.pic) : '') : '' },
      XC.num('Pagu Efektif', 'pagu'), XC.num('Realisasi Berjalan', 'real'), XC.sisa('Sisa Anggaran'), XC.pct('% Realisasi', 'real', 'pagu'),
      XC.num('Status Proses', 'proses'), XC.num('Status SPP', 'spp'), XC.num('Status SP2D (aplikasi)', 'sp2dApp'), XC.num('Realisasi SP2D (SAKTI)', 'sp2d'), XC.pct('% SP2D', 'sp2d', 'pagu')]
  }, kind);
};

// ── Saringan bersama ──────────────────────────────────────────────────
const ANG_BERSIH = () => ({ tim: '', pic: '', kro: '', ro: '', komp: '', blj: '', akun: '', status: '', revisi: false, q: '', hide0: false, lain: false });
function angFilterState(params) {
  let st = S.state.angF = S.state.angF || ANG_BERSIH();
  if (params && Object.keys(params).length) {          // dibuka dari kartu lain → saringan bersih
    st = S.state.angF = ANG_BERSIH();
    ['tim', 'pic', 'akun', 'q', 'status'].forEach(k => { if (params[k] !== undefined) st[k] = params[k]; });
    if (params.st) st.status = params.st;
  }
  return st;
}
App.angSet = function (k, v) {
  const st = angFilterState();
  st[k] = v;
  if (k === 'tim') st.pic = '';
  if (k === 'kro') { st.ro = ''; st.komp = ''; }
  if (k === 'ro') st.komp = '';
  S.params = {};
  rerender();
};
App.angReset = function () { const lain = angFilterState().lain; S.state.angF = Object.assign(ANG_BERSIH(), { lain }); S.params = {}; rerender(); };
function angFilterBar(d, st, klas) {
  const angs = d.ang.filter(a => a.klas === klas);
  const uniq = (fn, lab) => { const m = {}; angs.forEach(a => { const k = fn(a); if (k && !m[k]) m[k] = lab(a); }); return Object.keys(m).sort().map(k => ({ value: k, label: m[k] })); };
  const kros = uniq(a => a.kro, a => a.kro + ' · ' + (a.u_kro || ''));
  const ros = uniq(a => (!st.kro || a.kro === st.kro) ? a.kro + '.' + a.ro : '', a => a.kro + '.' + a.ro + ' · ' + (a.u_ro || ''));
  const komps = uniq(a => (!st.ro || a.kro + '.' + a.ro === st.ro) && (!st.kro || a.kro === st.kro) ? a.kro + '.' + a.ro + '.' + a.komp : '', a => a.komp + ' · ' + (a.u_komp || ''));
  const akuns = uniq(a => a.akun, a => a.akun + ' · ' + (a.u_akun || ''));
  const kosong = angs.some(a => !a.tim), nLain = ['kro', 'ro', 'komp', 'blj', 'akun', 'revisi', 'hide0'].filter(k => st[k]).length;
  const aktif = nLain + ['tim', 'pic', 'q'].concat(S.route === 'ang-berjalan' ? ['status'] : []).filter(k => st[k]).length;
  const sel = (id, label, opts, val, k) => `<div class="f-item"><label for="${id}">${label}</label><select id="${id}" class="form-select" onchange="App.angSet('${k}',this.value)">${selectOpts(opts, val)}</select></div>`;
  return `<div class="card-x mb-3 no-print"><div class="filter-bar f-utama" data-lain="${st.lain}">
    ${sel('aTim', 'Tim', [{ value: '', label: 'Semua tim' }].concat(M.timOpts(true), kosong ? [{ value: '-', label: 'Belum dipetakan' }] : []), st.tim, 'tim')}
    ${sel('aPic', 'PIC', [{ value: '', label: 'Semua PIC' }].concat(M.picOpts(st.tim === '-' ? '' : st.tim, true), angs.some(a => !a.pic) ? [{ value: '-', label: 'Belum dipetakan' }] : []), st.pic, 'pic')}
    <div class="f-item wide"><label for="aQ">Cari kode atau uraian</label><div class="search-box"><i class="bi bi-search" aria-hidden="true"></i><input type="search" id="aQ" class="form-control" placeholder="Misalnya 521211 atau belanja bahan" value="${attr(st.q)}" oninput="App.angSearch(this.value)"></div></div>
    <div class="f-item tetap"><button type="button" class="btn btn-outline" aria-expanded="${st.lain}" data-fk="aLain" onclick="App.angSet('lain',${!st.lain})"><i class="bi bi-sliders" aria-hidden="true"></i> Filter lain${nLain ? ` <span class="pct-pill">${nLain}</span>` : ''}</button></div>
    ${aktif ? `<div class="f-item tetap"><button type="button" class="btn btn-ghost" onclick="App.angReset()">Hapus semua</button></div>` : ''}</div>
    ${st.lain ? `<div class="filter-bar pt-0">${sel('aKro', 'KRO', [{ value: '', label: 'Semua KRO' }].concat(kros), st.kro, 'kro')}${sel('aRo', 'RO', [{ value: '', label: 'Semua RO' }].concat(ros), st.ro, 'ro')}${sel('aKomp', 'Komponen', [{ value: '', label: 'Semua komponen' }].concat(komps), st.komp, 'komp')}
      ${sel('aAkun', 'Akun belanja', [{ value: '', label: 'Semua akun' }].concat(akuns), st.akun, 'akun')}${sel('aBlj', 'Kelompok belanja', [{ value: '', label: 'Semua' }, { value: '521', label: '521 Barang' }, { value: '522', label: '522 Jasa' }, { value: '523', label: '523 Pemeliharaan' }, { value: '524', label: '524 Perjalanan' }, { value: '532', label: '532 Modal' }], st.blj, 'blj')}
      <div class="f-item tetap"><div class="form-check form-switch"><input class="form-check-input" type="checkbox" role="switch" id="aRev" ${st.revisi ? 'checked' : ''} onchange="App.angSet('revisi',this.checked)"><label class="form-check-label" for="aRev">Revisi dalam proses</label></div>
        <div class="form-check form-switch"><input class="form-check-input" type="checkbox" role="switch" id="aHide0" ${st.hide0 ? 'checked' : ''} onchange="App.angSet('hide0',this.checked)"><label class="form-check-label" for="aHide0">Sembunyikan pagu 0</label></div></div></div>` : ''}</div>`;
}
App.angSearch = debounce(function (v) { const el = document.getElementById('aQ'), pos = el ? el.selectionStart : 0; App.angSet('q', v); const n = document.getElementById('aQ'); if (n) { n.focus({ preventScroll: true }); try { n.setSelectionRange(pos, pos); } catch (e) { /* abaikan */ } } }, 250);

function angMatch(a, st, extra) {
  if (st.tim && (a.tim || '-') !== st.tim) return false;
  if (st.pic && (a.pic || '-') !== st.pic) return false;
  if (st.akun && String(a.akun) !== st.akun) return false;
  if (st.revisi && (a.pagu_usul === null || a.pagu_usul === undefined)) return false;
  if (st.kro && a.kro !== st.kro) return false;
  if (st.ro && a.kro + '.' + a.ro !== st.ro) return false;
  if (st.komp && a.kro + '.' + a.ro + '.' + a.komp !== st.komp) return false;
  if (st.blj && String(a.akun).slice(0, 3) !== st.blj) return false;
  if (st.hide0 && !(a.efektif || a.pagu)) return false;
  if (st.q) {
    const q = st.q.toLowerCase();
    const hay = (a.kode + ' ' + [a.u_keg, a.u_kro, a.u_ro, a.u_komp, a.u_sub, a.u_akun, a.uraian].join(' ')).toLowerCase();
    if (hay.indexOf(q) < 0 && a.kode.replace(/\./g, '').indexOf(q.replace(/[.\s]/g, '')) < 0) return false;
  }
  return !extra || extra(a);
}

function revTooltip(a) {
  return a.pagu_usul !== null ? `Pagu DIPA: ${rpText(a.pagu_def)} → Pagu Usulan: ${rpText(a.pagu_usul)}` : '';
}

/** Kartu ringkas di atas tabel: satu kalimat besar + potongan yang bisa ditekan. */
function ringkasBar(besar, kecil, chips) {
  return `<div class="ringkas-bar mb-3"><div><b>${besar}</b>${kecil ? `<span>${kecil}</span>` : ''}</div>${chips ? `<div class="rb-chips">${chips}</div>` : ''}</div>`;
}
function rbChip(on, cls, icon, teks, fn) { return `<button type="button" class="rb-chip ${cls}" aria-pressed="${on}" onclick="${fn}"><i class="bi ${icon}" aria-hidden="true"></i>${teks}</button>`; }

// ── Rincian satu akun: angka, riwayat pagu, dan transaksinya ───────────
App.drillKode = function (kode) {
  const d = snap(), a = d.angIdx[kode] || Object.assign({ kode, u_akun: (d.sp2dIdx[kode] || {}).uraian || '', efektif: 0 }, kodeSplit(kode));
  const pub = d.trx.filter(t => t.kode === kode).sort((x, y) => cmp(y.tgl_selesai, x.tgl_selesai)), w = ws();
  const real = sumBy(pub, t => t.nilai), sisa = (a.efektif || 0) - real, sp = d.sp2dIdx[kode];
  const daftar = pub.length ? `<div class="daftar-trx">${pub.map(t => { const f = w && w.byId[t.id]; return `<button type="button" onclick="${f ? `App.trxDetail('${t.id}')` : `App.pubDetail('${t.id}')`}"><span class="min-w-0"><b class="clamp-2">${esc(t.uraian)}</b><small>${esc(t.jenis)} · ${esc(tglRentang(t.tgl_mulai, t.tgl_selesai))}${f ? ' · ' + esc(isUnreg(t.no_reg) ? 'Belum ada register' : t.no_reg) : ''}</small></span><span class="text-end"><b class="angka">${rpText(t.nilai)}</b>${stPerwabBadge(t.st_perwab, t.tgl_tf)}</span></button>`; }).join('')}</div>`
    : emptyState('bi-receipt', 'Belum ada transaksi pada kode ini');
  drawer({
    title: 'Rincian kode anggaran', icon: 'bi-diagram-3',
    body: `<div class="rc-kepala"><div class="min-w-0"><div class="rc-tanda">${a.klas === 'OPS' ? badge('teal', 'Ops', { icon: 'bi-building' }) : chipTim(a.tim)}${a.pic ? `<span class="small text-muted">${esc(M.picKode(a.pic))}</span>` : ''}${statusSisa(sisa, a.efektif || 0).badge}${a.pagu_usul !== null && a.pagu_usul !== undefined ? badge('violet', 'Revisi dalam proses') : ''}</div>
        <h3>${esc(a.u_akun || kode)}</h3><p><span class="mono">${esc(kode)}</span>${a.u_komp ? '<br>' + esc(a.u_komp) : ''}${a.u_sub ? ' · ' + esc(a.u_sub) : ''}</p></div><div class="rc-nilai ${sisa < 0 ? 'neg' : ''}"><small>Sisa</small>${rpText(sisa)}</div></div>
      <div class="rc-2 sempit"><div class="rc-k"><section><dl class="kv mb-2"><dt>Pagu efektif</dt><dd class="angka fw-bold">${rpText(a.efektif || 0)}</dd><dt>Realisasi</dt><dd class="angka fw-bold">${rpText(real)}</dd>${sp ? `<dt>Sudah cair (SAKTI)</dt><dd class="angka">${rpText(sp.real)}</dd>` : ''}</dl>${barRow(pctOf(real, a.efektif), { cls: statusSisa(sisa, a.efektif || 0).bar, label: 'Serapan' })}</section>
        <section><h4>Riwayat pagu</h4>${riwayatPagu(d, kode, a)}</section></div>
        <div class="rc-k"><section><h4>Transaksi <span>${fmtNum(pub.length)} berkas</span></h4>${daftar}</section></div></div>`
  });
};
function riwayatPagu(d, kode, a) {
  const hs = d.histori.filter(h => h.kode === kode).sort((x, y) => x.versi - y.versi);
  const SRC = { MANUAL: 'Input manual', IMPOR_SAKTI: 'Impor SAKTI', USULAN_REVISI: 'Usulan revisi', IMPOR_RKAKL: 'Impor awal' };
  if (!hs.length && (a.pagu_usul === null || a.pagu_usul === undefined)) return '<p class="small text-muted mb-0">Belum ada catatan perubahan pagu.</p>';
  return `<ul class="timeline mb-0">${hs.map(h => `<li><div class="tl-t">${esc(h.label)} · ${rpText(h.sesudah)}</div><div class="tl-s">${h.versi > 0 ? 'dari ' + rpText(h.sebelum) + ' · ' : ''}${esc(SRC[h.sumber] || h.sumber)} · ${esc(tglIndo(h.tanggal))}${h.oleh ? ' · ' + esc(h.oleh) : ''}</div></li>`).join('')}
    ${a.pagu_usul !== null && a.pagu_usul !== undefined ? `<li><div class="tl-t" style="color:var(--violet)">Pagu usulan · ${rpText(a.pagu_usul)}</div><div class="tl-s">Dipakai menghitung sisa sampai pagu revisi terbit</div></li>` : ''}</ul>`;
}
App.histKode = function (kode) { App.drillKode(kode); };

// ═════ Realisasi Berjalan ═════
PAGES['ang-berjalan'] = (p) => withSnap(d => renderAngBerjalan(d, p));
function renderAngBerjalan(d, p) {
  const st = angFilterState(p), r = rekapData(d, {}), rm = r.rm;
  const dasar = r.baris.filter(b => angMatch(b.a, st));                                  // semua saringan kecuali status
  const perKomp = {}; dasar.forEach(b => { const k = perKomp[b.a.kKomp] = perKomp[b.a.kKomp] || { buruk: 0 }; if (b.key === 'minus' || b.key === 'kuning') k.buruk++; });
  const nMinus = dasar.filter(b => b.key === 'minus').length, nTipis = dasar.filter(b => b.key === 'kuning').length, nAman = Object.values(perKomp).filter(k => !k.buruk).length;
  const rows = dasar.filter(b => !st.status || (st.status === 'aman' ? !perKomp[b.a.kKomp].buruk : b.key === st.status));
  const T = { pagu: sumBy(rows, b => b.pagu), real: sumBy(rows, b => b.real) }; T.sisa = T.pagu - T.real;
  const byKode = {}; rows.forEach(b => { byKode[b.kode] = b; });
  const tree = buildTree(rows.map(b => b.a), a => { const b = byKode[a.kode]; return { pagu: b.pagu, real: b.real, minus: b.key === 'minus' ? 1 : 0, tipis: b.key === 'kuning' ? 1 : 0, usul: a.pagu_usul !== null ? 1 : 0 }; }, angUraian);
  const nKomp = Object.values(tree.idx).filter(n => n.lvl === 3).length;
  const set = (k) => `App.angSet('status','${st.status === k ? '' : k}')`;
  document.getElementById('view').innerHTML = angShell(`Realisasi berjalan Non Ops TA ${S.ta}. Data per ${waktuData()}`,
    ringkasBar(`<span class="${T.sisa < 0 ? 'neg' : ''}">Sisa ${rpShort(T.sisa)}</span>`, `dari pagu ${rpShort(T.pagu)}, terserap ${fmtPct(pctOf(T.real, T.pagu))}`,
      rbChip(st.status === 'aman', 'success', 'bi-check-circle-fill', `${fmtNum(nAman)} komponen aman`, set('aman')) + rbChip(st.status === 'kuning', 'warning', 'bi-exclamation-triangle-fill', `${fmtNum(nTipis)} kode hampir habis`, set('kuning')) + rbChip(st.status === 'minus', 'danger', 'bi-exclamation-octagon-fill', `${fmtNum(nMinus)} kode minus`, set('minus'))) +
    angFilterBar(d, st, 'NON_OPS') +
    `<section class="card-x"><div class="card-h"><h2 class="judul-kartu">${{ minus: fmtNum(rows.length) + ' kode minus', kuning: fmtNum(rows.length) + ' kode hampir habis', aman: 'Komponen aman' }[st.status] || 'Anggaran per komponen'} <span class="card-sub">${st.status && st.status !== 'aman' ? 'di ' + fmtNum(nKomp) + ' komponen' : fmtNum(nKomp) + ' komponen, ' + fmtNum(rows.length) + ' kode akun'}</span></h2>${treeTools('treeBj')}</div><div id="treeBj"></div></section>`);
  treeMount('treeBj', {
    roots: tree.roots, idx: tree.idx, bukaSemua: !!(st.q || (st.status && st.status !== 'aman') || st.akun || st.revisi),
    sub: n => n.lvl === 5 && n.row.pagu_usul !== null ? `<span class="d-block mt-1">${badge('violet', 'Revisi dalam proses', { title: revTooltip(n.row) })}</span>` : '',
    cols: [kolTim(tree.idx), { label: 'Pagu', istilah: 'pagu', v: n => n.vals.pagu }, { label: 'Realisasi', istilah: 'real', v: n => n.vals.real }, { label: 'Sisa', istilah: 'sisa', v: n => n.vals.pagu - n.vals.real },
      { label: 'Serapan', istilah: 'pct', bar: n => pctOf(n.vals.real, n.vals.pagu), barCls: n => n.total ? undefined : stNode(n).bar }, kolStatus()],
    judul: 'Realisasi Berjalan Non Ops', xsub: angFilterDesc(st),
    xcols: [{ label: 'Tim / PIC', val: n => n.lvl === 5 && n.row ? (M.timKode(n.row.tim) || 'Belum dipetakan') + (n.row.pic ? ' / ' + M.picKode(n.row.pic) : '') : '' },
      XC.num('Pagu Efektif', 'pagu'), XC.num('Realisasi Berjalan', 'real'), XC.sisa('Sisa'), XC.pct('% Serapan', 'real', 'pagu'),
      { label: 'Status', val: n => n.lvl === 5 && n.row ? [({ minus: 'Minus', kuning: 'Hampir habis', habis: 'Habis', normal: 'Aman' })[statusSisa(n.vals.pagu - n.vals.real, n.vals.pagu).key] || '', n.row.pagu_usul !== null ? 'Revisi dalam proses' : ''].filter(Boolean).join('; ') : '' }],
    onLeaf: n => App.drillKode(n.row.kode)
  });
}

// ═════ Realisasi SP2D ═════
PAGES['ang-sp2d'] = (p) => withSnap(d => renderAngSp2d(d, p));
function renderAngSp2d(d, p) {
  const st = angFilterState(p), meta = d.sp2d.meta;
  const nonKeg = String(S.boot.settings.kode_keg_nonops || '4493').split(',').map(s => s.trim());
  if (!meta) {
    document.getElementById('view').innerHTML = angShell('Realisasi resmi dari laporan SAKTI GLP039', `<div class="card-x">${emptyState('bi-cloud-arrow-up', 'Belum ada data SP2D', 'Data ini berasal dari laporan GLP039 yang diimpor dari SAKTI.',
      canRoute('sp2d-impor') ? '<button type="button" class="btn btn-primary mt-3" onclick="App.go(\'sp2d-impor\')">Impor GLP039</button>' : '')}</div>`);
    return;
  }
  const rows = d.sp2d.rows.filter(r => nonKeg.indexOf(r.keg) >= 0).map(r => {
    const a = d.angIdx[r.kode] || {};
    return Object.assign({}, r, { u_keg: a.u_keg, u_kro: a.u_kro, u_ro: a.u_ro, u_komp: a.u_komp, u_sub: a.u_sub, u_akun: a.u_akun || r.uraian, tim: a.tim, pic: a.pic, pagu_usul: a.pagu_usul === undefined ? null : a.pagu_usul, efektif: Number(r.pagu) || 0, inMaster: !!a.kode });
  }).filter(r => angMatch(r, st));
  const t = { pagu: 0, lock: 0, real: 0, sisa: 0 };
  rows.forEach(r => { t.pagu += +r.pagu || 0; t.lock += +r.lock || 0; t.real += +r.real || 0; t.sisa += +r.sisa || 0; });
  const tree = buildTree(rows, r => ({ pagu: r.pagu, lock: r.lock, real: r.real, sisa: r.sisa }), angUraian);
  document.getElementById('view').innerHTML = angShell(`Laporan SAKTI GLP039 sampai ${meta.periode}, diimpor ${tglIndo(meta.tgl_impor)}`,
    ringkasBar(`Sudah cair ${rpShort(t.real)}`, `${fmtPct(pctOf(t.real, t.pagu))} dari pagu SAKTI ${rpShort(t.pagu)}. Sisa ${rpShort(t.sisa)}${t.lock ? ', terkunci ' + rpShort(t.lock) : ''}`) +
    angFilterBar(d, st, 'NON_OPS') +
    `<section class="card-x"><div class="card-h"><h2 class="judul-kartu">SP2D per komponen</h2>${treeTools('treeSp')}</div><div id="treeSp"></div></section>`);
  treeMount('treeSp', {
    roots: tree.roots, idx: tree.idx, bukaSemua: !!(st.q || st.akun),
    sub: n => n.lvl === 5 && !n.row.inMaster ? `<span class="d-block mt-1">${badge('warning', 'Belum ada di daftar kode')}</span>` : '',
    cols: [kolTim(tree.idx), { label: 'Pagu SAKTI', v: n => n.vals.pagu }, { label: 'Sudah cair', istilah: 'sp2d', v: n => n.vals.real }, { label: 'Sisa SAKTI', v: n => n.vals.sisa }, { label: 'Terkunci', v: n => n.vals.lock }, { label: 'Persen', bar: n => pctOf(n.vals.real, n.vals.pagu) }],
    judul: 'Realisasi SP2D SAKTI GLP039', xsub: 'Periode ' + meta.periode + ' · ' + angFilterDesc(st),
    xcols: [XC.num('Pagu SAKTI', 'pagu'), XC.num('Lock Pagu', 'lock'), XC.num('Realisasi SP2D', 'real'), XC.num('Sisa SAKTI', 'sisa'), XC.pct('% Realisasi', 'real', 'pagu')],
    onLeaf: n => App.drillKode(n.row.kode)
  });
}

// ═════ Analisis GAP ═════
const GAP_JENIS = {
  BELUM_DITANDAI: badge('warning', 'Belum ditandai SP2D'), TERTUKAR: badge('violet', 'Kode tertukar'), CEK_SPP: badge('warning', 'Cek berkas SPP'), CEK_PROSES: badge('warning', 'Cek berkas proses'),
  BELUM_DICATAT: badge('danger', 'Belum dicatat'), LEBIH_BARU: badge('info', 'Setelah impor'), TIDAK_DI_SAKTI: badge('danger', 'Belum ada di SAKTI'), CEK_NILAI: badge('neutral', 'Cek nilai')
};
/** Kode yang SP2D-nya berbeda antara aplikasi dan SAKTI, terbesar dulu, lengkap dengan petunjuk sebabnya. */
function gapBeda(d, rows, meta) {
  const ada = {}; rows.forEach(r => { ada[r.kode] = r; });
  const trx = d.trx.filter(t => ada[t.kode]).map(t => ({ kode: t.kode, st: t.st_perwab, nilai: Number(t.nilai) || 0, reg: isUnreg(t.no_reg) ? 'tanpa register' : t.no_reg, tgl_sp2d: t.tgl_sp2d }));
  return selisihSp2d(rows.map(r => ({ kode: r.kode, app: r.sp2dApp, sakti: r.sp2d })), trx, String(meta.tgl_impor || '').slice(0, 10), rpText).map(x => Object.assign({ id: x.kode, u_akun: ada[x.kode].u_akun, tim: ada[x.kode].tim }, x));
}
const gapRing = (judul, l, cls) => `<div><small>${judul}</small><b class="${l.length ? (cls === 'merah' ? 'beda-k' : 'beda-l') : ''}">${rpShort(l.reduce((a, x) => a + Math.abs(x.selisih), 0))}</b><span>${fmtNum(l.length)} kode</span></div>`;
PAGES['ang-gap'] = (p) => withSnap(d => renderAngGap(d, p));
function renderAngGap(d, p) {
  const st = angFilterState(p), rm = rekapData(d, {}).rm, meta = d.sp2d.meta;
  const list = d.ang.filter(a => a.klas === 'NON_OPS' && angMatch(a, st));
  const kodeSet = new Set(list.map(a => a.kode));
  d.sp2d.rows.forEach(r => { if (!d.angIdx[r.kode] && String(S.boot.settings.kode_keg_nonops || '4493').split(',').map(x => x.trim()).indexOf(r.keg) >= 0 && angMatch(Object.assign({ efektif: r.pagu, u_akun: r.uraian }, r), st)) kodeSet.add(r.kode); });
  const rows = [...kodeSet].map(k => {
    const a = d.angIdx[k] || Object.assign({ kode: k, u_akun: (d.sp2dIdx[k] || {}).uraian }, kodeSplit(k)), r = rm[k] || {}, s = d.sp2dIdx[k] || {};
    const o = Object.assign({}, a, { berjalan: r.real || 0, sp2d: Number(s.real) || 0, proses: r.proses || 0, spp: r.spp || 0, sp2dApp: r.sp2d || 0, nP: r.nProses || 0, nS: r.nSpp || 0 });
    o.gap = o.berjalan - o.sp2d; return o;
  });
  const T = { berjalan: 0, sp2d: 0, proses: 0, spp: 0, sp2dApp: 0, gap: 0 };
  rows.forEach(r => Object.keys(T).forEach(k => { T[k] += r[k]; }));
  const amb = Number(S.boot.settings.ambang_rekonsiliasi) || 5, selisih = T.sp2d ? Math.abs(T.sp2dApp - T.sp2d) / T.sp2d * 100 : 0;
  const top = rows.filter(r => r.gap > 0).sort((a, b) => b.gap - a.gap).slice(0, 5);
  const beda = meta ? gapBeda(d, rows, meta) : [], bL = beda.filter(x => x.selisih > 0), bK = beda.filter(x => x.selisih < 0), nCair = rows.filter(r => r.sp2dApp || r.sp2d).length;
  const tree = buildTree(rows, r => ({ berjalan: r.berjalan, sp2d: r.sp2d, gap: r.gap, proses: r.proses, spp: r.spp, sp2dApp: r.sp2dApp }), angUraian);
  document.getElementById('view').innerHTML = angShell('Sudah dibelanjakan tetapi belum cair' + (meta ? ', dibanding SAKTI ' + meta.periode : ''),
    ringkasBar(`GAP ${rpShort(T.gap)}`, `${rpShort(T.proses)} masih proses, ${rpShort(T.spp)} sudah SPP`) +
    (!meta ? `<div class="alert-x warning mb-3"><div class="ai"><i class="bi bi-cloud-slash" aria-hidden="true"></i></div><div><b>Data SAKTI belum diimpor</b><div class="small">Semua realisasi dihitung sebagai GAP sampai laporan GLP039 diimpor.</div></div></div>`
      : selisih > amb ? `<div class="alert-x warning mb-3"><div class="ai"><i class="bi bi-exclamation-triangle" aria-hidden="true"></i></div><div><b>Status SP2D di aplikasi perlu diperbarui</b><div class="small">Di aplikasi ${rpText(T.sp2dApp)}, di SAKTI ${rpText(T.sp2d)}. Selisih ${fmtPct(selisih)}, batas wajarnya ${amb}%.</div></div></div>` : '') +
    angFilterBar(d, st, 'NON_OPS') +
    (meta && serverBaru() ? `<div class="mb-3">${kartuAi(st.tim, 'gap')}</div>` : '') +
    (meta ? `<section class="card-x mb-3"><div class="card-h"><h2 class="judul-kartu">Letak selisih SP2D</h2><span class="card-sub">SP2D di aplikasi dibanding SAKTI</span></div>
      <div class="gap-ring">${gapRing('Aplikasi lebih besar', bL, 'biru')}${gapRing('SAKTI lebih besar', bK, 'merah')}<div><small>Sudah cocok</small><b>${fmtNum(nCair - beda.length)} kode</b><span>dari ${fmtNum(nCair)} kode yang sudah ada SP2D-nya</span></div></div><div id="tblBeda"></div></section>` : '') +
    (top.length ? `<section class="card-x mb-3"><div class="card-h"><h2 class="judul-kartu">GAP terbesar</h2><span class="card-sub">Dahulukan pencairan kode ini</span></div><div id="tblGapTop"></div></section>` : '') +
    `<section class="card-x"><div class="card-h"><h2 class="judul-kartu">GAP per komponen</h2>${treeTools('treeGap')}</div><div id="treeGap"></div></section>`);
  if (meta) Tbl.render('tblBeda', {
    rows: beda, pageSize: 10, compact: true, onRow: k => App.drillKode(k), namaBaris: r => r.u_akun, emptyIcon: 'bi-check2-circle', emptyText: 'SP2D di aplikasi dan SAKTI sudah sama',
    cols: [
      { key: 'u_akun', label: 'Kode anggaran', render: r => `<div class="tbl-uraian"><div class="t1 clamp-2">${esc(r.u_akun || '')}</div><div class="t2 mono">${esc(r.kode)}</div></div>` },
      { key: 'tim', label: 'Tim', sortVal: r => M.timKode(r.tim), render: r => chipTim(r.tim) },
      { key: 'app', label: 'SP2D aplikasi', align: 'r', render: r => rp(r.app) },
      { key: 'sakti', label: 'SP2D SAKTI', align: 'r', render: r => rp(r.sakti) },
      { key: 'selisih', label: 'Selisih', align: 'r', sortVal: r => Math.abs(r.selisih), render: r => `<b class="${r.selisih > 0 ? 'beda-l' : 'beda-k'}">${r.selisih > 0 ? '+' : '−'}${rp(Math.abs(r.selisih))}</b><div class="cell-sub">${r.selisih > 0 ? 'aplikasi lebih besar' : 'SAKTI lebih besar'}</div>` },
      { key: 'teks', label: 'Petunjuk', cls: 'kol-petunjuk', render: r => `${GAP_JENIS[r.jenis] || ''}<div class="cell-sub">${esc(r.teks)}</div>` }],
    card: r => `<button type="button" class="ak" onclick="App.drillKode('${r.kode}')"><span class="ak-t"><b>${esc(r.u_akun || '')}<small class="d-block text-muted fw-normal mono">${esc(r.kode)}</small></b>${chipTim(r.tim)}</span><span class="ak-3"><span><small>Aplikasi</small>${rpShort(r.app)}</span><span><small>SAKTI</small>${rpShort(r.sakti)}</span><span><small>Selisih</small><b class="${r.selisih > 0 ? 'beda-l' : 'beda-k'}">${r.selisih > 0 ? '+' : '−'}${rpShort(Math.abs(r.selisih))}</b></span></span><span class="d-block small text-muted mt-1">${esc(r.teks)}</span></button>`
  });
  if (top.length) Tbl.render('tblGapTop', {
    rows: top.map(r => Object.assign({ id: r.kode }, r)), pageSize: 0, compact: true, onRow: k => App.drillKode(k), namaBaris: r => r.u_akun,
    cols: [
      { key: 'u_akun', label: 'Uraian', render: r => `<div class="tbl-uraian"><div class="t1 clamp-2">${esc(r.u_akun || '')}</div><div class="t2 mono">${esc(r.kode)}</div></div>` },
      { key: 'tim', label: 'Tim', sortVal: r => M.timKode(r.tim), render: r => chipTim(r.tim) },
      { key: 'gap', label: 'GAP', align: 'r', render: r => `<b>${rp(r.gap)}</b>` },
      { key: 'proses', label: 'Masih proses', align: 'r', render: r => `${rp(r.proses)}<div class="cell-sub">${r.nP} berkas</div>` },
      { key: 'spp', label: 'Sudah SPP', align: 'r', render: r => `${rp(r.spp)}<div class="cell-sub">${r.nS} berkas</div>` }],
    card: r => `<button type="button" class="ak" onclick="App.drillKode('${r.kode}')"><span class="ak-t"><b>${esc(r.u_akun || '')}<small class="d-block text-muted fw-normal mono">${esc(r.kode)}</small></b>${chipTim(r.tim)}</span><span class="ak-3 mb-0"><span><small>GAP</small>${rpShort(r.gap)}</span><span><small>Proses</small>${rpShort(r.proses)}</span><span><small>SPP</small>${rpShort(r.spp)}</span></span></button>`
  });
  treeMount('treeGap', {
    roots: tree.roots, idx: tree.idx, bukaSemua: !!(st.q || st.akun),
    cols: [{ label: 'Berjalan', istilah: 'real', v: n => n.vals.berjalan }, { label: 'Sudah cair', istilah: 'sp2d', v: n => n.vals.sp2d }, { label: 'GAP', istilah: 'gap', v: n => n.vals.gap }, { label: 'Masih proses', v: n => n.vals.proses }, { label: 'Sudah SPP', v: n => n.vals.spp }, { label: 'SP2D di aplikasi', v: n => n.vals.sp2dApp }],
    judul: 'Analisis GAP', xsub: (meta ? 'SP2D ' + meta.periode + ' · ' : '') + angFilterDesc(st),
    xcols: [XC.num('Realisasi Berjalan', 'berjalan'), XC.num('Realisasi SP2D (SAKTI)', 'sp2d'), XC.num('GAP', 'gap'), XC.num('Status Proses', 'proses'), XC.num('Status SPP', 'spp'), XC.num('SP2D (aplikasi)', 'sp2dApp')],
    onLeaf: n => App.drillKode(n.row.kode)
  });
}

// ═════ Revisi & Riwayat Pagu ═════
const REV_ST = { DIUSULKAN: ['violet', 'Diusulkan', 'bi-hourglass-split'], PAGU_TERBIT: ['success', 'Pagu terbit'], DIBATALKAN: ['neutral', 'Dibatalkan'] };
PAGES['ang-revisi'] = (p) => withSnap(d => renderAngRevisi(d, p));
App.revSet = function (k, v) { S.state.angRev[k] = v; rerender(); };
function kartuUsulan(u, d, aksi) {
  const rs = REV_ST[u.status] || REV_ST.DIUSULKAN, bersih = (Number(u.total_tambah) || 0) - (Number(u.total_kurang) || 0);
  const canAct = aksi !== false && isLogged() && u.status === 'DIUSULKAN' && (isSA() || (u.klasifikasi !== 'OPS' && (S.user.role_id !== 'PIC_KEGIATAN' || S.user.tim_id === u.tim_id)));
  return `<article class="card-x"><div class="card-h"><div><h3 class="judul-kartu">${esc(u.no_usulan)}</h3><span class="card-sub">${u.klasifikasi === 'OPS' ? 'Ops' : 'Tim ' + esc(M.timKode(u.tim_id) || '–')} · ${esc(tglIndo(u.tgl_usulan))} · ${esc(u.created_by || '')}</span></div>${badge(rs[0], rs[1], { icon: rs[2] })}</div>
    <div class="card-b">${u.justifikasi ? `<p class="mb-3">${esc(u.justifikasi)}</p>` : ''}
      <div class="daftar-rev">${u.items.map(i => `<div><span class="min-w-0"><b class="clamp-2">${esc((d.angIdx[i.kode_lengkap] || {}).u_akun || i.kode_lengkap)}</b><small class="mono">${esc(i.kode_lengkap)}</small></span>
        <span class="angka"><small>Sebelum</small>${rpText(i.pagu_sebelum)}</span><span class="angka"><small>Sesudah</small>${rpText(i.pagu_usulan_sesudah)}</span><span>${i.arah === 'TAMBAH' ? badge('success', '+' + rpText(i.nilai), { icon: 'bi-arrow-up' }) : badge('due', '-' + rpText(i.nilai), { icon: 'bi-arrow-down' })}</span></div>`).join('')}</div>
      <div class="d-flex justify-content-between gap-2 flex-wrap mt-3 pt-2 border-top"><span class="small text-muted">Perubahan bersih <b class="${bersih ? 'neg' : ''}">${rpText(bersih)}</b>${u.tgl_terbit ? ' · terbit ' + esc(tglIndo(u.tgl_terbit)) : ''}</span>
        ${canAct ? `<span class="d-flex gap-2 flex-wrap no-print">${hasPerm('budget.revise') || hasPerm('budget.revise_close') ? `<button type="button" class="btn btn-sm btn-outline" onclick="App.revisiBatal('${u.usulan_id}','${attr(u.no_usulan)}')">Batalkan usulan</button>` : ''}${hasPerm('budget.revise_close') ? `<button type="button" class="btn btn-sm btn-primary" onclick="App.revisiTerbit('${u.usulan_id}','${attr(u.no_usulan)}')">Tandai pagu terbit</button>` : ''}</span>` : ''}</div></div></article>`;
}
function renderAngRevisi(d, p) {
  const st = S.state.angRev = S.state.angRev || { tab: 'usulan', tim: '', status: '', q: '', direvisi: true };
  const usulan = d.revisi.filter(u => (!st.tim || u.tim_id === st.tim) && (!st.status || u.status === st.status)).sort((a, b) => cmp(b.created_at, a.created_at));
  const hist = {}; d.histori.forEach(h => { (hist[h.kode] = hist[h.kode] || []).push(h); });
  const kodeRows = Object.keys(hist).map(k => { const a = d.angIdx[k] || { kode: k }, hs = hist[k].sort((x, y) => x.versi - y.versi); return { id: k, kode: k, a, hs, revisi: hs.filter(h => h.versi > 0).length }; })
    .filter(r => (!st.direvisi || r.revisi > 0 || (r.a.pagu_usul !== null && r.a.pagu_usul !== undefined)) && (!st.tim || r.a.tim === st.tim) && (!st.q || (r.kode + ' ' + (r.a.u_akun || '')).toLowerCase().indexOf(st.q.toLowerCase()) >= 0));
  const aktif = d.revisi.filter(u => u.status === 'DIUSULKAN');
  document.getElementById('view').innerHTML = angShell('Usulan revisi langsung dipakai menghitung sisa, sampai pagu barunya terbit di SAKTI',
    ringkasBar(aktif.length ? `${fmtNum(aktif.length)} usulan menunggu terbit` : 'Tidak ada usulan yang menunggu', aktif.length ? `Total penambahan ${rpShort(sumBy(aktif, u => u.total_tambah))}` : '', canRoute('ws-revisi') && hasPerm('budget.revise') ? `<button type="button" class="btn btn-sm btn-primary" onclick="App.go('ws-revisi')"><i class="bi bi-plus-lg" aria-hidden="true"></i> Buat usulan</button>` : '') +
    `<div class="card-x mb-3 no-print"><div class="filter-bar">
      <div class="f-item tetap"><div class="seg" style="grid-template-columns:auto auto" role="group" aria-label="Pilih isi">${[['usulan', 'Usulan revisi'], ['riwayat', 'Riwayat pagu']].map(x => `<button type="button" class="${st.tab === x[0] ? 'on' : ''}" aria-pressed="${st.tab === x[0]}" onclick="App.revSet('tab','${x[0]}')" style="padding:0 16px">${x[1]}</button>`).join('')}</div></div>
      <div class="f-item"><label for="rvTim">Tim</label><select id="rvTim" class="form-select" onchange="App.revSet('tim',this.value)">${selectOpts([{ value: '', label: 'Semua tim' }].concat(M.timOpts(true)), st.tim)}</select></div>
      ${st.tab === 'usulan' ? `<div class="f-item"><label for="rvSt">Status</label><select id="rvSt" class="form-select" onchange="App.revSet('status',this.value)">${selectOpts([{ value: '', label: 'Semua status' }].concat(Object.keys(REV_ST).map(k => ({ value: k, label: REV_ST[k][1] }))), st.status)}</select></div>`
        : `<div class="f-item wide"><label for="rvQ">Cari kode atau uraian</label><input type="search" id="rvQ" class="form-control" value="${attr(st.q)}" onchange="App.revSet('q',this.value)"></div>
           <div class="f-item tetap"><div class="form-check form-switch"><input class="form-check-input" type="checkbox" role="switch" id="rvDir" ${st.direvisi ? 'checked' : ''} onchange="App.revSet('direvisi',this.checked)"><label class="form-check-label" for="rvDir">Hanya yang pernah direvisi</label></div></div>`}
    </div></div>
    ${st.tab === 'usulan' ? `<div class="stack">${usulan.map(u => kartuUsulan(u, d)).join('') || `<div class="card-x">${emptyState('bi-file-earmark-diff', 'Belum ada usulan revisi', st.tim || st.status ? 'Tidak ada yang cocok dengan saringan ini.' : 'Usulan dari PIC Kegiatan akan tampil di sini.')}</div>`}</div>` : `<div class="card-x"><div id="tblHist"></div></div>`}`);
  if (st.tab === 'riwayat') Tbl.render('tblHist', {
    rows: kodeRows, pageSize: 50, emptyText: 'Belum ada riwayat yang cocok', onRow: k => App.drillKode(k), namaBaris: r => r.a.u_akun || r.kode,
    cols: [
      { key: 'u', label: 'Uraian', sortVal: r => r.a.u_akun, render: r => `<div class="tbl-uraian"><div class="t1 clamp-2">${esc(r.a.u_akun || '')}</div><div class="t2 mono">${esc(r.kode)}</div></div>` },
      { key: 'tim', label: 'Tim', sortVal: r => M.timKode(r.a.tim), render: r => r.a.klas === 'OPS' ? 'Ops' : chipTim(r.a.tim) },
      { key: 'awal', label: 'Pagu awal', align: 'r', sortVal: r => r.hs[0].sesudah, render: r => rp(r.hs[0].sesudah) },
      { key: 'def', label: 'Pagu definitif', align: 'r', sortVal: r => r.a.pagu_def, render: r => rp(r.a.pagu_def || 0) },
      { key: 'usul', label: 'Pagu usulan', align: 'r', sortVal: r => r.a.pagu_usul, render: r => r.a.pagu_usul !== null && r.a.pagu_usul !== undefined ? `<b>${rp(r.a.pagu_usul)}</b>` : '–' },
      { key: 'revisi', label: 'Direvisi', align: 'r', render: r => r.revisi ? r.revisi + ' kali' : 'belum pernah' },
      { key: 'last', label: 'Terakhir berubah', sortVal: r => r.hs[r.hs.length - 1].tanggal, render: r => `<span class="nowrap">${esc(tglPendek(r.hs[r.hs.length - 1].tanggal))}</span>` }],
    card: r => `<button type="button" class="ak" onclick="App.drillKode('${r.kode}')"><span class="ak-t"><b>${esc(r.a.u_akun || '')}<small class="d-block text-muted fw-normal mono">${esc(r.kode)}</small></b>${r.a.klas === 'OPS' ? 'Ops' : chipTim(r.a.tim)}</span><span class="ak-3 mb-0"><span><small>Awal</small>${rpShort(r.hs[0].sesudah)}</span><span><small>Definitif</small>${rpShort(r.a.pagu_def || 0)}</span><span><small>Usulan</small>${r.a.pagu_usul !== null && r.a.pagu_usul !== undefined ? rpShort(r.a.pagu_usul) : '–'}</span></span></button>`
  });
}
App.revisiTerbit = async function (id, no) {
  const ok = await confirmDialog({ title: 'Pagu revisi sudah terbit?', message: `Pagu definitif kode-kode pada ${no} akan diganti dengan pagu usulan dan dicatat di riwayat pagu.`, confirmText: 'Ya, tandai terbit' });
  if (!ok) return;
  await apiT('ang.revisiTerbit', { usulan_id: id });
  toast('success', no + ' ditandai terbit');
  refreshData({ rerender: true, label: 'Memperbarui pagu…' });
};
App.revisiBatal = async function (id, no) {
  const r = await confirmDialog({ title: 'Batalkan usulan ' + no + '?', message: 'Pagu usulan akan dikembalikan ke pagu definitif.', danger: true, confirmText: 'Batalkan usulan', reason: 'Alasan pembatalan' });
  if (!r) return;
  await apiT('ang.revisiBatal', { usulan_id: id, alasan: r });
  toast('success', no + ' dibatalkan');
  refreshData({ rerender: true });
};

// ═════ Anggaran Ops ═════
PAGES['ang-ops'] = (p) => withSnap(d => renderAngOps(d, p));
App.opsSet = function (k, v) { S.state.opsF[k] = v; rerender(); };
function renderAngOps(d) {
  const st = S.state.opsF = S.state.opsF || { komp: '', akun: '', q: '' }, r = rekapData(d, { klas: 'OPS' }), keg = S.boot.settings.kode_keg_ops || '4492';
  const list = r.baris.filter(b => (!st.komp || b.a.kSub === st.komp) && (!st.akun || b.a.akun === st.akun) && (!st.q || (b.kode + ' ' + b.a.u_akun + ' ' + b.a.u_sub + ' ' + b.a.u_komp).toLowerCase().indexOf(st.q.toLowerCase()) >= 0));
  const T = { pagu: sumBy(list, b => b.pagu), real: sumBy(list, b => b.real) };
  const subs = {}, akuns = {}, byKode = {}; r.baris.forEach(b => { subs[b.a.kSub] = b.a.sub + ' · ' + (b.a.u_sub || b.a.u_komp); akuns[b.a.akun] = b.a.akun + ' · ' + b.a.u_akun; byKode[b.kode] = b; });
  const tree = buildTree(list.map(b => b.a), a => { const b = byKode[a.kode]; return { pagu: b.pagu, real: b.real, minus: b.key === 'minus' ? 1 : 0, tipis: b.key === 'kuning' ? 1 : 0 }; }, angUraian);
  document.getElementById('view').innerHTML = angShell(`Belanja operasional kegiatan ${keg}`,
    ringkasBar(`Sisa ${rpShort(T.pagu - T.real)}`, `dari pagu ${rpShort(T.pagu)}, terserap ${fmtPct(pctOf(T.real, T.pagu))}`) +
    `<div class="card-x mb-3 no-print"><div class="filter-bar">
      <div class="f-item"><label for="oK">Subkomponen</label><select id="oK" class="form-select" onchange="App.opsSet('komp',this.value)">${selectOpts([{ value: '', label: 'Semua subkomponen' }].concat(Object.keys(subs).sort().map(k => ({ value: k, label: subs[k] }))), st.komp)}</select></div>
      <div class="f-item"><label for="oA">Akun belanja</label><select id="oA" class="form-select" onchange="App.opsSet('akun',this.value)">${selectOpts([{ value: '', label: 'Semua akun' }].concat(Object.keys(akuns).sort().map(k => ({ value: k, label: akuns[k] }))), st.akun)}</select></div>
      <div class="f-item wide"><label for="oQ">Cari kode atau uraian</label><input type="search" id="oQ" class="form-control" value="${attr(st.q)}" onchange="App.opsSet('q',this.value)"></div>
      ${st.komp || st.akun || st.q ? `<div class="f-item tetap"><button type="button" class="btn btn-ghost" onclick="S.state.opsF=null;App.rerender()">Hapus semua</button></div>` : ''}</div></div>
    <section class="card-x"><div class="card-h"><h2 class="judul-kartu">Anggaran Ops per komponen</h2>${treeTools('treeOps')}</div><div id="treeOps"></div></section>`);
  if (!S.state.tree_treeOps) S.state.tree_treeOps = new Set(Object.keys(tree.idx).filter(k => tree.idx[k].lvl === 3));
  treeMount('treeOps', {
    roots: tree.roots, idx: tree.idx, bukaSemua: !!(st.q || st.komp || st.akun), emptyText: 'Kode Ops belum tersedia', emptySub: 'Super Admin dapat memuatnya dari menu Kode Anggaran & Pagu.',
    cols: [{ label: 'Pagu', istilah: 'pagu', v: n => n.vals.pagu }, { label: 'Realisasi', istilah: 'real', v: n => n.vals.real }, { label: 'Sisa', istilah: 'sisa', v: n => n.vals.pagu - n.vals.real }, { label: 'Serapan', istilah: 'pct', bar: n => pctOf(n.vals.real, n.vals.pagu), barCls: n => n.total ? undefined : stNode(n).bar }, kolStatus()],
    judul: 'Anggaran Operasional ' + keg, xsub: st.q || st.komp || st.akun ? 'Data tersaring' : 'Semua kode Ops',
    xcols: [XC.num('Pagu', 'pagu'), XC.num('Realisasi', 'real'), XC.sisa('Sisa'), XC.pct('% Serapan', 'real', 'pagu')],
    onLeaf: n => App.drillKode(n.row.kode)
  });
}
