import { afterEach, describe, expect, test } from "bun:test";

import {
  supportsFileSystemAccess,
  tryPickOpenHandle,
  type FsHandle,
} from "../src/client/lib/storage/fs-access";
import { tryChooseExistingVault } from "../src/client/lib/storage/vault-storage";

const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
const originalNavigator = Object.getOwnPropertyDescriptor(
  globalThis,
  "navigator",
);

function setGlobals(win: unknown, nav: unknown) {
  Object.defineProperty(globalThis, "window", {
    value: win,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(globalThis, "navigator", {
    value: nav,
    configurable: true,
    writable: true,
  });
}

afterEach(() => {
  if (originalWindow) {
    Object.defineProperty(globalThis, "window", originalWindow);
  } else {
    delete (globalThis as Record<string, unknown>).window;
  }
  if (originalNavigator) {
    Object.defineProperty(globalThis, "navigator", originalNavigator);
  } else {
    delete (globalThis as Record<string, unknown>).navigator;
  }
});

describe("supportsFileSystemAccess()", () => {
  test("returns true on desktop secure top-level window with pickers", () => {
    const win = {
      isSecureContext: true,
      showOpenFilePicker: async () => [],
      showSaveFilePicker: async () => ({}),
    } as Record<string, unknown>;
    win.self = win;
    win.top = win;
    setGlobals(win, {
      userAgent:
        "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36",
    });

    expect(supportsFileSystemAccess()).toBe(true);
  });

  test("returns false on Android/mobile even if pickers exist", () => {
    const win = {
      isSecureContext: true,
      showOpenFilePicker: async () => [],
      showSaveFilePicker: async () => ({}),
    } as Record<string, unknown>;
    win.self = win;
    win.top = win;
    setGlobals(win, {
      userAgent:
        "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36",
      userAgentData: { mobile: true },
    });

    expect(supportsFileSystemAccess()).toBe(false);
  });

  test("returns false in cross-origin iframe or insecure context", () => {
    const win = {
      isSecureContext: true,
      self: {},
      top: {},
      showOpenFilePicker: async () => [],
      showSaveFilePicker: async () => ({}),
    };
    setGlobals(win, { userAgent: "Mozilla/5.0 Chrome/130.0.0.0" });
    expect(supportsFileSystemAccess()).toBe(false);

    const insecure = {
      isSecureContext: false,
      showOpenFilePicker: async () => [],
      showSaveFilePicker: async () => ({}),
    } as Record<string, unknown>;
    insecure.self = insecure;
    insecure.top = insecure;
    setGlobals(insecure, { userAgent: "Mozilla/5.0 Chrome/130.0.0.0" });
    expect(supportsFileSystemAccess()).toBe(false);
  });
});

describe("tryPickOpenHandle() & tryChooseExistingVault()", () => {
  test("distinguishes user AbortError from picker failures", async () => {
    const win = {
      isSecureContext: true,
      showSaveFilePicker: async () => ({}),
      showOpenFilePicker: async () => {
        const err = new Error("User aborted");
        err.name = "AbortError";
        throw err;
      },
    } as Record<string, unknown>;
    win.self = win;
    win.top = win;
    setGlobals(win, { userAgent: "Mozilla/5.0 Chrome/130.0.0.0" });

    expect(await tryPickOpenHandle()).toEqual({ status: "cancelled" });
    expect(await tryChooseExistingVault()).toEqual({ status: "cancelled" });
  });

  test("falls back when showOpenFilePicker throws or returns empty", async () => {
    const win = {
      isSecureContext: true,
      showSaveFilePicker: async () => ({}),
      showOpenFilePicker: async () => {
        throw new DOMException("Blocked", "SecurityError");
      },
    } as Record<string, unknown>;
    win.self = win;
    win.top = win;
    setGlobals(win, { userAgent: "Mozilla/5.0 Chrome/130.0.0.0" });

    const failedPick = await tryPickOpenHandle();
    expect(failedPick.status).toBe("failed");
    const fallbackResult = await tryChooseExistingVault();
    expect(fallbackResult.status).toBe("fallback");

    win.showOpenFilePicker = async () => [];
    expect((await tryPickOpenHandle()).status).toBe("failed");
    expect((await tryChooseExistingVault()).status).toBe("fallback");
  });

  test("returns picked vault when desktop handle succeeds", async () => {
    const sampleBytes = new Uint8Array([123, 125]);
    const handle: FsHandle = {
      name: "azharimm.vault",
      async getFile() {
        return new File([sampleBytes], "azharimm.vault", {
          type: "application/octet-stream",
          lastModified: 12345,
        });
      },
      async createWritable() {
        return { async write() {}, async close() {}, async abort() {} };
      },
      async queryPermission() {
        return "granted";
      },
      async requestPermission() {
        return "granted";
      },
    };
    const win = {
      isSecureContext: true,
      showSaveFilePicker: async () => handle,
      showOpenFilePicker: async () => [handle],
    } as Record<string, unknown>;
    win.self = win;
    win.top = win;
    setGlobals(win, { userAgent: "Mozilla/5.0 Chrome/130.0.0.0" });

    const res = await tryChooseExistingVault();
    expect(res.status).toBe("picked");
    if (res.status === "picked") {
      expect(res.vault.name).toBe("azharimm.vault");
      expect(res.vault.mode).toBe("fs");
    }
  });
});
