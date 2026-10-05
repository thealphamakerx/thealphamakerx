import { Check, ChevronDown, Eye, FileText, Gift, ShieldCheck, Star, X } from "lucide-react";
import { Fragment } from "react";
import { siteConfig } from "@/config/site";
import { db } from "@/lib/db";
import { getProductBySlug } from "@/lib/products";
import { getActiveOffer, getActiveOffers } from "@/lib/offers";
import { offerPack, productPack } from "@/lib/checkout-options";
import { discountPercent, formatPrice } from "@/lib/pricing";
import { formatBytes } from "@/lib/product-file-kinds";
import { fillPricePlaceholders, label as labelOf, sectionOrder, type LabelKey, type LandingContent, type SectionKey } from "@/lib/landing-content";
import { Countdown } from "./countdown";
import { SmartImage } from "@/components/media/smart-image";
import { videoPoster, withTransform } from "@/lib/media";
import { StickyCta } from "./sticky-cta";
import { CheckoutLink, LandingTracker } from "./tracking";

type LandingPageRecord = { slug: string; productId: string; isActive: boolean; content: LandingContent };

export async function loadLanding(page: LandingPageRecord) {
  const { content } = page;
  // Only a deadline still in the future is shown; after it passes the countdown disappears.
  const endsAt = content.offerEndsAt && Date.parse(content.offerEndsAt) > Date.now() ? content.offerEndsAt : null;

  if (content.comboOfferId) {
    // A combo page: every product in the combo, with its full details.
    const offer = await getActiveOffer({ id: content.comboOfferId });
    if (!offer) return null;
    const products = (await Promise.all(offer.items.map((i) => getProductBySlug(i.slug))))
      .filter((d): d is NonNullable<typeof d> => !!d)
      .map((d) => {
        // The page's own wording for the product, where it has any.
        const own = content.productDetails.find((x) => x.productId === d.product.id);
        return {
          ...d,
          product: { ...d.product, description: own?.description || d.product.description },
          features: own?.points.length ? own.points.map((label, i) => ({ id: `own-${i}`, label })) : d.features,
        };
      });
    const count = products.reduce((sum, d) => sum + d.ratingSummary.count, 0);
    const average = count ? products.reduce((sum, d) => sum + d.ratingSummary.average * d.ratingSummary.count, 0) / count : 0;
    return {
      product: products[0].product,
      images: [],
      features: [],
      ratingSummary: { average, count },
      offers: [],
      endsAt,
      combo: { offer, products },
    };
  }

  const productRow = await db.orm.public.Product.first({ id: page.productId });
  if (!productRow) return null;
  const detail = await getProductBySlug(productRow.slug);
  if (!detail) return null;

  const allOffers = content.offerIds.length ? await getActiveOffers() : [];
  const offers = content.offerIds
    .map((id) => allOffers.find((o) => o.id === id))
    .filter((o): o is NonNullable<typeof o> => !!o);

  return { ...detail, offers, endsAt, combo: null };
}

/** "PDF · 2.4 MB" for the file a product delivers, when it's an uploaded file. */
function fileLabel(product: { digitalFileName: string | null; digitalFileSize: number | null }) {
  const extension = product.digitalFileName?.split(".").pop()?.toUpperCase();
  if (!extension) return null;
  return [extension, product.digitalFileSize ? formatBytes(product.digitalFileSize) : null].filter(Boolean).join(" · ");
}

/** Feature lines shown on a combo product's card before "see all". */
const FEATURES_SHOWN = 5;

type Loaded = NonNullable<Awaited<ReturnType<typeof loadLanding>>>;

function Section({ id, eyebrow, title, children, className = "" }: { id?: string; eyebrow?: string; title?: string; children: React.ReactNode; className?: string }) {
  return (
    <section id={id} className={`mx-auto w-full max-w-3xl px-4 py-10 sm:px-5 sm:py-20 ${className}`}>
      {eyebrow && <p className="lp-eyebrow mb-3 text-center">{eyebrow}</p>}
      {title && <h2 className="lp-heading mb-6 text-center sm:mb-10">{title}</h2>}
      {children}
    </section>
  );
}

export function LandingView({ page, data }: { page: LandingPageRecord; data: Loaded }) {
  const { content } = page;
  const { product, images, ratingSummary, offers, features, endsAt, combo } = data;
  const t = (key: LabelKey) => labelOf(content, key);
  // What the page headlines: the combo on a combo page, otherwise the product.
  const sale = combo
    ? { name: combo.offer.name, price: combo.offer.price, originalPrice: combo.offer.compareAt > combo.offer.price ? combo.offer.compareAt : null }
    : { name: product.name, price: product.price, originalPrice: product.originalPrice };
  const cover = content.heroImageUrl ? { url: content.heroImageUrl, alt: content.headline || sale.name } : images[0];
  const comboCovers = combo && !content.heroImageUrl
    ? combo.products.flatMap((d) => (d.images[0] ? [{ url: d.images[0].url, alt: d.images[0].alt ?? d.product.name }] : []))
    : [];
  const percentOff = discountPercent(sale.price, sale.originalPrice);
  const announcement = fillPricePlaceholders(content.announcement, sale);
  const cta = content.ctaLabel || "Get instant access";
  const inside = content.inside.length || combo ? content.inside : features.map((f) => ({ title: f.label, description: "" }));
  const bonusValue = content.bonuses.reduce((sum, b) => sum + b.value, 0);
  const valueItems = combo
    ? combo.products.map((d) => ({ id: d.product.id, name: d.product.name, value: d.product.originalPrice ?? d.product.price }))
    : [{ id: product.id, name: product.name, value: product.originalPrice ?? product.price }];
  const worth = valueItems.reduce((sum, i) => sum + i.value, 0) + bonusValue;
  const packs = combo
    ? [offerPack(combo.offer), ...combo.products.map((d) => productPack(d.product))]
    : [productPack(product), ...offers.map(offerPack)];
  const bonusItems = content.bonuses.map((b, j) => ({ productId: `bonus-${j}`, name: b.title }));
  const packIncludes = (pack: (typeof packs)[number]) => combo
    // A single product's card already carries its name; only the combo lists contents.
    ? pack.kind === "offer" ? [...(pack.includes ?? []), ...bonusItems] : []
    : pack.includes ?? [{ productId: product.id, name: product.name }, ...bonusItems];
  const sections = sectionOrder(content).filter((s) => s.visible);
  const offersShown = sections.some((s) => s.key === "offers");
  const offerSlugs = new Map([...offers, ...(combo ? [combo.offer] : [])].map((o) => [o.id, o.slug]));
  const productSlugs = new Map(combo ? combo.products.map((d) => [d.product.id, d.product.slug]) : [[product.id, product.slug]]);
  // Buying happens on the main store; the link carries the landing slug (and, via
  // CheckoutLink, the visitor id and ad tags) so the sale is attributed to this page.
  const checkoutHref = (pack: { kind: "product" | "offer"; id: string }) =>
    `${siteConfig.url}/checkout?${pack.kind === "offer" ? `offer=${encodeURIComponent(offerSlugs.get(pack.id)!)}` : `product=${encodeURIComponent(productSlugs.get(pack.id)!)}`}&lp=${encodeURIComponent(page.slug)}`;
  const singlePack = packs.length === 1;
  // Several packs: buttons scroll to the pack choice. One pack, or the pack section hidden: straight to checkout.
  const direct = singlePack || !offersShown;

  const ctaButton = (id?: string) => {
    const text = <>{cta} — {formatPrice(sale.price)}</>;
    const className = "lp-cta h-14 w-full px-8 text-base sm:w-auto";
    return direct
      ? <CheckoutLink id={id} href={checkoutHref(packs[0])} className={className}>{text}</CheckoutLink>
      : <a id={id} href="#offers" className={className}>{text}</a>;
  };
  const check = <Check className="mt-0.5 size-5 shrink-0 text-chart" aria-hidden="true" />;

  const stars = (className: string) => (
    <span className={`flex text-chart ${className}`} aria-hidden="true">
      {Array.from({ length: 5 }, (_, i) => <Star key={i} className="size-4 fill-current" />)}
    </span>
  );

  const featureItem = (f: { id: string; label: string }) => (
    <li key={f.id} className="flex items-start gap-2"><Check className="mt-0.5 size-4 shrink-0 text-chart" aria-hidden="true" />{f.label}</li>
  );

  // A wide mood image above a section's list; decorative, so no alt text.
  const sectionImage = (url: string) => url && (
    // eslint-disable-next-line @next/next/no-img-element -- image of unknown aspect; ImageKit resizes it
    <img src={withTransform(url, "w-1200")} alt="" loading="lazy" className="lp-card mb-5 block h-auto w-full" />
  );

  const render: Record<SectionKey, () => React.ReactNode> = {
    products: () => combo && (
      <Section eyebrow={t("productsEyebrow")} title={t("productsTitle")}>
        <ol className="flex flex-col gap-5">
          {combo.products.map(({ product: p, images: pImages, features: pFeatures, ratingSummary: pRating }, i) => {
            const pOff = discountPercent(p.price, p.originalPrice);
            const file = fileLabel(p);
            return (
              <li key={p.id} className="lp-card flex flex-col overflow-hidden sm:flex-row">
                {pImages[0] && (
                  // Natural aspect ratio, so portrait and landscape covers both show uncropped.
                  <div className="relative self-start sm:w-64 sm:shrink-0 sm:p-4 sm:pr-0">
                    {/* eslint-disable-next-line @next/next/no-img-element -- cover of unknown aspect; ImageKit resizes it */}
                    <img src={withTransform(pImages[0].url, "w-600")} alt={pImages[0].alt ?? p.name} loading="lazy" className="block h-auto w-full sm:rounded-xl" />
                    <span className="lp-number absolute top-3 left-3 sm:top-6 sm:left-6 rounded-full bg-background/85 px-2.5 py-1.5 text-lg backdrop-blur">{String(i + 1).padStart(2, "0")}</span>
                  </div>
                )}
                <div className="flex min-w-0 flex-1 flex-col gap-3 p-5 sm:p-6">
                  <div className="flex flex-wrap items-center gap-2">
                    {!pImages[0] && <span className="lp-number">{String(i + 1).padStart(2, "0")}</span>}
                    <h3 className="text-lg font-semibold sm:text-xl">{p.name}</h3>
                    {p.badge && <span className="rounded-full bg-primary px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary-foreground">{p.badge}</span>}
                  </div>
                  {pRating.count > 0 && (
                    <p className="flex items-center gap-2 text-xs text-muted-foreground">
                      {stars("")}
                      {pRating.average.toFixed(1)} · {pRating.count.toLocaleString("en-IN")} reviews
                    </p>
                  )}
                  {p.description && <p className="text-sm whitespace-pre-line text-muted-foreground">{p.description}</p>}
                  {pFeatures.length > 0 && (
                    <ul className="flex flex-col gap-1.5 text-sm">
                      {pFeatures.slice(0, FEATURES_SHOWN).map(featureItem)}
                    </ul>
                  )}
                  {pFeatures.length > FEATURES_SHOWN && (
                    <details className="group text-sm">
                      <summary className="flex cursor-pointer list-none items-center gap-1 font-medium text-chart [&::-webkit-details-marker]:hidden">
                        {t("seeAll")} (+{pFeatures.length - FEATURES_SHOWN})
                        <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
                      </summary>
                      <ul className="mt-1.5 flex flex-col gap-1.5">{pFeatures.slice(FEATURES_SHOWN).map(featureItem)}</ul>
                    </details>
                  )}
                  {file && (
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <FileText className="size-3.5" aria-hidden="true" /> {file} · instant download
                    </p>
                  )}
                  <div className="mt-auto flex flex-col gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-baseline gap-2">
                      <span className="text-2xl font-semibold tabular-nums">{formatPrice(p.price)}</span>
                      {pOff !== null && (
                        <>
                          <span className="text-sm text-muted-foreground line-through tabular-nums">{formatPrice(p.originalPrice!)}</span>
                          <span className="text-xs font-semibold text-success">{pOff}% {t("percentOff")}</span>
                        </>
                      )}
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      {p.previewFileKey && (
                        <a href={`${siteConfig.url}/api/preview/${p.id}`} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center gap-1.5 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
                          <Eye className="size-4" aria-hidden="true" /> {t("freeSample")}
                        </a>
                      )}
                      <CheckoutLink href={checkoutHref({ kind: "product", id: p.id })} className="lp-cta lp-cta-outline h-11 px-5 text-sm">
                        {t("buySingle")} — {formatPrice(p.price)}
                      </CheckoutLink>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
        {sale.originalPrice !== null && (
          <div className="lp-card lp-card-glow mt-6 flex flex-col items-center gap-3 p-6 text-center">
            <p className="text-sm text-muted-foreground">
              {t("valueTotal")} <span className="line-through tabular-nums">{formatPrice(sale.originalPrice)}</span>
              {" · "}{t("youSave")} <span className="font-semibold text-success tabular-nums">{formatPrice(sale.originalPrice - sale.price)}</span>
            </p>
            {ctaButton()}
          </div>
        )}
      </Section>
    ),

    pain: () => content.painPoints.length > 0 && (
      <Section title={content.painTitle || "Has this ever happened to you?"}>
        {sectionImage(content.painImageUrl)}
        <ul className="flex flex-col gap-3">
          {content.painPoints.map((p) => (
            <li key={p} className="lp-card flex items-start gap-3 p-4">
              <X className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden="true" />
              <span>{p}</span>
            </li>
          ))}
        </ul>
      </Section>
    ),

    forYou: () => content.forYou.length > 0 && (
      <Section title={content.forYouTitle || "This is for you if…"}>
        {sectionImage(content.forYouImageUrl)}
        <ul className="grid gap-3 sm:grid-cols-2">
          {content.forYou.map((p) => (
            <li key={p} className="lp-card flex items-start gap-3 p-4">{check}<span>{p}</span></li>
          ))}
        </ul>
      </Section>
    ),

    inside: () => inside.length > 0 && (
      <Section eyebrow={t("insideEyebrow")} title={content.insideTitle || "What's inside"}>
        <ol className="flex flex-col gap-3">
          {inside.map((item, i) => (
            <li key={`${item.title}-${i}`} className="lp-card flex gap-4 p-5">
              <span className="lp-number shrink-0">{String(i + 1).padStart(2, "0")}</span>
              <span className="flex flex-col gap-1">
                <span className="font-semibold">{item.title}</span>
                {item.description && <span className="text-sm text-muted-foreground">{item.description}</span>}
              </span>
            </li>
          ))}
        </ol>
      </Section>
    ),

    bonuses: () => content.bonuses.length > 0 && (
      <Section eyebrow={t("bonusesEyebrow")} title={content.bonusesTitle || "Bonuses you get today"}>
        <div className="grid gap-4 sm:grid-cols-2">
          {content.bonuses.map((b, i) => (
            <div key={`${b.title}-${i}`} className="lp-card lp-card-glow flex flex-col gap-2 overflow-hidden p-5">
              {b.imageUrl && (
                <div className="relative -mx-5 -mt-5 mb-2 aspect-video bg-muted">
                  <SmartImage src={b.imageUrl} alt="" fill sizes="(min-width: 640px) 360px, 90vw" className="object-cover" />
                </div>
              )}
              <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-accent-foreground">
                <Gift className="size-4" aria-hidden="true" /> {t("bonusTag")} #{i + 1}
              </span>
              <span className="text-lg font-semibold">{b.title}</span>
              {b.description && <span className="text-sm text-muted-foreground">{b.description}</span>}
              {b.value > 0 && (
                <span className="mt-auto text-sm">
                  {t("bonusWorth")} <span className="line-through">{formatPrice(b.value)}</span> — <span className="font-semibold text-success">{t("bonusFree")}</span>
                </span>
              )}
            </div>
          ))}
        </div>
      </Section>
    ),

    testimonials: () => content.testimonials.length > 0 && (
      <Section eyebrow={t("testimonialsEyebrow")} title={content.testimonialsTitle || "What readers say"}>
        {/* Phones: a swipeable row of near-full-width screenshots; wider screens: two columns. */}
        <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:block sm:columns-2 sm:gap-4 sm:overflow-visible sm:px-0 sm:pb-0 sm:[&>*]:mb-4">
          {content.testimonials.map((item, i) => (
            <figure key={`${item.name}-${i}`} className="lp-card w-[86%] shrink-0 snap-center break-inside-avoid self-start overflow-hidden sm:w-auto">
              {item.videoUrl ? (
                <video src={item.videoUrl} poster={videoPoster(item.videoUrl)} controls playsInline preload="none" className="w-full bg-black" />
              ) : item.imageUrl && (
                // eslint-disable-next-line @next/next/no-img-element -- screenshots keep their natural height; ImageKit resizes them
                <img src={withTransform(item.imageUrl, "w-720")} alt={item.name ? `Message from ${item.name}` : "Customer message"} loading="lazy" className="w-full" />
              )}
              {(item.text || item.name) && (
                <figcaption className="flex flex-col gap-2 p-4">
                  {item.text && <blockquote className="text-sm">“{item.text}”</blockquote>}
                  {item.name && <span className="text-xs font-semibold text-muted-foreground">— {item.name}</span>}
                </figcaption>
              )}
            </figure>
          ))}
        </div>
        {content.testimonials.length > 1 && (
          <p className="mt-3 text-center text-xs text-muted-foreground sm:hidden" aria-hidden="true">← {content.testimonials.length} →</p>
        )}
      </Section>
    ),

    value: () => (
      <Section>
        <div className="lp-card lp-card-glow flex flex-col gap-5 p-6 sm:p-8">
          <h2 className="lp-heading text-center">{t("valueTitle")}</h2>
          <ul className="flex flex-col divide-y divide-border">
            {valueItems.map((item) => (
              <li key={item.id} className="flex justify-between gap-4 py-3">
                <span className="flex items-start gap-2">{check}{item.name}</span>
                <span className="shrink-0 tabular-nums text-muted-foreground">{formatPrice(item.value)}</span>
              </li>
            ))}
            {content.bonuses.map((b, i) => (
              <li key={`${b.title}-${i}`} className="flex justify-between gap-4 py-3">
                <span className="flex items-start gap-2">{check}{b.title}</span>
                <span className="shrink-0 tabular-nums text-muted-foreground">{b.value > 0 ? formatPrice(b.value) : t("included")}</span>
              </li>
            ))}
            <li className="flex justify-between gap-4 py-3 text-sm text-muted-foreground">
              <span>{t("valueIncluded")}</span>
              <span>{t("included")}</span>
            </li>
          </ul>
          <div className="flex flex-col items-center gap-1 text-center">
            {worth > sale.price && <p className="text-sm text-muted-foreground">{t("valueTotal")} <span className="line-through">{formatPrice(worth)}</span></p>}
            <p className="text-lg">{t("valueToday")} <span className="text-3xl font-semibold tabular-nums">{formatPrice(sale.price)}</span></p>
          </div>
          <div className="flex justify-center">{ctaButton()}</div>
        </div>
      </Section>
    ),

    guarantee: () => (content.guaranteeTitle || content.guaranteeText) && (
      <Section>
        <div className="lp-card flex flex-col items-center gap-3 p-6 text-center sm:p-8">
          <ShieldCheck className="size-10 text-chart" aria-hidden="true" />
          {content.guaranteeTitle && <h2 className="lp-heading">{content.guaranteeTitle}</h2>}
          {content.guaranteeText && <p className="max-w-xl whitespace-pre-line text-muted-foreground">{content.guaranteeText}</p>}
        </div>
      </Section>
    ),

    faq: () => content.faqs.length > 0 && (
      <Section eyebrow={t("faqEyebrow")} title={t("faqTitle")}>
        <div className="flex flex-col gap-3">
          {content.faqs.map((f, i) => (
            <details key={`${f.question}-${i}`} className="lp-card group p-0">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 font-medium [&::-webkit-details-marker]:hidden">
                {f.question}
                <ChevronDown className="size-5 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <p className="px-5 pb-5 text-sm whitespace-pre-line text-muted-foreground">{f.answer}</p>
            </details>
          ))}
        </div>
      </Section>
    ),

    offers: () => (
      <Section id="offers" eyebrow={t("offersEyebrow")} title={singlePack ? t("offersTitleSingle") : t("offersTitle")} className="scroll-mt-4">
        {endsAt && (
          <p className="mb-6 flex flex-wrap items-center justify-center gap-2 text-center text-sm">
            {t("countdown")} <Countdown endsAt={endsAt} className="inline-flex gap-1.5 text-accent-foreground" />
          </p>
        )}
        <div className={`grid gap-4 ${packs.length > 1 ? "sm:grid-cols-2" : ""}`}>
          {packs.map((pack, i) => {
            const saved = pack.compareAt && pack.compareAt > pack.price ? pack.compareAt - pack.price : 0;
            const featured = pack.kind === "offer" && (combo ? i === 0 : i === 1);
            // A combo page leads with the combo across the full width; the single products follow.
            return (
              <div key={pack.id} className={`lp-card flex flex-col gap-4 p-6 ${featured ? "lp-card-glow" : ""} ${featured && combo ? "sm:col-span-2" : ""}`}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-lg font-semibold">{pack.name}</span>
                  {pack.badge && <span className="rounded-full bg-primary px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary-foreground">{pack.badge}</span>}
                </div>
                {packIncludes(pack).length > 0 && <ul className="flex flex-col gap-1.5 text-sm">
                  {packIncludes(pack).map((item) => (
                    <li key={item.productId} className="flex items-start gap-2"><Check className="mt-0.5 size-4 shrink-0 text-chart" aria-hidden="true" />{item.name}</li>
                  ))}
                </ul>}
                <div className="mt-auto flex flex-col gap-1">
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-semibold tabular-nums">{formatPrice(pack.price)}</span>
                    {saved > 0 && <span className="text-muted-foreground line-through tabular-nums">{formatPrice(pack.compareAt!)}</span>}
                  </div>
                  {saved > 0 && <span className="text-sm text-success">{t("youSave")} {formatPrice(saved)} ({Math.round((saved / pack.compareAt!) * 100)}% {t("percentOff")})</span>}
                </div>
                <CheckoutLink href={checkoutHref(pack)} className="lp-cta h-12 w-full px-6 text-base">
                  {pack.kind === "offer" ? (combo ? cta : t("comboButton")) : combo ? t("buySingle") : cta}
                </CheckoutLink>
              </div>
            );
          })}
        </div>
        <p className="mt-5 text-center text-xs text-muted-foreground">
          {t("offersNote") || `Secure checkout on ${new URL(siteConfig.url).hostname.replace(/^www\./, "")} · UPI, cards & net banking · Instant download`}
        </p>
      </Section>
    ),

    closing: () => (content.closingTitle || content.closingText) && (
      <Section className="text-center">
        {content.closingTitle && <h2 className="lp-heading mb-4">{content.closingTitle}</h2>}
        {content.closingText && <p className="mb-8 whitespace-pre-line text-muted-foreground">{content.closingText}</p>}
        <div className="flex justify-center">{ctaButton()}</div>
      </Section>
    ),
  };

  return (
    <div className="lp flex flex-1 flex-col pb-20" lang={content.language}>
      <LandingTracker slug={page.slug} enabled={page.isActive} />
      {(announcement || endsAt) && (
        <div className="lp-announcement text-xs font-semibold uppercase tracking-[0.12em] sm:text-sm">
          {announcement && (
            // Scrolling ticker. Two identical halves, so sliding by half loops seamlessly.
            <div className="lp-marquee py-2.5">
              <span className="sr-only">{announcement}</span>
              <div className="lp-marquee-track" aria-hidden="true">
                {Array.from({ length: 12 }, (_, i) => (
                  <span key={i} className="lp-marquee-item">{announcement}<span className="lp-marquee-dot">✦</span></span>
                ))}
              </div>
            </div>
          )}
          {endsAt && (
            <p className={`flex items-center justify-center gap-2 px-4 pb-2.5 normal-case tracking-normal ${announcement ? "" : "pt-2.5"}`}>
              {t("countdown")}
              <Countdown endsAt={endsAt} className="inline-flex gap-1.5" />
            </p>
          )}
        </div>
      )}

      {/* Hero — always first */}
      <header className="lp-hero relative overflow-hidden">
        <div className="mx-auto grid w-full max-w-5xl items-center gap-8 px-4 py-8 sm:gap-10 sm:px-5 sm:py-20 md:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
          <div className="flex min-w-0 flex-col gap-4 text-center sm:gap-5 md:text-left">
            {content.eyebrow && <p className="lp-eyebrow">{content.eyebrow}</p>}
            <h1 className="lp-title">{content.headline || sale.name}</h1>
            {content.subheadline && <p className="text-base whitespace-pre-line text-muted-foreground sm:text-lg">{content.subheadline}</p>}
            {content.heroBullets.length > 0 && (
              <ul className="flex flex-col gap-2 text-left">
                {content.heroBullets.map((b) => (
                  <li key={b} className="flex items-start gap-2.5 text-sm sm:text-base">{check}<span>{b}</span></li>
                ))}
              </ul>
            )}
            {content.display.heroPrice && (
              <div className="flex flex-wrap items-baseline justify-center gap-3 md:justify-start">
                <span className="text-3xl font-semibold tabular-nums">{formatPrice(sale.price)}</span>
                {percentOff !== null && (
                  <>
                    <span className="text-lg text-muted-foreground line-through tabular-nums">{formatPrice(sale.originalPrice!)}</span>
                    <span className="rounded-full bg-primary px-2.5 py-0.5 text-xs font-semibold text-primary-foreground">{percentOff}% OFF</span>
                  </>
                )}
              </div>
            )}
            <div className="flex flex-col items-center gap-3 md:items-start">
              {ctaButton("hero-cta")}
              {t("heroTrust") && <p className="text-xs text-muted-foreground">{t("heroTrust")}</p>}
            </div>
            {content.display.heroRating && ratingSummary.count > 0 && (
              <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground md:justify-start">
                {stars("")}
                {ratingSummary.average.toFixed(1)} from {ratingSummary.count.toLocaleString("en-IN")} reviews
              </p>
            )}
          </div>
          {content.heroVideoUrl ? (
            <div className="lp-cover lp-cover-bleed order-first mx-auto w-full max-w-md overflow-hidden rounded-2xl bg-black md:order-none">
              <video
                src={content.heroVideoUrl}
                poster={videoPoster(content.heroVideoUrl) ?? (cover ? withTransform(cover.url, "w-800") : undefined)}
                controls
                playsInline
                preload="metadata"
                className="max-h-[75vh] w-full"
              />
            </div>
          ) : comboCovers.length > 0 ? (
            // Combo without its own hero image: the products' covers side by side.
            <div className={`lp-cover lp-cover-bleed order-first mx-auto grid w-full max-w-xl items-center gap-1 overflow-hidden rounded-2xl bg-black md:order-none ${comboCovers.length > 1 ? "grid-cols-2" : ""}`}>
              {comboCovers.map((c, i) => (
                // eslint-disable-next-line @next/next/no-img-element -- covers of unknown aspect; ImageKit resizes them
                <img key={c.url + i} src={withTransform(c.url, "w-600")} alt={c.alt} fetchPriority={i < 2 ? "high" : undefined}
                  className={`block h-auto ${comboCovers.length > 1 && comboCovers.length % 2 === 1 && i === comboCovers.length - 1 ? "col-span-2 mx-auto w-1/2" : "w-full"}`} />
              ))}
            </div>
          ) : cover && (
            // Natural aspect ratio: portrait book covers and 16:9 banners both show uncropped.
            // Phones: first thing on the page, edge to edge (lp-cover-bleed).
            <div className="lp-cover lp-cover-bleed order-first mx-auto w-full max-w-xl overflow-hidden rounded-2xl md:order-none">
              {/* eslint-disable-next-line @next/next/no-img-element -- cover of unknown aspect; ImageKit resizes it */}
              <img src={withTransform(cover.url, "w-1200")} alt={cover.alt ?? sale.name} fetchPriority="high" className="block h-auto w-full" />
            </div>
          )}
        </div>
      </header>

      {sections.map((s) => <Fragment key={s.key}>{render[s.key]()}</Fragment>)}

      {content.display.stickyBar && (
        <StickyCta
          price={formatPrice(sale.price)}
          compareAt={percentOff !== null ? formatPrice(sale.originalPrice!) : null}
          label={cta}
          checkoutHref={direct ? checkoutHref(packs[0]) : null}
        />
      )}
    </div>
  );
}
