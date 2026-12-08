import { trackMetaLead } from "./meta-pixel";

/**
 * Google Analytics 4 for this site.
 *
 * The Google tag in `app/layout.tsx` loads GA4 on every page. Page views on
 * client-side navigation come from GA4's enhanced measurement (browser
 * history changes), so nothing here re-sends them.
 */
export const GA4_ID = "G-MCX4SG7E4Y";

/** Defines `gtag` and configures GA4. Runs once, from the layout. */
export const GA4_BOOT = `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${GA4_ID}');`;

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

/*
 * The lead forms carry a hidden `company` field as a spam trap: a bot that
 * fills it is told "thanks" but nothing is sent on. Remember whether the last
 * form submitted on the page had it filled, so that "thanks" is not counted.
 */
let lastSubmitWasTrap = false;
if (typeof document !== "undefined") {
  document.addEventListener(
    "submit",
    (event) => {
      const form = event.target instanceof HTMLFormElement ? event.target : null;
      const trap = form?.elements.namedItem("company");
      lastSubmitWasTrap = trap instanceof HTMLInputElement && trap.value.trim() !== "";
    },
    true,
  );
}

/**
 * A lead went through: GA4's recommended `generate_lead` event, sent to the
 * GA4 property only, and Meta's Lead (`lib/meta-pixel.ts`). `form` says which form it came from. Skipped when the
 * submission tripped the spam trap.
 */
export function trackLead(form: string) {
  if (typeof window === "undefined" || lastSubmitWasTrap) return;
  window.gtag?.("event", "generate_lead", { form_name: form, send_to: GA4_ID });
  /* Meta's Lead, when the pixel is on — a no-op otherwise. */
  trackMetaLead(form);
}
