/**
 * Meta's server-side Lead: one per lead, sent from `lib/ghl/submit.ts` once
 * the lead has reached GoHighLevel.
 *
 * It carries the same event id as the browser's Lead (`trackMetaLead` in
 * `lib/meta-pixel.ts`), so Meta keeps one of the two; the server copy is the
 * one that survives ad blockers and iOS. What identifies the person is hashed
 * (SHA-256) before it leaves: email, phone, first and last name, and the GHL
 * contact id. The `_fbp` / `_fbc` cookies, or the saved `fbclid`, tie it to
 * the ad.
 *
 * It goes out through the agency dashboard's relay only (`META_EVENTS_URL`,
 * defaulting to the dashboard's /api/meta/events), which sends it on to Meta
 * with the dashboard's own token, so this site holds no Meta token at all.
 * Off unless `NEXT_PUBLIC_META_PIXEL_ID` and `META_EVENTS_SECRET` are both
 * set. Never throws and never holds a lead up by more than four seconds: a
 * failure is logged, without the person's details, and the visitor sees
 * exactly what they would have seen anyway.
 *
 * `META_TEST_EVENT_CODE`, when set, sends to Events Manager's Test events tab
 * instead of counting.
 */
import { createHash } from "node:crypto";
import { cookies, headers } from "next/headers";
import { EVENT_ID_PATTERN, META_PIXEL_ID } from "./meta-pixel";
import type { SiteLead } from "./ghl/lead";
import { STATE_COOKIE, serverMayTrack } from "./consent";

const DEFAULT_RELAY = "https://mediabuyer.mhgbrain.com/api/meta/events";

export const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

export function normaliseEmail(email: string | undefined): string | undefined {
  const e = email?.trim().toLowerCase();
  return e && e.includes("@") ? e : undefined;
}

/** Digits with the country code, as Meta wants: 10 US digits get a leading 1. */
export function normalisePhone(phone: string | undefined): string | undefined {
  const d = phone?.replace(/\D/g, "") ?? "";
  if (d.length === 10) return `1${d}`;
  if (d.length === 11 && d.startsWith("1")) return d;
  return undefined;
}

export function splitName(name: string): { fn?: string; ln?: string } {
  const parts = name.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return {};
  return { fn: parts[0], ln: parts.length > 1 ? parts[parts.length - 1] : undefined };
}

/** `fb.1.<ms>.<fbclid>`, the format Meta reads when there is no `_fbc` cookie. */
export function fbcFromClickId(fbclid: string | undefined, now = Date.now()): string | undefined {
  return fbclid && /^[\w-]{10,500}$/.test(fbclid) ? `fb.1.${now}.${fbclid}` : undefined;
}

export function buildLeadEvent(
  lead: SiteLead,
  context: { contactId?: string; ip?: string; userAgent?: string; fbp?: string; fbc?: string; now?: number },
) {
  const a = lead.attribution ?? {};
  const email = normaliseEmail(lead.email);
  const phone = normalisePhone(lead.phone);
  const { fn, ln } = splitName(lead.name ?? "");
  const eventId = a.metaEventId && EVENT_ID_PATTERN.test(a.metaEventId) ? a.metaEventId : undefined;
  const now = context.now ?? Date.now();

  const user_data: Record<string, unknown> = {};
  if (email) user_data.em = [sha256(email)];
  if (phone) user_data.ph = [sha256(phone)];
  if (fn) user_data.fn = [sha256(fn)];
  if (ln) user_data.ln = [sha256(ln)];
  user_data.country = [sha256("us")];
  if (context.contactId) user_data.external_id = [sha256(context.contactId)];
  if (context.ip) user_data.client_ip_address = context.ip;
  if (context.userAgent) user_data.client_user_agent = context.userAgent;
  if (context.fbp) user_data.fbp = context.fbp;
  const fbc = context.fbc ?? fbcFromClickId(a.fbclid, now);
  if (fbc) user_data.fbc = fbc;

  return {
    event_name: "Lead",
    event_time: Math.floor(now / 1000),
    ...(eventId ? { event_id: eventId } : {}),
    action_source: "website",
    ...(a.conversionPage ? { event_source_url: a.conversionPage } : {}),
    user_data,
    custom_data: { lead_form: lead.form },
  };
}

export async function sendMetaLead(lead: SiteLead, contactId?: string): Promise<void> {
  const secret = process.env.META_EVENTS_SECRET?.trim();
  if (!META_PIXEL_ID || !secret) return;
  try {
    let ip: string | undefined;
    let userAgent: string | undefined;
    let fbp: string | undefined;
    let fbc: string | undefined;
    try {
      const h = await headers();
      /* Declined, opted out (or Global Privacy Control), or a consent country
         without an accept: send Meta nothing (`lib/consent.ts`). */
      const consentCookies = await cookies();
      const mayTrack = serverMayTrack({
        country: h.get("x-vercel-ip-country"),
        gpc: h.get("sec-gpc"),
        stateCookie: consentCookies.get(STATE_COOKIE)?.value,
      });
      if (!mayTrack) return;
      ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || undefined;
      userAgent = h.get("user-agent") ?? undefined;
      const c = await cookies();
      fbp = c.get("_fbp")?.value;
      fbc = c.get("_fbc")?.value;
    } catch {
      /* Called outside a request: send what the lead itself carries. */
    }

    const event = buildLeadEvent(lead, { contactId, ip, userAgent, fbp, fbc });
    const test = process.env.META_TEST_EVENT_CODE?.trim();

    const res = await fetch(process.env.META_EVENTS_URL?.trim() || DEFAULT_RELAY, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${secret}` },
      body: JSON.stringify({ pixel_id: META_PIXEL_ID, events: [event], ...(test ? { test_event_code: test } : {}) }),
      signal: AbortSignal.timeout(4_000),
    });
    if (!res.ok) {
      const detail = await res.json().catch(() => ({}));
      const message = typeof detail?.error === "string" ? detail.error : (detail?.error?.message ?? "");
      console.error("[meta] the dashboard relay refused the lead", res.status, message);
    }
  } catch (err) {
    console.error("[meta] relay request failed", err instanceof Error ? err.message : err);
  }
}
