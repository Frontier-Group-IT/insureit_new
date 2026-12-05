import { resolveNonMotorCommercial } from "@/lib/non-motor-commercial-sync";
import { redirect } from "next/navigation";
import { Scale } from "lucide-react";
import { AppShell } from "@/components/shell";
import { CommercialReviewClient, type CommercialReviewRow } from "@/app/policies/commercial-review/commercial-review-client";
import { canAccessPolicyCommercials } from "@/lib/policy-commercial-access";
import { fetchAllPages } from "@/lib/fetch-all-pages";
import { requireCapability } from "@/lib/master-data-server";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { classifyCommercialRegistration } from "./registration-filter";
import type { CommercialStatus } from "./actions";

type PolicyRow = { id: string; policy_no: string; insurance_company_id: string; issuance_date: string | null; start_date: string; intermediary_type: string | null; intermediary_code: string | null; vehicle_id: string | null; business_line: string | null };
type PremiumRow = { policy_id: string; od_premium: number | null; add_on_premium: number | null; tp_premium: number | null; cpa_amount: number | null; net_premium: number | null };
type PayinRow = { commercial_basis: string | null; projected_commission_percent: number | null; projected_commission_amount: number | null; calculation_version: string | null; policy_id: string; projected_od_percent: number | null; projected_tp_percent: number | null; insurer_scheme_amount: number | null; total_projected_payin: number | null; commercial_status: CommercialStatus | null; commercial_note: string | null; commercial_reviewed_at: string | null; updated_at: string | null };
type PayoutRow = { payout_basis: string | null; partner_payout_percent: number | null; partner_payout_amount: number | null; calculation_version: string | null; policy_id: string; intermediary_type: string | null; intermediary_code: string | null; od_payout_percent: number | null; tp_payout_percent: number | null; gross_payout: number | null; commercial_status: CommercialStatus | null; commercial_note: string | null; commercial_reviewed_at: string | null; updated_at: string | null; created_at: string };
type InsurerRow = { id: string; name: string };
type IntermediaryRow = { intermediary_code: string; intermediary_type: string | null; display_name: string | null; legal_name: string | null };
type EventRow = { policy_id: string; commercial_side: "insurer" | "partner"; action: string; note: string | null; created_at: string };
type VehicleRow = { id: string; vehicle_type: string | null; registration_status: string | null; vehicle_no: string | null };

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function PolicyCommercialReviewPage() {
  const profile = await requireCapability("view_accounts");
  if (!canAccessPolicyCommercials(profile)) redirect("/access-denied");

  const admin = createSupabaseAdminClient();
  const [policiesResult, premiumResult, payinResult, payoutResult, insurersResult, intermediariesResult, eventsResult, vehiclesResult] = await Promise.all([
    fetchAllPages<PolicyRow, unknown>((from, to) => admin.from("policies").select("id,policy_no,insurance_company_id,issuance_date,start_date,intermediary_type,intermediary_code,vehicle_id,business_line").order("issuance_date", { ascending: false }).range(from, to).returns<PolicyRow[]>()),
    fetchAllPages<PremiumRow, unknown>((from, to) => admin.from("policy_premium_details").select("policy_id,od_premium,add_on_premium,tp_premium,cpa_amount,net_premium").order("policy_id", { ascending: true }).range(from, to).returns<PremiumRow[]>()),
    fetchAllPages<PayinRow, unknown>((from, to) => admin.from("policy_payin_details").select("policy_id,commercial_basis,projected_commission_percent,projected_commission_amount,calculation_version,projected_od_percent,projected_tp_percent,insurer_scheme_amount,total_projected_payin,commercial_status,commercial_note,commercial_reviewed_at,updated_at").order("policy_id", { ascending: true }).range(from, to).returns<PayinRow[]>()),
    fetchAllPages<PayoutRow, unknown>((from, to) => admin.from("policy_intermediary_payouts").select("policy_id,payout_basis,partner_payout_percent,partner_payout_amount,calculation_version,intermediary_type,intermediary_code,od_payout_percent,tp_payout_percent,gross_payout,commercial_status,commercial_note,commercial_reviewed_at,updated_at,created_at").order("created_at", { ascending: false }).order("id", { ascending: false }).range(from, to).returns<PayoutRow[]>()),
    fetchAllPages<InsurerRow, unknown>((from, to) => admin.from("insurance_companies").select("id,name").order("id", { ascending: true }).range(from, to).returns<InsurerRow[]>()),
    fetchAllPages<IntermediaryRow, unknown>((from, to) => admin.from("intermediaries").select("intermediary_code,intermediary_type,display_name,legal_name").order("intermediary_code", { ascending: true }).range(from, to).returns<IntermediaryRow[]>()),
    fetchAllPages<EventRow, unknown>((from, to) => admin.from("commercial_control_events").select("policy_id,commercial_side,action,note,created_at").order("created_at", { ascending: false }).order("id", { ascending: false }).range(from, to).returns<EventRow[]>()),
    fetchAllPages<VehicleRow, unknown>((from, to) => admin.from("vehicles").select("id,vehicle_type,registration_status,vehicle_no").order("id", { ascending: true }).range(from, to).returns<VehicleRow[]>()),
  ]);

  const error = policiesResult.error ?? premiumResult.error ?? payinResult.error ?? payoutResult.error ?? insurersResult.error ?? intermediariesResult.error ?? eventsResult.error ?? vehiclesResult.error;
  if (error) throw new Error(`Unable to load Pay-In / Payout: ${error instanceof Error ? error.message : String(error)}`);

  const premiumByPolicy = new Map((premiumResult.data ?? []).map((row) => [row.policy_id, row]));
  const payinByPolicy = new Map((payinResult.data ?? []).map((row) => [row.policy_id, row]));
  const payoutByPolicy = new Map<string, PayoutRow>();
  for (const row of payoutResult.data ?? []) if (!payoutByPolicy.has(row.policy_id)) payoutByPolicy.set(row.policy_id, row);
  const insurerById = new Map((insurersResult.data ?? []).map((row) => [row.id, row.name]));
  const vehicleRegistrationById = new Map((vehiclesResult.data ?? []).map((row) => [row.id, classifyCommercialRegistration(row)]));
  const vehicleClassById = new Map((vehiclesResult.data ?? []).map((row) => [row.id, row.vehicle_type?.trim().toUpperCase() || null]));
  const intermediaryByCode = new Map((intermediariesResult.data ?? []).map((row) => [row.intermediary_code.trim().toUpperCase(), row]));
  const lastEventByKey = new Map<string, EventRow>();
  for (const event of eventsResult.data ?? []) {
    const key = `${event.policy_id}:${event.commercial_side}`;
    if (!lastEventByKey.has(key)) lastEventByKey.set(key, event);
  }

  const rows: CommercialReviewRow[] = (policiesResult.data ?? []).map((policy) => {
    const premium = premiumByPolicy.get(policy.id);
    const payin = payinByPolicy.get(policy.id);
    const payout = payoutByPolicy.get(policy.id);
    const nonMotor = policy.business_line === "Non Motor";
    const net = Number(premium?.net_premium ?? 0);
    const normalizedPayin = resolveNonMotorCommercial({basis:payin?.commercial_basis,percent:payin?.projected_commission_percent,amount:payin?.projected_commission_amount,legacyRate:payin?.projected_od_percent,legacyTotal:payin?.total_projected_payin,scheme:payin?.insurer_scheme_amount,version:payin?.calculation_version},net);
    const normalizedPayout = resolveNonMotorCommercial({basis:payout?.payout_basis,percent:payout?.partner_payout_percent,amount:payout?.partner_payout_amount,legacyRate:payout?.od_payout_percent,legacyTotal:payout?.gross_payout,version:payout?.calculation_version},net);
    const policyIntermediaryCode = policy.intermediary_code?.trim() || payout?.intermediary_code?.trim() || null;
    const intermediary = policyIntermediaryCode ? intermediaryByCode.get(policyIntermediaryCode.toUpperCase()) : undefined;
    const policyIntermediaryType = policy.intermediary_type?.trim() || intermediary?.intermediary_type?.trim() || payout?.intermediary_type?.trim() || null;
    const intermediaryName = intermediary?.display_name?.trim() || intermediary?.legal_name?.trim() || policyIntermediaryCode || "No intermediary";
    return {
      id: policy.id,
      policyNo: policy.policy_no,
      insurerName: insurerById.get(policy.insurance_company_id) ?? "Unknown insurer",
      issuanceDate: policy.issuance_date ?? policy.start_date,
      intermediaryName,
      intermediaryType: policyIntermediaryType,
      intermediaryCode: policyIntermediaryCode,
      odPremium: Number(premium?.od_premium ?? 0),
      addonPremium: Number(premium?.add_on_premium ?? 0),
      netPremium: Number(premium?.net_premium ?? 0),
      tpCpaPremium: Number(premium?.tp_premium ?? 0) + Number(premium?.cpa_amount ?? 0),
      nonMotor,
      payinFixed: nonMotor && normalizedPayin.basis === "FIXED_AMOUNT",
      payoutFixed: nonMotor && normalizedPayout.basis === "FIXED_AMOUNT",
      projectedOdPercent: nonMotor ? Number(normalizedPayin.percent ?? 0) : Number(payin?.projected_od_percent ?? 0),
      projectedTpPercent: nonMotor ? 0 : Number(payin?.projected_tp_percent ?? 0),
      schemeAmount: Number(payin?.insurer_scheme_amount ?? 0),
      projectedTotal: Number(payin?.total_projected_payin ?? 0),
      insurerStatus: payin?.commercial_status ?? "not_entered",
      insurerNote: payin?.commercial_note ?? "",
      insurerReviewedAt: payin?.commercial_reviewed_at ?? null,
      insurerUpdatedAt: payin?.updated_at ?? null,
      insurerLastAction: lastEventByKey.get(`${policy.id}:insurer`)?.action ?? null,
      insurerLastActionAt: lastEventByKey.get(`${policy.id}:insurer`)?.created_at ?? null,
      payoutOdPercent: nonMotor ? Number(normalizedPayout.percent ?? 0) : Number(payout?.od_payout_percent ?? 0),
      payoutTpPercent: nonMotor ? 0 : Number(payout?.tp_payout_percent ?? 0),
      payoutTotal: Number(payout?.gross_payout ?? 0),
      partnerStatus: payout?.commercial_status ?? "not_entered",
      partnerNote: payout?.commercial_note ?? "",
      partnerType: policyIntermediaryType,
      partnerCode: policyIntermediaryCode,
      partnerReviewedAt: payout?.commercial_reviewed_at ?? null,
      partnerUpdatedAt: payout?.updated_at ?? null,
      partnerLastAction: lastEventByKey.get(`${policy.id}:partner`)?.action ?? null,
      partnerLastActionAt: lastEventByKey.get(`${policy.id}:partner`)?.created_at ?? null,
      registrationType: policy.vehicle_id ? vehicleRegistrationById.get(policy.vehicle_id) ?? null : null,
      vehicleClass: nonMotor ? "NON_MOTOR" : policy.vehicle_id
        ? vehicleClassById.get(policy.vehicle_id) ?? null
        : policy.business_line?.trim().toLowerCase() === "non motor"
          ? "NON_MOTOR"
          : null,
    };
  });

  return (
    <AppShell title="Pay-In / Payout">
      <div className="mx-auto max-w-[1720px] space-y-2.5 pb-6">
        <section className="flex items-center justify-between rounded-2xl border border-[#D9E2F0] bg-white px-4 py-2.5 shadow-sm">
          <div className="flex items-center gap-2">
            <Scale className="h-[18px] w-[18px] text-[#0f766e]" />
            <h1 className="operations-finance-heading text-[17px] font-semibold text-[#17365D]">Pay-In / Payout</h1>
          </div>
          <div className="rounded-lg border border-[#DDE6EE] bg-[#F8FAFC] px-2.5 py-1.5 text-[8.5px] font-semibold text-[#526277]">{rows.length.toLocaleString("en-IN")} policies</div>
        </section>
        <CommercialReviewClient rows={rows} />
      </div>
    </AppShell>
  );
}
