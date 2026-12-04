"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

import { workspaceBusinessKey } from "@/lib/reports/business-selection";

const PRIMARY = [
  { href: "/reports", label: "Overview", match: (p: string) => p === "/reports" },
  { href: "/reports/business", label: "Business", match: (p: string) => p.startsWith("/reports/business") },
  { href: "/reports/renewals", label: "Portfolio", match: (p: string) => p.startsWith("/reports/renewals") },
  { href: "/reports/operations", label: "Operations", match: (p: string) => p.startsWith("/reports/operations") },
];

export function ReportWorkspaceNavigation() {
  const pathname = usePathname() || "/reports";
  const searchParams = useSearchParams();
  const business = workspaceBusinessKey(searchParams.get("businessSelection") ?? searchParams.get("business") ?? undefined);

  // Daily Report is a separate page, not one of the four Reporting Workspace tabs.
  if (pathname === "/reports/daily" || pathname.startsWith("/reports/daily/")) return null;

  return (
    <nav className="reports-reference-tabs" aria-label="Report workspaces">
        {PRIMARY.map((item) => {
          const active = item.match(pathname);
          return (
            <Link
              key={item.href}
              prefetch={false}
              href={business === "all" ? item.href : `${item.href}?business=${encodeURIComponent(business)}`}
              className={`reports-reference-tab ${active ? "reports-reference-tab--active" : ""}`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
  );
}
