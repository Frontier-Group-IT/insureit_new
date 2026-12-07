"use client";
import { CustomerSearchAutocomplete } from "@/components/customer-portal/customer-search-autocomplete";

import { LayoutGrid, List, Search } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { createContext, useContext, useEffect, useState, useTransition, type ReactNode } from "react";

export function CustomerClaimsSearch({ initialQuery, accountId, suggestions }: { initialQuery: string; accountId: string; suggestions: string[] }) {
  const [query, setQuery] = useState(initialQuery);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const urlQuery = params.get("q") ?? "";
  useEffect(() => { setQuery(urlQuery); }, [urlQuery]);
  useEffect(() => {
    if (query === urlQuery) return;
    const timer = setTimeout(() => {
      const next = new URLSearchParams(params.toString());
      next.set("account", accountId);
      if (query.trim()) next.set("q", query.trim()); else next.delete("q");
      next.delete("filter");
      next.delete("page");
      startTransition(() => router.replace(`${pathname}?${next.toString()}`, { scroll: false }));
    }, 300);
    return () => clearTimeout(timer);
  }, [query, urlQuery, params, accountId, pathname, router]);
  return <label className="flex w-full min-w-0 flex-1 items-center gap-2 rounded-lg border sm:min-w-[220px] sm:max-w-[400px] border-[#D8E1EC] bg-white px-3 py-2.5 transition-[border-color,box-shadow] duration-200 focus-within:border-[#4E95E9] focus-within:shadow-[0_0_0_3px_rgba(75,145,233,.12)]">
    <Search className="h-4 w-4 shrink-0 text-[#71829A]" aria-hidden="true"/>
    <span className="sr-only">Search claims</span>
    <CustomerSearchAutocomplete value={query} onChange={setQuery} label="Search claims" options={suggestions} hints={["Search claim number…", "Search vehicle number…", "Search claim status…"]} className="text-[11px] text-[#263B59]"/>

  </label>;
}


type ClaimsView = "grid" | "list";
const ClaimsViewContext = createContext<{ view: ClaimsView; setView: (view: ClaimsView) => void } | null>(null);

export function CustomerClaimsViewPanel({ children, className }: { children: ReactNode; className: string }) {
  const [view, setView] = useState<ClaimsView>("grid");
  return (
    <ClaimsViewContext.Provider value={{ view, setView }}>
      <section className={className} data-claims-view={view}>{children}</section>
    </ClaimsViewContext.Provider>
  );
}

export function CustomerClaimsViewToggle() {
  const context = useContext(ClaimsViewContext);
  if (!context) return null;
  const { view, setView } = context;
  return (
    <div className="claims-view-toggle" role="group" aria-label="Claim record layout">
      <button type="button" aria-label="Grid view" title="Grid view" aria-pressed={view === "grid"} onClick={() => setView("grid")}><LayoutGrid size={17} aria-hidden="true" /></button>
      <button type="button" aria-label="List view" title="List view" aria-pressed={view === "list"} onClick={() => setView("list")}><List size={17} aria-hidden="true" /></button>
    </div>
  );
}
