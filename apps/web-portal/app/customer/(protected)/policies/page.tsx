import { RegisterEmptyState } from "@/components/shared/register-empty-state";
import "../customer-register-motion.css";
import { PolicySourceFilter } from "./policy-source-filter";
import { ManufacturerMark } from "../vehicles/customer-vehicles-register";
import { CustomerPolicyAnimatedSearch } from "./customer-policy-animated-search";
import { PolicyStatusDropdown } from "./policy-status-sliding-filter";
import Link from "next/link";
import { CustomerPolicyClickableRow } from "./customer-policy-clickable-row";
import { CalendarDays, CarFront, FileText, Clock3, Plus } from "lucide-react";
import { CustomerVehicleArtwork } from "@/components/customer-portal/customer-vehicle-artwork";
import { getStaticInsurerLogo } from "@/lib/insurer-logo";
import {
  CustomerAccountTabs,
  StatusPill,
} from "@/components/customer-portal/customer-phase1";
import {
  customerPolicyTone,
  formatCustomerDate,
  loadCustomerWebPolicies,
  resolveCustomerWebScope,
} from "@/lib/customer-web-data";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function CustomerPoliciesPage({
  searchParams,
}: {
  searchParams?: Promise<{ account?: string; q?: string; status?: string; source?: string }>;
}) {
  const params = searchParams ? await searchParams : {};
  const { account, accounts } = await resolveCustomerWebScope(params.account);
  const policies = await loadCustomerWebPolicies(account.id);
  const query = params.q?.trim().toLowerCase() ?? "";
  const statusFilter = ["active", "due", "expired"].includes(params.status ?? "") ? params.status : "all";

  const rows = policies.filter((policy) => {
    const tone = customerPolicyTone(policy.end_date).tone;
    const matchesStatus = statusFilter === "all" || tone === statusFilter;
    const matchesQuery = !query || [
      policy.policy_no,
      policy.policy_type,
      policy.business_line,
      policy.policy_product,
      policy.insurer_name,
      policy.vehicle_no,
      policy.vehicle_make,
      policy.vehicle_model,
    ].some((value) => value?.toLowerCase().includes(query));
    return matchesStatus && matchesQuery;
  });

  const counts = policies.reduce(
    (acc, policy) => {
      const tone = customerPolicyTone(policy.end_date).tone;
      acc[tone] += 1;
      return acc;
    },
    { active: 0, due: 0, expired: 0 },
  );

  function filterHref(status: string) {
    return {
      pathname: "/customer/policies",
      query: {
        account: account.id,
        ...(params.q ? { q: params.q } : {}),
        ...(status !== "all" ? { status } : {}),
      },
    };
  }

  const currentQuery = params.q ?? "";
  const sourceFilter = ["internal", "external"].includes(params.source ?? "") ? params.source : "all";
  const sourceFilteredRows = rows.filter((policy) =>
    sourceFilter === "all" || (sourceFilter === "external" ? policy.source === "external" : policy.source !== "external"),
  );
  const makeHref = (changes: { status?: string; source?: string }) => ({
    pathname: "/customer/policies",
    query: {
      account: account.id,
      ...(currentQuery ? { q: currentQuery } : {}),
      ...((changes.status ?? statusFilter) !== "all" ? { status: changes.status ?? statusFilter } : {}),
      ...((changes.source ?? sourceFilter) !== "all" ? { source: changes.source ?? sourceFilter } : {}),
    },
  });

  const emptyState = query || sourceFilter !== "all"
    ? { title: "No matching policies found", body: "Try clearing your search or filters." }
    : policies.length === 0 && statusFilter === "all"
      ? { title: "No policies added yet", body: "Add a policy to manage your insurance in one place." }
      : statusFilter === "due"
        ? { title: "No policies due for renewal", body: "You're all caught up! No upcoming renewals." }
        : statusFilter === "active"
          ? { title: "No active policies", body: "View all policies to review your insurance coverage." }
          : statusFilter === "expired"
            ? { title: "No expired policies", body: "There are no expired policies in this account." }
            : { title: "No matching policies found", body: "Try adjusting your filters." };
  const canAddFirstPolicy = policies.length === 0 && statusFilter === "all" && !query && sourceFilter === "all";

  return (
    <div className="customer-register-motion customer-policies-page space-y-3">
      <CustomerAccountTabs accounts={accounts} selectedId={account.id} pathname="/customer/policies" />
      {counts.due>0?<section className="flex items-center justify-between gap-3 rounded-2xl border border-[#F0DFC0] bg-white px-4 py-3">
        <div className="flex min-w-0 items-center gap-3"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#FFF0CF] text-[#B66A16]"><Clock3 className="h-5 w-5"/></span><div><strong className="block text-[13px] text-[#7A4B10]">{counts.due} polic{counts.due===1?"y is":"ies are"} approaching renewal</strong><span className="text-[12px] text-[#92714A]">Review due policies to avoid a break in cover.</span></div></div>
        <Link href={makeHref({status:"due"})} className="customer-register-action shrink-0 rounded-lg bg-white px-3 py-2 text-[12px] font-semibold text-[#9A5C12] shadow-sm">Review</Link>
      </section>:null}
      <section className="customer-register-panel flex flex-col overflow-hidden rounded-2xl border border-[#D9E2EF] bg-white shadow-[0_8px_30px_rgba(24,42,72,.04)]">
        <div className="flex flex-wrap items-center gap-2 border-b border-[#E4EAF2] px-3 py-3 sm:px-4 xl:flex-nowrap">
          <h2 className="flex shrink-0 items-center gap-2 text-[17px] font-bold text-[#102B54]"><img src="/assets/Custom-Icons/optimized-128/documents.png" alt="" aria-hidden="true" width={34} height={34} className="h-[34px] w-[34px] object-contain" />Policy Register</h2>
          <CustomerPolicyAnimatedSearch accountId={account.id} query={currentQuery} status={statusFilter ?? "all"} source={sourceFilter ?? "all"} suggestions={policies.filter(policy => (statusFilter === "all" || customerPolicyTone(policy.end_date).tone === statusFilter) && (sourceFilter === "all" || (sourceFilter === "external" ? policy.source === "external" : policy.source !== "external"))).flatMap(policy => [policy.policy_no, policy.policy_type, policy.policy_product, policy.insurer_name, policy.vehicle_no, policy.vehicle_make, policy.vehicle_model].filter((v): v is string => Boolean(v)))} />
          <PolicyStatusDropdown accountId={account.id} query={currentQuery} source={sourceFilter ?? "all"} status={statusFilter ?? "all"} counts={{ all: policies.length, active: counts.active, due: counts.due, expired: counts.expired }} />
          <PolicySourceFilter accountId={account.id} query={currentQuery} status={statusFilter ?? "all"} source={sourceFilter ?? "all"} />
          <Link href={{ pathname: "/customer/add-policy", query: { account: account.id } }} className="customer-register-action inline-flex h-10 w-fit shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#1253A7] px-3 text-[12px] font-bold text-white shadow-sm transition hover:bg-[#0A3E87] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1253A7]"><Plus className="h-4 w-4" />Add Policy</Link>
        </div>
      {sourceFilteredRows.length === 0 ? (
        <div className="customer-policy-empty flex min-h-[280px] flex-1 flex-col items-center justify-center gap-3 px-4 py-10 text-center">
          <RegisterEmptyState compact title={emptyState.title} description={emptyState.body} />
          <Link href={{ pathname: canAddFirstPolicy ? "/customer/add-policy" : "/customer/policies", query: { account: account.id } }} className="customer-register-action inline-flex w-fit items-center justify-center rounded-xl border border-[#1253A7] px-4 py-2.5 text-sm font-semibold text-[#1253A7] dark:border-blue-400 dark:text-blue-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
            {canAddFirstPolicy ? "Add Policy" : query || sourceFilter !== "all" ? "Clear Filters" : "View All Policies"}
          </Link>
        </div>
      ) : (
        <>
          <div className="hidden overflow-x-auto lg:block">
            <table className="w-full min-w-[1050px] table-fixed border-collapse text-left text-[11px] text-[#233654]">
              <colgroup>
                <col className="w-[42px]"/>
                <col className="w-[190px]"/>
                <col className="w-[225px]"/>
                <col className="w-[95px]"/>
                <col className="w-[185px]"/>
                <col className="w-[105px]"/>
                <col className="w-[105px]"/>
                <col className="w-[103px]"/>
              </colgroup>
              <thead className="bg-white text-[10px] font-bold text-[#14213E]">
                <tr>
                  {["#", "Policy / Product", "Vehicle / Asset", "Insurer", "Validity", "Status", "Net Premium", "Source"].map((heading) => <th key={heading} scope="col" className={`whitespace-nowrap border-b border-[#E2E8F0] px-2.5 py-2.5 ${["#", "Insurer", "Net Premium", "Source"].includes(heading) ? "text-center" : ""}`}>{heading}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8EDF4]">
                {sourceFilteredRows.map((policy, index) => {
                  const status = customerPolicyTone(policy.end_date);
                  const logo = getStaticInsurerLogo(policy.insurer_name);
                  const href = `/customer/policies/${policy.id}?${new URLSearchParams({ account: account.id, source: policy.source })}`;
                  return (
                    <CustomerPolicyClickableRow key={`${policy.source}:${policy.id}`} href={href}>
                      <td className="px-2 py-2 text-center">
                        <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-[#F1F4F8] px-1 text-[10px] font-bold text-[#1B3150]">{index + 1}</span>
                      </td>
                      <td className="min-w-0 px-2.5 py-2">
                        <Link href={href} className="block min-w-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#267AFF] focus-visible:outline-offset-2" aria-label={`View policy ${policy.policy_no}`}>
                          <p className="truncate text-[11px] font-bold leading-4 text-[#14284A]">{policy.business_line || "Motor"} <span className="font-medium">· {policy.policy_product || policy.policy_type || "Policy"}</span></p>
                          <p className="mt-0.5 truncate text-[10px] leading-4 text-[#65758D]" title={policy.policy_no}>{policy.policy_no}</p>
                        </Link>
                      </td>
                      <td className="px-2 py-1.5">
                        <div className="flex min-w-0 items-center gap-2">
                          <div className="flex h-10 w-[65px] shrink-0 items-center justify-center">
                            {policy.vehicle_id
                              ? <CustomerVehicleArtwork accountId={account.id} vehicleId={policy.vehicle_id} model={policy.vehicle_model || policy.vehicle_no || "Vehicle"} className="h-10 w-[65px] object-contain" fallback={<CarFront className="h-7 w-9 text-[#96A9C1]" aria-label="Vehicle image unavailable"/>}/>
                              : <CarFront className="h-7 w-9 text-[#96A9C1]" aria-label="Vehicle image unavailable"/>}
                          </div>
                          <ManufacturerMark make={policy.vehicle_make || ""}/>
                          <span className="min-w-0 truncate text-[10px] font-bold text-[#14284A]" title={policy.vehicle_no || "No vehicle linked"}>{policy.vehicle_no || "—"}</span>
                        </div>
                      </td>
                      <td className="px-2 py-2 text-center" title={policy.insurer_name || "Insurer unavailable"}>
                        {logo ? <img src={logo} alt={policy.insurer_name || "Insurer"} className="customer-register-logo mx-auto h-7 w-7 object-contain" /> : <span role="img" aria-label={policy.insurer_name || "Insurer unavailable"} className="mx-auto flex h-7 w-7 items-center justify-center rounded-lg bg-[#EDF2F8] text-[#506786]"><FileText className="h-4 w-4" /></span>}
                      </td>
                      <td className="px-2 py-2">
                        <div className="flex items-center gap-2">
                          <CalendarDays className="h-4 w-4 shrink-0 text-[#6B809F]" aria-hidden="true"/>
                          <div className="min-w-0">
                            <p className="whitespace-nowrap text-[10px] font-medium leading-4 text-[#263B59]">{formatCustomerDate(policy.start_date)} – {formatCustomerDate(policy.end_date)}</p>
                            <p className="text-[9px] leading-4 text-[#7A8CA4]">{status.days < 0 ? `${Math.abs(status.days)} days expired` : `${status.days} days left`}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-2 py-2"><StatusPill tone={status.tone}>{status.tone === "due" ? "Due" : status.tone}</StatusPill></td>
                      <td className="whitespace-nowrap px-2 py-2 text-center text-[11px] font-semibold text-[#263B59]" title="Verified net premium is not provided by the customer policy API">—</td>
                      <td className="px-2 py-2 text-center">
                        <span className="inline-flex items-center justify-center whitespace-nowrap rounded-full bg-[#EAF3FF] px-2.5 py-1 text-[9px] font-bold uppercase text-[#23558D]">{policy.source === "external" ? "External" : "Internal"}</span>
                      </td>
                    </CustomerPolicyClickableRow>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="divide-y divide-[#E7EDF5] lg:hidden">
            {sourceFilteredRows.map((policy) => {
              const status = customerPolicyTone(policy.end_date);
              const logo = getStaticInsurerLogo(policy.insurer_name);
              return (
                <Link key={`${policy.source}:${policy.id}`} href={{ pathname: `/customer/policies/${policy.id}`, query: { account: account.id, source: policy.source } }} className="customer-register-row block px-4 py-3 hover:bg-[#F7FAFE]">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold text-[#182D4B]">{policy.business_line || "Motor"} · {policy.policy_product || policy.policy_type || "Policy"}</p>
                      <div className="mt-1 flex items-center gap-2 text-[12px] text-[#60728D]"><ManufacturerMark make={policy.vehicle_make || ""}/><span className="truncate">{policy.vehicle_no || policy.policy_no}</span></div>
                    </div>
                    <StatusPill tone={status.tone}>{status.tone === "due" ? "Due" : status.tone}</StatusPill>
                  </div>
                  <div className="mt-2 flex items-center gap-2 text-[12px] text-[#526682]">
                    {logo ? <img src={logo} alt="" className="h-6 w-6 object-contain" /> : null}
                    <span className="min-w-0 flex-1" aria-label={policy.insurer_name || "Insurer unavailable"} />
                    <span className="font-semibold" title="Verified net premium is not provided by the customer policy API">—</span>
                  </div>
                  <p className="mt-1 text-[11px] text-[#8A9AB0]">{formatCustomerDate(policy.start_date)} – {formatCustomerDate(policy.end_date)} · {policy.source === "external" ? "External" : "Internal"}</p>
                </Link>
              );
            })}
          </div>
        </>
      )}
      <p className="border-t border-[#E8EDF4] px-4 py-3 text-[12px] font-medium text-[#6A7B93]">Showing {sourceFilteredRows.length} of {policies.length} policies</p>
      </section>
    </div>
  );
}
