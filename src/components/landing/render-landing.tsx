import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getLandingPage } from "@/lib/landing";
import { LandingView, loadLanding } from "./landing-view";

type Where = { slug: string } | { domain: string };

/**
 * A published page for everyone; an unpublished one only on the admin preview
 * route. Public pages never read the session, so they can be cached.
 */
async function resolve(where: Where, preview: boolean) {
  const page = await getLandingPage(where);
  if (!page) return null;
  if (!page.isActive) {
    if (!preview) return null;
    const session = await auth.api.getSession({ headers: await headers() });
    if ((session?.user as { role?: string } | undefined)?.role !== "ADMIN") return null;
  }
  const data = await loadLanding(page);
  return data ? { page, data } : null;
}

export async function renderLanding(where: Where, { preview = false } = {}) {
  const resolved = await resolve(where, preview);
  if (!resolved) notFound();
  const { page, data } = resolved;
  return (
    <>
      {!page.isActive && (
        <p className="bg-accent px-4 py-2 text-center text-xs text-accent-foreground">Preview — this page is not published yet.</p>
      )}
      <LandingView page={page} data={data} />
    </>
  );
}

/** Published pages, built ahead at deploy time. Never fails the build: others are built on first visit. */
export async function publishedLandingParams() {
  try {
    return (await db.orm.public.LandingPage.where({ isActive: true }).all()).map((p) => ({ slug: p.slug, domain: p.domain }));
  } catch {
    return [];
  }
}

export async function landingMetadata(where: Where): Promise<Metadata> {
  const page = await getLandingPage(where);
  if (!page) return {};
  const title = page.content.headline || page.name;
  return {
    title,
    description: page.content.subheadline || undefined,
    robots: page.isActive ? undefined : { index: false },
    openGraph: { title, description: page.content.subheadline || undefined },
  };
}
