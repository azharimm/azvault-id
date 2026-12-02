import type { Language } from "./types";

const EXACT_ERROR_EN: Record<string, string> = {
  // Vault storage & provider
  "Izin baca file ditolak.": "File read permission denied.",
  "Izin tulis file ditolak.": "File write permission denied.",
  "Vault belum terbuka.": "Vault is not open.",
  "PIN hanya boleh angka.": "PIN must contain digits only.",
  "Tidak bisa memeriksa file di disk. Penyimpanan dibatalkan agar data tidak tertimpa.":
    "Cannot inspect file on disk. Save aborted to prevent overwriting data.",
  "Konflik sync terdeteksi. Pilih Muat Ulang atau Simpan Salinan Konflik sebelum menyimpan.":
    "Sync conflict detected. Choose Reload or Save Conflict Copy before saving.",
  "Gagal membaca file vault di disk.": "Failed to read vault file on disk.",
  "File terbaru tidak ditemukan di disk.": "Latest file was not found on disk.",
  "Vault sudah terkunci. Buka ulang dengan Master Password.":
    "Vault is locked. Unlock again with your Master Password.",
  "Gagal menyelesaikan konflik sync.": "Failed to resolve sync conflict.",

  // Crypto / vault codec / argon2
  "Panjang kunci tidak valid.": "Invalid key length.",
  "File bukan JSON .vault yang valid.": "File is not valid .vault JSON.",
  "Struktur file .vault tidak valid.": "Invalid .vault file structure.",
  'Magic harus "AZVAULT1".': 'Magic must be "AZVAULT1".',
  "Versi vault tidak didukung.": "Unsupported vault version.",
  "Cipher vault tidak didukung.": "Unsupported vault cipher.",
  "Parameter KDF tidak didukung.": "Unsupported KDF parameters.",
  "Parameter KDF tidak valid.": "Invalid KDF parameters.",
  "Memori KDF di luar batas aman.": "KDF memory is outside safe limits.",
  "Iterasi KDF di luar batas aman.": "KDF iterations are outside safe limits.",
  "Paralelisme KDF di luar batas aman.":
    "KDF parallelism is outside safe limits.",
  "Salt Argon2id terlalu pendek.": "Argon2id salt is too short.",
  "Header vault tidak konsisten (metadata KDF tidak cocok dengan AAD).":
    "Inconsistent vault header (KDF metadata does not match AAD).",
  "AAD vault kosong.": "Vault AAD is empty.",
  "Master Password salah atau file vault rusak.":
    "Incorrect Master Password or corrupted vault file.",
  "Isi vault tidak dapat dibaca.": "Vault contents cannot be read.",
  "Payload vault tidak valid.": "Invalid vault payload.",
  "Versi skema payload tidak didukung.": "Unsupported payload schema version.",
  "Metadata vault tidak valid.": "Invalid vault metadata.",
  "Daftar item vault tidak valid.": "Invalid vault item list.",

  // Importers & mapping descriptions
  "File kosong.": "File is empty.",
  "File JSON Bitwarden tidak dapat di-parse.":
    "Bitwarden JSON file could not be parsed.",
  "Struktur JSON Bitwarden tidak dikenali (array items tidak ditemukan).":
    "Unrecognized Bitwarden JSON structure (items array not found).",
  "File JSON AzVault tidak dapat di-parse.":
    "AzVault JSON file could not be parsed.",
  "Struktur JSON AzVault tidak dikenali.": "Unrecognized AzVault JSON structure.",
  "Format file tidak dikenali. Pilih sumber import secara manual.":
    "Unrecognized file format. Choose an import source manually.",
  "File ZIP .1pux tidak valid atau rusak.":
    "Invalid or corrupted .1pux ZIP file.",
  "Arsip .1pux terenkripsi tidak didukung.":
    "Encrypted .1pux archives are not supported.",
  "Metode kompresi ZIP tidak didukung.": "Unsupported ZIP compression method.",
  "File export.data tidak ditemukan dalam arsip .1pux.":
    "export.data was not found inside the .1pux archive.",
  "Ukuran export.data melebihi batas aman.":
    "export.data size exceeds the safe limit.",
  "File JSON export.data dalam .1pux tidak dapat di-parse.":
    "Could not parse export.data JSON inside .1pux.",
  "Struktur export.data 1Password tidak dikenali.":
    "Unrecognized 1Password export.data structure.",
  "Sumber yang dipilih tidak mendukung format .1pux (pilih 1Password).":
    "The selected source does not support .1pux format (choose 1Password).",
  "CSV tidak memiliki baris header yang valid.":
    "CSV does not have a valid header row.",
  "Sumber import tidak didukung.": "Unsupported import source.",
  "Tidak ada item yang dapat diimpor. Periksa format kolom file.":
    "No importable items found. Check the file's column format.",
  "Catatan, kartu, dan identitas menjadi Secure Note.":
    "Notes, cards, and identities become Secure Notes.",
  "Tipe catatan menjadi Secure Note.": "Note types become Secure Notes.",
};

/**
 * Maps Indonesian error/warning strings produced by core crypto/storage/importer
 * helpers to English when `language === "en"`, leaving core modules untouched.
 */
export function localizeMessage(message: string, language: Language): string {
  if (language === "id") return message;

  const direct = EXACT_ERROR_EN[message];
  if (direct) return direct;

  const pinRange = /^PIN harus (\d+)[–-](\d+) digit\.$/.exec(message);
  if (pinRange) {
    return `PIN must be ${pinRange[1]}–${pinRange[2]} digits.`;
  }

  const fieldInvalid = /^Field "([^"]+)" tidak valid\.$/.exec(message);
  if (fieldInvalid) return `Field "${fieldInvalid[1]}" is invalid.`;

  const fieldB64 = /^Field "([^"]+)" bukan base64 yang valid\.$/.exec(message);
  if (fieldB64) return `Field "${fieldB64[1]}" is not valid base64.`;

  const fieldLen = /^Field "([^"]+)" panjangnya tidak sesuai\.$/.exec(message);
  if (fieldLen) return `Field "${fieldLen[1]}" has an unexpected length.`;

  const csvOnly = /^(.+) hanya mendukung file CSV\.$/.exec(message);
  if (csvOnly) return `${csvOnly[1]} only supports CSV files.`;

  const cardWarn = /^Kartu "(.+)" diimpor sebagai Secure Note\.$/.exec(message);
  if (cardWarn) return `Card "${cardWarn[1]}" imported as a Secure Note.`;

  const idWarn = /^Identitas "(.+)" diimpor sebagai Secure Note\.$/.exec(
    message,
  );
  if (idWarn) return `Identity "${idWarn[1]}" imported as a Secure Note.`;

  const unknownWarn =
    /^Item "(.+)" memiliki tipe Bitwarden tak dikenal\.$/.exec(message);
  if (unknownWarn) {
    return `Item "${unknownWarn[1]}" has an unknown Bitwarden type.`;
  }

  const genericWarn = /^"(.+)" \((.+)\) diimpor sebagai Secure Note\.$/.exec(
    message,
  );
  if (genericWarn) {
    return `"${genericWarn[1]}" (${genericWarn[2]}) imported as a Secure Note.`;
  }

  return message;
}
