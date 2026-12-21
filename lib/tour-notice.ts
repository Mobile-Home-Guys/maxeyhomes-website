/**
 * Tells the agency's AI app that a buyer asked for a lot tour or booked one,
 * once the contact is in GHL. The app then puts the contact's pipeline card
 * in the Lot Appointment stage: it moves an earlier card, reopens a lost
 * one or makes one, and never moves a card back from a visit, a deal or a
 * sale. The app does the GHL work with its own token, so this site's key
 * needs no opportunity access.
 *
 *   GHL_RELAY_URL   Optional. The AI app's site relay for this dealer,
 *                   https://ai.mhgbrain.com/api/site-relay/<tenantId>.
 *                   Defaults to this dealer's. "off" switches the notice off.
 *
 * Auth: this deployment's own short-lived Vercel OIDC token, no secret to
 * store. Only the production deployment is accepted by the app.
 *
 * Never throws and never fails the visitor's submission: a failure is logged.
 */

const DEFAULT_RELAY = "https://ai.mhgbrain.com/api/site-relay/2af61f3d-7555-4670-923d-0bf0b59d7c23";

const clean = (v?: string | null) => v?.trim() || undefined;

function relayUrl(): string | undefined {
  const env = clean(process.env.GHL_RELAY_URL);
  if (env?.toLowerCase() === "off") return undefined;
  return (env ?? DEFAULT_RELAY).replace(/\/+$/, "");
}

/** This request's Vercel OIDC token (request context, then headers, then env). */
async function oidcToken(): Promise<string | undefined> {
  const ctx = (globalThis as Record<symbol, { get?: () => { headers?: Record<string, string> } } | undefined>)[
    Symbol.for("@vercel/request-context")
  ];
  const fromContext = clean(ctx?.get?.()?.headers?.["x-vercel-oidc-token"]);
  if (fromContext) return fromContext;
  try {
    const { headers } = await import("next/headers");
    const fromHeaders = clean((await headers()).get("x-vercel-oidc-token"));
    if (fromHeaders) return fromHeaders;
  } catch {
    /* outside a request */
  }
  return clean(process.env.VERCEL_OIDC_TOKEN);
}

export type TourKind = "request" | "booking";

export async function sendTourNotice(contactId: string, kind: TourKind, locationId?: string): Promise<void> {
  const base = relayUrl();
  if (!base || !contactId) return;
  try {
    const token = await oidcToken();
    if (!token) {
      console.error("[tour-notice] no Vercel OIDC token on this request; the lot appointment card was not set");
      return;
    }
    const res = await fetch(`${base}/mhg/tour`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ contactId, kind, locationId: clean(locationId) }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    const text = (await res.text().catch(() => "")).slice(0, 300);
    if (res.ok) console.log("[tour-notice]", contactId, text);
    else console.error("[tour-notice] failed", res.status, contactId, text);
  } catch (err) {
    console.error("[tour-notice] failed", contactId, err instanceof Error ? err.message : err);
  }
}
