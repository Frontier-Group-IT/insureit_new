import { NextResponse } from "next/server";
import { resolveCustomerWebScope } from "@/lib/customer-web-data";
import { loadCustomerClaimDetail } from "@/lib/customer-web-phase2-data";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { findCustomerClaimPolicyCopy } from "@/lib/customer-claim-policy-copy";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const unavailable = () => NextResponse.json({ error: "Policy copy unavailable" }, { status: 404, headers: { "Cache-Control": "private, no-store" } });
  try {
    const { id } = await params;
    const { account } = await resolveCustomerWebScope(new URL(request.url).searchParams.get("account"));
    const { claim } = await loadCustomerClaimDetail(account.id, id);
    const admin = createSupabaseAdminClient();
    const document = await findCustomerClaimPolicyCopy(admin, claim, account.id);
    if (!document?.storage_bucket || !document.storage_path) return unavailable();
    const { data, error } = await admin.storage.from(document.storage_bucket).createSignedUrl(document.storage_path, 60);
    if (error || !data?.signedUrl) return unavailable();
    return NextResponse.redirect(data.signedUrl, { headers: { "Cache-Control": "private, no-store" } });
  } catch { return unavailable(); }
}
