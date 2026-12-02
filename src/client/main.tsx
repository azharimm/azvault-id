import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "@tanstack/react-router";

import { I18nProvider } from "@/lib/i18n";
import { applyTheme, resolveTheme } from "@/lib/theme";
import { router } from "@/router";
import "@/styles/app.css";

// Apply the stored / system theme before first paint.
applyTheme(resolveTheme());

const container = document.getElementById("root");
if (!container) {
  throw new Error("Root container #root tidak ditemukan.");
}

createRoot(container).render(
  <StrictMode>
    <I18nProvider>
      <RouterProvider router={router} />
    </I18nProvider>
  </StrictMode>,
);

// PWA: register the offline service worker (best-effort).
if ("serviceWorker" in navigator) {
  const registerSw = () => {
    navigator.serviceWorker
      .register("/sw.js", { updateViaCache: "none" })
      .then((registration) => registration.update().catch(() => undefined))
      .catch(() => {
        /* offline support is optional; ignore registration failures */
      });
  };
  if (document.readyState === "complete") {
    registerSw();
  } else {
    window.addEventListener("load", registerSw, { once: true });
  }
}
