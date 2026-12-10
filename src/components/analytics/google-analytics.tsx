"use client";

import Script from "next/script";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { useCookieChoice } from "./cookie-consent";

const measurementId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;

// Loads only after the visitor taps Accept on the cookie notice.
export function GoogleAnalytics() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const choice = useCookieChoice();
  const allowed = choice === "accepted";

  // Declining after accepting: stop sending and clear Google's visit cookies.
  useEffect(() => {
    if (!measurementId || choice !== "declined") return;
    (window as unknown as Record<string, boolean>)[`ga-disable-${measurementId}`] = true;
    const host = window.location.hostname.replace(/^www\./, "");
    for (const name of document.cookie.split(";").map((part) => part.split("=")[0].trim()).filter((name) => name.startsWith("_ga"))) {
      for (const domain of ["", `; domain=${host}`, `; domain=.${host}`]) document.cookie = `${name}=; Max-Age=0; path=/${domain}`;
    }
  }, [choice]);

  useEffect(() => {
    const query = searchParams?.toString();
    const pagePath = query ? `${pathname}?${query}` : pathname;

    if (!measurementId || !allowed || typeof window === "undefined") return;
    (window as unknown as Record<string, boolean>)[`ga-disable-${measurementId}`] = false;

    let attempts = 0;
    let retryTimer: number | undefined;

    const sendPageView = () => {
      if (typeof window.gtag !== "function") {
        if (attempts < 20) {
          attempts += 1;
          retryTimer = window.setTimeout(sendPageView, 100);
        }
        return;
      }

      window.gtag("event", "page_view", {
        page_path: pagePath,
        page_title: document.title,
      });
    };

    sendPageView();

    return () => {
      if (retryTimer) window.clearTimeout(retryTimer);
    };
  }, [pathname, searchParams, allowed]);

  if (!measurementId || !allowed) return null;

  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${measurementId}`} strategy="afterInteractive" />
      <Script id="google-analytics" strategy="afterInteractive">
        {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${measurementId}', { send_page_view: false });`}
      </Script>
    </>
  );
}

declare global {
  interface Window {
    dataLayer: unknown[];
    gtag: (...args: unknown[]) => void;
  }
}
