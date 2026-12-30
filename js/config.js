/* ══════════════════════════════════════════════════════════════════════
 * KONFIGURASI FRONTEND — SPJKU DMN versi 3
 * Satu-satunya berkas yang perlu diubah setelah backend Apps Script di-deploy.
 * ══════════════════════════════════════════════════════════════════════ */
window.SPJKU_CONFIG = {
  /**
   * URL Web App Google Apps Script (berakhiran /exec), contoh:
   * 'https://script.google.com/macros/s/AKfycbx..../exec'
   * Dapatkan dari editor Apps Script: Terapkan → Kelola deployment → salin "URL aplikasi web".
   */
  GAS_URL: 'https://script.google.com/macros/s/AKfycbz1bzoUSkz90MCNM6_joyI_ZGocd2WzHl-yqvXtIKGrLSAsen_4BeevSxae15z53DMA/exec',

  /** Batas waktu tunggu satu permintaan ke server (detik). Proses berat (backup, impor) bisa lama. */
  TIMEOUT_DETIK: 300
};
