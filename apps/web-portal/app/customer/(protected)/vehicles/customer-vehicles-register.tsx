 "use client";
import "../customer-register-motion.css";
import { CustomerSearchAutocomplete } from "@/components/customer-portal/customer-search-autocomplete";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Search, Plus, ChevronLeft, ChevronRight, List, LayoutGrid, CarFront, Bike, CalendarDays, ShieldCheck, ShieldAlert, Eye, MoreVertical } from "lucide-react";

import { getVehicleBrandLogo } from "@/lib/vehicle-brand-logo";
import { getInsurerLogo } from "@/lib/insurer-logo";
import { FittedVehicleArtwork } from "@/components/customer-portal/fitted-vehicle-artwork";

function MasterLogo({ src, alt, initials }: { src: string | null; alt: string; initials: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return <span aria-label={alt} className="customer-register-logo inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#EDF3FA] text-[9px] font-bold text-[#426083]">{initials}</span>;
  return <img src={src} alt={alt} title={alt} loading="lazy" onError={() => setFailed(true)} className="customer-register-logo h-8 w-8 shrink-0 rounded-md bg-white object-contain p-0.5" />;
}
export function ManufacturerMark({ make }: { make: string }) {
  return <MasterLogo key={make} src={getVehicleBrandLogo(make)} alt={`${make || "Unknown manufacturer"} logo`} initials={make ? make.slice(0,2).toUpperCase() : "—"} />;
}

export type VehicleItem = { id: string; number: string; make: string; model: string; type: string; year: string | number | null; imageUrl: string | null; chassis: string; engine: string; policy: string | null; insurerName: string | null; policies: { id: string; number: string; insurerName: string | null; status: "due" | "active" | "inactive" | "expired" }[]; status: "due" | "active" | "inactive" | "expired" };
export function CustomerVehiclesRegister({ accountId, items, initialQuery = "" }: { accountId: string; items: VehicleItem[]; initialQuery?: string }) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [statusFilter, setStatusFilter] = useState("all");
  const [view, setView] = useState<"grid" | "list">("grid");
  useEffect(() => {
    try { if (localStorage.getItem("insureit-vehicle-view") === "list") setView("list"); }
    catch { /* Use default grid if storage is unavailable. */ }
  }, []);
  const changeView = (next: "grid" | "list") => {
    setView(next); setPage(1);
    try { localStorage.setItem("insureit-vehicle-view", next); } catch { /* Optional persistence. */ }
  };
  const [page, setPage] = useState(1);
  const [menuVehicleId, setMenuVehicleId] = useState<string | null>(null);
  const tableRef = useRef<HTMLDivElement>(null);
  const footerRef = useRef<HTMLElement>(null);
  const [bodyBudget, setBodyBudget] = useState(360);
  useEffect(() => {
    const table = tableRef.current;
    const footer = footerRef.current;
    if (!table || !footer || view !== "list") return;
    const panel = table.parentElement;
    if (!panel) return;
    const measure = () => {
      const heading = table.querySelector("thead")?.getBoundingClientRect().height ?? 36;
      const panelStyle = getComputedStyle(panel);
      const content = panel.closest(".customer-viewport-content");
      const bottomPadding = content ? parseFloat(getComputedStyle(content).paddingBottom) || 0 : 0;
      const available = window.innerHeight - table.getBoundingClientRect().top - footer.getBoundingClientRect().height
        - (parseFloat(panelStyle.paddingBottom) || 0) - 12
        - bottomPadding - heading - 20;
      // Do not derive the budget from the expanded table or auto footer gap.
      setBodyBudget(Math.max(60, Math.floor(available)));
    };
    const observer = new ResizeObserver(measure);
    const header = panel.querySelector("header");
    if (header) observer.observe(header);
    observer.observe(footer);
    window.addEventListener("resize", measure);
    measure();
    return () => { observer.disconnect(); window.removeEventListener("resize", measure); };
  }, [view]);
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = items.filter(v => (statusFilter === "all" || (statusFilter === "insured" ? v.status === "active" || v.status === "due" : statusFilter === "uninsured" ? v.status === "inactive" || v.status === "expired" : v.status === statusFilter)) && (!q || [v.number, v.make, v.model, v.chassis, v.engine, v.type, ...v.policies.map(p => p.number), ...v.policies.map(p => p.insurerName ?? "")].some(x => x.toLowerCase().includes(q))));
    return filtered.sort((a,b) => a.number.localeCompare(b.number));
  }, [items, query, statusFilter]);
  const pages = useMemo(() => {
    const groups: { start: number; end: number }[] = [];
    let start = 0;
    let used = 0;
    rows.forEach((vehicle, index) => {
      // Each policy line occupies 44px; cell padding and border add 17px.
      const rowHeight = view === "grid" ? 1 : Math.max(1, vehicle.policies.length) * 44 + 17;
      if (index > start && used + rowHeight > (view === "grid" ? 12 : bodyBudget)) {
        groups.push({ start, end: index });
        start = index;
        used = 0;
      }
      used += rowHeight;
    });
    groups.push({ start, end: rows.length });
    return groups;
  }, [rows, bodyBudget, view]);
  const pageCount = pages.length;
  const currentPage = Math.min(page, pageCount);
  const range = pages[currentPage - 1]!;
  const visibleRows = rows.slice(range.start, range.end);
  useEffect(() => { setPage(p => Math.min(p, pageCount)); }, [pageCount]);
  const openVehicle = (id: string) => router.push(`/customer/vehicles/${encodeURIComponent(id)}?account=${encodeURIComponent(accountId)}`);
  return <div className="customer-register-motion customer-vehicles-page space-y-3">
    <section className="customer-register-panel rounded-2xl border border-[#DFE9F5] bg-white p-3 shadow-sm sm:p-4">
      <header className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="flex shrink-0 items-center gap-2 text-[17px] font-bold text-[#102B54]"><img src="/assets/customer-3d-icons/vehicle_register.png" alt="" aria-hidden="true" width={44} height={44} className="h-11 w-11 shrink-0 object-contain"/>Vehicle Register</h2>
        <label className="customer-register-control flex w-full min-w-0 items-center gap-2 rounded-lg border border-[#DCE7F5] bg-[#FAFCFF] px-3 py-2 sm:w-[250px] lg:w-[320px]">
          <Search className="h-4 w-4 shrink-0 text-[#7D95B7]" aria-hidden="true"/><span className="sr-only">Search vehicles</span>
          <CustomerSearchAutocomplete label="Search vehicles" value={query} onChange={value=>{setQuery(value);setPage(1);}} options={items.flatMap(v => [v.number, v.make, v.model, v.chassis, v.engine, ...v.policies.map(p => p.number), ...v.policies.map(p => p.insurerName || "")])} hints={["Search registration number…", "Search chassis number…", "Search engine number…", "Search make or model…", "Search policy number…"]} className="text-[13px] text-[#203650]"/>
        </label>
        <div className="ml-auto flex flex-wrap items-center gap-2">
        <select aria-label="Vehicle status filter" value={statusFilter} onChange={e=>{setStatusFilter(e.target.value);setPage(1);}} className="customer-register-control rounded-lg border border-[#DCE7F5] bg-white px-3 py-2 text-[13px] text-[#263F67]"><option value="all">All Status</option><option value="insured">Insured</option><option value="uninsured">Uninsured</option><option value="due">Due</option><option value="active">Active</option><option value="inactive">Inactive</option><option value="expired">Expired</option></select>
        <Link href={{ pathname: "/customer/add-vehicle", query: { account: accountId } }} className="customer-register-action inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#1769DC] px-3 py-2.5 text-[12px] font-semibold text-white transition hover:bg-[#1058BD]"><Plus className="h-4 w-4"/>Add Vehicle</Link>
          <div role="group" aria-label="Vehicle layout" className="ml-1 inline-flex items-center gap-1 rounded-xl border border-[#DCE5EF] bg-white p-1">
            <button type="button" aria-label="List view" aria-pressed={view === "list"} onClick={() => changeView("list")} className={`grid h-9 w-9 place-items-center rounded-lg ${view === "list" ? "bg-[#14253B] text-white" : "text-[#536983] hover:bg-[#F1F5FA]"}`}><List className="h-[18px] w-[18px]"/></button>
            <button type="button" aria-label="Grid view" aria-pressed={view === "grid"} onClick={() => changeView("grid")} className={`grid h-9 w-9 place-items-center rounded-lg ${view === "grid" ? "bg-[#14253B] text-white" : "text-[#536983] hover:bg-[#F1F5FA]"}`}><LayoutGrid className="h-[18px] w-[18px]"/></button>
          </div>
        </div>
      </header>
      {view === "grid" ? <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {visibleRows.length === 0 ? <p className="col-span-full rounded-xl border border-[#E2EAF5] p-8 text-center text-sm text-[#637B9B]">No matching vehicles. Try another search or filter.</p> :
        visibleRows.map(v => {
          const insured = v.status === "active" || v.status === "due";
          const twoWheeler = /^(TWP|TW|2W)/i.test(v.type);
          return <button type="button" key={v.id} aria-label={`View details for vehicle ${v.number}`} onClick={() => openVehicle(v.id)}
            className="group overflow-hidden rounded-xl border border-[#E3E8EF] bg-white text-left shadow-sm transition hover:border-[#BFCFE3] hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1769DC]">
            <div className="relative flex h-[190px] items-center justify-center overflow-hidden bg-[#F7F8FA] px-2 pb-2 pt-8 sm:h-[200px]">
              <span className={`absolute right-2 top-2 z-10 inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-bold ${insured ? "bg-[#E1F6E8] text-[#188148]" : "bg-[#FDE8E9] text-[#B72635]"}`}>
                {insured ? <ShieldCheck className="h-3 w-3"/> : <ShieldAlert className="h-3 w-3"/>}{insured ? "Insured" : "Not Insured"}
              </span>
              {v.imageUrl ? <FittedVehicleArtwork src={v.imageUrl} alt={`${v.make} ${v.model} vehicle`} className="h-full w-full object-contain transition-transform duration-200 group-hover:scale-[1.03]"/> :
                <span aria-label="Vehicle image unavailable" className="flex h-full items-center justify-center text-[#A8B4C2]">{twoWheeler ? <Bike className="h-20 w-20 stroke-[1.1]"/> : <CarFront className="h-20 w-20 stroke-[1.1]"/>}</span>}
            </div>
            <div className="flex min-h-[83px] items-end justify-between gap-2 px-3 py-3">
              <div className="min-w-0 self-start">
                <strong className="block text-[14px] font-bold text-[#15263E]">{v.number}</strong>
                <p className="mt-1 line-clamp-2 text-[12px] text-[#4D6075]">{[v.make, v.model].filter(Boolean).join(" ") || "Vehicle model unavailable"}</p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-2 text-[11px] text-[#45566E]">
                <span className="inline-flex items-center gap-1">{twoWheeler ? <Bike className="h-3.5 w-3.5"/> : <CarFront className="h-3.5 w-3.5"/>}{v.type || "—"}</span>
                <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5"/>{v.year || "—"}</span>
              </div>
            </div>
          </button>;
        })}
      </div> : (
      <div ref={tableRef} className="w-full overflow-x-auto rounded-xl border border-[#E2EAF5]">
        <table className="w-full min-w-[1250px] table-fixed border-collapse text-center">
          <colgroup><col className="w-[17%]" /><col className="w-[18%]" /><col className="w-[6%]" /><col className="w-[14%]" /><col className="w-[13%]" /><col className="w-[18%]" /><col className="w-[9%]" /><col className="w-[5%]" /></colgroup>
          <thead className="bg-[#F4F7FB] text-[11px] font-semibold uppercase tracking-wide text-[#7188A8]">
            <tr>
              {["Vehicle", "Make & Model", "Type", "Chassis No.", "Engine No.", "Policy No.", "Status", "Actions"].map(heading =>
                <th key={heading} scope="col" className="border-b border-[#E2EAF5] px-3 py-3">{heading}</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2EAF5]">
            {visibleRows.length===0 ? <tr><td colSpan={8} className="p-8 text-center text-sm text-[#637B9B]">No matching vehicles. Try another search or filter.</td></tr> : visibleRows.map(v => {
              return <tr key={v.id} role="link" tabIndex={0} aria-label={`View details for vehicle ${v.number}`}
                onClick={() => openVehicle(v.id)}
                onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); openVehicle(v.id); } }}
                className="customer-register-row cursor-pointer bg-white transition-colors hover:bg-[#F2F7FF] focus-visible:bg-[#EAF3FF] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#1769DC]">
                <td className="px-2 py-2"><div className="flex items-center gap-2 text-left">
                  <span className="flex h-10 w-14 shrink-0 items-center justify-center rounded-md bg-[#F5F7FA]">{v.imageUrl ? <img src={v.imageUrl} alt="" loading="lazy" className="h-10 w-14 object-contain"/> : /^(TWP|TW|2W)/i.test(v.type) ? <Bike className="h-7 w-7 text-[#93A3B5]"/> : <CarFront className="h-7 w-7 text-[#93A3B5]"/>}</span>
                  <strong className="whitespace-nowrap rounded-md bg-[#F0F2F5] px-2 py-1 text-[12px] text-[#152D4B]">{v.number}</strong>
                </div></td>
                <td className="px-2 py-2 text-left"><div className="flex items-center gap-2"><ManufacturerMark make={v.make}/><strong className="truncate text-[12px] text-[#142C56]" title={v.make + " " + v.model}>{[v.make,v.model].filter(Boolean).join(" ") || "—"}</strong></div></td>
                <td className="px-2 py-2"><span className="rounded-full bg-[#F0F2F6] px-2 py-1 text-[11px] font-semibold text-[#44566A]">{v.type || "—"}</span></td>
                <td className="px-2 py-2 text-[11px] text-[#45566E]">{v.chassis || "—"}</td>
                <td className="px-2 py-2 text-[11px] text-[#45566E]">{v.engine || "—"}</td>
                <td className="px-2 py-2 text-left text-[11px] text-[#45566E]">{v.policies.length ? v.policies.map(p => <div key={p.id} className="truncate py-1" title={p.number}>{p.number}</div>) : "No policies linked"}</td>
                <td className="px-2 py-2"><span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-1 text-[10px] font-semibold ${v.status === "active" || v.status === "due" ? "bg-[#E1F6E8] text-[#188148]" : "bg-[#FDE8E9] text-[#B72635]"}`}>{v.status === "active" || v.status === "due" ? <ShieldCheck className="h-3 w-3"/> : <ShieldAlert className="h-3 w-3"/>}{v.status === "active" || v.status === "due" ? "Insured" : "Not Insured"}</span></td>
                <td className="px-1 py-2"><div className="flex items-center justify-center gap-1"><span title="View details" className="rounded-md p-1 text-[#536983]"><Eye className="h-4 w-4"/></span><span className="relative" onClick={event => event.stopPropagation()} onKeyDown={event => event.stopPropagation()}>
                    <button type="button" aria-label={`Actions for ${v.number}`} aria-expanded={menuVehicleId === v.id} onClick={() => setMenuVehicleId(previous => previous === v.id ? null : v.id)} className="rounded-md p-1 text-[#536983] hover:bg-[#EDF3FA]"><MoreVertical className="h-4 w-4"/></button>
                    {menuVehicleId === v.id ? <span className="absolute right-0 top-full z-20 min-w-28 rounded-lg border border-[#DCE7F5] bg-white p-1 shadow-lg"><button type="button" onClick={() => { setMenuVehicleId(null); openVehicle(v.id); }} className="w-full rounded-md px-2 py-1 text-left text-xs text-[#203650] hover:bg-[#F2F7FF]">View details</button></span> : null}
                  </span></div></td>
              </tr>;
            })}
          </tbody>
        </table>
      </div>
      )}
      <footer ref={footerRef} className="mt-3 flex items-center justify-between gap-2"><p className="text-[10px] text-[#7790B0]">Showing {rows.length===0?0:range.start+1}–{range.end} of {rows.length} vehicles</p><div className="flex items-center gap-2"><button type="button" aria-label="Previous page" disabled={currentPage===1} onClick={()=>setPage(p=>Math.max(1,p-1))} className="customer-register-action grid h-7 w-7 place-items-center rounded-full border border-[#DCE7F5] text-[#176CE7] disabled:opacity-35"><ChevronLeft className="h-4 w-4"/></button><span className="grid h-7 min-w-7 place-items-center rounded-full bg-[#176CE7] px-1 text-[11px] font-bold text-white">{currentPage} / {pageCount}</span><button type="button" aria-label="Next page" disabled={currentPage===pageCount} onClick={()=>setPage(p=>Math.min(pageCount,p+1))} className="customer-register-action grid h-7 w-7 place-items-center rounded-full border border-[#DCE7F5] text-[#176CE7] disabled:opacity-35"><ChevronRight className="h-4 w-4"/></button></div></footer>
    </section>
  </div>;
}
