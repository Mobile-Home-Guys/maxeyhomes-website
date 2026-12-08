/**
 * Ad-tracking consent: who sees a cookie banner, who is opted out, and what
 * the Google tag and the Meta pixel are allowed to do as a result.
 *
 * Three kinds of visitor:
 *
 *  - Most visitors (the US, Canada and everywhere else without an opt-in
 *    cookie law) see nothing, and tracking runs exactly as before.
 *  - Visitors in the EU/EEA, the UK and Switzerland see a small banner
 *    (`components/cookie-banner.tsx`). Until they accept, the Meta pixel does
 *    not load, the server sends Meta nothing, and the Google tag runs in
 *    Consent Mode v2 with everything denied (no cookies, no ad data).
 *  - Anyone who taps "Do Not Sell or Share My Personal Information" in the
 *    footer, or whose browser sends Global Privacy Control, is opted out of
 *    ad sharing: no Meta pixel, no Meta server event, and Google ads data
 *    restricted. Analytics page counts still run for US visitors.
 *
 * Where a visitor is: `/api/tracking-region` reads the country Vercel puts
 * on the request from the visitor's IP, once per browser session. A device's
 * time zone is not where it is, so it never decides; it only picks the wait.
 * With a US-style time zone (`America/…`) the Google tag is not held for the
 * answer, and if the check fails, tracking runs as before. Any other time zone
 * holds the Google tag up to two seconds for the answer, and a failed check
 * shows the banner. Google also applies its own region list below, so the
 * Google tag is held in the EEA/UK/CH whatever the check says. The Meta pixel
 * always waits for the answer.
 *
 * Not legal advice; the country list is the usual opt-in set and can grow.
 */

/** EU 27, the rest of the EEA (Iceland, Liechtenstein, Norway), the UK and Switzerland. */
export const CONSENT_COUNTRIES = [
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE",
  "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE",
  "IS", "LI", "NO", "GB", "CH",
] as const;

const CONSENT_SET = new Set<string>(CONSENT_COUNTRIES);

/** True when visitors from this two-letter country code must be asked first. */
export function needsConsent(country: string | null | undefined): boolean {
  return !!country && CONSENT_SET.has(country.trim().toUpperCase());
}

/** Where the visitor's choice is kept, in their own browser. */
export const CHOICE_KEY = "site:tracking";
/** First-party cookie mirroring the state, so the server can skip Meta sends. */
export const STATE_COOKIE = "site_tracking";
/** The window event fired whenever the state below changes. */
export const STATE_EVENT = "site:tracking";

/**
 *  - `on`: track as normal.
 *  - `off`: declined, opted out, or Global Privacy Control.
 *  - `ask`: in a consent country with no choice yet; the banner shows.
 *  - `pending`: waiting on `/api/tracking-region` (first page of a session).
 */
export type TrackingState = "on" | "off" | "ask" | "pending";

/** What the visitor chose, kept in localStorage. */
export type TrackingChoice = "granted" | "denied" | "optout";

const ALL_DENIED =
  "{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied'}";
const ALL_GRANTED =
  "{ad_storage:'granted',ad_user_data:'granted',ad_personalization:'granted',analytics_storage:'granted'}";
const ADS_DENIED = "{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'}";

/**
 * Runs inline in <head>, before the Google tag and the pixel. Sets the Google
 * consent defaults, reads the stored choice and Global Privacy Control, and
 * publishes the state on `window.__siteTracking`.
 */
export const CONSENT_BOOT =
  "(function(){var w=window,n=navigator,d=w.dataLayer=w.dataLayer||[];function g(){d.push(arguments)}" +
  `function set(s){w.__siteTracking=s;try{document.cookie='${STATE_COOKIE}='+s+';path=/;max-age=31536000;samesite=lax'}catch(e){}try{w.dispatchEvent(new CustomEvent('${STATE_EVENT}',{detail:s}))}catch(e){}}` +
  `g('consent','default',Object.assign({region:${JSON.stringify(CONSENT_COUNTRIES).replace(/"/g, "'")}},${ALL_DENIED}));` +
  `var c=null;try{c=localStorage.getItem('${CHOICE_KEY}')}catch(e){}` +
  `if(n.globalPrivacyControl===true||c==='optout'){g('consent','update',${ADS_DENIED});g('set','restricted_data_processing',true);g('set','ads_data_redaction',true);set('off');return}` +
  `if(c==='granted'){g('consent','update',${ALL_GRANTED});set('on');return}` +
  `if(c==='denied'){g('consent','update',${ALL_DENIED});set('off');return}` +
  "var tz='';try{tz=Intl.DateTimeFormat().resolvedOptions().timeZone||''}catch(e){}" +
  "var us=/^America\\//.test(tz),r=null;try{r=sessionStorage.getItem('site:region')}catch(e){}" +
  /* Apply the region answer only if nothing was settled meanwhile: a footer
   * opt-out tapped while the lookup was out must not be undone by it. */
  `function done(a){var x=null;try{x=localStorage.getItem('${CHOICE_KEY}')}catch(e){}if(x||w.__siteTracking!=='pending')return;` +
  `if(a==='ok'){g('consent','update',${ALL_GRANTED});set('on')}else if(a==='us'){set('on')}else{set('ask')}}` +
  "if(r==='ok'||r==='ask'){set('pending');done(r);return}" +
  `if(!us)g('consent','default',Object.assign({wait_for_update:2000},${ALL_DENIED}));set('pending');` +
  "fetch('/api/tracking-region',{cache:'no-store'}).then(function(r){return r.json()}).then(function(j){" +
  "var a=j&&j.ask===false?'ok':j&&j.ask===true?'ask':null;" +
  "if(a){try{sessionStorage.setItem('site:region',a)}catch(e){}}done(a||(us?'us':'ask'))" +
  "}).catch(function(){done(us?'us':'ask')})})();";

/**
 * Server side: may this request's lead or booking be sent to Meta? No when
 * the visitor declined or opted out, sent Global Privacy Control, or is in a
 * consent country without having accepted.
 */
export function serverMayTrack(input: {
  country: string | null | undefined;
  gpc: string | null | undefined;
  stateCookie: string | null | undefined;
}): boolean {
  if (input.gpc === "1") return false;
  if (input.stateCookie === "off") return false;
  if (needsConsent(input.country) && input.stateCookie !== "on") return false;
  return true;
}

/** The current state, in the browser. `pending` on the server. */
export function trackingState(): TrackingState {
  if (typeof window === "undefined") return "pending";
  const s = (window as unknown as { __siteTracking?: TrackingState }).__siteTracking;
  return s ?? "on";
}

/** Subscribe to state changes. Returns the unsubscribe. */
export function onTrackingState(listener: (s: TrackingState) => void): () => void {
  const handler = () => listener(trackingState());
  window.addEventListener(STATE_EVENT, handler);
  return () => window.removeEventListener(STATE_EVENT, handler);
}

type Fn = (...args: unknown[]) => void;

function publish(state: TrackingState) {
  (window as unknown as { __siteTracking?: TrackingState }).__siteTracking = state;
  document.cookie = `${STATE_COOKIE}=${state};path=/;max-age=31536000;samesite=lax`;
  window.dispatchEvent(new CustomEvent(STATE_EVENT, { detail: state }));
}

function gtagPush(...args: unknown[]) {
  const w = window as unknown as { gtag?: Fn; dataLayer?: unknown[] };
  if (typeof w.gtag === "function") {
    w.gtag(...args);
    return;
  }
  const dl = (w.dataLayer ??= []);
  /* gtag queues Arguments objects, not arrays. */
  (function queue() {
    // eslint-disable-next-line prefer-rest-params
    dl.push(arguments);
  } as (...a: unknown[]) => void)(...args);
}

function remember(choice: TrackingChoice | null) {
  try {
    if (choice) window.localStorage.setItem(CHOICE_KEY, choice);
    else window.localStorage.removeItem(CHOICE_KEY);
  } catch {
    /* Blocked storage: the choice holds for this page only. */
  }
}

/** Turns the Meta pixel off if it already loaded. */
function revokeMeta() {
  const f = (window as unknown as { fbq?: Fn }).fbq;
  if (typeof f === "function") f("consent", "revoke");
}

/** The banner's Accept. */
export function acceptTracking() {
  remember("granted");
  gtagPush("consent", "update", {
    ad_storage: "granted",
    ad_user_data: "granted",
    ad_personalization: "granted",
    analytics_storage: "granted",
  });
  const f = (window as unknown as { fbq?: Fn }).fbq;
  if (typeof f === "function") f("consent", "grant");
  publish("on");
}

/** The banner's Decline. */
export function declineTracking() {
  remember("denied");
  gtagPush("consent", "update", {
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    analytics_storage: "denied",
  });
  revokeMeta();
  publish("off");
}

/** The footer's "Do Not Sell or Share My Personal Information". */
export function optOutOfSharing() {
  remember("optout");
  gtagPush("consent", "update", { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
  gtagPush("set", "restricted_data_processing", true);
  gtagPush("set", "ads_data_redaction", true);
  revokeMeta();
  publish("off");
}

/** Forgets the choice; the page reloads so everything starts from scratch. */
export function resetTrackingChoice() {
  remember(null);
  window.location.reload();
}

/** True when the browser sends Global Privacy Control. */
export function hasGlobalPrivacyControl(): boolean {
  return typeof navigator !== "undefined" &&
    (navigator as unknown as { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
}

/** The stored choice, if any. */
export function storedChoice(): TrackingChoice | null {
  try {
    const v = window.localStorage.getItem(CHOICE_KEY);
    return v === "granted" || v === "denied" || v === "optout" ? v : null;
  } catch {
    return null;
  }
}
