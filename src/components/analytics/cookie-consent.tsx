"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";

// The visitor's choice about visitor statistics (Google Analytics), kept on their device.
// The bag and sign-in are needed for the shop to work and don't depend on this.
export type CookieChoice = "accepted" | "declined";

const STORAGE_KEY = "chnw-cookie-consent";
const CHANGE_EVENT = "chnw:cookie-consent";
const OPEN_EVENT = "chnw:cookie-settings";

function readChoice(): CookieChoice | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value === "accepted" || value === "declined" ? value : null;
  } catch {
    return null;
  }
}

function saveChoice(choice: CookieChoice) {
  try {
    window.localStorage.setItem(STORAGE_KEY, choice);
  } catch {
    // Private browsing can block storage; the choice still applies to this visit.
  }
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: choice }));
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** The saved choice; "unknown" during the server render and before the page has loaded. */
export function useCookieChoice(): CookieChoice | null | "unknown" {
  return useSyncExternalStore(subscribe, readChoice, () => "unknown");
}

/** Notice at the bottom of the screen until the visitor accepts or declines. */
export function CookieBanner() {
  const choice = useCookieChoice();
  const pathname = usePathname();
  const [reopened, setReopened] = useState(false);

  useEffect(() => {
    const open = () => setReopened(true);
    window.addEventListener(OPEN_EVENT, open);
    return () => window.removeEventListener(OPEN_EVENT, open);
  }, []);

  // The admin is for staff only; the notice is for shoppers.
  if (pathname?.startsWith("/admin")) return null;
  if (choice === "unknown" || (choice !== null && !reopened)) return null;

  const choose = (value: CookieChoice) => {
    saveChoice(value);
    setReopened(false);
  };

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label="Cookies"
      className="fixed inset-x-3 bottom-3 z-[60] mx-auto max-w-[560px] border border-ink bg-paper p-5 text-ink shadow-[0_18px_50px_-20px_rgba(20,18,16,.45)] sm:inset-x-6 sm:bottom-6 sm:p-6 lg:left-auto lg:right-8 lg:mx-0 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
    >
      <p className="label text-[11px] text-thread">Cookies</p>
      <p className="mt-2 text-[14px] leading-[1.6] text-[#3d3832]">
        We use cookies to keep your bag and sign-in working. With your permission, we also count visits with Google Analytics so we can improve the store. We never sell your details.{" "}
        <Link href="/privacy#cookies" className="underline underline-offset-4 hover:text-thread">Read more</Link>
      </p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <button type="button" onClick={() => choose("declined")} className="pill pill--line !px-4 !py-3 text-[14px]">
          Decline
        </button>
        <button type="button" onClick={() => choose("accepted")} className="pill pill--red !px-4 !py-3 text-[14px]">
          Accept
        </button>
      </div>
    </div>
  );
}

/** Footer link that brings the notice back so the visitor can change their mind. */
export function CookieSettingsButton({ className }: { className?: string }) {
  return (
    <button type="button" onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))} className={className}>
      Cookie settings
    </button>
  );
}
