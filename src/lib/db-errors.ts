interface PgErrorLike {
  code?: string;
  cause?: { code?: string };
  message?: string;
}

/**
 * Mengubah error database PostgreSQL menjadi pesan Bahasa Indonesia yang jelas
 * untuk ditampilkan ke pengguna.
 */
export function getFriendlyDbErrorMessage(
  error: unknown,
  fallback = "Terjadi kesalahan saat memproses data di database."
): string {
  if (!error || typeof error !== "object") return fallback;

  const pgErr = error as PgErrorLike;
  const code = pgErr.code ?? pgErr.cause?.code;
  const message = pgErr.message ?? "";

  if (message.includes("DATABASE_URL belum diatur")) {
    return message;
  }

  switch (code) {
    case "23505":
      return "Data dengan nama tersebut sudah ada. Gunakan nama lain yang berbeda.";
    case "23503":
      return "Data tidak bisa dihapus karena masih dipakai oleh resep lain. Hapus dari resep terlebih dahulu.";
    case "23514":
      return "Nilai yang dimasukkan tidak memenuhi batas validasi (pastikan angka > 0 dan persentase sesuai).";
    case "22P02":
      return "Format data atau ID yang dikirim tidak valid.";
    case "28P01":
      return "Autentikasi ke database gagal. Periksa username/password di DATABASE_URL.";
    case "3D000":
      return "Database tidak ditemukan. Periksa nama database di DATABASE_URL.";
    case "42P01":
      return "Tabel database belum tersedia. Jalankan perintah: npm run db:push";
    case "ECONNREFUSED":
    case "ENOTFOUND":
    case "ETIMEDOUT":
      return "Tidak dapat terhubung ke server PostgreSQL. Pastikan database aktif dan DATABASE_URL benar.";
    default:
      if (
        message.includes("ECONNREFUSED") ||
        message.includes("connect") ||
        message.includes("ENOTFOUND")
      ) {
        return "Tidak dapat terhubung ke server PostgreSQL. Pastikan database aktif dan DATABASE_URL benar.";
      }
      return fallback;
  }
}
