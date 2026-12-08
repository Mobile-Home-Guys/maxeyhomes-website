"use client";

import {
  hasGlobalPrivacyControl,
  optOutOfSharing,
  resetTrackingChoice,
  storedChoice,
} from "@/lib/consent";
import { useTrackingState } from "@/components/use-tracking-state";

/**
 * The footer's "Do Not Sell or Share My Personal Information" link, for the
 * US state privacy laws (California's and those like it). One tap opts the
 * visitor out of ad sharing on this browser: no Meta pixel, no Meta server
 * event, Google ads data restricted (`lib/consent.ts`). A browser sending
 * Global Privacy Control is treated as already opted out.
 */
export function PrivacyChoices() {
  const state = useTrackingState();
  /* Read only once the boot script has decided, never while hydrating, so the
     server's markup and the first client render agree. */
  const settled = state !== "pending";
  const gpc = settled && hasGlobalPrivacyControl();
  const choice = settled ? storedChoice() : null;

  if (gpc) return <span>Opted out of ad sharing (Global Privacy Control)</span>;

  if (state === "off" && (choice === "optout" || choice === "denied")) {
    return (
      <span>
        Opted out of ad sharing ·{" "}
        <button type="button" onClick={resetTrackingChoice} className="underline hover:no-underline">
          Undo
        </button>
      </span>
    );
  }

  return (
    <button type="button" onClick={optOutOfSharing} className="underline hover:no-underline">
      Do Not Sell or Share My Personal Information
    </button>
  );
}
