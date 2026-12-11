import { RegisterEmptyState } from "@/components/shared/register-empty-state";
import Link from "next/link";
import { isActivatedIntermediaryRegistration } from "./legacy-intermediary-activation";
import { Search } from "lucide-react";
import { compactDarkActionClassName, compactPrimaryActionClassName, compactSecondaryActionClassName } from "@/components/action-styles";
import { AppShell } from "@/components/shell";
import { FormSubmitButton } from "@/components/form-submit-button";
import { getAccessibleIntermediaryApplicationIds, getAccessibleIntermediaryIds } from "@/lib/employee-access-scope";
import { requirePospMispManager } from "@/lib/master-data-server";
import { hasEffectiveCapability } from "@/lib/effective-permissions";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { fetchAllPages } from "@/lib/fetch-all-pages";
import { FreshAccountReviewLink } from "./applications/account-review-back-link";
import { createLinkedIntermediaryAccount } from "./applications/[id]/account-review-actions";
import { PartnerRegisterClient, type PartnerRegisterRow } from "./partner-register-client";
import { loadPartnerAccountCounts } from "@/lib/partner-register-account-counts";
import { createIntermediaryPortalLogin } from "./portal-account-actions";
import { resendIntermediaryPortalInvite } from "./resend-portal-invite-action";

export type IntermediaryType = "posp" | "misp" | "partner";
type IntermediaryRow = {
  id: string;
  intermediary_code: string | null;
  onboarding_id: string | null;
  intermediary_type: IntermediaryType;
  requested_type: "posp" | "misp";
  display_name: string;
  mobile: string | null;
  email: string | null;
  city: string | null;
  iib_status: string;
  compliance_status: string;
  account_status: string;
  portal_access_status: string;
  visibility_level: string;
  application_id: string | null;
  updated_at: string;
};
type ApplicationState = {
  id: string;
  registration_status: string;
  status: string;
  registration_record_id: string | null;
  partner_status: string | null;
  requested_type: "posp" | "misp";
  final_type: string | null;
  draft_data: Record<string, unknown> | null;
  partner_record_id: string | null;
  created_at: string;
};
type Filters = {
  search?: string;
  accountStatus?: string;
  registrationStatus?: string;
  portalAccess?: string;
  typeFilter?: IntermediaryType | null;
  success?: string;
  error?: string;
  periodFrom?: string;
  periodTo?: string;
  defaultPeriodFrom?: string;
  defaultPeriodTo?: string;
  selectedPeriod?: "all" | "mtd" | "last_month" | "custom";
  selectedCustomFrom?: string;
  selectedCustomTo?: string;
};
const REGISTERED_STATUS = "iib_registered";
const APPLICATION_SELECT = "id,registration_status,status,registration_record_id,partner_status,requested_type,final_type,draft_data,partner_record_id,created_at";

export async function IntermediaryRegister({
  selectedType,
  search = "",
  accountStatus = "",
  registrationStatus = "",
  portalAccess = "",
  typeFilter = null,
  success,
  error,
  periodFrom,
  periodTo,
  defaultPeriodFrom,
  defaultPeriodTo,
  selectedPeriod = "all",
  selectedCustomFrom,
  selectedCustomTo,
}: { selectedType: IntermediaryType | null } & Filters) {
  const profile = await requirePospMispManager(true);
  const admin = createSupabaseAdminClient();
  const effectiveType = selectedType ?? typeFilter;
  const accessibleIds = await getAccessibleIntermediaryIds(profile.id, profile.role);
  const canReview = await hasEffectiveCapability(profile, "review_intermediary_application", "edit");
  // Mobile applications are not intermediary master records until reviewed/activated.
  // The same application-level scope as the review page must govern their visibility.
  const accessibleApplicationIds = selectedType === "partner"
    ? await getAccessibleIntermediaryApplicationIds(profile.id, profile.role)
    : [];


  const buildRequest = (from?: number, to?: number) => {
    let request = admin
      .from("intermediaries")
      .select("id,intermediary_code,onboarding_id,intermediary_type,requested_type,display_name,mobile,email,city,iib_status,compliance_status,account_status,portal_access_status,visibility_level,application_id,updated_at")
      .order("updated_at", { ascending: false })
      .order("id", { ascending: false });
    if (accessibleIds !== null) request = accessibleIds.length ? request.in("id", accessibleIds) : request.in("id", ["00000000-0000-0000-0000-000000000000"]);
    if (effectiveType) request = request.eq("intermediary_type", effectiveType);
    if (accountStatus && selectedType !== "partner") request = request.eq("account_status", accountStatus);
    if (portalAccess) request = request.eq("portal_access_status", portalAccess);
    if (search && selectedType !== "partner") request = request.or(`display_name.ilike.%${search}%,mobile.ilike.%${search}%,email.ilike.%${search}%,intermediary_code.ilike.%${search}%`);
    return from === undefined || to === undefined ? request.limit(250) : request.range(from, to);
  };

  // Partner metrics must be ranked across the entire authorized set, not only
  // the 250 most recently updated intermediaries.
  const { data, error: loadError } = selectedType === "partner"
    ? await fetchAllPages<IntermediaryRow, unknown>((from, to) => buildRequest(from, to).returns<IntermediaryRow[]>())
    : await buildRequest().returns<IntermediaryRow[]>();
  let rows = data ?? [];
  const appIds = rows.map((row) => row.application_id).filter((value): value is string => Boolean(value));
  const { data: apps } = appIds.length
    ? await admin.from("intermediary_onboarding_applications").select(APPLICATION_SELECT).in("id", appIds).returns<ApplicationState[]>()
    : { data: [] as ApplicationState[] };
  const applicationMap = new Map((apps ?? []).map((item) => [item.id, item]));

  rows = rows.filter((row) => {
    if (!row.application_id) return false;
    const application = applicationMap.get(row.application_id);
    return Boolean(application && row.intermediary_type === accountContext(application));
  });
  if (effectiveType) rows = rows.filter((row) => row.intermediary_type === effectiveType);
  if (registrationStatus) rows = rows.filter((row) => applicationMap.get(row.application_id as string)?.registration_status === registrationStatus);
  const partnerCountRows = selectedType === "partner" ? [...rows] : [];
  if (selectedType === "partner" && accountStatus) {
    rows = rows.filter((row) => {
      const active = applicationMap.get(row.application_id as string)?.partner_status === "active_partner";
      return accountStatus === "active" ? active : accountStatus === "onboarding" ? !active : true;
    });
  }

  // Include saved Partner App applications that have not yet materialized into
  // intermediaries. Read only: do not create fake partner master records or
  // bypass activation, documents, review, and registration rules.
  type MobileApplication = ApplicationState;
  const mobileApplications: MobileApplication[] = [];
  let mobileLoadError = false;
  if (selectedType === "partner" && (accessibleApplicationIds === null || accessibleApplicationIds.length)) {
    const permittedIds = accessibleApplicationIds === null ? null : new Set(accessibleApplicationIds);
    const { data: candidates, error: candidatesError } = await fetchAllPages<MobileApplication, unknown>((from, to) => admin
      .from("intermediary_onboarding_applications")
      .select(APPLICATION_SELECT)
      .contains("draft_data", { mobile_partner_only: true })
      .in("status", ["submitted", "under_review", "changes_requested"])
      .order("id", { ascending: true })
      .range(from, to)
      .returns<MobileApplication[]>());
    if (candidatesError) mobileLoadError = true;
    else for (const application of candidates ?? []) {
      if (permittedIds !== null && !permittedIds.has(application.id)) continue;
      if (application.partner_status === "active_partner") continue;
      if (application.draft_data?.account_context !== "partner") continue;
      if (registrationStatus && application.registration_status !== registrationStatus) continue;
      mobileApplications.push(application);
    }
  }
  // Even if a master row is outside this page's intermediary query, never
  // manufacture a second visible entry for an already-linked application.
  const alreadyLinked = new Set(rows.map(row => row.application_id).filter((id): id is string => Boolean(id)));
  for (let index = 0; index < mobileApplications.length; index += 100) {
    const batch = mobileApplications.slice(index, index + 100).map(app => app.id);
    const { data: linked, error: linkError } = await admin.from("intermediaries")
      .select("application_id").in("application_id", batch);
    if (linkError) { mobileLoadError = true; break; }
    for (const row of linked ?? []) if (row.application_id) alreadyLinked.add(row.application_id);
  }

  const partnerRecordIds = selectedType === "partner" ? rows
    .filter((row) => {
      const application = applicationMap.get(row.application_id as string);
      return application?.partner_status === "active_partner";
    })
    .map((row) => applicationMap.get(row.application_id as string)?.partner_record_id)
    .filter((value): value is string => Boolean(value)) : [];
  const { data: relatedApplications } = partnerRecordIds.length
    ? await admin
        .from("intermediary_onboarding_applications")
        .select(APPLICATION_SELECT)
        .in("partner_record_id", [...new Set(partnerRecordIds)])
        .returns<ApplicationState[]>()
    : { data: [] as ApplicationState[] };
  const linkedApplicationMap = new Map<string, ApplicationState>();
  for (const related of relatedApplications ?? []) {
    const context = accountContext(related);
    if (!related.partner_record_id || context === "partner") continue;
    if (!linkedApplicationMap.has(related.partner_record_id)) linkedApplicationMap.set(related.partner_record_id, related);
  }

  const count = selectedType ? (() => 0) : await buildRegisterCounter(admin, accessibleIds);

  const pageTitle = selectedType === "posp" ? "POSP" : selectedType === "misp" ? "MISP" : selectedType === "partner" ? "Partners" : "Overview";
  const searchAction = selectedType ? `/intermediaries/${selectedType}` : "/intermediaries";
  const successMessage = success === "portal_login_invited"
    ? "Password creation link sent."
    : success === "portal_invite_resent"
      ? "A fresh password creation link has been sent."
      : success === "documents_completed"
        ? "Documents saved and Partner activated."
        : "Action completed.";
  const activeMetric = typeFilter;
  const partnerCounts = selectedType === "partner"
    ? partnerCountRows.reduce((acc, row) => {
        const app = applicationMap.get(row.application_id as string);
        if (app?.partner_status === "active_partner") acc.active += 1;
        else acc.onboarding += 1;
        return acc;
      }, { active: 0, onboarding: 0 })
    : { active: 0, onboarding: 0 };

  // One service-role RPC for all visible partners, rather than three queries per row.
  // A failed/unapplied migration leaves metrics unavailable instead of showing false zeroes.
  const partnerBusinessIds = [...new Set(partnerCountRows.map((row) =>
    applicationMap.get(row.application_id as string)?.partner_record_id
  ).filter((value): value is string => Boolean(value)))];
  const { data: partnerBusinessData, error: partnerBusinessError } =
    selectedType === "partner" && partnerBusinessIds.length
      ? await admin.rpc("partner_register_period_business_metrics", { p_partner_ids: partnerBusinessIds, p_from_date: periodFrom, p_to_date: periodTo })
      : { data: [], error: null };
  type PartnerBusinessMetric = { partner_id: string; policy_count: number | string; customer_count: number | string; net_premium: number | string; payout: number | string };
  const partnerBusinessMap = new Map<string, PartnerBusinessMetric>(
    ((partnerBusinessData ?? []) as PartnerBusinessMetric[]).map((metric) => [metric.partner_id, metric])
  );

  // Fetch current Group membership only for Partners already authorized in this register.
  type CurrentGroupMembership = { partner_id: string; group_id: string };
  type CurrentGroup = { id: string; group_name: string };
  const groupMemberships: CurrentGroupMembership[] = [];
  let groupLookupFailed = false;
  if (selectedType === "partner" && partnerBusinessIds.length) {
    for (let index = 0; index < partnerBusinessIds.length; index += 100) {
      const { data, error } = await admin.from("intermediary_group_memberships")
        .select("partner_id,group_id")
        .in("partner_id", partnerBusinessIds.slice(index, index + 100))
        .is("effective_to", null)
        .returns<CurrentGroupMembership[]>();
      if (error) { groupLookupFailed = true; break; }
      groupMemberships.push(...(data ?? []));
    }
  }
  const groupIds = [...new Set(groupMemberships.map(item => item.group_id))];
  const groupsById = new Map<string, string>();
  if (!groupLookupFailed) {
    for (let index = 0; index < groupIds.length; index += 100) {
      const { data, error } = await admin.from("intermediary_groups")
        .select("id,group_name")
        .in("id", groupIds.slice(index, index + 100))
        .returns<CurrentGroup[]>();
      if (error) { groupLookupFailed = true; break; }
      for (const group of data ?? []) groupsById.set(group.id, group.group_name);
    }
  }
  const groupsByPartner = new Map<string, string[]>();
  for (const membership of groupMemberships) {
    const list = groupsByPartner.get(membership.partner_id) ?? [];
    if (!list.includes(membership.group_id)) list.push(membership.group_id);
    groupsByPartner.set(membership.partner_id, list);
  }

  const partnerAccountCounts = selectedType === "partner"
    ? await loadPartnerAccountCounts(partnerCountRows.flatMap(row => {
        const partnerId = applicationMap.get(row.application_id as string)?.partner_record_id;
        return partnerId ? [{ partnerId, intermediaryId: row.id }] : [];
      }))
    : new Map<string, { associateCount: number | null; branchCount: number | null }>();

  if (selectedType === "partner") {
    const clientRows: PartnerRegisterRow[] = partnerCountRows.map((row) => {
      const app = applicationMap.get(row.application_id as string);
      const linked = app?.partner_record_id ? linkedApplicationMap.get(app.partner_record_id) : undefined;
      const allowedType = app?.requested_type ?? row.requested_type;
      const linkedType = linked ? accountContext(linked) : allowedType;
      const assignedRm = textValue(app?.draft_data?.associate_name) ?? "Not assigned";
      const partnerComplete = app?.partner_status === "active_partner";
      const partnerId = displayIdentity(row, app, "partner");
      const metric = app?.partner_record_id && !partnerBusinessError ? partnerBusinessMap.get(app.partner_record_id) : undefined;
      const linkedLabel = linked ? linkedAccountLabel(linkedType, linked) : "Not created";
      const matchingGroupIds = app?.partner_record_id ? groupsByPartner.get(app.partner_record_id) ?? [] : [];
      // Ambiguous membership fails closed rather than arbitrarily choosing a Group.
      const groupId = !groupLookupFailed && matchingGroupIds.length === 1 && groupsById.has(matchingGroupIds[0]) ? matchingGroupIds[0] : null;
      const groupName = groupId ? groupsById.get(groupId) ?? null : null;
      return {
        id: row.id,
        applicationId: row.application_id as string,
        partnerRecordId: app?.partner_record_id ?? null,
        displayName: row.display_name,
        mobile: mobile10(row.mobile),
        partnerId,
        groupId,
        groupName,
        associateCount: app?.partner_record_id ? partnerAccountCounts.get(app.partner_record_id)?.associateCount ?? null : null,
        branchCount: app?.partner_record_id ? partnerAccountCounts.get(app.partner_record_id)?.branchCount ?? null : null,
        accountType: allowedType === "misp" ? "Business" : "Individual",
        assignedRm,
        onboardingDate: app?.created_at ?? row.updated_at,
        linkedLabel,
        linkedHref: linked ? `/intermediaries/applications/${linked.id}` : null,
        portalAccess: portalAccessLabel(row.portal_access_status),
        partnerStatus: linked
          ? (isActivatedIntermediaryRegistration(linked) ? "Active" : "Onboarding")
          : "Not Created",
        policyCount: metric ? Number(metric.policy_count) : null,
        customerCount: metric ? Number(metric.customer_count) : null,
        netPremium: metric ? Number(metric.net_premium) : null,
        payout: metric ? Number(metric.payout) : null,
        active: partnerComplete,
        createType: allowedType,
        canCreateLinked: canReview && partnerComplete && !linked,
        searchText: [
          row.display_name,
          mobile10(row.mobile),
          row.email,
          row.city,
          partnerId,
          groupName,
          assignedRm,
          linkedLabel,
          portalAccessLabel(row.portal_access_status),
          partnerStatusLabel(app?.partner_status ?? row.account_status),
        ].filter(Boolean).join(" ").toLowerCase(),
      };
    });
    if (!mobileLoadError) for (const application of mobileApplications) {
      if (alreadyLinked.has(application.id)) continue;
      const draft = application.draft_data;
      const type = application.requested_type;
      const name = textValue(type === "misp" ? draft?.misp_name : draft?.pos_name) ?? "Unnamed Partner";
      const mobile = mobile10(textValue(draft?.applicant_phone) ?? "");
      const assignedRm = textValue(draft?.associate_name) ?? "Not assigned";
      const partnerId = `Pending · ${application.id.slice(0, 8)}`;
      clientRows.push({
        // This is an application-only display row, NOT an intermediary master ID.
        id: application.id,
        isApplicationOnly: true,
        applicationId: application.id,
        partnerRecordId: null,
        displayName: name,
        mobile,
        partnerId,
        groupId: null,
        groupName: null,
        associateCount: null,
        branchCount: null,
        accountType: type === "misp" ? "Business" : "Individual",
        assignedRm,
        onboardingDate: application.created_at,
        linkedLabel: "Not created",
        linkedHref: null,
        portalAccess: "Not created",
        partnerStatus: "Onboarding",
        policyCount: null,
        customerCount: null,
        netPremium: null,
        payout: null,
        active: false,
        createType: type,
        canCreateLinked: false,
        searchText: [name, mobile, textValue(draft?.applicant_email), partnerId,
          assignedRm, type, "onboarding"].filter(Boolean).join(" ").toLowerCase(),
      });
    }
    return (
      <AppShell title={pageTitle}>
        <PartnerRegisterClient rows={clientRows} canPermanentDelete={profile.role === "it_super_user"} initialSearch={search} initialStatus={accountStatus} initialPeriod={selectedPeriod} initialDateFrom={selectedCustomFrom} initialDateTo={selectedCustomTo} success={success} error={error} loadError={Boolean(loadError || partnerBusinessError || mobileLoadError)} />
      </AppShell>
    );
  }

  return (
    <AppShell title={pageTitle}>
      <div className="mx-auto max-w-[1480px] space-y-4 pb-6">
        {!selectedType ? <section className="overflow-hidden rounded-2xl border border-[#DCE5EF] bg-white/75 shadow-sm backdrop-blur"><div className="grid gap-px bg-[#E2E8F0] sm:grid-cols-3"><MetricFilter label="POSP" value={count("posp")} href={metricHref("posp", search, activeMetric)} active={activeMetric === "posp"} /><MetricFilter label="MISP" value={count("misp")} href={metricHref("misp", search, activeMetric)} active={activeMetric === "misp"} /><MetricFilter label="Partners" value={count("partner")} href={metricHref("partner", search, activeMetric)} active={activeMetric === "partner"} /></div></section> : null}
        {success ? <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[10.5px] font-medium text-emerald-700">{successMessage}</div> : null}
        {error ? <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[10.5px] font-medium text-red-700">{decodeURIComponent(error)}</div> : null}

        <section className="overflow-hidden rounded-2xl border border-[#DCE5EF] bg-white shadow-sm">
          <div className="grid items-center gap-5 border-b border-[#E7ECF3] bg-[#FAFBFD] px-5 py-3.5 lg:grid-cols-[auto_minmax(280px,460px)_1fr]">
            <h2 className="whitespace-nowrap text-[12.5px] font-semibold text-[#17203A]">Intermediary Register</h2>
            <form method="get" action={searchAction} className="relative min-w-0 max-w-[460px]">
              {accountStatus ? <input type="hidden" name="account_status" value={accountStatus} /> : null}
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
              <input name="q" defaultValue={search} placeholder="Search name, mobile, email or ID" className="h-9 w-full rounded-lg border border-[#D8E1EC] bg-white pl-9 pr-3 text-[10.5px] text-[#17203A] outline-none placeholder:text-[#94A3B8] focus:border-[#315FEA] focus:ring-2 focus:ring-[#E6ECFF]" />
            </form>
            <div className="flex items-center justify-end gap-1.5 whitespace-nowrap text-[9.5px] font-semibold">
              <Link href={registerFilterHref(searchAction, search, "")} className={`rounded-lg px-2.5 py-1.5 transition ${!accountStatus ? "bg-[#0F2A55] text-white" : "text-[#526178] hover:bg-white hover:text-[#0F2A55]"}`}>All <span className="ml-1">{partnerCountRows.length}</span></Link>
              <Link href={registerFilterHref(searchAction, search, "active")} className={`rounded-lg px-2.5 py-1.5 transition ${accountStatus === "active" ? "bg-emerald-100 text-emerald-800" : "text-[#526178] hover:bg-emerald-50 hover:text-emerald-700"}`}>Active <span className="ml-1">{partnerCounts.active}</span></Link>
              <Link href={registerFilterHref(searchAction, search, "onboarding")} className={`rounded-lg px-2.5 py-1.5 transition ${accountStatus === "onboarding" ? "bg-amber-100 text-amber-800" : "text-[#526178] hover:bg-amber-50 hover:text-amber-700"}`}>Onboarding <span className="ml-1">{partnerCounts.onboarding}</span></Link>
            </div>
          </div>
          {loadError ? <div className="px-4 py-12 text-center text-[11px] text-red-700">The register could not be loaded.</div> : rows.length ? (
            <DefaultIntermediaryTable rows={rows} applicationMap={applicationMap} selectedType={selectedType} canReview={canReview} searchAction={searchAction} />
          ) : <RegisterEmptyState title="No records found" description="Try adjusting the search or filters." />}
        </section>
      </div>
    </AppShell>
  );
}

function PartnerTable({ rows, applicationMap, linkedApplicationMap, canReview }: { rows: IntermediaryRow[]; applicationMap: Map<string, ApplicationState>; linkedApplicationMap: Map<string, ApplicationState>; canReview: boolean }) {
  return <div className="overflow-x-auto"><table className="w-full min-w-[1120px] table-fixed text-left text-[10.5px]"><thead className="border-b text-[8.5px] uppercase text-[#64748B]"><tr><th className="px-4 py-3">Partner Name</th><th className="px-3 py-3">Mobile Number</th><th className="px-3 py-3">Partner ID</th><th className="px-3 py-3">Type</th><th className="px-3 py-3">Assigned RM</th><th className="px-3 py-3">Linked account</th><th className="px-3 py-3">Portal access</th><th className="px-3 py-3">Status</th><th className="px-3 py-3 pr-8 text-right">Action</th></tr></thead><tbody className="divide-y">{rows.map((row) => {
    const app = applicationMap.get(row.application_id as string);
    const linked = app?.partner_record_id ? linkedApplicationMap.get(app.partner_record_id) : undefined;
    const allowedType = app?.requested_type ?? row.requested_type;
    const linkedType = linked ? accountContext(linked) : allowedType;
    const assignedRm = textValue(app?.draft_data?.associate_name) ?? "Not assigned";
    const partnerComplete = app?.partner_status === "active_partner";
    const action = !partnerComplete ? <FreshAccountReviewLink href={`/intermediaries/applications/${row.application_id}`} className={compactDarkActionClassName}>Open</FreshAccountReviewLink> : linked ? <FreshAccountReviewLink href={`/intermediaries/applications/${linked.id}`} className={compactDarkActionClassName}>Open {linkedType.toUpperCase()}</FreshAccountReviewLink> : canReview ? <form action={createLinkedIntermediaryAccount}><input type="hidden" name="application_id" value={row.application_id as string} /><input type="hidden" name="registration_type" value={allowedType} /><FormSubmitButton label={`Create ${allowedType.toUpperCase()}`} pendingLabel={`Creating ${allowedType.toUpperCase()}...`} className={compactPrimaryActionClassName} /></form> : <span className="text-[#94A3B8]">—</span>;
    return <tr key={row.id} className="h-[52px] transition hover:bg-[#F8FAFF]"><td className="truncate px-4 py-3"><FreshAccountReviewLink href={`/intermediaries/applications/${row.application_id}`} className="font-semibold text-[#0F2A55] hover:text-[#315FEA] hover:underline">{row.display_name}</FreshAccountReviewLink></td><td className="truncate px-3 py-3 font-medium text-[#17203A]" title={mobile10(row.mobile)}>{mobile10(row.mobile)}</td><td className="truncate px-3 py-3 font-semibold text-[#0F2A55]" title={displayIdentity(row, app, "partner")}>{displayIdentity(row, app, "partner")}</td><td className="px-3 py-3">{allowedType === "misp" ? "Business" : "Individual"}</td><td className={`truncate px-3 py-3 ${assignedRm === "Not assigned" ? "font-medium text-amber-700" : "text-[#17203A]"}`} title={assignedRm}>{assignedRm}</td><td className="px-3 py-3"><Status value={linked ? linkedAccountLabel(linkedType, linked) : "Not created"} tone="linked" /></td><td className="px-3 py-3"><Status value={portalAccessLabel(row.portal_access_status)} tone="portal" /></td><td className="px-3 py-3"><Status value={partnerStatusLabel(app?.partner_status ?? row.account_status)} tone="account" /></td><td className="px-3 py-3 pr-8 text-right">{action}</td></tr>;
  })}</tbody></table></div>;
}

function DefaultIntermediaryTable({ rows, applicationMap, selectedType, canReview, searchAction }: { rows: IntermediaryRow[]; applicationMap: Map<string, ApplicationState>; selectedType: IntermediaryType | null; canReview: boolean; searchAction: string }) {
  return <div className="overflow-x-auto"><table className="w-full min-w-[1120px] text-left text-[10.5px]"><thead className="border-b text-[8.5px] uppercase text-[#64748B]"><tr><th className="px-4 py-3">Account</th><th className="px-3 py-3">Name</th><th className="px-3 py-3">Account ID</th><th className="px-3 py-3">Parent Partner</th><th className="px-3 py-3">Contact</th><th className="px-3 py-3">Workflow</th><th className="px-3 py-3">Portal / Access</th></tr></thead><tbody className="divide-y">{rows.map((row) => {
    const app = applicationMap.get(row.application_id as string);
    const context = accountContext(app);
    const lifecycle = deriveLifecycle(app, context);
    const isPartnerAccount = context === "partner";
    const canCreateLogin = canReview && isPartnerAccount && app?.partner_status === "active_partner" && row.portal_access_status === "not_created";
    const canResend = canReview && isPartnerAccount && app?.partner_status === "active_partner" && row.portal_access_status === "invited";
    return <tr key={row.id} className="hover:bg-[#FAFCFF]"><td className="px-4 py-3"><p className="font-semibold text-[#0F2A55]">{accountLabel(context, app)}</p><p className="mt-0.5 text-[8.5px] font-medium text-[#64748B]">{isPartnerAccount ? "Parent account" : "Linked account"}</p></td><td className="px-3 py-3"><FreshAccountReviewLink href={`/intermediaries/applications/${row.application_id}`} className="font-semibold text-[#0F2A55] hover:text-[#635BFF] hover:underline">{row.display_name}</FreshAccountReviewLink><p className="mt-0.5 text-[8.5px] text-[#64748B]">{row.city ?? "-"}</p></td><td className="px-3 py-3 font-semibold text-[#0F2A55]">{displayIdentity(row, app, selectedType)}</td><td className="px-3 py-3 text-[#17203A]">{parentPartnerId(row, app)}</td><td className="px-3 py-3"><p>{row.mobile ?? "-"}</p><p className="text-[8.5px] text-[#64748B]">{row.email ?? "-"}</p></td><td className="px-3 py-3"><Status value={lifecycle.stage} /><p className="mt-1 text-[8.5px] text-[#64748B]">{lifecycle.account}</p></td><td className="px-3 py-3">{canCreateLogin ? <form action={createIntermediaryPortalLogin}><input type="hidden" name="intermediary_id" value={row.id} /><input type="hidden" name="return_path" value={searchAction} /><FormSubmitButton label="Create user" pendingLabel="Creating user..." className={compactDarkActionClassName} /></form> : canResend ? <form action={resendIntermediaryPortalInvite}><input type="hidden" name="intermediary_id" value={row.id} /><input type="hidden" name="return_path" value={searchAction} /><FormSubmitButton label="Resend link" pendingLabel="Sending link..." className={`${compactSecondaryActionClassName} border-amber-200 bg-amber-50 text-amber-800 hover:border-amber-300 hover:bg-amber-100`} /></form> : <><Status value={isPartnerAccount ? row.portal_access_status : "Managed from partner"} /><p className="mt-1 text-[8.5px] text-[#94A3B8]">{isPartnerAccount ? "Partner login" : "No separate user"}</p></>}</td></tr>;
  })}</tbody></table></div>;
}

function accountContext(app: ApplicationState | undefined): IntermediaryType { const context = app?.draft_data?.account_context; return context === "posp" || context === "misp" ? context : "partner"; }
function accountLabel(context: IntermediaryType, app: ApplicationState | undefined) { if (context === "partner") return app?.partner_status === "active_partner" ? "Partner" : "Partner onboarding"; return `${context.toUpperCase()} onboarding`; }
function deriveLifecycle(app: ApplicationState | undefined, context = accountContext(app)) { const status = app?.registration_status ?? ""; if (context === "partner") { if (app?.partner_status === "active_partner") return { stage: "Active Partner", account: "Active Partner" }; if (status === "documents_pending") return { stage: "Documents Pending", account: "Partner Onboarding" }; return { stage: "Pending Partner", account: "Partner Onboarding" }; } if (status === REGISTERED_STATUS) return { stage: `Active ${context.toUpperCase()}`, account: `Active ${context.toUpperCase()}` }; if (status.includes("iib") || status.includes("upload")) return { stage: "IIB Upload Pending", account: "Under Onboarding" }; if (status.includes("agreement") && status.includes("complete")) return { stage: "IIB Upload Pending", account: "Under Onboarding" }; if (status.includes("agreement")) return { stage: "Agreement Pending", account: "Under Onboarding" }; if (status.includes("exam") && status.includes("pass")) return { stage: "Agreement Pending", account: "Under Onboarding" }; if (status.includes("training") && status.includes("complete")) return { stage: "Training Completed", account: "Under Onboarding" }; if (status.includes("training") || status.includes("exam")) return { stage: "Training Started", account: "Under Onboarding" }; return { stage: `${context.toUpperCase()} Onboarding Pending`, account: "Under Onboarding" }; }
function permanentCodes(row: IntermediaryRow) { return [row.intermediary_code?.trim(), row.onboarding_id?.trim()].filter((value): value is string => Boolean(value) && !value!.startsWith("PENDING-")); }
function displayIdentity(row: IntermediaryRow, app: ApplicationState | undefined, selectedType: IntermediaryType | null) { const context = selectedType ?? accountContext(app); const codes = permanentCodes(row); if (context === "partner") return codes[0] ?? textValue(app?.draft_data?.legacy_partner_code) ?? "Partner ID pending"; return codes[0] ?? textValue(app?.draft_data?.legacy_registration_code) ?? textValue(app?.draft_data?.existing_registration_code) ?? `${context.toUpperCase()} ID pending`; }
function parentPartnerId(row: IntermediaryRow, app: ApplicationState | undefined) { const context = accountContext(app); const codes = permanentCodes(row); const prefixedPartnerId = codes.find((code) => code.startsWith("PART-")); const linkedCode = textValue(app?.draft_data?.linked_partner_code) ?? textValue(app?.draft_data?.legacy_partner_code); if (context === "partner") return "Self"; return linkedCode ?? prefixedPartnerId ?? "Partner ID pending"; }
function partnerLocation(row: IntermediaryRow, app: ApplicationState | undefined) { const city = textValue(app?.draft_data?.city) ?? row.city; const state = textValue(app?.draft_data?.state); return [city, state].filter(Boolean).join(", ") || "—"; }
function linkedAccountLabel(type: IntermediaryType, app: ApplicationState) { if (isActivatedIntermediaryRegistration(app)) return `${type.toUpperCase()} active`; return `${type.toUpperCase()} onboarding`; }
function portalAccessLabel(status: string) { if (status === "active") return "Active"; if (status === "invited") return "Invitation sent"; if (status === "disabled" || status === "suspended") return "Disabled"; return "Not created"; }
function partnerStatusLabel(status: string) { if (status === "active_partner" || status === "active") return "Active"; if (status === "suspended_partner" || status === "suspended") return "Suspended"; if (status === "inactive_partner" || status === "inactive") return "Inactive"; if (status === "rejected") return "Rejected"; return "Pending"; }
function registerFilterHref(base: string, search: string, status: string) { const params = new URLSearchParams(); if (search) params.set("q", search); if (status) params.set("account_status", status); const query = params.toString(); return `${base}${query ? `?${query}` : ""}`; }
function mobile10(value: string | null | undefined) { const digits = value?.replace(/\D/g, "") ?? ""; return digits.length >= 10 ? digits.slice(-10) : digits || "—"; }
function textValue(value: unknown) { return typeof value === "string" && value.trim() ? value.trim() : null; }

async function buildRegisterCounter(admin: ReturnType<typeof createSupabaseAdminClient>, accessibleIds: string[] | null) {
  let countRequest = admin.from("intermediaries").select("id,intermediary_type,application_id");
  if (accessibleIds !== null) countRequest = accessibleIds.length ? countRequest.in("id", accessibleIds) : countRequest.in("id", ["00000000-0000-0000-0000-000000000000"]);
  const { data: allCounts } = await countRequest.returns<Array<{ id: string; intermediary_type: IntermediaryType; application_id: string | null }>>();
  const countAppIds = (allCounts ?? []).map((row) => row.application_id).filter((value): value is string => Boolean(value));
  const { data: countApps } = countAppIds.length ? await admin.from("intermediary_onboarding_applications").select(APPLICATION_SELECT).in("id", countAppIds).returns<ApplicationState[]>() : { data: [] as ApplicationState[] };
  const countStatusMap = new Map((countApps ?? []).map((item) => [item.id, item]));
  return (type: IntermediaryType) => (allCounts ?? []).filter((row) => { if (!row.application_id || row.intermediary_type !== type) return false; const application = countStatusMap.get(row.application_id); return Boolean(application && accountContext(application) === type); }).length;
}

function MetricFilter({ label, value, href, active }: { label: string; value: number; href: string; active: boolean }) { return <Link href={href} className={`bg-white/90 px-4 py-3 ${active ? "bg-[#EEF2FF]" : ""}`}><p className="text-[9px] uppercase text-[#64748B]">{label}</p><p className="mt-1 text-xl font-semibold">{value}</p></Link>; }
function metricHref(metric: IntermediaryType, search: string, activeMetric: IntermediaryType | null) { const params = new URLSearchParams(); if (search) params.set("q", search); if (activeMetric !== metric) params.set("type", metric); const query = params.toString(); return `/intermediaries${query ? `?${query}` : ""}`; }
function Status({ value, tone = "default" }: { value: string; tone?: "default" | "linked" | "portal" | "account" }) { const normalized = value.toLowerCase(); const cls = tone === "linked" ? "border-violet-200 bg-violet-50 text-violet-700" : tone === "portal" ? "border-sky-200 bg-sky-50 text-sky-700" : tone === "account" ? normalized.includes("active") ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-amber-200 bg-amber-50 text-amber-700" : "border-slate-200 bg-slate-50 text-slate-700"; return <span className={`inline-flex rounded-md border px-2 py-1 text-[8.5px] font-semibold ${cls}`}>{value}</span>; }
