# AzVault (`Azvault.id`)

Password manager **open-source, local-first, dan zero-knowledge** yang
berjalan 100% di browser. Data terenkripsi disimpan dalam satu file `.vault`
milik kamu sendiri — tanpa akun, tanpa database server, tanpa langganan.

- **Status:** **v1.0.0 — Rilis Produksi**
- **Live preview (`workers.dev`):** <https://azvault-id.azhari-marzan.workers.dev> *(custom domain `azvault.id` siap ditautkan setelah zona DNS ditambahkan ke Cloudflare)*
- **Lisensi:** MIT

---

## Fitur Utama

- **Arsitektur Zero-Knowledge:** Seluruh kriptografi (`Argon2id` WebAssembly + `XChaCha20-Poly1305` AEAD) berjalan lokal di perangkat pengguna. Master Password, kunci turunan, dan plaintext tidak pernah menyentuh jaringan maupun disk tidak terenkripsi.
- **Satu File `.vault` Portabel:** Format JSON + base64 terdokumentasi ([`VAULT_FORMAT.md`](./VAULT_FORMAT.md)) dengan verifikasi header kanonis via AAD, kompatibel disimpan di iCloud Drive, Google Drive, OneDrive, Syncthing, atau USB.
- **Penyimpanan Adaptif Desktop & Mobile:**
  - **Desktop (Chrome / Edge):** File System Access API untuk baca/tulis langsung, penulisan atomik, status **Buka vault terakhir**, dan izin tulis proaktif.
  - **Safari / Firefox / Android Chrome:** Mode unggah/unduh standar dengan bantuan khusus Google Drive Android dan cadangan terenkripsi di IndexedDB.
- **Tiga Tipe Item & Manajemen Lengkap:**
  - **Login & 2FA:** username/email, password, URL, catatan, dan generator kode **TOTP** (RFC 6238 SHA-1/SHA-256/SHA-512) lokal.
  - **API Key / Env:** nama layanan, environment (`prod` / `staging` / `dev`), daftar pasangan key-value, dan salin cepat format `.env`.
  - **Secure Note:** catatan bebas terenkripsi.
  - **Organisasi & Akses Cepat:** favorit, tag, pencarian instan, serta *command palette* (`Ctrl/Cmd + K`) dengan *quick copy*.
- **Proteksi Sesi:**
  - *Auto-lock* terkonfigurasi (1–30 menit) dengan **Quick Unlock PIN** yang hanya hidup di memori sesi.
  - Clipboard *auto-clear* (default 30 detik) dan *exponential backoff* saat Master Password salah.
  - **Deteksi Konflik Sync:** membandingkan *checksum* SHA-256 file di disk sebelum menulis untuk mencegah penimpaan data lintas perangkat (*Muat Ulang* atau *Simpan Salinan Konflik*).
- **Generator Sandi Lokal:** password acak dan *passphrase* berbasis *wordlist* lokal EFF (1296 kata) tanpa panggilan eksternal.
- **Migrasi & Ekspor In-Memory:**
  - Impor dari **Bitwarden** (`.json` / `.csv`), **1Password** (`.csv` / `.1pux` ZIP), **Chrome / Edge** (`.csv`), **Firefox** (`.csv`), serta *round-trip* **AzVault** (`.json` / `.csv`).
  - Ekspor backup terenkripsi `.vault` dan ekspor plaintext dengan peringatan keamanan eksplisit.
- **Dwibahasa, Tema, & PWA Offline:** dukungan penuh bahasa **Indonesia (`ID`) & Inggris (`EN`)**, *Light/Dark mode* (*Ink Blue & Copper*: `#F7F8FA` / `#0B1220`, primer `#1D4ED8` / `#60A5FA`, aksen `#C2693A`), serta *service worker* untuk shell aplikasi offline.

---

## Struktur Proyek

```text
azvault-id/
├── .github/workflows/ci.yml   # GitHub Actions (typecheck, test, build)
├── index.html                 # Entry HTML (viewport-fit, theme-color, font)
├── package.json
├── vite.config.ts             # Vite + TanStack Router + precache SW plugin
├── wrangler.jsonc             # Konfigurasi Cloudflare Worker + Static Assets
├── SECURITY.md                # Threat model, audit storage & CSP
├── VAULT_FORMAT.md            # Spesifikasi format file .vault v1
├── public/
│   ├── manifest.webmanifest   # PWA manifest (start_url: /vault)
│   ├── sw.js                  # Service worker (network-first navigate, asset precache)
│   └── icons/                 # Ikon SVG, PNG, Apple Touch Icon, & maskable icons
├── src/
│   ├── client/
│   │   ├── routes/            # __root.tsx, index.tsx (landing), vault.tsx (unlock/create/workspace)
│   │   ├── components/        # brand, theme/language toggle, UI & komponen workspace
│   │   ├── hooks/             # use-theme.ts
│   │   ├── lib/
│   │   │   ├── crypto/        # Argon2id (worker & core), bytes/zeroize, vault-codec.ts
│   │   │   ├── i18n/          # Kamus ID/EN, lokalisi error & provider
│   │   │   ├── import-export/ # CSV, ZIP (.1pux), importers.ts, exporters.ts
│   │   │   ├── security/      # Generator sandi, TOTP, cooldown, strength, EFF wordlist
│   │   │   ├── storage/       # File System Access API, IndexedDB, sync conflict guard
│   │   │   └── vault/         # VaultProvider, item helpers, clipboard auto-clear
│   │   └── styles/app.css     # Tailwind v4 design tokens (Light & Dark Ink Blue + Copper)
│   └── server/index.ts        # Cloudflare Worker: /healthz, security headers, SPA fallback
└── tests/                     # Unit & integration tests (Bun test runner)
```

---

## Pengembangan Lokal & Verifikasi

```bash
bun install
bun run dev        # Menjalankan Vite dev server + Cloudflare Worker lokal
bun run typecheck  # Pemeriksaan TypeScript ketat (tsc --noEmit)
bun test           # Menjalankan seluruh suite unit & integration test
bun run build      # Build produksi ke dist/client + injeksi precache sw.js
bun run deploy     # Build + deploy ke Cloudflare Workers (butuh auth Wrangler)
```

---

## Roadmap Rilis

- [x] **Phase 1:** Scaffold proyek, Cloudflare Worker security headers, desain sistem, landing page, & `.vault` crypto core + test.
- [x] **Phase 2:** UI workspace vault, CRUD item, pencarian & `Cmd/Ctrl + K`, copy-to-clipboard + auto-clear 30 detik, auto-lock, & Quick Unlock PIN.
- [x] **Phase 3:** Password & passphrase generator (EFF wordlist), kekuatan sandi, serta generator kode 2FA TOTP (RFC 6238).
- [x] **Phase 4:** File System Access API (re-open last vault & izin tulis), fallback browser + IndexedDB, deteksi konflik sync SHA-256.
- [x] **Phase 5:** Migrasi & import/export (Bitwarden JSON/CSV, 1Password CSV & `.1pux`, Chrome/Edge/Firefox CSV, backup `.vault`, & plaintext consent).
- [x] **Phase 6:** Audit kebocoran secret, PWA offline precache + UX Android/iOS, bilingual ID/EN, GitHub Actions CI, dokumentasi final, & rilis `v1.0.0`.

---

## Dokumentasi Keamanan & Format

- [`SECURITY.md`](./SECURITY.md) — *threat model*, batas enkripsi, jaminan *zero-knowledge*, dan kebijakan header HTTP/CSP.
- [`VAULT_FORMAT.md`](./VAULT_FORMAT.md) — spesifikasi biner/JSON `.vault` v1 agar siapa saja dapat mengaudit atau mendekripsi vault miliknya secara independen.
