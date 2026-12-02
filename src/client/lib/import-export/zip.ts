const SIG_EOCD = 0x06054b50;
const SIG_CDFH = 0x02014b50;
const SIG_LFH = 0x04034b50;

const MAX_EOCD_SEARCH = 65_557;
const DEFAULT_MAX_ENTRY_BYTES = 16 * 1024 * 1024;

export class ZipFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ZipFormatError";
  }
}

export function isZipBytes(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    (bytes[2] === 0x03 || bytes[2] === 0x05) &&
    (bytes[3] === 0x04 || bytes[3] === 0x06)
  );
}

type ZipEntry = {
  name: string;
  flags: number;
  method: number;
  compressedSize: number;
  uncompressedSize: number;
  localHeaderOffset: number;
};

function findEocdOffset(view: DataView, length: number): number {
  const minOffset = Math.max(0, length - MAX_EOCD_SEARCH);
  for (let offset = length - 22; offset >= minOffset; offset -= 1) {
    if (view.getUint32(offset, true) === SIG_EOCD) {
      const commentLen = view.getUint16(offset + 20, true);
      if (offset + 22 + commentLen === length) {
        return offset;
      }
    }
  }
  return -1;
}

function readEntries(bytes: Uint8Array): ZipEntry[] {
  if (bytes.length < 22) {
    throw new ZipFormatError("File ZIP .1pux tidak valid atau rusak.");
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const eocdOffset = findEocdOffset(view, bytes.length);
  if (eocdOffset < 0) {
    throw new ZipFormatError("File ZIP .1pux tidak valid atau rusak.");
  }

  const diskNumber = view.getUint16(eocdOffset + 4, true);
  const cdDisk = view.getUint16(eocdOffset + 6, true);
  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const cdSize = view.getUint32(eocdOffset + 12, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);

  if (
    diskNumber !== 0 ||
    cdDisk !== 0 ||
    totalEntries === 0xffff ||
    cdSize === 0xffffffff ||
    cdOffset === 0xffffffff ||
    cdOffset + cdSize > eocdOffset
  ) {
    throw new ZipFormatError("File ZIP .1pux tidak valid atau rusak.");
  }

  const decoder = new TextDecoder("utf-8", { fatal: false });
  const entries: ZipEntry[] = [];
  let cursor = cdOffset;

  for (let i = 0; i < totalEntries; i += 1) {
    if (cursor + 46 > cdOffset + cdSize) {
      throw new ZipFormatError("File ZIP .1pux tidak valid atau rusak.");
    }
    if (view.getUint32(cursor, true) !== SIG_CDFH) {
      throw new ZipFormatError("File ZIP .1pux tidak valid atau rusak.");
    }

    const flags = view.getUint16(cursor + 8, true);
    const method = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const uncompressedSize = view.getUint32(cursor + 24, true);
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const localHeaderOffset = view.getUint32(cursor + 42, true);

    const nextCursor = cursor + 46 + nameLength + extraLength + commentLength;
    if (nextCursor > cdOffset + cdSize) {
      throw new ZipFormatError("File ZIP .1pux tidak valid atau rusak.");
    }

    const name = decoder.decode(
      bytes.subarray(cursor + 46, cursor + 46 + nameLength),
    );
    entries.push({
      name,
      flags,
      method,
      compressedSize,
      uncompressedSize,
      localHeaderOffset,
    });
    cursor = nextCursor;
  }

  return entries;
}

async function inflateRawBounded(
  compressed: Uint8Array,
  maxBytes: number,
): Promise<Uint8Array> {
  if (typeof DecompressionStream === "undefined") {
    throw new ZipFormatError("Metode kompresi ZIP tidak didukung.");
  }

  const stream = new Blob([compressed as BlobPart])
    .stream()
    .pipeThrough(new DecompressionStream("deflate-raw"));
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      throw new ZipFormatError("Ukuran export.data melebihi batas aman.");
    }
    chunks.push(value);
  }

  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

/**
 * Extracts a single named entry from an unencrypted ZIP archive in memory.
 * Supports method 0 (store) and method 8 (deflate) with bounded inflation.
 */
export async function readZipEntry(
  bytes: Uint8Array,
  entryName: string,
  maxBytes = DEFAULT_MAX_ENTRY_BYTES,
): Promise<Uint8Array | null> {
  const entries = readEntries(bytes);
  const target = entries.find(
    (entry) => entry.name === entryName || entry.name.endsWith(`/${entryName}`),
  );
  if (!target) return null;

  if ((target.flags & 0x0001) !== 0) {
    throw new ZipFormatError("Arsip .1pux terenkripsi tidak didukung.");
  }
  if (target.uncompressedSize > maxBytes) {
    throw new ZipFormatError("Ukuran export.data melebihi batas aman.");
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (target.localHeaderOffset + 30 > bytes.length) {
    throw new ZipFormatError("File ZIP .1pux tidak valid atau rusak.");
  }
  if (view.getUint32(target.localHeaderOffset, true) !== SIG_LFH) {
    throw new ZipFormatError("File ZIP .1pux tidak valid atau rusak.");
  }

  const localNameLen = view.getUint16(target.localHeaderOffset + 26, true);
  const localExtraLen = view.getUint16(target.localHeaderOffset + 28, true);
  const dataStart = target.localHeaderOffset + 30 + localNameLen + localExtraLen;
  const dataEnd = dataStart + target.compressedSize;
  if (dataEnd > bytes.length) {
    throw new ZipFormatError("File ZIP .1pux tidak valid atau rusak.");
  }

  const compressed = bytes.subarray(dataStart, dataEnd);
  if (target.method === 0) {
    if (compressed.byteLength > maxBytes) {
      throw new ZipFormatError("Ukuran export.data melebihi batas aman.");
    }
    return new Uint8Array(compressed);
  }
  if (target.method === 8) {
    return inflateRawBounded(compressed, maxBytes);
  }

  throw new ZipFormatError("Metode kompresi ZIP tidak didukung.");
}
