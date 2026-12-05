import { CustomerHomeInsights } from "@/components/customer-portal/customer-experience";
import { FittedVehicleArtwork } from "@/components/customer-portal/fitted-vehicle-artwork";

import Link from "next/link";
import "./customer-home-attention.css";
import { getStaticInsurerLogo } from "@/lib/insurer-logo";
import { Bell, CarFront, ClipboardList, ShieldCheck, FileText } from "lucide-react";
import { CustomerAccountTabs } from "@/components/customer-portal/customer-phase1";
import { loadCustomerHomeArtwork } from "@/lib/customer-home-vehicle-artwork";
import { ManufacturerMark } from "../vehicles/customer-vehicles-register";
import { customerPolicyTone, loadCustomerWebPolicies, loadCustomerWebVehicles, resolveCustomerWebScope } from "@/lib/customer-web-data";
import { loadCustomerRenewals, loadCustomerClaimListContext } from "@/lib/customer-web-phase2-data";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function CustomerHomePage({ searchParams }: { searchParams?: Promise<{ account?: string }> }) {
  const params = searchParams ? await searchParams : {};
  const { account, accounts } = await resolveCustomerWebScope(params.account);
  const [vehicles, policies, claimContext, renewals] = await Promise.all([
    loadCustomerWebVehicles(account.id),
    loadCustomerWebPolicies(account.id),
    loadCustomerClaimListContext(account.id),
    loadCustomerRenewals(account.id),
  ]);
  const artwork = await loadCustomerHomeArtwork(vehicles.slice(0, 3));
  const { claims } = claimContext;
  const currentPolicies = policies.filter((policy) => customerPolicyTone(policy.end_date).tone !== "expired");
  const coveredIds = new Set(currentPolicies.map((policy) => policy.vehicle_id).filter(Boolean));
  const uncoveredVehicles = vehicles.filter((vehicle) => !coveredIds.has(vehicle.id));
  const duePolicies = policies.filter((policy) => customerPolicyTone(policy.end_date).tone === "due");
  const attentionCount = uncoveredVehicles.length + duePolicies.length;
  const accountQuery = { account: account.id };
  const latestPolicies = policies.slice(0, 4);
  const latestClaims = claims.slice(0, 4);
  const panel="customer-home-panel rounded-2xl border border-[#E0EDF3] bg-white p-4 shadow-[0_5px_16px_rgba(23,65,92,.08)]";
  const heading="flex items-center gap-2 text-[19px] font-bold text-[#09183F]";
  const view="flex items-center gap-1 text-sm font-semibold text-[#0077C8]";
  const badge=(good:boolean)=>"inline-flex rounded-full px-2 py-1 text-[11px] font-semibold "+(good?"bg-[#D0F5EB] text-[#007D68]":"bg-[#FFF0E9] text-[#A43C22]");
  return (
    <div data-customer-home className="space-y-4 pb-6 text-[#09183F]">
      <CustomerAccountTabs accounts={accounts} selectedId={account.id} pathname="/customer/home" />
      <section data-experience-widget="welcome" className="customer-motion-home-hero relative isolate overflow-hidden rounded-[22px] border border-[#D9EDF3] bg-[#E3F7FA] bg-cover bg-center bg-no-repeat p-5 shadow-[0_5px_16px_rgba(23,65,92,.08)] sm:p-7 min-h-[142px]" style={{backgroundImage:"url(/assets/customerdash.jpeg)"}}>
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-r from-white/90 via-white/55 to-transparent"/>
        <h1 className="text-[clamp(24px,2.5vw,34px)] font-bold leading-tight tracking-tight">Good morning, {account.contact_name?.split(" ")[0] || "Customer"}!</h1>
        <p className="mt-1 text-sm text-[#526783] sm:text-base">Manage your vehicles, policies and claims — all in one place.</p>
      </section>
      <section data-experience-widget="quick" aria-label="Quick actions" className="customer-home-quick flex flex-col gap-3 rounded-2xl border border-[#D9EDF3] bg-white/85 px-4 py-2 shadow-[0_5px_16px_rgba(23,65,92,.08)] lg:flex-row lg:items-center">
          <h2 className="shrink-0 text-sm font-bold lg:border-r lg:border-[#E0EDF3] lg:pr-5 lg:py-4">Quick Actions</h2>
          <nav aria-label="Customer quick actions" className="grid flex-1 grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
            {[
              {title:"Renewal",href:"/customer/renewals",art:"renewals.png",tone:"#FFF4E4",count:renewals.total_pending},
              {title:"Start New Claim",href:"/customer/start-claim",art:"claims.png",tone:"#E6F7EE"},
              {title:"Exchange",href:"/customer/exchange",art:"vehicle_exchange.png",tone:"#EAF0FD"},
              {title:"Get Quote",href:"/customer/insurance-quote",art:"insurance_quote.png",tone:"#EAF0FD"},
              {title:"Pay Challan",href:"/customer/e-challan",art:"e_challan.png",tone:"#E5F7FC"},
              {title:"My Vehicles",href:"/customer/vehicles",art:"my_vehicles.png",tone:"#EAF0FD"},
              {title:"Support",href:"/customer/support",art:"help_and_support.png",tone:"#E6F7EE"},
            ].map(({title,href,art,tone,count})=><Link key={href} href={href === "/customer/start-claim" ? { pathname: "/customer/start-claim", query: accountQuery } : { pathname: href, query: accountQuery }} aria-label={count ? `${title}: ${count} pending renewals` : title} className="customer-home-quick-link customer-home-art-action flex min-w-0 flex-col items-center justify-center gap-1.5 rounded-2xl border border-[#E0E7F0] bg-[#F6FAFC] px-1 py-2 text-center hover:border-[#B3CFEB] hover:bg-[#EAF3FF] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0077C8]">
              <span className="customer-home-action-art relative grid h-12 w-12 shrink-0 place-items-center rounded-2xl" style={{backgroundColor:tone}}>
                <img src={`/assets/customer-3d-icons/${art}`} alt="" width={44} height={44} className="h-11 w-11 object-contain" />
                {typeof count === "number" && count > 0 ? <span aria-hidden="true" className="customer-home-renewal-count absolute -right-2 -top-1 z-10 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#D93648] px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white">{count}</span> : null}
              </span>
              <span className="text-xs font-bold leading-tight">{title}</span>
            </Link>)}
          </nav>
      </section>
      <div className="grid items-stretch gap-4 xl:grid-cols-[minmax(0,7fr)_minmax(0,3fr)]">
        <div className="flex min-w-0 flex-col">
          <section className={panel+" flex-1"}>
            <div className="mb-3 flex items-center justify-between gap-2"><h2 className={heading}><CarFront className="h-6 w-6 text-[#009B9C]"/>My Vehicles</h2><Link href={{pathname:"/customer/vehicles",query:accountQuery}} className={view}>View All</Link></div>
            {vehicles.length===0
              ? <p className="text-sm text-[#526783]">No vehicles found.</p>
              : <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {vehicles.slice(0,3).map(vehicle => (
                    <Link
                      key={vehicle.id}
                      href={{ pathname:`/customer/vehicles/${vehicle.id}`, query:accountQuery }}
                      aria-label={`View ${vehicle.make||""} ${vehicle.model||"vehicle"} ${vehicle.vehicle_no||"details"}; ${coveredIds.has(vehicle.id)?"Insured":"Not insured"}`}
                      className="customer-home-vehicle-card customer-motion-vehicle-card group flex min-w-0 flex-col rounded-xl border border-[#E0EDF3] bg-white p-2.5 shadow-sm transition-colors hover:border-[#B3CFEB] hover:bg-[#F8FBFF] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0077C8]"
                    >
                      <span className="customer-home-vehicle-art customer-motion-vehicle-art relative flex h-[130px] w-full min-w-0 items-center justify-center overflow-hidden rounded-lg bg-[#FBFCFE] sm:h-[140px]">
                        <FittedVehicleArtwork src={artwork[vehicle.id] ?? `/api/customer/vehicle-image?account=${encodeURIComponent(account.id)}&vehicle=${encodeURIComponent(vehicle.id)}`} recoverySrc={`/api/customer/vehicle-image?account=${encodeURIComponent(account.id)}&vehicle=${encodeURIComponent(vehicle.id)}`} eager fallback={<ManufacturerMark make={vehicle.make??""}/>} alt={vehicle.model||"Vehicle"} className="h-full w-full min-h-0 min-w-0 object-contain" />
                        <span className={`absolute right-2 top-2 z-10 inline-flex items-center rounded-full px-2 py-1 text-[10px] font-bold shadow-sm ${coveredIds.has(vehicle.id)?"bg-[#DDF9EA] text-[#087541]":"bg-[#FFF0E9] text-[#A43C22]"}`}>
                          {coveredIds.has(vehicle.id)?"✓ Insured":"Not insured"}
                        </span>
                      </span>
                      <span className="customer-home-vehicle-details mt-2 block min-w-0 px-1">
                        <strong className="block truncate text-[12px] font-bold text-[#102449]" title={[vehicle.make,vehicle.model].filter(Boolean).join(" ")}>{[vehicle.make,vehicle.model].filter(Boolean).join(" ")||"Vehicle details"}</strong>
                        <span className="mt-1 block truncate text-[12px] font-semibold text-[#2168BB]">{vehicle.vehicle_no || (vehicle.chassis_no?`New-${vehicle.chassis_no}`:"Unregistered")}</span>
                      </span>
                    </Link>
                  ))}
                </div>}
          </section>
        </div>
        <section className={panel+" flex flex-col customer-home-attention"+(attentionCount>0?" customer-home-attention-active":"")}>
          <div className="mb-2 flex items-center justify-between gap-2"><h2 className="flex items-center gap-2 text-sm font-bold"><Bell aria-hidden="true" className={"h-5 w-5 shrink-0 "+(attentionCount>0?"customer-home-attention-bell":"text-[#009B9C]")}/>Needs Your Attention</h2><Link href={{pathname:"/customer/vehicles",query:accountQuery}} aria-label="View vehicles needing attention" className={"shrink-0 rounded-full px-2 py-1 text-xs font-semibold "+(attentionCount>0?"bg-[#FFEDC7] text-[#85520F]":"bg-white text-[#0077C8]")}>{attentionCount} items</Link></div>
          {attentionCount===0?<p className="rounded-lg bg-white p-2 text-xs text-[#007D68]">No urgent insurance actions.</p>:<div className="space-y-1.5">
            {uncoveredVehicles.slice(0, 3).map(vehicle=><Link key={vehicle.id} href={{pathname:`/customer/vehicles/${vehicle.id}`,query:accountQuery}} className="customer-home-alert-row flex items-center gap-2 rounded-lg border border-[#F3E1BD] bg-white px-2 py-1.5 hover:bg-[#FFF8E9]"><span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#B7791F]"/><span className="min-w-0 flex-1 break-words text-xs"><strong>{vehicle.vehicle_no||(vehicle.chassis_no?`New-${vehicle.chassis_no}`:"Unregistered vehicle")}</strong> — <span className="text-[#526783]">No active insurance cover</span></span></Link>)}
            {duePolicies.slice(0, 2).map(policy=><Link key={policy.id} href={{pathname:`/customer/policies/${policy.id}`,query:{...accountQuery,source:policy.source}}} className="customer-home-alert-row flex items-center gap-2 rounded-lg border border-[#F3E1BD] bg-white px-2 py-1.5 hover:bg-[#FFF8E9]"><span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#B7791F]"/><span className="min-w-0 flex-1 break-words text-xs"><strong>{policy.policy_no||"Renewal due"}</strong> — <span className="text-[#526783]">Policy renewal due</span></span></Link>)}
          </div>}
        </section>
      </div>
      <div className="customer-home-summary-grid grid items-stretch gap-4 lg:grid-cols-3">
        <section data-experience-widget="policies" className={panel+" min-w-0"}>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className={heading}><ShieldCheck className="h-6 w-6 text-[#3158C6]"/>My Policies</h2>
            <Link href={{pathname:"/customer/policies",query:accountQuery}} className={view}>View All</Link>
          </div>
          <div className="space-y-1.5">
            {latestPolicies.slice(0,3).map(policy=>{
              const tone=customerPolicyTone(policy.end_date).tone;
              const logo=getStaticInsurerLogo(policy.insurer_name);
              return <Link key={policy.id} href={{pathname:`/customer/policies/${policy.id}`,query:{...accountQuery,source:policy.source}}} className="customer-home-list-row flex min-w-0 items-center gap-2 rounded-xl bg-[#F6F8FD] p-2.5 transition-colors hover:bg-[#EAF1FD] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0077C8]">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-white" title={policy.insurer_name||"Insurer unavailable"}>
                  {logo?<img src={logo} alt={policy.insurer_name||"Insurer"} className="h-9 w-9 object-contain"/>:<ShieldCheck role="img" aria-label={policy.insurer_name||"Insurer unavailable"} className="h-6 w-6 text-[#3158C6]"/>}
                </span>
                <span className="min-w-0 flex-1">
                  <strong className="block truncate text-[12px]">{policy.policy_no||"—"}</strong>
                  <span className="block truncate text-[11px] text-[#526783]">Vehicle: {policy.vehicle_no||"—"}</span>
                </span>
                <span className={badge(tone!=="expired"&&tone!=="due")}>{tone}</span>
              </Link>;
            })}
            {latestPolicies.length===0&&<p className="text-sm text-[#526783]">No policies found.</p>}
          </div>
        </section>
        <section data-experience-widget="claims" className={panel+" flex min-w-0 flex-col"}>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className={heading}><ShieldCheck className="h-6 w-6 text-[#5552CA]"/>My Claims</h2>
            <Link href={{pathname:"/customer/claims",query:accountQuery}} className={view}>View All</Link>
          </div>
          {latestClaims.length===0
            ? <div className="customer-home-claim-empty flex min-h-[190px] flex-1 flex-col items-center justify-center gap-2 rounded-xl bg-white p-4 text-center">
                <span className="relative grid h-20 w-28 place-items-center"><ClipboardList className="h-16 w-16 text-[#9286DB]" strokeWidth={1.4}/><ShieldCheck className="absolute bottom-0 right-3 h-9 w-9 rounded-lg bg-[#DFD7FF] p-1 text-[#6658D9]"/></span>
                <strong className="text-sm">No claims found.</strong>
                <p className="max-w-[240px] text-[11px] leading-4 text-[#716B93]">When you raise a claim, it will appear here with live updates.</p>
              </div>
            : <div className="space-y-1.5">
                {latestClaims.slice(0,3).map(claim=><Link key={claim.id} href={{pathname:`/customer/claims/${claim.id}`,query:accountQuery}} className="customer-home-list-row flex min-w-0 items-center gap-2 rounded-xl bg-[#F6F8FD] p-2.5 transition-colors hover:bg-[#EAF1FD]"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-white">{claim.vehicle_make?.trim() ? <ManufacturerMark make={claim.vehicle_make.trim()}/> : <ClipboardList role="img" aria-label="Vehicle manufacturer unavailable" className="h-6 w-6 text-[#5552CA]"/>}</span><span className="min-w-0 flex-1"><strong className="block truncate text-xs">{claim.claim_no||claim.id.slice(0,8)}</strong><span className="block truncate text-[11px] text-[#526783]">{claim.vehicle_no||"—"} · {claim.accident_at?new Date(claim.accident_at).toLocaleDateString("en-IN",{day:"2-digit",month:"2-digit",year:"numeric"}):"—"}</span></span><span className="shrink-0 rounded-full bg-[#E5E3FF] px-2 py-1 text-[10px]">{claim.current_status||"Submitted"}</span></Link>)}
              </div>}
        </section>
        <section data-experience-widget="quote" className="relative isolate flex min-h-[265px] min-w-0 flex-col overflow-hidden rounded-2xl bg-gradient-to-br from-[#09318D] via-[#0758CB] to-[#04BED1] p-5 text-white shadow-[0_5px_16px_rgba(23,65,92,.12)]">
          <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-[65%] bg-[url('/assets/insurancequote.jpeg')] bg-cover bg-right bg-no-repeat opacity-75 [mask-image:linear-gradient(to_right,transparent,black_45%)]"/>
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-16 -right-20 h-48 w-48 rounded-full bg-[#00DAE1]/25 blur-xl"/>
          <div className="relative z-10 flex h-full max-w-[77%] flex-col items-start">
            <div className="flex items-center gap-2 text-sm font-bold"><FileText className="h-5 w-5"/>Insurance Quote</div>
            <h2 className="mt-3 text-[clamp(19px,2vw,25px)] font-bold leading-tight">Get the right cover for your vehicle</h2>
            <p className="mt-2 max-w-[230px] text-xs text-[#DFEEFF]">Compare and buy a policy that fits your needs.</p>
            <Link href={{pathname:"/customer/insurance-quote",query:accountQuery}} className="mt-auto inline-flex min-h-10 items-center justify-center rounded-lg bg-white px-4 py-2 text-xs font-bold text-[#0849A8] hover:bg-[#EAF5FF] focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">Get a Quote</Link>
          </div>
        </section>
      </div>
      <CustomerHomeInsights covered={vehicles.length-uncoveredVehicles.length} total={vehicles.length} renewals={duePolicies.map(p=>({date:p.end_date,source:p.source}))} premiumTotal={policies.filter(p=>p.premium_amount!==null).reduce((sum,p)=>sum+(p.premium_amount ?? 0),0)} premiumCount={policies.filter(p=>p.premium_amount!==null).length} />
    </div>
  );
}
