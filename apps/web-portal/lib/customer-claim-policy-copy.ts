import "server-only";
import type { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { findLinkedClaimPolicyCopy, type LinkedClaimPolicy } from "@/lib/linked-claim-policy-copy";

type Admin = ReturnType<typeof createSupabaseAdminClient>;

/** Call only after the customer account and exact claim have been authorized. */
export async function findCustomerClaimPolicyCopy(admin: Admin, claim: LinkedClaimPolicy & { id: string }, accountId: string) {
  if (claim.customer_id !== accountId) return null;
  const linked = await findLinkedClaimPolicyCopy(admin, claim);
  if (linked) return linked;
  const { data, error } = await admin.from("claim_documents")
    .select("id,file_name,storage_bucket,storage_path,verification_status")
    .eq("claim_id", claim.id).eq("customer_id", accountId)
    .eq("document_type", "Insurance Copy").is("superseded_by_document_id", null)
    .order("created_at", { ascending: false });
  if (error) throw new Error("Could not check the claim insurance copy.");
  return data?.find(doc => doc.verification_status !== "rejected" && doc.storage_bucket && doc.storage_path) ?? null;
}
