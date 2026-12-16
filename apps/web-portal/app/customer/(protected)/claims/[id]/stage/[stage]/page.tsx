import { ClaimDriverInjurySummary } from "@/components/claim-driver-injury-strip";
import { readDriverInjury } from "@/lib/customer-spot-driver-injury";
import "./customer-claim-reference.css";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { INTERNAL_JOURNEY_STAGES } from "@insureit/claim-journey";
import { CUSTOMER_EXTERNAL_STAGE_FIELDS } from "@/lib/customer-claim-stage-fields";
import { saveCustomerExternalStage, confirmCustomerSpotIntimationSaved } from "./actions";
import { CustomerClaimStageSubmit } from "@/components/customer-portal/customer-claim-stage-submit";
import { CustomerClaimStageDraftForm } from "@/components/customer-portal/customer-claim-stage-draft-form";
import { CustomerClaimEvidenceWorkspace } from "@/components/customer-portal/customer-claim-evidence-workspace";
import { CustomerClaimVoiceRecorder } from "@/components/customer-portal/customer-claim-voice-recorder";
import { CustomerClaimDocumentGroups } from "@/components/customer-portal/customer-claim-document-groups";
import { ExternalClaimBillUpload } from "@/components/claims/external-claim-bill-upload";
import { CustomerClaimBooleanChoice } from "@/components/customer-portal/customer-claim-boolean-choice";
import { CustomerDateInput } from "@/components/customer-portal/customer-date-input";
import { formatIndianDate } from "@/lib/indian-date";
import { Check, Circle, LockKeyhole, CalendarDays, Clock3, ClipboardList } from "lucide-react";
import { CustomerInsurerClaimNumberPopup } from "@/components/customer-portal/customer-insurer-claim-number-popup";
import { CustomerClaimStageStrip } from "@/components/customer-portal/customer-claim-stage-strip";
import { CustomerClaimReuploadNotice } from "@/components/customer-portal/customer-claim-reupload-notice";
import { CustomerClaimReuploadFocus } from "@/components/customer-portal/customer-claim-reupload-focus";
import { CustomerInternalCompletedJourney } from "@/components/customer-portal/customer-internal-completed-journey";
import { resolveCustomerWebScope } from "@/lib/customer-web-data";
import { loadCustomerClaimDetail, isExternalCustomerClaim, buildExternalClaimProjection } from "@/lib/customer-web-phase2-data";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { findExistingLinkedClaimCopy, findLinkedClaimPolicyCopy } from "@/lib/linked-claim-policy-copy";
import { findCustomerClaimPolicyCopy } from "@/lib/customer-claim-policy-copy";

export const dynamic="force-dynamic";
export const revalidate=0;

export default async function CustomerClaimStage({params,searchParams}:{params:Promise<{id:string;stage:string}>;searchParams?:Promise<{account?:string;mode?:string;saved?:string;request?:string}>}) {
  const p=await params;const q=searchParams?await searchParams:{};
  const {account}=await resolveCustomerWebScope(q.account);
  const {claim,milestones,documents,internal_projection,reuploadRequests}=await loadCustomerClaimDetail(account.id,p.id);
  const selected=INTERNAL_JOURNEY_STAGES.find(s=>s.key===p.stage);
  if(!selected) notFound();
  const selectedRequest = reuploadRequests.find(request => request.id === q.request && request.stage === selected.key && request.status === "action_required");
  const external=isExternalCustomerClaim(claim);
  const projection=external?buildExternalClaimProjection(milestones):null;
  const currentIndex=external ? INTERNAL_JOURNEY_STAGES.findIndex(s=>s.key===projection?.current_stage.key) : internal_projection?.stageIndex ?? 0;
  const activeIndex=INTERNAL_JOURNEY_STAGES.findIndex(s=>s.key===selected.key);
  const completed=external ? projection?.stages.find(s=>s.key===p.stage)?.completed || false : activeIndex<(internal_projection?.completedStageCount??0);
  const milestone=milestones.find(m=>m.milestone_key===selected.key);
  // Display-only policy source: the claim control number prefix takes priority.
  // Unrecognized prefixes retain the previous policy-link/source fallback.
  const claimPrefix=claim.claim_no.trim().toUpperCase();
  // Explicit linked source wins over a legacy control-number prefix:
  // an SIBL-numbered draft can still reference a customer-owned external policy.
  const policySource=claim.policy_service_source==="external"||Boolean(claim.external_policy_id)
    ?"External Policy"
    :claim.policy_service_source==="sibl"||Boolean(claim.policy_id)
      ?"Sankalp Policy"
      :claimPrefix.startsWith("EX")
        ?"External Policy"
        :claimPrefix.startsWith("SIBL")
          ?"Sankalp Policy"
          :"—";
  // Some historical Spot Intimation submissions only persisted driver fields in
  // accident_description, with no spot_intimation milestone row.
  const description=claim.accident_description??"";
  const descriptionDriverName=description.match(/(?:^|\n)Driver:\s*([^\n]+)/i)?.[1]?.trim()||null;
  const descriptionDriverNumber=description.match(/(?:^|\n)Driver phone:\s*([^\n]+)/i)?.[1]?.trim()||null;
  const spotDetails=milestones.find(item=>item.milestone_key==="spot_intimation")?.details;
  const preferCustomerSpot=external && claim.claim_service_mode==="self_managed";
  const injury=preferCustomerSpot?readDriverInjury(claim.customer_driver_injury,spotDetails):readDriverInjury(spotDetails,claim.customer_driver_injury);

  if (selected.key==="spot_intimation" && claim.current_status==="Draft") {
    redirect("/customer/spot-intimation?account="+encodeURIComponent(account.id)+"&id="+encodeURIComponent(claim.id));
  }
  const canEditStage = external && (selected.key === "spot_intimation" ? (claim.claim_service_mode === "self_managed" && claim.current_status !== "Draft" && (completed || Boolean(claim.accident_at && claim.spot_intimation_at))) : Boolean(CUSTOMER_EXTERNAL_STAGE_FIELDS[selected.key]) && (completed || activeIndex===currentIndex));
  // Internal claims use the original Spot Intimation form until their first stage is complete.
  // Completed external claims reuse their authorized stage forms in the existing dashboard.
  const completedInternalStages = !external ? (internal_projection?.completedStageCount ?? 0) : 0;
  const completedExternalJourney = external && projection?.completed === true && INTERNAL_JOURNEY_STAGES.every(stage => projection.stages.some(item => item.key === stage.key && item.completed));
  const canAddCompletedExternalClaimNumber = completedExternalJourney && claim.claim_service_mode === "self_managed" && !claim.insurer_claim_no?.trim() && milestones.some(item => item.milestone_key === "claim_intimation" && ["completed", "not_applicable"].includes(item.milestone_status));
  const spotIst = (timestamp: string | null | undefined, part: "date" | "time") => {
    if (!timestamp) return "";
    const date = new Date(timestamp);
    if (!Number.isFinite(date.getTime())) return "";
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(date);
    const get = (type: string) => parts.find(item => item.type === type)?.value || "";
    return part === "date" ? get("year") + "-" + get("month") + "-" + get("day") : get("hour") + ":" + get("minute");
  };
  const externalSpotForm = canEditStage && selected.key === "spot_intimation" ? (
    <CustomerClaimStageDraftForm key={"external-spot:" + claim.id + ":" + account.id} explicitSave
      id="customer-claim-stage-details-form" accountId={account.id} claimId={claim.id}
      stage="spot_intimation" className="customer-claim-ref-details mt-2 rounded-2xl border border-[#DCE3EC] bg-white p-4">
      <h2 className="mb-3 border-b border-[#D9E3F0] pb-2 text-[14px] font-bold text-[#071D49]">Accident &amp; Spot Intimation Details</h2>
      <input type="hidden" name="account" value={account.id}/>
      <input type="hidden" name="claim" value={claim.id}/>
      <input type="hidden" name="stage" value="spot_intimation"/>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {([
          ["Accident Date", "accidentDate", "date", spotIst(claim.accident_at, "date")],
          ["Accident Time", "accidentTime", "time", spotIst(claim.accident_at, "time")],
          ["Spot Date", "spotDate", "date", spotIst(claim.spot_intimation_at, "date")],
          ["Spot Time", "spotTime", "time", spotIst(claim.spot_intimation_at, "time")],
        ] as const).map(([label, name, type, value]) =>
          <label key={name} className="min-w-0 text-[10px] font-semibold uppercase text-[#5673B0]">{label} *
            <input name={name} type={type} required defaultValue={value}
              className="mt-1 block h-[34px] w-full min-w-0 rounded border border-[#D9E3F0] bg-white px-2 text-[12px] font-medium normal-case text-[#071D49]"/>
          </label>)}
        {([
          ["Driver Name", "driver", descriptionDriverName || (typeof spotDetails?.driver_name === "string" ? spotDetails.driver_name : "")],
          ["Driver Number", "phone", descriptionDriverNumber || (typeof spotDetails?.driver_phone === "string" ? spotDetails.driver_phone : "")],
          ["Location", "location", claim.accident_location || (typeof spotDetails?.location === "string" ? spotDetails.location : "")],
        ] as const).map(([label, name, value]) =>
          <label key={name} className="min-w-0 text-[10px] font-semibold uppercase text-[#5673B0]">{label} *
            <input name={name} type={name === "phone" ? "tel" : "text"} required
              maxLength={name === "location" ? 500 : name === "phone" ? 15 : 120}
              defaultValue={value}
              className="mt-1 block h-[34px] w-full min-w-0 rounded border border-[#D9E3F0] bg-white px-2 text-[12px] font-medium normal-case text-[#071D49]"/>
          </label>)}
      </div>
      <div className="mt-3 grid gap-3 border-t border-[#D9E3F0] pt-3 sm:grid-cols-3">
        <label className="text-[10px] font-semibold uppercase text-[#5673B0]">Driver Injured
          <CustomerClaimBooleanChoice compact name="driverInjured" kind="boolean" value={String(injury?.driver_injured ?? false)}/>
        </label>
        <label className="text-[10px] font-semibold uppercase text-[#5673B0]">Driver Deceased
          <CustomerClaimBooleanChoice compact name="driverDeceased" kind="boolean" value={String(injury?.driver_deceased ?? false)}/>
        </label>
        <label className="text-[10px] font-semibold uppercase text-[#5673B0]">Injury Remarks
          <textarea name="driverInjuryRemarks" maxLength={2000} defaultValue={injury?.driver_injury_remarks ?? ""}
            className="mt-1 block min-h-[34px] w-full rounded border border-[#D9E3F0] bg-white px-2 py-1 text-[12px] font-medium normal-case text-[#071D49]"/>
        </label>
      </div>
    </CustomerClaimStageDraftForm>
  ) : null;
  const externalStageForm = externalSpotForm ?? (canEditStage && selected.key !== "spot_intimation" ? (
      <CustomerClaimStageDraftForm key={selected.key+":"+claim.id+":"+account.id} explicitSave id="customer-claim-stage-details-form" accountId={account.id} claimId={claim.id} stage={selected.key} className="customer-claim-ref-details mt-2 rounded-2xl border border-[#DCE3EC] bg-white p-4">
        <div className="mb-3 flex items-center justify-between gap-3 border-b border-[#D9E3F0] pb-3"><div className="flex items-center gap-2"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-[#6F5AF1] to-[#3697D5] text-white"><ClipboardList className="h-4 w-4"/></span><div><h2 className="text-[14px] font-bold text-[#071D49]">{selected.key==="work_approval"?"Stage 4 — Work Approval":"Stage Details"}</h2>{selected.key==="work_approval"?<p className="text-[11px] text-[#64748B]">Record insurance approval and surveyor details</p>:null}</div></div>{selected.key==="work_approval"?<span className="shrink-0 rounded-md bg-[#EAF2FF] px-2 py-1 text-[10px] font-semibold text-[#174EA6]">4 of 9</span>:null}</div><div className={selected.key==="payment_encashment"||selected.key==="delivery_order"||selected.key==="work_approval"?"w-full overflow-x-auto pb-1":""}><div className={`grid items-start gap-2 ${selected.key==="payment_encashment"||selected.key==="billing"||selected.key==="delivery_order"?"":"sm:grid-cols-2"} ${selected.key==="spot_status"?"gap-2 lg:grid-cols-4 lg:items-start":selected.key==="payment_encashment"?"min-w-[1120px] grid-cols-[minmax(235px,1.1fr)_minmax(255px,1.2fr)_minmax(190px,1fr)_minmax(190px,1fr)_minmax(185px,0.9fr)] items-start gap-2":selected.key==="work_approval"?"min-w-[900px] !grid-cols-5 items-start":selected.key==="claim_intimation"?"lg:grid-cols-3 xl:grid-cols-5 lg:items-start":selected.key==="delivery_order"?"min-w-[720px] grid-cols-[repeat(3,minmax(0,1fr))] items-start gap-2":selected.key==="repair_ri"?"lg:grid-cols-3":selected.key==="billing"?"grid-cols-3":selected.key==="vehicle_delivery"?"grid-cols-1 sm:grid-cols-2 gap-x-2.5 gap-y-3":"lg:grid-cols-3 2xl:grid-cols-4"}`}>
        <input type="hidden" name="account" value={account.id}/>
        <input type="hidden" name="claim" value={claim.id}/>
        <input type="hidden" name="stage" value={selected.key}/>
        {CUSTOMER_EXTERNAL_STAGE_FIELDS[selected.key].map(field=>(
          <label key={field.key} className={`customer-claim-ref-field min-w-0 w-full ${selected.key==="billing"||selected.key==="work_approval"?"flex flex-col":"block"} ${selected.key==="billing"||selected.key==="spot_status"||selected.key==="payment_encashment"||selected.key==="delivery_order"||selected.key==="work_approval"||selected.key==="vehicle_delivery"?"":field.type==="date"?(selected.key==="repair_ri"?"":"max-w-[260px]"):field.type==="boolean"||field.type==="yesno"?"max-w-[254px]":"max-w-[320px]"} whitespace-nowrap ${selected.key==="payment_encashment"?"[&]:text-[9px]":""} ${selected.key==="spot_status"?"text-[8px]":"text-[9px]"} font-semibold uppercase leading-4 tracking-[0.01em] text-[#5673B0] max-sm:whitespace-normal`}><span className={selected.key==="payment_encashment"?"block h-5 whitespace-nowrap":""}>{field.label}{field.optional?"":" *"}</span>
            {field.type==="boolean"||field.type==="yesno"?(
<CustomerClaimBooleanChoice compact name={field.key} kind={field.type} value={typeof milestone?.details?.[field.key]==="boolean"?String(milestone.details[field.key]):typeof milestone?.details?.[field.key]==="string"?String(milestone.details[field.key]):""}/>
            ):field.type==="date" ? (
              <CustomerDateInput name={field.key} label={field.label} required={!field.optional} compact placeholder={selected.key==="vehicle_delivery"?"Select date":undefined}
                defaultValue={typeof milestone?.details?.[field.key]==="string"?String(milestone.details[field.key]):""}
                className="mt-1 h-[34px] rounded-[4px] border border-[#D9E3F0] text-[12px] font-semibold normal-case tracking-normal text-[#071D49]"/>
            ):(
              <input name={field.key} type={field.type} required={!field.optional} maxLength={field.type==="number"?undefined:500} min={field.type==="number"?"0":undefined} step={field.type==="number"?"0.01":undefined} defaultValue={typeof milestone?.details?.[field.key]==="string"||typeof milestone?.details?.[field.key]==="number"?String(milestone.details[field.key]):""} className="mt-1 block h-[34px] min-w-0 w-full rounded-[4px] border border-[#D9E3F0] bg-white px-3 text-[12px] font-semibold normal-case tracking-normal text-[#071D49]"/>
            )}
          </label>
        ))}
        {selected.key==="billing" ? <ExternalClaimBillUpload mode="customer" claimId={claim.id} accountId={account.id} documents={documents.filter(doc=>doc.document_type==="Final Workshop Bill")} reuploadRequestId={selectedRequest?.stage==="billing" ? selectedRequest.id : undefined} compact /> : null}
        </div></div>
      </CustomerClaimStageDraftForm>
  ) : null);
  const externalStageFooter = canEditStage ? <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-[#D9E3F0] pt-3"><CustomerClaimStageSubmit explicitSave formId="customer-claim-stage-details-form" variant="continue" label="Save Details" /></div> : null;
  if ((!external && completedInternalStages > 0) || (completedExternalJourney && (canEditStage || q.mode !== "edit") && !selectedRequest)) {
    const completedJourneyStages = completedExternalJourney ? INTERNAL_JOURNEY_STAGES.length : completedInternalStages;
    const allNineCompleted = completedJourneyStages === INTERNAL_JOURNEY_STAGES.length;
    const milestoneAmount = (stage: string, field: string) => milestones.find(item => item.milestone_key === stage)?.details?.[field];
    const policyCopy = allNineCompleted ? await findCustomerClaimPolicyCopy(createSupabaseAdminClient(), claim, account.id).catch(() => null) : null;
    return <div className={`customer-claim-ref-page ${allNineCompleted ? "customer-completed-claim-page" : "space-y-3"}`}>
      <CustomerClaimReuploadNotice requests={reuploadRequests} accountId={account.id} claimId={claim.id}/>
      <CustomerClaimReuploadFocus requestId={selectedRequest?.id ?? null}/>
      <CustomerClaimStageStrip
        claimId={claim.id}
        accountId={account.id}
        selectedKey={selected.key}
        currentKey={INTERNAL_JOURNEY_STAGES[currentIndex]?.key || "spot_intimation"}
        completedKeys={INTERNAL_JOURNEY_STAGES.slice(0,completedJourneyStages).map(stage=>stage.key)}
        hideStageNav
        externalClaimNumber={completedExternalJourney ? { value: claim.insurer_claim_no?.trim() || null, canAdd: canAddCompletedExternalClaimNumber } : undefined}
        completedFinancialSummary={allNineCompleted ? { estimate: milestoneAmount("claim_intimation", "estimate_amount"), claimNumber: claim.insurer_claim_no?.trim() || null, bill: milestoneAmount("billing", "bill_amount"), deliveryOrder: milestoneAmount("delivery_order", "do_amount"), received: milestoneAmount("payment_encashment", "payment_received_amount"), policyCopy: policyCopy ? { fileName: policyCopy.file_name } : null } : undefined}
        claimSummary={{
          controlNo:claim.claim_no,
          policyNo:claim.policy_no,
          makeModel:[claim.vehicle_make,claim.vehicle_model].filter(Boolean).join(" - ")||null,
          vehicleNo:claim.vehicle_no,
          lossDate:claim.accident_at,
          manufacturer:claim.vehicle_make,
          insurer:claim.insurer_name,
          policySource,
        }}
      />
      <CustomerInternalCompletedJourney
        claimId={claim.id}
        accountId={account.id}
        completedCount={completedJourneyStages}
        externalEditAvailable={completedExternalJourney && (canEditStage || selected.key === "spot_intimation" || selected.key === "claim_intimation")}
        externalStageForm={completedExternalJourney ? externalStageForm : undefined}
        externalStageFooter={completedExternalJourney ? externalStageFooter : undefined}
        selectedKey={selected.key}
        milestones={milestones}
        documents={documents}
        reuploadDocumentType={selectedRequest?.documentType}
        reuploadRequestId={selectedRequest?.id}
        reuploadStage={selectedRequest?.stage}
        spot={{
          accidentAt:claim.accident_at,
          spotAt:claim.spot_intimation_at,
          driverName:(preferCustomerSpot && descriptionDriverName)||(typeof spotDetails?.driver_name==="string"&&spotDetails.driver_name.trim())||descriptionDriverName||null,
          driverNumber:(preferCustomerSpot && descriptionDriverNumber)||(typeof spotDetails?.driver_phone==="string"&&spotDetails.driver_phone.trim())||descriptionDriverNumber||null,
          location:claim.accident_location,
          injury,
        }}
      />
    </div>;
  }
  if (q.mode !== "edit") redirect("/customer/claims/"+encodeURIComponent(claim.id)+"/stage/"+encodeURIComponent(selected.key)+"?account="+encodeURIComponent(account.id)+"&mode=edit");
  const editMode = true;
  const canUploadStage = selected.key==="spot_intimation" || selected.key==="claim_intimation";
  const allowEdit = canEditStage || canUploadStage;
  const copyAdmin = createSupabaseAdminClient();
  const availablePolicyCopy = canUploadStage && allowEdit
    ? await findLinkedClaimPolicyCopy(copyAdmin, claim).catch(() => null)
    : null;
  const canReusePolicyCopy = availablePolicyCopy
    ? !(await findExistingLinkedClaimCopy(copyAdmin, claim.id, account.id, availablePolicyCopy).catch(() => true))
    : false;
  return <div className="customer-claim-ref-page space-y-3">
    <CustomerClaimReuploadNotice requests={reuploadRequests} accountId={account.id} claimId={claim.id}/>
    <CustomerClaimReuploadFocus requestId={selectedRequest?.id ?? null}/>
    {q.saved==="claim_intimation" && selected.key==="work_approval" && external && milestones.some(item => item.milestone_key === "claim_intimation" && item.milestone_status === "completed") && !claim.insurer_claim_no?.trim()
      ? <CustomerInsurerClaimNumberPopup
          accountId={account.id}
          claimId={claim.id}
          destination={"/customer/claims/"+encodeURIComponent(claim.id)+"/stage/work_approval?account="+encodeURIComponent(account.id)+"&mode=edit"}
        />
      : null}
    <CustomerClaimStageStrip externalClaimNumber={external && (Boolean(claim.insurer_claim_no?.trim()) || activeIndex >= 3) ? {value:claim.insurer_claim_no?.trim() || null, canAdd:activeIndex >= 3 && claim.claim_service_mode === "self_managed" && milestones.some(item => item.milestone_key === "claim_intimation" && ["completed","not_applicable"].includes(item.milestone_status))} : undefined} claimId={claim.id} accountId={account.id} selectedKey={selected.key} currentKey={INTERNAL_JOURNEY_STAGES[currentIndex]?.key || "spot_intimation"} editMode claimSummary={{controlNo:claim.claim_no,policyNo:claim.policy_no,makeModel:[claim.vehicle_make,claim.vehicle_model].filter(Boolean).join(" - ")||null,vehicleNo:claim.vehicle_no,lossDate:claim.accident_at,manufacturer:claim.vehicle_make,insurer:claim.insurer_name,policySource}} completedKeys={INTERNAL_JOURNEY_STAGES.filter((stage,i)=>external?projection?.stages.some(x=>x.key===stage.key&&x.completed):i<(internal_projection?.completedStageCount??0)).map(stage=>stage.key)} />
    {!(editMode && canEditStage) ? <section className="overflow-hidden rounded-2xl border border-[#DFE8F4] bg-white">
      <h2 className="border-b border-[#D9E3F0] px-4 py-2 text-[14px] font-semibold text-[#071D49]">{selected.key==="spot_intimation"?"Accident & Spot Intimation Details":selected.label+" Details"}</h2>
      {selected.key==="spot_intimation" ? (
        <div className="grid gap-2 p-3 md:grid-cols-2 min-[1440px]:grid-cols-5">
          {([
            ["Accident Date & Time",claim.accident_at],
            ["Spot Intimation Date & Time",claim.spot_intimation_at||(typeof milestone?.details?.spot_intimation_at==="string"?milestone.details.spot_intimation_at:null)],
            ["Driver Name",preferCustomerSpot?descriptionDriverName||milestone?.details?.driver_name:milestone?.details?.driver_name||descriptionDriverName],
            ["Driver Number",preferCustomerSpot?descriptionDriverNumber||milestone?.details?.driver_phone:milestone?.details?.driver_phone||descriptionDriverNumber],
            ["Location",claim.accident_location||milestone?.details?.location],
          ] as Array<[string,unknown]>).map(([label,value])=>{
            const isDateTime=label==="Accident Date & Time"||label==="Spot Intimation Date & Time";
            const parsed=isDateTime&&typeof value==="string"&&value?new Date(value):null;
            const valid=parsed&&!Number.isNaN(parsed.getTime());
            const date=valid?new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Kolkata",day:"2-digit",month:"2-digit",year:"numeric"}).format(parsed):"";
            const time=valid?new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Kolkata",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(parsed):"";
            return <div key={label} className={isDateTime?"min-w-0 md:col-span-1 xl:col-span-1":"min-w-0"}>
              <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#174EA6]">{label}{isDateTime?<span className="ml-1 text-red-500">*</span>:null}</p>
              {isDateTime?<div className="grid h-[34px] grid-cols-2 overflow-hidden rounded-[4px] border border-[#CAD8EE] bg-white text-[12px] font-medium text-[#18345C]" aria-label={label+" saved date and time"}>
                <div className="flex min-w-0 items-center justify-between gap-1 border-r border-[#D9E3F0] px-2.5"><span className="truncate">{date||"DD/MM/YYYY"}</span><CalendarDays className="h-3.5 w-3.5 shrink-0 text-[#182B45]"/></div>
                <div className="flex min-w-0 items-center justify-between gap-1 px-2.5"><span className="truncate">{time||"HH:MM"}</span><Clock3 className="h-3.5 w-3.5 shrink-0 text-[#182B45]"/></div>
              </div>:<div className="flex h-[34px] items-center overflow-hidden rounded-[4px] border border-[#D9E3F0] bg-white px-3 text-[12px] font-medium text-[#071D49]">
                <span className="truncate" title={typeof value==="string"?value:""}>{typeof value==="string"&&value?value:"—"}</span>
              </div>}
            </div>;
          })}
          {injury ? <ClaimDriverInjurySummary injury={injury} className="md:col-span-2 min-[1440px]:col-span-5" /> : null}
        </div>
      ):(
        <div className={selected.key==="delivery_order"||selected.key==="work_approval"?"overflow-x-auto p-4":"p-4"}>
          {CUSTOMER_EXTERNAL_STAGE_FIELDS[selected.key] ? (
            <div className={`grid gap-3 ${selected.key==="work_approval"?"min-w-[900px] !grid-cols-5 items-start gap-2":selected.key==="delivery_order"?"min-w-[720px] grid-cols-[repeat(3,minmax(0,1fr))] items-start gap-2":"md:grid-cols-2"} ${selected.key==="delivery_order"?"":selected.key==="spot_status"?"lg:grid-cols-4":selected.key==="payment_encashment"?"lg:grid-cols-5":selected.key==="work_approval"?"!grid-cols-5":selected.key==="repair_ri"?"xl:grid-cols-3":selected.key==="billing"||selected.key==="vehicle_delivery"?"xl:grid-cols-2":"xl:grid-cols-4"}`}>
              {CUSTOMER_EXTERNAL_STAGE_FIELDS[selected.key].map(field=>{
                const value=milestone?.details?.[field.key];
                const present=value!==undefined&&value!==null&&value!=="";
                const normalized=typeof value==="string"?value.trim().toLowerCase():null;
                const display=present&&field.type==="date"&&typeof value==="string"?formatIndianDate(value)||String(value):present?(typeof value==="boolean"?(value?"Yes":"No"):normalized==="true"||normalized==="yes"?"Yes":normalized==="false"||normalized==="no"?"No":String(value)):"—";
                return <div key={field.key} className="min-w-0">
                  <p className="mb-1 whitespace-nowrap text-[9px] font-semibold uppercase tracking-[0.01em] text-[#5673B0] max-sm:whitespace-normal">{field.label}{field.optional?"":" *"}</p>
                  <div aria-label={field.label+" (read only)"} className="flex min-h-[34px] items-center gap-2 rounded-md border border-[#D9E3F0] bg-[#F1F4F9] px-3 py-1 text-[12px] font-medium text-[#536781]">
                    {!completed && activeIndex>currentIndex?<LockKeyhole aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]"/>:null}
                    <span className="min-w-0 break-words">{display}</span>
                  </div>
                </div>;
              })}
            </div>
          ) : milestone?.details && Object.entries(milestone.details).length ? <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {Object.entries(milestone.details).filter(([key,value])=>!["customer_visible_remarks","remarks","remark","stage_remarks","driver_injury_remarks"].includes(key)&&["string","number","boolean"].includes(typeof value)).map(([key,value])=><div key={key}>
              <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#174EA6]">{key.replace(/_/g," ")}</p>
              <div className="min-h-9 rounded-md border border-[#D9E3F0] bg-white px-3 py-2 text-[12px] font-medium text-[#071D49]">{typeof value==="boolean"?(value?"Yes":"No"):typeof value==="string"&&["true","false","yes","no"].includes(value.trim().toLowerCase())?(["true","yes"].includes(value.trim().toLowerCase())?"Yes":"No"):String(value)}</div>
            </div>)}
          </div>:<p className="text-[12px] text-[#64748B]">No details recorded for this stage yet.</p>}
          <p className="mt-3 flex items-center gap-2 text-[11px] text-[#536781]">{completed?<Check className="h-4 w-4 text-[#0A9B72]"/>:activeIndex===currentIndex?<Circle className="h-4 w-4 text-[#155EEF]"/>:<LockKeyhole className="h-4 w-4"/>}{completed?"Completed":activeIndex===currentIndex?"Current stage":"Upcoming stage"}</p>
        </div>
      )}
    </section> : null}
    {editMode && canEditStage ? externalStageForm : null}
    {selected.key==="billing" && external && !canEditStage && documents.some(doc=>doc.document_type==="Final Workshop Bill") ? <section className="rounded-xl border border-[#DCE3EC] bg-white p-4"><ExternalClaimBillUpload mode="customer" claimId={claim.id} accountId={account.id} readonly={!Boolean(selectedRequest?.stage==="billing")} reuploadRequestId={selectedRequest?.stage==="billing" ? selectedRequest.id : undefined} documents={documents.filter(doc=>doc.document_type==="Final Workshop Bill")} /></section> : null}
    {selected.key==="spot_intimation" ? <CustomerClaimEvidenceWorkspace documents={documents} claimId={claim.id} accountId={account.id} stage={selected.key} allowUpload={editMode} reuploadDocumentType={selectedRequest?.documentType} reuploadRequestId={selectedRequest?.id} canReusePolicyCopy={canReusePolicyCopy} voiceNote={<CustomerClaimVoiceRecorder claimId={claim.id} accountId={account.id} documents={documents} pairedLayout/>}/> : null}
    {selected.key==="spot_intimation" && completed && !canEditStage ? (
      <div className="flex flex-wrap items-center justify-end gap-2 rounded-xl border border-[#D9E6F7] bg-white px-4 py-3">
        <Link href={{pathname:"/customer/claims",query:{account:account.id}}} className="inline-flex min-h-10 items-center justify-center rounded-lg border border-[#B9CBE2] px-5 text-[12px] font-semibold text-[#174A87]">Cancel</Link>
        <form action={confirmCustomerSpotIntimationSaved}><input type="hidden" name="account" value={account.id}/><input type="hidden" name="claim" value={claim.id}/><button type="submit" className="inline-flex min-h-10 items-center justify-center rounded-lg bg-[#1253A7] px-6 text-[12px] font-bold text-white hover:bg-[#0B3884]">Save Details</button></form>
      </div>
    ) : null}
    {selected.key==="claim_intimation" ? <CustomerClaimDocumentGroups documents={documents} claimId={claim.id} accountId={account.id} stage={selected.key} showSaveDetails={false} allowUpload={editMode && external && canEditStage} reuploadDocumentType={selectedRequest?.documentType} reuploadRequestId={selectedRequest?.id} canReusePolicyCopy={canReusePolicyCopy} /> : null}
    {externalStageFooter}
  </div>;
}
