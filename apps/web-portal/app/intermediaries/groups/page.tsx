import { AppShell } from "@/components/shell";
import { ItGroupDeletePanel } from "./it-group-delete-panel";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { fetchAllPages } from "@/lib/fetch-all-pages";
import {
  getIntermediaryGroupEmployeeScope,
  getIntermediaryGroupManager,
  getIntermediaryGroupTransferManager,
  requireIntermediaryGroupViewer,
} from "@/lib/intermediary-group-access";
import {
  BusinessGroupWorkspace,
  type BusinessGroup,
  type BusinessGroupMembership,
  type BusinessGroupPartner,
} from "./business-group-workspace";
import {
  IntermediaryGroupWorkspace,
  type GroupWorkspaceEmployee,
  type GroupWorkspaceGroup,
  type GroupWorkspaceMembership,
  type GroupWorkspacePartner,
} from "./intermediary-group-workspace";
import { SingleEmployeeAccordion } from "./single-employee-accordion";
import styles from "./intermediary-groups-reference.module.css";
import panelStyles from "./intermediary-groups-panel-polish.module.css";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type Query = { success?: string; error?: string };
type ParentIntermediary = {
  id: string;
  application_id: string | null;
  intermediary_code: string | null;
  display_name: string;
  associate_employee_id: string | null;
};
type OnboardingOwner = {
  application_id: string;
  associate_employee_id: string | null;
};
type PartnerRow = {
  id: string;
  partner_code: string;
  partner_kind: string;
  display_name: string;
  source_application_id: string | null;
  parent_partner_id?: string | null;
};
type BranchProfileRow = {
  partner_id: string;
  created_by: string | null;
  email?: string | null;
  phone?: string | null;
  contact_name?: string | null;
};
type GroupRow = {
  id: string;
  group_code: string;
  group_name: string;
  group_mode: "legacy_employee" | "business";
  owner_employee_id: string | null;
  status: string;
  description: string | null;
  created_at: string;
  created_by: string | null;
};

type GroupOwnerRow = { id: string; full_name: string; phone: string | null };
type GroupContactRow = { group_id: string; admin_name: string | null; admin_mobile: string | null };
type GroupPortalIdentity = { entity_id: string; profile_id: string; status: string };
type GroupAssociateAccount = { group_id: string; auth_user_id: string | null; status: string };
type GroupPolicyRow = { id: string; intermediary_group_id: string; issuance_date: string | null };
type GroupGrossPremiumRow = { policy_id: string; gross_premium: number | string | null };

type ViewerProfile = Awaited<ReturnType<typeof requireIntermediaryGroupViewer>>;
type EmployeeScope = Awaited<ReturnType<typeof getIntermediaryGroupEmployeeScope>>;

export default async function IntermediaryGroupsPage({ searchParams }: { searchParams: Promise<Query> }) {
  const query = await searchParams;
  const profile = await requireIntermediaryGroupViewer();
  const scope = await getIntermediaryGroupEmployeeScope(profile);
  const admin = createSupabaseAdminClient();

  // Deployment-order safety for the original Business Group foundation.
  const [{ error: groupSchemaError }, { error: partnerSchemaError }] = await Promise.all([
    admin.from("intermediary_groups").select("group_mode").limit(1),
    admin.from("partners").select("parent_partner_id").limit(1),
  ]);

  if (groupSchemaError || partnerSchemaError) {
    return renderLegacyWorkspace({ query, profile, scope });
  }

  return renderBusinessWorkspace({ query, profile, scope });
}

async function renderBusinessWorkspace({
  query,
  profile,
  scope,
}: {
  query: Query;
  profile: ViewerProfile;
  scope: EmployeeScope;
}) {
  const manager = await getIntermediaryGroupManager();
  const admin = createSupabaseAdminClient();

  const [
    { data: parentIntermediaries, error: parentError },
    { data: onboardingOwners, error: onboardingError },
    { data: partnerRows, error: partnerLoadError },
    { data: groupRows, error: groupLoadError },
    { data: branchProfiles, error: branchProfileLoadError },
  ] = await Promise.all([
    admin
      .from("intermediaries")
      .select("id,application_id,intermediary_code,display_name,associate_employee_id")
      .eq("intermediary_type", "partner")
      .order("display_name")
      .returns<ParentIntermediary[]>(),
    admin
      .from("posp_misp_onboarding_profiles")
      .select("application_id,associate_employee_id")
      .returns<OnboardingOwner[]>(),
    admin
      .from("partners")
      .select("id,partner_code,partner_kind,display_name,source_application_id,parent_partner_id")
      .eq("partner_status", "active_partner")
      .order("display_name")
      .returns<PartnerRow[]>(),
    admin
      .from("intermediary_groups")
      .select("id,group_code,group_name,group_mode,owner_employee_id,status,description,created_at,created_by")
      .eq("status", "active")
      .order("group_name")
      .returns<GroupRow[]>(),
    admin
      .from("partner_branch_profiles")
      .select("partner_id,created_by,email,phone,contact_name")
      .returns<BranchProfileRow[]>(),
  ]);

  const allGroupIds = (groupRows ?? []).map((group) => group.id);
  const allPartnerIds = (partnerRows ?? []).map((partner) => partner.id);
  const membershipResult = allGroupIds.length && allPartnerIds.length
    ? await admin
        .from("intermediary_group_memberships")
        .select("id,group_id,partner_id,effective_from")
        .in("group_id", allGroupIds)
        .in("partner_id", allPartnerIds)
        .is("effective_to", null)
        .returns<BusinessGroupMembership[]>()
    : { data: [] as BusinessGroupMembership[], error: null };

  const parentOwnerByApplication = new Map(
    (parentIntermediaries ?? [])
      .filter((row): row is ParentIntermediary & { application_id: string } => Boolean(row.application_id))
      .map((row) => [row.application_id, row.associate_employee_id]),
  );
  const onboardingOwnerByApplication = new Map(
    (onboardingOwners ?? []).map((row) => [row.application_id, row.associate_employee_id]),
  );
  const branchProfileByPartner = new Map((branchProfiles ?? []).map((row) => [row.partner_id, row]));
  const directOwnerByPartner = new Map<string, string | null>();
  for (const partner of partnerRows ?? []) {
    const applicationId = partner.source_application_id;
    directOwnerByPartner.set(
      partner.id,
      applicationId
        ? parentOwnerByApplication.get(applicationId) ?? onboardingOwnerByApplication.get(applicationId) ?? null
        : null,
    );
  }
  const allowedEmployeeIds = new Set(scope.employeeIds);

  const partners: BusinessGroupPartner[] = (partnerRows ?? []).flatMap((partner) => {
    const isBranchProfile = branchProfileByPartner.has(partner.id);
    const ownerEmployeeId = isBranchProfile && partner.parent_partner_id
      ? directOwnerByPartner.get(partner.parent_partner_id) ?? null
      : directOwnerByPartner.get(partner.id) ?? null;
    const branchCreatedByViewer = isBranchProfile && branchProfileByPartner.get(partner.id)?.created_by === profile.id;

    if (
      scope.mode !== "organization"
      && (!ownerEmployeeId || !allowedEmployeeIds.has(ownerEmployeeId))
      && !branchCreatedByViewer
    ) return [];

    return [{
      id: partner.id,
      partner_code: partner.partner_code,
      partner_kind: partner.partner_kind,
      display_name: partner.display_name,
      parent_partner_id: partner.parent_partner_id ?? null,
      owner_employee_id: ownerEmployeeId,
      is_branch_profile: isBranchProfile,
      email: branchProfileByPartner.get(partner.id)?.email ?? null,
      phone: branchProfileByPartner.get(partner.id)?.phone ?? null,
      contact_name: branchProfileByPartner.get(partner.id)?.contact_name ?? null,
    }];
  });

  const visiblePartnerIds = new Set(partners.map((partner) => partner.id));
  const allMemberships = membershipResult.data ?? [];
  const visibleMemberships = allMemberships.filter((membership) => visiblePartnerIds.has(membership.partner_id));
  const visibleMembershipGroupIds = new Set(visibleMemberships.map((membership) => membership.group_id));

  const groups: BusinessGroup[] = (groupRows ?? []).flatMap((group) => {
    const visible = scope.mode === "organization"
      || (group.group_mode === "legacy_employee" && Boolean(group.owner_employee_id && allowedEmployeeIds.has(group.owner_employee_id)))
      || (group.group_mode === "business" && (group.created_by === profile.id || visibleMembershipGroupIds.has(group.id)));

    if (!visible) return [];
    return [{
      id: group.id,
      group_code: group.group_code,
      group_name: group.group_name,
      group_mode: group.group_mode,
      owner_employee_id: group.owner_employee_id,
      status: group.status,
      description: group.description,
      created_at: group.created_at,
      created_by: group.created_by,
    }];
  });

  const visibleGroupIds = new Set(groups.map((group) => group.id));
  const memberships = visibleMemberships.filter((membership) => visibleGroupIds.has(membership.group_id));

  // Group contact and business metrics are loaded from verified group links,
  // never inferred from a matching customer phone or partner display name.
  const groupOwnerIds = [...new Set(groups.map(g => g.owner_employee_id).filter((id): id is string => Boolean(id)))];
  const [ownerResult, contactResult, identityResult, associateResult] = await Promise.all([
    groupOwnerIds.length
      ? admin.from("employees").select("id,full_name,phone").in("id", groupOwnerIds).returns<GroupOwnerRow[]>()
      : Promise.resolve({data: [] as GroupOwnerRow[], error: null}),
    groups.length
      ? admin.from("group_administrator_contacts").select("group_id,admin_name,admin_mobile").in("group_id", [...visibleGroupIds]).returns<GroupContactRow[]>()
      : Promise.resolve({data: [] as GroupContactRow[], error: null}),
    groups.length
      ? admin.from("portal_access_identities").select("entity_id,profile_id,status").eq("entity_type","group").eq("status","active").in("entity_id", [...visibleGroupIds]).returns<GroupPortalIdentity[]>()
      : Promise.resolve({data: [] as GroupPortalIdentity[], error: null}),
    groups.length
      ? admin.from("group_portal_associate_accounts").select("group_id,auth_user_id,status").in("group_id", [...visibleGroupIds]).returns<GroupAssociateAccount[]>()
      : Promise.resolve({data: [] as GroupAssociateAccount[], error: null}),
  ]);

  const owners = new Map((ownerResult.data ?? []).map(row => [row.id, row]));
  const contacts = new Map((contactResult.data ?? []).map(row => [row.group_id, row]));
  const portalUsersByGroup = new Map<string, Set<string>>();
  for (const identity of identityResult.data ?? []) {
    const identities = portalUsersByGroup.get(identity.entity_id) ?? new Set<string>();
    identities.add(identity.profile_id);
    portalUsersByGroup.set(identity.entity_id, identities);
  }
  for (const account of associateResult.data ?? []) {
    if (account.status !== "active" || !account.auth_user_id) continue;
    const identities = portalUsersByGroup.get(account.group_id) ?? new Set<string>();
    identities.add(account.auth_user_id);
    portalUsersByGroup.set(account.group_id, identities);
  }

  // Aggregate only explicit group-attributed issued policies. Assigning
  // historic policies using a partner's *current* group would misstate business.
  // Only organization-scope viewers get organization-wide financial aggregates.
  const metricsAuthorized = scope.mode === "organization";
  const policyResult = metricsAuthorized && groups.length
    ? await fetchAllPages<GroupPolicyRow, unknown>((from, to) =>
        admin.from("policies").select("id,intermediary_group_id,issuance_date")
          .in("intermediary_group_id", [...visibleGroupIds])
          .eq("status", "active")
          .order("id")
          .range(from, to)
          .returns<GroupPolicyRow[]>(),
      )
    : {data: [] as GroupPolicyRow[], error: null};
  const policyRows = policyResult.data ?? [];
  const grossRows: GroupGrossPremiumRow[] = [];
  let grossError = null;
  // Keep queries bounded to avoid PostgREST URL length and row-limit issues.
  if (metricsAuthorized && !policyResult.error) {
    for (let start = 0; start < policyRows.length; start += 300) {
      const chunk = policyRows.slice(start, start + 300);
      const {data, error} = await admin.from("policy_premium_details")
        .select("policy_id,gross_premium")
        .in("policy_id", chunk.map(row => row.id))
        .returns<GroupGrossPremiumRow[]>();
      if (error) { grossError = error; break; }
      grossRows.push(...(data ?? []));
    }
  }
  const grossByPolicy = new Map(grossRows.map(row => [row.policy_id, row.gross_premium]));
  const reportingAvailable = metricsAuthorized && !policyResult.error && !grossError;
  const groupPolicyMetrics = new Map<string, Array<{id:string;date:string|null;gross:number|null}>>();
  if (reportingAvailable) for (const policy of policyRows) {
    const gross = grossByPolicy.get(policy.id);
    const value = gross === null || gross === undefined ? null : Number(gross);
    const rows = groupPolicyMetrics.get(policy.intermediary_group_id) ?? [];
    rows.push({id:policy.id,date:policy.issuance_date,gross:value !== null && Number.isFinite(value) ? value : null});
    groupPolicyMetrics.set(policy.intermediary_group_id, rows);
  }
  const groupRegisterMetrics = Object.fromEntries(groups.map(group => [
    group.id,
    {
      owner: owners.get(group.owner_employee_id ?? "")?.full_name ?? contacts.get(group.id)?.admin_name ?? "—",
      contact: contacts.get(group.id)?.admin_mobile ?? owners.get(group.owner_employee_id ?? "")?.phone ?? "—",
      portalUsers: identityResult.error || associateResult.error ? null : (portalUsersByGroup.get(group.id)?.size ?? 0),
      policies: reportingAvailable ? (groupPolicyMetrics.get(group.id) ?? []) : null,
    },
  ]));

  // If the additive Branch schema has not reached the runtime yet, keep the
  // current Business Group page readable but disable mutations instead of
  // falling all the way back to the retired Employee-first workspace.
  const loadError = Boolean(
    parentError
    || onboardingError
    || partnerLoadError
    || groupLoadError
    || branchProfileLoadError
    || membershipResult.error
    || ownerResult.error
    || contactResult.error,
  );

  return (
    <AppShell title="Intermediary Groups" backHref="/intermediaries">
      {profile.role === "it_super_user" && !loadError ? <ItGroupDeletePanel groups={groups.map(g => ({id:g.id,name:g.group_name,code:g.group_code}))}/> : null}
      <BusinessGroupWorkspace
        groups={groups}
        partners={partners}
        memberships={memberships}
        registerMetrics={groupRegisterMetrics}
        canManage={Boolean(manager)}
        hierarchyReady={!loadError}
        success={query.success}
        error={query.error}
        loadError={loadError}
      />
    </AppShell>
  );
}

async function renderLegacyWorkspace({
  query,
  profile,
  scope,
}: {
  query: Query;
  profile: ViewerProfile;
  scope: EmployeeScope;
}) {
  const [manager, transferManager] = await Promise.all([
    getIntermediaryGroupManager(),
    getIntermediaryGroupTransferManager(),
  ]);
  const admin = createSupabaseAdminClient();

  let employeeRequest = admin
    .from("employees")
    .select("id,employee_code,full_name,designation")
    .eq("employment_status", "active")
    .order("full_name");
  if (scope.mode !== "organization") {
    employeeRequest = scope.employeeIds.length
      ? employeeRequest.in("id", scope.employeeIds)
      : employeeRequest.in("id", ["00000000-0000-0000-0000-000000000000"]);
  }

  let groupRequest = admin
    .from("intermediary_groups")
    .select("id,group_code,group_name,owner_employee_id,status,description,created_at")
    .eq("status", "active")
    .order("group_name");
  if (scope.mode !== "organization") {
    groupRequest = scope.employeeIds.length
      ? groupRequest.in("owner_employee_id", scope.employeeIds)
      : groupRequest.in("owner_employee_id", ["00000000-0000-0000-0000-000000000000"]);
  }

  const [
    { data: employees },
    { data: parentIntermediaries },
    { data: onboardingOwners },
    { data: partnerRows, error: partnerLoadError },
    { data: groups, error: groupLoadError },
  ] = await Promise.all([
    employeeRequest.returns<GroupWorkspaceEmployee[]>(),
    admin
      .from("intermediaries")
      .select("id,application_id,intermediary_code,display_name,associate_employee_id")
      .eq("intermediary_type", "partner")
      .order("display_name")
      .returns<ParentIntermediary[]>(),
    admin
      .from("posp_misp_onboarding_profiles")
      .select("application_id,associate_employee_id")
      .returns<OnboardingOwner[]>(),
    admin
      .from("partners")
      .select("id,partner_code,partner_kind,display_name,source_application_id")
      .order("display_name")
      .returns<PartnerRow[]>(),
    groupRequest.returns<GroupWorkspaceGroup[]>(),
  ]);

  const parentByApplication = new Map(
    (parentIntermediaries ?? [])
      .filter((row): row is ParentIntermediary & { application_id: string } => Boolean(row.application_id))
      .map((row) => [row.application_id, row]),
  );
  const onboardingOwnerByApplication = new Map(
    (onboardingOwners ?? []).map((row) => [row.application_id, row.associate_employee_id]),
  );
  const scopedEmployeeIds = new Set(scope.employeeIds);

  const partners: GroupWorkspacePartner[] = (partnerRows ?? []).flatMap((partner) => {
    const sourceApplicationId = partner.source_application_id;
    if (!sourceApplicationId) return [];

    const parentIntermediary = parentByApplication.get(sourceApplicationId) ?? null;
    const ownerEmployeeId =
      parentIntermediary?.associate_employee_id ??
      onboardingOwnerByApplication.get(sourceApplicationId) ??
      null;

    if (!ownerEmployeeId) return [];
    if (scope.mode !== "organization" && !scopedEmployeeIds.has(ownerEmployeeId)) return [];

    return [{
      id: partner.id,
      partner_code: partner.partner_code,
      partner_kind: partner.partner_kind,
      display_name: partner.display_name,
      source_application_id: partner.source_application_id,
      owner_employee_id: ownerEmployeeId,
      registration_code: parentIntermediary?.intermediary_code ?? null,
    }];
  });

  const groupIds = (groups ?? []).map((group) => group.id);
  const partnerIds = partners.map((partner) => partner.id);
  const { data: memberships } =
    groupIds.length && partnerIds.length
      ? await admin
          .from("intermediary_group_memberships")
          .select("id,group_id,partner_id,effective_from")
          .in("group_id", groupIds)
          .in("partner_id", partnerIds)
          .is("effective_to", null)
          .returns<GroupWorkspaceMembership[]>()
      : { data: [] as GroupWorkspaceMembership[] };

  return (
    <AppShell title="Intermediary Groups" backHref="/intermediaries">
      <SingleEmployeeAccordion>
        <div className={`${styles.referenceUi} ${panelStyles.scope}`}>
          <IntermediaryGroupWorkspace
            employees={employees ?? []}
            groups={groups ?? []}
            partners={partners}
            memberships={memberships ?? []}
            canManage={Boolean(manager)}
            canTransfer={Boolean(transferManager)}
            defaultOwnerEmployeeId={profile.employee_id ?? ""}
            success={query.success}
            error={query.error}
            loadError={Boolean(groupLoadError || partnerLoadError)}
          />
        </div>
      </SingleEmployeeAccordion>
    </AppShell>
  );
}
