import Link from "next/link";
import Image from "next/image";
import { CalendarDays, CarFront, Car, ClipboardCheck, Gauge, Hash, Eye, ArrowRight, ShieldCheck } from "lucide-react";
import { ManufacturerMark } from "../customer-vehicles-register";
import { FittedVehicleArtwork } from "@/components/customer-portal/fitted-vehicle-artwork";
import { loadCustomerHomeArtwork } from "@/lib/customer-home-vehicle-artwork";
import { getStaticInsurerLogo } from "@/lib/insurer-logo";
import { VehicleInsuranceHistoryRow } from "./vehicle-insurance-history-row";
import {
  CustomerAccountTabs,
  EmptyCustomerState,
} from "@/components/customer-portal/customer-phase1";
import {
  customerDisplayVehicleNo,
  customerPolicyTone,
  formatCustomerDate,
  loadCustomerVehicleDetail,
  resolveCustomerWebScope,
} from "@/lib/customer-web-data";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function CustomerVehicleDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ account?: string }>;
}) {
  const { id } = await params;
  const query: { account?: string } = searchParams ? await searchParams : {};
  const { account, accounts } = await resolveCustomerWebScope(query.account);
  const { vehicle, policies } = await loadCustomerVehicleDetail(account.id, id);
  // Use the same account-authorized, model-specific artwork mapping as the vehicle register.
  // No artwork is manufactured for an unknown model.
  const artworkById = await loadCustomerHomeArtwork([vehicle]);
  const vehicleImage = artworkById[vehicle.id] ?? null;
  const vehicleNo = customerDisplayVehicleNo(vehicle);
  const sections = [
    {
      title: "Ownership",
      image: "/assets/customer-3d-icons/vehicle_register.png",
      fields: [{ label: "Registration date", value: formatCustomerDate(vehicle.registration_date), icon: CalendarDays }],
    },
    {
      title: "Specification",
      image: "/assets/customer-3d-icons/brand_new_vehicle.png",
      fields: [
        { label: "Vehicle class", value: vehicle.vehicle_type || "—", icon: CarFront },
        { label: "Chassis number", value: vehicle.chassis_no || "—", icon: Hash },
        { label: "Engine number", value: vehicle.engine_no || "—", icon: Gauge },
      ],
    },
    {
      title: "Compliance & Permit",
      image: "/assets/customer-3d-icons/e_challan.png",
      fields: [
        { label: "Fitness expiry", value: formatCustomerDate(vehicle.fitness_expiry_date), icon: CalendarDays },
        { label: "PUC expiry", value: formatCustomerDate(vehicle.puc_expiry_date), icon: CalendarDays },
        { label: "Road tax expiry", value: formatCustomerDate(vehicle.road_tax_expiry_date), icon: CalendarDays },
        { label: "National permit expiry", value: formatCustomerDate(vehicle.national_permit_expiry_date), icon: CalendarDays },
        { label: "Local permit expiry", value: formatCustomerDate(vehicle.local_permit_expiry_date), icon: CalendarDays },
      ],
    },
  ];

  const identity = [
    { label: "Registration", value: vehicleNo, Icon: ClipboardCheck },
    { label: "Manufacturer", value: vehicle.make || "—", Icon: CarFront },
    { label: "Model", value: vehicle.model || "—", Icon: Car },
    { label: "Manufacturing year", value: vehicle.year?.toString() || "—", Icon: CalendarDays },
  ];

  return (
    <div className="space-y-3">
      <CustomerAccountTabs accounts={accounts} selectedId={account.id} pathname="/customer/vehicles" />

      <header className="relative isolate w-full overflow-hidden rounded-2xl border border-[#D4E4FC] bg-[linear-gradient(125deg,#EFF5FF_0%,#DCEBFF_58%,#C9E0FC_100%)] text-[#142D51] shadow-[0_8px_22px_rgba(36,89,151,.07)]">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -left-[12%] top-[30%] h-[65%] w-[90%] -rotate-[12deg] rounded-[100%] bg-white/35" />
          <div className="absolute -right-[15%] -top-[55%] h-[110%] w-[70%] rotate-[18deg] rounded-[100%] bg-[#B5D6FC]/40" />
          <div className="absolute -bottom-[65%] right-[-5%] h-[95%] w-[90%] rounded-[100%] bg-[#EFF9FF]/55" />
        </div>
        <div className="relative z-10 flex items-center gap-3 px-4 pt-4 sm:px-6 sm:pt-5">
          <span className="flex h-12 w-14 shrink-0 items-center justify-center rounded-xl border border-white/75 bg-white/85 shadow-sm">
            <ManufacturerMark make={vehicle.make??""}/>
          </span>
          <div>
            <h1 className="text-[19px] font-extrabold leading-tight text-[#112E53] sm:text-[22px]">Vehicle Details</h1>
            <p className="mt-1 text-[11px] font-medium text-[#526988]">Complete information for your vehicle</p>
          </div>
        </div>
        <div className="relative z-10 flex h-[235px] w-full items-center justify-center px-4 py-2 sm:h-[315px] sm:px-8 lg:h-[390px]">
          {vehicleImage ? (
            <FittedVehicleArtwork src={vehicleImage} alt={[vehicle.make, vehicle.model].filter(Boolean).join(" ") || "Vehicle"} className="h-full w-full object-contain drop-shadow-[0_18px_14px_rgba(24,55,91,.16)]" />
          ) : (
            <div className="flex flex-col items-center gap-2 text-[#5B80AF]" role="img" aria-label="Vehicle image unavailable">
              <CarFront aria-hidden="true" className="h-24 w-24 sm:h-36 sm:w-36" strokeWidth={1.2}/>
              <span className="text-xs font-medium">Vehicle image unavailable</span>
            </div>
          )}
        </div>
        <dl className="relative z-10 grid grid-cols-2 gap-2 px-3 pb-3 sm:grid-cols-4 sm:gap-3 sm:px-6 sm:pb-5">
          {identity.map(({ label, value, Icon }) => (
            <div key={label} className="flex min-w-0 items-center justify-center gap-2 rounded-xl border border-white/85 bg-white/75 px-2.5 py-3 text-center shadow-[0_2px_7px_rgba(40,84,138,.06)] backdrop-blur-sm">
              <Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-[#175DAD]"/>
              <div className="min-w-0">
                <dt className="sr-only">{label}</dt>
                <dd className="break-words text-[11px] font-extrabold text-[#153459] sm:text-[12px]">{value}</dd>
              </div>
            </div>
          ))}
        </dl>
      </header>

      <div className="grid items-stretch gap-3 lg:grid-cols-3">
        {sections.map(section => (
          <details key={section.title} open className="group min-w-0 overflow-hidden rounded-xl border border-[#DEE8F5] bg-white p-3 shadow-[0_3px_12px_rgba(18,47,88,.05)]">
            <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg bg-[#EAF1FA] px-2.5 py-2 text-[#17365F] marker:hidden [&::-webkit-details-marker]:hidden">
              <Image src={section.image} alt="" width={35} height={35} className="h-9 w-9 shrink-0 object-contain"/>
              <h2 className="min-w-0 flex-1 text-[13px] font-bold">{section.title}</h2>
              <span aria-hidden="true" className="text-[17px] font-semibold group-open:rotate-180">⌄</span>
            </summary>
            <dl className="space-y-2 pt-2">
              {section.fields.map(({ label, value, icon: Icon }) => (
                <div key={label} className="flex min-w-0 items-center gap-2.5 rounded-lg bg-[#F2F5FA] px-3 py-2.5">
                  <Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-[#496583]"/>
                  <div className="min-w-0 flex-1">
                    <dt className="text-[10px] font-medium text-[#657992]">{label}</dt>
                    <dd className="mt-0.5 break-words text-[11px] font-bold text-[#17365F]">{value}</dd>
                  </div>
                </div>
              ))}
            </dl>
          </details>
        ))}
      </div>

      <section className="overflow-hidden rounded-xl border border-[#DBE5F1] bg-white p-2.5 shadow-[0_3px_12px_rgba(18,47,88,0.04)] sm:p-3">
        <div className="flex flex-wrap items-center gap-2 rounded-lg bg-[#EAF1FA] px-2.5 py-2">
          <Image src="/assets/customer-3d-icons/policy_related.png" alt="" width={40} height={40} className="h-10 w-10 shrink-0 object-contain" />
          <h2 className="flex-1 text-[13px] font-bold text-[#17365F]">Insurance History</h2>
          <Link
            href={{ pathname: "/customer/policies", query: { account: account.id, q: vehicleNo } }}
            className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg bg-[#1769DC] px-3 py-2 text-[11px] font-bold text-white transition-colors hover:bg-[#1256B9] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1769DC]"
            aria-label={`View policies for ${vehicleNo}`}
          >
            <Eye aria-hidden="true" className="h-4 w-4"/>View Policy<ArrowRight aria-hidden="true" className="h-3.5 w-3.5"/>
          </Link>
        </div>
        <div className="px-2 pb-1 pt-2.5">
          {policies.length ? <div className="overflow-x-auto"><table className="w-full min-w-[600px] text-left text-[11px] text-[#244264]">
            <thead className="bg-[#EAF1FA] text-[10px] font-semibold text-[#385B82]"><tr>
              {["Policy No.", "Insurer", "Valid Until", "Source", "Status"].map(label => <th key={label} className="px-3 py-2.5">{label}</th>)}
            </tr></thead>
            <tbody className="divide-y divide-[#E5EDF6]">{policies.map(policy => {
              const status = customerPolicyTone(policy.end_date);
              return <VehicleInsuranceHistoryRow
                key={policy.source + ":" + policy.id}
                href={`/customer/policies/${encodeURIComponent(policy.id)}?${new URLSearchParams({account: account.id, source: policy.source}).toString()}`}
                policyNo={policy.policy_no || "—"}
                insurerName={policy.insurer_name || policy.policy_type || "Unknown insurer"}
                insurerLogo={getStaticInsurerLogo(policy.insurer_name)}
                validUntil={formatCustomerDate(policy.end_date)}
                source={policy.source}
                status={status.tone}
              />;
            })}</tbody>
          </table></div> : <EmptyCustomerState title="No policies for this vehicle" body="Insurance policies linked to this vehicle will appear here."/>}
        </div>
      </section>
    </div>
  );
}
