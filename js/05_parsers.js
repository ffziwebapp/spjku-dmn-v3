/* ══════════════════════════════════════════════════════════════════════
 * 05 · PARSER: dokumen Digika (PDF/OCR), GLP039 SAKTI, Excel lama
 * Semua berjalan di browser (pdf.js / SheetJS) — tanpa panggilan server.
 * ══════════════════════════════════════════════════════════════════════ */

const BULAN_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

const ParseUtil = {
  clean(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); },
  bulanIdx(n) {
    const t = String(n || '').toLowerCase().slice(0, 3);
    const id = ['jan', 'feb', 'mar', 'apr', 'mei', 'jun', 'jul', 'agu', 'sep', 'okt', 'nov', 'des'];
    const en = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
    let i = id.indexOf(t); if (i < 0) i = en.indexOf(t); if (i < 0 && t === 'ags') i = 7;
    return i;
  },
  /** "05 Oktober 2026" / "05/10/2026" / "Senin, 05 Oktober 2026" → "2026-10-05" */
  toISO(s) {
    s = ParseUtil.clean(s).replace(/^[A-Za-z]+,\s*/, '');
    let m = s.match(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/);
    if (m) { const b = ParseUtil.bulanIdx(m[2]); if (b >= 0) return m[3] + '-' + String(b + 1).padStart(2, '0') + '-' + m[1].padStart(2, '0'); }
    m = s.match(/(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/);
    if (m) return m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
    m = s.match(/(\d{4})-(\d{2})-(\d{2})/);
    if (m) return m[0];
    return '';
  },
  /** "Rp 4.865.000" → 4865000 */
  money(s) {
    if (s == null || s === '') return null;
    if (typeof s === 'number') return Math.round(s);
    const m = String(s).replace(/,-/g, '').match(/-?\d[\d.,]*/);
    if (!m) return null;
    let t = m[0];
    if (/,\d{1,2}$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');
    else t = t.replace(/[.,]/g, '');
    const n = Math.round(parseFloat(t));
    return isFinite(n) ? n : null;
  },
  kode(s) {
    if (!s) return '';
    const t = String(s).toUpperCase().replace(/\s*\/\s*\d{6}\s*$/, '').trim();
    const parts = t.split(/[\s.\-]+/).filter(Boolean);
    if (parts.length !== 6) return '';
    const k = parts.join('.');
    return /^\d{4}\.[A-Z]{3}\.[A-Z0-9]{3}\.\d{3}\.[A-Z0-9]{1,3}\.\d{6}$/.test(k) ? k : '';   // RO boleh berhuruf (mulai TA 2027: Z08, Z12)
  },
  escRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
};

/**
 * Parser dokumen keluaran Digika (SPD / JP / PLSG / SKT).
 * Masukan: teks per halaman (urutan stream pdf.js) atau teks OCR.
 * Keluaran: {jenis, fields:{nama:{value,status,src}}, ceklis, subTagSaran, dkh, catatan}
 */
const DigikaParser = {
  LABELS: ['Nomor SPD', 'Tanggal SPD', 'Dalam Rangka', 'Jenis SPD', 'Tanggal Berangkat', 'Tanggal Pulang', 'Lama Perjalanan',
    'Kota / Kabupaten Asal', 'Provinsi / Kota / Tempat Tujuan', 'Alat Angkutan', 'Jumlah Pelaksana SPD', 'Nomor Surat Tugas', 'Total Biaya',
    'Terbilang', 'Kode Akun', 'Satuan Kerja', 'Unit Teknis', 'Daftar Nominatif', 'Lihat/Cetak', 'Nomor Transaksi', 'Tanggal', 'Nama', 'NIK',
    'NIP', 'Golongan', 'Jabatan', 'Waktu', 'Metode', 'Durasi', 'Tempat', 'File Surat Tugas', 'Honorarium Sebelum Pajak',
    'Pajak Penghasilan \\(PPh21\\)', 'Honorarium Setelah Pajak', 'Tanggal Pengadaan', 'Jenis Belanja', 'Jenis Pengadaan', 'Uraian',
    'Nama Penyedia', 'Instansi/Perusahaan', 'Kode Anggaran', 'Nilai Pengadaan', 'Pajak', 'PPN', 'PPh22', 'PPh23', 'PPh4 Ayat 2',
    'Nilai Setelah Pajak', 'Satker', 'Dokumen Pengadaan', 'Dokumen Perwab', 'Bukti Bayar', 'Rincian jenis', 'Data Surat Keputusan',
    'Nomor Surat Keputusan', 'Tanggal Surat Keputusan', 'Uraian Surat Keputusan', 'Tanggal Berlaku Surat Keputusan',
    'Data Realisasi Honorarium', 'Tanggal Realisasi', 'Bulan Pembayaran', 'Jumlah Anggota', 'Jumlah Honorarium', 'Jumlah PPh',
    'Jumlah Honorarium Setelah Pajak', 'File Surat Keputusan', 'File Laporan Pelaksanaan Tugas', 'File Bukti Bayar',
    'Kementerian/Lembaga', 'Unit Kerja Eselon I', 'Nomor/Tanggal SPD', 'Nomor/Tanggal ST', 'Maksud Perjalanan', 'Tanggal Perjalanan',
    'Tempat Tujuan', 'No Pelaksana', 'Kepada', 'Untuk Pembayaran', 'Atas Dasar', 'Dibebankan pada', 'Setuju/lunas'],

  detectJenis(text) {
    const m = text.match(/\b\d{4}-(SPD|JP|PLSG)-\d{6}\b/);
    if (/Dokumen Honorarium Surat Keputusan|Nominatif Honorarium SK|Honorarium Tim\/Kegiatan/i.test(text)) return 'SKT';
    if (m) return m[1];
    if (/Dokumen Perjalanan Dinas|Daftar Nominatif Perjalanan Dinas/i.test(text)) return 'SPD';
    if (/Honorarium Jasa Profesi/i.test(text)) return 'JP';
    if (/Pengadaan Langsung|Pertanggungjawaban\s+Pengadaan Barang/i.test(text)) return 'PLSG';
    return '';
  },

  /** Nilai setelah label (sisa baris; lanjut ke baris berikut bila multi-baris). */
  val(text, label, opts) {
    opts = opts || {};
    const re = new RegExp('(^|\\n)[ \\t]*' + label + '[ \\t]*:?[ \\t]*([^\\n]*)', 'i');
    const from = opts.from || 0;
    const sub = text.slice(from);
    const m = sub.match(re);
    if (!m) return '';
    let v = m[2].trim();
    const start = from + m.index + m[0].length;
    const rest = text.slice(start).split('\n');
    const stop = new RegExp('^[ \\t]*(' + DigikaParser.LABELS.join('|') + ')\\b', 'i');
    let i = 1;
    if (!v) { // nilai di baris berikutnya
      while (i < rest.length && !rest[i].trim()) i++;
      if (i < rest.length && !stop.test(rest[i])) { v = rest[i].trim(); i++; }
    }
    if (opts.multi) {
      let n = 0;
      while (i < rest.length && n < (opts.maxLines || 4)) {
        const ln = rest[i];
        if (!ln.trim() || stop.test(ln)) break;
        v += ' ' + ln.trim(); i++; n++;
      }
    }
    return ParseUtil.clean(v.replace(/^:\s*/, ''));
  },

  section(text, title) {
    const i = text.search(new RegExp(title, 'i'));
    return i < 0 ? -1 : i;
  },

  ada(v) { return /lihat|unduh/i.test(v || ''); },

  /** Ceklis: true bila salah satu baris berlabel tsb berisi "Lihat/Unduh" (bukan "-"). */
  cek(text, label) {
    const re = new RegExp('(^|\\n)[ \\t]*' + label + '[ \\t]*:?[ \\t]*([^\\n]*)', 'gi');
    let m, found = false;
    while ((m = re.exec(text))) { if (/lihat|unduh/i.test(m[2])) found = true; }
    return found;
  },

  parse(pages, jenisHint) {
    const text = (Array.isArray(pages) ? pages.join('\n') : String(pages || '')).replace(/\r/g, '').replace(/[ \t]+\n/g, '\n');
    const jenis = jenisHint || DigikaParser.detectJenis(text);
    const F = {};
    const set = (k, v, status, src) => {
      if (v === '' || v === null || v === undefined || v === '-' || v === '---') return;
      F[k] = { value: v, status: status || 'ok', src: src || '' };
    };
    const V = (label, o) => DigikaParser.val(text, label, o);
    const spby = DigikaParser.section(text, 'Surat Perintah Bayar');
    const sp = spby >= 0 ? { from: spby } : null;
    const res = { jenis, fields: F, ceklis: {}, subTagSaran: '', dkh: [], catatan: [] };
    if (!jenis) { res.catatan.push('Jenis dokumen tidak dikenali.'); return res; }

    // Penerima (SPBy "Kepada")
    if (sp) {
      const kepada = V('Kepada', sp);
      if (kepada) set('penerima', kepada, 'ok', 'SPBy');
      const jm = kepada.match(/\((\d+)\s*Orang\)/i);
      if (jm) set(jenis === 'SKT' ? 'jumlah_anggota' : 'jumlah_pelaksana', Number(jm[1]), 'ok', 'SPBy');
    }
    // Tgl Surat Tugas dari SPBy (SPD/JP)
    const stM = text.match(/Surat Tugas(?:\/Undangan)?\s+Nomor\s*:?\s*([^\s]+)\s+Tanggal\s+(\d{1,2}\s+[A-Za-z]+\s+\d{4})/i);
    const kodeFrom = (lbls) => {
      for (const l of lbls) { const k = ParseUtil.kode(V(l)); if (k) return k; }
      const g = text.match(/\b(\d{4})\s+([A-Z]{3})\s+([A-Z0-9]{3})\s+(\d{3})\s+([A-Z0-9]{1,3})\s+(\d{6})\b/);
      return g ? g.slice(1).join('.') : '';
    };

    if (jenis === 'SPD') {
      const no = V('Nomor SPD') || (text.match(/\b\d{4}-SPD-\d{6}\b/) || [''])[0];
      set('no_register', (no.match(/\d{4}-SPD-\d{6}/) || [no])[0], 'ok', 'Dokumen SPD');
      set('tgl_dokumen', ParseUtil.toISO(V('Tanggal SPD')), 'ok', 'Dokumen SPD');
      let ur = V('Dalam Rangka', { multi: true });
      let urSrc = 'Dalam Rangka';
      if (!ur) { ur = V('Maksud Perjalanan', { multi: true }); urSrc = 'Daftar Nominatif'; }
      set('uraian', ur, 'ok', urSrc);
      let tm = ParseUtil.toISO(V('Tanggal Berangkat')), ts = ParseUtil.toISO(V('Tanggal Pulang'));
      if (!tm) {
        const tp = V('Tanggal Perjalanan').split(/s\.?d\.?/i);
        tm = ParseUtil.toISO(tp[0]); ts = ParseUtil.toISO(tp[1] || tp[0]);
      }
      set('tgl_mulai', tm, 'ok', 'Tanggal Berangkat'); set('tgl_selesai', ts, 'ok', 'Tanggal Pulang');
      set('tempat', V('Provinsi / Kota / Tempat Tujuan') || V('Tempat Tujuan'), 'ok', 'Tempat Tujuan');
      const jp = V('Jumlah Pelaksana SPD').match(/\d+/);
      if (jp && !F.jumlah_pelaksana) set('jumlah_pelaksana', Number(jp[0]), 'ok', 'Dokumen SPD');
      let noSt = V('Nomor Surat Tugas');
      const nt = V('Nomor/Tanggal ST');
      if (!noSt && nt) noSt = nt.split(/\s+\/\s+/)[0];
      set('no_st', noSt, 'ok', 'Nomor Surat Tugas');
      if (stM) set('tgl_st', ParseUtil.toISO(stM[2]), 'ok', 'SPBy');
      else if (nt && nt.split(/\s+\/\s+/)[1]) set('tgl_st', ParseUtil.toISO(nt.split(/\s+\/\s+/)[1]), 'ok', 'Daftar Nominatif');
      set('kode_anggaran', kodeFrom(['Kode Akun', 'Kode Anggaran']), 'ok', 'Kode Akun');
      set('nilai', ParseUtil.money(V('Total Biaya') || V('Jumlah')), 'ok', 'Total Biaya');
      // Dokumen pendukung (PRD US-A1 AC8)
      if (DigikaParser.section(text, 'Dokumen Pendukung') >= 0) {
        const map = { 'File Surat Tugas': 'ST', 'File Tanda Tiba': 'LT', 'File Laporan Pelaksanaan Tugas': 'LP', 'File Daftar Hadir': 'DH',
          'File Undangan Kegiatan': 'UD', 'Paparan Materi': 'PP' };
        Object.keys(map).forEach(l => { res.ceklis[map[l]] = DigikaParser.cek(text, l); });
      }
    }

    if (jenis === 'JP') {
      const no = V('Nomor Transaksi') || (text.match(/\b\d{4}-JP-\d{6}\b/) || [''])[0];
      set('no_register', (no.match(/\d{4}-JP-\d{6}/) || [no])[0], 'ok', 'Dokumen JP');
      const tgl = ParseUtil.toISO(V('Tanggal'));
      set('tgl_dokumen', tgl, 'ok', 'Dokumen JP');
      set('uraian', V('Dalam Rangka', { multi: true }), 'ok', 'Dalam Rangka');
      const wi = text.search(/\n\s*Waktu\b/i);
      let dates = [];
      if (wi >= 0) dates = (text.slice(wi, wi + 120).match(/\d{2}\/\d{2}\/\d{4}/g) || []).map(ParseUtil.toISO);
      set('tgl_mulai', dates[0] || tgl, dates[0] ? 'ok' : 'warn', 'Waktu');
      set('tgl_selesai', dates[dates.length - 1] || dates[0] || tgl, dates.length ? 'ok' : 'warn', 'Waktu');
      set('tempat', V('Tempat').replace(/(\([^)]+\))\s*\1$/, '$1'), 'ok', 'Tempat');
      set('no_st', V('Nomor Surat Tugas'), 'ok', 'Nomor Surat Tugas');
      if (stM) set('tgl_st', ParseUtil.toISO(stM[2]), 'ok', 'SPBy');
      const nama = V('Nama');
      if (nama) { set('nama_narasumber', nama, 'ok', 'Nama'); if (!F.penerima) set('penerima', nama, 'ok', 'Nama'); }
      set('kode_anggaran', kodeFrom(['Kode Anggaran', 'Kode Akun']), 'ok', 'Kuitansi/SPTB');
      set('nilai', ParseUtil.money(V('Honorarium Sebelum Pajak')), 'ok', 'Honorarium Sebelum Pajak');
      set('pph21', ParseUtil.money(V('Pajak Penghasilan \\(PPh21\\)')), 'ok', 'PPh21');
      res.ceklis.ST = DigikaParser.cek(text, 'File Surat Tugas');
    }

    if (jenis === 'PLSG') {
      const no = V('Nomor Transaksi') || (text.match(/\b\d{4}-PLSG-\d{6}\b/) || [''])[0];
      set('no_register', (no.match(/\d{4}-PLSG-\d{6}/) || [no])[0], 'ok', 'Dokumen PL');
      const tgl = ParseUtil.toISO(V('Tanggal Pengadaan'));
      set('tgl_dokumen', tgl, 'ok', 'Tanggal Pengadaan'); set('tgl_mulai', tgl, 'ok', 'Tanggal Pengadaan'); set('tgl_selesai', tgl, 'ok', 'Tanggal Pengadaan');
      let ur = V('Uraian', { multi: true });
      ur = ur.replace(/^.*?dalam rangka\s+/i, '');
      set('uraian', ur, 'ok', 'Uraian');
      const inst = V('Instansi/Perusahaan'), nmP = V('Nama Penyedia');
      set('nama_penyedia', inst || nmP, 'ok', 'Instansi/Perusahaan');
      if (!F.penerima && nmP) set('penerima', nmP, 'ok', 'Nama Penyedia');
      const k = kodeFrom(['Kode Anggaran']);
      if (k) set('kode_anggaran', k, 'ok', 'Kode Anggaran');
      else res.catatan.push('Kode anggaran di Digika kosong ("-"), wajib diisi manual.');
      set('nilai', ParseUtil.money(V('Nilai Pengadaan')), 'ok', 'Nilai Pengadaan');
      [['PPN', 'ppn'], ['PPh22', 'pph22'], ['PPh23', 'pph23'], ['PPh4 Ayat 2', 'pph4_2']].forEach(([l, f]) => {
        const v = ParseUtil.money(V(l));
        if (v !== null) set(f, v, 'ok', l);
      });
      const kw = text.match(/Kuitansi\/Bukti Pembelian\s*:?\s*Nomor\s+([^\s]+)/i);
      if (kw) set('no_kuitansi', kw[1], 'ok', 'SPBy');
      const kq = DigikaParser.section(text, 'Kuitansi Pengadaan');
      if (kq >= 0) set('tgl_kuitansi', ParseUtil.toISO(V('Tanggal', { from: kq })), 'ok', 'Kuitansi');
      res.ceklis.PG = DigikaParser.cek(text, 'Dokumen Pengadaan');
      // DKH → saran sub-tag (AC9)
      const dk = DigikaParser.section(text, 'Daftar Kuantitas dan Harga');
      if (dk >= 0) {
        text.slice(dk).split('\n').forEach(ln => {
          const m = ln.trim().match(/^(\d+)\s+(.+?)\s+(\d+(?:[.,]\d+)?)\s+([A-Za-z\/]+)\s+([\d.,]+)\s+([\d.,]+)$/);
          if (m) res.dkh.push({ nama: m[2], volume: Number(m[3].replace(',', '.')), satuan: m[4], harga: ParseUtil.money(m[5]), total: ParseUtil.money(m[6]) });
        });
      }
      const names = res.dkh.map(d => d.nama.toLowerCase()).join(' | ') + ' | ' + (F.uraian ? F.uraian.value.toLowerCase() : '');
      const ksm = /nasi|makan|katering|catering|prasmanan|lunch|dinner|konsumsi/.test(names);
      const kdp = /snack|kudapan|kue|coffee ?break|rehat/.test(names);
      if (ksm && kdp && res.dkh.length) { res.subTagSaran = ''; res.catatan.push('Rincian DKH campuran (makan & kudapan): pilih sub-tag KSM atau KDP.'); }
      else if (ksm) res.subTagSaran = 'KSM';
      else if (kdp) res.subTagSaran = 'KDP';
      else res.subTagSaran = 'PL_LAIN';
    }

    if (jenis === 'SKT') {
      const noSk = V('Nomor Surat Keputusan');
      set('no_sk', noSk, 'ok', 'Nomor Surat Keputusan');
      set('tgl_sk', ParseUtil.toISO(V('Tanggal Surat Keputusan')), 'ok', 'Tanggal Surat Keputusan');
      const usk = V('Uraian Surat Keputusan', { multi: true });
      set('uraian_sk', usk, 'ok', 'Uraian Surat Keputusan');
      const ring = (usk.match(/\btentang\s+(.+)$/i) || [null, usk])[1];
      set('uraian_sk_ringkas', ParseUtil.clean(ring), 'ok', 'teks setelah "tentang"');
      set('uraian', ParseUtil.clean(ring), 'ok', 'Uraian SK (ringkas)');
      const tr = ParseUtil.toISO(V('Tanggal Realisasi'));
      set('tgl_realisasi', tr, 'ok', 'Tanggal Realisasi'); set('tgl_mulai', tr, 'ok', 'Tanggal Realisasi'); set('tgl_selesai', tr, 'ok', 'Tanggal Realisasi');
      const bl = ParseUtil.bulanIdx(V('Bulan Pembayaran'));
      if (bl >= 0) {
        set('bulan_pembayaran', bl + 1, 'ok', 'Bulan Pembayaran');
        if (tr) {
          const ry = Number(tr.slice(0, 4)), rm = Number(tr.slice(5, 7));
          set('tahun_pembayaran', bl + 1 > rm ? ry - 1 : ry, 'ok', 'otomatis');
        }
      }
      const ja = V('Jumlah Anggota').match(/\d+/);
      if (ja) set('jumlah_anggota', Number(ja[0]), 'ok', 'Jumlah Anggota');
      set('nilai', ParseUtil.money(V('Jumlah Honorarium')), 'ok', 'Jumlah Honorarium');
      set('pph21', ParseUtil.money(V('Jumlah PPh')), 'ok', 'Jumlah PPh');
      set('kode_anggaran', kodeFrom(['Kode Akun', 'Kode Anggaran']), 'ok', 'Kode Akun');
      if (noSk && bl >= 0) {
        const short = noSk.replace(/\s*tahun\s*/i, '/').replace(/\s+/g, '');
        set('no_register', 'SKT-' + short + '-' + String(bl + 1).padStart(2, '0'), 'warn', 'dibentuk otomatis');
      }
      res.ceklis.LP = DigikaParser.cek(text, 'File Laporan Pelaksanaan Tugas');
    }
    if ((jenis === 'SPD' || jenis === 'JP') && !F.tgl_st) res.catatan.push('Tanggal Surat Tugas tidak ditemukan — isi manual atau unggah halaman SPBy/Daftar Nominatif.');
    return res;
  },

  /** Gabungkan hasil beberapa berkas (PRD US-A1 AC3). */
  merge(results) {
    const out = { jenis: '', fields: {}, conflicts: {}, ceklis: {}, subTagSaran: '', dkh: [], catatan: [] };
    results.forEach(r => {
      if (!out.jenis && r.jenis) out.jenis = r.jenis;
      Object.keys(r.fields).forEach(k => {
        const f = r.fields[k];
        if (!out.fields[k]) out.fields[k] = Object.assign({}, f);
        else if (String(out.fields[k].value) !== String(f.value)) {
          out.conflicts[k] = out.conflicts[k] || [out.fields[k]];
          if (!out.conflicts[k].some(x => String(x.value) === String(f.value))) out.conflicts[k].push(f);
        }
      });
      Object.keys(r.ceklis).forEach(d => { out.ceklis[d] = out.ceklis[d] || r.ceklis[d]; });
      if (!out.subTagSaran && r.subTagSaran) out.subTagSaran = r.subTagSaran;
      out.dkh = out.dkh.concat(r.dkh || []);
      r.catatan.forEach(c => { if (out.catatan.indexOf(c) < 0) out.catatan.push(c); });
    });
    if (out.fields.tgl_st) out.catatan = out.catatan.filter(c => !/Tanggal Surat Tugas/.test(c));
    return out;
  }
};

/** Ekstraksi teks PDF dengan pdf.js (urutan stream, baris per hasEOL). */
async function pdfToPages(pdfjsLib, data) {
  const doc = await pdfjsLib.getDocument({ data, isEvalSupported: false }).promise;
  const pages = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const tc = await (await doc.getPage(p)).getTextContent();
    let s = '';
    tc.items.forEach(it => { s += it.str + (it.hasEOL ? '\n' : ' '); });
    pages.push(s.replace(/[ \t]+/g, ' '));
  }
  return { pages, doc };
}

/**
 * Parser GLP039 "Laporan Realisasi SP2D" (format baru & lama).
 * Kolom nilai dikenali dari header & sel gabungan, dengan verifikasi Sisa = Pagu − Lock − Realisasi.
 */
const Glp039Parser = {
  parse(XLSX, wb) {
    const ws = wb.Sheets[wb.SheetNames[0]];
    const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });
    const merges = ws['!merges'] || [];
    const out = { periode: '', format: '', rows: [], total: null, warnings: [], levels: {} };
    for (let i = 0; i < Math.min(8, aoa.length); i++) {
      const t = aoa[i].join(' ');
      const m = t.match(/Periode\s+([A-Za-z]+\s+\d{4})/i);
      if (m) { out.periode = m[1]; break; }
    }
    let hr = -1;
    for (let i = 0; i < Math.min(30, aoa.length); i++) {
      const cells = aoa[i].map(v => String(v).trim());
      if (cells.some(v => /^Uraian$/i.test(v)) && cells.some(v => /Pagu/i.test(v))) { hr = i; break; }
    }
    if (hr < 0) throw new Error('Header GLP039 (Uraian / Pagu) tidak ditemukan. Pastikan berkas adalah Laporan Realisasi SP2D (GLP039).');
    const head = aoa[hr].map(v => String(v).trim()), sub = (aoa[hr + 1] || []).map(v => String(v).trim());
    out.format = sub.concat(head).some(v => /Periode Ini/i.test(v)) ? 'lama' : 'baru';
    const span = (r, c) => {
      const m = merges.find(x => x.s.r === r && x.s.c <= c && x.e.c >= c);
      return m ? [m.s.c, m.e.c] : [c, c];
    };
    const find = (arr, re, r) => { const c = arr.findIndex(v => re.test(v)); return c < 0 ? null : span(r, c); };
    const bins = {
      pagu: find(head, /^Pagu/i, hr), lock: find(head, /Lock/i, hr), real: find(head, /Realisasi/i, hr),
      pct: find(sub, /^%$/, hr + 1) || find(head, /^%$/, hr), sisa: find(head, /SISA/i, hr),
      lalu: find(sub, /Periode Lalu/i, hr + 1), ini: find(sub, /Periode Ini/i, hr + 1), sd: find(sub, /s\.?d\.?\s*Periode/i, hr + 1)
    };
    const firstVal = bins.pagu ? bins.pagu[0] - 1 : 13;
    const numsOf = (row) => {
      const n = [];
      row.forEach((v, c) => { if (c >= firstVal && typeof v === 'number') n.push({ c, v }); });
      return n;
    };
    const assign = (nums) => {
      const o = { pagu: 0, lock: 0, lalu: 0, ini: 0, real: 0, pct: null, sisa: 0 };
      if (out.format === 'baru' && nums.length === 5) {
        [o.pagu, o.lock, o.real, o.pct, o.sisa] = nums.map(x => x.v);
      } else if (out.format === 'lama' && nums.length === 7) {
        [o.pagu, o.lock, o.lalu, o.ini, o.real, o.pct, o.sisa] = nums.map(x => x.v);
      } else {
        const inB = (b, c) => b && c >= b[0] - 1 && c <= b[1];
        nums.forEach(({ c, v }) => {
          if (inB(bins.sisa, c) || (bins.pct && c > bins.pct[1])) o.sisa = v;
          else if (inB(bins.pct, c)) o.pct = v;
          else if (out.format === 'lama' && inB(bins.ini, c)) o.ini = v;
          else if (out.format === 'lama' && inB(bins.lalu, c)) o.lalu = v;
          else if (bins.real && c >= bins.real[0] - 1) o.real = v;
          else if (bins.pagu && c > bins.pagu[1]) o.lock = v;
          else o.pagu = v;
        });
      }
      return o;
    };
    const ctx = { keg: '', kro: '', ro: '', komp: '', sub: '', u: {} };
    let selisih = 0;
    for (let i = hr + 1; i < aoa.length; i++) {
      const row = aoa[i];
      const strs = [];
      row.forEach((v, c) => { if (typeof v === 'string' && v.trim()) strs.push({ c, v: v.trim() }); });
      if (!strs.length && !row.some(v => typeof v === 'number')) continue;
      const first = strs[0] ? strs[0].v : '';
      if (/^JUMLAH SELURUHNYA/i.test(first)) {
        const a = assign(numsOf(row));
        out.total = { pagu: a.pagu, lock: a.lock, real: a.real, sisa: a.sisa };
        continue;
      }
      if (!first || /^\*|^Uraian$|^Periode|^Hal\s|^Kementerian|^Unit Organisasi|^Satuan Kerja|^LAPORAN/i.test(first)) continue;
      const code = first;
      const uraian = strs[1] ? strs[1].v : '';
      let lvl = '';
      if (/^[A-Z]{2}$/.test(code)) lvl = 'prog';
      else if (/^[A-Z]{2}\.(\d{4})$/.test(code)) { lvl = 'keg'; ctx.keg = code.split('.')[1]; ctx.u.keg = uraian; ctx.kro = ctx.ro = ctx.komp = ctx.sub = ''; }
      else if (/^\d{4}$/.test(code)) { lvl = 'keg'; ctx.keg = code; ctx.u.keg = uraian; }
      else if (/^[A-Z]{3}$/.test(code)) { lvl = 'kro'; ctx.kro = code; ctx.u.kro = uraian; ctx.ro = ctx.komp = ctx.sub = ''; }
      else if (/^[A-Z]{3}\.[A-Z0-9]{3}$/.test(code)) { lvl = 'ro'; ctx.kro = code.split('.')[0]; ctx.ro = code.split('.')[1]; ctx.u.ro = uraian; ctx.komp = ctx.sub = ''; }
      else if (/^\d{3}$/.test(code)) { lvl = 'komp'; ctx.komp = code; ctx.u.komp = uraian; ctx.sub = ''; }
      else if (/^\d{3}\.[0-9A-Z]{1,4}$/.test(code)) { lvl = 'sub'; ctx.komp = code.split('.')[0]; ctx.sub = code.split('.')[1].replace(/^0+(?=[A-Z0-9])/, ''); ctx.u.sub = uraian; }
      else if (/^\d{6}$/.test(code)) lvl = 'akun';
      if (!lvl) continue;
      const a = assign(numsOf(row));
      if (lvl !== 'akun') {
        if (lvl === 'kro' || lvl === 'ro' || lvl === 'komp' || lvl === 'keg') {
          const key = lvl === 'keg' ? ctx.keg : lvl === 'kro' ? ctx.keg + '.' + ctx.kro : lvl === 'ro' ? ctx.keg + '.' + ctx.kro + '.' + ctx.ro : ctx.keg + '.' + ctx.kro + '.' + ctx.ro + '.' + ctx.komp;
          out.levels[key] = { uraian, pagu: a.pagu, real: a.real };
        }
        continue;
      }
      if (!ctx.keg || !ctx.kro || !ctx.ro || !ctx.komp || !ctx.sub) { out.warnings.push('Baris ' + (i + 1) + ': konteks kode tidak lengkap, dilewati.'); continue; }
      if (Math.abs(a.pagu - a.lock - a.real - a.sisa) > 1) selisih++;
      out.rows.push({
        kode: [ctx.keg, ctx.kro, ctx.ro, ctx.komp, ctx.sub, code].join('.'),
        u_keg: ctx.u.keg, u_kro: ctx.u.kro, u_ro: ctx.u.ro, u_komp: ctx.u.komp, u_sub: ctx.u.sub, u_akun: uraian,
        pagu: a.pagu, lock: a.lock, lalu: a.lalu, ini: a.ini, real: a.real, sisa: a.sisa
      });
    }
    if (selisih) out.warnings.push(selisih + ' baris dengan Sisa ≠ Pagu − Lock − Realisasi.');
    const sum = (k) => out.rows.reduce((s, r) => s + (r[k] || 0), 0);
    out.sum = { pagu: sum('pagu'), lock: sum('lock'), real: sum('real'), sisa: sum('sisa') };
    if (out.total && (Math.abs(out.total.pagu - out.sum.pagu) > 1 || Math.abs(out.total.real - out.sum.real) > 1)) {
      out.warnings.push('Total baris akun tidak sama dengan JUMLAH SELURUHNYA.');
    }
    return out;
  }
};

if (typeof module !== 'undefined') module.exports = { DigikaParser, Glp039Parser, ParseUtil, pdfToPages, BULAN_ID };
