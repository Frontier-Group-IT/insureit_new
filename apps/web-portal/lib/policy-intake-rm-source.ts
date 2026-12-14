import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { loadPospMispAssociates } from "@/lib/posp-misp-associates";

type Source = { id: string; intermediary_code: string | null; associate_employee_id: string | null; application_id: string | null };

/** Source-of-truth POSP/MISP/partner RM, never inferred from OCR or PDF. */
export async function resolveRmName(
  admin: ReturnType<typeof createSupabaseAdminClient>,
  code: string,
  type: "posp" | "misp" | "partner",
): Promise<{ ok: true; rmName: string } | { ok: false; message: string }> {
  if (!code) return { ok: false, message: "Intake has no intermediary code." };
  const result = await admin.from("intermediaries")
    .select("id,intermediary_code,associate_employee_id,application_id")
    .eq("intermediary_code", code).eq("intermediary_type", type)
    .eq("account_status", "active").limit(2).returns<Source[]>();
  if (result.error || !result.data || result.data.length !== 1) {
    return { ok: false, message: "Lead Source cannot be resolved to one active intermediary record. Correct the source in Policy Onboarding." };
  }
  const source = result.data[0];
  let employeeId = source.associate_employee_id;
  if (!employeeId && source.application_id) {
    const app = await admin.from("intermediary_onboarding_applications")
      .select("partner_record_id").eq("id", source.application_id)
      .maybeSingle<{ partner_record_id: string | null }>();
    if (app.error) return { ok: false, message: "Partner master could not be checked for RM assignment." };
    if (app.data?.partner_record_id) {
      const assignment = await admin.from("posp_misp_onboarding_profiles")
        .select("associate_employee_id").eq("partner_record_id", app.data.partner_record_id)
        .not("associate_employee_id", "is", null).order("created_at", { ascending: false }).limit(1)
        .maybeSingle<{ associate_employee_id: string | null }>();
      if (assignment.error) return { ok: false, message: "Partner associate assignment could not be checked." };
      employeeId = assignment.data?.associate_employee_id ?? null;
    }
  }
  if (!employeeId) return { ok: false, message: "Lead Source has no assigned Sales RM. Confirm the assignment in the intermediary master." };
  try {
    const employees = await loadPospMispAssociates(admin);
    const employee = employees.find(item => item.id === employeeId);
    if (!employee?.full_name?.trim()) return { ok: false, message: "Assigned RM is not present in the active Sales employee source." };
    return { ok: true, rmName: employee.full_name.trim() };
  } catch {
    return { ok: false, message: "Assigned RM master data is unavailable. Try again or use normal onboarding." };
  }
}

