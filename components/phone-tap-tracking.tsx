"use client";

import { useEffect } from "react";
import { site } from "@/lib/site";
import { META_PIXEL_ID, fbq } from "@/lib/meta-pixel";

const digits = (v: string) => v.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
/** Maxey's own number. A tap on any other `tel:` link is not a Maxey lead. */
const OWN = digits(site.phoneHref);

/**
 * Sends Meta a Contact on a tap of Maxey's phone number, anywhere on the site.
 *
 * One listener on the document catches every `tel:` link — header, footer,
 * call bar, floating call button, chat widget, forms, landing pages — so a
 * new button needs no wiring. Once per visit: a visitor who taps twice is
 * still one caller. Does nothing while `NEXT_PUBLIC_META_PIXEL_ID` is unset.
 */
export function PhoneTapTracking() {
  useEffect(() => {
    if (!META_PIXEL_ID) return;
    function onClick(e: MouseEvent) {
      const target = e.target as Element | null;
      const link = target?.closest?.('a[href^="tel:"]') as HTMLAnchorElement | null;
      if (!link) return;
      if (digits(link.getAttribute("href") ?? "") !== OWN) return;

      const key = "maxey:phone-tap";
      try {
        if (window.sessionStorage.getItem(key)) return;
        window.sessionStorage.setItem(key, "1");
      } catch {
        /* Blocked storage: count it anyway rather than lose it. */
      }

      fbq()?.("track", "Contact", { content_name: "phone_tap" });
    }
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  return null;
}
