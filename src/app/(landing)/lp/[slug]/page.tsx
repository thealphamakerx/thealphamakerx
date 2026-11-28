import { landingMetadata, publishedLandingParams, renderLanding } from "@/components/landing/render-landing";

// Cached and served instantly; rebuilt every 5 minutes, or right away when the page is saved in admin.
export const revalidate = 3600; // Admin saves refresh these immediately (lib/revalidate); the hour is a backstop.

export async function generateStaticParams() {
  return (await publishedLandingParams()).map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/lp/[slug]">) {
  return landingMetadata({ slug: (await params).slug });
}

export default async function LandingBySlugPage({ params }: PageProps<"/lp/[slug]">) {
  return renderLanding({ slug: (await params).slug });
}
