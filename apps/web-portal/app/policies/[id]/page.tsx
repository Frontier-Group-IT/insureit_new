import { EndorsementHistoryPanel, EndorsementVersionActions } from "@/components/policy-endorsement-history";
import { loadEndorsementHistory, loadEndorsedCustomerDetails, loadEndorsedVehicleDetails } from "@/lib/policy-endorsement-server";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Eye, FileText, ShieldCheck } from "lucide-react";
import { AppShell } from "@/components/shell";
import { canAccessPolicy } from "@/lib/policy-access-scope";
import { requireCapability } from "@/lib/master-data-server";
import { getEffectivePermission } from "@/lib/permission-management";
import { isAppRole } from "@/lib/roles";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";

type PolicyDetail = {
  id: string;
  customer_id: string;
  vehicle_id: string | null;
  policy_no: string;
  policy_type: string;
  business_line: string | null;
  start_date: string;
  end_date: string | null;
  od_valid_from: string | null;
  od_valid_upto: string | null;
  tp_valid_from: string | null;
  tp_valid_upto: string | null;
  cpa_valid_from: string | null;
  cpa_valid_upto: string | null;
  issuance_date: string | null;
  insured_declared_value: number | null;
  premium_amount: number | null;
  intermediary_type: string | null;
  intermediary_code: string | null;
  customers: { customer_code: string; contact_name: string } | null;
  vehicles: { vehicle_no: string } | null;
  insurance_companies: { name: string } | null;
};
type PolicyIntakeSource = { id: string; intake_number: string };
type PolicyIntakeDocument = { id: string; file_name: string };

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function PolicyReadOnlyPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams?:Promise<{history?:string}> }) {
  const profile = await requireCapability("view_policies");
  if (!profile?.id || !isAppRole(profile.role)) redirect("/access-denied");
  const { id } = await params;
  if (!(await canAccessPolicy(profile.id, profile.role, id, "view_policies"))) redirect("/access-denied");

  const permission = await getEffectivePermission(profile.id, profile.role, "view_policies");
  const policyEditAuthorized = profile.role === "operations_head_life"
    ? await canAccessPolicy(profile.id, profile.role, id, "view_policies", true)
    : (permission.access === "edit" || permission.access === "approve")
      && await canAccessPolicy(profile.id, profile.role, id, "view_policies", true);
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("policies")
    .select("id,customer_id,vehicle_id,policy_no,policy_type,business_line,start_date,end_date,od_valid_from,od_valid_upto,tp_valid_from,tp_valid_upto,cpa_valid_from,cpa_valid_upto,issuance_date,insured_declared_value,premium_amount,intermediary_type,intermediary_code,customers(customer_code,contact_name),vehicles(vehicle_no),insurance_companies(name)")
    .eq("id", id)
    .maybeSingle<PolicyDetail>();
  if (error || !data) notFound();

  // Reuse the existing full view/edit page only for an authorized editor.
  const query=await searchParams;
  const selected=query?.history;
  if (policyEditAuthorized) redirect(`/policies/${id}/edit${selected?`?history=${encodeURIComponent(selected)}`:""}`);
  const history=await loadEndorsementHistory(id,true);
  if(selected){
    const version=selected==="original"?history[0]:history.find(h=>h.id===selected);
    const snapshot=version?.before_details.policy as {insurance_company_id?:string}|undefined;
    const insurer=snapshot?.insurance_company_id?await admin.from("insurance_companies").select("name").eq("id",snapshot.insurance_company_id).maybeSingle():null;
    return <AppShell title="Old Policy Details" backHref="/policies"><EndorsementHistoryPanel policyId={id} history={history} selected={selected} insurerName={insurer?.data?.name} readOnly/></AppShell>;
  }

  const insuredCorrection = await loadEndorsedCustomerDetails(admin,id,data.customer_id);
  const vehicleCorrection = data.vehicle_id ? await loadEndorsedVehicleDetails(admin,id,data.vehicle_id) : null;
  const { data: sourceIntake } = await admin
    .from("policy_intake_requests")
    .select("id,intake_number")
    .eq("final_policy_id", id)
    .order("finalized_at", { ascending: false })
    .limit(1)
    .maybeSingle<PolicyIntakeSource>();
  const { data: policyCopy } = sourceIntake
    ? await admin
      .from("policy_intake_documents")
      .select("id,file_name")
      .eq("intake_id", sourceIntake.id)
      .eq("is_current", true)
      .maybeSingle<PolicyIntakeDocument>()
    : { data: null as PolicyIntakeDocument | null };

  return (
    <AppShell title="Policy details" backHref="/policies">
      <section className="mx-auto max-w-[1100px] overflow-hidden rounded-2xl border border-[#DCE5EF] bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-[#E5ECF5] bg-[#F8FAFC] px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-[#17365D] text-white"><ShieldCheck className="h-5 w-5" /></span><div><p className="text-[9px] font-bold uppercase tracking-[.1em] text-[#64748B]">Read-only policy record</p><h1 className="mt-1 text-[18px] font-semibold text-[#0F172A]">{data.policy_no}</h1><p className="mt-1 text-[10px] text-[#64748B]">{data.insurance_companies?.name ?? "Insurance company"}</p></div></div>
          {policyEditAuthorized ? <Link href={`/policies/${id}/edit`} className="inline-flex items-center gap-1.5 self-start rounded-full border border-[#BFD4F5] bg-[#EFF6FF] px-3 py-1.5 text-[9px] font-bold text-[#174EA6]">Edit Policy</Link> : <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-[#CFE0F2] bg-[#EFF6FF] px-3 py-1.5 text-[9px] font-bold text-[#315B9A]"><Eye className="h-3.5 w-3.5" />View only</span>}
        </div>
        <div className="grid gap-4 p-5 md:grid-cols-2">
          <Info label="Policy number" value={data.policy_no} />
          <Info label="Insurer" value={data.insurance_companies?.name} />
          <Info label="Policy type" value={pretty(data.policy_type)} />
          <Info label="Business line" value={pretty(data.business_line)} />
          <Info label="Insured name" value={insuredCorrection?.insured_name ?? data.customers?.contact_name} />
          {insuredCorrection ? <Info label="Insured address" value={insuredCorrection.insured_address} /> : null}
          <Info label="Customer code" value={data.customers?.customer_code} />
          <Info label="Vehicle" value={vehicleCorrection?.registration ?? data.vehicles?.vehicle_no} />
          {vehicleCorrection ? <><Info label="Chassis number" value={vehicleCorrection.chassis} /><Info label="Engine number" value={vehicleCorrection.engine} /></> : null}
          <Info label="Issuance date" value={formatDate(data.issuance_date)} />
          <Info label="OD Valid from" value={formatDate(data.od_valid_from ?? data.start_date)} />
          <Info label="OD Valid upto" value={formatDate(data.od_valid_upto ?? data.end_date)} />
          {data.tp_valid_from && data.tp_valid_upto ? <><Info label="TP Valid from" value={formatDate(data.tp_valid_from)} /><Info label="TP Valid upto" value={formatDate(data.tp_valid_upto)} /></> : null}
          {data.cpa_valid_from && data.cpa_valid_upto ? <><Info label="CPA Valid from" value={formatDate(data.cpa_valid_from)} /><Info label="CPA Valid upto" value={formatDate(data.cpa_valid_upto)} /></> : null}
          <Info label="IDV" value={money(data.insured_declared_value)} />
          <Info label="Premium" value={money(data.premium_amount)} />
          <Info label="Intermediary type" value={pretty(data.intermediary_type)} />
          <Info label="Intermediary code" value={data.intermediary_code} />
        </div>
        {policyCopy ? <div className="border-t border-[#E5ECF5] bg-white px-5 py-3"><div className="flex flex-col items-start gap-1"><Link href={`/policies/${id}/document`} target="_blank" className="inline-flex items-center gap-2 rounded-xl border border-[#BFD4F5] bg-[#F8FBFF] px-3.5 py-2.5 text-[10px] font-bold text-[#174EA6] transition hover:border-[#8FB4EC] hover:bg-[#EEF5FF]"><FileText className="h-3.5 w-3.5" />View Policy</Link><span className="max-w-[360px] truncate text-[8.5px] text-[#7A8799]">{policyCopy.file_name}</span></div></div> : null}
        {history.length?<div className="border-t border-[#E5ECF5] px-5 py-3"><EndorsementVersionActions policyId={id} history={history} readOnly/></div>:null}
        <div className="border-t border-[#E5ECF5] bg-[#FBFCFE] px-5 py-4 text-[9.5px] text-[#64748B]">Insurer pay-in, billing, partner payout, retention, margin and settlement controls are intentionally excluded from this read-only view.<Link href="/policies" className="ml-2 font-bold text-[#315B9A] hover:underline">Back to Policy Register</Link></div>
      </section>
    </AppShell>
  );
}

function Info({ label, value }: { label: string; value: string | null | undefined }) { return <div className="rounded-xl border border-[#E2E8F0] bg-[#FAFCFF] px-4 py-3"><p className="text-[8.5px] font-bold uppercase tracking-[.07em] text-[#64748B]">{label}</p><p className="mt-1.5 text-[11px] font-semibold text-[#24324A]">{value?.trim() || "—"}</p></div>; }
function pretty(value: string | null) { return value ? value.replaceAll("_", " ").replace(/\b\w/g, (m) => m.toUpperCase()) : "—"; }
function formatDate(value: string | null) { if (!value) return "—"; const date = new Date(value); return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("en-IN"); }
function money(value: number | null) { return value == null ? "—" : new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(value); }
