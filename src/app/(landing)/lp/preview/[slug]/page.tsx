import { landingMetadata, renderLanding } from "@/components/landing/render-landing";

// Admin preview: always fresh, and shows unpublished pages to admins.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/lp/preview/[slug]">) {
  return { ...(await landingMetadata({ slug: (await params).slug })), robots: { index: false } };
}

export default async function LandingPreviewPage({ params }: PageProps<"/lp/preview/[slug]">) {
  return renderLanding({ slug: (await params).slug }, { preview: true });
}
