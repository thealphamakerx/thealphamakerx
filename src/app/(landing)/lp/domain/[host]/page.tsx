import { landingMetadata, publishedLandingParams, renderLanding } from "@/components/landing/render-landing";

// Reached through the proxy: "/" on a landing page's own domain is rewritten here.
// Cached like /lp/[slug].
export const revalidate = 300;

export async function generateStaticParams() {
  return (await publishedLandingParams()).flatMap(({ domain }) => (domain ? [{ host: domain }] : []));
}

export async function generateMetadata({ params }: PageProps<"/lp/domain/[host]">) {
  return landingMetadata({ domain: decodeURIComponent((await params).host) });
}

export default async function LandingByDomainPage({ params }: PageProps<"/lp/domain/[host]">) {
  return renderLanding({ domain: decodeURIComponent((await params).host) });
}
