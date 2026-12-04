"use client";

import Link from "next/link";
import { ReportDateRangePicker } from "@/components/reports/report-date-range-picker";
import { useReportsNavigationPending } from "@/components/reports/reports-navigation-pending";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, CalendarDays, ChevronDown, Download, Check } from "lucide-react";

export type OverviewPeriod = "mtd" | "last_month" | "last_6_months" | "custom";
import { REPORT_BUSINESS_OPTIONS, parseReportBusinessSelection, serializeReportBusinessSelection, selectOverviewBusiness, type ReportBusinessKey } from "@/lib/reports/business-selection";
export type OverviewBusiness = ReportBusinessKey | "all";
export type OverviewTrendPeriod = "mtd" | "last_month" | "last_6_months" | "1_year";
export type OverviewMix = "insurer" | "rm" | "source";

type Props = {
  activePeriod: OverviewPeriod;
  activeBusiness: string;
  activeTrend: OverviewTrendPeriod;
  activeMix: OverviewMix;
  fromDate: string;
  toDate: string;
  today: string;
  exportHref: string;
};

const PERIOD_OPTIONS: Array<{ value: OverviewPeriod; label: string }> = [
  { value: "mtd", label: "MTD" },
  { value: "last_month", label: "Last Month" },
  { value: "last_6_months", label: "Last 6 Months" },
  { value: "custom", label: "Custom" },
];

const BUSINESS_OPTIONS: Array<{ value: OverviewBusiness; label: string }> = [
  { value: "all", label: "All Business" },
  { value: "motor", label: "Motor" },
  { value: "non_motor", label: "Non Motor" },
  { value: "life", label: "Life" },
  { value: "health", label: "Health" },
];

export function ReportsOverviewToolbar({ activePeriod, activeBusiness, activeTrend, activeMix, fromDate, toDate, exportHref }: Props) {
  const router = useRouter();
  const { beginReportNavigation } = useReportsNavigationPending();
  const dropdownRef = useRef<HTMLDivElement>(null);
  const businessRef = useRef<HTMLDivElement>(null);
  const [periodOpen, setPeriodOpen] = useState(false);
  const [businessOpen, setBusinessOpen] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [selection, setSelection] = useState(() => parseReportBusinessSelection(activeBusiness));
  const selectionRef = useRef(selection);
  const requestedBusiness = useRef<string | null>(null);
  useEffect(() => {
    if (requestedBusiness.current !== null && requestedBusiness.current !== activeBusiness) return;
    requestedBusiness.current = null;
    const next = parseReportBusinessSelection(activeBusiness);
    selectionRef.current = next;
    setSelection(next);
  }, [activeBusiness]);
  useEffect(() => {
    const syncHistory = () => {
      requestedBusiness.current = null;
      const next = parseReportBusinessSelection(new URLSearchParams(window.location.search).get("business") ?? undefined);
      selectionRef.current = next;
      setSelection(next);
    };
    window.addEventListener("popstate", syncHistory);
    return () => window.removeEventListener("popstate", syncHistory);
  }, []);
  const selectionKey = serializeReportBusinessSelection(selection);
  const businessLabel = selectionKey === "all" ? "All Business" : selection.length === 0 ? "No Business" : REPORT_BUSINESS_OPTIONS.filter(option => selection.includes(option.key)).map(option => option.label).join(", ");

  const activeLabel = useMemo(() => {
    if (activePeriod !== "custom") return PERIOD_OPTIONS.find((item) => item.value === activePeriod)?.label ?? "MTD";
    return "Custom";
  }, [activePeriod]);

  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      if (periodOpen && dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) setPeriodOpen(false);
      if (businessOpen && businessRef.current && !businessRef.current.contains(event.target as Node)) setBusinessOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setPeriodOpen(false);
        setBusinessOpen(false);
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [periodOpen, businessOpen]);

  function baseParams() {
    const params = new URLSearchParams();
    const selected = serializeReportBusinessSelection(selectionRef.current);
    if (selected !== "all") params.set("business", selected);
    if (activeTrend !== "last_6_months") params.set("trend", activeTrend);
    if (activeMix !== "insurer") params.set("mix", activeMix);
    return params;
  }

  function pushReport(href: string) {
    if (!beginReportNavigation(href)) return;
    router.push(href);
  }

  function applyPeriod(period: OverviewPeriod) {
    setPeriodOpen(false);
    const params = baseParams();
    params.set("period", period);
    if (period === "custom") {
      setCustomOpen(true);
      params.set("from", fromDate);
      params.set("to", toDate);
    } else {
      setCustomOpen(false);
    }
    pushReport(`/reports?${params.toString()}`);
  }

  function applyBusiness(business: OverviewBusiness) {
    const next = selectOverviewBusiness(selectionRef.current, business);
    const nextKey = serializeReportBusinessSelection(next);
    if (nextKey === serializeReportBusinessSelection(selectionRef.current)) return;
    selectionRef.current = next;
    setSelection(next);
    requestedBusiness.current = nextKey;
    setCustomOpen(false);
    const params = new URLSearchParams();
    params.set("period", activePeriod);
    if (activePeriod === "custom") {
      params.set("from", fromDate);
      params.set("to", toDate);
    }
    if (nextKey !== "all") params.set("business", nextKey);
    if (activeTrend !== "last_6_months") params.set("trend", activeTrend);
    if (activeMix !== "insurer") params.set("mix", activeMix);
    pushReport(`/reports?${params.toString()}`);
  }

  return (
    <div className="ov-toolbar">
      <div ref={dropdownRef} className="relative">
        <button type="button" className="ov-control" aria-haspopup="menu" aria-expanded={periodOpen} onClick={() => setPeriodOpen((open) => !open)}>
          <CalendarDays className="h-3.5 w-3.5" />
          <span>{activeLabel}</span>
          <ChevronDown className="h-3 w-3" />
        </button>
        {periodOpen ? (
          <div role="menu" className="absolute right-0 top-[calc(100%+6px)] z-50 min-w-[155px] overflow-hidden rounded-lg border border-[#d8e0eb] bg-white p-1.5 shadow-[0_14px_35px_rgba(25,45,78,0.16)]">
            {PERIOD_OPTIONS.map((option) => (
              <button key={option.value} type="button" role="menuitem" onClick={() => applyPeriod(option.value)} className={`flex w-full items-center rounded-md px-3 py-2 text-left text-[11px] font-semibold transition hover:bg-[#f1f5fb] ${option.value === activePeriod ? "bg-[#f7f8fa] text-[#344862]" : "text-[#344862]"}`}>
                {option.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {activePeriod === "custom" || customOpen ? (
        <ReportDateRangePicker
          from={fromDate}
          to={toDate}
          open={customOpen}
          onOpenChange={setCustomOpen}
          buttonClassName="ov-control min-w-[190px] justify-between text-left"
          onRangeComplete={(customFrom, customTo) => {
            const params = baseParams();
            params.set("period", "custom");
            params.set("from", customFrom);
            params.set("to", customTo);
            setCustomOpen(false);
            pushReport(`/reports?${params.toString()}`);
          }}
        />
      ) : null}

      <div ref={businessRef} className="relative">
        <button type="button" className="ov-control" aria-haspopup="menu" aria-expanded={businessOpen} onClick={() => setBusinessOpen((open) => !open)}>
          <Building2 className="h-3.5 w-3.5" />
          <span className="max-w-[220px] truncate" title={businessLabel}>{businessLabel}</span>
          <ChevronDown className="h-3 w-3" />
        </button>
        {businessOpen ? (
          <div role="menu" className="absolute right-0 top-[calc(100%+6px)] z-50 min-w-[160px] overflow-hidden rounded-lg border border-[#d8e0eb] bg-white p-1.5 shadow-[0_14px_35px_rgba(25,45,78,0.16)]">
            {BUSINESS_OPTIONS.map((option) => {
              const checked = option.value === "all" ? selectionKey === "all" : selectionKey !== "all" && selection.includes(option.value);
              return (
                <button key={option.value} type="button" role="menuitemcheckbox" aria-checked={checked} onClick={() => applyBusiness(option.value)} className={`flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-[11px] font-semibold transition hover:bg-[#f1f5fb] ${checked ? "bg-[#e7f0fc] text-[#145b9e]" : "text-[#344862]"}`}>
                  {option.label}
                  <span className={`grid h-4 w-4 shrink-0 place-items-center rounded border ${checked ? "border-[#145b9e] bg-[#145b9e] text-white" : "border-[#cbd5e1]"}`}>{checked ? <Check className="h-3 w-3" /> : null}</span>
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      <Link prefetch={false} href={exportHref} className="ov-control ov-control--primary">
        <Download className="h-3.5 w-3.5" />
        <span>Export</span>
      </Link>
    </div>
  );
}
