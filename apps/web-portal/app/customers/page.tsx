import { redirect } from "next/navigation";
import { AppShell } from "@/components/shell";
import { DataError } from "@/components/record-list";
import { ItSuperUserDeletePanel } from "@/components/it-super-user-delete-panel";
import { BackofficeCustomerRegister } from "@/components/backoffice-customer-register";
import { getAccessibleCustomerIds } from "@/lib/employee-access-scope";
import { fetchAllPages } from "@/lib/fetch-all-pages";
import { requireCapability } from "@/lib/master-data-server";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { logPortalRoutePerformance } from "@/lib/performance-observability";
import { CustomerWorkspace } from "./customer-workspace";
import { DealershipEntryActivator } from "./dealership-entry-activator";

type CustomerRow = {
  id: string;
  customer_code: string;
  partner_type: string | null;
  company_name: string | null;
  contact_name: string;
  phone: string;
  city: string | null;
  fleet_size_band: string | null;
  onboarding_status: string;
  vehicles: { count: number }[];
  policies: { count: number }[];
  external_policies: { count: number }[];
  claims: { count: number }[];
  upcoming_policy?: { end_date: string }[];
  next_renewal?: string | null;
};

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ segment?: string }> }) {
  const { segment } = await searchParams;
  const isExternalRegister = segment === "external";
  const registerTitle = isExternalRegister ? "External Customer" : "Internal Customer";
  const startedAt = performance.now();
  const profile = await requireCapability("view_customers");
  const afterAuth = performance.now();
  if (!profile?.id) redirect("/access-denied");

  const accessibleIds = await getAccessibleCustomerIds(profile.id, profile.role);
  const afterScope = performance.now();
  const admin = createSupabaseAdminClient();

  if (accessibleIds !== null && !accessibleIds.length) {
    const finishedAt = performance.now();
    logPortalRoutePerformance("/customers", {
      auth_ms: afterAuth - startedAt,
      scope_ms: afterScope - afterAuth,
      data_ms: 0,
      total_ms: finishedAt - startedAt,
    });
    return (
      <AppShell title={registerTitle}>
        {profile.role === "backoffice_executive" ? <div className="mx-auto max-w-[1480px] md:flex md:min-h-[calc(100dvh-83px)] md:flex-col"><BackofficeCustomerRegister key={registerTitle} rows={[]} title={registerTitle} /></div> : <><DealershipEntryActivator /><div className="mx-auto max-w-[1480px] md:flex md:min-h-[calc(100dvh-83px)] md:flex-col"><CustomerWorkspace key={registerTitle} rows={[]} title={registerTitle} /></div></>}
      </AppShell>
    );
  }

  const dateParts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const datePart = (type: string) => dateParts.find(part => part.type === type)?.value;
  const today = `${datePart("year")}-${datePart("month")}-${datePart("day")}`;
  const showRenewal = profile.role !== "backoffice_executive";
  const customersResult = await fetchAllPages<CustomerRow, unknown>((from, to) => {
    let request = admin
      .from("customers")
      .select("id, customer_code, partner_type, company_name, contact_name, phone, city, fleet_size_band, onboarding_status, vehicles:vehicles!vehicles_customer_id_fkey(count), policies(count), external_policies:external_policies!external_policies_customer_id_fkey(count), claims(count)" + (showRenewal ? isExternalRegister ? ", upcoming_policy:external_policies!external_policies_customer_id_fkey(end_date)" : ", upcoming_policy:policies(end_date)" : ""))
      .order("created_at", { ascending: false })
      .range(from, to);
    if (accessibleIds !== null) request = request.in("id", accessibleIds);
    if (showRenewal) {
      request = request.gte("upcoming_policy.end_date", today).order("end_date", { referencedTable: "upcoming_policy", ascending: true }).limit(1, { referencedTable: "upcoming_policy" });
      if (!isExternalRegister) request = request.is("upcoming_policy.superseded_by_policy_id", null).or("status.is.null,status.not.in.(superseded,cancelled,canceled,rejected,void)", { referencedTable: "upcoming_policy" });
    }
    return request.returns<CustomerRow[]>();
  });
  const finishedAt = performance.now();
  logPortalRoutePerformance("/customers", {
    auth_ms: afterAuth - startedAt,
    scope_ms: afterScope - afterAuth,
    data_ms: finishedAt - afterScope,
    total_ms: finishedAt - startedAt,
  });
  // Remove full customer mobile numbers from the RM server-rendered payload,
  // including client-side search, exports, clipboard, and the register table.
  const rows: CustomerRow[] = (customersResult.data ?? [])
    .filter((customer) => {
      const hasInternalPolicy = (customer.policies?.[0]?.count ?? 0) > 0;
      const hasExternalPolicy = (customer.external_policies?.[0]?.count ?? 0) > 0;
      return isExternalRegister ? hasExternalPolicy && !hasInternalPolicy : hasInternalPolicy || !hasExternalPolicy;
    })
    .map((customer) => ({
    ...customer,
    policies: isExternalRegister ? customer.external_policies : customer.policies,
    next_renewal: customer.upcoming_policy?.[0]?.end_date ?? null,
    phone: profile.role === "relationship_manager"
      ? customer.phone.replace(/\d(?=\d{4,})/g, "•")
      : customer.phone,
  }));

  return (
    <AppShell title={registerTitle}>
      {profile.role !== "backoffice_executive" ? <DealershipEntryActivator /> : null}
      <div className="mx-auto max-w-[1480px] md:flex md:min-h-[calc(100dvh-83px)] md:flex-col">
        {profile.role === "it_super_user" && !customersResult.error ? (
          <ItSuperUserDeletePanel
            entity="customer"
            title="Delete customer master record"
            records={rows.map((customer) => ({
              id: customer.id,
              label: customer.contact_name,
              detail: `${customer.customer_code} • ${customer.phone}`
            }))}
          />
        ) : null}
        {customersResult.error ? (
          <DataError message="The customer register could not be loaded." />
        ) : profile.role === "backoffice_executive" ? (
          <BackofficeCustomerRegister key={registerTitle} rows={rows} title={registerTitle} />
        ) : (
          <CustomerWorkspace key={registerTitle} rows={rows} title={registerTitle} />
        )}
      </div>
    </AppShell>
  );
}
