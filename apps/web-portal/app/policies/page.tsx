import { availablePolicyCopyIds } from "@/lib/policy-copy-availability";
import { redirect } from "next/navigation";
import { enrichPolicyRegisterVersions, type PolicyRegisterVersionData } from "@/lib/policy-register-version-data";
import { AppShell } from "@/components/shell";
import { BackofficePolicyRegister } from "@/components/backoffice-policy-register";
import { ItSuperUserDeletePanel } from "@/components/it-super-user-delete-panel";
import { PolicyIntakePolicyRegisterLinksPortal } from "@/components/policy-intake-policy-register-links";
import { hasEffectiveCapability } from "@/lib/effective-permissions";
import { fetchAllPages } from "@/lib/fetch-all-pages";
import { getLifeTeamPortfolioReadFilter, getAccessiblePolicyRmEmployeeIds, getOperationsHeadDownlinePolicyScope, operationsHeadVisiblePolicyFilter, getSalesExecutivePolicyIds, getAnjanaParsottamPolicyScope, operationsHeadPolicyFilter } from "@/lib/policy-access-scope";
import { loadPolicyIntakeReviewSummary } from "@/lib/policy-intake-review-summary";
import { getRmPolicyIntakePredicates, hierarchyIntakeRoles } from "@/lib/rm-policy-intake-scope";
import { requireCapability } from "@/lib/master-data-server";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { logPortalRoutePerformance } from "@/lib/performance-observability";
import { PolicyWorkspace } from "./policy-workspace";
import { resolveRmPartnerPolicyAttribution } from "@/lib/rm-partner-hierarchy";

type PolicyRow = PolicyRegisterVersionData & {
  id: string;
  policy_no: string;
  policy_type: string;
  policy_product: string | null;
  business_line: string | null;
  issuance_date: string | null;
  created_at: string;
  start_date: string;
  end_date: string | null;
  status: string | null;
  insured_declared_value: number | null;
  intermediary_type: string | null;
  intermediary_code: string | null;
  rm_name: string | null;
  rm_employee_id: string | null;
  policy_premium_details: { gross_premium: number | null } | null;
  policy_documents: { id: string; document_type: string; file_name: string }[];
  customers: { company_name: string | null; contact_name: string } | null;
  vehicles: { vehicle_type: string | null; vehicle_no: string; chassis_no: string | null; engine_no: string | null } | null;
  insurance_companies: { name: string } | null;
  non_motor_policy_details: { category: string | null; risk_title: string | null; risk_location: string | null; transit_from: string | null; transit_to: string | null; nature_of_business: string | null; liability_type: string | null; risk_details: Record<string, unknown> | null } | null;
  claims: { count: number }[];
};

type BackofficePolicyRow = PolicyRegisterVersionData & {
  business_line: string | null;
  id: string;
  policy_no: string;
  policy_type: string;
  start_date: string;
  end_date: string | null;
  insured_declared_value: number | null;
  premium_amount: number | null;
  customers: PolicyRow["customers"];
  vehicles: PolicyRow["vehicles"];
  insurance_companies: PolicyRow["insurance_companies"];
};
type IntermediarySourceRow = { intermediary_type: "partner" | "posp" | "misp"; intermediary_code: string | null; display_name: string };

export const dynamic = "force-dynamic";
export const revalidate = 0;

function policySourceDatabaseType(value: string | null): IntermediarySourceRow["intermediary_type"] | null {
  const normalized = value?.trim().toLowerCase();
  if (normalized === "sibl / partner" || normalized === "partner") return "partner";
  if (normalized === "posp") return "posp";
  if (normalized === "misp") return "misp";
  return null;
}
function sourceLookupKey(type: IntermediarySourceRow["intermediary_type"], code: string) { return `${type}:${code}`; }
function buildPolicySourceOptions(sourceRows: IntermediarySourceRow[], allowedKeys?: Set<string>) {
  const sourceNameByKey = new Map<string, string>();
  const sourceOptions = sourceRows.map((source) => {
    const code = source.intermediary_code?.trim(); const name = source.display_name?.trim();
    if (!code || !name) return null;
    const value = sourceLookupKey(source.intermediary_type, code);
    sourceNameByKey.set(value, name);
    if (allowedKeys && !allowedKeys.has(value)) return null;
    return { value, label: `${name} · ${code}` };
  }).filter((option): option is { value: string; label: string } => Boolean(option));
  return { sourceNameByKey, sourceOptions };
}

export default async function PoliciesPage({ searchParams }: { searchParams?: Promise<{ success?: string; policy?: string }> }) {
  const startedAt = performance.now();
  const profile = await requireCapability("view_policies");
  const afterAuth = performance.now();
  if (!profile) redirect("/access-denied");
  if (searchParams) await searchParams;
  const [accessibleRmEmployeeIds, canReviewPolicyIntakes, canViewPolicyIntakes] = await Promise.all([
    getAccessiblePolicyRmEmployeeIds(profile.id, profile.role, "view_policies"),
    hasEffectiveCapability(profile, "review_policy_intakes", "edit"),
    hasEffectiveCapability(profile, "view_policy_intakes", "view"),
  ]);
  const anjanaScope = await getAnjanaParsottamPolicyScope(profile.id, profile.role);
  const anjanaFilter = anjanaScope ? operationsHeadPolicyFilter(anjanaScope) : null;
  const portfolioFilter = await getLifeTeamPortfolioReadFilter(profile.id, profile.role);
  const operationsHeadFilter = portfolioFilter ?? (profile.role === "operations_head_life"
    ? operationsHeadVisiblePolicyFilter(await getOperationsHeadDownlinePolicyScope(profile.id))
    : null);
  const afterScope = performance.now();
  const admin = createSupabaseAdminClient();

  if (profile.role === "sales_executive" && !anjanaScope) {
    const ownPolicyIds = await getSalesExecutivePolicyIds(profile.id);
    if (!ownPolicyIds.length) {
      const finishedAt = performance.now();
      logPortalRoutePerformance("/policies", {
        auth_ms: afterAuth - startedAt,
        scope_ms: afterScope - afterAuth,
        data_ms: finishedAt - afterScope,
        total_ms: finishedAt - startedAt,
      });
      return <AppShell title="Policies"><BackofficePolicyRegister rows={[]} /></AppShell>;
    }

    const { data, error } = await fetchAllPages<BackofficePolicyRow, unknown>((from, to) => admin
      .from("policies")
      .select("id,policy_no,policy_type,start_date,end_date,insured_declared_value,premium_amount,business_line,customers!inner(company_name,contact_name),vehicles(vehicle_no,chassis_no,engine_no,vehicle_type),insurance_companies(name),lead_source,policy_endorsed_customer_details(insured_name),policy_endorsed_vehicle_details(registration,chassis,engine),policy_endorsements(id,created_at,policy_number:before_details->policy->>policy_no,business_line:before_details->policy->>business_line,policy_type:before_details->policy->>policy_type,policy_product:before_details->policy->>policy_product,insurer_id:before_details->policy->>insurance_company_id,rm_name:before_details->policy->>rm_name,intermediary_type:before_details->policy->>intermediary_type,intermediary_code:before_details->policy->>intermediary_code,source_name:before_details->policy->>lead_source,customer_name:before_details->customer->>contact_name,company_name:before_details->customer->>company_name,registration:before_details->vehicle->>vehicle_no,chassis:before_details->vehicle->>chassis_no,engine:before_details->vehicle->>engine_no,category:before_details->non_motor->>category,risk_title:before_details->non_motor->>risk_title,risk_location:before_details->non_motor->>risk_location,transit_from:before_details->non_motor->>transit_from,transit_to:before_details->non_motor->>transit_to,nature_of_business:before_details->non_motor->>nature_of_business,liability_type:before_details->non_motor->>liability_type,cargo:before_details->non_motor->risk_details->>cargoDescription,project:before_details->non_motor->risk_details->>projectName,business:before_details->non_motor->risk_details->>businessName)")
      .or("status.is.null,status.neq.rejected")
      .in("id", ownPolicyIds)
      .order("created_at", { ascending: false })
      .range(from, to)
      .returns<BackofficePolicyRow[]>());

    const finishedAt = performance.now();
    logPortalRoutePerformance("/policies", {
      auth_ms: afterAuth - startedAt,
      scope_ms: afterScope - afterAuth,
      data_ms: finishedAt - afterScope,
      total_ms: finishedAt - startedAt,
    });

    return <AppShell title="Policies">{error ? <RegisterError /> : <BackofficePolicyRegister rows={await enrichPolicyRegisterVersions(admin,data ?? [])} />}</AppShell>;
  }

  const canTrackOwnPolicyIntakes = profile.role === "relationship_manager" && canViewPolicyIntakes;
  // Match the Policy Intake Queue's authorized population, not the review capability alone.
  // Review access must never turn a hierarchy-scoped login into an organization-wide reader.
  const intakeHierarchyScoped = Boolean(profile.role && hierarchyIntakeRoles.has(profile.role));
  const intakePredicates = (canReviewPolicyIntakes || canTrackOwnPolicyIntakes) && intakeHierarchyScoped
    ? await getRmPolicyIntakePredicates(profile.id, profile.role)
    : null;
  const policyIntakeSummaryPromise = profile.role === "operations_head_life" ? Promise.resolve(null)
    : canReviewPolicyIntakes || canTrackOwnPolicyIntakes
      ? loadPolicyIntakeReviewSummary(admin, {
          intakeOrFilter: intakePredicates?.join(","),
          denyAll: intakeHierarchyScoped && !intakePredicates?.length,
          includeActionRequired: canReviewPolicyIntakes,
          proposalScopeFilter: portfolioFilter,
          submittedByProfileId: canTrackOwnPolicyIntakes && !intakeHierarchyScoped ? profile.id : undefined,
        })
      : Promise.resolve(null);

  if (profile.role === "backoffice_executive") {
    if (accessibleRmEmployeeIds !== null && !accessibleRmEmployeeIds.length) {
      const policyIntakeSummary = await policyIntakeSummaryPromise;
      const finishedAt = performance.now();
      logPortalRoutePerformance("/policies", {
        auth_ms: afterAuth - startedAt,
        scope_ms: afterScope - afterAuth,
        data_ms: finishedAt - afterScope,
        total_ms: finishedAt - startedAt,
      });
      return <AppShell title="Policies"><PolicyIntakePolicyRegisterLinksPortal summary={policyIntakeSummary} /><BackofficePolicyRegister rows={[]} /></AppShell>;
    }
    const [policyResult, policyIntakeSummary] = await Promise.all([
      fetchAllPages<BackofficePolicyRow, unknown>((from, to) => {
        let safeQuery = admin
          .from("policies")
          .select("id,policy_no,policy_type,start_date,end_date,insured_declared_value,premium_amount,business_line,customers!inner(company_name,contact_name),vehicles(vehicle_no,chassis_no,engine_no,vehicle_type),insurance_companies(name),lead_source,policy_endorsed_customer_details(insured_name),policy_endorsed_vehicle_details(registration,chassis,engine),policy_endorsements(id,created_at,policy_number:before_details->policy->>policy_no,business_line:before_details->policy->>business_line,policy_type:before_details->policy->>policy_type,policy_product:before_details->policy->>policy_product,insurer_id:before_details->policy->>insurance_company_id,rm_name:before_details->policy->>rm_name,intermediary_type:before_details->policy->>intermediary_type,intermediary_code:before_details->policy->>intermediary_code,source_name:before_details->policy->>lead_source,customer_name:before_details->customer->>contact_name,company_name:before_details->customer->>company_name,registration:before_details->vehicle->>vehicle_no,chassis:before_details->vehicle->>chassis_no,engine:before_details->vehicle->>engine_no,category:before_details->non_motor->>category,risk_title:before_details->non_motor->>risk_title,risk_location:before_details->non_motor->>risk_location,transit_from:before_details->non_motor->>transit_from,transit_to:before_details->non_motor->>transit_to,nature_of_business:before_details->non_motor->>nature_of_business,liability_type:before_details->non_motor->>liability_type,cargo:before_details->non_motor->risk_details->>cargoDescription,project:before_details->non_motor->risk_details->>projectName,business:before_details->non_motor->risk_details->>businessName)")
          .or("status.is.null,status.neq.rejected")
          .order("created_at", { ascending: false })
          .range(from, to);
        if (accessibleRmEmployeeIds !== null) safeQuery = safeQuery.in("rm_employee_id", accessibleRmEmployeeIds);
        return safeQuery.returns<BackofficePolicyRow[]>();
      }),
      policyIntakeSummaryPromise,
    ]);
    const { data, error } = policyResult;
    const finishedAt = performance.now();
    logPortalRoutePerformance("/policies", {
      auth_ms: afterAuth - startedAt,
      scope_ms: afterScope - afterAuth,
      data_ms: finishedAt - afterScope,
      total_ms: finishedAt - startedAt,
    });
    return <AppShell title="Policies"><PolicyIntakePolicyRegisterLinksPortal summary={policyIntakeSummary} />{error ? <RegisterError /> : <BackofficePolicyRegister rows={await enrichPolicyRegisterVersions(admin,data ?? [])} />}</AppShell>;
  }

  if (accessibleRmEmployeeIds !== null && !accessibleRmEmployeeIds.length) {
    const policyIntakeSummary = await policyIntakeSummaryPromise;
    const finishedAt = performance.now();
    logPortalRoutePerformance("/policies", {
      auth_ms: afterAuth - startedAt,
      scope_ms: afterScope - afterAuth,
      data_ms: finishedAt - afterScope,
      total_ms: finishedAt - startedAt,
    });
    return <AppShell title="Policies"><PolicyIntakePolicyRegisterLinksPortal summary={policyIntakeSummary} /><PolicyWorkspace rows={[]} sourceOptions={[]} /></AppShell>;
  }

  const activeSourcesPromise = fetchAllPages<IntermediarySourceRow, unknown>((from, to) => admin
    .from("intermediaries")
    .select("intermediary_type, intermediary_code, display_name")
    .in("intermediary_type", ["partner", "posp", "misp"])
    .eq("account_status", "active")
    .order("display_name", { ascending: true })
    .range(from, to)
    .returns<IntermediarySourceRow[]>());

  const [sourceResult, policyResult, policyIntakeSummary] = await Promise.all([
    activeSourcesPromise,
    fetchAllPages<PolicyRow, unknown>((from, to) => {
      let query = admin
        .from("policies")
        .select("id, policy_no, policy_type, policy_product, business_line, issuance_date, created_at, start_date, end_date, status, insured_declared_value, intermediary_type, intermediary_code, rm_name, rm_employee_id, policy_premium_details(gross_premium), policy_documents(id, document_type, file_name), customers!inner(company_name, contact_name), vehicles(vehicle_no, chassis_no, engine_no, vehicle_type), insurance_companies(name), non_motor_policy_details(category, risk_title, risk_location, transit_from, transit_to, nature_of_business, liability_type, risk_details), claims(count),lead_source,policy_endorsed_customer_details(insured_name),policy_endorsed_vehicle_details(registration,chassis,engine),policy_endorsements(id,created_at,policy_number:before_details->policy->>policy_no,business_line:before_details->policy->>business_line,policy_type:before_details->policy->>policy_type,policy_product:before_details->policy->>policy_product,insurer_id:before_details->policy->>insurance_company_id,rm_name:before_details->policy->>rm_name,intermediary_type:before_details->policy->>intermediary_type,intermediary_code:before_details->policy->>intermediary_code,source_name:before_details->policy->>lead_source,customer_name:before_details->customer->>contact_name,company_name:before_details->customer->>company_name,registration:before_details->vehicle->>vehicle_no,chassis:before_details->vehicle->>chassis_no,engine:before_details->vehicle->>engine_no,category:before_details->non_motor->>category,risk_title:before_details->non_motor->>risk_title,risk_location:before_details->non_motor->>risk_location,transit_from:before_details->non_motor->>transit_from,transit_to:before_details->non_motor->>transit_to,nature_of_business:before_details->non_motor->>nature_of_business,liability_type:before_details->non_motor->>liability_type,cargo:before_details->non_motor->risk_details->>cargoDescription,project:before_details->non_motor->risk_details->>projectName,business:before_details->non_motor->risk_details->>businessName)")
        .or("status.is.null,status.neq.rejected")
        .order("created_at", { ascending: false })
        .range(from, to);
      if (anjanaScope) {
        if (!anjanaFilter) return query.eq("id", "00000000-0000-0000-0000-000000000000").returns<PolicyRow[]>();
        query = query.or(anjanaFilter);
      } else if (operationsHeadFilter) query = query.or(operationsHeadFilter);
      else if (accessibleRmEmployeeIds !== null) query = query.in("rm_employee_id", accessibleRmEmployeeIds);
      return query.returns<PolicyRow[]>();
    }),
    policyIntakeSummaryPromise,
  ]);

  const finishedAt = performance.now();
  logPortalRoutePerformance("/policies", {
    auth_ms: afterAuth - startedAt,
    scope_ms: afterScope - afterAuth,
    data_ms: finishedAt - afterScope,
    total_ms: finishedAt - startedAt,
  });
  const { data, error } = policyResult;
  const rows = await enrichPolicyRegisterVersions(admin,data ?? []);
  // Canonical owner attribution is display/filter metadata only. Never rewrite
  // historic intermediary_code, policy values, or the original Branch identity.
  // Resolve only the policy IDs authorized by the existing RM ownership query.
  // A parent-source selection must never broaden an RM's accessible policy rows.
  const hierarchy = await resolveRmPartnerPolicyAttribution(rows.map((policy) => policy.id));
  const parentByPolicy = new Map([...hierarchy].map(([id, value]) =>
    [id, { code: value.parentCode, branchCode: value.legacyBranchCode }] as const,
  ));

  const allowedSourceKeys = new Set(rows.map((policy) => {
    const type = policySourceDatabaseType(policy.intermediary_type);
    const code = parentByPolicy.get(policy.id)?.code ?? policy.intermediary_code?.trim();
    return type && code ? sourceLookupKey(type, code) : "";
  }).filter(Boolean));
  const { sourceNameByKey, sourceOptions } = buildPolicySourceOptions(sourceResult.error ? [] : (sourceResult.data ?? []), allowedSourceKeys);
  const availableCopies = await availablePolicyCopyIds(admin, rows.flatMap(policy => (policy.policy_documents ?? []).filter(document => document.document_type === "policy_copy").map(document => document.id)));
  const workspaceRows = rows.map((policy) => {
    const sourceType = policySourceDatabaseType(policy.intermediary_type);
    const attribution = parentByPolicy.get(policy.id);
    const sourceCode = attribution?.code ?? policy.intermediary_code?.trim() ?? "";
    return {
      ...policy,
      intermediary_code: sourceCode,
      branch_source_code: attribution?.branchCode ?? null,
      policy_documents: (policy.policy_documents ?? []).filter((document) => document.document_type === "policy_copy" && availableCopies?.has(document.id)),
      gross_premium: policy.policy_premium_details?.gross_premium ?? null,
      source_name: sourceType && sourceCode ? sourceNameByKey.get(sourceLookupKey(sourceType, sourceCode)) ?? null : null,
    };
  });

  return <AppShell title="Policies">
    {profile.role === "it_super_user" && !error ? <ItSuperUserDeletePanel entity="policy" title="Delete policy master record" records={rows.map((policy) => ({ id: policy.id, label: policy.policy_no, detail: [policy.vehicles?.vehicle_no, policy.customers?.contact_name, policy.insurance_companies?.name].filter(Boolean).join(" • ") }))} /> : null}
    <PolicyIntakePolicyRegisterLinksPortal summary={policyIntakeSummary} />
    {!error && availableCopies===null?<p role="status" className="mb-2 text-xs text-amber-700">Policy copy availability could not be verified. Refresh to retry.</p>:null}
    {error ? <RegisterError /> : <PolicyWorkspace rows={workspaceRows} sourceOptions={sourceOptions} isRelationshipManager={profile.role === "relationship_manager"} />}
  </AppShell>;
}
function RegisterError() { return <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3"><p className="text-[11px] font-semibold text-red-700">The policy register is temporarily unavailable.</p><p className="mt-1 text-[9.5px] text-[#64748B]">Please refresh the page or try again shortly.</p></div>; }
