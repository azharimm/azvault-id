import type { KdfCore } from "./types";

type WorkerResponse =
  | { id: number; ok: true; key: ArrayBuffer }
  | { id: number; ok: false; error: string };

let requestCounter = 0;

/**
 * Runs Argon2id inside a module Web Worker so the UI never freezes during the
 * ~0.5s 64 MiB derivation. The password and derived key stay on-device.
 */
export function deriveKeyInWorker(
  password: string,
  salt: Uint8Array,
  params: KdfCore,
): Promise<Uint8Array> {
  return new Promise<Uint8Array>((resolve, reject) => {
    let worker: Worker;
    try {
      worker = new Worker(new URL("./argon2-worker.ts", import.meta.url), {
        type: "module",
        name: "azvault-argon2",
      });
    } catch (error) {
      reject(error instanceof Error ? error : new Error("Worker KDF gagal dimuat."));
      return;
    }

    const id = ++requestCounter;
    const transferableSalt = salt.slice();

    const finish = () => worker.terminate();

    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      if (event.data.id !== id) return;
      finish();
      if (event.data.ok) {
        resolve(new Uint8Array(event.data.key));
      } else {
        reject(new Error(event.data.error));
      }
    };

    worker.onerror = (event) => {
      finish();
      reject(new Error(event.message || "Web Worker KDF gagal."));
    };

    worker.postMessage(
      {
        id,
        password,
        salt: transferableSalt.buffer,
        params: {
          memoryKiB: params.memoryKiB,
          iterations: params.iterations,
          parallelism: params.parallelism,
        } satisfies KdfCore,
      },
      [transferableSalt.buffer],
    );
  });
}