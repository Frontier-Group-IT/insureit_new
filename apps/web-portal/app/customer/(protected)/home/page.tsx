
import Link from "next/link";
import { AlertTriangle, CarFront, ClipboardList, ShieldPlus, ShieldCheck, FileText, ArrowLeftRight, CalendarDays, Headset, ChevronRight } from "lucide-react";
import { CustomerAccountTabs } from "@/components/customer-portal/customer-phase1";
import { ManufacturerMark } from "../vehicles/customer-vehicles-register";
import { customerPolicyTone, loadCustomerWebPolicies, loadCustomerWebVehicles, resolveCustomerWebScope } from "@/lib/customer-web-data";
import { isCompletedCustomerClaim, loadCustomerClaimListContext } from "@/lib/customer-web-phase2-data";

function customerHomeInsurerName(name: string | null): string {
  if (!name) return "—";
  return name.trim()
    .replace(/\s+(?:(?:Private|Pvt\.?)\s+)?(?:Limited|Ltd\.?)$/i, "")
    .replace(/\s+(?:(?:General|Life|Health)\s+)?Insurance(?:\s+Company)?$/i, "")
    .trim();
}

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
  const { claims, milestones_by_claim } = claimContext;
  const currentPolicies = policies.filter((policy) => customerPolicyTone(policy.end_date).tone !== "expired");
  const coveredIds = new Set(currentPolicies.map((policy) => policy.vehicle_id).filter(Boolean));
  const uncoveredVehicles = vehicles.filter((vehicle) => !coveredIds.has(vehicle.id));
  const duePolicies = policies.filter((policy) => customerPolicyTone(policy.end_date).tone === "due");
  const openClaims = claims.filter((claim) => !isCompletedCustomerClaim(claim, milestones_by_claim.get(claim.id) ?? []) && claim.current_status !== "Rejected");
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
      <section className="relative isolate overflow-hidden rounded-[22px] border border-[#D9EDF3] bg-gradient-to-br from-[#F1F8FC] via-[#E3F7FA] to-[#A8EAF1] p-5 shadow-[0_5px_16px_rgba(23,65,92,.08)] sm:p-7">
        <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-36 -z-10 h-80 w-[55%] rotate-[-15deg] rounded-[50%] bg-[#72DBE0]/50"/>
        <img src="/assets/customer-home/my-vehicles-reference.png" alt="" className="pointer-events-none absolute right-[8%] top-2 -z-10 hidden h-32 w-[32%] object-contain lg:block"/>
        <h1 className="text-[clamp(24px,2.5vw,34px)] font-bold leading-tight tracking-tight">Good morning, {account.contact_name?.split(" ")[0] || "Customer"}!</h1>
        <p className="mt-1 text-sm text-[#526783] sm:text-base">Manage your vehicles, policies and claims — all in one place.</p>
        <div className="mt-8 rounded-2xl bg-white/85 p-3 lg:max-w-[76%]">
          <h2 className={heading}>Quick Actions</h2>
          <nav aria-label="Customer quick actions" className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
            {[
              {title:"Renew Policies",href:"/customer/renewals",Icon:CalendarDays},
              {title:"Start New Claim",href:"/customer/start-claim",Icon:ShieldPlus},
              {title:"Get a Quote",href:"/customer/insurance-quote",Icon:FileText},
              {title:"My Vehicles",href:"/customer/vehicles",Icon:CarFront},
              {title:"Vehicle Exchange",href:"/customer/exchange",Icon:ArrowLeftRight},
              {title:"Support",href:"/customer/support",Icon:Headset},
            ].map(({title,href,Icon})=><Link key={href} href={href === "/customer/start-claim" ? { pathname: "/customer/start-claim", query: accountQuery } : { pathname: href, query: accountQuery }} className="flex min-w-0 flex-col items-center justify-center gap-2 rounded-xl border border-[#EAF2F6] bg-[#F8FBFD] px-1 py-3 text-center shadow-sm hover:bg-[#E5F6FA] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0077C8]"><Icon className="h-7 w-7 text-[#008F9C]" strokeWidth={1.8}/><span className="text-xs font-semibold">{title}</span></Link>)}
          </nav>
        </div>
      </section>
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,7fr)_minmax(0,3fr)]">
        <div className="min-w-0 space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              {title:"My Vehicles",value:vehicles.length,detail:"Vehicles added",href:"/customer/vehicles",Icon:CarFront},
              {title:"My Policies",value:currentPolicies.length,detail:"Active / "+policies.length+" total",href:"/customer/policies",Icon:ShieldCheck},
              {title:"My Claims",value:openClaims.length,detail:"Active claims",href:"/customer/claims",Icon:ClipboardList},
            ].map(({title,value,detail,href,Icon})=><Link key={href} href={{pathname:href,query:accountQuery}} className="relative isolate overflow-hidden rounded-2xl border border-[#DCEFF5] bg-gradient-to-br from-white to-[#E1F6FA] p-4 shadow-[0_5px_16px_rgba(23,65,92,.08)] hover:shadow-md"><Icon aria-hidden="true" className="absolute -bottom-3 -right-2 -z-10 h-24 w-24 rotate-[-12deg] text-[#7CD6E0]/35"/><span className="flex items-center gap-2 font-bold"><Icon className="h-6 w-6 text-[#009B9C]"/>{title}</span><span className="mt-2 block text-3xl font-bold">{value}</span><span className="flex items-center justify-between gap-1 text-xs text-[#526783]">{detail}<ChevronRight className="h-6 w-6 rounded-full bg-white p-1 text-[#0077C8]"/></span></Link>)}
          </div>
          <section className={panel}>
            <div className="mb-3 flex items-center justify-between gap-2"><h2 className={heading}><CarFront className="h-6 w-6 text-[#009B9C]"/>My Vehicles</h2><Link href={{pathname:"/customer/vehicles",query:accountQuery}} className={view}>View All <ChevronRight size={16}/></Link></div>
            {vehicles.length===0?<p className="text-sm text-[#526783]">No vehicles found.</p>:<div className="grid gap-3 md:grid-cols-3">{vehicles.slice(0, 3).map(vehicle=><Link key={vehicle.id} href={{pathname:`/customer/vehicles/${vehicle.id}`,query:accountQuery}} className="flex min-w-0 items-center gap-2 rounded-xl border border-[#E0EDF3] bg-[#F8FBFD] p-3 shadow-sm hover:bg-[#E5F6FA]"><span className="grid h-20 w-[40%] shrink-0 place-items-center"><ManufacturerMark make={vehicle.make??""}/></span><span className="min-w-0 flex-1"><strong className="block break-words text-sm">{vehicle.vehicle_no || (vehicle.chassis_no?`New-${vehicle.chassis_no}`:"Unregistered")}</strong><span className="mt-1 block break-words text-xs text-[#526783]">{vehicle.model||"—"}</span><span className="mt-2 flex items-center justify-between gap-1"><span className={badge(coveredIds.has(vehicle.id))}>{coveredIds.has(vehicle.id)?"Insured":"Not insured"}</span><ChevronRight size={16} className="shrink-0 text-[#0077C8]"/></span></span></Link>)}</div>}
          </section>
        </div>
        <section className="rounded-2xl border border-[#DCEFF5] bg-[#E5F4FD] p-3">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className={heading}><AlertTriangle className="h-5 w-5 text-[#009B9C]"/>Needs Your Attention</h2><Link href={{pathname:"/customer/vehicles",query:accountQuery}} className={view}>View All <ChevronRight size={16}/></Link></div>
          {attentionCount===0?<p className="rounded-xl bg-white p-3 text-sm text-[#007D68]">No urgent insurance actions.</p>:<div className="space-y-1.5">
            {uncoveredVehicles.slice(0, 3).map(vehicle=><Link key={vehicle.id} href={{pathname:`/customer/vehicles/${vehicle.id}`,query:accountQuery}} className="flex items-center gap-2 rounded-xl bg-white p-3 hover:bg-[#F5FBFD]"><FileText className="h-6 w-6 shrink-0 text-[#009B9C]"/><span className="min-w-0 flex-1"><strong className="block break-words text-sm">{vehicle.vehicle_no||(vehicle.chassis_no?`New-${vehicle.chassis_no}`:"Unregistered vehicle")}</strong><span className="text-xs text-[#526783]">No active insurance cover</span></span><span className={badge(false)}>Uninsured</span></Link>)}
            {duePolicies.slice(0, 2).map(policy=><Link key={policy.id} href={{pathname:`/customer/policies/${policy.id}`,query:{...accountQuery,source:policy.source}}} className="flex items-center gap-2 rounded-xl bg-white p-3"><FileText className="h-6 w-6 shrink-0 text-[#009B9C]"/><span className="min-w-0 flex-1"><strong className="block break-words text-sm">{policy.policy_no||"Renewal due"}</strong><span className="text-xs text-[#526783]">Policy renewal due</span></span><span className={badge(false)}>Due</span></Link>)}
          </div>}
        </section>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className={panel}><div className="mb-3 flex items-center justify-between"><h2 className={heading}><ShieldCheck className="h-6 w-6 text-[#009B9C]"/>My Policies</h2><Link href={{pathname:"/customer/policies",query:accountQuery}} className={view}>View All <ChevronRight size={16}/></Link></div>
          <div className="space-y-1.5">{latestPolicies.map(policy=>{const tone=customerPolicyTone(policy.end_date).tone;return <Link key={policy.id} href={{pathname:`/customer/policies/${policy.id}`,query:{...accountQuery,source:policy.source}}} className="flex flex-wrap items-center gap-2 rounded-xl border border-[#EAF2F6] bg-[#F8FBFD] p-2.5 hover:bg-[#E5F6FA]"><ShieldCheck className="h-6 w-6 shrink-0 text-[#009B9C]"/><span className="min-w-0 flex-1"><strong className="block break-words text-sm">{policy.policy_no||"—"}</strong><span className="text-xs text-[#526783]">Vehicle: {policy.vehicle_no||"—"}</span></span><span className="text-xs text-[#526783]">{customerHomeInsurerName(policy.insurer_name)}</span><span className={badge(tone!=="expired"&&tone!=="due")}>{tone}</span><ChevronRight size={16}/></Link>})}{latestPolicies.length===0&&<p className="text-sm text-[#526783]">No policies found.</p>}</div>
        </section>
        <section className={panel}><div className="mb-3 flex items-center justify-between"><h2 className={heading}><ClipboardList className="h-6 w-6 text-[#009B9C]"/>My Claims</h2><Link href={{pathname:"/customer/claims",query:accountQuery}} className={view}>View All <ChevronRight size={16}/></Link></div>
          {latestClaims.length===0?<div className="flex min-h-36 flex-col items-center justify-center gap-2 text-center"><span className="relative grid h-20 w-28 place-items-center rounded-[50%] bg-[#E5F4FD]"><ClipboardList className="h-16 w-16 text-[#7AC9DB]" strokeWidth={1.3}/><ShieldCheck className="absolute bottom-1 right-4 h-9 w-9 rounded-lg bg-[#B9EFE8] p-1 text-[#009B9C]"/></span><strong>No claims found.</strong><p className="text-xs text-[#526783]">When you raise or have an active claim, it will appear here.</p></div>:<div className="space-y-1.5">{latestClaims.map(claim=><Link key={claim.id} href={{pathname:`/customer/claims/${claim.id}`,query:accountQuery}} className="flex flex-wrap items-center gap-2 rounded-xl border border-[#EAF2F6] bg-[#F8FBFD] p-2.5"><ClipboardList className="h-6 w-6 text-[#009B9C]"/><span className="min-w-0 flex-1"><strong className="block break-words text-sm">{claim.claim_no||claim.id.slice(0,8)}</strong><span className="text-xs text-[#526783]">{claim.vehicle_no||"—"} · {claim.accident_at?new Date(claim.accident_at).toLocaleDateString("en-IN",{day:"2-digit",month:"2-digit",year:"numeric"}):"—"}</span></span><span className="rounded-full bg-[#E5F4FD] px-2 py-1 text-xs">{claim.current_status||"Submitted"}</span><ChevronRight size={16}/></Link>)}</div>}
        </section>
      </div>
    </div>
  );
}
