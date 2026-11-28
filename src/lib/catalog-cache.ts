import { unstable_cache } from "next/cache";
import { db } from "@/lib/db";
import { getLandingPage } from "@/lib/landing";
import { getActiveOffer, getActiveOffers } from "@/lib/offers";
import { getAllProducts } from "@/lib/products";
import { CATALOG_TAG } from "@/lib/revalidate";

// Catalog reads for pages that render per request (checkout, shop). Cached so
// opening checkout doesn't touch the database: it's faster for the buyer and
// lets Neon sleep. Every admin save that changes the catalog calls
// refreshStorefront(), which clears CATALOG_TAG, so the hour is only a backstop.
// Prices are always recomputed from the database when the order is placed.
const options = { tags: [CATALOG_TAG], revalidate: 3600 };

export const cachedProducts = unstable_cache((page: number) => getAllProducts(page), ["catalog-products"], options);

export const cachedActiveOffers = unstable_cache(() => getActiveOffers(), ["catalog-active-offers"], options);

export const cachedActiveOffer = unstable_cache(
  (idOrSlug: { id?: string; slug?: string }) => getActiveOffer(idOrSlug),
  ["catalog-active-offer"],
  options,
);

export const cachedActiveProduct = unstable_cache(
  async (where: { id: string } | { slug: string }) => (await db.orm.public.Product.first({ ...where, isActive: true })) ?? null,
  ["catalog-active-product"],
  options,
);

export const cachedLandingPage = unstable_cache((slug: string) => getLandingPage({ slug }), ["catalog-landing-page"], options);
