# `.vault` File Format — v1

AzVault stores **one encrypted file** per vault. The format is open, versioned,
and documented so anyone can audit it or decrypt their own file with an
independent script. There is no server and no account.

- **Container:** UTF-8 JSON (human-inspectable header, base64 binary fields)
- **Magic:** `AZVAULT1`
- **Version:** `1`
- **Cipher:** XChaCha20-Poly1305 (AEAD)
- **KDF:** Argon2id
- **Plaintext:** never written to disk; only the encrypted payload exists

> Example values below are illustrative. They are not a real vault.

---

## 1. Top-level document

```json
{
  "magic": "AZVAULT1",
  "version": 1,
  "kdf": {
    "alg": "argon2id",
    "memoryKiB": 65536,
    "iterations": 3,
    "parallelism": 1,
    "saltBase64": "<base64, >= 16 random bytes>"
  },
  "cipher": "xchacha20-poly1305",
  "nonceBase64": "<base64, exactly 24 bytes>",
  "aad": "<base64 of the canonical header JSON>",
  "ciphertextBase64": "<base64 ciphertext + 16-byte Poly1305 tag>"
}
```

| Field | Type | Meaning |
| --- | --- | --- |
| `magic` | string | Always `"AZVAULT1"`. |
| `version` | number | Format version. Currently `1`. |
| `kdf` | object | Argon2id parameters and random salt. |
| `cipher` | string | Always `"xchacha20-poly1305"`. |
| `nonceBase64` | string | 24-byte random XChaCha20 nonce, fresh per save. |
| `aad` | string | Base64 of the canonical header JSON (see §2). |
| `ciphertextBase64` | string | Encrypted payload (includes the AEAD tag). |

### KDF bounds enforced by AzVault v1

| Parameter | Minimum | Maximum |
| --- | --- | --- |
| `memoryKiB` | `65536` (64 MiB) | `1048576` (1 GiB) |
| `iterations` | `3` | `20` |
| `parallelism` | `1` | `4` |
| salt length | `16` bytes | — |
| derived key | `32` bytes | `32` bytes |

A reader **must reject** parameters outside these bounds (defends against
downgrade and memory-exhaustion attacks).

---

## 2. Canonical header AAD

The AEAD authenticates the KDF metadata so an attacker cannot silently weaken
the parameters. The AAD is the UTF-8 encoding of this JSON object, with keys in
**exactly this order** and no whitespace:

```json
{"magic":"AZVAULT1","version":1,"kdf":{"alg":"argon2id","memoryKiB":65536,"iterations":3,"parallelism":1,"saltBase64":"<salt>"},"cipher":"xchacha20-poly1305"}
```

`aad` = `base64( UTF-8( that string ) )`.

On open:

1. Rebuild the canonical string from the parsed header (same field order).
2. Compare it with the stored `aad`; reject on mismatch.
3. Use the rebuilt bytes as the AEAD additional data.

Because the tag was produced over the original header, changing any KDF field
(even while forging a matching `aad`) makes decryption fail.

---

## 3. Encrypted payload (before encryption)

The ciphertext decrypts to UTF-8 JSON:

```json
{
  "schemaVersion": 1,
  "vaultMeta": {
    "name": "pribadi",
    "createdAt": "2026-12-01T00:00:00.000Z",
    "updatedAt": "2026-12-01T00:00:00.000Z"
  },
  "items": []
}
```

### Item types

All items share `id`, `title`, `tags`, `favorite`, `createdAt`, `updatedAt`.

| `type` | Extra fields |
| --- | --- |
| `login` | `url?`, `username?`, `password`, `totpSecret?`, `notes?` |
| `api_secret` | `service?`, `environment?` (`prod`/`staging`/`dev`), `pairs: {key,value}[]`, `notes?` |
| `secure_note` | `content` |

---

## 4. Write pipeline

1. Generate a random 16-byte salt and a random 24-byte nonce.
2. Derive a 32-byte key with Argon2id (defaults: 64 MiB, 3 iterations, 1 lane).
3. Serialize the payload to JSON, encrypt with XChaCha20-Poly1305 using the
   canonical header as AAD.
4. Base64-encode `salt`, `nonce`, `aad`, and `ciphertext` into the JSON document.
5. Save atomically: write to a temporary stream, then `close()` (File System
   Access API `createWritable()`), or download the file in fallback mode.
6. Zeroize the derived key and plaintext buffers.

Re-saving keeps the same salt/key and generates a **fresh nonce**.

---

## 5. Independent decryption (pseudo-code)

```ts
const doc = JSON.parse(fileText);
// 1. validate magic/version/cipher and KDF bounds
// 2. derive:
const key = argon2id({
  password, salt: base64(doc.kdf.saltBase64),
  memorySize: doc.kdf.memoryKiB, iterations: doc.kdf.iterations,
  parallelism: doc.kdf.parallelism, hashLength: 32, outputType: "binary",
});
// 3. rebuild the canonical header string (exact key order) and use it as AAD
const aad = utf8(canonicalHeader(doc));
const plaintext = xchacha20poly1305(
  key, base64(doc.nonceBase64), aad,
).decrypt(base64(doc.ciphertextBase64));
const payload = JSON.parse(utf8Decode(plaintext));
```

Any authentication failure means the password is wrong **or** the file was
modified. AzVault intentionally reports a single generic error.

---

## 6. Security notes

- The derived key and decrypted payload exist only in memory and are zeroized on
  lock (idle auto-lock, `Ctrl/Cmd + L`, or closing the page).
- The password itself is never stored, hashed to disk, or transmitted.
- Losing the Master Password means the vault cannot be recovered.
- The JSON header is public metadata (KDF parameters, salt, nonce, sizes). It
  contains no secrets.