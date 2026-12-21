"use client";
import { RegisterEmptyState } from "@/components/shared/register-empty-state";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Search, ShieldCheck, X } from "lucide-react";
import { getInsurerLogo } from "@/lib/insurer-logo";
import { LifeHealthIssuedPolicyButton } from "@/components/life-health-issued-policy-button";
import motion from "./life-health-case-register-motion.module.css";

export type LifeHealthCaseRegisterRow = {
  id: string;
  readOnly?: boolean;
  caseNumber: string;
  businessLine: string;
  customerName: string;
  customerPhone: string;
  insurerName: string;
  productName: string;
  proposalNumber: string;
  sourcingDate: string;
  rmName: string;
  leadSource: string;
  remarks: string;
  premiumAmount: number;
  finalPolicyId: string | null;
  status: string;
};

function normalize(value: string | number | null | undefined) {
  return String(value ?? "").trim().toLowerCase();
}

export function LifeHealthCaseRegister({
  rows,
  emptyLabel,
  statusFilter,
  heading,
  actions,
}: {
  rows: LifeHealthCaseRegisterRow[];
  emptyLabel: string;
  statusFilter: "pending" | "rejected" | "issued" | "all";
  heading?: ReactNode;
  actions?: ReactNode;
}) {
  const [query, setQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;
  const normalizedQuery = normalize(query);

  const filteredRows = useMemo(() => {
    // Search all authorized cases regardless of the active status tab.
    if (!normalizedQuery) return rows.filter((row) => statusFilter === "all" || (statusFilter === "issued" ? Boolean(row.finalPolicyId) && row.status !== "rejected" : statusFilter === "rejected" ? row.status === "rejected" : !row.finalPolicyId && row.status !== "rejected"));
    return rows.filter((row) => {
      const status = row.status === "rejected" ? "rejected" : row.finalPolicyId ? "issued" : "awaiting policy";
      const searchable = [
        row.caseNumber,
        row.businessLine,
        row.customerName,
        row.customerPhone,
        row.insurerName,
        row.productName,
        row.proposalNumber,
        row.sourcingDate,
        row.rmName,
        row.leadSource,
        row.remarks,
        row.premiumAmount,
        Number(row.premiumAmount || 0).toLocaleString("en-IN"),
        status,
      ].map(normalize).join(" ");
      return searchable.includes(normalizedQuery);
    });
  }, [normalizedQuery, rows, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const paginatedRows = filteredRows.slice(startIndex, startIndex + pageSize);
  const showingStart = filteredRows.length ? startIndex + 1 : 0;
  const showingEnd = Math.min(startIndex + pageSize, filteredRows.length);

  useEffect(() => {
    setCurrentPage(1);
  }, [query, statusFilter, rows]);

  return (
    <section className="flex w-full min-w-0 min-h-[calc(100dvh-165px)] flex-1 flex-col overflow-hidden rounded-2xl border border-[#D9E2F0] bg-white shadow-sm sm:min-h-[calc(100dvh-205px)]">
      <div className="flex flex-wrap items-center gap-3 border-b border-[#E8EDF3] bg-white px-4 py-3 xl:gap-4">
        {heading}
        <div className="min-w-[220px] flex-[1_1_250px]">
          <div className="relative w-full">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search case no., customer, mobile, insurer, product, proposal no., RM, source..."
              aria-label="Search Life and Health case register"
              className="h-10 w-full rounded-xl border border-[#C9D6E6] bg-[#FBFCFE] pl-10 pr-10 text-[11px] font-medium text-[#17203A] outline-none transition placeholder:text-[#98A2B3] focus:border-[#315B9A] focus:bg-white focus:ring-2 focus:ring-[#315B9A]/10"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-md text-[#98A2B3] hover:bg-[#EEF3F8] hover:text-[#17365D]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>
          {query ? (
            <p className="mt-1.5 text-[9px] font-medium text-[#667085]">
              {filteredRows.length} of {rows.length} cases match “{query.trim()}” across all statuses
            </p>
          ) : null}
        </div>
        {actions ? <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">{actions}</div> : null}
      </div>

      <div className="min-w-0 flex-1 overflow-x-auto">
        <table className="w-full min-w-[1260px] table-fixed text-center text-[10px]">
          <thead className="border-b bg-[#F8FAFC] text-[8px] uppercase tracking-[.05em] text-[#64748B]">
            <tr>
              <th className="px-3 py-3 text-left">Case</th>
              <th className="px-3 py-3">Customer</th>
              <th className="px-3 py-3">Insurer / Product</th>
              <th className="px-3 py-3">Proposal</th>
              <th className="px-3 py-3">Sourcing</th>
              <th className="px-3 py-3">RM / Source</th>
              <th className="px-3 py-3 text-center">Premium</th>
              <th className="px-3 py-3">Status</th>
              <th className="px-3 py-3 text-center">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E8EDF3]">
            {paginatedRows.map((row) => (
              <tr key={row.id} className="hover:bg-[#FAFCFF]">
                <td className="px-3 py-3 text-left align-middle">
                  <p className="break-words [overflow-wrap:anywhere] font-bold text-[#17365D]">{row.caseNumber}</p>
                  <p className="mt-0.5 text-[8px] text-[#667085]">{row.businessLine}</p>
                </td>
                <td className="px-3 py-3">
                  <p className="font-semibold text-[#17203A]">{row.customerName}</p>
                  <p className="mt-0.5 text-[8px] text-[#667085]">{row.customerPhone || "—"}</p>
                </td>
                <td className="px-3 py-3">
                  <div title={row.insurerName} className="flex h-6 items-center justify-center" aria-label={"Insurer: " + row.insurerName}>{getInsurerLogo(row.insurerName) ? <img src={getInsurerLogo(row.insurerName)!} alt={row.insurerName + " logo"} className={`max-h-6 max-w-[52px] object-contain ${motion.insurerLogo}`} /> : <ShieldCheck aria-hidden="true" className="h-5 w-5 text-[#315B9A]" />}</div>
                  <p className="mt-0.5 max-w-[210px] truncate text-[8px] text-[#667085]">{row.productName}</p>
                </td>
                <td className="px-3 py-3 font-medium">{row.proposalNumber}</td>
                <td className="px-3 py-3">{row.sourcingDate}</td>
                <td className="px-3 py-3">
                  <p className="font-medium">{row.rmName || "—"}</p>
                  <p className="mt-0.5 max-w-[180px] truncate text-[8px] text-[#667085]">{row.leadSource || "—"}</p>
                </td>
                <td className="px-3 py-3 text-center font-semibold">₹{Number(row.premiumAmount || 0).toLocaleString("en-IN")}</td>
                <td className="whitespace-nowrap px-3 py-3">
                  <span data-register-status={row.status === "rejected" ? "red" : row.finalPolicyId ? "green" : "amber"} className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-1 text-[8px] font-bold ${motion.statusPill} ${row.status === "rejected" ? "bg-red-50 text-red-700" : row.finalPolicyId ? "bg-[#EAF7F2] text-[#18794E]" : "bg-[#FFF3CD] text-[#A96A00]"}`}>
                    <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-current motion-safe:animate-pulse motion-reduce:animate-none" />
                    {row.status === "rejected" ? "Rejected" : row.finalPolicyId ? "Issued" : "Awaiting policy"}
                  </span>
                </td>
                <td className="whitespace-nowrap px-3 py-3 text-center">
                  {row.finalPolicyId && row.status !== "rejected" ? (
                    row.readOnly ? <Link href={`/policies/${encodeURIComponent(row.finalPolicyId)}`} className="inline-flex rounded-lg border border-[#CAD7E7] px-2.5 py-1.5 font-bold text-[#315B9A]">View policy</Link> : <LifeHealthIssuedPolicyButton policyId={row.finalPolicyId} />
                  ) : (
                    <Link href={`/policies/life-health-cases/${row.id}`} className="inline-flex items-center justify-center whitespace-nowrap rounded-lg border border-[#CAD7E7] bg-white px-2.5 py-1.5 text-[8.5px] font-bold text-[#315B9A]">
                      {row.status === "rejected" ? "View Rejection" : row.readOnly ? "Open" : "Open / Issue"}
                    </Link>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {!filteredRows.length ? (
        <RegisterEmptyState title={query ? "No matching cases found" : emptyLabel} description={query ? "Try a case number, customer, mobile, insurer, product, proposal, RM, source or status." : "No cases are available for the selected status."} />
      ) : null}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-[#E5EAF2] bg-[#F8FAFC] px-4 py-3 text-[11px] text-[#718096] sm:px-5">
        <span aria-live="polite" className="tabular-nums">Showing {showingStart}-{showingEnd} of {filteredRows.length}</span>
        <nav aria-label="Case register pagination" className="flex items-center gap-3">
          <button type="button" onClick={() => setCurrentPage(page => Math.max(1, page - 1))} disabled={safePage <= 1} className="h-10 rounded-xl border border-[#D9E2F0] bg-white px-4 font-medium text-[#30465F] transition-colors hover:bg-[#EDF3FA] disabled:cursor-not-allowed disabled:text-[#B5BDC9] disabled:hover:bg-white">Previous</button>
          <span className="min-w-[54px] text-center font-medium tabular-nums text-[#52627A]">{safePage} / {totalPages}</span>
          <button type="button" onClick={() => setCurrentPage(page => Math.min(totalPages, page + 1))} disabled={safePage >= totalPages} className="h-10 rounded-xl border border-[#D9E2F0] bg-white px-4 font-medium text-[#30465F] transition-colors hover:bg-[#EDF3FA] disabled:cursor-not-allowed disabled:text-[#B5BDC9] disabled:hover:bg-white">Next</button>
        </nav>
      </div>
    </section>
  );
}
