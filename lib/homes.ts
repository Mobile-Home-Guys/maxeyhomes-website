import { floorPlans, type FloorPlan } from "./floor-plans";
import { catalogue } from "./catalogue.generated";

export type ListingStatus =
  | "available"
  | "to-order"
  | "pending"
  | "sold"
  | "coming-soon";
export type Sections = "single" | "double" | "triple";

/**
 * How the home is built and inspected, which is a different question from how
 * wide it is.
 *
 * `manufactured` is HUD-code — built to the federal standard, titled and
 * financed as such. `modular` is built to the same state and local building
 * code as a site-built house, inspected by the state, and appraised and
 * titled as real property. The catalogue below carries both: Pine Grove
 * builds the manufactured homes, Pleasant Valley the modulars.
 *
 * This drives its own bucket in the size categories below — "Mods" — because
 * a buyer shopping for a modular is not shopping by width at all.
 */
export type Construction = "manufactured" | "modular";

export type ArchStyle =
  | "farmhouse"
  | "craftsman"
  | "modern"
  | "coastal"
  | "lodge"
  | "ranch";
export type SceneKind =
  | "exterior"
  | "living"
  | "kitchen"
  | "bedroom"
  | "bath"
  | "porch";

export type Scene = { kind: SceneKind; caption: string };

export type FeatureGroup = { group: string; items: string[] };

/**
 * A home in the catalogue.
 *
 * Required fields are the ones a listing cannot mean anything without. The
 * rest are optional because real inventory arrives incomplete: a
 * manufacturer's spec sheet may carry dimensions but no price, an imported
 * feed may carry photographs but no floor plan. Every field below that can
 * be absent is absent from the UI too — nothing is faked to fill a slot,
 * and nothing renders as a blank or a zero.
 */
export type Listing = {
  slug: string;
  name: string;
  beds: number;
  baths: number;
  sqft: number;
  status: ListingStatus;
  scenes: Scene[];

  /** Who builds it — "Pine Grove Homes", "Pleasant Valley Homes". */
  builder?: string;
  /** HUD-code or state-code. Drives the "Mods" bucket. */
  construction?: Construction;
  /** Product line, e.g. "NETR". Free text — the facet list derives from it. */
  series?: string;
  /** Manufacturer's model code. */
  model?: string;
  /** Absent means the home is priced on enquiry; the UI says so. */
  price?: number;
  /** Optional pre-discount price; renders as a strikethrough. */
  wasPrice?: number;
  sections?: Sections;
  /**
   * The size bucket this home is filed under, where the dealership has
   * already decided it.
   *
   * `sizeCategoryOf` normally derives the bucket from `sections` and square
   * footage, which is right for a hand-authored entry. An imported feed can
   * carry the dealership's own classification, and where it does that wins:
   * Maxey's feed has a 737 sq ft home it calls a Single Wide, and one with no
   * square footage at all, both of which the footprint rule would file as
   * tiny homes. Filing a home under a width its seller does not claim is the
   * same class of error as filing a double-section home under "Single wide".
   *
   * Set this only from a source that actually states it. Leave it off and the
   * derivation runs, which is the right default.
   */
  sizeCategory?: SizeCategory;
  /**
   * Further buckets this home also appears under. For a home that sits on
   * the line between two, where a customer could reasonably look in either:
   * the 790 sq ft Dogwood is a single-section Maxey files as a tiny home,
   * and someone pressing "Single wide" for two bedrooms should still find it.
   * Set in `lotState`; it adds to `sizeCategoryOf`, never replaces it.
   */
  alsoSizeCategories?: SizeCategory[];
  /** Nominal transport dimensions in feet, e.g. 28 × 60. */
  widthFt?: number;
  lengthFt?: number;
  /**
   * The manufacturer's own dimension string, e.g. `26'8" × 52'`. Box
   * dimensions run a few inches under the nominal width everyone says out
   * loud — a 26'8" home is a 27-wide — so both are kept: this one is what the
   * spec strip shows, `widthFt` is what the filters count.
   */
  dimensions?: string;
  year?: number;
  communitySlug?: string;
  style?: ArchStyle;
  tagline?: string;
  story?: string[];
  highlights?: string[];
  features?: FeatureGroup[];
  planId?: keyof typeof floorPlans;
  /**
   * The manufacturer's floor-plan DRAWING, as an image under `public/`. It is
   * a drawing and is labelled as one wherever it renders — it is never shown
   * as a photograph and never fills a photograph's slot.
   */
  planImage?: string;
  /** HERS index — lower is better. A new stick-built home scores ~100. */
  hers?: number;
  featured?: boolean;
  /**
   * Standing on the lot on Melba Ln, skirted and open to walk through.
   * Everything else in the catalogue is a plan the dealership orders in,
   * which is a different promise and gets a different badge.
   */
  onLot?: boolean;
  /** Days the listing has been on market, used for the "new" badge. */
  daysListed?: number;
  /** Matterport walkthrough. */
  tourUrl?: string;
  /** Where this listing was imported from, for re-checking against source. */
  sourceUrl?: string;
};

/**
 * What the importer is allowed to write: the manufacturer's published facts
 * and nothing else. Lot state — status, what is featured, what is standing on
 * Melba Ln — is decided by the dealership, lives in `lotState` below, and is
 * applied over the generated file so re-running the import never overwrites
 * it.
 */
export type CatalogueEntry = Omit<Listing, "status">;

/* ------------------------------------------------------------------ *
 * The catalogue
 *
 * READ THIS BEFORE THE SITE GOES LIVE. The 348 plans in
 * `lib/catalogue.generated.ts` were imported for a different dealership, from
 * the two manufacturers *that* business retails:
 *
 *   Pine Grove Homes — HUD-code manufactured homes, single-section through
 *   double-section, plus the multi-family duplexes. The NETR line is the
 *   northern-states specification.
 *
 *   Pleasant Valley Homes — state-code modulars, every one built to order,
 *   which is why they all carry `to-order` below.
 *
 * Maxey publishes no manufacturer list of its own, so those two are what the
 * catalogue still holds, and every plan in it currently reads "Available to
 * order" — which is a claim that Maxey can order that plan. Confirm the lines
 * Maxey actually retails and re-import against them before launch; the
 * importer takes a manufacturer at a time. Until then the catalogue is
 * demonstration data with real plans in it, not an order book.
 *
 * Do not edit the generated file. Re-import it with:
 *
 *   node scripts/import-manufacturers.mjs homes
 *
 * No prices: neither manufacturer publishes one, and a dealer quotes on
 * options, delivery distance and site work, so the site says "call for
 * pricing" everywhere a price would go.
 * ------------------------------------------------------------------ */

/**
 * What is actually standing on the lot, and what the dealership wants
 * surfaced.
 *
 * This is the one hand-maintained half of the catalogue, and the only place
 * lot state is written. Anything not named here is a plan the dealership
 * orders in, and defaults to `to-order` — "Available to order" — below.
 *
 * Keys are slugs in the generated catalogue. A key that matches no plan is
 * caught by `npm run lint` (see `scripts/check-data.mjs`), so a model code
 * that changes upstream fails loudly instead of silently dropping a home off
 * the lot.
 */
const lotState: Record<string, Partial<Listing>> = {
  /* Kept by hand: the dealership's own list of what is on Melba Ln and what
     is on its way. Everything not named here is a plan Maxey orders in and
     carries no badge at all — `to-order` is the silent default. */

  /* On the lot — open to walk through. Featured, so they lead the homepage. */
  "mini-series-tulip": { status: "available", onLot: true, featured: true },
  "mini-series-buttercup": { status: "available", onLot: true, featured: true },
  "prime-series-2856h32p01": { status: "available", onLot: true, featured: true },
  "prime-series-2876h53p01": { status: "available", onLot: true, featured: true },
  /* CHPR3276H42P03, 2,305 sq ft, on the lot. The feed's other listing of
     this model ("Prime 3276H42P03", 1,700 sq ft) is dropped in the importer
     (`DROPPED`). */
  "prime-series-3276h42p03": { status: "available", onLot: true, featured: true },
  "the-red-river": { status: "available", onLot: true, featured: true },
  "the-swisher": { status: "available", onLot: true, featured: true },
  "origin-series-aspen": { status: "available", onLot: true, featured: true },
  "origin-series-sycamore": { status: "available", onLot: true, featured: true },
  "origin-series-oak": { status: "available", onLot: true, featured: true },
  "origin-series-dogwood": {
    status: "available",
    onLot: true,
    featured: true,
    alsoSizeCategories: ["single"],
  },
};

/**
 * The catalogue as the site sees it: the manufacturers' published facts, with
 * the dealership's lot state laid over the top.
 */
/**
 * Whether the site prints prices. Off: Maxey quotes every home by phone, so
 * no price, sale price or payment appears anywhere — each card and page says
 * "Call for pricing", and the price filter, the price sorts and the payment
 * calculator drop out on their own. The figures stay in the generated
 * catalogue; set this to true and they come back.
 */
export const SHOW_PRICES = false;

export const listings: Listing[] = catalogue.map(({ price, wasPrice, ...entry }) => ({
  ...entry,
  ...(SHOW_PRICES ? { price, wasPrice } : {}),
  /* A plan the dealership can order but does not stock. Anything standing on
     the lot overrides this from `lotState`. */
  status: "to-order" as ListingStatus,
  ...lotState[entry.slug],
}));


/* ------------------------------------------------------------------ *
 * Accessors
 * ------------------------------------------------------------------ */

export function getListing(slug: string): Listing | undefined {
  return listings.find((l) => l.slug === slug);
}

export function getPlan(listing: Listing): FloorPlan | undefined {
  return listing.planId ? floorPlans[listing.planId] : undefined;
}

/**
 * The order builders are shown in wherever the site lists homes without being
 * asked to sort them: Clayton first, Marathon second, Champion's Prime line
 * after. A builder not named here goes last.
 */
export const builderOrder = ["Clayton", "Marathon Homes", "Champion Homes"];

export function builderRank(listing: Listing): number {
  const i = builderOrder.indexOf(listing.builder ?? "");
  return i === -1 ? builderOrder.length : i;
}

export function featuredListings(): Listing[] {
  return listings.filter((l) => l.featured).sort((a, b) => builderRank(a) - builderRank(b));
}

/**
 * The homes a buyer looking at this one would compare it with, minus the one
 * being viewed.
 *
 * Width outranks everything: somebody on a single wide's page is shopping
 * single wides, and a double from the same series is a different purchase.
 * Then the bedroom count, then the series and the builder, then the size.
 * A home standing on the lot wins a tie, because it is the one they can
 * drive over and compare in person.
 */
export function relatedListings(listing: Listing, count = 3): Listing[] {
  const size = sizeCategoryOf(listing);
  const scored = listings
    .filter((l) => l.slug !== listing.slug && l.status !== "sold")
    .map((l) => ({
      listing: l,
      score:
        (inSizeCategory(l, size) ? 4 : 0) +
        (l.beds === listing.beds ? 3 : 0) +
        (l.series && l.series === listing.series ? 2 : 0) +
        (l.builder && l.builder === listing.builder ? 1 : 0) +
        (l.communitySlug && l.communitySlug === listing.communitySlug ? 2 : 0) +
        (listing.sqft > 0 && Math.abs(l.sqft - listing.sqft) < 250 ? 2 : 0) +
        (l.onLot ? 0.5 : 0),
    }))
    .sort((a, b) => b.score - a.score);
  return scored.slice(0, count).map((s) => s.listing);
}

/**
 * The name a buyer would say out loud.
 *
 * The feeds name homes the way a manufacturer files them — "Origin Series /
 * MAPLE", "Prime Series / Barkley 1656H22P01" — which is accurate and reads
 * like a part number in a page title. Where the name after the slash is a
 * word, it becomes "The Maple"; where it is only a model code, the series
 * stays on the front so the code still means something. Names that are
 * already words ("The Swisher") pass through untouched.
 *
 * The series and the model code are not lost: both are on every card and
 * in every specification table.
 */
export function homeTitle(listing: Listing): string {
  const m = listing.name.match(/^(.+?) Series \/ (.+)$/);
  if (!m) return listing.name;
  const word = m[2].trim().match(/^([A-Za-z]+)(?:\s|$)/);
  if (word) return `The ${word[1][0].toUpperCase()}${word[1].slice(1).toLowerCase()}`;
  return `${m[1]} ${m[2].trim()}`;
}

/** "3 bed, 2 bath double wide" — the line under a home's name. */
export function homeSpecLine(listing: Listing): string {
  return `${listing.beds} bed, ${listing.baths} bath ${sizeCategoryNouns[sizeCategoryOf(listing)]}`;
}

export const statusLabels: Record<ListingStatus, string> = {
  available: "Available",
  /* The catalogue's default: a home the dealership can build for you, not
     one standing on the lot today. Shown in the spec table, never as a
     badge. */
  "to-order": "Available to order",
  pending: "Sale pending",
  sold: "Sold",
  "coming-soon": "Coming soon",
};

export const sectionLabels: Record<Sections, string> = {
  single: "Single-section",
  double: "Double-section",
  triple: "Triple-section",
};

/**
 * Series whose name is a bare product code and wants the noun after it —
 * "NETR" reads as a typo, "NETR Series" reads as a line. Everything else in
 * this catalogue is already a phrase a buyer would say out loud ("Main
 * Street", "Single-Section", "Cabin/Chalet") and is left alone: "Single-
 * Section Series" is worse English than "Single-Section".
 */
const SERIES_TAKING_SUFFIX = new Set(["NETR"]);

/** A series rendered as a label. */
export function seriesLabel(series: string): string {
  if (/\b(series|collection)$/i.test(series)) return series;
  return SERIES_TAKING_SUFFIX.has(series) ? `${series} Series` : series;
}

/**
 * How the home is built and inspected, as a buyer would pick it off a filter.
 *
 * This is the "home type" question, and it is not the width question: a
 * modular can be as wide as a double-section manufactured home and is still a
 * different animal — state code rather than HUD code, inspected by the state,
 * appraised and titled as real property.
 */
export const constructionLabels: Record<Construction, string> = {
  manufactured: "Manufactured",
  modular: "Modular",
};

export const constructionOrder: Construction[] = ["manufactured", "modular"];

export const sectionsOrder: Sections[] = ["single", "double", "triple"];

export const styleOrder: ArchStyle[] = [
  "farmhouse",
  "craftsman",
  "modern",
  "coastal",
  "lodge",
  "ranch",
];

export const styleLabels: Record<ArchStyle, string> = {
  farmhouse: "Modern farmhouse",
  craftsman: "Craftsman",
  modern: "Modern",
  coastal: "Coastal cottage",
  lodge: "Mountain lodge",
  ranch: "Ranch",
};

/** Series present in the catalogue, so the facet list follows the data. */
export const seriesList: string[] = [
  ...new Set(listings.map((l) => l.series).filter((s): s is string => Boolean(s))),
].sort();

const priced = listings.filter((l): l is Listing & { price: number } => l.price !== undefined);

/** Whether any home carries a price at all — the price UI hides when none do. */
export const hasPrices = priced.length > 0;

export const priceBounds = {
  min: hasPrices ? Math.min(...priced.map((l) => l.price)) : 0,
  max: hasPrices ? Math.max(...priced.map((l) => l.price)) : 0,
};

/* ------------------------------------------------------------------ *
 * Size categories
 * ------------------------------------------------------------------ */

/**
 * The buckets a buyer actually shops by — tiny, single, double, triple, mods.
 *
 * A note on how these are decided, because it matters. The obvious approach
 * is to sort purely on square footage, and plenty of dealership sites do
 * exactly that. It produces a lie: a 1,000-square-foot double-section home
 * filed under "Single wide" is a claim about its width, and it is wrong.
 *
 * So width comes from `sections`, which is the field that actually records
 * it, and square footage is only used for the tiny bucket and as the
 * fallback for a home whose `sections` was never filled in. The footprint
 * ranges shown under each label are computed from the homes really in that
 * bucket rather than being printed from a table, so they cannot drift away
 * from the catalogue.
 *
 * `modular` is the exception, and deliberately so: it is checked before any
 * width or footprint rule, because a modular is not a width at all. It is a
 * different code, a different inspection and a different appraisal, and a
 * buyer shopping for one is not comparing it to a 28-wide. Pleasant Valley's
 * plans land here whatever their footprint, which is what keeps the
 * double-section manufactured homes together under "Double wide".
 */
export type SizeCategory = "tiny" | "single" | "double" | "triple" | "modular";

/** Anything under this is a tiny home whatever its section count. */
const TINY_MAX_SQFT = 800;

/* Only reached by a home with no `sections` value — see the note above. */
const SQFT_FALLBACK: [number, SizeCategory][] = [
  [TINY_MAX_SQFT, "tiny"],
  [1200, "single"],
  [2000, "double"],
];

export function sizeCategoryOf(listing: Listing): SizeCategory {
  /* Before everything else: the seller's own classification, where it has
     one. See the note on `sizeCategory` — a derived bucket that contradicts
     the dealership is a claim about width that nobody made. */
  if (listing.sizeCategory) return listing.sizeCategory;
  /* Then: a modular is a build standard, not a width. */
  if (listing.construction === "modular") return "modular";
  if (listing.sqft < TINY_MAX_SQFT) return "tiny";
  if (listing.sections) return listing.sections;
  const match = SQFT_FALLBACK.find(([ceiling]) => listing.sqft < ceiling);
  return match ? match[1] : "triple";
}

/** Whether a home shows under a size bucket — its own, or one it is also filed under. */
export function inSizeCategory(listing: Listing, id: SizeCategory): boolean {
  return sizeCategoryOf(listing) === id || !!listing.alsoSizeCategories?.includes(id);
}

export const sizeCategoryLabels: Record<SizeCategory, string> = {
  tiny: "Tiny home",
  single: "Single wide",
  double: "Double wide",
  triple: "Triple wide",
  modular: "Mods",
};

/** The bucket as a noun in a sentence — "a 3 bed, 2 bath double wide". */
export const sizeCategoryNouns: Record<SizeCategory, string> = {
  tiny: "tiny home",
  single: "single wide",
  double: "double wide",
  triple: "triple wide",
  modular: "modular home",
};

/** The longer label, for the page heading a bucket links to. */
export const sizeCategoryDescriptions: Record<SizeCategory, string> = {
  tiny: "Under 800 square feet, on one section.",
  single: "One section, delivered whole and set on your site.",
  double: "Two sections, joined on site — the most common home we set.",
  triple: "Three sections, for the widest floor plans we can deliver.",
  modular:
    "Built to the same state building code as a site-built house, inspected by the state and appraised as real property. Every one is built to order.",
};

/* The glyph on each bucket's button. Emoji rather than drawn icons on
   purpose: there is no icon set with four house silhouettes that read as
   "wider than the last one" at 32 pixels, and these do. Swap them for an
   `Icon` if a deployment would rather not use emoji. */
export const sizeCategoryGlyphs: Record<SizeCategory, string> = {
  tiny: "🏠",
  single: "🏡",
  double: "🏘️",
  triple: "🏰",
  modular: "🏗️",
};

export const sizeCategoryOrder: SizeCategory[] = [
  "tiny",
  "single",
  "double",
  "triple",
  "modular",
];

/**
 * Which buckets this dealership shows, independent of what is in them.
 *
 * Visibility used to be derived purely from the counts: a bucket with no
 * homes in it was not rendered. That is the right default — it stops a lot
 * with no triple-wides advertising a button that leads to an empty page —
 * but it cannot express the state this site is actually in. With the
 * catalogue empty, every count is zero, so a count-driven row renders
 * nothing at all and a visitor is given no way into the catalogue and no idea
 * what kind of homes are sold here.
 *
 * maxeycustomhomes.com answers this the same way, and this list is its
 * `homeTypeConfig` read off the live site: Tiny Home, Single Wide and Double
 * Wide are enabled, Triple Wide is disabled, and it has no modular category
 * at all. Its buttons render over "0 homes available" — the shape of the
 * range is a standing claim about what the business sells, and it survives
 * having nothing in stock this week.
 *
 * So the two rules compose: a bucket appears when it is enabled here, and an
 * enabled bucket shows its footprint range and count only once it has homes
 * to measure. Turning one off is how you stop advertising a size you do not
 * sell; leaving one on with nothing in it says "we sell these, none in stock
 * today", which is a different and equally honest statement.
 */
export const sizeCategoryEnabled: Record<SizeCategory, boolean> = {
  tiny: true,
  single: true,
  double: true,
  /* Off, as on Maxey's own site. */
  triple: false,
  /* Off: Maxey has no modular category. Turn this on if the dealership starts
     retailing state-code modulars — the bucket keys off `construction`
     rather than width, so it needs no other change. */
  modular: false,
};

/** The buckets this deployment shows, in order. */
export const enabledSizeCategories: SizeCategory[] = sizeCategoryOrder.filter(
  (id) => sizeCategoryEnabled[id],
);

export type SizeCategoryFacet = {
  id: SizeCategory;
  label: string;
  /** How many homes are in it. Zero is a real answer — see the note on
      `sizeCategoryEnabled` — and the button still renders, without a count. */
  count: number;
  /** The real footprint range of the homes in it, e.g. "812–1,144 sq ft". */
  range?: string;
  /** The glyph on the button. */
  glyph: string;
};

/**
 * The buckets, measured against whatever catalogue is passed in.
 *
 * Only the enabled ones — see `sizeCategoryEnabled`. A `count` of zero is a
 * real answer here rather than a reason to drop the bucket, so callers get
 * every enabled bucket and decide for themselves what to draw at zero.
 */
export function sizeCategoryFacets(from: Listing[] = listings): SizeCategoryFacet[] {
  return enabledSizeCategories.map((id) => {
    const inBucket = from.filter((l) => inSizeCategory(l, id));
    /* Only homes whose footprint is actually published. A zero means nobody
       said, and letting one into the range prints "0–1,813 sq ft". */
    const sizes = inBucket.map((l) => l.sqft).filter((n) => n > 0);
    const low = Math.min(...sizes);
    const high = Math.max(...sizes);
    return {
      id,
      label: sizeCategoryLabels[id],
      glyph: sizeCategoryGlyphs[id],
      count: inBucket.length,
      range: sizes.length
        ? low === high
          ? `${low.toLocaleString()} sq ft`
          : `${low.toLocaleString()}–${high.toLocaleString()} sq ft`
        : undefined,
    };
  });
}
