/* ── 10 · DASHBOARD: kesimpulan → tindak lanjut → rekap → grafik (PRD F1) ── */

PAGES['dashboard'] = () => {
  if (!snap()) { const v = document.getElementById('view'); if (!v.querySelector('.dash')) v.innerHTML = skeleton('dash'); }
  withSnap(renderDashboard);
};

function dashState() { return S.state.dash = S.state.dash || { tim: '', m1: '', m2: '', rekap: 'tim', urut: '', arah: -1, buka: {}, tabel: {} }; }
function dashFilter() {
  const st = dashState(), y = S.ta;
  return {
    tim: st.tim,
    from: st.m1 ? `${y}-${String(st.m1).padStart(2, '0')}-01` : '',
    to: st.m2 ? isoAdd(`${st.m2 === '12' ? y + 1 : y}-${String(st.m2 === '12' ? 1 : Number(st.m2) + 1).padStart(2, '0')}-01`, -1) : '',
    st
  };
}
App.dashSet = function (k, v) { dashState()[k] = v; rerender(); };
App.dashReset = function () { S.state.dash = null; rerender(); };

/** Waktu data terakhir dicocokkan dengan server. */
function waktuData() { const a = S.dataAt; return a ? tglIndo(a) + ' pukul ' + String(a).slice(11, 16).replace(':', '.') : 'belum tersedia'; }
function sapaan() { const j = Number(nowStr().slice(-5, -3)); return j < 11 ? 'Selamat pagi' : j < 15 ? 'Selamat siang' : j < 18 ? 'Selamat sore' : 'Selamat malam'; }

function renderDashboard(d) {
  const s = S.boot.settings, f = dashFilter(), st = f.st;
  const r = rekapData(d, { tim: f.tim, from: f.from, to: f.to });      // angka & rekap mengikuti saringan
  const rk = f.from || f.to ? rekapData(d, { tim: f.tim }) : r;         // kesimpulan & tindak lanjut selalu keadaan setahun
  const ops = rekapData(d, { klas: 'OPS', from: f.from, to: f.to });
  const ks = kesimpulan(rk), tl = tindakan(rk, f.tim), ada = tl.filter(x => x.n), imp = d.sp2d.meta;
  const timOpts = [{ value: '', label: 'Semua tim' }].concat(M.timOpts(true));
  const mOpts = (l) => [{ value: '', label: l }].concat(BULAN_ID.map((b, i) => ({ value: String(i + 1), label: b })));
  const cakup = f.tim ? 'Tim ' + M.timKode(f.tim) : '';
  setJudul('Dashboard', `Non Ops ${cakup ? cakup + ' ' : ''}TA ${S.ta}. Data per ${waktuData()}`);
  const tombol = ada.slice().sort((a, b) => ['minus', 'telat', 'segera', 'tipis'].indexOf(a.k) - ['minus', 'telat', 'segera', 'tipis'].indexOf(b.k)).slice(0, 2)
    .map((x, i) => `<button type="button" class="btn btn-sm ${i ? 'btn-garis' : 'btn-putih'}" onclick="${x.fn}">${{ minus: 'Buka kode minus', telat: `Lihat ${x.n} berkas`, segera: `Lihat ${x.n} berkas`, tipis: 'Buka kode hampir habis' }[x.k]}</button>`).join('') ||
    `<button type="button" class="btn btn-sm btn-putih" onclick="App.keAnggaran('','${f.tim}')">Lihat rincian anggaran</button>`;
  const totTl = ada.reduce((a, x) => a + x.n, 0);
  const u = S.user;

  const kartuStatus = `<section class="card-x"><div class="card-h"><h3>Status pertanggungjawaban</h3><button type="button" class="btn btn-xs btn-ghost no-print" onclick="App.dashTabel('status')">${st.tabel.status ? 'Lihat grafik' : 'Lihat sebagai tabel'}</button></div>
          <div class="card-b" id="dStatus"></div></section>`, kartuOps = `<section class="card-x"><div class="card-h"><h3>Anggaran Ops ${esc(s.kode_keg_ops || '4492')}</h3><span class="pct-pill">${fmtPct(ops.pct)}</span></div>
          <div class="card-b"><dl class="kv mb-2" style="grid-template-columns:auto 1fr"><dt>Pagu</dt><dd class="text-end angka">${rpText(ops.pagu)}</dd><dt>Realisasi</dt><dd class="text-end angka">${rpText(ops.real)}</dd><dt>Sisa</dt><dd class="text-end angka ${ops.sisa < 0 ? 'neg' : ''}">${rpText(ops.sisa)}</dd></dl>
            ${barHtml(ops.pct, { label: 'Serapan Ops' })}<button type="button" class="btn btn-sm btn-outline w-100 mt-3 no-print" onclick="App.go('ang-ops')">Buka rincian Ops</button></div></section>`;
  document.getElementById('view').innerHTML = `<div class="dash">
    <section class="hp-kepala" aria-label="Ringkasan">
      <div class="hp-b1">${u ? `<button type="button" class="av border-0" onclick="App.openSidebar()" aria-label="Buka menu pengguna">${esc(initials(u.nama))}</button>` : `<span class="av" aria-hidden="true">${S.boot.logo ? `<img src="${attr(S.boot.logo)}" alt="" style="width:30px;height:30px;object-fit:contain">` : '<i class="bi bi-bank2"></i>'}</span>`}
        <div class="sapa">${u ? sapaan() : 'Biro SDM dan Organisasi'}<b class="ellipsis">${esc(u ? u.nama : s.app_nama || 'SPJKU DMN')}</b></div>
        <label class="ta-pill"><span>TA</span><select aria-label="Tahun anggaran" onchange="App.gantiTa(this.value)">${document.getElementById('taSelect').innerHTML}</select></label>
        <button type="button" class="bulat" onclick="App.keBerkas('SEGERA','${f.tim}')" aria-label="${rk.telat.length} berkas lewat tenggat"><i class="bi bi-bell" aria-hidden="true"></i>${rk.telat.length ? `<span class="n">${rk.telat.length > 99 ? '99+' : rk.telat.length}</span>` : ''}</button></div>
      <div class="hp-sisa">Sisa anggaran Non Ops${cakup ? ' ' + esc(cakup) : ''}<b>${rpShort(r.sisa)}</b></div>
      <div class="hp-kecil">Pagu ${rpShort(r.pagu)} · Serapan ${fmtPct(r.pct)}</div>
    </section>
    <div class="hp-simpul hp-saja" style="grid-template-columns:auto 1fr"><i class="bi bi-lightbulb" aria-hidden="true"></i><span>${esc(ks.isi.charAt(0).toUpperCase() + ks.isi.slice(1))}</span></div>
    <div class="ubin hp-saja" role="group" aria-label="Perlu ditindaklanjuti">${tl.map(x => `<button type="button" onclick="${x.fn}"><span class="ic ${x.n ? x.tone : 'tone-neutral'}"><i class="bi ${x.icon}" aria-hidden="true"></i></span><b>${fmtNum(x.n)}</b><small>${esc(x.pendek)}</small></button>`).join('')}</div>
    <div class="strip3 hp-saja"><div><small>Pagu</small><b>${rpShort(r.pagu)}</b></div><div><small>Realisasi</small><b>${rpShort(r.real)}</b></div><div><small>Sudah cair</small><b>${rpShort(r.cair)}</b></div></div>

    <div class="dash-saring no-print">
      <select class="form-select" id="dTim" aria-label="Tim" onchange="App.dashSet('tim',this.value)">${selectOpts(timOpts, st.tim)}</select>
      <select class="form-select" id="dM1" aria-label="Dari bulan" onchange="App.dashSet('m1',this.value)">${selectOpts(mOpts('Dari Januari'), st.m1)}</select>
      <select class="form-select" id="dM2" aria-label="Sampai bulan" onchange="App.dashSet('m2',this.value)">${selectOpts(mOpts('Sampai Desember'), st.m2)}</select>
      ${st.tim || st.m1 || st.m2 ? `<button type="button" class="btn btn-sm btn-ghost" onclick="App.dashReset()"><i class="bi bi-x-lg" aria-hidden="true"></i> Hapus saringan</button>` : ''}
      <span class="ket hide-mobile">${imp ? 'SP2D dari SAKTI sampai ' + esc(imp.periode) : 'SP2D belum diimpor dari SAKTI'}</span>
    </div>

    <section class="banner meja" aria-label="Kesimpulan">
      <div class="bn-kiri"><span class="bn-chip"><i class="bi bi-calendar3" aria-hidden="true"></i>${esc(tglIndo(todayISO()))}</span>
        <p class="bn-kalimat">${esc(ks.penuh)}</p><p class="bn-jelas">${esc(ks.jelas)}</p><div class="bn-tombol no-print">${tombol}</div></div>
      <div class="tindak"><div class="tindak-h"><h2>Perlu Ditindaklanjuti</h2><span class="n">${fmtNum(totTl)} hal</span></div>
        ${ada.length ? ada.map(x => `<button type="button" class="tl-row" onclick="${x.fn}"><span class="ic ${x.tone}"><i class="bi ${x.icon}" aria-hidden="true"></i></span><span class="is"><b>${esc(x.judul(fmtNum(x.n)))}</b><small>${esc(x.sub)}</small></span><i class="bi bi-chevron-right" aria-hidden="true"></i></button>`).join('')
          : `<div class="kosong"><i class="bi bi-check2-circle" aria-hidden="true"></i><div><b>Tidak ada yang mendesak hari ini.</b><div class="small text-muted">Kode minus, tenggat, dan sisa pagu semuanya aman.</div></div></div>`}</div>
    </section>

    <div class="kpi-grid empat meja">
      ${kpi({ label: 'Pagu Efektif', value: r.pagu, right: istilah('pagu'), foot: r.angs.some(a => a.pagu_usul !== null) ? 'Batas belanja, termasuk usulan revisi' : 'Batas belanja yang berlaku saat ini' })}
      ${kpi({ label: 'Realisasi Berjalan', value: r.real, right: `<span class="pct-pill">${fmtPct(r.pct)}</span>${istilah('real')}`, foot: 'Sudah dibelanjakan, termasuk yang belum cair' })}
      ${kpi({ label: 'Sisa', value: r.sisa, cls: r.sisa < 0 ? 'neg' : '', right: `<span class="pct-pill">${fmtPct(pctOf(r.sisa, r.pagu))}</span>${istilah('sisa')}`, foot: 'Masih bisa dibelanjakan' })}
      ${kpi({ label: 'Sudah Cair (SP2D)', value: r.cair, right: `<span class="pct-pill">${fmtPct(r.pctCair)}</span>${istilah('sp2d')}`, foot: imp ? 'Menurut SAKTI sampai ' + esc(imp.periode) : 'Belum ada impor dari SAKTI' })}
    </div>

    <div class="dash-2">
      <div class="dash-k">
        <section class="card-x" id="kartuRekap" aria-label="Rekap anggaran"></section>
        ${aiSiap() ? kartuAi(f.tim) : kartuStatus}
      </div>
      <div class="dash-k samping">
        <section class="card-x"><div class="card-h"><h3>Serapan kumulatif</h3><button type="button" class="btn btn-xs btn-ghost no-print" onclick="App.dashTabel('serap')">${st.tabel.serap ? 'Lihat grafik' : 'Lihat sebagai tabel'}</button></div>
          <div class="card-b" id="dSerap"></div></section>
        ${aiSiap() ? kartuStatus : ''}${kartuOps}
      </div>
    </div></div>`;
  gambarRekap(r);
  gambarSerap(r);
  gambarStatus(filterTrx(d.trx, { tim: f.tim, from: f.from, to: f.to }));
}

// ── Rekap anggaran: Per Tim · Per PIC · Per Akun Belanja ─────────────────
const REKAP_TAB = [['tim', 'Per Tim'], ['pic', 'Per PIC'], ['akun', 'Per Akun Belanja']];
App.dashRekap = function (k) { const st = dashState(); st.rekap = k; st.urut = ''; gambarRekap(); };
App.dashUrut = function (k) { const st = dashState(); if (st.urut === k) st.arah = -st.arah; else { st.urut = k; st.arah = k === 'nama' ? 1 : -1; } gambarRekap(); const b = document.querySelector(`#kartuRekap [data-sort="${k}"]`); if (b) b.focus(); umumkan('Diurutkan ' + (st.arah > 0 ? 'naik' : 'turun')); };
App.dashBuka = function (id) { const st = dashState(); st.buka[id] = !st.buka[id]; gambarRekap(); const b = document.querySelector(`#kartuRekap [data-fk="rk-${id}"]`); if (b) b.focus(); };
function rekapNama(g, mode) { return mode === 'tim' ? (g.id ? M.timKode(g.id) || g.id : 'Belum dipetakan') : mode === 'pic' ? (g.id ? M.picKode(g.id) || g.id : 'Belum dipetakan') : g.id; }

function gambarRekap(r) {
  const el = document.getElementById('kartuRekap'), st = dashState(), f = dashFilter(), mode = st.rekap;
  if (!el) return;
  r = r || rekapData(snap(), { tim: f.tim, from: f.from, to: f.to });
  const nilai = (g) => st.urut === 'nama' ? rekapNama(g, mode) : st.urut === 'status' ? (g.nMinus * 1000 + g.nTipis) : Number(g[st.urut]) || 0;
  const urut = (list) => st.urut ? list.slice().sort((a, b) => (typeof nilai(a) === 'string' ? cmp(nilai(a), nilai(b)) : nilai(a) - nilai(b)) * st.arah) : list;
  const kol = [['nama', { tim: 'Tim', pic: 'PIC', akun: 'Akun belanja' }[mode], ''], ['pagu', 'Pagu (Rp)', 'r'], ['real', 'Realisasi', 'r'], ['sisa', 'Sisa', 'r'], ['pct', 'Serapan', '']].concat(mode === 'pic' ? [['belum', 'Belum lengkap', 'r']] : []).concat([['status', 'Status', '']]);
  const buka = (g, akun) => `App.keAnggaran('','${mode === 'tim' ? g.id || '-' : g.tim || (mode === 'akun' ? '-' : '')}','${mode === 'pic' ? g.id || '-' : ''}','${akun || ''}')`;
  const angka = (g) => `<td class="r">${fmtNum(g.pagu)}</td><td class="r">${fmtNum(g.real)}</td><td class="r"><span class="${g.sisa < 0 ? 'neg' : ''}">${fmtNum(g.sisa)}</span></td><td>${barRow(g.pct, { thin: true, cls: statusGabung(g).bar, label: 'Serapan' })}</td>${mode === 'pic' ? `<td class="r">${g.belum ? fmtNum(g.belum) + ' berkas' : '0'}</td>` : ''}<td>${statusGabung(g).badge}</td>`;
  const baris = (g, i) => `<tr><td><button type="button" class="rk-nama" data-fk="rk-${attr((g.tim || '') + g.id)}" onclick="${buka(g)}"><span class="sw" style="background:${(mode === 'tim' ? g.id : g.tim) ? M.timColor(mode === 'tim' ? g.id : g.tim) : 'var(--border-input)'}"></span><span>${esc(rekapNama(g, mode))}<small>${esc(mode === 'tim' ? (M.tim(g.id) || {}).nama || 'Kode tanpa tim, atur di Pemetaan' : 'Tim ' + (M.timKode(g.tim) || 'belum dipetakan'))}</small></span></button></td>${angka(g)}</tr>`;
  let isi, kartu;
  const kartuBaris = (g, judul, sub, fn) => `<button type="button" class="ak" onclick="${fn}"><span class="ak-t"><b>${judul}<small class="d-block text-muted fw-normal">${sub}</small></b>${statusGabung(g).badge}</span>
      <span class="ak-3"><span><small>Pagu</small>${rpShort(g.pagu)}</span><span><small>Realisasi</small>${rpShort(g.real)}</span><span class="${g.sisa < 0 ? 'neg' : ''}"><small>Sisa</small>${rpShort(g.sisa)}</span></span>${barRow(g.pct, { thin: true, cls: statusGabung(g).bar, label: 'Serapan' })}</button>`;
  const susah = (list) => list.slice().sort((a, b) => b.nMinus - a.nMinus || b.nTipis - a.nTipis || (b.pct || 0) - (a.pct || 0));
  if (mode === 'akun') {
    isi = r.perTim.map(t => {
      const id = 't' + (t.id || '-'), on = f.tim ? st.buka[id] !== true : !!st.buka[id];
      const anak = urut(r.perAkun.filter(a => a.tim === t.id));
      return `<tr><td><button type="button" class="rk-nama" data-fk="rk-${id}" aria-expanded="${on}" onclick="App.dashBuka('${id}')"><i class="bi ${on ? 'bi-chevron-down' : 'bi-chevron-right'}" aria-hidden="true"></i><span class="sw" style="background:${t.id ? M.timColor(t.id) : 'var(--border-input)'}"></span><span>${esc(t.id ? M.timKode(t.id) : 'Belum dipetakan')}<small>${anak.length} akun belanja</small></span></button></td>${angka(t)}</tr>` +
        (on ? anak.map(a => `<tr class="anak"><td style="padding-left:38px"><button type="button" class="rk-nama" data-fk="rk-${attr(t.id + a.id)}" onclick="${buka(a, a.id)}"><span>${esc(a.nama || a.id)}<small class="mono">${esc(a.id)}</small></span></button></td>${angka(a)}</tr>`).join('') : '');
    }).join('');
    kartu = r.perTim.map(t => `<div class="fw-bold mt-1">${chipTim(t.id)}</div>` + susah(r.perAkun.filter(a => a.tim === t.id)).map(a => kartuBaris(a, esc(a.nama || a.id), esc(a.id), buka(a, a.id))).join('')).join('');
  } else {
    const list = mode === 'tim' ? r.perTim : r.perPic;
    isi = urut(list).map(baris).join('');
    kartu = susah(list).map(g => kartuBaris(g, esc(rekapNama(g, mode)), esc(mode === 'tim' ? (M.tim(g.id) || {}).nama || 'Kode tanpa tim' : 'Tim ' + (M.timKode(g.tim) || 'belum dipetakan') + (g.belum ? ' · ' + g.belum + ' berkas belum lengkap' : '')), buka(g))).join('');
  }
  const kosong = `<div class="p-3">${emptyState('bi-inbox', 'Belum ada kode anggaran Non Ops', 'Impor pagu lebih dulu dari menu Kode Anggaran & Pagu.')}</div>`;
  el.innerHTML = `<div class="rekap-h"><h2>Rekap anggaran</h2>
      <div class="subtabs hide-mobile" role="group" aria-label="Pilih rekap">${REKAP_TAB.map(t => `<button type="button" class="subtab ${t[0] === mode ? 'active' : ''}" aria-pressed="${t[0] === mode}" data-fk="rt-${t[0]}" onclick="App.dashRekap('${t[0]}')">${t[1]}</button>`).join('')}</div>
      <div class="kanan"><select class="form-select only-mobile" aria-label="Pilih rekap" onchange="App.dashRekap(this.value)">${selectOpts(REKAP_TAB.map(t => ({ value: t[0], label: t[1] })), mode)}</select>
        <button type="button" class="btn btn-sm btn-outline no-print" onclick="App.unduhRekap()"><i class="bi bi-file-earmark-excel" aria-hidden="true"></i> Excel</button></div></div>
    ${r.nKode ? `<div class="ang-tabel tbl-wrap"><table class="tbl tree tbl-rekap"><caption class="visually-hidden">Rekap anggaran Non Ops dalam rupiah</caption><thead><tr>${kol.map(k => `<th scope="col" class="${k[2]}" aria-sort="${st.urut === k[0] ? (st.arah > 0 ? 'ascending' : 'descending') : 'none'}"><button type="button" class="th-btn" data-sort="${k[0]}" onclick="App.dashUrut('${k[0]}')">${k[1]}<i class="bi ${st.urut === k[0] ? (st.arah > 0 ? 'bi-arrow-up' : 'bi-arrow-down') : 'bi-arrow-down-up'} sort-i" aria-hidden="true"></i></button></th>`).join('')}</tr></thead>
      <tbody>${isi}</tbody><tfoot><tr><td>Total</td>${angka(Object.assign({}, r, { belum: mode === 'pic' ? sumBy(r.perPic, x => x.belum) : 0 }))}</tr></tfoot></table></div>
      <div class="ang-kartu p-2">${kartu}</div>` : kosong}`;
}

// ── Grafik ──────────────────────────────────────────────────────────────
App.dashTabel = function (k) { const st = dashState(); st.tabel[k] = !st.tabel[k]; rerender(); };
function gambarSerap(r) {
  const el = document.getElementById('dSerap'), st = dashState(), kum = kumulatifBulan(r), t = targetTriwulan();
  if (st.tabel.serap) {
    el.innerHTML = `<div class="tbl-wrap"><table class="tbl"><thead><tr><th scope="col">Bulan</th><th scope="col" class="r">Kumulatif</th><th scope="col" class="r">Serapan</th><th scope="col" class="r">Target</th></tr></thead><tbody>${kum.map((x, i) => `<tr><td>${BULAN_ID[i].slice(0, 3)}</td><td class="r">${x ? rpShort(x.rp) : '–'}</td><td class="r">${x ? fmtPct(x.pct) : '–'}</td><td class="r">${(i + 1) % 3 === 0 ? t.list[(i + 1) / 3 - 1] + '%' : ''}</td></tr>`).join('')}</tbody></table></div>`;
    return;
  }
  el.innerHTML = `<div class="chart-box" style="height:196px"><canvas id="chSerap" role="img" aria-label="Serapan kumulatif sampai ${esc(fmtPct(r.pct))}, target triwulan ${t.romawi} ${t.target}%"></canvas></div>
    <div class="d-flex gap-3 xsmall text-muted mt-2 flex-wrap"><span><span class="sw-garis" style="background:var(--brand)"></span> Realisasi, % dari pagu</span><span><span class="sw-titik" style="background:var(--target)"></span> Target triwulan</span></div>`;
  const th = chartTheme();
  mkChart('chSerap', {
    data: { labels: BULAN_ID.map(b => b.slice(0, 3)), datasets: [
      { type: 'line', label: 'Realisasi', data: kum.map(x => x ? Number(x.pct.toFixed(2)) : null), borderColor: th.brand, backgroundColor: th.brand + '1F', fill: true, borderWidth: 2.5, tension: .3, pointRadius: 2.5, pointHoverRadius: 5, order: 2 },
      { type: 'line', label: 'Target', data: Array.from({ length: 12 }, (_, i) => (i + 1) % 3 === 0 ? t.list[(i + 1) / 3 - 1] : null), showLine: false, borderColor: th.target, backgroundColor: th.target, pointStyle: 'rectRot', pointRadius: 6, pointHoverRadius: 7, order: 1 }] },
    options: { interaction: { mode: 'index', intersect: false }, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => c.dataset.label + ': ' + (c.raw === null ? '–' : fmtPct(c.raw)) + (c.datasetIndex === 0 && kum[c.dataIndex] ? ' (' + rpShort(kum[c.dataIndex].rp) + ')' : '') } } },
      scales: { y: { min: 0, suggestedMax: 100, ticks: { callback: v => v + '%', maxTicksLimit: 5, color: th.text }, grid: { color: th.grid }, border: { display: false } }, x: { grid: { display: false }, ticks: { color: th.text, maxRotation: 0, autoSkip: true, maxTicksLimit: 6 } } } }
  });
}
function gambarStatus(list) {
  const el = document.getElementById('dStatus'), st = dashState(), b = bagianPerwab(list), n = list.length, th = chartTheme(), w = { primary: th.brand, teal: th.teal, success: th.success, violet: th.violet };
  const ke = { cair: "{perwab:'SP2D'}", spp: "{perwab:'SPP'}", lengkap: "{perwab:'PROSES',kel:'LENGKAP'}", proses: "{kel:'BELUM'}" };
  const buka = (k) => `S.state.pw=null;App.go('perwab',Object.assign(${ke[k]},{tim:'${dashState().tim}'}))`;
  if (!n) { el.innerHTML = emptyState('bi-inbox', 'Belum ada transaksi pada saringan ini'); return; }
  if (st.tabel.status) {
    el.innerHTML = `<div class="tbl-wrap"><table class="tbl"><thead><tr><th scope="col">Tahap</th><th scope="col" class="r">Berkas</th><th scope="col" class="r">Nilai</th></tr></thead><tbody>${b.map(x => `<tr><td>${esc(x.label)}</td><td class="r">${fmtNum(x.n)}</td><td class="r">${rpShort(x.rp)}</td></tr>`).join('')}</tbody><tfoot><tr><td>Total</td><td class="r">${fmtNum(n)}</td><td class="r">${rpShort(sumBy(b, x => x.rp))}</td></tr></tfoot></table></div>`;
    return;
  }
  el.innerHTML = `<div class="donat"><div class="chart-box"><canvas id="chStatus" role="img" aria-label="Status ${n} berkas: ${attr(b.map(x => x.label + ' ' + x.n).join(', '))}"></canvas></div>
    <div class="donat-l">${b.map(x => `<button type="button" onclick="${buka(x.k)}"><span class="sw" style="background:${w[x.warna]}"></span><span>${esc(x.label)}</span><b>${fmtNum(x.n)}</b></button>`).join('')}</div></div>`;
  mkChart('chStatus', { type: 'doughnut', data: { labels: b.map(x => x.label), datasets: [{ data: b.map(x => x.n), backgroundColor: b.map(x => w[x.warna]), borderColor: th.surface, borderWidth: 2 }] },
    options: { cutout: '68%', plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => fmtNum(c.raw) + ' berkas, ' + rpShort(b[c.dataIndex].rp) } } } },
    plugins: [{ id: 'tengah', afterDraw(ch) { const c = ch.ctx, a = ch.chartArea, x = (a.left + a.right) / 2, y = (a.top + a.bottom) / 2; c.save(); c.textAlign = 'center'; c.fillStyle = th.kuat; c.font = "700 18px 'Plus Jakarta Sans', sans-serif"; c.fillText(fmtNum(n), x, y + 2); c.fillStyle = th.text; c.font = "500 12px 'Plus Jakarta Sans', sans-serif"; c.fillText('berkas', x, y + 18); c.restore(); } }] });
}

// ── Analisis singkat dengan AI (atas permintaan) ────────────────────────
function aiSiap() { return isLogged() && hasPerm('ai.pakai') && /^(Y|YA|1|TRUE)$/i.test(String((S.boot.settings || {}).ai_aktif || '')); }
function kartuAi(tim) {
  if (!aiSiap()) return '';
  const a = (S.state.ai || {})[S.ta + '|' + (tim || '')];
  const kepala = (ket, tombol) => `<div class="ai-h"><span class="ai-ik"><i class="bi bi-stars" aria-hidden="true"></i></span><div class="flex-grow-1"><h2>Analisis singkat</h2><div class="ai-ket">${ket}</div></div>${tombol}</div>`;
  if (!a) return `<section class="ai-kartu no-print" id="kartuAi" aria-label="Analisis singkat">${kepala('AI membaca ringkasan anggaran ini lalu menuliskan temuan dan saran. Angkanya diambil dari server.', `<button type="button" class="btn btn-sm btn-primary" onclick="App.analisis()">Buat analisis</button>`)}</section>`;
  if (a.memuat) return `<section class="ai-kartu" id="kartuAi" aria-label="Analisis singkat" aria-busy="true">${kepala('Sedang membaca data anggaran. Biasanya kurang dari setengah menit.', '')}<div class="mt-3"><div class="sk sk-line"></div><div class="sk sk-line"></div><div class="sk sk-line" style="width:60%"></div></div></section>`;
  if (a.galat) return `<section class="ai-kartu" id="kartuAi" aria-label="Analisis singkat">${kepala(esc(a.galat), `<button type="button" class="btn btn-sm btn-outline" onclick="App.analisis()">Coba lagi</button>`)}</section>`;
  const nada = { GENTING: badge('danger', 'Genting'), PERHATIAN: badge('warning', 'Perhatian'), BAIK: badge('success', 'Baik') };
  return `<section class="ai-kartu" id="kartuAi" aria-label="Analisis singkat">${kepala(`Ditulis AI pada ${esc(tglIndo(a.dibuat))} pukul ${esc(String(a.dibuat).slice(11, 16).replace(':', '.'))}. Sisa hari ini ${fmtNum(a.sisa_harian)} kali. Periksa dulu sebelum dipakai mengambil keputusan.`, `<button type="button" class="btn btn-sm btn-outline no-print" onclick="App.analisis(true)">Perbarui</button>`)}
    <p class="mt-3 mb-0">${esc(a.ringkasan)}</p>
    <div class="ai-temuan">${(a.temuan || []).map(t => `<div>${nada[t.nada] || nada.PERHATIAN}<b>${esc(t.judul)}</b><p>${esc(t.isi)}</p></div>`).join('')}</div>
    ${(a.saran || []).length ? `<b>Saran</b><ol class="ai-saran mt-1">${a.saran.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}</section>`;
}
App.analisis = async function (ulang) {
  const tim = dashState().tim, k = S.ta + '|' + (tim || ''), lama = (S.state.ai || {})[k];
  S.state.ai = S.state.ai || {};
  if (lama && lama.memuat) return;
  const gambar = () => { const e = document.getElementById('kartuAi'); if (e && dashState().tim === tim) e.outerHTML = kartuAi(tim); };
  S.state.ai[k] = { memuat: true }; gambar();
  try { S.state.ai[k] = await api('dash.analisis', { tim_id: tim, ulang: !!ulang }); umumkan('Analisis selesai'); }
  catch (e) { if (lama && !lama.galat) { S.state.ai[k] = lama; toast('warning', 'Analisis belum bisa diperbarui', e.message); } else S.state.ai[k] = { galat: e.message }; }
  gambar();
};

const JENIS_WARNA = ['#007BFF', '#8B5CF6', '#0E9AA0', '#475569'];
const JENIS_NAMA = { SPD: 'Perjalanan Dinas', JP: 'Narasumber', PLSG: 'Pengadaan', SKT: 'Honor SK' };
/** Komposisi nilai & jumlah transaksi per jenis pengeluaran (dengan persentase). */
function komposisiJenis(list) {
  const total = sumBy(list, t => t.nilai);
  const rows = ['SPD', 'JP', 'PLSG', 'SKT'].map(j => {
    const xs = list.filter(t => t.jenis === j);
    const nilai = sumBy(xs, t => t.nilai);
    return { jenis: j, nama: JENIS_NAMA[j] || M.jenisNama(j), n: xs.length, nilai, pct: pctOf(nilai, total) || 0 };
  });
  return { rows, total, n: list.length };
}
