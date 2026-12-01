import { deriveKeyRaw } from "./argon2-core";
import type { KdfCore } from "./types";

/* Dedicated Web Worker entry: Argon2id runs off the main thread. */

type Request = {
  id: number;
  password: string;
  salt: ArrayBuffer;
  params: KdfCore;
};

type SuccessResponse = { id: number; ok: true; key: ArrayBuffer };
type ErrorResponse = { id: number; ok: false; error: string };
type Response = SuccessResponse | ErrorResponse;

type WorkerScope = {
  onmessage: ((event: MessageEvent<Request>) => void) | null;
  postMessage: (message: Response, transfer?: Transferable[]) => void;
};

const scope = self as unknown as WorkerScope;

scope.onmessage = async (event: MessageEvent<Request>) => {
  const { id, password, salt, params } = event.data;
  try {
    const key = await deriveKeyRaw(password, new Uint8Array(salt), params);
    const buffer = key.buffer.slice(
      key.byteOffset,
      key.byteOffset + key.byteLength,
    ) as ArrayBuffer;
    const response: SuccessResponse = { id, ok: true, key: buffer };
    scope.postMessage(response, [buffer]);
  } catch (error) {
    const response: ErrorResponse = {
      id,
      ok: false,
      error: error instanceof Error ? error.message : "KDF gagal.",
    };
    scope.postMessage(response);
  }
};