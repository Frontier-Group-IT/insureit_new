import { AppShell } from "@/components/shell";
import Link from "next/link";
import { ItSuperUserDeletePanel } from "@/components/it-super-user-delete-panel";
import { PolicyIntakeWorkspace, type PolicyIntakeViewKey, type PolicyIntakeWorkspaceRow } from "@/components/policy-intake-workspace";
import { hasEffectiveCapability } from "@/lib/effective-permissions";
import { loadPolicyIntakeDuplicateMatches } from "@/lib/policy-intake-duplicate";
import { effectivePolicyIntakeBucket } from "@/lib/policy-intake-status-buckets";
import { aiQueueEnabled, loadAiQueueDisplay } from "@/lib/ai-policy-onboarding-queue-server";
import { autoBookingEnabled } from "@/lib/ai-policy-auto-booking-server";
import { isN8nWorkbenchPrimary } from "@/lib/policy-intake-semi-auto-n8n";
import { requirePolicyIntakeViewer } from "@/lib/policy-intake-server";
import { getAuthenticatedProfile, getServerAccessToken } from "@/lib/auth-server";
import { requireCapability } from "@/lib/master-data-server";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { fetchAllPages } from "@/lib/fetch-all-pages";
import { getPartnerEmployeeIntakeReadScope } from "@/lib/partner-policy-intake-read-access";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type PolicyIntakeListRow = Omit<PolicyIntakeWorkspaceRow, "submitted_by_name"> & {
  submitted_by_profile_id: string | null;
  submitted_by_portal_account_id: string | null;
};
type ProfileName = { id: string; full_name: string };
type PortalAccount = { id: string; intermediary_id: string; auth_user_id: string | null };
type BranchContact = { legacy_branch_profile_id: string | null; contact_name: string | null };
type IntermediaryName = { id: string; display_name: string };
type PolicyIntakeSearchParams = { view?: string };

function resolveInitialView(value: string | undefined, reviewer: boolean, _organizationViewer: boolean): PolicyIntakeViewKey {
  if (value === "in_review") return "in_review";
  if (value === "open") return "open";
  if (value === "all") return "all";
  // Reviewers start with actionable work, including organization-wide reviewers.
  return reviewer ? "action" : "open";
}

export default async function PolicyIntakesPage({ searchParams }: { searchParams?: Promise<PolicyIntakeSearchParams> }) {
  const { profile: requester } = await getAuthenticatedProfile(await getServerAccessToken());
  const isDownlineHead = requester?.role === "operations_head_life";
  const profile = isDownlineHead ? await requireCapability("view_policies") : await requirePolicyIntakeViewer();
  const params = searchParams ? await searchParams : undefined;
  const [reviewer, creator] = await Promise.all([
    isDownlineHead ? Promise.resolve(true) : hasEffectiveCapability(profile, "review_policy_intakes", "edit"),
    isDownlineHead ? Promise.resolve(true) : hasEffectiveCapability(profile, "create_policy_intakes", "edit"),
  ]);
  const organizationViewer = ["super_admin", "admin", "it_super_user"].includes(profile.role ?? "");
  const initialView = resolveInitialView(params?.view, reviewer, organizationViewer);
  const admin = createSupabaseAdminClient();
  // Resolve the same employee permissions and reporting scope as the Partner App.
  const intakeScope = await getPartnerEmployeeIntakeReadScope({ actor_kind: "employee", profile_id: profile.id });
  const intakeOrFilter = intakeScope.mode === "or" ? intakeScope.predicates : null;
  const submitterFilter = intakeScope.mode === "submitter" ? intakeScope.profileId
    : intakeScope.mode === "none" ? "00000000-0000-0000-0000-000000000000" : null;
  // Fetch the entire authorized result set, not only the first 500/1000 records.
  const { data, error } = await fetchAllPages<PolicyIntakeListRow, unknown>((from, to) => {
    let page = admin.from("policy_intake_requests")
      .select("id,intake_number,status,policy_type,lead_source_name,lead_source_type,lead_source_code,customer_mobile,created_at,finalized_at,ocr_status,ocr_fields,file_name,processing_lane,assigned_to_profile_id,submitted_by_profile_id,submitted_by_portal_account_id")
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, to);
    if (intakeOrFilter) page = page.or(intakeOrFilter);
    else if (submitterFilter) page = page.eq("submitted_by_profile_id", submitterFilter);
    return page.returns<PolicyIntakeListRow[]>();
  });

  if (error) console.error("[policy-intakes] list query failed", {
    profileId: profile.id,
    role: profile.role,
    code: (error as { code?: string }).code ?? "unknown",
    scope: intakeOrFilter ? "hierarchy" : submitterFilter ? "submitter" : "organization",
  });
  const allRows = data ?? [];
  // Keep all authorized rows for history; actionable tabs filter lanes in the workspace.
  const rows = allRows;
  // A privileged viewer with no rows must not be told the organization has no intakes
  // without checking the underlying table independently. This is only a diagnostic
  // consistency guard; it does not change authorization or widen any user's scope.
  let zeroListMismatch = false;
  let zeroListCheckFailed = false;
  if (!error && organizationViewer && allRows.length === 0) {
    const counting = admin.from("policy_intake_requests").select("id", { count:"exact",head:true });
    const {count,error:countError}=await counting;
    zeroListCheckFailed = Boolean(countError);
    zeroListMismatch = !countError && (count ?? 0) > 0;
    console.error("[policy-intakes] privileged zero-list verification", {
      profileId: profile.id,
      role: profile.role,
      count: countError ? null : count,
      countErrorCode: countError?.code ?? null,
      listScope: intakeOrFilter ? "hierarchy" : submitterFilter ? "submitter" : "organization",
    });
  }
  const profileIds = Array.from(new Set(rows.map((row) => row.submitted_by_profile_id).filter(Boolean) as string[]));
  const portalAccountIds = Array.from(new Set(rows.map((row) => row.submitted_by_portal_account_id).filter(Boolean) as string[]));
  const [{ data: profileRows }, { data: portalAccountRows }, { data: branchContacts }] = await Promise.all([
    profileIds.length
      ? admin.from("profiles").select("id,full_name").in("id", profileIds).returns<ProfileName[]>()
      : Promise.resolve({ data: [] as ProfileName[] }),
    portalAccountIds.length
      ? admin.from("intermediary_portal_accounts").select("id,intermediary_id,auth_user_id").in("id", portalAccountIds).returns<PortalAccount[]>()
      : Promise.resolve({ data: [] as PortalAccount[] }),
    profileIds.length
      ? admin.from("partner_branches").select("legacy_branch_profile_id,contact_name").in("legacy_branch_profile_id", profileIds).returns<BranchContact[]>()
      : Promise.resolve({ data: [] as BranchContact[] }),
  ]);
  // Resolve the branch from the submitting login, not the shared lead source.
  // Both the current and legacy branch login relationships are supported.
  const [loginLinksResult, branchAccessResult] = await Promise.all([
    profileIds.length
      ? admin.from("partner_branch_login_links").select("profile_id,branch_id").in("profile_id", profileIds)
      : Promise.resolve({ data: [] as { profile_id: string; branch_id: string }[], error: null }),
    profileIds.length
      ? admin.from("portal_access_identities").select("profile_id,entity_id").in("profile_id", profileIds).eq("entity_type", "branch")
      : Promise.resolve({ data: [] as { profile_id: string; entity_id: string }[], error: null }),
  ]);
  const legacyPartnerIds = [...new Set((branchAccessResult.data ?? []).map((row) => row.entity_id).filter(Boolean))];
  const { data: legacyProfiles, error: legacyProfilesError } = legacyPartnerIds.length
    ? await admin.from("partner_branch_profiles").select("id,partner_id,contact_name").in("partner_id", legacyPartnerIds)
    : { data: [] as { id: string; partner_id: string; contact_name: string | null }[], error: null };
  const branchIds = [...new Set((loginLinksResult.data ?? []).map((row) => row.branch_id).filter(Boolean))];
  const legacyBranchProfileIds = [...new Set((legacyProfiles ?? []).map((row) => row.id))];
  const branchPredicates = [
    ...(branchIds.length ? [`id.in.(${branchIds.join(",")})`] : []),
    ...(legacyBranchProfileIds.length ? [`legacy_branch_profile_id.in.(${legacyBranchProfileIds.join(",")})`] : []),
  ];
  const { data: linkedBranches, error: linkedBranchesError } = branchPredicates.length
    ? await admin.from("partner_branches").select("id,legacy_branch_profile_id,contact_name").or(branchPredicates.join(","))
    : { data: [] as { id: string; legacy_branch_profile_id: string | null; contact_name: string | null }[], error: null };
  const portalProfileIds = Array.from(new Set((portalAccountRows ?? []).map((account) => account.auth_user_id).filter(Boolean) as string[]));
  const { data: portalProfiles } = portalProfileIds.length
    ? await admin.from("profiles").select("id,full_name").in("id", portalProfileIds).returns<ProfileName[]>()
    : { data: [] as ProfileName[] };
  const profileNameById = new Map([...(profileRows ?? []), ...(portalProfiles ?? [])].map((item) => [item.id, item.full_name]));
  const portalAccountById = new Map((portalAccountRows ?? []).map((item) => [item.id, item]));
  const contactByBranchId = new Map((linkedBranches ?? []).map((row) => [row.id, row.contact_name?.trim() || ""]));
  const contactByLegacyProfileId = new Map((linkedBranches ?? []).filter((row) => row.legacy_branch_profile_id).map((row) => [row.legacy_branch_profile_id!, row.contact_name?.trim() || ""]));
  const legacyContactByPartnerId = new Map((legacyProfiles ?? []).map((row) => [row.partner_id, contactByLegacyProfileId.get(row.id) || row.contact_name?.trim() || ""]));
  const branchContactByProfileId = new Map((branchContacts ?? [])
    .filter((branch) => branch.legacy_branch_profile_id && branch.contact_name?.trim())
    .map((branch) => [branch.legacy_branch_profile_id!, branch.contact_name!.trim()]));
  if (!loginLinksResult.error && !branchAccessResult.error && !legacyProfilesError && !linkedBranchesError) {
    for (const link of loginLinksResult.data ?? []) {
      const contact = contactByBranchId.get(link.branch_id);
      if (contact) branchContactByProfileId.set(link.profile_id, contact);
    }
    for (const access of branchAccessResult.data ?? []) {
      const contact = legacyContactByPartnerId.get(access.entity_id);
      if (contact && !branchContactByProfileId.get(access.profile_id)) branchContactByProfileId.set(access.profile_id, contact);
    }
  }

  const rowsWithSubmitters: PolicyIntakeWorkspaceRow[] = rows.map((row) => {
    const profileId = row.submitted_by_profile_id;
    const portalAccount = row.submitted_by_portal_account_id
      ? portalAccountById.get(row.submitted_by_portal_account_id)
      : null;
    const portalProfileId = portalAccount?.auth_user_id ?? null;
    const submittedBy = (profileId ? branchContactByProfileId.get(profileId) : null)
      || (profileId ? profileNameById.get(profileId)?.trim() : null)
      || (portalProfileId ? profileNameById.get(portalProfileId)?.trim() : null)
      || (portalAccount ? "Partner contact unavailable" : "Sales user");
    return { ...row, submitted_by_name: submittedBy };
  });
  const duplicateCheck = error ? null : await loadPolicyIntakeDuplicateMatches(admin, rows);
  // The register and AI Studio must use the same effective status and confirmed
  // queue-duplicate evidence. Only authorized Intake IDs are looked up.
  const openRows = rowsWithSubmitters.filter(row =>
    ["ready_for_review","in_review","needs_attention","processing"].includes(row.status));
  const queue = duplicateCheck?.ok && isN8nWorkbenchPrimary() && aiQueueEnabled()
    ? await loadAiQueueDisplay(openRows.map(row => row.id))
    : new Map();
  const autoRequested = autoBookingEnabled();
  // Only authorized IT operators may reset a failed/exception AI queue.
  // Normal reviewers can request a due, already-pending worker fetch.
  const canResetAiQueue = ["it_super_user", "super_admin"].includes(profile.role ?? "")
    && await hasEffectiveCapability(profile, "manage_system", "approve");
  const workspaceRows: PolicyIntakeWorkspaceRow[] = duplicateCheck?.ok
    ? rowsWithSubmitters.map(row => {
      const duplicate = duplicateCheck.matches.has(row.id);
      const evidence = queue.get(row.id);
      const effective_bucket = effectivePolicyIntakeBucket(row, duplicate, evidence, autoRequested);
      return { ...row, status: duplicate ? "Duplicate" : row.status, effective_bucket, ai_queue_state: queue.get(row.id)?.state ?? null, ai_queue_retry_after: queue.get(row.id)?.retry_after ?? null };
    })
    : [];
  if (duplicateCheck && !duplicateCheck.ok) {
    console.error("[policy-intakes] duplicate verification failed", {
      profileId: profile.id,
      role: profile.role,
      rowCount: rows.length,
    });
  }
  const unavailable = Boolean(error || zeroListMismatch || zeroListCheckFailed || (duplicateCheck && !duplicateCheck.ok));

  return <AppShell title={reviewer ? "Policy Intakes" : "My Policy Intakes"}>
    {profile.role === "it_super_user" && !unavailable ? <ItSuperUserDeletePanel
      entity="policy_intake"
      title="Delete policy intake record"
      records={workspaceRows.filter(intake => intake.processing_lane === "manual").map((intake) => ({
        id: intake.id,
        label: intake.intake_number,
        detail: [intake.status.replaceAll("_", " "), intake.lead_source_name, intake.customer_mobile].filter(Boolean).join(" • "),
      }))}
    /> : null}
    {unavailable ? <div className="mx-auto max-w-[1480px] rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[10px] font-semibold text-red-700">Policy Intakes are temporarily unavailable. Please refresh this page. If the issue continues, contact support and mention the Policy Intake Queue.</div> : <PolicyIntakeWorkspace rows={workspaceRows} reviewer={reviewer} creator={creator} canResetAiQueue={canResetAiQueue} currentProfileId={profile.id} initialView={initialView} resetView={organizationViewer ? "open" : undefined} />}
  </AppShell>;
}
