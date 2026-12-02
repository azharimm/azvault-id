# AzVault (`azvault-id`)

**Brankas sandi lokal yang open-source, local-first, dan zero-knowledge.**
Semua enkripsi berjalan di browser kamu; data tersimpan sebagai satu file
`.vault` terenkripsi yang bisa kamu letakkan di cloud pribadi (iCloud Drive,
Google Drive, Dropbox, OneDrive, atau Syncthing). Tanpa akun, tanpa server
penyimpan rahasia, tanpa langganan.

- **License:** MIT
- **Platform:** Web App / PWA (offline-capable, responsif desktop & mobile)
- **Status:** Phase 1 selesai (fondasi repo, stack, landing & PWA shell)

## Tech Stack

| Layer | Choice |
| --- | --- |
| Runtime & tooling | **Bun** |
| Frontend | **TanStack Router** + React + TypeScript + Vite |
| Styling | **Tailwind CSS v4** + **shadcn/ui** + **Lucide Icons** |
| Edge server | **Hono** on **Cloudflare Workers** (static PWA + security headers) |
| Crypto (Phase 2) | `hash-wasm` (Argon2id) + `@noble/ciphers` (XChaCha20-Poly1305) |

> Guardrail: the Worker only serves static assets. **D1, R2, KV, Queue, and
> Email Routing are not used** to store vault data, keeping the app
> zero-knowledge and non-SaaS.

## Getting Started

```bash
bun install
bun run dev
```

- `/` — landing page
- `/vault` — PWA shell (unlock/create flow lands in Phase 2)

## Scripts

| Script | Description |
| --- | --- |
| `bun run dev` | Vite dev server (SPA + HMR) |
| `bun run build` | Build the PWA into `dist/client` |
| `bun run preview` | Build then run the Worker locally via Wrangler |
| `bun run typecheck` | `tsc --noEmit` |
| `bun test` | Bun test suite |
| `bun run deploy` | Build and deploy to Cloudflare Workers |

## Project Structure

```text
azvault-id/
├── index.html                 # Vite SPA entry
├── wrangler.jsonc             # Cloudflare Workers + static assets config
├── src/
│   ├── server/index.ts        # Hono: security headers + SPA fallback
│   └── client/
│       ├── main.tsx           # Router + theme + service-worker register
│       ├── router.tsx         # TanStack Router instance
│       ├── routes/            # __root, / (landing), /vault (app shell)
│       ├── components/        # brand, theme-toggle, ui/ (shadcn/ui), footer
│       ├── hooks/             # use-theme
│       ├── lib/               # utils (cn), theme
│       └── styles/app.css     # Tailwind v4 + AzVault design tokens
├── public/
│   ├── manifest.webmanifest   # PWA manifest (start_url: /vault)
│   ├── sw.js                  # Offline app-shell service worker
│   └── icons/                 # azvault-logo.svg, maskable + PNG/ICO favicons
├── tests/smoke.test.ts
├── SECURITY.md
└── LICENSE
```

## Design Tokens

The UI follows the **"Precision Brass & Slate Ledger"** spec:

- `paper` `#F8F7F4` (light canvas) / `vault` `#0D0F12` (dark canvas)
- `brand` emerald `#0F766E` (primary) / `brass` amber `#D97706` (signature accent)
- Fonts: **Plus Jakarta Sans** (UI) + **JetBrains Mono** (secrets, `tabular-nums`)

## Roadmap

- [x] **Phase 1** — Repo, stack, landing page & PWA shell
- [ ] **Phase 2** — Core crypto, `.vault` format & auth flow
- [ ] **Phase 3** — Workspace, CRUD 3 item types & search < 100ms
- [ ] **Phase 4** — Generator, built-in TOTP (2FA) & quick unlock
- [ ] **Phase 5** — Import/export & sync-conflict detection
- [ ] **Phase 6** — Security hardening, QA & v1.0 release

Full plan: [`DEV_PLAN_AzVault.md`](https://github.com/azharimm/azvault-id).

## Security

See [`SECURITY.md`](./SECURITY.md). Please report vulnerabilities privately via
GitHub security advisories.

## License

MIT — see [`LICENSE`](./LICENSE).
