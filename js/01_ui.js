/* ── 01 · KOMPONEN UI: tabel, status, grafik, tema ───────────────────── */

// ── Tabel generik (urut, halaman, pilih, kartu HP) ─────────────────────
const TBL_REG = {};
/** Pembanding teks dibuat sekali (localeCompare per baris sangat lambat pada ribuan data). */
const COLLATOR = (() => { try { return new Intl.Collator('id', { numeric: true }); } catch (e) { return { compare: (a, b) => (a < b ? -1 : a > b ? 1 : 0) }; } })();
const Tbl = {
  /**
   * opts: {cols:[{key,label,render(r),sortVal(r),align,cls,thCls,sticky,width,noSort}], rows, rowKey,
   *        selectable, pageSize, emptyIcon, emptyText, emptySub, onRow, onSelect, rowCls, footer, compact,
   *        card(r), defaultSort:{key,dir}, maxH, bulk(selIds) → html}
   */
  render(cid, opts) {
    const st = S.state['tbl_' + cid] = S.state['tbl_' + cid] || { page: 1, sel: new Set(), sortKey: opts.defaultSort ? opts.defaultSort.key : null, sortDir: opts.defaultSort ? opts.defaultSort.dir : 1 };
    TBL_REG[cid] = opts;
    const el = document.getElementById(cid);
    if (!el) return;
    const key = opts.rowKey || 'id';
    let rows = opts.rows || [];
    const valid = new Set(rows.map(r => r[key]));
    st.sel.forEach(k => { if (!valid.has(k)) st.sel.delete(k); });
    if (st.sortKey) {
      const col = opts.cols.find(c => c.key === st.sortKey);
      if (col) {
        const f = col.sortVal || (r => r[col.key]);
        rows = rows.slice().sort((a, b) => {
          const x = f(a), y = f(b);
          if (typeof x === 'number' && typeof y === 'number') return (x - y) * st.sortDir;
          return COLLATOR.compare(String(x == null ? '' : x), String(y == null ? '' : y)) * st.sortDir;
        });
      }
    }
    const hp = !isDesktop();
    const size = hp && opts.card && opts.pageSize !== 0 ? Math.min(25, opts.pageSize || 25) : (opts.pageSize || 50);
    const pages = Math.max(1, Math.ceil(rows.length / size));
    if (st.page > pages) st.page = pages;
    const view = opts.pageSize === 0 ? rows : rows.slice((st.page - 1) * size, st.page * size);
    const allSel = view.length && view.every(r => st.sel.has(r[key]));
    const th = opts.cols.map(c => {
      const sortable = !c.noSort && c.key;
      const sorted = st.sortKey === c.key;
      const isi = sortable ? `<button type="button" class="th-btn" data-sort="${attr(c.key)}">${esc(c.label)}<i class="bi ${sorted ? (st.sortDir > 0 ? 'bi-arrow-up' : 'bi-arrow-down') : 'bi-arrow-down-up'} sort-i" aria-hidden="true"></i></button>` : (c.label ? esc(c.label) : `<span class="visually-hidden">${esc(c.aria || 'Aksi')}</span>`);
      return `<th scope="col" class="${c.align || ''} ${c.thCls || ''} ${c.sticky ? 'sticky-1' : ''} ${sorted ? 'sorted' : ''}" ${sortable ? `aria-sort="${sorted ? (st.sortDir > 0 ? 'ascending' : 'descending') : 'none'}"` : ''} ${c.width ? `style="min-width:${c.width}"` : ''}>${isi}${c.istilah ? istilah(c.istilah) : ''}</th>`;
    }).join('');
    const body = view.map(r => {
      const k = r[key];
      const sel = st.sel.has(k);
      return `<tr data-k="${attr(k)}" class="${sel ? 'sel' : ''} ${opts.rowCls ? opts.rowCls(r) : ''}" ${opts.onRow ? 'style="cursor:pointer"' : ''}>
        ${opts.selectable ? `<td class="cell-chk"><input type="checkbox" class="form-check-input" data-chk="${attr(k)}" ${sel ? 'checked' : ''} ${opts.canSelect && !opts.canSelect(r) ? 'disabled' : ''} aria-label="Pilih baris"></td>` : ''}
        ${opts.cols.map(c => `<td class="${c.align || ''} ${c.cls || ''} ${c.sticky ? 'sticky-1' : ''}">${c.render ? c.render(r) : esc(r[c.key])}</td>`).join('')}${opts.onRow ? `<td class="cell-buka"><button type="button" class="buka" data-buka="${attr(k)}" aria-label="Buka rincian ${attr(opts.namaBaris ? opts.namaBaris(r) : (r.no_reg || r.no_register || r.label || r.nama || ''))}"><i class="bi bi-chevron-right" aria-hidden="true"></i></button></td>` : ''}</tr>`;
    }).join('');
    const empty = !rows.length ? `<tr><td colspan="${opts.cols.length + (opts.selectable ? 1 : 0) + (opts.onRow ? 1 : 0)}">${emptyState(opts.emptyIcon || 'bi-inbox', opts.emptyText || 'Belum ada data', opts.emptySub)}</td></tr>` : '';
    const bulk = opts.selectable && st.sel.size && opts.bulk ? `<div class="bulk-bar"><span><i class="bi bi-check2-square"></i> ${st.sel.size} dipilih</span>${opts.bulk([...st.sel])}<button class="btn btn-sm btn-ghost ms-auto" data-clear="1">Batal pilih</button></div>` : '';
    const pager = opts.pageSize !== 0 && rows.length > size ? `<div class="pager"><span>Menampilkan ${(st.page - 1) * size + 1}–${Math.min(st.page * size, rows.length)} dari ${fmtNum(rows.length)}</span>
      <div class="pg">${Tbl.pageButtons(st.page, pages)}</div></div>` : (rows.length && opts.pageSize !== 0 ? `<div class="pager"><span>${fmtNum(rows.length)} baris</span></div>` : '');
    const kartu = hp && !!opts.card;          // HP: kartu saja; layar lebar: tabel saja (tidak menggambar dua kali)
    const cards = kartu ? `${opts.selectable && rows.length ? `<label class="pilih-semua"><input type="checkbox" class="form-check-input m-0" data-chkall="1" ${allSel ? 'checked' : ''}> Pilih semua di halaman ini</label>` : ''}<div class="trx-cards">${view.map(r => opts.card(r)).join('') || emptyState(opts.emptyIcon || 'bi-inbox', opts.emptyText || 'Belum ada data', opts.emptySub)}</div>` : '';
    el.className = (el.className.replace(/\btbl-cards-on-mobile\b/, '') + (opts.card ? ' tbl-cards-on-mobile' : '')).trim();
    const oldWrap = el.querySelector('.tbl-wrap');
    const keepX = oldWrap ? oldWrap.scrollLeft : 0, keepY = oldWrap ? oldWrap.scrollTop : 0;
    el.innerHTML = `${bulk}${kartu ? '' : `<div class="tbl-wrap ${opts.maxH ? 'max-h' : ''}"><table class="tbl ${opts.compact ? 'compact' : ''} ${opts.tblCls || ''}">
      <thead><tr>${opts.selectable ? `<th class="cell-chk"><input type="checkbox" class="form-check-input" data-chkall="1" ${allSel ? 'checked' : ''} aria-label="Pilih semua di halaman ini"></th>` : ''}${th}${opts.onRow ? '<th class="cell-buka"><span class="visually-hidden">Rincian</span></th>' : ''}</tr></thead>
      <tbody>${body || empty}</tbody>${opts.footer ? `<tfoot>${opts.footer}</tfoot>` : ''}</table></div>`}${cards}${pager}`;
    if (keepX || keepY) { const w = el.querySelector('.tbl-wrap'); if (w) { w.scrollLeft = keepX; w.scrollTop = keepY; } }
    if (!el.dataset.bound) {
      el.dataset.bound = '1';
      el.addEventListener('click', ev => Tbl.onClick(cid, ev));
      el.addEventListener('change', ev => Tbl.onChange(cid, ev));
      el.addEventListener('keydown', ev => Tbl.onKey(cid, ev));
    }
  },
  pageButtons(p, n) {
    const btn = (i, lbl, dis) => `<button data-page="${i}" ${dis ? 'disabled' : ''} class="${i === p && !lbl ? 'active' : ''}" aria-label="Halaman ${i}">${lbl || i}</button>`;
    let s = btn(p - 1, '<i class="bi bi-chevron-left"></i>', p <= 1);
    const set = new Set([1, n, p - 1, p, p + 1].filter(i => i >= 1 && i <= n));
    let prev = 0;
    [...set].sort((a, b) => a - b).forEach(i => { if (i - prev > 1) s += '<button disabled>…</button>'; s += btn(i); prev = i; });
    return s + btn(p + 1, '<i class="bi bi-chevron-right"></i>', p >= n);
  },
  onClick(cid, ev) {
    const opts = TBL_REG[cid], st = S.state['tbl_' + cid];
    const t = ev.target;
    const sortEl = t.closest('button[data-sort]');
    if (sortEl) {
      const k = sortEl.dataset.sort;
      if (st.sortKey === k) st.sortDir = -st.sortDir; else { st.sortKey = k; st.sortDir = 1; }
      Tbl.render(cid, opts);
      const b = document.querySelector('#' + cid + ' button[data-sort="' + CSS.escape(k) + '"]'); if (b) b.focus({ preventScroll: true });
      umumkan('Diurutkan menurut ' + (opts.cols.find(c => c.key === k) || {}).label + (st.sortDir > 0 ? ', naik' : ', turun'));
      return;
    }
    const pg = t.closest('button[data-page]');
    if (pg && !pg.disabled) { st.page = Number(pg.dataset.page); Tbl.render(cid, opts); document.getElementById(cid).scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return; }
    if (t.closest('[data-clear]')) { st.sel.clear(); Tbl.syncSel(cid); if (opts.onSelect) opts.onSelect([]); return; }
    const bk = t.closest('[data-buka]');
    if (bk && opts.onRow) { opts.onRow(bk.dataset.buka); return; }
    if (t.closest('input,button,a,select,textarea,label')) return;
    const tr = t.closest('tr[data-k], .trx-card[data-k]');
    if (tr && opts.onRow) opts.onRow(tr.dataset.k);
  },
  onKey(cid, ev) {
    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    const c = ev.target.closest('.trx-card[data-k]');
    if (c && ev.target === c && TBL_REG[cid].onRow) { ev.preventDefault(); TBL_REG[cid].onRow(c.dataset.k); }
  },
  onChange(cid, ev) {
    const opts = TBL_REG[cid], st = S.state['tbl_' + cid];
    const t = ev.target;
    if (t.dataset.chkall) {
      const key = opts.rowKey || 'id';
      const rows = Array.from(document.querySelectorAll('#' + cid + ' input[data-chk]:not(:disabled)')).map(i => i.dataset.chk);
      rows.forEach(k => { if (t.checked) st.sel.add(k); else st.sel.delete(k); });
      void key;
    } else if (t.dataset.chk) {
      if (t.checked) st.sel.add(t.dataset.chk); else st.sel.delete(t.dataset.chk);
    } else return;
    Tbl.syncSel(cid);
    if (opts.onSelect) opts.onSelect([...st.sel]);
  },
  /** Perbarui tanda pilih & bilah aksi TANPA menggambar ulang tabel (centang terasa instan, animasi tidak terulang). */
  syncSel(cid) {
    const opts = TBL_REG[cid], st = S.state['tbl_' + cid], el = document.getElementById(cid);
    if (!opts || !st || !el) return;
    el.querySelectorAll('input[data-chk]').forEach(i => {
      const on = st.sel.has(i.dataset.chk);
      i.checked = on;
      const row = i.closest('tr, .trx-card');
      if (row) row.classList.toggle('sel', on);
    });
    const all = el.querySelector('input[data-chkall]');
    if (all) { const vis = Array.from(el.querySelectorAll('input[data-chk]:not(:disabled)')); all.checked = !!vis.length && vis.every(i => i.checked); }
    let bar = el.querySelector(':scope > .bulk-bar');
    if (!(opts.selectable && st.sel.size && opts.bulk)) { if (bar) bar.remove(); return; }
    if (!bar) { bar = document.createElement('div'); bar.className = 'bulk-bar'; el.insertBefore(bar, el.firstChild); }
    bar.innerHTML = `<span><i class="bi bi-check2-square"></i> ${st.sel.size} dipilih</span>${opts.bulk([...st.sel])}<button class="btn btn-sm btn-ghost ms-auto" data-clear="1">Batal pilih</button>`;
  },
  selected(cid) { const st = S.state['tbl_' + cid]; return st ? [...st.sel] : []; },
  clearSel(cid) { const st = S.state['tbl_' + cid]; if (st) st.sel.clear(); },
  semua() { Object.keys(TBL_REG).forEach(cid => { if (document.getElementById(cid)) Tbl.render(cid, TBL_REG[cid]); }); },
  resetPage(cid) { const st = S.state['tbl_' + cid]; if (st) st.page = 1; }
};

try { matchMedia('(min-width: 768px)').addEventListener('change', () => Tbl.semua()); } catch (e) { /* abaikan */ }

// ── Status & badge domain ─────────────────────────────────────────────
const ST_KEL = {
  BELUM_DIUPDATE: { tone: 'neutral', label: 'Belum diupdate', icon: 'bi-dash-circle' },
  BELUM_LENGKAP: { tone: 'due', label: 'Belum lengkap', icon: 'bi-file-earmark-minus-fill' },
  LENGKAP: { tone: 'success', label: 'Lengkap', icon: 'bi-check-circle-fill' }
};
const ST_PERWAB = {
  PROSES: { tone: 'violet', label: 'Proses', icon: 'bi-arrow-repeat' },
  SPP: { tone: 'teal', label: 'SPP', icon: 'bi-file-earmark-text-fill' },
  SP2D: { tone: 'primary', label: 'SP2D', icon: 'bi-patch-check-fill' },
  TF: { tone: 'tf', label: 'Sudah transfer', icon: 'bi-check2-all' }
};
function stKelBadge(st) { const s = ST_KEL[st] || ST_KEL.BELUM_DIUPDATE; return badge(s.tone, s.label, { icon: s.icon }); }
function stPerwabBadge(st, tf) { const s = st === 'SP2D' && tf ? ST_PERWAB.TF : ST_PERWAB[st] || ST_PERWAB.PROSES; return badge(s.tone, s.label, { icon: s.icon }); }
/** Transaksi belum teregister di Digika: No. Register sementara buatan aplikasi (UNREG-{TA}-{urut}). */
function isUnreg(no) { return /^UNREG-/i.test(String(no || '')); }
function unregBadge(no) { return isUnreg(no) ? `<span class="badge-s unreg" title="Belum teregister di Digika. PIC Keuangan perlu mengisi No. Register keluaran Digika lewat tombol Ubah"><i class="bi bi-exclamation-diamond"></i>Unregistered</span>` : ''; }
function isLate(flag) { return /^SEGERA/.test(flag || ''); }
function isH1(flag) { return /^H1/.test(flag || ''); }
/** Jumlah hari pengingat sebelum tenggat (Pengaturan: pengingat_hari, bawaan 3 → H-3 s.d. Hari H). */
function pengingatHari() { const n = Number((S.boot.settings || {}).pengingat_hari); return isFinite(n) && n >= 0 ? Math.min(10, n) : 3; }
/**
 * Tenggat aktif sebuah transaksi (publik maupun ruang kerja), dihitung langsung dari hari kerja:
 * {kind:'KELENGKAPAN'|'PENGAJUAN', dl, sisa, level:'late'|'h0'|'hn'|'' , n}
 */
function tenggatInfo(t) {
  const stP = t.st_perwab || t.status_perwab;
  if (stP && stP !== 'PROSES') return null;
  if (t.dihapus) return null;
  const stK = t.st_kel || t.status_kelengkapan;
  const diaj = t.diajukan !== undefined ? !!Number(t.diajukan) : !!t.batch_id;
  let kind, dl;
  if (stK !== 'LENGKAP') { kind = 'KELENGKAPAN'; dl = t.dl_kel || t.deadline_kelengkapan; }
  else if (!diaj) { kind = 'PENGAJUAN'; dl = t.dl_aju || t.deadline_pengajuan; }
  if (!dl) return null;
  const sisa = sisaHariKerja(dl);
  const flag = t.flag || t.flag_sla;
  let level = '';
  if (sisa < 0 || todayISO() > String(dl).slice(0, 10) || isLate(flag)) level = 'late';
  else if (sisa === 0) level = 'h0';
  else if (sisa <= pengingatHari()) level = 'hn';
  return { kind, dl, sisa, level, n: sisa };
}
function dueLevel(t) { const i = tenggatInfo(t); return i ? i.level : ''; }
function isDue(t) { const l = dueLevel(t); return l === 'h0' || l === 'hn'; }
function isLateT(t) { return dueLevel(t) === 'late'; }
function rowDueCls(t) { const l = dueLevel(t); return l === 'late' ? 'st-late' : (l === 'h0' || l === 'hn') ? 'st-due' : ''; }
function cardDueCls(t) { const l = dueLevel(t); return l === 'late' ? 'late' : l === 'h0' ? 'h1' : l === 'hn' ? 'due' : ''; }
/** Label tenggat: "Segera Proses!" (lewat), "Hari H", "H-1" … "H-n" (sesuai pengaturan pengingat). */
function flagBadge(t) {
  const i = tenggatInfo(t);
  if (!i || !i.level) return '';
  const what = i.kind === 'KELENGKAPAN' ? 'Kelengkapan' : 'Pengajuan';
  if (i.level === 'late') return badge('lewat', 'Segera Proses!', { pulse: true, title: `${what} melewati tenggat ${tglPendek(i.dl)}${i.sisa < 0 ? ' (' + (-i.sisa) + ' hari kerja)' : ''}` });
  if (i.level === 'h0') return badge('due-h', 'Hari H', { title: `Tenggat ${what.toLowerCase()} hari ini (${tglPendek(i.dl)})` });
  return badge('due', 'H-' + i.n, { title: `Tenggat ${what.toLowerCase()} ${tglPendek(i.dl)} · ${i.n} hari kerja lagi` });
}
/** Dokumen yang kurang selalu disebut namanya (PRD F5). */
function kurangChips(t, maks) {
  const req = M.wajib(t.jenis);
  if (!req.length) return '';
  if (t.st_kel === 'BELUM_DIUPDATE' || t.status_kelengkapan === 'BELUM_DIUPDATE') return `<span class="xsmall text-muted">Ceklis belum diisi</span>`;
  const kurang = t.kurang !== undefined ? (t.kurang ? t.kurang.split(',') : []) : req.filter(d => t['dok_' + d] !== true);
  if (!kurang.length) return '';
  const n = maks || 2;
  return kurang.slice(0, n).map(d => `<span class="chip-doc miss" title="${attr(M.dokNama(d))} belum ada">${esc(M.dokNama(d))}</span>`).join(' ') + (kurang.length > n ? ` <span class="chip-doc miss" title="${attr(kurang.slice(n).map(M.dokNama).join(', '))}">+${kurang.length - n}</span>` : '');
}
/** Stepper 6 tahap: Input → Lengkap → Diajukan → SPP → SP2D → TF (transfer oleh Bendahara). */
function stepperHtml(t, big) {
  const stKel = t.st_kel || t.status_kelengkapan, stP = t.st_perwab || t.status_perwab;
  const diaj = t.diajukan !== undefined ? !!Number(t.diajukan) : !!t.batch_id;
  const tf = !!t.tgl_tf;
  const done = [true, stKel === 'LENGKAP' || stP !== 'PROSES', diaj || stP !== 'PROSES', stP === 'SPP' || stP === 'SP2D', stP === 'SP2D', stP === 'SP2D' && tf];
  const labels = ['Input', 'Lengkap', 'Diajukan', 'SPP', 'SP2D', 'TF'];
  const tips = ['Transaksi diinput', 'Berkas lengkap', 'Masuk batch pengajuan', 'No. SPP terbit', 'SP2D terbit' + (t.tgl_sp2d ? ' ' + tglPendek(t.tgl_sp2d) : ''), 'Ditransfer' + (t.tgl_tf ? ' ' + tglPendek(t.tgl_tf) : '')];
  const cur = done.indexOf(false);
  const late = isLateT(t);
  return `<div class="stepper ${big ? 'big' : ''}" aria-label="Progres: ${labels.filter((l, i) => done[i]).join(', ')}">${labels.map((l, i) =>
    `<div class="st ${done[i] ? 'done' : ''} ${done[i + 1] ? 'nx' : ''} ${i === cur ? (late ? 'late' : 'cur') : ''}" title="${attr(tips[i])}"><span class="o">${done[i] ? '<i class="bi bi-check-lg"></i>' : (i === cur && late ? '!' : i + 1)}</span>${l}</div>`).join('')}</div>`;
}
const BATCH_TAHAP = {
  DRAFT: { tone: 'warning', label: 'Draft', icon: 'bi-pencil-square' },
  INPUT_SAKTI: { tone: 'violet', label: 'Input SAKTI', icon: 'bi-keyboard' },
  PROSES_TF: { tone: 'primary', label: 'Menunggu transfer', icon: 'bi-arrow-left-right' },
  SELESAI: { tone: 'tf', label: 'Sudah transfer', icon: 'bi-check2-all' },
  DIBATALKAN: { tone: 'neutral', label: 'Dibatalkan', icon: 'bi-x-circle' }
};
function tahapBadge(b) { const k = BATCH_TAHAP[b.tahap] || BATCH_TAHAP.INPUT_SAKTI; return badge(k.tone, k.label, { icon: k.icon }); }

// ── Dropdown dengan kotak pencarian (pilihan tunggal / banyak) ──────────
const COMBO_REG = {};
/**
 * comboHtml(id, {options:[{value,label,sub}], value, multi, placeholder, allLabel, onChange(v)})
 * Tunggal: value string. Banyak: value array (diterapkan saat panel ditutup).
 */
function comboHtml(id, cfg) {
  COMBO_REG[id] = cfg;
  const vals = cfg.multi ? (cfg.value || []) : (cfg.value ? [cfg.value] : []);
  const optOf = (v) => (cfg.options || []).find(o => String(o.value) === String(v));
  let text = cfg.placeholder || 'Semua', ph = true;
  if (vals.length === 1) { const o = optOf(vals[0]); text = o ? o.label : vals[0]; ph = false; }
  else if (vals.length > 1) { text = vals.length + ' dipilih: ' + vals.slice(0, 2).map(v => (optOf(v) || { label: v }).label).join(', ') + (vals.length > 2 ? '…' : ''); ph = false; }
  return `<button type="button" class="form-select combo-btn" id="${id}" data-combo="${id}" aria-haspopup="listbox" aria-expanded="false"><span class="cv ${ph ? 'ph' : ''}">${esc(text)}</span>${cfg.multi && vals.length ? `<span class="cn">${vals.length}</span>` : ''}</button>`;
}
const Combo = {
  pop: null, id: null, sel: null, hl: 0, shown: [],
  open(id) {
    const cfg = COMBO_REG[id], btn = document.getElementById(id);
    if (!cfg || !btn) return;
    if (Combo.id === id) { Combo.close(false); return; }
    Combo.close(true);
    Combo.id = id;
    Combo.sel = new Set(cfg.multi ? (cfg.value || []).map(String) : (cfg.value ? [String(cfg.value)] : []));
    const pop = document.createElement('div');
    pop.className = 'combo-pop';
    pop.setAttribute('role', 'dialog');
    pop.innerHTML = `<div class="combo-q"><i class="bi bi-search"></i><input type="search" class="form-control" placeholder="${attr(cfg.searchPlaceholder || 'Ketik untuk mencari…')}" aria-label="Cari pilihan" autocomplete="off"></div>
      <div class="combo-list" role="listbox" ${cfg.multi ? 'aria-multiselectable="true"' : ''}></div>
      <div class="combo-foot">${cfg.multi ? `<button type="button" class="btn btn-sm btn-ghost" data-act="clear">Kosongkan</button><span class="cc"></span><button type="button" class="btn btn-sm btn-primary" data-act="apply"><i class="bi bi-check2"></i> Terapkan</button>`
        : `<button type="button" class="btn btn-sm btn-ghost" data-act="clear">${esc(cfg.allLabel || 'Semua')}</button><span class="cc"></span>`}</div>`;
    document.body.appendChild(pop);
    Combo.pop = pop;
    btn.setAttribute('aria-expanded', 'true');
    Combo.place();
    const q = pop.querySelector('input');
    q.addEventListener('input', () => { Combo.hl = 0; Combo.paint(q.value); });
    q.addEventListener('keydown', Combo.key);
    pop.addEventListener('mousedown', (e) => { if (!e.target.closest('input')) e.preventDefault(); });
    pop.addEventListener('click', (e) => {
      e.stopPropagation(); // daftar dirender ulang saat memilih; jangan sampai dianggap klik di luar panel
      const o = e.target.closest('[data-v]');
      if (o) { Combo.pick(o.dataset.v); return; }
      const a = e.target.closest('[data-act]');
      if (!a) return;
      if (a.tagName === 'A') e.preventDefault();
      if (a.dataset.act === 'clear') { Combo.sel.clear(); if (!cfg.multi) { Combo.commit(); return; } Combo.paint(q.value); }
      if (a.dataset.act === 'all') { Combo.shown.forEach(v => Combo.sel.add(v)); Combo.paint(q.value); }
      if (a.dataset.act === 'apply') Combo.commit();
    });
    Combo.paint('');
    setTimeout(() => q.focus(), 0);
  },
  place() {
    const btn = document.getElementById(Combo.id), pop = Combo.pop;
    if (!btn || !pop) return;
    const r = btn.getBoundingClientRect();
    const w = Math.min(Math.max(r.width, 300), window.innerWidth - 16);
    const below = window.innerHeight - r.bottom - 12, above = r.top - 12;
    const up = below < 260 && above > below;
    const maxH = Math.max(200, Math.min(420, up ? above : below));
    pop.style.width = w + 'px';
    pop.style.left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8)) + 'px';
    pop.style.maxHeight = maxH + 'px';
    pop.style.top = up ? '' : (r.bottom + 4) + 'px';
    pop.style.bottom = up ? (window.innerHeight - r.top + 4) + 'px' : '';
    pop.querySelector('.combo-list').style.maxHeight = (maxH - 104) + 'px';
  },
  paint(q) {
    const cfg = COMBO_REG[Combo.id], pop = Combo.pop;
    if (!cfg || !pop) return;
    const words = String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
    const all = (cfg.options || []).filter(o => { const h = (o.label + ' ' + (o.sub || '') + ' ' + o.value).toLowerCase(); return words.every(w => h.indexOf(w) >= 0); });
    const LIM = 250;
    const list = all.slice(0, LIM);
    Combo.shown = all.map(o => String(o.value));
    if (Combo.hl >= list.length) Combo.hl = Math.max(0, list.length - 1);
    const el = pop.querySelector('.combo-list');
    el.innerHTML = list.length ? list.map((o, i) => {
      const on = Combo.sel.has(String(o.value));
      return `<div class="combo-opt ${on ? 'on' : ''} ${i === Combo.hl ? 'hl' : ''}" role="option" aria-selected="${on}" data-v="${attr(o.value)}">${cfg.multi ? `<input type="checkbox" class="form-check-input" tabindex="-1" ${on ? 'checked' : ''}>` : `<i class="bi ${on ? 'bi-check-circle-fill' : 'bi-circle'}" style="margin-top:2px;opacity:${on ? 1 : .35}"></i>`}
        <span class="ct"><b>${esc(o.label)}</b>${o.sub ? `<small>${esc(o.sub)}</small>` : ''}</span></div>`;
    }).join('') + (all.length > LIM ? `<div class="combo-empty">${fmtNum(all.length - LIM)} pilihan lain. Ketik untuk mempersempit.</div>` : '')
      : `<div class="combo-empty">Tidak ada pilihan yang cocok.</div>`;
    const cc = pop.querySelector('.cc');
    if (cc) cc.innerHTML = cfg.multi ? `${Combo.sel.size} dipilih${words.length && all.length ? ` · <a href="#" data-act="all">pilih ${fmtNum(all.length)} hasil</a>` : ''}` : `${fmtNum(all.length)} pilihan`;
    const h = el.querySelector('.combo-opt.hl');
    if (h) h.scrollIntoView({ block: 'nearest' });
  },
  key(e) {
    const opts = Combo.pop ? Combo.pop.querySelectorAll('.combo-opt') : [];
    if (e.key === 'ArrowDown') { e.preventDefault(); Combo.hl = Math.min(opts.length - 1, Combo.hl + 1); Combo.paint(e.target.value); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); Combo.hl = Math.max(0, Combo.hl - 1); Combo.paint(e.target.value); }
    else if (e.key === 'Enter') { e.preventDefault(); const o = opts[Combo.hl]; if (o) Combo.pick(o.dataset.v); else if (COMBO_REG[Combo.id].multi) Combo.commit(); }
    else if (e.key === 'Escape') { e.preventDefault(); Combo.close(true); }
    else if (e.key === 'Tab') { Combo.close(false); }
  },
  pick(v) {
    const cfg = COMBO_REG[Combo.id];
    if (cfg.multi) { if (Combo.sel.has(v)) Combo.sel.delete(v); else Combo.sel.add(v); Combo.paint(Combo.pop.querySelector('input').value); return; }
    Combo.sel = new Set([v]);
    Combo.commit();
  },
  commit() {
    const id = Combo.id, cfg = COMBO_REG[id];
    if (!cfg) return;
    const v = cfg.multi ? [...Combo.sel] : ([...Combo.sel][0] || '');
    const before = cfg.multi ? (cfg.value || []).slice().sort().join('|') : (cfg.value || '');
    Combo.close(false);
    const after = cfg.multi ? v.slice().sort().join('|') : v;
    if (before !== after && cfg.onChange) cfg.onChange(v);
    const b = document.getElementById(id); if (b) b.focus();
  },
  /** cancel=true: buang perubahan multi; false: terapkan perubahan multi (klik di luar). */
  close(cancel) {
    if (!Combo.pop) { Combo.id = null; return; }
    const id = Combo.id, cfg = COMBO_REG[id];
    const pop = Combo.pop;
    Combo.pop = null; Combo.id = null;
    pop.remove();
    const b = document.getElementById(id); if (b) b.setAttribute('aria-expanded', 'false');
    if (!cancel && cfg && cfg.multi) {
      const v = [...Combo.sel];
      if ((cfg.value || []).slice().sort().join('|') !== v.slice().sort().join('|') && cfg.onChange) cfg.onChange(v);
    }
  }
};
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-combo]');
  if (b) { Combo.open(b.dataset.combo); return; }
  if (Combo.pop && !Combo.pop.contains(e.target) && e.target.isConnected) Combo.close(false);
});
window.addEventListener('resize', () => { if (Combo.pop) Combo.place(); });

// ── Isian ketik + daftar pilihan (kode anggaran) ─────────────────────────
/**
 * Pasang pada <input data-ac="kode">: saat kosong/difokus menampilkan seluruh daftar kode anggaran,
 * saat diketik menyaring berdasarkan kode (titik boleh diabaikan) maupun uraian akun/komponen/tim.
 * Pengguna tetap bebas mengetik kode lengkap secara langsung.
 */
const AC = {
  pop: null, el: null, hl: 0, items: [], LIM: 150, _src: null, _srcOf: null,
  source(kind) {
    const d = snap();
    if (kind !== 'kode' || !d) return [];
    if (this._srcOf === d.ang) return this._src;
    this._srcOf = d.ang;
    this._src = d.ang.filter(a => a.kode).map(a => {
      const tim = a.klas === 'OPS' ? 'Ops' : (M.timKode(a.tim) ? 'Tim ' + M.timKode(a.tim) : 'tanpa tim');
      return { v: a.kode, t1: a.u_akun || '', t2: [a.klas === 'OPS' ? '' : tim, a.u_komp, a.u_sub].filter(Boolean).join(' · '), ops: a.klas === 'OPS', a: (a.u_akun || '').toLowerCase(),
        h: (a.kode + ' ' + (a.u_akun || '') + ' ' + (a.u_komp || '') + ' ' + (a.u_sub || '') + ' ' + (a.u_ro || '') + ' ' + tim).toLowerCase(),
        k: a.kode.replace(/[^0-9a-z]/gi, '').toLowerCase() };
    }).sort((x, y) => cmp(x.v, y.v));
    return this._src;
  },
  open(el) {
    if (this.el !== el) this.close();
    this.el = el;
    if (!this.pop) {
      const pop = document.createElement('div');
      pop.className = 'combo-pop ac-pop';
      pop.setAttribute('role', 'listbox');
      pop.addEventListener('mousedown', (e) => e.preventDefault());   // jangan sampai isian kehilangan fokus
      pop.addEventListener('click', (e) => { const o = e.target.closest('[data-v]'); if (o) AC.pick(o.dataset.v); });
      document.body.appendChild(pop);
      this.pop = pop;
      el.setAttribute('aria-expanded', 'true');
    }
    this.hl = -1;
    this.paint();
  },
  filter() {
    const lingkup = this.el._acLingkup, all = lingkup ? this.source(this.el.dataset.ac).filter(o => lingkup(o.v)) : this.source(this.el.dataset.ac);
    const q = String(this.el.value || '').trim().toLowerCase();
    if (!q) return all;
    const qk = q.replace(/[^0-9a-z]/g, '');
    const words = q.split(/\s+/).filter(Boolean);
    const exactCode = /^[0-9a-z.]+$/.test(q) && /\d/.test(q);
    const hit = all.filter(o => (qk && o.k.indexOf(qk) >= 0) || (!exactCode && words.every(w => o.h.indexOf(w) >= 0)));
    const sc = (o) => (qk && o.k.indexOf(qk) === 0 ? 4 : 0) + (qk && o.k.slice(-qk.length) === qk ? 3 : 0) + (words.every(w => o.a.indexOf(w) >= 0) ? 2 : 0);
    return hit.map(o => [sc(o), o]).sort((x, y) => y[0] - x[0] || cmp(x[1].v, y[1].v)).map(x => x[1]);
  },
  paint() {
    if (!this.pop || !this.el) return;
    const list = this.filter();
    this.items = list.slice(0, this.LIM);
    const cur = String(this.el.value || '').trim().toUpperCase();
    const hlv = this.hl >= 0 && this.items[this.hl] ? this.items[this.hl].v : '';
    this.pop.innerHTML = (this.items.length ? this.items.map((o, i) => `<div class="combo-opt ac-opt ${o.v === cur ? 'on' : ''} ${o.v === hlv ? 'hl' : ''}" role="option" data-v="${attr(o.v)}" data-i="${i}">
        <span class="ct"><b class="mono">${esc(o.v)}</b><small class="ac-t1">${esc(o.t1)}</small>${o.t2 ? `<small>${o.ops ? '<span class="badge-s teal" style="padding:0 6px;font-size:.66rem">Ops</span> ' : ''}${esc(o.t2)}</small>` : ''}</span></div>`).join('')
      + (list.length > this.LIM ? `<div class="combo-empty">${fmtNum(list.length - this.LIM)} kode lain. Ketik kode atau uraian untuk mempersempit.</div>` : '')
      : `<div class="combo-empty">Tidak ada kode yang cocok. Coba kata dari uraian akunnya.</div>`)
      + `<div class="ac-foot">${fmtNum(list.length)} kode${String(this.el.value || '').trim() ? ' cocok' : ' anggaran TA ' + esc(S.ta)} · ↑↓ pilih · Enter</div>`;
    this.place();
    const h = this.pop.querySelector('.ac-opt.hl');
    if (h) h.scrollIntoView({ block: 'nearest' });
  },
  place() {
    if (!this.pop || !this.el) return;
    const r = this.el.getBoundingClientRect();
    if (!r.width) { this.close(); return; }
    const w = Math.min(Math.max(r.width, 360), window.innerWidth - 16);
    const below = window.innerHeight - r.bottom - 12, above = r.top - 12;
    const up = below < 240 && above > below;
    const maxH = Math.max(180, Math.min(380, up ? above : below));
    Object.assign(this.pop.style, { width: w + 'px', left: Math.max(8, Math.min(r.left, window.innerWidth - w - 8)) + 'px', maxHeight: maxH + 'px',
      top: up ? '' : (r.bottom + 4) + 'px', bottom: up ? (window.innerHeight - r.top + 4) + 'px' : '' });
  },
  key(e) {
    if (!AC.pop) { if (e.key === 'ArrowDown') { AC.open(e.target); e.preventDefault(); } return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); AC.hl = Math.min(AC.items.length - 1, AC.hl + 1); AC.paint(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); AC.hl = Math.max(0, AC.hl - 1); AC.paint(); }
    else if (e.key === 'Enter') { const o = AC.items[AC.hl] || (AC.items.length === 1 ? AC.items[0] : null); if (o) { e.preventDefault(); AC.pick(o.v); } else AC.close(); }
    else if (e.key === 'Escape') { e.preventDefault(); AC.close(); }
    else if (e.key === 'Tab') { const o = AC.items[AC.hl]; if (o) AC.pick(o.v, true); else AC.close(); }
  },
  pick(v, keepFocus) {
    const el = this.el;
    this.close();
    if (!el) return;
    el.value = v;
    this._mute = true;
    try { el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); } finally { this._mute = false; }
    if (!keepFocus) el.focus();
  },
  close() {
    if (this.pop) { this.pop.remove(); this.pop = null; }
    if (this.el) this.el.setAttribute('aria-expanded', 'false');
    this.el = null; this.items = [];
  }
};
document.addEventListener('focusin', (e) => { const el = e.target; if (el && el.matches && el.matches('input[data-ac]')) AC.open(el); });
document.addEventListener('focusout', (e) => { if (AC.el && e.target === AC.el) setTimeout(() => { if (AC.el && document.activeElement !== AC.el) AC.close(); }, 0); });
document.addEventListener('input', (e) => { if (AC._mute) return; if (AC.el && e.target === AC.el) { AC.hl = -1; AC.paint(); } else if (e.target && e.target.matches && e.target.matches('input[data-ac]') && document.activeElement === e.target) AC.open(e.target); });
document.addEventListener('keydown', (e) => { if (e.target && e.target.matches && e.target.matches('input[data-ac]')) AC.key(e); });
document.addEventListener('mousedown', (e) => { if (AC.el && e.target === AC.el && !AC.pop) AC.open(AC.el); });
window.addEventListener('resize', () => AC.place());
document.addEventListener('scroll', (e) => { if (AC.pop && !(e.target && e.target.closest && e.target.closest('.ac-pop'))) AC.place(); }, true);
document.addEventListener('scroll', (e) => { if (Combo.pop && !(e.target && e.target.closest && e.target.closest('.combo-pop'))) Combo.place(); }, true);

/** Simbol status anggaran. Bentuknya berbeda, jadi tidak bergantung pada warna saja; artinya muncul saat disorot, difokus, atau disentuh. */
const SIMBOL = { minus: 'bi-dash-lg', kuning: 'bi-exclamation-lg', habis: 'bi-slash-lg', nol: 'bi-three-dots', aman: 'bi-check-circle-fill' };
/** daftar: [[jenis, keterangan, jumlah]]. angka = tampilkan jumlahnya di samping simbol (HP, karena tidak ada sorotan kursor). */
function ikonStatus(daftar, angka) {
  return `<span class="st-ik">${daftar.map(x => `<span class="sti ${x[0]}" role="img" aria-label="${attr(x[1])}" ${angka ? '' : `data-tip="${attr(x[1])}" ${x[0] === 'aman' ? '' : 'tabindex="0"'}`}><i class="bi ${SIMBOL[x[0]]}" aria-hidden="true"></i></span>${angka && x[2] ? `<b class="angka" aria-hidden="true">${fmtNum(x[2])}</b>` : ''}`).join('')}</span>`;
}
/** Status baris anggaran: Minus · Habis · Hampir habis · Aman (rumus bersama PRD). ikon = simbol kecil, badge = simbol + kata. */
function statusSisa(sisa, pagu) {
  const amb = Number(S.boot.settings.ambang_sisa_kuning) || 1000000, buat = (o, k, teks) => Object.assign(o, { ikon: ikonStatus([[k, teks]]), ikonHp: ikonStatus([[k, teks]], true) });
  if (sisa < 0) return buat({ cls: 'st-minus', badge: badge('danger', 'Minus'), key: 'minus', bar: 'over' }, 'minus', 'Minus ' + rpText(-sisa));
  if (sisa === 0) return pagu > 0 ? buat({ cls: 'st-habis', badge: badge('neutral', 'Habis', { icon: 'bi-slash-circle' }), key: 'habis', bar: '' }, 'habis', 'Pagu sudah habis') : buat({ cls: '', badge: badge('neutral', 'Tanpa pagu'), key: 'nol', bar: '' }, 'nol', 'Tanpa pagu');
  if (sisa < amb) return buat({ cls: 'st-kuning', badge: badge('warning', 'Hampir habis'), key: 'kuning', bar: 'warn' }, 'kuning', 'Hampir habis, sisa ' + rpText(sisa));
  return buat({ cls: '', badge: badge('success', 'Aman'), key: 'normal', bar: '' }, 'aman', 'Aman');
}
/** Status baris gabungan (tim, PIC, komponen): hanya minus yang ditampilkan. Kuning cukup di baris akunnya, supaya tidak ramai. */
function statusGabung(g) {
  if (!g.nMinus && g.sisa >= 0) {
    if (!(g.pagu > 0)) return statusSisa(0, 0);
    const d = [['aman', 'Tidak ada akun minus']];
    return { cls: '', badge: badge('success', 'Aman'), ikon: ikonStatus(d), ikonHp: ikonStatus(d, true), bar: '', key: 'normal' };
  }
  if (!g.nMinus) return statusSisa(g.sisa, g.pagu);
  const d = [['minus', g.nMinus + ' akun minus', g.nMinus]];
  return { cls: '', badge: badge('danger', g.nMinus + ' akun minus'), ikon: ikonStatus(d), ikonHp: ikonStatus(d, true), bar: g.sisa < 0 ? 'over' : '', key: 'minus' };
}

// ── Grafik (Chart.js, menyesuaikan tema) ──────────────────────────────
function chartTheme() {
  const cs = getComputedStyle(document.documentElement), v = (k) => cs.getPropertyValue(k).trim();
  return { text: v('--muted'), kuat: v('--text'), grid: v('--border'), primary: v('--brand'), brand: v('--brand'), secondary: v('--secondary'), navy: v('--text'), success: v('--success'), warning: v('--warning'),
    danger: v('--danger'), violet: v('--violet-chart'), teal: v('--teal-chart'), target: v('--target'), track: v('--track'), surface: v('--surface') };
}
function mkChart(id, cfg) {
  if (S.charts[id]) { try { S.charts[id].destroy(); } catch (e) { /* abaikan */ } delete S.charts[id]; }
  const el = document.getElementById(id);
  if (!el) return null;
  if (!window.Chart) { S.chartWait = true; el.parentElement && el.parentElement.classList.add('chart-wait'); return null; }
  const th = chartTheme();
  Chart.defaults.font.family = "'Plus Jakarta Sans', system-ui, sans-serif";
  Chart.defaults.color = th.text;
  Chart.defaults.borderColor = th.grid;
  cfg.options = cfg.options || {};
  cfg.options.responsive = true;
  cfg.options.maintainAspectRatio = false;
  cfg.options.animation = matchMedia('(prefers-reduced-motion: reduce)').matches || S.tanpaAnim ? false : { duration: 250 };
  S.charts[id] = new Chart(el.getContext('2d'), cfg);
  return S.charts[id];
}
function destroyCharts() { Object.keys(S.charts).forEach(k => { try { S.charts[k].destroy(); } catch (e) { /* abaikan */ } }); S.charts = {}; }
const TICK_RP = (v) => rpShort(v).replace(/ /g, ' ');

// ── Tema & identitas ──────────────────────────────────────────────────
function prefersDark() { try { return matchMedia('(prefers-color-scheme: dark)').matches; } catch (e) { return false; } }
function currentTheme() {
  const saved = store.get('theme', null);
  if (saved === 'light' || saved === 'dark') return saved;
  const def = S.boot.settings.tema_default;
  if (def === 'gelap') return 'dark';
  if (def === 'terang') return 'light';
  return prefersDark() ? 'dark' : 'light';
}
function applyTheme(mode, animate) {
  if (animate) { document.body.classList.add('theme-anim'); setTimeout(() => document.body.classList.remove('theme-anim'), 400); }
  document.documentElement.setAttribute('data-theme', mode);
  document.documentElement.setAttribute('data-bs-theme', mode);
  const b = document.getElementById('btnTheme');
  if (b) { b.innerHTML = `<i class="bi ${mode === 'dark' ? 'bi-sun' : 'bi-moon-stars'}"></i>`; b.setAttribute('aria-label', mode === 'dark' ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'); }
  const tc = document.querySelector('meta[name=theme-color]'); if (tc) tc.content = mode === 'dark' ? '#00408C' : '#0069D9';
  applyBrandColors();
}
App.toggleTheme = function () {
  const next = currentTheme() === 'dark' ? 'light' : 'dark';
  store.set('theme', next);
  applyTheme(next, true);
  if (ROUTES[S.route]) rerender();
};
function shade(hex, pct) {
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = (c) => Math.max(0, Math.min(255, Math.round(c + (pct < 0 ? c * pct : (255 - c) * pct))));
  r = f(r); g = f(g); b = f(b);
  return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}
/** Kontras dua warna (WCAG). */
function kontras(a, b) {
  const L = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255].map(c => { c /= 255; return c <= .03928 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4); }).reduce((t, c, i) => t + c * [.2126, .7152, .0722][i], 0); };
  const x = L(a), y = L(b);
  return (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
}
/** Warna dari menu Tampilan. Warna bawaan v2.2 dan warna yang membuat teks putih sulit dibaca (< 4,5:1) tidak dipakai. */
function applyBrandColors() {
  const s = S.boot.settings || {}, root = document.documentElement, p = String(s.warna_primer || '').toUpperCase();
  const pakai = /^#[0-9A-F]{6}$/.test(p) && WARNA_LAMA.indexOf(p) < 0 && p !== '#0069D9' && kontras(p, '#FFFFFF') >= 4.5;
  ['--primary', '--primary-hover', '--primary-active', '--link', '--aktif'].forEach(k => root.style.removeProperty(k));
  if (!pakai) return;
  const gelap = root.getAttribute('data-theme') === 'dark';
  root.style.setProperty('--primary', p);
  root.style.setProperty('--primary-hover', shade(p, -.14));
  root.style.setProperty('--primary-active', shade(p, -.26));
  root.style.setProperty('--link', gelap ? shade(p, .55) : p);
  root.style.setProperty('--aktif', `linear-gradient(135deg, ${shade(p, -.08)}, ${p})`);
}
function applyBranding() {
  const s = S.boot.settings || {};
  const logo = S.boot.logo;
  const logoHtml = logo ? `<img src="${attr(logo)}" alt="Logo ${attr(s.app_nama)}">` : '<i class="bi bi-bank2" aria-hidden="true"></i>';
  document.getElementById('sbLogo').innerHTML = logoHtml;
  document.getElementById('sbTitle').textContent = s.app_nama || 'SPJKU DMN';
  document.getElementById('sbSub').textContent = s.app_subjudul || '';
  document.getElementById('appFooter').innerHTML = `© ${new Date().getFullYear()} ${esc(s.teks_footer || '')} · ${esc(s.app_nama || '')} v${esc(S.boot.version || '')}`;
  const ph = document.getElementById('printHead');
  ph.innerHTML = `<div class="print-head" style="display:none">${logo ? `<img src="${attr(logo)}" alt="">` : ''}<div><h1>${esc(s.satker_nama || s.instansi_nama || '')}</h1>
    <p>${esc(s.instansi_induk || '')} · Satker ${esc(s.satker_kode || '')}</p><p id="printTitle"></p></div></div>`;
  applyBrandColors();
}
/** Cetak tampilan aktif (Simpan sebagai PDF) dengan kop & tanggal cetak. */
App.print = function (title) {
  const t = document.getElementById('printTitle');
  if (t) t.textContent = (title || (ROUTES[S.route] && ROUTES[S.route].title) || '') + ' · TA ' + S.ta + ' · Dicetak ' + nowStr() + ' WIB';
  setTimeout(() => window.print(), 50);
};

/** Semua penanda "Segera Proses!" berkedip serempak: awal animasi disamakan ke jam halaman. */
document.addEventListener('animationstart', (e) => {
  if (e.animationName !== 'kedip' || !e.target.getAnimations) return;
  e.target.getAnimations().forEach(a => { if (a.animationName === 'kedip') { try { a.startTime = 0; } catch (x) { /* abaikan */ } } });
});
/** Pengaman aksesibilitas: elemen yang bisa ditekan tetapi bukan tombol asli tetap bisa dipakai lewat papan ketik. */
const TekanBiasa = 'button,a,input,select,textarea,label,summary,option';
function gulirTekan(root) { root.querySelectorAll('.tbl-wrap:not([tabindex])').forEach(e => { if (e.scrollWidth > e.clientWidth + 1 && !e.querySelector('a,button,input,select')) e.tabIndex = 0; }); }
document.addEventListener('shown.bs.modal', e => gulirTekan(e.target));
function lengkapiTekan(root) {
  // Tabel yang harus digeser ke samping bisa digulir dengan papan ketik
  if (root.querySelector && (root.matches && root.matches('.tbl-wrap') || root.querySelector('.tbl-wrap'))) setTimeout(() => gulirTekan(root.parentNode || root), 60);
  (root.querySelectorAll ? root.querySelectorAll('[onclick]') : []).forEach(e => {
    if (e.matches(TekanBiasa) || e.dataset.tk) return;
    e.dataset.tk = '1';
    if (!e.hasAttribute('tabindex')) e.tabIndex = 0;
    if (!e.hasAttribute('role') && e.tagName !== 'TR') e.setAttribute('role', 'button');
  });
}
new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) { if (n.hasAttribute('onclick') && n.parentNode) lengkapiTekan(n.parentNode); else lengkapiTekan(n); } }))).observe(document.documentElement, { childList: true, subtree: true });
document.addEventListener('keydown', (e) => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset && e.target.dataset.tk) { e.preventDefault(); e.target.click(); }
});
