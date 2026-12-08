"use client";

import Script from "next/script";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { META_PIXEL_ID, fbq, pixelBootScript } from "@/lib/meta-pixel";

/**
 * Loads the Meta pixel and counts a PageView on every in-site navigation.
 * The boot script counts the first page; Next.js navigations after that do
 * not reload the page, so they are sent here (the first render is skipped).
 * Renders nothing while `NEXT_PUBLIC_META_PIXEL_ID` is unset.
 */
export function MetaPixel() {
  const pathname = usePathname();
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    fbq()?.("track", "PageView");
  }, [pathname]);

  if (!META_PIXEL_ID) return null;
  return (
    <Script id="meta-pixel" strategy="afterInteractive">
      {pixelBootScript(META_PIXEL_ID)}
    </Script>
  );
}
