import { revalidatePath, revalidateTag } from "next/cache";

// Store and landing pages are cached (ISR) so they open instantly. Anything an
// admin changes that shows on those pages calls this, so the change is live on
// the next visit instead of after the cache's timer runs out.

/** Tag on cached catalog queries (e.g. the shop listing). */
export const CATALOG_TAG = "catalog";

export function refreshStorefront() {
  revalidateTag(CATALOG_TAG, { expire: 0 });
  revalidatePath("/", "layout");
}
