"use client";

import { useFullscreenPageSize } from "@/lib/use-fullscreen-page-size";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarDays, CarFront, ChevronDown, Clock3, FileText, Plus, RotateCcw, Search } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  RegisterPagination,
  RegisterSelect,
  RegisterStatusPill,
  RegisterViewTabs,
} from "@/components/broker-register";
import { PolicyIntakeOcrRetryButton } from "@/components/policy-intake-ocr-retry-button";
import { PolicyIntakeEmptyState } from "@/components/policy-intake-empty-state";
import type { PolicyIntakeOcrField } from "@/app/policy-intakes/ocr-actions";
import { getInsurerLogo } from "@/lib/insurer-logo";
import { policyIntakeBucket, type IntakeStatusBucket } from "@/lib/policy-intake-status-buckets";
import queueMotion from "@/components/policy-intake-queue-motion.module.css";

export type PolicyIntakeWorkspaceRow = {
  id: string;
  intake_number: string;
  status: string;
  policy_type: string | null;
  lead_source_name: string;
  lead_source_type: string;
  lead_source_code: string | null;
  customer_mobile: string;
  created_at: string;
  finalized_at: string | null;
  submitted_by_name: string;
  ocr_status: string;
  ocr_fields: PolicyIntakeOcrField[];
  file_name: string;
  processing_lane: "manual" | "automation";
  assigned_to_profile_id: string | null;
  effective_bucket?: Exclude<IntakeStatusBucket, "all">;
  ai_queue_state?: "pending" | "processing" | "failed" | "exception" | "unsupported" | "verified" | "duplicate" | null;
  ai_queue_retry_after?: string | null;
};

export type PolicyIntakeViewKey = "open" | "action" | "in_review" | "mine" | "processing" | "completed" | "duplicate" | "rejected" | "all";
type ViewKey = PolicyIntakeViewKey;
const NORMAL_PAGE_SIZE = 15;
const STALE_OCR_MS = 5 * 60 * 1000;

// Keep all Policy Intake rows on a clean white canvas. Workflow states remain
// visible through the existing status and detail-fetch badges, not row tints.
const rowTones: Record<string, string> = {
  processing: "bg-white hover:bg-[#FAFCFF]",
  ready_for_review: "bg-white hover:bg-[#FAFCFF]",
  in_review: "bg-white hover:bg-[#FAFCFF]",
  needs_attention: "bg-white hover:bg-[#FAFCFF]",
  completed: "bg-white hover:bg-[#FAFCFF]",
  rejected: "bg-white hover:bg-[#FAFCFF]",
};

function field(row: PolicyIntakeWorkspaceRow, key: string) {
  return row.ocr_fields?.find((item) => item.key === key)?.value?.trim() ?? "";
}
function isProposal(row: PolicyIntakeWorkspaceRow) {
  return row.policy_type === "life" || row.policy_type === "health";
}
function policyTypeLabel(value: string | null) {
  if (value === "motor") return "Motor";
  if (value === "non_motor") return "Non-Motor";
  if (value === "life") return "Life";
  if (value === "health") return "Health";
  return "—";
}
// Old intakes may predate policy_type persistence. Resolve display only from explicit
// extracted policy category/product evidence; never infer from vehicle fields alone.
function resolvedPolicyType(row: PolicyIntakeWorkspaceRow): string | null {
  if (["motor", "non_motor", "life", "health"].includes(row.policy_type ?? "")) return row.policy_type;
  if (row.ocr_status !== "completed") return null;
  const category = ["policy_type", "policy_category", "insurance_category"]
    .map(key => field(row, key).toLowerCase().replace(/[_-]+/g, " ").trim())
    .find(Boolean);
  const product = field(row, "policy_product").toLowerCase().replace(/[_-]+/g, " ").trim();
  const explicit = category || product;
  if (!explicit) return null;
  const candidates = [
    { type: "non_motor", match: /\b(?:non motor|fire insurance|marine insurance|property insurance|burglary insurance|engineering insurance)\b/i },
    { type: "motor", match: /\b(?:(?<!non )motor|private car|two wheeler|commercial vehicle|goods carrying vehicle|passenger carrying vehicle|tractor insurance)\b/i },
    { type: "health", match: /\b(?:health|medical insurance|mediclaim)\b/i },
    { type: "life", match: /\b(?:life insurance|term life|endowment|unit linked life)\b/i },
  ].filter(item => item.match.test(explicit));
  return candidates.length === 1 ? candidates[0].type : null;
}
function intakeBucket(row: PolicyIntakeWorkspaceRow) {
  return row.effective_bucket ?? policyIntakeBucket(row, false);
}
function isManualWork(row: PolicyIntakeWorkspaceRow) {
  return row.processing_lane === "manual";
}
function intakeTypeLabel(row: PolicyIntakeWorkspaceRow) { return row.processing_lane === "automation" ? "Automatic" : row.processing_lane === "manual" ? "Manual" : "Unknown"; }
function canRetryOcr(row: PolicyIntakeWorkspaceRow, canResetAiQueue: boolean) {
  // This is the current n8n worker queue, NOT the legacy OCR Queued label.
  // Completed, booked, duplicate, life and health records are never exposed
  // as retryable just because the old OCR status happens to be "pending".
  if (row.policy_type !== "motor" || isProposal(row)
      || intakeBucket(row) === "duplicate"
      || !["processing", "ready_for_review", "in_review", "needs_attention"].includes(row.status)) return false;
  if (row.ai_queue_state === "pending") {
    if (row.ai_queue_retry_after && new Date(row.ai_queue_retry_after).getTime() > Date.now()) return false;
    const created = new Date(row.created_at).getTime();
    return row.ocr_status === "failed" ||
      (["pending", "processing"].includes(row.ocr_status) &&
       Number.isFinite(created) && Date.now() - created >= STALE_OCR_MS);
  }
  return canResetAiQueue && ["failed", "exception", "unsupported"].includes(row.ai_queue_state ?? "");
}
function statusLabel(row: PolicyIntakeWorkspaceRow) {
  if (intakeBucket(row) === "duplicate") return "Duplicate";
  if (intakeBucket(row) === "processing" && row.status !== "processing") return "Automatic processing";
  if (intakeBucket(row) === "action_required" && row.status === "in_review") return "Action required";
  if (row.status === "processing" && row.ocr_status === "failed") return "AI extraction needs attention";
  return ({
    processing: "Fetching details",
    ready_for_review: "Ready for review",
    in_review: "In review",
    needs_attention: "Needs attention",
    completed: "Completed",
    rejected: "Rejected",
  } as Record<string, string>)[row.status] ?? row.status;
}
function statusTone(row: PolicyIntakeWorkspaceRow): "navy" | "green" | "amber" | "red" | "blue" | "slate" {
  if (intakeBucket(row) === "duplicate") return "slate";
  if (intakeBucket(row) === "processing") return "blue";
  if (intakeBucket(row) === "action_required") return "amber";
  if (row.status === "processing" && row.ocr_status === "failed") return "amber";
  if (row.status === "completed") return "green";
  if (row.status === "rejected") return "red";
  if (row.status === "needs_attention") return "amber";
  if (row.status === "processing") return "blue";
  if (row.status === "ready_for_review" || row.status === "in_review") return "navy";
  return "slate";
}
function IntakeStatusBadge({ row }: { row: PolicyIntakeWorkspaceRow }) {
  if (intakeBucket(row) === "duplicate") {
    return <span data-register-status="duplicate" className={`inline-flex max-w-full items-center gap-1.5 rounded-full border border-[#F3D38A] bg-[#FFF7E6] px-2.5 py-1 text-[9.5px] font-bold text-[#9A6700] ${queueMotion.badge}`}>
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#D89B00]" aria-hidden="true" />
      Duplicate
    </span>;
  }
  return <span className={queueMotion.badge}><RegisterStatusPill tone={statusTone(row)}>{statusLabel(row)}</RegisterStatusPill></span>;
}

function detailLabel(row: PolicyIntakeWorkspaceRow) {
  
  if (row.ocr_status === "completed") return "Fetched";
  if (row.ocr_status === "failed") return "Action required";
  if (row.ocr_status === "processing") return "Fetching";
  return "Queued";
}
function detailTone(row: PolicyIntakeWorkspaceRow): "navy" | "green" | "amber" | "red" | "blue" | "slate" {
  if (row.ocr_status === "completed") return "green";
  if (row.ocr_status === "failed") return "amber";
  if (row.ocr_status === "processing") return "blue";
  return "slate";
}
function formatDateTime(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit" });
}
function dateValue(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}
function completionDateValue(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const get = (part: "year" | "month" | "day") => parts.find((value) => value.type === part)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}
function shortFilterDate(value: string) {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
}
function PolicyIntakeDateRangeFilter({
  fromDate,
  toDate,
  onFromDateChange,
  onToDateChange,
  onClear,
}: {
  fromDate: string;
  toDate: string;
  onFromDateChange: (value: string) => void;
  onToDateChange: (value: string) => void;
  onClear: () => void;
}) {
  const label = fromDate || toDate
    ? `${fromDate ? shortFilterDate(fromDate) : "Any"} – ${toDate ? shortFilterDate(toDate) : "Any"}`
    : "Date Range";
  return <details className="group relative w-full">
    <summary className="flex h-10 w-full min-w-0 cursor-pointer list-none items-center justify-between gap-2 rounded-xl border border-[#CBD5E1] bg-white px-3 text-[10.5px] font-semibold text-[#334155] outline-none transition hover:border-[#9FB2C8] focus-visible:ring-2 focus-visible:ring-[#17365D]/10 xl:h-9 xl:gap-1.5 xl:px-2.5 xl:text-[10px] [&::-webkit-details-marker]:hidden">
      <span className="flex min-w-0 items-center gap-2"><CalendarDays className="h-3.5 w-3.5 shrink-0 text-[#64748B]" /><span className="truncate">{label}</span></span>
      <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#64748B] transition group-open:rotate-180" />
    </summary>
    <div className="absolute right-0 top-11 z-30 w-[292px] rounded-xl border border-[#D7E0EA] bg-white p-3 shadow-[0_18px_45px_rgba(15,23,42,.16)]">
      <div className="grid grid-cols-2 gap-2">
        <label><span className="mb-1 block text-[8px] font-bold text-[#7C899B]">From date</span><input type="date" value={fromDate} max={toDate || undefined} onChange={(event) => onFromDateChange(event.target.value)} className="h-9 w-full rounded-lg border border-[#D7E0EA] px-2 text-[9.5px] font-semibold text-[#334155] outline-none focus:border-[#17365D]" /></label>
        <label><span className="mb-1 block text-[8px] font-bold text-[#7C899B]">To date</span><input type="date" value={toDate} min={fromDate || undefined} onChange={(event) => onToDateChange(event.target.value)} className="h-9 w-full rounded-lg border border-[#D7E0EA] px-2 text-[9.5px] font-semibold text-[#334155] outline-none focus:border-[#17365D]" /></label>
      </div>
      <div className="mt-2 flex justify-end"><button type="button" onClick={onClear} className="rounded-lg px-2.5 py-1.5 text-[9px] font-bold text-[#64748B] hover:bg-[#F8FAFC]">Clear dates</button></div>
    </div>
  </details>;
}

export function PolicyIntakeWorkspace({ rows, reviewer, creator, canResetAiQueue = false, currentProfileId, initialView, resetView }: { rows: PolicyIntakeWorkspaceRow[]; reviewer: boolean; creator: boolean; canResetAiQueue?: boolean; currentProfileId: string; initialView?: PolicyIntakeViewKey; resetView?: PolicyIntakeViewKey }) {
  const [query, setQuery] = useState("");
  const [view, setView] = useState<ViewKey>(initialView ?? (reviewer ? "action" : "open"));
  const [source, setSource] = useState("all");
  const [ocr, setOcr] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const pageSize = useFullscreenPageSize(NORMAL_PAGE_SIZE);
  const [page, setPage] = useState(1);
  const router = useRouter();
  const refresh = useCallback(() => router.refresh(), [router]);
  // Server data can change while a reviewer stays on this page. Refresh the
  // scoped snapshot without resetting selected status/search/date filters.
  useEffect(() => {
    const onFocus = () => { if (document.visibilityState === "visible") refresh(); };
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, 60_000);
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    window.addEventListener("policy-intake:changed", onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
      window.removeEventListener("policy-intake:changed", onFocus);
    };
  }, [refresh]);

  const sources = useMemo(() => Array.from(new Map(rows.map((row) => [`${row.lead_source_type}:${row.lead_source_name}`, { value: `${row.lead_source_type}:${row.lead_source_name}`, label: `${row.lead_source_name} · ${row.lead_source_type.toUpperCase()}` }])).values()).sort((a, b) => a.label.localeCompare(b.label)), [rows]);

  const baseFiltered = useMemo(() => rows.filter((row) => {
    const haystack = [row.intake_number, intakeTypeLabel(row), row.customer_mobile, row.policy_type, row.lead_source_name, row.lead_source_type, row.lead_source_code, row.file_name, row.submitted_by_name, field(row, "vehicle_registration_number"), field(row, "vehicle_make"), field(row, "vehicle_model"), field(row, "policy_number"), field(row, "insurer_name")].filter(Boolean).join(" ").toLowerCase();
    const sourceKey = `${row.lead_source_type}:${row.lead_source_name}`;
    const created = view === "completed" && row.status === "completed" && row.finalized_at
      ? completionDateValue(row.finalized_at) : dateValue(row.created_at);
    const detailStatus = row.ocr_status;
    return (!query.trim() || haystack.includes(query.trim().toLowerCase())) && (source === "all" || sourceKey === source) && (ocr === "all" || detailStatus === ocr) && (!fromDate || created >= fromDate) && (!toDate || created <= toDate);
  }), [rows, query, source, ocr, fromDate, toDate, view]);

  const stats = useMemo(() => {
    const bucketCounts = { action_required: 0, in_review: 0, processing: 0, completed: 0, duplicate: 0, rejected: 0, all: baseFiltered.length };
    for (const row of baseFiltered) {
      const bucket = intakeBucket(row);
      if (isManualWork(row) || ["completed","duplicate","rejected"].includes(bucket)) bucketCounts[bucket]++;
    }
    return { all: bucketCounts.all,
      open: bucketCounts.action_required + bucketCounts.in_review + bucketCounts.processing,
      action: bucketCounts.action_required,
      inReview: bucketCounts.in_review, processing: bucketCounts.processing,
      completed: bucketCounts.completed, duplicate: bucketCounts.duplicate,
      rejected: bucketCounts.rejected,
      myActiveWork: baseFiltered.filter((row) => isManualWork(row) && intakeBucket(row) === "in_review" &&
        row.assigned_to_profile_id === currentProfileId).length };
  }, [baseFiltered, currentProfileId]);

  const filtered = useMemo(() => {
    const statusRows = baseFiltered.filter((row) => {
    if (view === "all") return true;
    if (["open","action","in_review","processing","mine"].includes(view) && !isManualWork(row)) return false;
    if (view === "open") return ["action_required","in_review","processing"].includes(intakeBucket(row));
    if (view === "mine") return intakeBucket(row) === "in_review" &&
      row.assigned_to_profile_id === currentProfileId;
    return intakeBucket(row) === (view === "action" ? "action_required" : view);
    });
    // Only the Completed tab uses finalization chronology; other views retain submission order.
    return view === "completed" ? [...statusRows].sort((a, b) =>
      Date.parse(b.finalized_at || b.created_at) - Date.parse(a.finalized_at || a.created_at)
      || Date.parse(b.created_at) - Date.parse(a.created_at)
      || b.id.localeCompare(a.id)) : statusRows;
  }, [baseFiltered, view, currentProfileId]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  function reset() { setQuery(""); setSource("all"); setOcr("all"); setFromDate(""); setToDate(""); setView(resetView ?? (reviewer ? "action" : "open")); setPage(1); }
  function changeView(value: string) { setView(value as ViewKey); setPage(1); }

  return <section className="mx-auto flex min-h-[calc(100dvh-190px)] max-w-[1480px] flex-col overflow-hidden rounded-2xl sm:min-h-[calc(100dvh-126px)] lg:min-h-[calc(100dvh-134px)] border border-[#DCE5EF] bg-white shadow-[0_18px_55px_rgba(15,23,42,0.07)]">
    <div className="border-b border-[#E5ECF5] bg-[#F8FAFC] px-4 py-3 sm:px-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#17365D] text-white shadow-[0_10px_22px_rgba(23,54,93,0.18)]"><FileText className="h-5 w-5" /></span>
          <h2 className="shrink-0 text-[18px] font-semibold leading-tight text-[#0F172A]">{reviewer ? "Policy Intake Queue" : "My Policy Intakes"}</h2>
          <label className="relative ml-1 min-w-0 flex-1 lg:max-w-[430px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8B93AA]" />
            <input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="Search PIR, customer, vehicle, policy, insurer or source" aria-label="Search PIR, customer, vehicle, policy, insurer or source" className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white pl-10 pr-3 text-[12px] text-[#0F172A] outline-none transition focus:border-[#17365D] focus:ring-2 focus:ring-[#17365D]/10" />
          </label>
          <button type="button" onClick={refresh} aria-label="Refresh Policy Intake counts" title="Refresh counts from database" className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-2 text-[10px] font-semibold text-[#475569] hover:bg-[#F8FAFC]"><RotateCcw className="h-4 w-4" />Refresh</button>
           <button type="button" onClick={reset} aria-label="Reset filters" title="Reset filters" className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#CBD5E1] bg-white text-[#475569] transition hover:border-[#9FB2C8] hover:bg-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#17365D]/10"><RotateCcw className="h-4 w-4" /></button>
        </div>
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
          {reviewer ? <button type="button" onClick={() => changeView("mine")} aria-pressed={view === "mine"} className={`inline-flex h-8 shrink-0 items-center justify-center whitespace-nowrap rounded-lg border px-3 text-[10px] font-bold transition ${view === "mine" ? "border-[#17365D] bg-[#17365D] text-white shadow-sm" : "border-[#C9D5E3] bg-white text-[#526178] hover:border-[#9FB4CD] hover:bg-[#F8FAFC]"}`} title="Show only policy intakes currently assigned to you">My Active Work <span className="ml-1.5 opacity-80">{stats.myActiveWork}</span></button> : null}
          {creator ? <Link prefetch={false} href="/policy-intakes/new" className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#17365D] px-3 text-[11px] font-bold text-white shadow-[0_10px_24px_rgba(23,54,93,.22)]"><Plus className="h-4 w-4" />New Intake</Link> : null}
        </div>
      </div>
    </div>

    <div className="border-b border-[#E5ECF5] bg-white px-3 py-2 sm:px-4">
      <div className="flex min-w-0 flex-wrap items-center gap-2 overflow-visible">
        <div className="w-[160px] min-w-[160px] shrink-0 [&>label]:block [&>label]:w-full [&_select]:w-full xl:[&_select]:!h-9 xl:[&_select]:!min-w-0 xl:[&_select]:!pl-8 xl:[&_select]:!pr-6 xl:[&_select]:!text-[10px]">
          <RegisterSelect value={source} onChange={(value) => { setSource(value); setPage(1); }} label="Lead source"><option value="all">All Lead Source</option>{sources.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</RegisterSelect>
        </div>
        <div className="w-[155px] min-w-[155px] shrink-0 [&>label]:block [&>label]:w-full [&_select]:w-full xl:[&_select]:!h-9 xl:[&_select]:!min-w-0 xl:[&_select]:!pl-8 xl:[&_select]:!pr-6 xl:[&_select]:!text-[10px]">
          <RegisterSelect value={ocr} onChange={(value) => { setOcr(value); setPage(1); }} label="Detail status"><option value="all">All Detail Status</option><option value="queued">Queued</option><option value="pending">Queued</option><option value="processing">Fetching</option><option value="completed">Fetched</option><option value="failed">Manual review</option></RegisterSelect>
        </div>
        <div className="w-[155px] min-w-[155px] shrink-0 [&_summary]:!min-w-0 [&_summary]:!w-full"><PolicyIntakeDateRangeFilter fromDate={fromDate} toDate={toDate} onFromDateChange={(value) => { setFromDate(value); setPage(1); }} onToDateChange={(value) => { setToDate(value); setPage(1); }} onClear={() => { setFromDate(""); setToDate(""); setPage(1); }} /></div>
        <div className="w-fit max-w-full shrink-0 rounded-xl border border-[#D8E2EE] bg-[#F8FAFC] p-1" role="group" aria-label="Policy intake status filters"><div className="w-fit max-w-full [&>div]:!w-fit [&>div]:!max-w-full [&>div]:!flex-wrap [&>div]:!overflow-visible [&>div]:!border-0 [&>div]:!bg-transparent [&>div]:!rounded-none [&>div]:!p-0 [&>div>button]:!min-w-0 [&>div>button]:!shrink [&>div>button]:!whitespace-normal [&>div>button]:!px-2 [&>div>button]:!text-[10px]"><RegisterViewTabs value={view === "mine" ? "" : view} onChange={changeView} options={reviewer ? [{ value: "open", label: "Manual Pending", count: stats.open },{ value: "action", label: "Action Required", count: stats.action },{ value: "in_review", label: "In Review", count: stats.inReview },{ value: "processing", label: "Awaiting Review", count: stats.processing },{ value: "completed", label: "Completed", count: stats.completed },{ value: "duplicate", label: "Duplicate", count: stats.duplicate },{ value: "rejected", label: "Rejected", count: stats.rejected },{ value: "all", label: "All Records", count: stats.all }] : [{ value: "open", label: "Manual Pending", count: stats.open },{ value: "all", label: "All Records", count: stats.all },{ value: "processing", label: "Awaiting Review", count: stats.processing },{ value: "in_review", label: "In Review", count: stats.inReview },{ value: "completed", label: "Completed", count: stats.completed },{ value: "duplicate", label: "Duplicate", count: stats.duplicate },{ value: "rejected", label: "Rejected", count: stats.rejected } ]} /></div></div>
      </div>
    </div>

    <div className={`flex-1 p-3 md:hidden ${!pageRows.length ? "flex flex-col justify-center" : ""}`}>{pageRows.map((row) => <div key={row.id} className={`mb-2 rounded-xl border border-[#E2E8F0] p-3 ${rowTones[row.status] ?? "bg-white"}`}><Link href={`/policy-intakes/${row.id}`} className="block"><div className="flex items-start justify-between gap-2"><div><div className="flex items-center gap-1.5">{getInsurerLogo(field(row, "insurer_name")) ? <img src={getInsurerLogo(field(row, "insurer_name"))!} alt="" aria-hidden="true" className="h-4 w-4 shrink-0 object-contain" /> : null}<p className="text-[10px] font-bold text-[#17365D]">{row.intake_number}</p></div><p className="mt-1 text-[9px] text-[#475569]">{field(row, "vehicle_registration_number") || row.customer_mobile}</p></div><IntakeStatusBadge row={row} /></div><div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[8.5px] text-[#64748B]"><p><span className="font-semibold text-[#334155]">Source:</span> {row.lead_source_name}</p><p><span className="font-semibold text-[#334155]">Policy type:</span> {policyTypeLabel(resolvedPolicyType(row))}</p><p><span className="font-semibold text-[#334155]">Intake type:</span> {intakeTypeLabel(row)}</p><p><span className="font-semibold text-[#334155]">Details:</span> {detailLabel(row)}</p><p><span className="font-semibold text-[#334155]">Document:</span> {isProposal(row)?"Proposal form":"Policy copy"}</p><p className="col-span-2"><span className="font-semibold text-[#334155]">Submitted by:</span> <span className="font-semibold text-[#334155]">{row.submitted_by_name}</span> · {formatDateTime(view === "completed" && row.finalized_at ? row.finalized_at : row.created_at)}</p></div></Link>{reviewer && canRetryOcr(row, canResetAiQueue) ? <PolicyIntakeOcrRetryButton id={row.id} compact className="mt-2" /> : null}</div>)}{!pageRows.length ? <PolicyIntakeEmptyState /> : null}</div>

    <div className="hidden min-w-0 flex-1 flex-col overflow-x-auto md:flex">
      <table className="w-full min-w-[1500px] table-fixed text-left text-[10px] text-[#334155]">
        <thead className="sticky top-0 z-10 border-b border-[#E2E8F0] bg-white text-[8.5px] font-bold uppercase tracking-[.06em] text-[#64748B]"><tr><th className="w-[142px] px-3 py-2">Insurer / Policy</th><th className="w-[160px] px-2.5 py-2">Customer</th><th className="w-[190px] px-2.5 py-2">Lead Source</th><th className="w-[120px] px-2.5 py-2">Policy Type</th><th className="w-[100px] px-2.5 py-2">Intake Type</th><th className="w-[170px] px-2.5 py-2">Vehicle</th><th className="w-[170px] px-2.5 py-2">Submitted</th><th className="w-[230px] px-2.5 py-2">Detail Status</th><th className="w-[150px] px-2.5 py-2">Status</th><th className="w-[60px] px-2.5 py-2">Action</th></tr></thead>
        <tbody className="divide-y divide-[#E8EDF4]">{pageRows.map((row) => <tr key={row.id} className={`group h-[52px] motion-safe:transition-[background-color,box-shadow] motion-safe:duration-200 motion-safe:ease-out hover:shadow-[inset_3px_0_0_#4B83D2] ${rowTones[row.status] ?? "bg-white hover:bg-[#FAFCFF]"}`} onClick={() => { window.location.href = `/policy-intakes/${row.id}`; }} style={{ cursor: "pointer" }}>
          <td className="px-3 py-1.5"><div className="flex min-w-0 items-start gap-2">
            {!isProposal(row) && getInsurerLogo(field(row, "insurer_name")) ? <img src={getInsurerLogo(field(row, "insurer_name"))!} alt="" aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 object-contain" /> :
              <span className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-[3px] ${row.ocr_status === "completed" ? "bg-[#D6F7E8] text-[#13885D]" : "bg-[#E3EFFF] text-[#2166C2]"}`}><FileText className="h-3 w-3" aria-hidden="true"/></span>}
            <div className="min-w-0 flex-1"><p className="truncate font-bold leading-4 text-[#17365D]">{isProposal(row) ? "—" : field(row, "policy_number") || (row.ocr_status === "completed" ? "—" : "Fetching…")}</p><p className="truncate text-[8px] leading-3 text-[#7A8798]" title={row.file_name}>{row.file_name}</p></div>
          </div></td>
          <td className="px-2.5 py-1.5"><p className="truncate font-semibold leading-4 text-[#334155]" title={field(row, "insured_name") || row.customer_mobile}>{field(row, "insured_name") || row.customer_mobile}</p>{field(row, "insured_name") ? <p className="truncate text-[8px] leading-3 text-[#7A8798]">{row.customer_mobile}</p> : null}</td>
          <td className="px-2.5 py-1.5"><p className="truncate font-semibold leading-4" title={row.lead_source_name}>{row.lead_source_name}</p><p className="truncate text-[8px] leading-3 text-[#7A8798]">{row.lead_source_type.toUpperCase()}{row.lead_source_code ? ` · ${row.lead_source_code}` : ""}</p></td>
          <td className="px-2.5 py-1.5"><span className={`inline-flex max-w-full items-center gap-1.5 rounded-lg bg-[#EAF3FF] px-2 py-1 text-[9.5px] font-semibold text-[#1859AE] ${queueMotion.badge}`}><CarFront className="h-3.5 w-3.5 shrink-0" aria-hidden="true"/><span className="truncate">{policyTypeLabel(resolvedPolicyType(row))}</span></span>{isProposal(row) ? <p className="mt-0.5 text-[8px] text-[#7A8798]">Proposal form</p> : !resolvedPolicyType(row) ? <p className="mt-0.5 text-[8px] text-[#7A8798]">Type unavailable</p> : null}</td>
          <td className="px-2.5 py-1.5"><span className={`inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-[9.5px] font-bold ${queueMotion.badge} ${row.processing_lane === "automation" ? "border-[#C8DDFB] bg-[#EAF3FF] text-[#1859AE]" : "border-[#C6EBDD] bg-[#EFFAF6] text-[#176D55]"}`}><span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" aria-hidden="true"/>{intakeTypeLabel(row)}</span></td>
          <td className="px-2.5 py-1.5"><p className="truncate font-mono font-semibold leading-4" title={isProposal(row) ? "—" : field(row, "vehicle_registration_number")}>{isProposal(row) ? "—" : field(row, "vehicle_registration_number") || (row.ocr_status === "completed" ? "Unregistered" : "Fetching…")}</p><p className="truncate text-[8px] leading-3 text-[#7A8798]" title={[field(row, "vehicle_make"), field(row, "vehicle_model")].filter(Boolean).join(" · ")}>{isProposal(row) ? "No vehicle OCR" : [field(row, "vehicle_make"), field(row, "vehicle_model")].filter(Boolean).join(" · ") || field(row, "vehicle_class") || ""}</p></td>
          <td className="px-2.5 py-1.5"><p className="truncate font-semibold leading-4 text-[#334155]" title={row.submitted_by_name}>{row.submitted_by_name}</p><p className="truncate text-[8px] leading-3 text-[#7A8798]">{formatDateTime(view === "completed" && row.finalized_at ? row.finalized_at : row.created_at)}</p></td>
          <td className="px-2.5 py-1.5"><div className="flex min-w-max flex-nowrap items-center gap-2 whitespace-nowrap"><span className="inline-flex shrink-0 motion-safe:transition-transform motion-safe:duration-200 group-hover:translate-x-0.5">{detailLabel(row) === "Queued" ? <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#C9DEFA] bg-[#EDF5FF] px-2.5 py-1 text-[9.5px] font-semibold text-[#155EBD] ${queueMotion.badge} ${queueMotion.queued}`}><Clock3 className="h-3.5 w-3.5 shrink-0" aria-hidden="true"/>Queued</span> : <span className={`${queueMotion.badge} ${detailLabel(row) === "Fetching" ? queueMotion.fetching : ""}`}><RegisterStatusPill tone={detailTone(row)}>{detailLabel(row)}</RegisterStatusPill></span>}</span>{reviewer && canRetryOcr(row, canResetAiQueue) ? <PolicyIntakeOcrRetryButton id={row.id} compact className="shrink-0" /> : null}</div></td>
          <td className="px-2.5 py-1.5"><span className="inline-flex motion-safe:transition-transform motion-safe:duration-200 group-hover:translate-x-0.5"><IntakeStatusBadge row={row} /></span></td>
          <td className="px-2.5 py-1.5"><Link href={`/policy-intakes/${row.id}`} onClick={event=>event.stopPropagation()} aria-label={`View policy intake ${row.intake_number}`} className="inline-flex min-h-8 items-center rounded-lg px-1.5 font-semibold text-[#1554A3] underline-offset-2 motion-safe:transition-[background-color,color,transform] motion-safe:duration-200 hover:bg-[#EDF4FF] hover:underline motion-safe:hover:translate-x-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1554A3]">View</Link></td>
        </tr>)}</tbody>
      </table>
      {!pageRows.length ? <div className="flex flex-1 flex-col justify-center"><PolicyIntakeEmptyState /></div> : null}
    </div>
    <RegisterPagination pageRows={pageRows.length} filteredRows={filtered.length} safePage={safePage} totalPages={totalPages} pageSize={pageSize} onPrevious={() => setPage(Math.max(1, safePage - 1))} onNext={() => setPage(Math.min(totalPages, safePage + 1))} />
  </section>;
}
