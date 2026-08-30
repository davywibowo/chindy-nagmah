import { randomInt } from "crypto";

/**
 * Common, everyday, neutral Indonesian words — exactly 4 letters each,
 * verified programmatically (not by eye — length mistakes are easy to
 * make, e.g. "sejahtera" looks like it could be 8 letters but is actually
 * 9). No names of people or places, nothing sensitive.
 */
const WORDS = [
  "adik", "akar", "anak", "atas", "awan", "ayah", "ayam", "bahu", "baik", "baja",
  "bank", "baru", "batu", "besi", "bibi", "biru", "buku", "cucu", "dada", "daun",
  "emas", "enam", "gigi", "hari", "haus", "hulu", "huma", "ikan", "jari", "jati",
  "jauh", "kaca", "kain", "kaki", "kaya", "kayu", "keju", "kiri", "kuat", "kuda",
  "kupu", "laci", "lama", "lima", "main", "malu", "mata", "meja", "nasi", "pagi",
  "peta", "rapi", "rawa", "roti", "sapi", "satu", "siku", "sore", "susu", "tiga",
  "toko", "topi", "ular", "ungu",
];

/**
 * Temporary password for bulk-imported employees: a readable 4-letter
 * Indonesian word + a random 4-digit number, e.g. "buku4821" — always
 * exactly 8 characters. With 64 words × 10,000 possible number suffixes
 * (640,000 combinations), the chance of two employees in the same import
 * getting the same password is effectively zero even for a large batch;
 * services/import.ts additionally checks generated passwords against the
 * ones already assigned within the same import job and retries on the
 * rare collision, so it's a guarantee rather than just very likely.
 * Uses `crypto.randomInt`, not `Math.random()` — this is a real
 * credential, not a UI id, so it needs to come from a CSPRNG.
 */
export function generateTemporaryPassword(): string {
  const word = WORDS[randomInt(WORDS.length)];
  const number = randomInt(0, 10000).toString().padStart(4, "0");
  return `${word}${number}`;
}
