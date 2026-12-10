"use client";

import { useEffect } from "react";

// Registers /sw.js so the site works well when added to a Home Screen (offline screen, faster loads).
// Skipped in development so local edits are never served from a cache.
// Chrome's automatic "Add to Home screen" pop-up is switched off: nobody is prompted to install.
// Anyone who wants the app can still add it from the browser menu or Safari's Share button.
export default function ServiceWorkerRegister() {
  useEffect(() => {
    const noPrompt = (event: Event) => event.preventDefault();
    window.addEventListener("beforeinstallprompt", noPrompt);
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      const register = () => {
        navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
      };
      if (document.readyState === "complete") register();
      else window.addEventListener("load", register, { once: true });
    }
    return () => window.removeEventListener("beforeinstallprompt", noPrompt);
  }, []);
  return null;
}
