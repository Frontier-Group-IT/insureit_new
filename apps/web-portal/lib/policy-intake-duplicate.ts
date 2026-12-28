import type { PolicyIntakeOcrField } from "@/app/policy-intakes/ocr-actions";
import type { createSupabaseAdminClient } from "@/lib/supabase-admin";

type AdminClient = ReturnType<typeof createSupabaseAdminClient>;

type RegisteredPolicyRow = {
  id: string;
  policy_no: string | null;
  policy_no_normalized: string | null;
  policy_code: string | null;
};

type HistoricalIntakeRow = {
  id: string;
  intake_number: string;
  created_at: string;
  ocr_fields: PolicyIntakeOcrField[] | null;
};

export type PolicyIntakeDuplicateCandidate = {
  id: string;
  intake_number: string;
  status: string;
  created_at: string;
  ocr_fields: PolicyIntakeOcrField[] | null;
};

export type PolicyIntakeDuplicateMatch =
  | {
      kind: "registered_policy";
      normalizedPolicyNumber: string;
      policyId: string;
      policyNumber: string;
      policyCode: string | null;
    }
  | {
      kind: "earlier_intake";
      normalizedPolicyNumber: string;
      intakeId: string;
      intakeNumber: string;
    };

export type PolicyIntakeDuplicateCheck =
  | { ok: true; matches: Map<string, PolicyIntakeDuplicateMatch> }
  | { ok: false; error: string };

export function normalizePolicyNumber(value: string) {
  return value.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function policyNumberFromIntake(fields: PolicyIntakeOcrField[] | null | undefined) {
  const raw = fields?.find((item) => item.key === "policy_number")?.value?.trim() ?? "";
  return normalizePolicyNumber(raw);
}

export async function loadPolicyIntakeDuplicateMatches(
  admin: AdminClient,
  candidates: PolicyIntakeDuplicateCandidate[],
): Promise<PolicyIntakeDuplicateCheck> {
  const normalizedNumbers = Array.from(
    new Set(
      candidates
        .filter((row) => row.status !== "completed")
        .map((row) => policyNumberFromIntake(row.ocr_fields))
        .filter(Boolean),
    ),
  );

  if (!normalizedNumbers.length) return { ok: true, matches: new Map() };

  // Historical policy_no_normalized values may still retain punctuation.
  // Fetch both canonical and OCR-formatted values, then compare only after
  // applying the same canonicalization to both sides.
  const rawNumbers = Array.from(new Set(candidates.flatMap((row) =>
    (row.ocr_fields ?? [])
      .filter((field) => field.key === "policy_number")
      .map((field) => field.value?.trim() ?? "")
      .filter(Boolean),
  )));
  const lookupNumbers = Array.from(new Set([...normalizedNumbers, ...rawNumbers]));
  const [canonicalPolicyResult, formattedPolicyResult, intakeResult] = await Promise.all([
    admin
      .from("policies")
      .select("id,policy_no,policy_no_normalized,policy_code")
      .in("policy_no_normalized", lookupNumbers)
      .returns<RegisteredPolicyRow[]>(),
    admin
      .from("policies")
      .select("id,policy_no,policy_no_normalized,policy_code")
      .in("policy_no", lookupNumbers)
      .returns<RegisteredPolicyRow[]>(),
    admin
      .from("policy_intake_requests")
      .select("id,intake_number,created_at,ocr_fields")
      .order("created_at", { ascending: true })
      .order("id", { ascending: true })
      .limit(5000)
      .returns<HistoricalIntakeRow[]>(),
  ]);

  if (canonicalPolicyResult.error || formattedPolicyResult.error || intakeResult.error) {
    return { ok: false, error: "Policy duplicate protection is temporarily unavailable." };
  }

  const registeredPolicyByNumber = new Map<string, RegisteredPolicyRow>();
  for (const policy of [...(canonicalPolicyResult.data ?? []), ...(formattedPolicyResult.data ?? [])]) {
    const normalized = normalizePolicyNumber(policy.policy_no_normalized ?? policy.policy_no ?? "");
    if (normalized && !registeredPolicyByNumber.has(normalized)) {
      registeredPolicyByNumber.set(normalized, policy);
    }
  }

  {
    // Historical numbers remain reserved even when new endorsement creation is disabled.
    const aliases=await admin.from("policy_endorsement_numbers").select("normalized_number,policy_id").in("normalized_number",normalizedNumbers).returns<Array<{normalized_number:string;policy_id:string}>>();
    if(aliases.error && !(process.env.POLICY_ENDORSEMENT_ENABLED!=="true" && ["42P01","PGRST205"].includes(aliases.error.code)))return {ok:false,error:"Policy duplicate protection is temporarily unavailable."};
    if(aliases.data?.length){
      const targets=await admin.from("policies").select("id,policy_no,policy_no_normalized,policy_code").in("id",Array.from(new Set(aliases.data.map(a=>a.policy_id)))).returns<RegisteredPolicyRow[]>();
      if(targets.error)return {ok:false,error:"Policy duplicate protection is temporarily unavailable."};
      const byId=new Map((targets.data??[]).map(p=>[p.id,p]));
      for(const a of aliases.data){const target=byId.get(a.policy_id);if(target&&!registeredPolicyByNumber.has(a.normalized_number))registeredPolicyByNumber.set(a.normalized_number,target);}
    }
  }
  const firstIntakeByPolicyNumber = new Map<string, HistoricalIntakeRow>();
  for (const intake of intakeResult.data ?? []) {
    const normalized = policyNumberFromIntake(intake.ocr_fields);
    if (normalized && !firstIntakeByPolicyNumber.has(normalized)) {
      firstIntakeByPolicyNumber.set(normalized, intake);
    }
  }

  const matches = new Map<string, PolicyIntakeDuplicateMatch>();
  for (const candidate of candidates) {
    if (candidate.status === "completed") continue;
    const normalized = policyNumberFromIntake(candidate.ocr_fields);
    if (!normalized) continue;

    const registeredPolicy = registeredPolicyByNumber.get(normalized);
    if (registeredPolicy) {
      matches.set(candidate.id, {
        kind: "registered_policy",
        normalizedPolicyNumber: normalized,
        policyId: registeredPolicy.id,
        policyNumber: registeredPolicy.policy_no?.trim() || normalized,
        policyCode: registeredPolicy.policy_code,
      });
      continue;
    }

    const firstIntake = firstIntakeByPolicyNumber.get(normalized);
    if (firstIntake && firstIntake.id !== candidate.id) {
      matches.set(candidate.id, {
        kind: "earlier_intake",
        normalizedPolicyNumber: normalized,
        intakeId: firstIntake.id,
        intakeNumber: firstIntake.intake_number,
      });
    }
  }

  return { ok: true, matches };
}
