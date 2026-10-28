import { z } from "zod";
import { discountPercent, formatPrice } from "@/lib/pricing";

// Landing page content, stored as JSON in landingPage.content. No database
// access here, so the admin editor can use it in the browser. Every section is
// optional and renders only when it has content, so a page can start from the
// product's own details and grow section by section in admin.

const text = (max: number) => z.string().trim().max(max).catch("");
const list = <T extends z.ZodTypeAny>(item: T, max: number) => z.array(item).max(max).catch([]);

/** Page sections below the hero, in their default order. */
export const SECTION_KEYS = ["products", "pain", "forYou", "inside", "bonuses", "testimonials", "value", "guarantee", "faq", "offers", "closing", "ratings"] as const;
export type SectionKey = (typeof SECTION_KEYS)[number];
/** A fixed section, or one of the page's own custom sections ("block:<id>"). */
export type SectionRef = SectionKey | `block:${string}`;
const BLOCK_PREFIX = "block:";
export const blockKey = (id: string) => `${BLOCK_PREFIX}${id}` as const;
export const blockIdOf = (key: SectionRef) => (key.startsWith(BLOCK_PREFIX) ? key.slice(BLOCK_PREFIX.length) : null);

export const SECTION_NAMES: Record<SectionKey, string> = {
  products: "Products in the combo",
  pain: "Pain points",
  forYou: "Who it's for",
  inside: "What's inside",
  bonuses: "Bonuses",
  testimonials: "Testimonials",
  value: "Everything you get (value summary)",
  guarantee: "Guarantee",
  faq: "FAQ",
  offers: "Packs & buy buttons",
  closing: "Closing",
  ratings: "Ratings summary",
};

/** Small fixed texts around the page. Empty in content = use the default. */
export const DEFAULT_LABELS = {
  heroTrust: "Instant download · Lifetime access · Secure UPI / card payment",
  countdown: "Offer ends in",
  insideEyebrow: "The guide",
  bonusesEyebrow: "Included free",
  bonusTag: "Bonus",
  bonusWorth: "Worth",
  bonusFree: "free",
  testimonialsEyebrow: "Real results",
  valueTitle: "Everything you get",
  valueIncluded: "Lifetime access & instant download",
  valueTotal: "Total value",
  valueToday: "Today",
  faqEyebrow: "Questions",
  faqTitle: "Frequently asked",
  offersEyebrow: "Get instant access",
  offersTitle: "Choose your pack",
  offersTitleSingle: "Start today",
  comboButton: "Get the combo",
  offersNote: "",
  included: "Included",
  youSave: "You save",
  percentOff: "off",
  productsEyebrow: "Everything in the combo",
  productsTitle: "What you get",
  buySingle: "Buy just this",
  freeSample: "See a free preview",
  seeAll: "See everything inside",
  ratingsTitle: "Ratings",
  ratingsCount: "ratings",
} as const;
export type LabelKey = keyof typeof DEFAULT_LABELS;

export const LANGUAGES = { en: "English", ml: "Malayalam (മലയാളം)" } as const;

export const landingContentSchema = z.object({
  /** Page language, for the lang attribute (screen readers, fonts, translation prompts). */
  language: z.enum(["en", "ml"]).catch("en"),
  /** Top bar, e.g. "Launch price ends Sunday". */
  announcement: text(160),
  /** Real offer deadline (ISO). A countdown shows until then and disappears after. */
  offerEndsAt: z.string().datetime({ offset: true }).nullable().catch(null),
  eyebrow: text(80),
  headline: text(200),
  subheadline: text(600),
  heroBullets: list(text(160), 8),
  /** Replaces the product cover in the hero. */
  heroImageUrl: text(500),
  /** A video (e.g. a sales video) shown in the hero instead of the image. */
  heroVideoUrl: text(500),
  ctaLabel: text(40),

  painTitle: text(160),
  painPoints: list(text(300), 20),
  /** A wide image shown above the pain points. */
  painImageUrl: text(500),

  forYouTitle: text(160),
  forYou: list(text(300), 20),
  /** A wide image shown above the "for you" reasons. */
  forYouImageUrl: text(500),

  insideTitle: text(160),
  inside: list(z.object({
    title: text(300),
    description: text(600),
    /** Small label above the title, e.g. "Week 1 • Self-image". */
    tag: text(120),
    imageUrl: text(500),
  }), 30),

  bonusesTitle: text(160),
  bonuses: list(z.object({ title: text(160), description: text(600), value: z.number().int().min(0).max(10_000_000).catch(0), imageUrl: text(500) }), 10),

  testimonialsTitle: text(160),
  testimonials: list(z.object({ name: text(80), text: text(1000), imageUrl: text(500), videoUrl: text(500) }), 30),

  guaranteeTitle: text(160),
  guaranteeText: text(1000),

  faqs: list(z.object({ question: text(300), answer: text(2000) }), 30),

  closingTitle: text(200),
  closingText: text(1000),

  /**
   * The page's own sections (a story, principles, a comparison…), placed
   * anywhere in the order as "block:<id>". Every part is optional, shown in
   * this order: image, text, quote, points, columns, text after, button.
   */
  blocks: list(z.object({
    id: z.string().regex(/^[a-z0-9-]{1,40}$/).catch(""),
    eyebrow: text(80),
    title: text(300),
    imageUrl: text(500),
    body: text(5000),
    quote: text(1000),
    points: list(z.object({ title: text(300), text: text(1000) }), 20),
    pointStyle: z.enum(["number", "check", "cross", "bullet"]).catch("bullet"),
    /** Side-by-side cards, e.g. "Nice guy · Bad boy · The sweet spot". */
    columns: list(z.object({
      tag: text(80),
      title: text(160),
      tone: z.enum(["bad", "good"]).catch("bad"),
      points: list(text(800), 15),
      note: text(500),
    }), 3),
    after: text(5000),
    showButton: z.boolean().catch(false),
  }), 20),

  /** Contact links at the very bottom of the page (Telegram, Instagram, email…). */
  footer: z.object({
    brand: text(80),
    tagline: text(160),
    links: list(z.object({ label: text(80), url: text(500) }), 10),
    note: text(300),
  }).catch({ brand: "", tagline: "", links: [], note: "" }),

  /** Section order and visibility; missing sections are appended, shown. */
  sections: list(z.object({
    key: z.union([z.enum(SECTION_KEYS), z.custom<`block:${string}`>((v) => typeof v === "string" && /^block:[a-z0-9-]{1,40}$/.test(v))]),
    visible: z.boolean().catch(true),
  }), 40),
  labels: z.object(Object.fromEntries(Object.keys(DEFAULT_LABELS).map((k) => [k, text(200)])) as Record<LabelKey, ReturnType<typeof text>>).partial().catch({}),
  display: z.object({
    heroPrice: z.boolean().catch(true),
    heroRating: z.boolean().catch(true),
    stickyBar: z.boolean().catch(true),
  }).catch({ heroPrice: true, heroRating: true, stickyBar: true }),

  /**
   * Set for a combo page: the page sells this combo (`productId` then just
   * holds its first product). Every product is shown with its details and can
   * be bought on its own, or all together at the combo price.
   */
  comboOfferId: z.string().max(100).nullable().catch(null),
  /**
   * Combo page only: this page's own wording for a product's description and
   * points (e.g. in the page's language). Empty fields use the product's own.
   */
  productDetails: list(z.object({
    productId: z.string().max(100),
    description: text(3000),
    points: list(text(300), 20),
  }), 10),
  /** Combos offered as "packs" next to the single product, in this order. */
  offerIds: list(z.string().max(100), 10),
  /** Extra products offered as one-click add-ons at checkout. */
  addOnProductIds: list(z.string().max(100), 10),
});

export type LandingContent = z.infer<typeof landingContentSchema>;

/**
 * Every section exactly once: saved order first, then any new ones (visible).
 * Custom sections that were deleted drop out; new ones go at the end.
 */
export function sectionOrder(content: Pick<LandingContent, "sections" | "blocks">): { key: SectionRef; visible: boolean }[] {
  const blockKeys = content.blocks.filter((b) => b.id).map((b) => blockKey(b.id));
  const valid = new Set<SectionRef>([...SECTION_KEYS, ...blockKeys]);
  const seen = new Set<SectionRef>();
  const ordered = content.sections.filter((s) => valid.has(s.key) && !seen.has(s.key) && seen.add(s.key));
  // Sections added later stay hidden on existing pages until switched on.
  const missing = [...SECTION_KEYS, ...blockKeys].filter((k) => !seen.has(k)).map((key) => ({ key, visible: !OFF_BY_DEFAULT.has(key) }));
  return [...ordered, ...missing];
}

const OFF_BY_DEFAULT = new Set<SectionRef>(["ratings"]);

/** The section's name in the admin layout list. */
export function sectionName(content: Pick<LandingContent, "blocks">, key: SectionRef) {
  const id = blockIdOf(key);
  if (!id) return SECTION_NAMES[key as SectionKey];
  const block = content.blocks.find((b) => b.id === id);
  return `Custom: ${block?.title || block?.eyebrow || "untitled"}`;
}

export function label(content: Pick<LandingContent, "labels">, key: LabelKey) {
  return content.labels[key]?.trim() || DEFAULT_LABELS[key];
}

export function parseLandingContent(raw: string | null | undefined): LandingContent {
  let json: unknown = {};
  try { json = JSON.parse(raw || "{}"); } catch { /* fall back to empty content */ }
  return landingContentSchema.parse(json && typeof json === "object" ? json : {});
}

export function defaultLandingContent(product: { name: string; description: string | null }, features: string[]): LandingContent {
  return landingContentSchema.parse({
    headline: product.name,
    subheadline: product.description ?? "",
    heroBullets: features.slice(0, 4),
    ctaLabel: "Get instant access",
    insideTitle: "What's inside",
    inside: features.map((f) => ({ title: f, description: "" })),
    guaranteeTitle: "Instant, lifetime access",
    guaranteeText: "Pay once and download straight away. Your files stay available on the My Orders page whenever you need them.",
    faqs: [
      { question: "How do I get it after paying?", answer: "Your download unlocks on the confirmation page the moment payment is confirmed, and the link is emailed to you too." },
      { question: "Do I need an account?", answer: "No. Just your email — you can find every purchase later under My Orders." },
    ],
  });
}

export function defaultComboLandingContent(offer: { id: string; name: string; description: string | null; items: { name: string }[] }): LandingContent {
  return landingContentSchema.parse({
    comboOfferId: offer.id,
    headline: offer.name,
    subheadline: offer.description ?? `${offer.items.length} products together for one price — or pick just the one you need.`,
    heroBullets: offer.items.map((i) => i.name),
    ctaLabel: "Get the combo",
    guaranteeTitle: "Instant, lifetime access",
    guaranteeText: "Pay once and download straight away. Your files stay available on the My Orders page whenever you need them.",
    faqs: [
      { question: "Can I buy just one of these?", answer: "Yes. Every product has its own buy button — the combo simply saves you money when you want them all." },
      { question: "How do I get the files after paying?", answer: "Your downloads unlock on the confirmation page the moment payment is confirmed, and the links are emailed to you too." },
      { question: "Do I need an account?", answer: "No. Just your email — you can find every purchase later under My Orders." },
    ],
  });
}

export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Fill live price placeholders in landing copy, so text such as the top bar
 * never goes stale when the product's price changes:
 * {price} → ₹499, {originalPrice} → ₹2,599, {percentOff} → 81.
 */
export function fillPricePlaceholders(text: string, product: { price: number; originalPrice: number | null }) {
  const percentOff = discountPercent(product.price, product.originalPrice);
  return text
    .replaceAll("{price}", formatPrice(product.price))
    .replaceAll("{originalPrice}", formatPrice(percentOff !== null ? product.originalPrice! : product.price))
    .replaceAll("{percentOff}", String(percentOff ?? 0));
}
