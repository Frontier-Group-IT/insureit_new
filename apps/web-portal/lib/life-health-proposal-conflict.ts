import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";

type Admin = ReturnType<typeof createSupabaseAdminClient>;
/** Fail closed when proposal duplication cannot be checked. */
export async function findLifeHealthProposalConflict(admin: Admin, input: {businessLine: string; insurerId: string; proposalNumber: string; excludeCaseId?: string}): Promise<{caseNumber?: string; status?: string; error?: string}> {
  const normalized = input.proposalNumber.trim().toUpperCase().replace(/\s+/g, "");
  if (!normalized) return {error: "Enter the Case / Proposal Number."};
  let query = admin.from("life_health_cases").select("id,case_number,status,proposal_number")
    .eq("insurance_company_id", input.insurerId).eq("business_line", input.businessLine)
    .ilike("proposal_number", normalized).limit(2);
  if (input.excludeCaseId) query = query.neq("id", input.excludeCaseId);
  const {data, error} = await query;
  if (error) return {error: "Unable to verify whether this proposal number already exists. Please retry."};
  const match = (data ?? []).find(row => String(row.proposal_number ?? "").trim().toUpperCase().replace(/\s+/g, "") === normalized);
  return match ? {caseNumber: match.case_number, status: match.status} : {};
}
