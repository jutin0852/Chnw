import type { MetadataRoute } from "next";
import { BRAND } from "@/config/brand";

// Makes the store installable: "Add to Home Screen" / "Install app" opens it full-screen with its
// own icon, like a native app. The service worker (public/sw.js) adds the offline screen.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: BRAND.name,
    short_name: BRAND.shortName,
    description: BRAND.seoDescription,
    lang: "en-NG",
    dir: "ltr",
    start_url: "/?source=app",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    background_color: "#ffffff",
    theme_color: "#ffffff",
    categories: ["shopping", "lifestyle"],
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/brand/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // Long-press the app icon for these.
    shortcuts: [
      { name: "Shop all pieces", short_name: "Shop", url: "/shop?source=app-shortcut", icons: [{ src: "/brand/icon-192.png", sizes: "192x192" }] },
      { name: "Your account", short_name: "Account", url: "/account?source=app-shortcut", icons: [{ src: "/brand/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
