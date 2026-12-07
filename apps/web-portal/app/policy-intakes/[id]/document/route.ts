import { NextResponse } from "next/server";
import { openPolicyIntakeDocument } from "@/app/policy-intakes/actions";

export const dynamic = "force-dynamic";

// Reuse the existing Operations intake-document authorization and signing path.
// Each click obtains a fresh short-lived URL. Never redirect to the intake detail.
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return new NextResponse("Policy copy unavailable.", { status: 404, headers });
  }
  const result = await openPolicyIntakeDocument(id);
  if (!result.ok) {
    return new NextResponse(result.error, { status: 404, headers: { ...headers, "Content-Type": "text/plain; charset=utf-8" } });
  }
  return NextResponse.redirect(result.url, { status: 302, headers });
}
