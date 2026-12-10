import motion from "./policy-intake-detail-motion.module.css";
import { policyEndorsementHref } from "@/lib/policy-endorsement-route";
import Link from "next/link";
import { canAccessPolicy } from "@/lib/policy-access-scope";
import { getEffectivePermission } from "@/lib/permission-management";
import { isAppRole } from "@/lib/roles";
import { CalendarDays, CarFront, FileCheck2, FileText, LoaderCircle, MapPin, ShieldCheck, UserRound, UsersRound } from "lucide-react";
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
      <header className="relative overflow-hidden rounded-2xl border border-[#1A51A2] bg-gradient-to-r from-[#062D7E] via-[#0C459F] to-[#06357F] px-3 py-2.5 text-white shadow-[0_8px_22px_rgba(10,53,120,.22)] sm:px-5">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-25 [background:linear-gradient(130deg,transparent_60%,#358BE8_60%,#358BE8_67%,transparent_67%,transparent_74%,#2976D3_74%,#2976D3_79%,transparent_79%)]" />
        <div className="relative flex flex-wrap items-center gap-x-4 gap-y-2 lg:flex-nowrap">
          <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-white/95 text-[#164D9D] sm:h-11 sm:w-11 ${motion.sectionNumber}`}>
            <FileCheck2 className="h-7 w-7" aria-hidden="true"/>
          </div>
          <div className="min-w-0 border-l border-white/35 pl-3">
            <p className="text-[10px] font-semibold text-[#DFECFF]">Insurance Record</p>
            <h1 className="break-all text-[14px] font-bold leading-snug sm:text-[16px]">{data.intake_number}</h1>
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 border-white/35 text-[10px] text-[#E9F2FF] sm:border-l sm:pl-4">
            <span className="inline-flex min-w-0 items-center gap-1.5"><CalendarDays className="h-4 w-4 shrink-0" aria-hidden="true"/><span className="min-w-0 leading-4 xl:whitespace-nowrap">Submitted by <strong className="font-bold text-white">{submittedBy}</strong> · <time dateTime={data.created_at}>{new Date(data.created_at).toLocaleString("en-IN",{timeZone:"Asia/Kolkata",day:"numeric",month:"numeric",year:"numeric",hour:"numeric",minute:"2-digit",second:"2-digit",hour12:true})}</time></span></span>
            <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border-l border-white/35 pl-3">
              <span className="font-medium text-[#DFECFF]">Status:</span>
              <span className={`rounded-full px-2.5 py-1 font-bold ${!automatic && data.status === "processing" ? motion.pendingBadge : data.status === "completed" ? motion.reviewStatusBadge : ""} ${(duplicateMatch || data.status === "rejected") ? "bg-[#C62828] text-white" : data.status === "processing" && !automatic ? "bg-[#FFF2C6] text-[#805600]" : data.status === "completed" ? "bg-[#DCFCE7] text-[#166534]" : "bg-[#D4EEFF] text-[#124F9B]"}`}>{automatic ? "View Only" : data.status === "processing" && !duplicateMatch ? "Fetching Details" : statusLabel(data,Boolean(duplicateMatch))}</span>
            </span>
          </div>
          <div className="ml-auto flex min-w-0 shrink-0 items-center gap-2 sm:gap-3">
            <ShieldCheck className="hidden h-8 w-8 shrink-0 text-[#DEECFF] xl:block" aria-hidden="true"/>
            <span role="status" aria-live="polite" className={`inline-flex max-w-full items-center gap-2 rounded-full border border-white/30 bg-white px-3 py-2 text-[10px] font-semibold text-[#144A9E] shadow-sm ${data.ocr_status === "completed" ? motion.fetchedBadge : data.ocr_status === "failed" ? "" : motion.pendingBadge}`}>
              {data.ocr_status === "completed" ? <span className={`h-2 w-2 shrink-0 rounded-full bg-emerald-500 text-emerald-500 ${motion.fetchedDot}`} aria-hidden="true"/> : data.ocr_status === "failed" ? <span className="h-2 w-2 shrink-0 rounded-full bg-amber-500" aria-hidden="true"/> : <LoaderCircle className="h-4 w-4 shrink-0 motion-safe:animate-spin text-[#3975C1]" aria-hidden="true"/>}
              <span className="min-w-0 break-words">{data.ocr_status === "completed" ? "Fetched Policy & Vehicle Details" : data.ocr_status === "failed" ? "Policy & Vehicle Fetch Needs Attention" : "Fetching Policy & Vehicle Details..."}</span>
            </span>
          </div>
        </div>
      </header>
      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <main className="min-w-0 space-y-3">
        <ReviewSection number="01" icon={<UsersRound className="h-5 w-5"/>} title="Source & Customer" subtitle="Customer and source related information." color="blue">
          <div className="col-span-full grid overflow-hidden rounded-xl border border-[#E1EAF7] bg-white sm:grid-cols-3">
            <div className="flex min-w-0 items-center gap-3 border-b border-[#E1EAF7] px-3 py-3 sm:border-b-0 sm:border-r">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-[#E6EFFD] text-[#155DCA]"><UserRound className="h-6 w-6" aria-hidden="true" /></span>
              <div className="min-w-0"><p className="text-[10px] font-semibold text-[#315B9A]">Customer</p><p className="break-words text-[12px] font-bold text-[#142D54]">{data.customer_mobile || "—"}</p><p className="text-[9px] text-[#607593]">{data.matched_customer_id ? "Existing customer matched" : "Sales supplied"}</p></div>
            </div>
            <div className="flex min-w-0 items-center gap-3 border-b border-[#E1EAF7] px-3 py-3 sm:border-b-0 sm:border-r">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-[#D9F8F0] text-[#099D81]"><MapPin className="h-6 w-6" aria-hidden="true" /></span>
              <div className="min-w-0"><p className="text-[10px] font-semibold text-[#315B9A]">Lead Source</p><p className="break-words text-[12px] font-bold text-[#142D54]">{data.lead_source_name || "—"}</p><p className="text-[9px] text-[#607593]">{data.lead_source_type.toUpperCase()}{data.lead_source_code ? `: ${data.lead_source_code}` : ""}</p></div>
            </div>
            <div className="flex min-w-0 items-center gap-3 px-3 py-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-[#EFE5FF] text-[#793FCC]"><FileText className="h-6 w-6" aria-hidden="true" /></span>
              <div className="min-w-0"><p className="text-[10px] font-semibold text-[#315B9A]">Intermediary</p><p className="break-words text-[12px] font-bold text-[#142D54]">{data.lead_source_type.toUpperCase()} - {data.lead_source_code ?? "—"}</p><p className="text-[9px] text-[#607593]">Original source document</p></div>
            </div>
          </div>
          <div className="col-span-full border-b border-[#E9EEF7] px-3 py-2 text-[10px] text-[#607593]">Submitted by <span className="inline-flex items-center gap-1"><span className={motion.submitterDot} aria-hidden="true" /><strong className="font-semibold text-[#17365D]">{submittedBy}</strong></span></div>
          <div className="col-span-full space-y-2 pt-2">
            {!automatic && ["it_super_user","super_admin"].includes(profile.role??"") ? <div className="rounded-xl border border-[#C5D9F7] bg-[#E8F1FF] px-3.5 py-2.5 text-[10px] leading-relaxed text-[#17365D]"><span className="mr-2 inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#376BC0] text-[10px] font-bold text-white">i</span>All Intakes use AI Policy Studio for verified extraction and conversion. Problems remain in Action Required. <Link className="font-bold underline" href={"/development/ai-policy-onboarding?intake_id="+encodeURIComponent(data.id)}>Open AI workbench</Link> (IT/Admin access required).</div> : null}
            {automatic ? <div className="rounded-xl border border-[#C5D9F7] bg-[#E8F1FF] px-3.5 py-2.5 text-[10px] text-[#17365D]">Advance Note: View only. Processing is managed by AI Policy Studio.</div> : null}
            {data.attention_reason ? <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[10px] font-medium text-amber-900">Operations note: {data.attention_reason}</div> : null}
          </div>
        </ReviewSection>

        <ReviewSection number="02" icon={<CarFront className="h-5 w-5"/>} title="Vehicle Details" subtitle={data.ocr_status === "completed" ? "Vehicle information extracted from the policy copy." : "Vehicle information will appear after extraction."} color="mint">
          {vehicleFields.length ? vehicleFields.map((item) => <ReviewField key={item.key} label={item.label} value={item.value} source="OCR" confidence={item.confidence} />) : <SectionEmpty loading={data.ocr_status!=="failed"} text={manualReview ? "Automatic vehicle extraction needs attention in AI Policy Studio." : data.status==="processing" ? "Fetching policy & vehicle details..." : "Vehicle details are not available yet."} />}
        </ReviewSection>

        <ReviewSection number="03" icon={<ShieldCheck className="h-5 w-5"/>} title="Policy & Premium" subtitle={data.ocr_status === "completed" ? "Policy information for Operations confirmation." : "Policy information will appear after extraction."} color="violet">
          {policyFields.length ? policyFields.map((item) => <ReviewField key={item.key} label={item.label} value={item.value} source="OCR" confidence={item.confidence} />) : <SectionEmpty loading={data.ocr_status!=="failed"} text={manualReview ? "Automatic policy extraction needs a supported parser; see AI Policy Studio." : data.status==="processing" ? "Fetching policy & vehicle details..." : "Policy details are not available yet."} />}
          <div className="col-span-full">
            {data.ocr_warnings?.length ? <div className="border-t border-[#E5ECF5] bg-amber-50/60 px-4 py-3 sm:px-5"><p className="text-[8px] font-bold uppercase tracking-[.08em] text-amber-800">Review notes</p>{data.ocr_warnings.map((warning) => <p key={warning} className="mt-1 text-[9px] leading-4 text-amber-900">{warning}</p>)}</div> : null}
          </div>
        </ReviewSection>


      </main>
      <aside aria-label="Policy Copy & Review" className="min-w-0 lg:sticky lg:top-[88px] lg:self-start">
        <ReviewSection number="04" icon={<FileCheck2 className="h-5 w-5"/>} title="Policy Copy & Review" subtitle="Document, processing status and available review actions." color="blue">
          <div className="col-span-full flex min-w-0 flex-col gap-3">
        <PolicyIntakeDocumentButton id={data.id} fileName={data.file_name} withHeader />
        <section className="overflow-hidden rounded-2xl border border-[#D2E1F3] bg-white shadow-sm">
          <p className="bg-[#EDF4FF] px-3 py-3 text-[12px] font-bold text-[#17365D]">Review Status</p>
          <div className="space-y-1 px-3 py-3"><SideMeta label="Workflow" value={statusLabel(data, Boolean(duplicateMatch))} tone="blue" /><SideMeta label="Detail Fetch" value={ocrLabel(data.ocr_status)} tone={data.ocr_status==="failed"?"red":data.ocr_status==="completed"?"green":"amber"} /><SideMeta label="Reviewer" value={reviewerName} tone="neutral" /></div>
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
          </div>
        </ReviewSection>
      </aside>
      </div>
    </div>
  </AppShell>;
}

function orderedFields(fields: PolicyIntakeOcrField[], order: string[]) {
  const byKey = new Map(fields.map((field) => [field.key, field]));
  return order.map((key) => byKey.get(key)).filter((field): field is PolicyIntakeOcrField => Boolean(field));
}
function ReviewSection({ number, icon, title, subtitle, color, children }: { number: string; icon: React.ReactNode; title: string; subtitle: string; color:"blue"|"mint"|"violet"; children: React.ReactNode }) {
 const colors={blue:"bg-[#E6EFFF] text-[#2055A6]",mint:"bg-[#D7F6EF] text-[#08836B]",violet:"bg-[#EAE6FF] text-[#5543B9]"}[color];
 return <section className="group/intake-section min-w-0 overflow-hidden rounded-2xl border border-[#E1EAF7] bg-white shadow-[0_4px_16px_rgba(20,54,105,.06)] motion-safe:transition-[box-shadow,border-color,transform] motion-safe:duration-200 motion-safe:ease-out hover:border-[#BED5F4] hover:shadow-[0_8px_24px_rgba(20,54,105,.10)] motion-safe:hover:-translate-y-0.5">
  <div className="flex items-center gap-3 px-4 py-3 text-[#17365D] sm:px-5">
   <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-[15px] font-bold ${motion.sectionNumber} ring-1 ring-transparent motion-safe:transition-[box-shadow,transform] motion-safe:duration-200 group-hover/intake-section:ring-[#C5D8F5] group-hover/intake-section:shadow-[0_0_0_3px_rgba(59,130,246,.08)] motion-safe:group-hover/intake-section:scale-[1.04] ${colors}`}>{number}</span>
   <span className={`text-[#1554A3] ${motion.sectionIcon}`} style={{animationDelay: `${Number(number)*-0.85}s`}}>{icon}</span>
   <span className="min-w-0 flex-1"><span className="block text-[13px] font-bold">{title}</span><span className="mt-0.5 block text-[10px] leading-4 text-[#627997]">{subtitle}</span></span>
  </div>
  <div className="grid grid-cols-1 divide-y divide-[#E9EEF7] px-3 pb-3 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4">
   {children}
  </div>
 </section>;
}
function ReviewField({ label, value, source, confidence }: { label: string; value: string; source: "Sales" | "OCR"; confidence?: number | null }) {
 const review = source === "OCR" && typeof confidence === "number" && confidence < .9;
 return <div className="group/intake-field min-w-0 border-[#ECF0F7] bg-white px-3 py-2.5 motion-safe:transition-[background-color,box-shadow] motion-safe:duration-200 hover:bg-[#F8FBFF] hover:shadow-[inset_0_0_0_1px_#DCE9FA] sm:border-r sm:[&:nth-child(2n)]:border-r-0 lg:[&:nth-child(2n)]:border-r lg:[&:nth-child(4n)]:border-r-0">
  <div className="flex flex-wrap items-center gap-1.5"><p className="text-[9px] font-bold uppercase tracking-[.03em] text-[#667A94]">{label}</p>
   <span className={`rounded px-1.5 py-0.5 text-[8px] font-semibold ring-1 ring-transparent motion-safe:transition-[box-shadow,transform] motion-safe:duration-200 group-hover/intake-field:ring-[#B8D5FB] group-hover/intake-field:shadow-[0_0_0_2px_rgba(59,130,246,.08)] motion-safe:group-hover/intake-field:scale-[1.05] ${source==="OCR"?"bg-[#E5F0FF] text-[#3168A9]":"bg-[#E5EEFF] text-[#255DA9]"}`}>{source}</span>
   {review ? <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[8px] font-bold text-amber-800 ring-1 ring-amber-200 motion-safe:transition-[box-shadow] motion-safe:duration-200 group-hover/intake-field:shadow-[0_0_0_3px_rgba(245,158,11,.12)]">Review</span> : null}
  </div>
  <p className="mt-1 break-words text-[11px] font-semibold leading-4 text-[#172C50] motion-safe:transition-colors motion-safe:duration-200">{value || "—"}</p>
  {review && typeof confidence === "number" ? <p className="mt-1 text-[8px] text-amber-700">{Math.round(confidence*100)}% extraction confidence</p> : null}
 </div>;
}
function SectionEmpty({ text,loading=false }: { text: string;loading?:boolean }) { return <div role="status" className={`col-span-full flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#EAF2FF] px-3 py-2 text-center text-[11px] font-semibold text-[#2B528A] ${loading ? "motion-safe:animate-pulse" : ""}`}>{loading?<LoaderCircle className="h-4 w-4 shrink-0 motion-safe:animate-spin" aria-hidden="true"/>:null}{text}</div>; }
function SideMeta({ label, value, tone="neutral" }: { label: string; value: string; tone?:"blue"|"amber"|"green"|"red"|"neutral" }) {
 const toneClass={blue:"bg-[#E9F0FF] text-[#1A51A3]",amber:"bg-[#FFF2D5] text-[#93610B]",green:"bg-[#DFF8EA] text-[#15804A]",red:"bg-[#FFE7E7] text-[#B42318]",neutral:"bg-[#EDF2FA] text-[#203655]"}[tone];
 return <div className="flex items-center justify-between gap-2 py-1"><span className="text-[10px] text-[#657793]">{label}</span><span className={`max-w-[65%] rounded-full px-2.5 py-1 text-right text-[10px] font-semibold ${tone === "green" ? motion.fetchedBadge : tone === "amber" ? motion.pendingBadge : tone === "red" ? motion.rejectedBadge : tone === "blue" ? motion.workflowBadge : motion.reviewerBadge} ring-1 ring-transparent motion-safe:transition-[transform,box-shadow] motion-safe:duration-200 hover:shadow-[0_0_0_3px_rgba(59,130,246,.09)] motion-safe:hover:scale-[1.03] ${toneClass}`}>{value}</span></div>;
}
