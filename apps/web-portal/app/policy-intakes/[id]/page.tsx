import { policyEndorsementHref } from "@/lib/policy-endorsement-route";
import Link from "next/link";
import { canAccessPolicy } from "@/lib/policy-access-scope";
import { getEffectivePermission } from "@/lib/permission-management";
import { isAppRole } from "@/lib/roles";
import { CarFront, ChevronDown, Clock3, FileCheck2, FileText, Phone, ShieldCheck, UserRound, UsersRound } from "lucide-react";
import { AppShell } from "@/components/shell";
import { PolicyIntakeDocumentButton } from "@/components/policy-intake-document-button";
import { PolicyIntakeHandoffButton } from "@/components/policy-intake-handoff-button";
import { PolicyIntakeRejectButton } from "@/components/policy-intake-reject-button";
import { PolicyIntakeResponseUpload } from "@/components/policy-intake-response-upload";
import { hasEffectiveCapability } from "@/lib/effective-permissions";
import { loadPolicyIntakeDuplicateMatches } from "@/lib/policy-intake-duplicate";
import { getPartnerEmployeeIntakeReadScope } from "@/lib/partner-policy-intake-read-access";
import { requirePolicyIntakeViewer } from "@/lib/policy-intake-server";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import type { PolicyIntakeOcrField } from "@/app/policy-intakes/ocr-actions";

export const dynamic = "force-dynamic";

type Intake = {
  id: string;
  intake_number: string;
  status: string;
  lead_source_name: string;
  lead_source_type: string;
  lead_source_code: string | null;
  customer_mobile: string;
  matched_customer_id: string | null;
  file_name: string;
  ocr_status: string;
  ocr_fields: PolicyIntakeOcrField[];
  ocr_warnings: string[];
  attention_reason: string | null;
  created_at: string;
  submitted_by_profile_id: string | null;
  submitted_by_portal_account_id: string | null;
  assigned_to_profile_id: string | null;
  final_policy_id: string | null;
  processing_lane: "automation" | "manual";
};

type ProfileName = { id: string; full_name: string };

const vehicleKeys = [
  "vehicle_registration_status",
  "vehicle_registration_number",
  "vehicle_class",
  "vehicle_make",
  "vehicle_model",
  "vehicle_fuel_type",
  "vehicle_manufacturing_year",
  "vehicle_capacity",
  "vehicle_chassis_number",
  "vehicle_engine_number",
  "vehicle_rto_name",
  "vehicle_rto_state",
];
const policyKeys = [
  "policy_product",
  "policy_number",
  "insurer_name",
  "idv",
  "od_premium",
  "tp_premium",
  "cpa_premium",
  "cpa_opted",
  "policy_start_date",
  "policy_end_date",
  "total_premium",
  "tax_amount",
  "gross_premium",
];

function statusLabel(row: Intake, duplicate = false) {
  if (duplicate) return "Duplicate";
  if (row.status === "processing" && row.ocr_status === "failed") return "Automated extraction needs attention";
  return ({ processing: "Fetching policy & vehicle details", ready_for_review: "Ready for review", in_review: "In review", needs_attention: "Needs attention", completed: "Completed", rejected: "Rejected" } as Record<string, string>)[row.status] ?? row.status;
}
function statusClass(row: Intake, duplicate = false) {
  if (duplicate) return "bg-rose-50 text-rose-700";
  if (row.status === "processing" && row.ocr_status === "failed") return "bg-amber-50 text-amber-800";
  return ({ processing: "bg-blue-50 text-blue-700", ready_for_review: "bg-indigo-50 text-indigo-700", in_review: "bg-violet-50 text-violet-700", needs_attention: "bg-amber-50 text-amber-800", completed: "bg-emerald-50 text-emerald-700", rejected: "bg-rose-50 text-rose-700" } as Record<string, string>)[row.status] ?? "bg-slate-50 text-slate-700";
}
function ocrLabel(status: string) { return status === "completed" ? "Details fetched" : status === "failed" ? "Action required" : status === "processing" ? "Fetching details" : "Queued"; }

export default async function PolicyIntakeDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await requirePolicyIntakeViewer(id);
  const [reviewer, finalizer] = await Promise.all([
    profile.role === "operations_head_life" ? Promise.resolve(true) : hasEffectiveCapability(profile, "review_policy_intakes", "edit"),
    profile.role === "operations_head_life" ? Promise.resolve(true) : hasEffectiveCapability(profile, "finalize_policy_intakes", "approve"),
  ]);
  const admin = createSupabaseAdminClient();
  const { data } = await admin.from("policy_intake_requests").select("id,intake_number,status,lead_source_name,lead_source_type,lead_source_code,customer_mobile,matched_customer_id,file_name,ocr_status,ocr_fields,ocr_warnings,attention_reason,created_at,submitted_by_profile_id,submitted_by_portal_account_id,assigned_to_profile_id,final_policy_id,processing_lane").eq("id", id).maybeSingle<Intake>();
  if (!data) return <AppShell title="Policy Intake" backHref="/policy-intakes"><div className="rounded-xl bg-white p-5 text-[11px]">Intake not found.</div></AppShell>;
  const automatic = data.processing_lane === "automation";
  const scope = await getPartnerEmployeeIntakeReadScope({actor_kind:"employee",profile_id:profile.id});
  let scoped = admin.from("policy_intake_requests").select("id").eq("id",id);
  if (scope.mode === "or") scoped = scoped.or(scope.predicates);
  else if (scope.mode === "submitter") scoped = scoped.eq("submitted_by_profile_id",scope.profileId);
  const allowed = scope.mode === "none" ? null : await scoped.maybeSingle();
  if (!allowed?.data || allowed.error) return <AppShell title="Policy Intake" backHref="/policy-intakes"><div className="rounded-xl bg-white p-5 text-[11px]">You do not have access to this intake.</div></AppShell>;
  const owner = data.submitted_by_profile_id === profile.id;
  if (!automatic && !reviewer && !finalizer && !owner) return <AppShell title="Policy Intake" backHref="/policy-intakes"><div className="rounded-xl bg-white p-5 text-[11px]">You do not have access to this intake.</div></AppShell>;

  const duplicateCheck = await loadPolicyIntakeDuplicateMatches(admin, [data]);
  const duplicateMatch = duplicateCheck.ok ? duplicateCheck.matches.get(data.id) ?? null : null;
  const endorsementTarget = duplicateMatch?.kind === "registered_policy" ? duplicateMatch.policyId : null;
  const policyPermission = endorsementTarget && finalizer && isAppRole(profile.role) ? await getEffectivePermission(profile.id, profile.role, "view_policies") : null;
  const canEndorse = Boolean(process.env.POLICY_ENDORSEMENT_ENABLED === "true" && endorsementTarget && finalizer && !data.final_policy_id && (policyPermission?.access === "edit" || policyPermission?.access === "approve") && await canAccessPolicy(profile.id, profile.role, endorsementTarget!, "view_policies", true));
  const duplicateBlocked = !duplicateCheck.ok || Boolean(duplicateMatch);
  const profileIds = Array.from(new Set([data.submitted_by_profile_id, data.assigned_to_profile_id].filter(Boolean) as string[]));
  const { data: profileRows } = profileIds.length ? await admin.from("profiles").select("id,full_name").in("id", profileIds).returns<ProfileName[]>() : { data: [] as ProfileName[] };
  const nameById = new Map((profileRows ?? []).map((item) => [item.id, item.full_name]));
  let submittedBy = data.submitted_by_profile_id ? nameById.get(data.submitted_by_profile_id) || "Sales user" : "INSUREIT Partner user";
  if (data.submitted_by_portal_account_id) {
    const { data: portalAccount } = await admin
      .from("intermediary_portal_accounts")
      .select("intermediary_id")
      .eq("id", data.submitted_by_portal_account_id)
      .maybeSingle<{ intermediary_id: string }>();
    if (portalAccount?.intermediary_id) {
      const { data: intermediary } = await admin
        .from("intermediaries")
        .select("display_name,intermediary_type,intermediary_code")
        .eq("id", portalAccount.intermediary_id)
        .maybeSingle<{ display_name: string; intermediary_type: string; intermediary_code: string | null }>();
      if (intermediary) {
        submittedBy = `${intermediary.display_name} · ${intermediary.intermediary_type.toUpperCase()}${intermediary.intermediary_code ? ` · ${intermediary.intermediary_code}` : ""}`;
      }
    }
  }
  const reviewerName = data.assigned_to_profile_id ? nameById.get(data.assigned_to_profile_id) || "Operations user" : "Not claimed";
  const manualReview = data.status === "processing" && data.ocr_status === "failed";
  const fields = data.ocr_fields ?? [];
  const vehicleFields = orderedFields(fields, vehicleKeys);
  const policyFields = orderedFields(fields, policyKeys);

  return <AppShell title={automatic ? "Policy Intake View" : "Policy Intake Review"} backHref="/policy-intakes">
    <div className="mx-auto max-w-[1480px] space-y-3 pb-3">
      <header className="relative overflow-hidden rounded-[18px] bg-gradient-to-br from-[#071C49] via-[#123F88] to-[#1763B7] px-5 py-4 text-white shadow-[0_12px_30px_rgba(16,49,101,.18)] sm:px-7">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-25 [background:repeating-linear-gradient(135deg,transparent_0px,transparent_100px,#4787E3_101px,transparent_180px)]" />
        <div className="relative flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3 sm:gap-5">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-white/25 bg-white/10 sm:h-14 sm:w-14"><FileCheck2 className="h-8 w-8 text-[#B8D6FF]" aria-hidden="true"/></div>
            <div className="min-w-0">
              <h1 className="text-[17px] font-bold leading-tight sm:text-[21px]">{automatic ? "Policy Intake View" : "Policy Intake Review"}</h1>
              <p className="mt-0.5 break-words text-[12px] font-semibold text-[#E9F1FF] sm:text-[14px]">{data.intake_number}</p>
              <p className="mt-0.5 text-[10px] text-[#D6E6FF]">Submitted by <span className="font-semibold text-white">{submittedBy}</span> on {new Date(data.created_at).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})}</p>
            </div>
          </div>
          <span className={`inline-flex items-center gap-2 rounded-full border border-white/20 px-3 py-2 text-[10px] font-bold shadow-sm ${duplicateMatch?"bg-rose-100 text-rose-800":data.status==="completed"?"bg-emerald-100 text-emerald-900":"bg-[#D9EBFF] text-[#174B9C]"}`}><Clock3 className="h-4 w-4" aria-hidden="true"/>{statusLabel(data,Boolean(duplicateMatch))}</span>
        </div>
      </header>
      <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_290px]">
      <main className="min-w-0 space-y-3">
        <section aria-label="Intake overview" className="grid gap-2 rounded-2xl border border-[#C9D9F2] bg-[#F3F7FF] px-4 py-3 shadow-sm sm:grid-cols-3">
          <HeaderMeta icon={<Phone className="h-[19px] w-[19px]"/>} label="Customer" value={data.customer_mobile} hint={data.matched_customer_id ? "Existing customer matched" : "Sales supplied"} />
          <HeaderMeta icon={<ShieldCheck className="h-[19px] w-[19px]"/>} label="Lead source" value={data.lead_source_name} hint={`${data.lead_source_type.toUpperCase()}${data.lead_source_code ? ` · ${data.lead_source_code}` : ""}`} />
          <HeaderMeta icon={<FileText className="h-[19px] w-[19px]"/>} label="Policy copy" value={data.file_name} hint="Original attached document" />
        </section>
        {!automatic && ["it_super_user","super_admin"].includes(profile.role??"") ? <div className="rounded-xl border border-[#C5D9F7] bg-[#E8F1FF] px-3.5 py-2.5 text-[10px] leading-relaxed text-[#17365D]"><span className="mr-2 inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#376BC0] text-[10px] font-bold text-white">i</span>All Intakes use AI Policy Studio for verified extraction and conversion. Problems remain in Action Required. <Link className="font-bold underline" href={"/development/ai-policy-onboarding?intake_id="+encodeURIComponent(data.id)}>Open AI workbench</Link> (IT/Admin access required).</div> : null}
        {automatic ? <div className="rounded-xl border border-[#C5D9F7] bg-[#E8F1FF] px-3.5 py-2.5 text-[10px] text-[#17365D]">Automatic Intake · View only. Processing is managed by AI Policy Studio.</div> : null}
        {data.attention_reason ? <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[10px] font-medium text-amber-900">Operations note: {data.attention_reason}</div> : null}

        <ReviewSection number="01" icon={<UsersRound className="h-5 w-5"/>} title="Source & customer" subtitle="Details supplied by Sales before automatic policy reading.">
          <ReviewField label="Submitted by" value={submittedBy} source="Sales" />
          <ReviewField label="Customer mobile" value={data.customer_mobile} source="Sales" />
          <ReviewField label="Lead source" value={data.lead_source_name} source="Sales" />
          <ReviewField label="Intermediary" value={`${data.lead_source_type.toUpperCase()}${data.lead_source_code ? ` · ${data.lead_source_code}` : ""}`} source="Sales" />
        </ReviewSection>

        <ReviewSection number="02" icon={<CarFront className="h-5 w-5"/>} title="Vehicle details" subtitle={data.ocr_status === "completed" ? "Fetched from the uploaded policy copy for Operations review." : "Vehicle information will appear here when available."}>
          {vehicleFields.length ? vehicleFields.map((item) => <ReviewField key={item.key} label={item.label} value={item.value} source="OCR" confidence={item.confidence} />) : <SectionEmpty text={manualReview ? "Automatic vehicle extraction needs attention in AI Policy Studio." : "Fetching vehicle details from the saved policy copy…"} />}
        </ReviewSection>

        <ReviewSection number="03" icon={<ShieldCheck className="h-5 w-5"/>} title="Policy & premium" subtitle={data.ocr_status === "completed" ? "Proposal only. Operations confirms these values in Policy Onboarding." : "Policy and premium information will appear here when available."}>
          {policyFields.length ? policyFields.map((item) => <ReviewField key={item.key} label={item.label} value={item.value} source="OCR" confidence={item.confidence} />) : <SectionEmpty text={manualReview ? "Automatic policy extraction needs a supported parser; see AI Policy Studio." : "Fetching policy and premium details…"} />}
        </ReviewSection>

        {data.ocr_warnings?.length ? <div className="border-t border-[#E5ECF5] bg-amber-50/60 px-4 py-3 sm:px-5"><p className="text-[8px] font-bold uppercase tracking-[.08em] text-amber-800">Review notes</p>{data.ocr_warnings.map((warning) => <p key={warning} className="mt-1 text-[9px] leading-4 text-amber-900">{warning}</p>)}</div> : null}
      </main>

      <aside className="min-w-0 space-y-3 xl:sticky xl:top-[88px] xl:self-start">
        <section className="overflow-hidden rounded-2xl border border-[#D2E1F3] bg-[#F6F9FF] shadow-sm">
          <div className="flex items-center justify-between border-b border-[#DAE5F5] bg-[#E8F1FF] px-3 py-3"><div className="flex items-center gap-2 font-bold text-[#17365D]"><FileText className="h-4 w-4 text-[#315B9A]" /><span className="text-[12px]">Policy Copy</span></div><span className="text-[10px] text-[#315B9A]">Document</span></div><p className="truncate px-3 pt-3 text-[10px] font-medium text-[#344B6B]" title={data.file_name}>{data.file_name}</p>
          <div className="px-3 pb-3 pt-2"><PolicyIntakeDocumentButton id={data.id} fileName={data.file_name} /></div>
        </section>
        <section className="overflow-hidden rounded-2xl border border-[#D2E1F3] bg-white shadow-sm">
          <p className="bg-[#EDF4FF] px-3 py-3 text-[12px] font-bold text-[#17365D]">Review Status</p>
          <div className="space-y-1 px-3 py-2"><SideMeta label="Workflow" value={statusLabel(data, Boolean(duplicateMatch))} /><SideMeta label="Detail fetch" value={ocrLabel(data.ocr_status)} /><SideMeta label="Reviewer" value={reviewerName} /></div>
        </section>
        {duplicateMatch ? <section className="rounded-2xl border border-[#DCE5EF] bg-white p-3 text-rose-900 shadow-sm">
          <p className="text-[8px] font-bold uppercase tracking-[.08em]">Duplicate policy intake</p>
          <p className="mt-1.5 text-[9px] leading-4">{duplicateMatch.kind === "registered_policy" ? `Policy ${duplicateMatch.policyNumber} already exists in the Policy Register.` : `Policy ${duplicateMatch.normalizedPolicyNumber} was already submitted under ${duplicateMatch.intakeNumber}.`}</p>
          <p className="mt-1 text-[8px] leading-4 text-rose-700">Review and Policy Onboarding actions are disabled for this intake.</p>
          {(!automatic && (reviewer || finalizer) || canEndorse) ? <div data-duplicate-intake-actions className="mt-3 grid grid-cols-1 gap-2 min-[480px]:grid-cols-[repeat(auto-fit,minmax(0,1fr))]">
            <Link href={duplicateMatch.kind === "registered_policy" ? `/policies/${duplicateMatch.policyId}/edit` : `/policy-intakes/${duplicateMatch.intakeId}`} className="order-2 flex min-h-9 min-w-0 items-center justify-center rounded-lg border border-rose-200 bg-white px-2 py-2 text-center text-[9px] font-semibold leading-tight text-rose-800 transition hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 min-[480px]:order-1">{duplicateMatch.kind === "registered_policy" ? "View Existing Policy" : "View Earlier Intake"}</Link>
            {canEndorse && endorsementTarget ? <Link href={policyEndorsementHref(endorsementTarget,id)} className="order-1 flex min-h-9 min-w-0 items-center justify-center rounded-lg bg-[#17365D] px-2 py-2 text-center text-[9px] font-bold leading-tight text-white transition hover:bg-[#214A7A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9CB9E6] min-[480px]:order-2">Process as Endorsement</Link> : null}
          </div> : null}
        </section> : null}
        {!duplicateCheck.ok ? <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[8.5px] leading-4 text-amber-900">Duplicate protection could not be verified. Review and Policy Onboarding actions are temporarily disabled.</div> : null}
        {!duplicateBlocked && data.processing_lane === "manual" && reviewer && finalizer && !data.final_policy_id && ["processing","ready_for_review","in_review","needs_attention"].includes(data.status) ? <PolicyIntakeHandoffButton id={data.id} status={data.status} /> : null}
        {!duplicateBlocked && data.processing_lane === "manual" && reviewer && !data.final_policy_id && ["processing","ready_for_review","in_review","needs_attention"].includes(data.status) ? <PolicyIntakeRejectButton id={data.id} /> : null}
        {!duplicateBlocked && data.processing_lane === "manual" && owner && data.status === "needs_attention" ? <PolicyIntakeResponseUpload id={data.id} /> : null}
        <div className="flex items-start gap-2 rounded-xl bg-[#E8F1FF] px-3 py-3 text-[9px] leading-4 text-[#365479]"><UserRound className="mt-0.5 h-4 w-4 shrink-0 text-[#315B9A]" />The current policy copy remains the source document. AI Policy Studio validates PDF evidence before registration.</div>
      </aside>
      </div>
    </div>
  </AppShell>;
}

function orderedFields(fields: PolicyIntakeOcrField[], order: string[]) {
  const byKey = new Map(fields.map((field) => [field.key, field]));
  return order.map((key) => byKey.get(key)).filter((field): field is PolicyIntakeOcrField => Boolean(field));
}
function HeaderMeta({ icon, label, value, hint }: { icon: React.ReactNode; label: string; value: string; hint: string }) {
 return <div className="flex min-w-0 items-center gap-3 sm:[&:not(:first-child)]:border-l sm:[&:not(:first-child)]:border-[#CCD9ED] sm:[&:not(:first-child)]:pl-4">
  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#E4EFFF] text-[#1553A3]">{icon}</span>
  <div className="min-w-0"><p className="text-[9px] font-bold uppercase tracking-[.06em] text-[#647994]">{label}</p>
   <p className="mt-0.5 truncate text-[12px] font-bold text-[#142D54]" title={value}>{value || "—"}</p>
   <p className="mt-0.5 truncate text-[9px] text-[#607593]">{hint}</p>
  </div>
 </div>;
}
function ReviewSection({ number, icon, title, subtitle, children }: { number: string; icon: React.ReactNode; title: string; subtitle: string; children: React.ReactNode }) {
 return <details open className="group min-w-0 overflow-hidden rounded-2xl border border-[#D8E4F3] bg-white shadow-[0_4px_16px_rgba(20,54,105,.07)]">
  <summary className="flex cursor-pointer list-none items-center gap-3 bg-[#EEF5FF] px-4 py-3 text-[#17365D] marker:hidden [&::-webkit-details-marker]:hidden sm:px-5">
   <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#D1E4FF] to-[#4D88DA] text-[11px] font-bold text-white">{number}</span>
   <span className="text-[#1855A3]">{icon}</span>
   <span className="min-w-0 flex-1"><span className="block text-[13px] font-bold">{title}</span><span className="mt-0.5 block text-[9px] leading-4 text-[#627997]">{subtitle}</span></span>
   <ChevronDown className="h-4 w-4 shrink-0 text-[#17365D] transition-transform group-open:rotate-180" aria-hidden="true"/>
  </summary>
  <div className="grid grid-cols-1 divide-y divide-[#E9EEF7] p-2 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4">
   {children}
  </div>
 </details>;
}
function ReviewField({ label, value, source, confidence }: { label: string; value: string; source: "Sales" | "OCR"; confidence?: number | null }) {
 const review = source === "OCR" && typeof confidence === "number" && confidence < .9;
 return <div className="min-w-0 border-[#ECF0F7] px-3 py-2.5 sm:border-r sm:[&:nth-child(2n)]:border-r-0 lg:[&:nth-child(2n)]:border-r lg:[&:nth-child(4n)]:border-r-0">
  <div className="flex flex-wrap items-center gap-1.5"><p className="text-[9px] font-bold uppercase tracking-[.03em] text-[#667A94]">{label}</p>
   <span className={`rounded px-1.5 py-0.5 text-[8px] font-semibold ${source==="OCR"?"bg-[#EAF2FF] text-[#3168A9]":"bg-[#EFF4FA] text-[#557293]"}`}>{source}</span>
   {review ? <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[8px] font-bold text-amber-800">Review</span> : null}
  </div>
  <p className="mt-1 break-words text-[11px] font-semibold leading-4 text-[#172C50]">{value || "—"}</p>
  {review && typeof confidence === "number" ? <p className="mt-1 text-[8px] text-amber-700">{Math.round(confidence*100)}% extraction confidence</p> : null}
 </div>;
}
function SectionEmpty({ text }: { text: string }) { return <p className="col-span-full px-3 py-5 text-[10px] text-[#71819B]">{text}</p>; }
function SideMeta({ label, value }: { label: string; value: string }) {
 return <div className="flex items-center justify-between gap-2 py-1"><span className="text-[10px] text-[#657793]">{label}</span><span className="max-w-[60%] text-right text-[10px] font-semibold text-[#17365D]">{value}</span></div>;
}
