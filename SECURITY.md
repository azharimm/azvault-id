# Security Policy — AzVault

AzVault is a **local-first, zero-knowledge** password manager. All cryptography
runs in the user's browser; the Cloudflare Worker only serves the static PWA and
landing page. This document explains the threat model, the crypto we rely on, and
how to report a vulnerability.

## Reporting a Vulnerability

Please **do not open a public issue** for security problems. Instead open a
private security advisory on GitHub:

- Repository: <https://github.com/azharimm/azvault-id>
- Security advisories: <https://github.com/azharimm/azvault-id/security/advisories/new>

Include a description, reproduction steps, affected versions, and any proof of
concept. You can expect an initial response within 5 business days.

## Threat Model (MVP v1.0)

**In scope**

- The `.vault` file at rest in the user's own cloud storage.
- The browser/PWA running AzVault on the user's device.
- Integrity of the encrypted payload and its KDF parameters.

**Out of scope (MVP)**

- A fully compromised user device or browser (malware, keyloggers).
- Weak Master Passwords chosen by the user.
- Third-party sync providers reading metadata (file size/name only).

## Cryptographic Design

| Concern | Choice |
| --- | --- |
| Key derivation (KDF) | Argon2id — memory ≥ 64 MB, iterations ≥ 3 |
| Authenticated encryption (AEAD) | XChaCha20-Poly1305 |
| Integrity | AEAD tag over header + payload (AAD binds KDF params) |
| Safe writes | atomic stream (`FileSystemWritableFileStream.createWritable()` → `close()`) or download fallback |
| Memory hygiene | `zeroize()` key material on auto-lock |

The open `.vault` v1 specification lives in [`VAULT_FORMAT.md`](./VAULT_FORMAT.md). The
format stays independently auditable and decryptable with a standalone script.

## Non-Goals (MVP v1.0)

- No server-side accounts, no SaaS, no subscriptions.
- No team/enterprise RBAC or shared org vaults.
- D1, R2, KV, Queue, and Email Routing are **not** used to store vault data.

## Scope of This Repo

- 100% client-side cryptography and vault state.
- The Worker serves static assets, sets strict security headers (CSP,
  `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`), and never
  handles secrets.
