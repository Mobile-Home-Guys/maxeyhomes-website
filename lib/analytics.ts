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

/**
 * A lead went through: GA4's recommended `generate_lead` event, sent to the
 * GA4 property only. `form` says which form it came from.
 */
export function trackLead(form: string) {
  if (typeof window === "undefined") return;
  window.gtag?.("event", "generate_lead", { form_name: form, send_to: GA4_ID });
}
