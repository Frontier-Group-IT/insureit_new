"use client";

import { LayoutGrid, List } from "lucide-react";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

type PolicyView = "list" | "grid";
const storageKey = "insureit-policy-view";
const PolicyViewContext = createContext<{ view: PolicyView; changeView: (view: PolicyView) => void } | null>(null);

export function CustomerPolicyViewPanel({ children, className }: { children: ReactNode; className: string }) {
  const [view, setView] = useState<PolicyView>("list");
  useEffect(() => {
    try { if (localStorage.getItem(storageKey) === "grid") setView("grid"); } catch { /* Optional persistence. */ }
  }, []);
  function changeView(next: PolicyView) {
    setView(next);
    try { localStorage.setItem(storageKey, next); } catch { /* Optional persistence. */ }
  }
  return <PolicyViewContext.Provider value={{ view, changeView }}><section className={className}>{children}</section></PolicyViewContext.Provider>;
}

export function CustomerPolicyViewToggle() {
  const context = useContext(PolicyViewContext);
  if (!context) return null;
  const { view, changeView } = context;
  return <div role="group" aria-label="Policy layout" className="inline-flex h-10 shrink-0 items-center gap-1 rounded-xl border border-[#DCE5EF] bg-white p-1 dark:border-slate-600 dark:bg-slate-800">
    {([{ value: "list", label: "List view", Icon: List }, { value: "grid", label: "Grid view", Icon: LayoutGrid }] as const).map(({value,label,Icon}) =>
      <button key={value} type="button" title={label} aria-label={label} aria-pressed={view === value} onClick={() => changeView(value)} className={`grid h-8 w-8 place-items-center rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1769DC] ${view === value ? "bg-[#14253B] text-white dark:bg-blue-700" : "text-[#536983] hover:bg-[#F1F5FA] dark:text-slate-300 dark:hover:bg-slate-700"}`}><Icon aria-hidden="true" size={17}/></button>)}
  </div>;
}

export function CustomerPolicyViewContent({ list, grid }: { list: ReactNode; grid: ReactNode }) {
  const context = useContext(PolicyViewContext);
  return context?.view === "grid" ? grid : list;
}
