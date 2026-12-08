"use client";

import Link from "next/link";
import { acceptTracking, declineTracking } from "@/lib/consent";
import { useTrackingState } from "@/components/use-tracking-state";

const PRIVACY_HREF = "/privacy-policy";

/**
 * The cookie banner. Shows only to visitors in the EU/EEA, the UK and
 * Switzerland who have not chosen yet (`lib/consent.ts`); everyone else never
 * sees it. Accept and Decline are the same size, so neither is the easy one.
 */
export function CookieBanner() {
  const state = useTrackingState();
  if (state !== "ask") return null;

  return (
    <div
      role="dialog"
      aria-label="Cookies"
      className="fixed inset-x-3 bottom-3 z-[70] mx-auto max-w-md rounded-xl border border-neutral-300 bg-white p-4 text-sm text-neutral-900 shadow-lg sm:left-4 sm:right-auto sm:mx-0"
    >
      <p className="leading-relaxed">
        We use Google and Meta cookies to measure our ads. Is that OK?{" "}
        <Link href={PRIVACY_HREF} className="underline hover:no-underline">
          Privacy policy
        </Link>
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={declineTracking}
          className="rounded-lg border border-neutral-300 px-3 py-2 font-medium hover:bg-neutral-100"
        >
          Decline
        </button>
        <button
          type="button"
          onClick={acceptTracking}
          className="rounded-lg border border-neutral-300 px-3 py-2 font-medium hover:bg-neutral-100"
        >
          Accept
        </button>
      </div>
    </div>
  );
}
