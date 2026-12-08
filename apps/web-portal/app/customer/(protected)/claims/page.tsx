import "./customer-claims-motion.css";
import Link from "next/link";
import { ArrowRight, CalendarDays, CarFront, Truck, Bike, ClipboardList, Plus, Shield, CheckCircle2, Clock3, XCircle, AlertCircle } from "lucide-react";
import { createCustomerServerSupabaseClient } from "@/lib/auth-server";
import { CustomerClaimLogo } from "@/components/customer-portal/customer-claim-logo";
import { getRegisterClaimAmount } from "./claim-register-amount";
import { CustomerClaimsSearch, CustomerClaimsViewPanel, CustomerClaimsViewToggle } from "./customer-claims-search";
import { INTERNAL_JOURNEY_STAGES, projectInternalClaim } from "@insureit/claim-journey";
import { CustomerAccountTabs } from "@/components/customer-portal/customer-phase1";
import { FittedVehicleArtwork } from "@/components/customer-portal/fitted-vehicle-artwork";
import { loadCustomerHomeArtwork } from "@/lib/customer-home-vehicle-artwork";
import { resolveCustomerWebScope, loadCustomerWebVehicles } from "@/lib/customer-web-data";
import {
  buildExternalClaimProjection,
  isExternalCustomerClaim,
  isCompletedCustomerClaim,
  customerClaimFilter,
  loadCustomerClaimListContext,
} from "@/lib/customer-web-phase2-data";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type Params = { account?: string; q?: string; page?: string };
const PAGE_SIZE = 15;

export default async function CustomerClaimsPage({ searchParams }: { searchParams?: Promise<Params> }) {
  const params = searchParams ? await searchParams : {};
  const { account, accounts } = await resolveCustomerWebScope(params.account);
  const { claims, milestones_by_claim } = await loadCustomerClaimListContext(account.id);
  // Query only the authorized customer record; missing mobile must not block the register.
  const db = await createCustomerServerSupabaseClient();
  const { data: customerContact } = await db.from("customers").select("id,phone").eq("id", account.id).maybeSingle();
  const customerName = account.customer_name || account.contact_name || "Account holder";
  const customerMobile = typeof customerContact?.phone === "string" ? customerContact.phone : null;
  const query = (params.q ?? "").trim().toLowerCase();
  const enriched = claims.map((claim) => {
    const external = isExternalCustomerClaim(claim);
    const milestones = milestones_by_claim.get(claim.id) ?? [];
    const externalProjection = external ? buildExternalClaimProjection(milestones) : null;
    const internalProjection = external ? null : projectInternalClaim(claim.current_status);
    const stage = externalProjection?.current_stage.label || internalProjection?.stageLabel || claim.current_status;
    const completed = isCompletedCustomerClaim(claim, milestones);
    // Reuse the same authorized workflow projection as Track Claim. A rejected or
    // unrecognized internal status cannot be truthfully mapped to a numbered stage.
    const stageNumber = claim.current_status.trim().toLowerCase() === "rejected" ||
      (!external && !internalProjection?.knownStatus)
      ? null
      : external
        ? (externalProjection?.current_stage.index ?? 0) + 1
        : (internalProjection?.stageIndex ?? 0) + 1;
    const stageTotal = external ? (externalProjection?.stages.length ?? 0) : INTERNAL_JOURNEY_STAGES.length;
    const stageBadge = stageNumber && stageTotal ? `Stage ${stageNumber}/${stageTotal} · ${stage}` : "Stage unavailable";
    const currentStageKey = external
      ? externalProjection?.current_stage.key
      : INTERNAL_JOURNEY_STAGES[internalProjection?.stageIndex ?? 0]?.key;
    const targetStage = currentStageKey ?? INTERNAL_JOURNEY_STAGES[INTERNAL_JOURNEY_STAGES.length - 1].key;
    const stageHref = `/customer/claims/${encodeURIComponent(claim.id)}/stage/${targetStage}?account=${encodeURIComponent(account.id)}&mode=edit`;
    return { claim, external, stage, completed, stageBadge, stageHref };
  });
  // Status remains a card presentation concern, not a register visibility filter.
  const needsAction = (item: (typeof enriched)[number]) => customerClaimFilter(item.claim, "action", {
    milestones: milestones_by_claim.get(item.claim.id) ?? [],
    internal_projection: item.external ? null : projectInternalClaim(item.claim.current_status),
  } as Parameters<typeof customerClaimFilter>[2]);
  const filtered = enriched.filter((item) => {
    const { claim, stage } = item;
    if (!query) return true;
    return [customerName, customerMobile, claim.vehicle_no, claim.claim_no, claim.insurer_claim_no, claim.policy_no, claim.insurer_name, claim.vehicle_make, claim.vehicle_model, stage]
      .some((value) => value?.toLowerCase().includes(query));
  });
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const requestedPage = Number(params.page);
  const page = Number.isSafeInteger(requestedPage) ? Math.max(1, Math.min(requestedPage, totalPages)) : 1;
  const rows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const scopedVehicles = rows.length ? await loadCustomerWebVehicles(account.id) : [];
  const visibleVehicleIds = new Set(rows.map(({claim})=>claim.vehicle_id));
  const visibleVehicles = scopedVehicles.filter(v=>visibleVehicleIds.has(v.id));
  const vehicleById = new Map(visibleVehicles.map(v=>[v.id,v]));
  const artwork = await loadCustomerHomeArtwork(visibleVehicles);
  const href = (changes: Partial<Params>) => ({
    pathname: "/customer/claims",
    query: { account: account.id, ...(params.q ? { q: params.q } : {}), ...changes },
  });
  return (
    <div className="customer-claims-motion customer-claims-page space-y-4">
      <CustomerAccountTabs accounts={accounts} selectedId={account.id} pathname="/customer/claims" />

      <CustomerClaimsViewPanel className="claims-motion-panel overflow-hidden rounded-2xl border border-[#DCE4EE] bg-white">
        <div className="claims-motion-toolbar flex flex-wrap items-center gap-3 border-b border-[#E6ECF4] p-4">
          <h2 className="flex shrink-0 items-center gap-2 text-[17px] font-bold text-[#102B54]">
            <img src="/assets/Custom-Icons/optimized-128/claim-documents.png" alt="" aria-hidden="true" width={34} height={34} className="h-[34px] w-[34px] object-contain" />My Claims
          </h2>
          <div className="min-w-[190px] flex-1 lg:ml-2 lg:max-w-[390px]">
            <CustomerClaimsSearch initialQuery={params.q ?? ""} accountId={account.id} suggestions={enriched.flatMap(({claim,stage}) => [customerName, customerMobile, claim.vehicle_no, claim.claim_no, claim.insurer_claim_no, claim.policy_no, claim.insurer_name, claim.vehicle_make, claim.vehicle_model, stage].filter((v): v is string => Boolean(v)))} />
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <CustomerClaimsViewToggle />
            <Link href={{ pathname: "/customer/start-claim", query: { account: account.id } }} className="claims-motion-new-claim inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#1769DC] px-3 py-2.5 text-[12px] font-semibold text-white hover:bg-[#1058BD]">
              <Plus className="h-4 w-4"/>Start a New Claim
            </Link>
          </div>
        </div>

        {rows.length ? (
          <div key={query + ":" + page} className="claims-motion-results claims-reference-results px-3 py-3 sm:px-4">
            <div className="claims-reference-grid">
              {rows.map((item) => {
                const {claim, stage, stageBadge, stageHref, completed} = item;
                const lossDate = claim.accident_at ? new Date(claim.accident_at) : null;
                const rejected = claim.current_status.trim().toLowerCase()==="rejected";
                const settled = claim.current_status.trim().toLowerCase()==="settled";
                const action = !rejected && !completed && needsAction(item);
                const tone = rejected?"rejected":settled||completed?"complete":action?"action":"progress";
                const status = rejected?"Rejected":settled?"Settled":completed?"Completed":action?"Action Required":"In Progress";
                const StatusIcon = rejected?XCircle:settled||completed?CheckCircle2:action?AlertCircle:Clock3;
                const vehicle = vehicleById.get(claim.vehicle_id);
                const Fallback = vehicle?.vehicle_type==="TWP"?Bike:vehicle?.vehicle_type==="GCV"?Truck:CarFront;
                const amount = getRegisterClaimAmount(milestones_by_claim.get(claim.id)??[],settled&&!rejected);
                return (
                  <article key={claim.id} className="claims-reference-card">
                    <Link
                      href={stageHref}
                      className="claims-reference-card-hit-area"
                      aria-label={`Open claim ${claim.claim_no || claim.vehicle_no || "details"} — ${stage}`}
                    ><span className="sr-only">Open claim journey</span></Link>
                    <div className="claims-reference-status" data-tone={tone}><StatusIcon aria-hidden="true" size={12}/>{status}</div>
                    <div className="claims-reference-top">
                      <div className="claims-reference-art">
                        <span className="claims-reference-stage" title={stageBadge} aria-label={`Current claim stage: ${stageBadge}`}>{stageBadge}</span>
                        {artwork[claim.vehicle_id]?<FittedVehicleArtwork src={artwork[claim.vehicle_id]} alt={[claim.vehicle_make,claim.vehicle_model].filter(Boolean).join(" ")||"Vehicle"} className="h-full w-full object-contain"/>:<Fallback aria-hidden="true" className="h-14 w-14 opacity-60"/>}
                      </div>
                      <div className="claims-reference-copy">
                        <div className="claims-reference-identity">
                        <h3>{claim.vehicle_no || "Vehicle not recorded"}</h3>
                        <div className="claims-reference-model"><CustomerClaimLogo value={claim.vehicle_make} size={18}/><span>{[claim.vehicle_make,claim.vehicle_model].filter(Boolean).join(" ")||"Vehicle claim"}</span></div>
                        </div>
                        <dl className="claims-reference-details">
                          <div><dt><ClipboardList aria-hidden="true" size={13}/>Claim No.</dt><dd>{claim.claim_no || "—"}</dd></div>
                          <div><dt><Shield aria-hidden="true" size={13}/>Policy No.</dt><dd>{claim.policy_no || "—"}</dd></div>
                          <div><dt><CalendarDays aria-hidden="true" size={13}/>Incident Date</dt><dd>{lossDate && !Number.isNaN(lossDate.getTime()) ? lossDate.toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric",timeZone:"Asia/Kolkata"}) : "—"}</dd></div>
                        </dl>
                      </div>
                    </div>
                    <div className="claims-reference-footer">
                      <div className="claims-reference-amount"><span>{amount.label}</span><strong>{amount.value===null?"—":new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2,minimumFractionDigits:0}).format(amount.value)}</strong></div>
                      <Link href={stageHref} aria-label={`Track claim ${claim.claim_no || claim.vehicle_no || "details"} — ${stage}`} className="claims-reference-track">Track Claim <ArrowRight aria-hidden="true" size={15}/></Link>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="claims-motion-empty flex min-h-[310px] flex-col items-center justify-center px-4 py-8 text-center" role="status">
            <img
              src="/assets/customer-claims/empty-state.svg"
              alt=""
              aria-hidden="true"
              width={560}
              height={290}
              className="h-auto w-[190px] max-w-full object-contain sm:w-[245px]"
            />
            <h3 className="mt-1 text-[15px] font-bold text-[#15315B]">{claims.length === 0 ? "No claims yet" : "No matching claims"}</h3>
            <p className="mt-1 max-w-sm text-[12px] leading-5 text-[#71839E]">
              {claims.length === 0 ? "Your claims will appear here once you start one." : "Try another search."}
            </p>
          </div>
        )}

        <div className="claims-motion-pagination flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E9F3] px-5 py-4 text-[12px] text-[#536681]">
          <span>Showing {filtered.length ? (page - 1) * PAGE_SIZE + 1 : 0}–{Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length}</span>
          <div className="flex items-center gap-3">
            {page > 1 ? <Link href={href({ page: String(page - 1) })} className="rounded-lg border px-3 py-2">Previous</Link> : <span className="rounded-lg border px-3 py-2 opacity-40">Previous</span>}
            <span>{page} / {totalPages}</span>
            {page < totalPages ? <Link href={href({ page: String(page + 1) })} className="rounded-lg border px-3 py-2">Next</Link> : <span className="rounded-lg border px-3 py-2 opacity-40">Next</span>}
          </div>
        </div>
      </CustomerClaimsViewPanel>
    </div>
  );
}
