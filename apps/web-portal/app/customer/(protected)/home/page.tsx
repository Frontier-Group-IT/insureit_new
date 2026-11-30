import { CustomerHomePreferences, CustomerHomeInsights } from "@/components/customer-portal/customer-experience";
import { FittedVehicleArtwork } from "@/components/customer-portal/fitted-vehicle-artwork";

import Link from "next/link";
import "./customer-home-attention.css";
import { getStaticInsurerLogo } from "@/lib/insurer-logo";
import { Bell, CarFront, ClipboardList, ShieldPlus, ShieldCheck, FileText, ArrowLeftRight, CalendarDays, Headset, ChevronRight } from "lucide-react";
import { CustomerAccountTabs } from "@/components/customer-portal/customer-phase1";
import { loadCustomerHomeArtwork } from "@/lib/customer-home-vehicle-artwork";
import { ManufacturerMark } from "../vehicles/customer-vehicles-register";
import { customerPolicyTone, loadCustomerWebPolicies, loadCustomerWebVehicles, resolveCustomerWebScope } from "@/lib/customer-web-data";
import { loadCustomerClaimListContext } from "@/lib/customer-web-phase2-data";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function CustomerHomePage({ searchParams }: { searchParams?: Promise<{ account?: string }> }) {
  const params = searchParams ? await searchParams : {};
  const { account, accounts } = await resolveCustomerWebScope(params.account);
  const [vehicles, policies, claimContext] = await Promise.all([
    loadCustomerWebVehicles(account.id),
    loadCustomerWebPolicies(account.id),
    loadCustomerClaimListContext(account.id),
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
  const panel="rounded-2xl border border-[#E0EDF3] bg-white p-4 shadow-[0_5px_16px_rgba(23,65,92,.08)]";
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
      <section data-experience-widget="quick" aria-label="Quick actions" className="flex flex-col gap-3 rounded-2xl border border-[#D9EDF3] bg-white/85 px-4 py-2 shadow-[0_5px_16px_rgba(23,65,92,.08)] lg:flex-row lg:items-center">
          <h2 className="shrink-0 text-sm font-bold lg:border-r lg:border-[#E0EDF3] lg:pr-5 lg:py-4">Quick Actions</h2>
          <nav aria-label="Customer quick actions" className="grid flex-1 grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {[
              {title:"Renew Policies",href:"/customer/renewals",Icon:CalendarDays},
              {title:"Start New Claim",href:"/customer/start-claim",Icon:ShieldPlus},
              {title:"Get a Quote",href:"/customer/insurance-quote",Icon:FileText},
              {title:"My Vehicles",href:"/customer/vehicles",Icon:CarFront},
              {title:"Vehicle Exchange",href:"/customer/exchange",Icon:ArrowLeftRight},
              {title:"Support",href:"/customer/support",Icon:Headset},
            ].map(({title,href,Icon})=><Link key={href} href={href === "/customer/start-claim" ? { pathname: "/customer/start-claim", query: accountQuery } : { pathname: href, query: accountQuery }} className="flex min-w-0 flex-col items-center justify-center gap-2 rounded-xl px-1 py-1 text-center hover:bg-[#E5F6FA] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0077C8]"><span className="grid h-9 w-12 place-items-center rounded-xl bg-[#D0F5EB]"><Icon className="h-6 w-6 text-[#008F9C]" strokeWidth={1.8}/></span><span className="text-xs font-semibold">{title}</span></Link>)}
          </nav>
      </section>
      <div className="grid items-stretch gap-4 xl:grid-cols-[minmax(0,7fr)_minmax(0,3fr)]">
        <div className="flex min-w-0 flex-col">
          <section className={panel+" flex-1"}>
            <div className="mb-3 flex items-center justify-between gap-2"><h2 className={heading}><CarFront className="h-6 w-6 text-[#009B9C]"/>My Vehicles</h2><Link href={{pathname:"/customer/vehicles",query:accountQuery}} className={view}>View All <ChevronRight size={16}/></Link></div>
            {vehicles.length===0?<p className="text-sm text-[#526783]">No vehicles found.</p>:<div className="grid gap-3 md:grid-cols-3">{vehicles.slice(0, 3).map(vehicle=><Link key={vehicle.id} href={{pathname:`/customer/vehicles/${vehicle.id}`,query:accountQuery}} className="customer-motion-vehicle-card flex min-w-0 items-center gap-2 rounded-xl border border-[#E0EDF3] bg-[#F8FBFD] p-3 shadow-sm hover:bg-[#E5F6FA]"><span className="customer-motion-vehicle-art relative flex h-20 w-[40%] min-w-0 shrink-0 items-center justify-center overflow-hidden">{artwork[vehicle.id]?<FittedVehicleArtwork src={artwork[vehicle.id]} alt={vehicle.model||"Vehicle"} className="absolute inset-0 h-full w-full min-h-0 min-w-0 object-contain"/>:<ManufacturerMark make={vehicle.make??""}/>}</span><span className="min-w-0 flex-1"><strong className="block break-words text-sm">{vehicle.vehicle_no || (vehicle.chassis_no?`New-${vehicle.chassis_no}`:"Unregistered")}</strong><span className="mt-1 block break-words text-xs text-[#526783]">{vehicle.model||"—"}</span><span className="mt-2 flex items-center justify-between gap-1"><span className={badge(coveredIds.has(vehicle.id))}>{coveredIds.has(vehicle.id)?"Insured":"Not insured"}</span><ChevronRight size={16} className="shrink-0 text-[#0077C8]"/></span></span></Link>)}</div>}
          </section>
        </div>
        <section className={panel+" flex flex-col customer-home-attention"+(attentionCount>0?" customer-home-attention-active":"")}>
          <div className="mb-2 flex items-center justify-between gap-2"><h2 className="flex items-center gap-2 text-sm font-bold"><Bell aria-hidden="true" className={"h-5 w-5 shrink-0 "+(attentionCount>0?"customer-home-attention-bell":"text-[#009B9C]")}/>Needs Your Attention</h2><Link href={{pathname:"/customer/vehicles",query:accountQuery}} aria-label="View vehicles needing attention" className={"shrink-0 rounded-full px-2 py-1 text-xs font-semibold "+(attentionCount>0?"bg-[#FFEDC7] text-[#85520F]":"bg-white text-[#0077C8]")}>{attentionCount} items</Link></div>
          {attentionCount===0?<p className="rounded-lg bg-white p-2 text-xs text-[#007D68]">No urgent insurance actions.</p>:<div className="space-y-1.5">
            {uncoveredVehicles.slice(0, 3).map(vehicle=><Link key={vehicle.id} href={{pathname:`/customer/vehicles/${vehicle.id}`,query:accountQuery}} className="flex items-center gap-2 rounded-lg border border-[#F3E1BD] bg-white px-2 py-1.5 hover:bg-[#FFF8E9]"><span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#B7791F]"/><span className="min-w-0 flex-1 break-words text-xs"><strong>{vehicle.vehicle_no||(vehicle.chassis_no?`New-${vehicle.chassis_no}`:"Unregistered vehicle")}</strong> — <span className="text-[#526783]">No active insurance cover</span></span><ChevronRight size={15} className="shrink-0 text-[#0077C8]"/></Link>)}
            {duePolicies.slice(0, 2).map(policy=><Link key={policy.id} href={{pathname:`/customer/policies/${policy.id}`,query:{...accountQuery,source:policy.source}}} className="flex items-center gap-2 rounded-lg border border-[#F3E1BD] bg-white px-2 py-1.5 hover:bg-[#FFF8E9]"><span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#B7791F]"/><span className="min-w-0 flex-1 break-words text-xs"><strong>{policy.policy_no||"Renewal due"}</strong> — <span className="text-[#526783]">Policy renewal due</span></span><ChevronRight size={15} className="shrink-0 text-[#0077C8]"/></Link>)}
          </div>}
        </section>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <section data-experience-widget="policies" className={panel}><div className="mb-3 flex items-center justify-between"><h2 className={heading}><ShieldCheck className="h-6 w-6 text-[#009B9C]"/>My Policies</h2><Link href={{pathname:"/customer/policies",query:accountQuery}} className={view}>View All <ChevronRight size={16}/></Link></div>
          <div className="space-y-1.5">{latestPolicies.map(policy=>{const tone=customerPolicyTone(policy.end_date).tone;const logo=getStaticInsurerLogo(policy.insurer_name);return <Link key={policy.id} href={{pathname:`/customer/policies/${policy.id}`,query:{...accountQuery,source:policy.source}}} className="flex flex-wrap items-center gap-2 rounded-xl border border-[#EAF2F6] bg-[#F8FBFD] p-2.5 hover:bg-[#E5F6FA]"><span className="grid h-10 w-12 shrink-0 place-items-center rounded-lg bg-white" title={policy.insurer_name||"Insurer unavailable"}>{logo?<img src={logo} alt={policy.insurer_name||"Insurer"} className="h-9 w-11 object-contain"/>:<ShieldCheck role="img" aria-label={policy.insurer_name||"Insurer unavailable"} className="h-6 w-6 text-[#009B9C]"/>}</span><span className="min-w-0 flex-1"><strong className="block break-words text-sm">{policy.policy_no||"—"}</strong><span className="text-xs text-[#526783]">Vehicle: {policy.vehicle_no||"—"}</span></span><span className={badge(tone!=="expired"&&tone!=="due")}>{tone}</span><ChevronRight size={16}/></Link>})}{latestPolicies.length===0&&<p className="text-sm text-[#526783]">No policies found.</p>}</div>
        </section>
        <section data-experience-widget="claims" className={panel+" flex flex-col"}><div className="mb-3 flex items-center justify-between"><h2 className={heading}><ClipboardList className="h-6 w-6 text-[#009B9C]"/>My Claims</h2><Link href={{pathname:"/customer/claims",query:accountQuery}} className={view}>View All <ChevronRight size={16}/></Link></div>
          {latestClaims.length===0?<div className="flex min-h-36 flex-1 flex-col items-center justify-center gap-2 text-center"><span className="relative grid h-20 w-28 place-items-center rounded-[50%] bg-[#E5F4FD]"><ClipboardList className="h-16 w-16 text-[#7AC9DB]" strokeWidth={1.3}/><ShieldCheck className="absolute bottom-1 right-4 h-9 w-9 rounded-lg bg-[#B9EFE8] p-1 text-[#009B9C]"/></span><strong>No claims found.</strong><p className="text-xs text-[#526783]">When you raise or have an active claim, it will appear here.</p></div>:<div className="space-y-1.5">{latestClaims.map(claim=><Link key={claim.id} href={{pathname:`/customer/claims/${claim.id}`,query:accountQuery}} className="flex flex-wrap items-center gap-2 rounded-xl border border-[#EAF2F6] bg-[#F8FBFD] p-2.5"><ClipboardList className="h-6 w-6 text-[#009B9C]"/><span className="min-w-0 flex-1"><strong className="block break-words text-sm">{claim.claim_no||claim.id.slice(0,8)}</strong><span className="text-xs text-[#526783]">{claim.vehicle_no||"—"} · {claim.accident_at?new Date(claim.accident_at).toLocaleDateString("en-IN",{day:"2-digit",month:"2-digit",year:"numeric"}):"—"}</span></span><span className="rounded-full bg-[#E5F4FD] px-2 py-1 text-xs">{claim.current_status||"Submitted"}</span><ChevronRight size={16}/></Link>)}</div>}
        </section>
      </div>
      <CustomerHomeInsights covered={vehicles.length-uncoveredVehicles.length} total={vehicles.length} renewals={duePolicies.map(p=>({date:p.end_date,source:p.source}))} premiumTotal={policies.filter(p=>p.premium_amount!==null).reduce((sum,p)=>sum+(p.premium_amount ?? 0),0)} premiumCount={policies.filter(p=>p.premium_amount!==null).length} />
      <CustomerHomePreferences />
    </div>
  );
}
