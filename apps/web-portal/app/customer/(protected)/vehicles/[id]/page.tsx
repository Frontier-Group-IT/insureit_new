import Link from "next/link";
import Image from "next/image";
import { CalendarDays, CarFront, Car, ClipboardCheck, Gauge, Hash, Eye, X } from "lucide-react";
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
  // The existing customer loader returns the current policy per vehicle.
  const currentPolicy = policies[0];
  const policyHref = (policy: (typeof policies)[number]) =>
    `/customer/policies/${encodeURIComponent(policy.id)}?${new URLSearchParams({ account: account.id, source: policy.source }).toString()}`;
  const sections = [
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
    { label: "Registration date", value: formatCustomerDate(vehicle.registration_date), Icon: CalendarDays },
  ];

  return (
    <div className="customer-vehicle-detail space-y-2">
      <CustomerAccountTabs accounts={accounts} selectedId={account.id} pathname="/customer/vehicles" />

      <header className="relative isolate w-full overflow-hidden rounded-2xl border border-[#D4E4FC] bg-[linear-gradient(125deg,#EFF5FF_0%,#DCEBFF_58%,#C9E0FC_100%)] text-[#142D51] shadow-[0_8px_22px_rgba(36,89,151,.07)]">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -left-[12%] top-[30%] h-[65%] w-[90%] -rotate-[12deg] rounded-[100%] bg-white/35" />
          <div className="absolute -right-[15%] -top-[55%] h-[110%] w-[70%] rotate-[18deg] rounded-[100%] bg-[#B5D6FC]/40" />
          <div className="absolute -bottom-[65%] right-[-5%] h-[95%] w-[90%] rounded-[100%] bg-[#EFF9FF]/55" />
        </div>
        <Link
          href={{ pathname: "/customer/vehicles", query: { account: account.id } }}
          aria-label="Close vehicle details and return to Vehicle Register"
          title="Back to Vehicle Register"
          className="customer-vehicle-close absolute right-3 top-3 z-20 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#C5D7EF] bg-white text-[#17365F] shadow-sm transition-colors hover:bg-[#EFF5FF] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1769DC] sm:right-4"
        >
          <X aria-hidden="true" className="h-5 w-5"/>
        </Link>
        <div className="relative z-10 flex items-center gap-2.5 px-3 pt-3 pr-14 sm:px-4 sm:pt-3 sm:pr-16">
          <span className="flex h-10 w-12 shrink-0 items-center justify-center rounded-xl border border-white/75 bg-white/85 shadow-sm">
            <ManufacturerMark make={vehicle.make??""}/>
          </span>
          <div>
            <h1 className="text-[19px] font-extrabold leading-tight text-[#112E53] sm:text-[22px]">Vehicle Details</h1>
            <p className="mt-1 text-[11px] font-medium text-[#526988]">Complete information for your vehicle</p>
          </div>
        </div>
        <div className="relative z-10 grid min-w-0 items-center gap-2 px-3 pb-3 pt-2 sm:px-4 lg:grid-cols-[minmax(0,45fr)_minmax(0,55fr)]">
        <div className="customer-vehicle-artwork flex h-[180px] min-w-0 w-full items-center justify-center rounded-xl bg-white px-2 py-1 sm:h-[230px] lg:h-[230px]">
          {vehicleImage ? (
            <FittedVehicleArtwork src={vehicleImage} alt={[vehicle.make, vehicle.model].filter(Boolean).join(" ") || "Vehicle"} className="h-full w-full object-contain drop-shadow-[0_18px_14px_rgba(24,55,91,.16)]" />
          ) : (
            <div className="flex flex-col items-center gap-2 text-[#5B80AF]" role="img" aria-label="Vehicle image unavailable">
              <CarFront aria-hidden="true" className="h-20 w-20 sm:h-28 sm:w-28" strokeWidth={1.2}/>
              <span className="text-xs font-medium">Vehicle image unavailable</span>
            </div>
          )}
        </div>
        <dl className="grid min-w-0 grid-cols-1 gap-1.5">
          {identity.map(({ label, value, Icon }) => (
            <div key={label} className="grid min-w-0 grid-cols-[auto_minmax(0,2fr)_minmax(0,3fr)] items-center gap-2 rounded-lg border border-white/85 bg-white/75 px-2.5 py-2 shadow-[0_2px_7px_rgba(40,84,138,.06)] backdrop-blur-sm">
              <Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-[#175DAD]"/>
              <dt className="min-w-0 break-words text-[11px] font-medium leading-tight text-[#526988]">{label}</dt>
              <dd className="min-w-0 break-words text-right text-[12px] font-extrabold leading-tight text-[#153459]">{value}</dd>
            </div>
          ))}
        </dl>
        </div>
      </header>

      <div className="grid items-stretch gap-2 lg:grid-cols-[minmax(0,35fr)_minmax(0,65fr)]">
        {sections.map(section => (
          <section key={section.title} aria-label={section.title} className="flex min-w-0 flex-col rounded-xl border border-[#DEE8F5] bg-white p-2 shadow-[0_3px_12px_rgba(18,47,88,.05)]">
            <div className="flex shrink-0 items-center gap-2 rounded-lg bg-[#EAF1FA] px-2 py-1 text-[#17365F]">
              <Image src={section.image} alt="" width={28} height={28} className="h-7 w-7 shrink-0 object-contain"/>
              <h2 className="min-w-0 flex-1 text-[13px] font-bold">{section.title}</h2>
            </div>
            <dl className={section.title === "Specification" ? "grid flex-1 auto-rows-fr divide-y divide-[#E5EDF6] pt-1" : "grid flex-1 grid-cols-2 auto-rows-fr gap-1 pt-1 sm:grid-cols-3"}>
              {section.fields.map(({ label, value, icon: Icon }) => (
                <div key={label} className={section.title === "Specification" ? "flex min-w-0 items-center gap-2 px-2 py-1.5" : "flex min-w-0 items-center gap-1.5 rounded-md bg-[#F2F5FA] px-2 py-1"}>
                  <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[#496583]"/>
                  <div className={section.title === "Specification" ? "flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-2" : "min-w-0 flex-1"}>
                    <dt className="text-[10px] font-medium leading-tight text-[#657992]">{label}</dt>
                    <dd className="min-w-0 break-all text-[11px] font-bold leading-tight text-[#17365F]">{value}</dd>
                  </div>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>

      <section className="overflow-hidden rounded-xl border border-[#DBE5F1] bg-white p-2 shadow-[0_3px_12px_rgba(18,47,88,0.04)]">
        <div className="flex flex-wrap items-center gap-2 rounded-lg bg-[#EAF1FA] px-2 py-1">
          <Image src="/assets/customer-3d-icons/policy_related.png" alt="" width={28} height={28} className="h-7 w-7 shrink-0 object-contain" />
          <h2 className="flex-1 text-[13px] font-bold text-[#17365F]">Insurance History</h2>
          {currentPolicy ? <Link
            href={policyHref(currentPolicy)}
            className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg bg-[#1769DC] px-3 py-2 text-[11px] font-bold text-white transition-colors hover:bg-[#1256B9] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1769DC]"
            aria-label={`View policy ${currentPolicy.policy_no || vehicleNo}`}
          >
            <Eye aria-hidden="true" className="h-4 w-4"/>View Policy
          </Link> : null}
        </div>
        <div className="px-1 pb-1 pt-1.5">
          {policies.length ? <div className="overflow-x-auto"><table className="w-full min-w-[600px] text-left text-[11px] text-[#244264]">
            <thead className="bg-[#EAF1FA] text-[10px] font-semibold text-[#385B82]"><tr>
              {["Policy No.", "Insurer", "Valid Until", "Source", "Status"].map(label => <th key={label} className="px-3 py-2.5">{label}</th>)}
            </tr></thead>
            <tbody className="divide-y divide-[#E5EDF6]">{policies.map(policy => {
              const status = customerPolicyTone(policy.end_date);
              return <VehicleInsuranceHistoryRow
                key={policy.source + ":" + policy.id}
                href={policyHref(policy)}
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
