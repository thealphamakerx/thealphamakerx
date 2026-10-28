import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { refreshStorefront } from "@/lib/revalidate";

export async function PATCH(
  request: NextRequest,
  { params }: RouteContext<"/api/admin/reviews/[id]">
) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session || (session.user as { role?: string }).role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const { status } = await request.json();

  if (status !== "APPROVED" && status !== "REJECTED") {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  }

  await db.orm.public.Review.where({ id }).update({ status });

  refreshStorefront();
  return NextResponse.json({ ok: true });
}
