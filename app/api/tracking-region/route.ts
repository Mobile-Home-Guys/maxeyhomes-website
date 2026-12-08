import { needsConsent } from "@/lib/consent";

/**
 * Whether this visitor must be asked before ad tracking runs, from the
 * country Vercel derives from their IP. Only called by visitors whose time
 * zone is outside the Americas (see `lib/consent.ts`), so US pages never wait
 * on it. Answers `{ ask: true }` for the EU/EEA, the UK and Switzerland.
 */
export const dynamic = "force-dynamic";

export function GET(request: Request) {
  const country = request.headers.get("x-vercel-ip-country");
  return Response.json(
    { ask: needsConsent(country) },
    { headers: { "cache-control": "private, no-store" } },
  );
}
