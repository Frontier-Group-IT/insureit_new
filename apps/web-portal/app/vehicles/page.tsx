import { redirect } from "next/navigation";
import { AppShell } from "@/components/shell";
import { BackofficeVehicleRegister } from "@/components/backoffice-vehicle-register";
import { ItSuperUserDeletePanel } from "@/components/it-super-user-delete-panel";
import { getAccessibleCustomerIds } from "@/lib/employee-access-scope";
import { fetchAllPages } from "@/lib/fetch-all-pages";
import { requireCapability } from "@/lib/master-data-server";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { logPortalRoutePerformance } from "@/lib/performance-observability";
import { VehicleWorkspace } from "./vehicle-workspace";
import { summarizeVehicleInsurance, type CoverageRecord } from "@/lib/vehicle-register-insurance";
import { isOpenClaimStatus } from "@/lib/claim-workflow";

type VehicleRow = {
  id: string;
  customer_id: string;
  vehicle_no: string;
  vehicle_type: string;
  make: string | null;
  model: string | null;
  permit_no: string | null;
  chassis_no: string | null;
  engine_no: string | null;
  registration_status: string | null;
  customers: { company_name: string | null; contact_name: string } | null;
  policies: { count: number }[];
  claims: { count: number }[];
  insurance_policies?: (CoverageRecord & { customer_id: string })[];
  external_coverage?: (CoverageRecord & { customer_id: string })[];
  claim_states?: { customer_id: string; current_status: string }[];
};

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function VehiclesPage() {
  const startedAt = performance.now();
  const profile = await requireCapability("view_vehicles");
  const afterAuth = performance.now();
  if (!profile) redirect("/access-denied");

  const accessibleCustomerIds = await getAccessibleCustomerIds(profile.id, profile.role, "view_vehicles");
  const afterScope = performance.now();
  const admin = createSupabaseAdminClient();

  if (accessibleCustomerIds !== null && !accessibleCustomerIds.length) {
    const finishedAt = performance.now();
    logPortalRoutePerformance("/vehicles", {
      auth_ms: afterAuth - startedAt,
      scope_ms: afterScope - afterAuth,
      data_ms: 0,
      total_ms: finishedAt - startedAt,
    });
    return <AppShell title="Vehicles">{profile.role === "backoffice_executive" ? <BackofficeVehicleRegister rows={[]} /> : <VehicleWorkspace rows={[]} />}</AppShell>;
  }

  const showInsurance = profile.role !== "backoffice_executive";
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const { data, error } = await fetchAllPages<VehicleRow, unknown>((from, to) => {
    let query = admin
      .from("vehicles")
      .select("id, customer_id, vehicle_no, vehicle_type, make, model, permit_no, chassis_no, engine_no, registration_status, customers:customers!vehicles_customer_id_fkey(company_name, contact_name), policies(count), claims(count)" + (showInsurance ? ", insurance_policies:policies!policies_vehicle_id_fkey(customer_id,business_line,policy_type,start_date,end_date,status,superseded_by_policy_id,od_valid_from,od_valid_upto,tp_valid_from,tp_valid_upto), external_coverage:external_policies!external_policies_vehicle_id_fkey(customer_id,policy_type,start_date,end_date), claim_states:claims!claims_vehicle_id_fkey(customer_id,current_status)" : ""))
      .order("created_at", { ascending: false })
      .range(from, to);
    if (accessibleCustomerIds !== null) query = query.in("customer_id", accessibleCustomerIds);
    return query.returns<VehicleRow[]>();
  });
  const finishedAt = performance.now();
  logPortalRoutePerformance("/vehicles", {
    auth_ms: afterAuth - startedAt,
    scope_ms: afterScope - afterAuth,
    data_ms: finishedAt - afterScope,
    total_ms: finishedAt - startedAt,
  });
  const rows = (data ?? []).map(({ insurance_policies, external_coverage, claim_states, ...vehicle }) => ({
    ...vehicle,
    insurance: summarizeVehicleInsurance([...(insurance_policies ?? []), ...(external_coverage ?? [])].filter(policy => policy.customer_id === vehicle.customer_id), today),
    hasOpenClaim: (claim_states ?? []).some(claim => claim.customer_id === vehicle.customer_id && !!claim.current_status && isOpenClaimStatus(claim.current_status)),
  }));

  return (
    <AppShell title="Vehicles">
      {profile.role === "it_super_user" && !error ? (
        <ItSuperUserDeletePanel
          entity="vehicle"
          title="Delete vehicle master record"
          records={rows.map((vehicle) => ({
            id: vehicle.id,
            label: vehicle.vehicle_no,
            detail: [vehicle.customers?.contact_name, vehicle.make, vehicle.model].filter(Boolean).join(" • ")
          }))}
        />
      ) : null}
      {error ? <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3"><p className="text-[11px] font-semibold text-red-700">The vehicle register is temporarily unavailable.</p><p className="mt-1 text-[9.5px] text-[#64748B]">Please refresh the page or try again shortly.</p></div> : profile.role === "backoffice_executive" ? <BackofficeVehicleRegister rows={rows} /> : <VehicleWorkspace rows={rows} />}
    </AppShell>
  );
}
