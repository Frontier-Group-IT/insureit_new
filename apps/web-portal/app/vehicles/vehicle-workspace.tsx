"use client";

import { formatIndianDate } from "@/lib/indian-date";
import type { InsuranceSummary } from "@/lib/vehicle-register-insurance";
import { useFullscreenPageSize } from "@/lib/use-fullscreen-page-size";

import Image from "next/image";
import { OperationsVehicleArtwork } from "@/components/operations-vehicle-artwork";
import { OperationsArtworkCell } from "@/components/operations-artwork-cell";
import Link from "next/link";
import { CarFront, FileText, Plus, ShieldAlert, Wrench } from "lucide-react";
import { useMemo, useState } from "react";
import { displayVehicleRegistrationNumber } from "@/lib/vehicle-registration";
import { getVehicleBrandLogo } from "@/lib/vehicle-brand-logo";
import {
  BrokerRegisterShell,
  BrokerRegisterToolbar,
  RegisterEmpty,
  RegisterPagination,
  RegisterSelect,
  RegisterStatusPill,
  RegisterViewTabs
} from "@/components/broker-register";

type VehicleRow = {
  id: string;
  customer_id: string;
  vehicle_no: string;
  vehicle_type: string;
  make: string | null;
  model: string | null;
  permit_no: string | null;
  chassis_no: string | null;
  engine_no: string | null;
  registration_status: string | null;
  customers: { company_name: string | null; contact_name: string } | null;
  policies: { count: number }[];
  claims: { count: number }[];
  insurance: InsuranceSummary;
  hasOpenClaim: boolean;
};

type ViewKey = "all" | "registered" | "pending" | "uninsured" | "claims";
const NORMAL_PAGE_SIZE = 10;

export function VehicleWorkspace({ rows }: { rows: VehicleRow[] }) {
  const [query, setQuery] = useState("");
  const [view, setView] = useState<ViewKey>("all");
  const [type, setType] = useState("all");
  const pageSize = useFullscreenPageSize(NORMAL_PAGE_SIZE);
  const [page, setPage] = useState(1);

  const stats = useMemo(() => {
    const pending = rows.filter(isRegistrationPending).length;
    const uninsured = rows.filter((row) => row.insurance.status === "Uninsured").length;
    const claims = rows.reduce((total, row) => total + claimCount(row), 0);
    return { pending, uninsured, claims, registered: rows.length - pending };
  }, [rows]);

  const types = useMemo(() => Array.from(new Set(rows.map((row) => row.vehicle_type).filter(Boolean))).sort(), [rows]);
  const filtered = useMemo(() => rows.filter((row) => {
    const haystack = [row.vehicle_no, row.vehicle_type, row.make, row.model, row.permit_no, row.chassis_no, row.engine_no, row.registration_status, row.customers?.company_name, row.customers?.contact_name].filter(Boolean).join(" ").toLowerCase();
    const matchesType = type === "all" || row.vehicle_type === type;
    const matchesView =
      view === "all" ||
      (view === "registered" && !isRegistrationPending(row)) ||
      (view === "pending" && isRegistrationPending(row)) ||
      (view === "uninsured" && row.insurance.status === "Uninsured") ||
      (view === "claims" && claimCount(row) > 0);
    return matchesType && matchesView && (!query.trim() || haystack.includes(query.trim().toLowerCase()));
  }), [query, rows, type, view]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  function changeView(next: string) {
    setView(next as ViewKey);
    setPage(1);
  }

  return (
    <BrokerRegisterShell
      eyebrow="Fleet register"
      title="Vehicle Portfolio"
      description="Track registration status, customer linkage, coverage gaps and claim exposure across the fleet."
      icon={<CarFront className="h-5 w-5" />}
      metrics={[
        { label: "Vehicles", value: rows.length, hint: "Accessible fleet", tone: "navy" },
        { label: "Registered", value: stats.registered, hint: "RC available", tone: "green" },
        { label: "RC pending", value: stats.pending, hint: "New vehicles", tone: stats.pending ? "amber" : "slate" },
        { label: "Uninsured", value: stats.uninsured, hint: "No current coverage recorded", tone: stats.uninsured ? "red" : "slate" }
      ]}
    >
      <BrokerRegisterToolbar
        query={query}
        onQueryChange={(value) => { setQuery(value); setPage(1); }}
        searchPlaceholder="Search registration, chassis, engine, customer, permit, make or model"
        activeViewLabel={`${filtered.length} in current view`}
        action={<Link prefetch={false} href="/vehicles/new" className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#17365D] px-3 text-[11px] font-bold text-white shadow-[0_10px_24px_rgba(23,54,93,.22)]"><Plus className="h-4 w-4" />Add Vehicle</Link>}
      >
        <RegisterViewTabs
          value={view}
          onChange={changeView}
          options={[
            { value: "all", label: "All", count: rows.length },
            { value: "registered", label: "Registered", count: stats.registered },
            { value: "pending", label: "RC pending", count: stats.pending },
            { value: "uninsured", label: "Uninsured", count: stats.uninsured },
            { value: "claims", label: "Claims", count: rows.filter((row) => claimCount(row) > 0).length }
          ]}
        />
        <RegisterSelect value={type} onChange={(value) => { setType(value); setPage(1); }} label="Vehicle type">
          <option value="all">All vehicle types</option>
          {types.map((item) => <option key={item} value={item}>{item}</option>)}
        </RegisterSelect>
      </BrokerRegisterToolbar>

      <div className="mobile-card-list p-3 md:hidden">
        {pageRows.map((vehicle) => <VehicleMobileCard key={vehicle.id} vehicle={vehicle} />)}
        {!pageRows.length ? <RegisterEmpty title="No matching vehicles" description="Adjust the search, vehicle type or saved view." /> : null}
      </div>

      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[820px] table-fixed text-left text-[11px] text-[#252944]">
          <thead className="sticky top-0 z-10 border-b border-[#E2E8F0] bg-[#F8FAFC] text-[9px] font-bold uppercase tracking-[0.06em] text-[#64748B]">
            <tr>
              <th className="w-[16%] py-2 pl-[62px] pr-3 text-left">Vehicle</th>
              <th className="w-[16%] px-2.5 py-2 text-left">Customer</th>
              <th className="w-[26%] py-2 pl-[82px] pr-2.5 text-left">Make / model</th>
              <th className="w-[10%] px-2.5 py-2 text-left">Registration</th>
              <th className="w-[11%] px-1.5 py-2 text-left lg:px-2.5">Insurance Status</th>
              <th className="w-[10%] px-1.5 py-2 text-left lg:px-2.5">Insurance Valid Until</th>
              <th className="w-[11%] px-1.5 lg:px-2.5 py-2 text-left">Next action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EEF2F6]">
            {pageRows.map((vehicle) => (
              <tr key={vehicle.id} className="h-12 transition hover:bg-[#FAFCFF]">
                <td className="px-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-9 w-10 shrink-0 items-center justify-center overflow-visible bg-transparent p-0">
                      {getVehicleBrandLogo(vehicle.make) ? (
                        <Image
                          src={getVehicleBrandLogo(vehicle.make)!}
                          alt={vehicle.make ? `${vehicle.make} logo` : "Vehicle manufacturer"}
                          width={26}
                          height={24}
                          className="max-h-[22px] max-w-[26px] w-auto object-contain"
                        />
                      ) : (
                        <CarFront className="h-4.5 w-4.5 text-[#6F8197]" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <Link prefetch={false} href={`/vehicles/${vehicle.id}/edit`} className="block truncate font-mono text-[12px] font-bold text-[#0F172A] hover:text-[#17365D]">{displayVehicleRegistrationNumber(vehicle)}</Link>
                      <p className="truncate text-[9px] leading-4 text-[#64748B]">{vehicle.vehicle_type || "Type not set"}</p>
                    </div>
                  </div>
                </td>
                <td className="px-2.5"><p className="truncate font-semibold text-[#334155]">{vehicle.customers?.contact_name ?? "-"}</p></td>
                <td className="px-2.5"><OperationsArtworkCell artwork={<OperationsVehicleArtwork id={vehicle.id} type={vehicle.vehicle_type} categoryPlaceholder/>}><p className="min-w-0 truncate font-semibold" title={[vehicle.make, vehicle.model].filter(Boolean).join(" ")}>{[vehicle.make, vehicle.model].filter(Boolean).join(" ") || "-"}</p></OperationsArtworkCell></td>
                <td className="px-2.5"><RegistrationPill vehicle={vehicle} /></td>
                <td className="px-1.5 lg:px-2.5"><InsurancePill insurance={vehicle.insurance} /></td>
                <td className="px-1.5 whitespace-nowrap tabular-nums lg:px-2.5" title={vehicle.insurance.detail}>{insuranceDate(vehicle.insurance.validUntil)}</td>
                <td className="px-1.5 lg:px-2.5"><NextAction vehicle={vehicle} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {!pageRows.length ? <RegisterEmpty title="No matching vehicles" description="Adjust the search, vehicle type or saved view." /> : null}
      </div>

      <RegisterPagination pageRows={pageRows.length} filteredRows={filtered.length} safePage={safePage} totalPages={totalPages} pageSize={pageSize} onPrevious={() => setPage((p) => Math.max(1, p - 1))} onNext={() => setPage((p) => Math.min(totalPages, p + 1))} />
    </BrokerRegisterShell>
  );
}

function VehicleMobileCard({ vehicle }: { vehicle: VehicleRow }) {
  return (
    <article className="mobile-record-card">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-9 w-10 shrink-0 items-center justify-center overflow-visible bg-transparent p-0">
            {getVehicleBrandLogo(vehicle.make) ? (
              <Image
                src={getVehicleBrandLogo(vehicle.make)!}
                alt={vehicle.make ? `${vehicle.make} logo` : "Vehicle manufacturer"}
                width={26}
                height={24}
                className="max-h-[22px] max-w-[26px] w-auto object-contain"
              />
            ) : (
              <CarFront className="h-4.5 w-4.5 text-[#6F8197]" />
            )}
          </span>
          <div className="min-w-0">
            <Link prefetch={false} href={`/vehicles/${vehicle.id}/edit`} className="block truncate font-mono text-[15px] font-extrabold text-[#12203B]">{displayVehicleRegistrationNumber(vehicle)}</Link>
            <OperationsArtworkCell className="mt-0.5" artwork={<OperationsVehicleArtwork id={vehicle.id} type={vehicle.vehicle_type} categoryPlaceholder/>}><p className="min-w-0 truncate text-[12px] text-[#66748A]">{[vehicle.make, vehicle.model].filter(Boolean).join(" ") || vehicle.vehicle_type}</p></OperationsArtworkCell>
          </div>
        </div>
        <RegistrationPill vehicle={vehicle} />
      </div>
      <div className="mt-3 grid gap-2 text-[12px] text-[#53627A]">
        <span className="rounded-xl bg-[#F7F9FC] px-3 py-2 font-semibold">{vehicle.customers?.contact_name ?? "Customer not linked"}</span>
        <div className="flex items-center justify-between gap-2 rounded-xl bg-[#F7F9FC] px-3 py-2"><InsurancePill insurance={vehicle.insurance} /><span className="tabular-nums">Valid until: {insuranceDate(vehicle.insurance.validUntil)}</span></div>
        <NextAction vehicle={vehicle} />
        <div className="grid grid-cols-3 gap-2">
          <span className="rounded-xl bg-[#F7F9FC] px-3 py-2 text-center font-semibold">{policyCount(vehicle)} policies</span>
          <span className="rounded-xl bg-[#F7F9FC] px-3 py-2 text-center font-semibold">{claimCount(vehicle)} claims</span>
          <span className="rounded-xl bg-[#F7F9FC] px-3 py-2 text-center font-semibold truncate">{vehicle.permit_no ?? "No permit"}</span>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Link prefetch={false} href={`/vehicles/${vehicle.id}/edit`} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#111A35] px-3 text-[12px] font-bold text-white">Open vehicle</Link>
        <Link prefetch={false} href={policyHandoffHref(vehicle)} className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#BFD3F7] bg-[#F0F6FF] px-3 text-[12px] font-bold text-[#174EA6]">Add policy</Link>
      </div>
    </article>
  );
}

function RegistrationPill({ vehicle }: { vehicle: VehicleRow }) {
  if (isRegistrationPending(vehicle)) return <RegisterStatusPill tone="amber">RC pending</RegisterStatusPill>;
  return <RegisterStatusPill tone="green">Registered</RegisterStatusPill>;
}

function insuranceDate(value: string | null) {
  const formatted = formatIndianDate(value);
  return formatted ? formatted.slice(0, 6) + formatted.slice(-2) : "—";
}
function InsurancePill({ insurance }: { insurance: InsuranceSummary }) {
  const tone = insurance.status === "Insured" ? "green" : insurance.status === "Due Soon" ? "amber" : insurance.status === "Expired" ? "red" : "slate";
  return <span title={insurance.detail}><RegisterStatusPill tone={tone}>{insurance.status}</RegisterStatusPill></span>;
}
function NextAction({ vehicle }: { vehicle: VehicleRow }) {
  if (vehicle.hasOpenClaim) return <Link prefetch={false} href={`/claims?q=${encodeURIComponent(vehicle.vehicle_no)}`} data-vehicle-next-action="blue" className="inline-flex items-center gap-1 font-bold text-[#174EA6] hover:underline"><ShieldAlert className="h-3.5 w-3.5 shrink-0" />View Claim</Link>;
  if (isRegistrationPending(vehicle)) return <span data-vehicle-next-action="amber" className="inline-flex items-center gap-1 font-bold text-amber-700"><ShieldAlert className="h-3.5 w-3.5" />Update RC</span>;
  if (vehicle.insurance.status === "Expired" || vehicle.insurance.status === "Due Soon") return <Link prefetch={false} href={policyHandoffHref(vehicle)} data-vehicle-next-action="amber" className="inline-flex items-center gap-1 font-bold text-amber-700 hover:underline"><FileText className="h-3.5 w-3.5 shrink-0" />Renew Policy</Link>;
  if (vehicle.insurance.status === "Uninsured") return <Link prefetch={false} href={policyHandoffHref(vehicle)} data-vehicle-next-action="blue" className="inline-flex items-center gap-1 font-bold text-[#174EA6] hover:underline"><FileText className="h-3.5 w-3.5" />Add policy</Link>;
  return <span data-vehicle-next-action="green" className="inline-flex items-center gap-1 font-semibold text-emerald-700"><Wrench className="h-3.5 w-3.5" />Maintained</span>;
}

function policyHandoffHref(vehicle: VehicleRow) {
  return `/policies/new?customer_id=${encodeURIComponent(vehicle.customer_id)}&vehicle_id=${encodeURIComponent(vehicle.id)}`;
}
function isRegistrationPending(vehicle: VehicleRow) {
  const vehicleNo = vehicle.vehicle_no.toUpperCase();
  return vehicle.registration_status === "registration_pending" || vehicleNo.startsWith("NEW-") || vehicleNo.startsWith("PENDING-");
}
function policyCount(row: VehicleRow) { return row.policies?.[0]?.count ?? 0; }
function claimCount(row: VehicleRow) { return row.claims?.[0]?.count ?? 0; }
