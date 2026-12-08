import { trackingState } from "./consent";
/**
 * The Meta (Facebook) pixel, browser side.
 *
 * Off until `NEXT_PUBLIC_META_PIXEL_ID` holds the dealer's pixel (dataset)
 * id: with it unset nothing loads, nothing is sent, and every helper here is
 * a no-op. One pixel per dealer, made in that dealer's ad account.
 *
 * Three events, alongside GA4's:
 *   - PageView on every page, including in-site navigations
 *     (`components/meta-pixel.tsx`).
 *   - Lead wherever GA4's `generate_lead` fires (`trackLead` in
 *     `lib/analytics.ts`), carrying the same event id the server sends
 *     through the dashboard relay (`lib/meta-capi.ts`), so Meta counts the
 *     lead once, not twice.
 *   - Contact on a tap of Maxey's own phone number
 *     (`components/phone-tap-tracking.tsx`).
 */

const raw = process.env.NEXT_PUBLIC_META_PIXEL_ID?.trim();
/** Digits only, so a stray value in the variable cannot reach a script tag. */
export const META_PIXEL_ID: string | undefined = raw && /^\d{6,20}$/.test(raw) ? raw : undefined;

type Fbq = (...args: unknown[]) => void;

/** The page's `fbq`, or undefined when the pixel is off or this is the server. */
export function fbq(): Fbq | undefined {
  if (!META_PIXEL_ID || typeof window === "undefined") return undefined;
  const f = (window as unknown as { fbq?: Fbq }).fbq;
  return typeof f === "function" ? f : undefined;
}

const LEAD_KEY = "maxey:meta-lead-id";
const ROTATED = "maxey:meta-lead-id-rotated";

/** Event ids are posted by the browser; the server only accepts this shape. */
export const EVENT_ID_PATTERN = /^[A-Za-z0-9-]{8,64}$/;

function newId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  }
}

/**
 * The id of the lead this visitor is about to send. Kept in sessionStorage so
 * the form's hidden field and the Lead event read the same one; rotated once
 * the Lead has fired, so a second enquiry is a second lead. Browser only.
 */
/** Used when sessionStorage is blocked, so the pixel still gets an id for the lead. */
let memoryLeadId: string | undefined;

export function leadEventId(): string | undefined {
  if (!META_PIXEL_ID || typeof window === "undefined") return undefined;
  /* Declined, opted out, or not yet asked: no Meta event for this lead. */
  if (trackingState() !== "on") return undefined;
  try {
    const stored = window.sessionStorage.getItem(LEAD_KEY);
    if (stored && EVENT_ID_PATTERN.test(stored)) return stored;
    const id = newId();
    window.sessionStorage.setItem(LEAD_KEY, id);
    return id;
  } catch {
    memoryLeadId ??= newId();
    return memoryLeadId;
  }
}

/** Drops the current id and tells the forms on the page to pick up a new one. */
export function rotateLeadEventId(): void {
  memoryLeadId = undefined;
  try {
    window.sessionStorage.removeItem(LEAD_KEY);
  } catch {
    /* Nothing to rotate. */
  }
  window.dispatchEvent(new Event(ROTATED));
}

/** For `useSyncExternalStore`: re-read the forms' hidden field after a rotation. */
export function subscribeLeadEventId(onChange: () => void): () => void {
  window.addEventListener(ROTATED, onChange);
  return () => window.removeEventListener(ROTATED, onChange);
}

/**
 * Meta's Lead, with the id the form posted, then a fresh id for the next
 * enquiry. Called from `trackLead`, so it fires exactly when GA4's
 * `generate_lead` does.
 */
export function trackMetaLead(form: string): void {
  const send = fbq();
  const eventID = leadEventId();
  if (!send || !eventID) return;
  send("track", "Lead", { content_name: form }, { eventID });
  rotateLeadEventId();
}

/** The pixel's base code: loads fbevents.js, starts the pixel and counts the first page. */
export function pixelBootScript(pixelId: string): string {
  return (
    "!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?" +
    "n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;" +
    "n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;" +
    "t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window," +
    "document,'script','https://connect.facebook.net/en_US/fbevents.js');" +
    `fbq('init','${pixelId}');fbq('track','PageView');`
  );
}
