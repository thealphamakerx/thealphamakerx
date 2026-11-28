import { Suspense } from "react";
import { ProductGridSkeleton } from "@/components/storefront/product-grid-skeleton";
import { Hero } from "@/components/storefront/hero";
import { TrustBar } from "@/components/storefront/trust-bar";
import { FeaturedProducts } from "@/components/storefront/featured-products";
import { Founder } from "@/components/storefront/founder";
import { Testimonials } from "@/components/storefront/testimonials";
import { Faq } from "@/components/storefront/faq";
import { Cta } from "@/components/storefront/cta";

// Cached and served instantly; rebuilt every 5 minutes, or right away after an admin change.
export const revalidate = 3600; // Admin saves refresh these immediately (lib/revalidate); the hour is a backstop.

export default function HomePage() {
  return (
    <main className="storefront-home flex flex-1 flex-col">
      <Hero />
      <TrustBar />
      <Suspense fallback={<ProductGridSkeleton />}><FeaturedProducts /></Suspense>
      <Founder />
      <Testimonials />
      <Faq />
      <Cta />
    </main>
  );
}
