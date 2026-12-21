"use client";

import Link from "next/link";
import { useFullEndorsementEditor, type FullEndorsementContext } from "@/components/full-endorsement-editor-controls";
import { PolicyEndorsementEntryButton } from "@/components/policy-endorsement-entry-button";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { ArrowDown, ArrowLeft, ChevronDown, FileCheck2, FileText, HandCoins, MessageSquareText, Phone, RefreshCw, Trash2, Upload } from "lucide-react";
import { rejectIssuedLifePolicy } from "@/app/policies/life-issued-policy-reject-actions";
import { appendIssuedLifeHealthRemark, updateIssuedLifeHealthPolicy } from "@/app/policies/life-health-issued-policy-edit-actions";
import { addYearsByMode, nextInstallmentFrom, canonicalPaymentFrequency, type DateCalculationMode } from "@/lib/life-health-issued-schedule";
import { PolicyDateApprovalDialog } from "@/components/policy-date-approval-dialog";
import { needsPolicyDateApproval, policyDateDecision } from "@/lib/policy-date-rule";
import { updateIssuedLifeHealthCustomer } from "@/app/policies/life-health-issued-customer-edit-actions";
import { deleteIssuedLifeHealthDocument, replaceIssuedLifeHealthDocument, type LifeHealthIssuedDocument, type LifeHealthIssuedDocumentType } from "@/app/policies/life-health-issued-policy-document-actions";
import { StandardActivityStatusCard, type StandardActivityItem } from "@/components/standard-activity-status-card";

export type LifeHealthIssuedEditSource = { id:string; type:"POSP"|"MISP"|"SIBL / Partner"; label:string; code:string; mobile:string; rmName:string; rmCode:string };
export type LifeHealthIssuedEditInitial = { policyId:string; caseId:string; businessLine:"Life"|"Health"; sourcingDate:string; proposalDate:string; sourceId:string; customerAddress:string; pptEndDate:string; nextInstallmentDate:string; customerName:string; customerPhone:string; customerEmail:string; insurerId:string; productName:string; policyNumber:string; proposalNumber:string; ppt:string; pd:string; paymentFrequency:string; premiumAmount:string; paymentMode:string; remarks:string; startDate:string; endDate:string; finalPremium:string; sumInsured:string };
type CommercialBasis = "NET_PREMIUM_PERCENT"|"FIXED_AMOUNT";
type CommercialModal = "payin"|"payout"|null;
export type LifeHealthCommercialSummary = { payinEntered:boolean; payoutEntered:boolean; payinBasis:CommercialBasis; payinPercent:number; payinFixedAmount:number; insurerSchemeAmount:number; payoutBasis:CommercialBasis; payoutPercent:number; payoutFixedAmount:number; insurerPayin:number; partnerPayout:number; payinAfterTds:number; retention:number };
type Props = { initial:LifeHealthIssuedEditInitial; insurers:Array<{value:string;label:string}>; sources:LifeHealthIssuedEditSource[]; activityItems:StandardActivityItem[]; documents:LifeHealthIssuedDocument[]; commercialAccess:boolean; commercialSummary:LifeHealthCommercialSummary; historyActions?:ReactNode; showEndorsement?:boolean; endorsement?:FullEndorsementContext|null };
const inputClass = "h-9 min-w-0 w-full rounded-lg border border-[#D8DEE9] bg-white px-3 text-[11px] font-medium text-[#17203A] outline-none transition placeholder:text-[#98A2B3] hover:border-[#B8C2D1] focus:border-[#315B9A] focus:ring-2 focus:ring-[#DCE8FA] disabled:cursor-not-allowed disabled:bg-[#F8FAFC] disabled:text-[#64748B]";
const labelClass = "mb-1 flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.055em] text-[#475467]";
const frequencies = ["Monthly","Quarterly","Half Yearly","Annually","One Time"];
const modes = ["Cash","Cheque","NEFT/RTGS","UPI","Credit/Debit Card","Net Banking"];
const years = Array.from({length:100},(_,i)=>`${i+1} Year${i?"s":""}`);
const documentLabels: Array<[LifeHealthIssuedDocumentType,string]> = [["policy_copy","Policy Copy"],["proposal_form","Proposal Form"],["benefit_illustration","Illustration Form"],["premium_receipt","Payment Receipt"],["other_document","Other Form"]];

export function LifeHealthIssuedPolicyEditForm({ initial, insurers, sources, activityItems, documents, commercialAccess, commercialSummary, historyActions, showEndorsement=false, endorsement }: Props) {
  const router = useRouter();
  const [form,setForm] = useState(initial);
  const [infoTab,setInfoTab] = useState<"activity"|"remarks">("activity");
  const [infoExpanded,setInfoExpanded] = useState(false);
  const infoSectionRef=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(!infoExpanded)return;
    const closeOnOutside=(event:PointerEvent)=>{
      if(event.target instanceof Node&&!infoSectionRef.current?.contains(event.target))setInfoExpanded(false);
    };
    document.addEventListener("pointerdown",closeOnOutside);
    return ()=>document.removeEventListener("pointerdown",closeOnOutside);
  },[infoExpanded]);
  const [savedRemarks,setSavedRemarks] = useState(initial.remarks);
  const [remarksModalOpen,setRemarksModalOpen] = useState(false);
  const [remarkDraft,setRemarkDraft] = useState("");
  const [remarkError,setRemarkError] = useState<string|null>(null);
  const [remarkPending,startRemarkTransition] = useTransition();
  const endDateMode: DateCalculationMode = "minusOne";
  const pptEndDateMode: DateCalculationMode = "minusOne";
  const [dateApproval,setDateApproval] = useState<{id:string;key:string}|null>(null);
  const [dateApprovalOpen,setDateApprovalOpen] = useState(false);
  const initialSource = sources.find((source)=>source.id === initial.sourceId);
  const [intermediaryType,setIntermediaryType] = useState<LifeHealthIssuedEditSource["type"]>(initialSource?.type || "SIBL / Partner");
  const [documentState,setDocumentState] = useState(documents);
  const [commercialModal,setCommercialModal] = useState<CommercialModal>(null);
  const [commercial,setCommercial] = useState({
    payinBasis:commercialSummary.payinBasis,
    payinPercent:commercialSummary.payinPercent ? String(commercialSummary.payinPercent) : "",
    payinFixedAmount:commercialSummary.payinFixedAmount ? String(commercialSummary.payinFixedAmount) : "",
    insurerSchemeAmount:commercialSummary.insurerSchemeAmount ? String(commercialSummary.insurerSchemeAmount) : "",
    payoutBasis:commercialSummary.payoutBasis,
    payoutPercent:commercialSummary.payoutPercent ? String(commercialSummary.payoutPercent) : "",
    payoutFixedAmount:commercialSummary.payoutFixedAmount ? String(commercialSummary.payoutFixedAmount) : "",
  });
  const [error,setError] = useState<string|null>(null);
  const [rejectOpen,setRejectOpen]=useState(false);
  const [rejectReason,setRejectReason]=useState("");
  const [rejectError,setRejectError]=useState<string|null>(null);
  const [rejectPending,startReject]=useTransition();
  const [pending,startTransition] = useTransition();
  const [documentPending,startDocumentTransition] = useTransition();
  const availableSources = useMemo(()=>sources.filter((source)=>source.type === intermediaryType),[sources,intermediaryType]);
  const selectedSource = sources.find((source)=>source.id === form.sourceId);
  const approvalKey = form.sourcingDate+":"+form.policyNumber.trim().toUpperCase();
  const dateApprovalId = dateApproval?.key===approvalKey?dateApproval.id:null;
  const dateApprovalRequired=needsPolicyDateApproval(form.sourcingDate,initial.sourcingDate);
  const required = [form.sourcingDate,form.proposalDate,form.policyNumber,form.sourceId,form.customerName,form.customerPhone,form.insurerId,form.productName,form.proposalNumber,form.paymentFrequency,form.premiumAmount,form.paymentMode,form.startDate,form.finalPremium];
  const completion = Math.round(required.filter(Boolean).length/required.length*100);
  const commercialCalculations = useMemo(()=>{
    const premium = Number(form.finalPremium || 0);
    const payinBase = commercial.payinBasis === "FIXED_AMOUNT" ? Number(commercial.payinFixedAmount || 0) : premium * Number(commercial.payinPercent || 0) / 100;
    const totalPayin = payinBase + Number(commercial.insurerSchemeAmount || 0);
    const tds = totalPayin * 0.10;
    const payinAfterTds = totalPayin - tds;
    const totalPayout = commercial.payoutBasis === "FIXED_AMOUNT" ? Number(commercial.payoutFixedAmount || 0) : premium * Number(commercial.payoutPercent || 0) / 100;
    return { payinBase, totalPayin, tds, payinAfterTds, totalPayout, retention:payinAfterTds-totalPayout };
  },[commercial,form.finalPremium]);
  const fullEndorsement=useFullEndorsementEditor(initial.policyId,endorsement,commercialAccess,pending,{premium:Number(form.finalPremium||0),payin:commercialCalculations.totalPayin,payout:commercialCalculations.totalPayout},Boolean(historyActions));
  const pptSinglePay=form.ppt.trim().toLowerCase().includes("single");
  const oneTimePayment=canonicalPaymentFrequency(form.paymentFrequency)==="One Time";
  const policyNumberChanged=form.policyNumber.trim().toUpperCase()!==initial.policyNumber.trim().toUpperCase();
  const set = <K extends keyof LifeHealthIssuedEditInitial>(key:K,value:LifeHealthIssuedEditInitial[K])=>setForm((current)=>{
    const next={...current,[key]:value};
    if(key==="startDate"||key==="pd"||key==="ppt"||key==="paymentFrequency"){
      if(key==="startDate"||key==="pd") next.endDate=addYearsByMode(next.startDate,next.pd,endDateMode);
      if(key==="startDate"||key==="ppt") next.pptEndDate=next.ppt.trim().toLowerCase().includes("single")?"":addYearsByMode(next.startDate,next.ppt,pptEndDateMode);
      if(key==="startDate"||key==="paymentFrequency") next.nextInstallmentDate=nextInstallmentFrom(next.startDate,next.paymentFrequency);
    }
    return next;
  });
  useEffect(()=>{
    if(!commercialModal)return;
    const previous=document.body.style.overflow;
    document.body.style.overflow="hidden";
    const close=(event:KeyboardEvent)=>{if(event.key==="Escape")setCommercialModal(null)};
    window.addEventListener("keydown",close);
    return()=>{document.body.style.overflow=previous;window.removeEventListener("keydown",close)};
  },[commercialModal]);
  const updateCommercial=(key:string,value:string)=>setCommercial((current)=>({...current,[key]:value}));
  function saveRemark() {
    if (!remarkDraft.trim() || remarkPending) return;
    setRemarkError(null);
    startRemarkTransition(async () => {
      try {
        const data = new FormData();
        data.set("policyId",form.policyId);
        data.set("caseId",form.caseId);
        data.set("newRemark",remarkDraft.trim());
        const result = await appendIssuedLifeHealthRemark(data);
        if (!result.ok) { setRemarkError(result.error); return; }
        setSavedRemarks(result.remarks);
        setRemarkDraft("");
        setRemarksModalOpen(false);
        setInfoTab("remarks");
        setInfoExpanded(true);
        router.refresh();
      } catch { setRemarkError("Could not add the remark. Reload to check whether it was saved before retrying."); }
    });
  }
  const changeCommercialBasis=(side:"payin"|"payout",basis:CommercialBasis)=>{
    if(side==="payin")setCommercial((current)=>({...current,payinBasis:basis,payinPercent:basis==="FIXED_AMOUNT"?"":current.payinPercent,payinFixedAmount:basis==="NET_PREMIUM_PERCENT"?"":current.payinFixedAmount}));
    else setCommercial((current)=>({...current,payoutBasis:basis,payoutPercent:basis==="FIXED_AMOUNT"?"":current.payoutPercent,payoutFixedAmount:basis==="NET_PREMIUM_PERCENT"?"":current.payoutFixedAmount}));
  };

  function changeIntermediaryType(value: LifeHealthIssuedEditSource["type"]) {
    setIntermediaryType(value);
    const first = sources.find((source)=>source.type === value);
    if (first) set("sourceId", first.id);
  }

  function save(approvalConfirmed = false) {
    if(["invalid","future"].includes(policyDateDecision(form.sourcingDate))){setError("Choose a valid policy issuance date in the current or an earlier month.");return;}
    if(required.some(value=>!String(value??"").trim())){setError("Complete all required policy fields before requesting approval.");return;}
    if(policyNumberChanged&&dateApprovalRequired){setError("Save the policy-number change first, then request separate OTP approval for the issuance-date change.");return;}
    if(policyNumberChanged&&!window.confirm("Change the issued policy number from "+initial.policyNumber+" to "+form.policyNumber.trim().toUpperCase()+"? This will update the Policy Register and must be unique."))return;
    if(!form.policyNumber.trim()){setError("Policy number is required.");return;}
    if(dateApprovalRequired){if(!approvalConfirmed){setDateApprovalOpen(true);return;}if(!dateApprovalId){setDateApprovalOpen(true);return;}setDateApprovalOpen(false);}
    const data = new FormData(); Object.entries(form).forEach(([key,value])=>data.set(key,value));
    if(policyNumberChanged)data.set("confirmPolicyNumberChange","true");
    if(dateApprovalId)data.set("dateApprovalId",dateApprovalId);
    Object.entries(commercial).forEach(([key,value])=>data.set(key,String(value)));
    setError(null);
    startTransition(async()=>{
      try {
        if(endorsement){const prepared=await fullEndorsement.prepare();if(!prepared.ok){setError(prepared.error);return;}data.set("confirmPolicyNumberChange","true");const result=await updateIssuedLifeHealthPolicy(data,prepared.reference);if(!result.ok){setError(result.error);return;}router.push(`/policies/${form.policyId}/edit?endorsement_saved=1`);router.refresh();return;}
        const customerResult = await updateIssuedLifeHealthCustomer(data);
        if (!customerResult.ok) { setError(customerResult.error); return; }
        const result = await updateIssuedLifeHealthPolicy(data);
        if (!result.ok) { setError(result.error); return; }
        router.push(`/policies?success=policy_updated&policy_id=${encodeURIComponent(form.policyId)}`); router.refresh();
      } catch (cause) {
        console.error("Life/Health issued policy update failed",cause);
        setError("Unable to save this policy. Please retry or contact support.");
      }
    });
  }

  function confirmReject() {
    if(!rejectReason.trim()||rejectPending)return;
    setRejectError(null);
    startReject(async()=>{
      try {
        const result=await rejectIssuedLifePolicy(form.policyId,form.caseId,rejectReason);
        if(!result.ok){setRejectError(result.error);return;}
        setRejectOpen(false);
        router.replace("/policies/life-health-cases?status=rejected");
        router.refresh();
      }catch{setRejectError("Rejection failed. Refresh and verify the policy status before retrying.");}
    });
  }

  function removeDocument(type: LifeHealthIssuedDocumentType, label: string) {
    if (documentPending || !window.confirm(`Delete the saved ${label}? This cannot be undone.`)) return;
    setError(null);
    const data = new FormData();
    data.set("policyId", form.policyId);
    data.set("caseId", form.caseId);
    data.set("documentType", type);
    startDocumentTransition(async () => {
      try {
        const result = await deleteIssuedLifeHealthDocument(data);
        if (!result.ok) { setError(result.error); return; }
        setDocumentState((current) => current.filter((item) => item.type !== type));
        router.refresh();
      } catch (cause) {
        console.error("Life/Health issued policy document delete request failed", cause);
        setError("Unable to delete the document. Reload the page to check its status before retrying.");
      }
    });
  }

  function uploadDocument(type:LifeHealthIssuedDocumentType,file:File|undefined) {
    if (!file) return;
    setError(null);
    if (file.size <= 0) { setError("Choose a non-empty document."); return; }
    if (file.size > 20 * 1024 * 1024) { setError("Document must be 20 MB or smaller. Compress the document and try again."); return; }
    if (!["application/pdf","image/jpeg","image/png","image/webp"].includes(file.type)) { setError("Upload a PDF, JPG, PNG or WebP document."); return; }
    const data = new FormData(); data.set("policyId",form.policyId); data.set("caseId",form.caseId); data.set("documentType",type); data.set("file",file);
    startDocumentTransition(async()=>{
      try {
        const result = await replaceIssuedLifeHealthDocument(data);
        if (!result.ok) { setError(result.error); return; }
        if (result.document) setDocumentState((current)=>[...current.filter((item)=>item.type!==type),result.document!]);
        router.refresh();
      } catch (cause) {
        console.error("Life/Health issued policy upload request failed",cause);
        setError(/UnrecognizedActionError|Server Action .* was not found|unexpected response was received from the server/i.test(cause instanceof Error ? `${cause.name} ${cause.message}` : String(cause)) ? "The portal was updated. Reload the page, check whether the document uploaded, then retry if needed." : "Document upload request failed. Reload this page before retrying; if the problem continues, contact support.");
      }
    });
  }

  return <div className="mx-auto max-w-[1480px] pb-8">
    <div className="relative isolate overflow-hidden rounded-xl bg-gradient-to-r from-[#0B2864] via-[#16468D] to-[#0B326D] px-3 py-3 text-white shadow-sm sm:px-4">
      <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-[8%] -z-10 w-[42%] -skew-x-[38deg] bg-[linear-gradient(90deg,transparent_0%,transparent_18%,rgba(90,155,240,0.14)_18%,rgba(90,155,240,0.14)_42%,transparent_42%,transparent_62%,rgba(90,155,240,0.09)_62%,rgba(90,155,240,0.09)_82%,transparent_82%)]"/>
      <div className="flex min-h-[48px] flex-wrap items-center gap-x-4 gap-y-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-[#E7EFFB] text-[#174B90]"><FileCheck2 aria-hidden="true" className="h-6 w-6"/></span>
          <div className="min-w-0 border-l border-white/25 pl-3">
            <h1 className="text-[11px] font-semibold text-[#D9E8FB]">{endorsement?"Process as Endorsement":historyActions?"Endorsement Policy Details":"Edit Policy"}</h1>
            <p className="break-words text-[16px] font-bold leading-tight">{form.policyNumber || "Policy number pending"}</p>
          </div>
        </div>
        <div className="min-w-0 border-l border-white/25 pl-3">
          <p className="text-[10px] font-medium text-[#C3D9F5]">Customer</p>
          <p className="break-words text-[12px] font-semibold">{form.customerName}</p>
        </div>
        <div className="shrink-0 border-l border-white/25 pl-3">
          <p className="text-[10px] font-medium text-[#C3D9F5]">Policy Type</p>
          <p className="text-[12px] font-semibold">{form.businessLine}</p>
        </div>
        <div className="shrink-0 border-l border-white/25 pl-3"><span className="inline-flex rounded-full bg-[#D3F2E8] px-3 py-1 text-[10px] font-bold text-[#145C49]">ISSUED</span></div>
        <div className="ml-auto flex shrink-0 flex-wrap items-center justify-end gap-2">
          {showEndorsement?<PolicyEndorsementEntryButton policyId={initial.policyId} disabled={pending||documentPending}/>:null}
          <Link href="/policies" className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg bg-white px-3 text-[11px] font-semibold text-[#17365D] transition hover:bg-[#E7EFFB] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"><ArrowLeft aria-hidden="true" className="h-4 w-4"/>Back</Link>
        </div>
      </div>
    </div>
    <div className="mt-3 space-y-3">
        <Section number="01" title="Policy source & ownership">
          <div className="col-span-full grid gap-2.5 md:grid-cols-2 xl:grid-cols-5">
          <Field label="Proposal date" type="date" value={form.proposalDate} onChange={(v)=>set("proposalDate",v)} required/>
          <Field label="Policy issuance date" type="date" value={form.sourcingDate} onChange={(v)=>set("sourcingDate",v)} required/>
          <Select label="Policy type" value={form.businessLine} onChange={(v)=>set("businessLine",v as "Life"|"Health")} options={endorsement?[initial.businessLine]:["Life","Health"]}/>
          <div><label className={labelClass}>Intermediary type <Req/></label><select className={inputClass} value={intermediaryType} onChange={(e)=>changeIntermediaryType(e.target.value as LifeHealthIssuedEditSource["type"])}><option>POSP</option><option>MISP</option><option>SIBL / Partner</option></select><div className="flex flex-wrap gap-x-4 gap-y-1"><Meta label="RM" value={selectedSource?.rmName||"—"}/><Meta label="Employee ID" value={selectedSource?.rmCode||"—"}/></div></div>
          <div><label className={labelClass}>Lead source <Req/></label><select className={inputClass} value={form.sourceId} onChange={(e)=>set("sourceId",e.target.value)}>{availableSources.map((s)=><option key={s.id} value={s.id}>{s.label} · {s.code}</option>)}</select><div className="flex gap-3"><Meta label="ID" value={selectedSource?.code||"—"}/>{selectedSource?.mobile?<span className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-semibold text-[#244C73]"><Phone className="h-3 w-3"/>{selectedSource.mobile}</span>:null}</div></div>
          </div>
        </Section>
        <Section number="02" title="Customer / proposer"><div className="col-span-full grid gap-2.5 md:grid-cols-2 xl:grid-cols-5"><div><label className={labelClass}>Customer record</label><div className="grid h-9 grid-cols-2 rounded-lg border border-[#D8DEE9] bg-[#F8FAFC] p-1 text-[10px] font-semibold"><span className="grid place-items-center rounded-lg bg-[#17365D] text-white">Existing</span><span className="grid place-items-center text-[#98A2B3]">Linked</span></div></div><Field label="Client / proposer name" value={form.customerName} onChange={(v)=>set("customerName",v)} required/><Field label="Client mobile number" value={form.customerPhone} onChange={(v)=>set("customerPhone",v.replace(/\D/g,"").slice(0,10))} required/><Field label="Email" value={form.customerEmail} onChange={(v)=>set("customerEmail",v)}/><Field label="Address" value={form.customerAddress} onChange={(v)=>set("customerAddress",v)}/></div></Section>
        <Section number="03" title="Policy product & case details"><div><label className={labelClass}>Insurance company <Req/></label><select className={inputClass} value={form.insurerId} onChange={(e)=>set("insurerId",e.target.value)}>{insurers.map((i)=><option key={i.value} value={i.value}>{i.label}</option>)}</select></div><Field label="Product name" value={form.productName} onChange={(v)=>set("productName",v)}/><Field label="Case / proposal number" value={form.proposalNumber} onChange={(v)=>set("proposalNumber",v.toUpperCase())}/><Select label="PPT · Premium Paying Term" value={form.ppt} onChange={(v)=>set("ppt",v)} options={["Single Pay",...years]} optional/><Select label="PD · Policy Duration / Term" value={form.pd} onChange={(v)=>set("pd",v)} options={years} optional/><Select label="Payment frequency" value={form.paymentFrequency} onChange={(v)=>set("paymentFrequency",v)} options={frequencies}/></Section>
        <Section number="04" title="Issued policy details">
                  <div>
            <label className={labelClass}>Policy number <Req/></label>
            <input aria-label="Policy number" className={inputClass} value={form.policyNumber} onChange={event=>set("policyNumber",event.target.value.toUpperCase())}/>
          </div>
          <Field label="Policy start date" type="date" value={form.startDate} onChange={(v)=>set("startDate",v)} required/>
          <Field label="Policy end / maturity date" type="date" value={form.endDate} onChange={(v)=>set("endDate",v)}/>
          <div>{pptSinglePay?<div><label className={labelClass}>PPT end date</label><input className={inputClass} value="Not applicable · Single Pay" readOnly/></div>:<Field label="PPT end date" type="date" value={form.pptEndDate} onChange={v=>set("pptEndDate",v)}/>}</div>
          {oneTimePayment?<div><label className={labelClass}>Next installment date</label><input className={inputClass} value="Not applicable · One Time" readOnly/></div>:<Field label="Next installment date" type="date" value={form.nextInstallmentDate} onChange={v=>set("nextInstallmentDate",v)}/>}
          <Field label="Final premium" value={form.finalPremium} onChange={(v)=>set("finalPremium",v.replace(/[^0-9.]/g,""))} required/>
          <Field label="Sum assured / insured" value={form.sumInsured} onChange={(v)=>set("sumInsured",v.replace(/[^0-9.]/g,""))}/>
          <Field label="Case premium amount" value={form.premiumAmount} onChange={(v)=>set("premiumAmount",v.replace(/[^0-9.]/g,""))}/>
          <div className="min-w-0"><Select label="Payment mode" value={form.paymentMode} onChange={(v)=>set("paymentMode",v)} options={modes}/></div>
          <div className="min-w-0">
            <p className={labelClass}>Remarks</p>
            {endorsement?<textarea className={inputClass+" h-auto min-h-9 py-2"} value={form.remarks} onChange={e=>set("remarks",e.target.value)} />:<button type="button" onClick={()=>{setRemarkError(null);setRemarkDraft("");setRemarksModalOpen(true);}} className="flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-[#BFD3F5] bg-[#EEF4FF] px-4 text-[11px] font-semibold text-[#17365D] transition hover:bg-[#E3EEFF] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#315B9A]"><MessageSquareText className="h-4 w-4"/>Add Remark</button>}
          </div>
        </Section>
      <section aria-label="Onboarding summary" className="overflow-hidden rounded-2xl border border-[#D9E2F0] bg-white shadow-sm">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 border-b border-[#E5ECF5] bg-[#F8FAFC] px-4 py-3 sm:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
          <div className="min-w-0">
            <p className="text-[8px] font-bold uppercase tracking-[.08em] text-[#7A8799]">Policy status</p>
            <h2 className="mt-1 text-[13px] font-semibold text-[#17365D]">Onboarding summary</h2>
          </div>
          <div className="col-start-1 row-start-2 min-w-0 sm:col-start-2 sm:row-start-1">
            <p className="text-[8px] font-bold uppercase tracking-[.08em] text-[#667085]">Premium</p>
            <p className="mt-0.5 break-words text-[15px] font-semibold text-[#17365D]">{money(Number(form.finalPremium||0))}</p>
            <p className="mt-0.5 text-[9px] text-[#7A8799]">{form.paymentFrequency||"Frequency pending"} · {form.paymentMode||"Mode pending"}</p>
          </div>
          {commercialAccess?<div className="col-start-2 row-start-2 min-w-0 text-right sm:col-start-3 sm:row-start-1">
            <p className="text-[8px] font-bold uppercase tracking-[.08em] text-[#667085]">Projected retention</p>
            <p className={`mt-0.5 break-words text-[15px] font-semibold ${commercialCalculations.retention<0?"text-red-600":"text-[#17365D]"}`}>{money(commercialCalculations.retention)}</p>
            <p className="mt-0.5 text-[9px] text-[#98A2B3]">After 10% TDS</p>
          </div>:null}
          <span role="progressbar" aria-label="Onboarding completion" aria-valuemin={0} aria-valuemax={100} aria-valuenow={completion} className="relative col-start-2 row-start-1 grid h-11 w-11 shrink-0 place-items-center justify-self-end text-[11px] font-bold text-[#6D51DF] sm:col-start-4">
            <svg viewBox="0 0 48 48" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden="true">
              <circle cx="24" cy="24" r="20" fill="none" stroke="#EAE5FA" strokeWidth="4" />
              <circle cx="24" cy="24" r="20" fill="none" stroke="#6D51DF" strokeWidth="4" strokeLinecap="round" pathLength={100} strokeDasharray={`${completion} 100`} />
            </svg>
            <span className="relative">{completion}%</span>
          </span>
        </div>
        {commercialAccess?<CommercialStatus commercial={commercial} calculations={commercialCalculations} onOpen={setCommercialModal}/>:null}
      </section>
    </div>
    {error?<div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[10px] font-semibold text-red-700">{error}</div>:null}
    <div ref={infoSectionRef} className="mt-4 overflow-hidden rounded-2xl border border-[#DDE4EE] bg-white shadow-sm">
      <div className="flex min-h-12 cursor-pointer items-center gap-2 bg-[#F8FAFC] px-3 py-2" aria-label="Activity status and remarks" onClick={()=>setInfoExpanded(current=>!current)}>
        <button type="button" aria-pressed={infoTab==="activity"} aria-expanded={infoExpanded&&infoTab==="activity"} aria-controls="issued-policy-info-panel" onClick={(event)=>{event.stopPropagation();setInfoExpanded(current=>infoTab==="activity"?!current:true);setInfoTab("activity");}} className={`rounded-xl px-4 py-2.5 text-[11px] font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#17365D] ${infoTab==="activity"?"bg-[#17365D] text-white shadow-sm":"text-[#667085] hover:bg-white hover:text-[#17365D]"}`}>Activity Status</button>
        <button type="button" aria-pressed={infoTab==="remarks"} aria-expanded={infoExpanded&&infoTab==="remarks"} aria-controls="issued-policy-info-panel" onClick={(event)=>{event.stopPropagation();setInfoExpanded(current=>infoTab==="remarks"?!current:true);setInfoTab("remarks");}} className={`rounded-xl px-4 py-2.5 text-[11px] font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#17365D] ${infoTab==="remarks"?"bg-[#17365D] text-white shadow-sm":"text-[#667085] hover:bg-white hover:text-[#17365D]"}`}>Remarks</button>
        <button type="button" className="ml-auto rounded-lg border border-[#D6E2F0] bg-white px-3 py-2 text-[10px] font-semibold text-[#17365D]" aria-expanded={infoExpanded} aria-controls="issued-policy-info-panel" aria-label={infoExpanded?"Collapse Activity Status and Remarks":"Expand Activity Status and Remarks"} onClick={(event)=>{event.stopPropagation();setInfoExpanded(current=>!current);}}><ChevronDown className={`h-4 w-4 transition-transform ${infoExpanded?"rotate-180":""}`} aria-hidden="true"/></button>
      </div>
      {infoExpanded?<div id="issued-policy-info-panel" role="region" aria-label={infoTab==="activity"?"Activity Status":"Remarks"} className="border-t border-[#E6EBF1] p-3">{infoTab==="activity"?<StandardActivityStatusCard items={activityItems} emptyText="Activity not recorded" embedded/>:<div className="rounded-xl border border-[#DDE4EE] bg-[#FBFCFE] p-4"><p className="whitespace-pre-wrap break-words text-[11px] leading-5 text-[#17365D]">{savedRemarks.trim()||"No remarks added yet."}</p></div>}</div>:null}
    </div>
    <section aria-label="Policy documents" className="mt-3 overflow-hidden rounded-2xl border border-[#DDE4EE] bg-white shadow-sm"><div className="border-b border-[#E5ECF5] px-4 py-3"><h2 className="text-[12px] font-semibold text-[#17365D]">Documents</h2></div>
      {endorsement?<div className="p-4">{fullEndorsement.controls}</div>:<div className="flex flex-wrap items-center gap-2 p-4">{documentLabels.map(([type,label])=>{const doc=documentState.find((item)=>item.type===type);return <div key={type} className="relative">{doc?<div className={`inline-flex h-10 overflow-hidden rounded-xl border border-[#A9DCC2] bg-[#F0FBF5] text-[#168653] ${documentPending?"opacity-70":""}`}><a href={doc.viewUrl||undefined} target="_blank" rel="noreferrer" title={doc.fileName} aria-label={`Open ${doc.fileName}`} className={`inline-flex max-w-[220px] min-w-0 items-center gap-2 px-3 text-[10px] font-semibold transition ${doc.viewUrl?"hover:bg-[#E7F8EF]":"pointer-events-none opacity-50"}`}><FileText className="h-4 w-4 shrink-0"/><span className="truncate">{doc.fileName}</span></a><button type="button" aria-label={`Delete ${label}`} title={`Delete ${label}`} disabled={documentPending} onClick={()=>removeDocument(type,label)} className="grid w-9 shrink-0 place-items-center border-l border-[#A9DCC2] bg-white text-red-600 transition hover:bg-red-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-500 disabled:cursor-not-allowed disabled:opacity-50"><Trash2 className="h-3.5 w-3.5" aria-hidden="true"/></button><label title={`Replace ${label}`} aria-label={`Replace ${label}`} className={`grid w-9 shrink-0 place-items-center border-l border-[#A9DCC2] transition ${documentPending?"cursor-wait opacity-50":"cursor-pointer hover:bg-[#E7F8EF]"}`}><RefreshCw className="h-3.5 w-3.5"/><input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="hidden" disabled={documentPending} onChange={(e)=>uploadDocument(type,e.target.files?.[0])}/></label></div>:<label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-[#BFD3F5] px-3 text-[10px] font-semibold text-[#1859B7] hover:bg-[#F5F9FF]"><Upload className="h-4 w-4"/>{documentPending?"Uploading…":`Add ${label}`}<input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="hidden" disabled={documentPending} onChange={(e)=>uploadDocument(type,e.target.files?.[0])}/></label>}</div>})}</div>}
    </section>
    <div className="mt-3 flex flex-wrap justify-end gap-2 rounded-xl border border-[#DDE4EE] bg-white px-4 py-3">{historyActions}<Link href="/policies" className="rounded-xl border border-[#CBD5E1] px-4 py-2.5 text-[10px] font-semibold">Cancel</Link>{form.businessLine==="Life"&&!endorsement&&!historyActions?<button type="button" onClick={()=>setRejectOpen(true)} disabled={pending||documentPending||rejectPending} className="rounded-xl border border-red-300 bg-red-50 px-4 py-2.5 text-[10px] font-bold text-red-700 hover:bg-red-100 disabled:opacity-50">Reject Policy</button>:null}<button type="button" onClick={()=>save()} disabled={pending||documentPending} className="rounded-xl bg-[#17365D] px-5 py-2.5 text-[10px] font-bold text-white disabled:opacity-60">{pending?"Saving changes…":endorsement?"Save Changes":"Save Policy Changes"}</button></div>
    {rejectOpen&&typeof document!=="undefined"?createPortal(<div className="fixed inset-0 z-[9999] grid h-[100dvh] w-screen place-items-center bg-[#101828]/60 p-4" role="presentation"><div role="dialog" aria-modal="true" aria-labelledby="reject-issued-life-title" className="w-full max-w-[480px] rounded-2xl bg-white shadow-2xl"><div className="border-b border-[#E6ECF5] px-5 py-4"><h2 id="reject-issued-life-title" className="text-[15px] font-bold text-[#17365D]">Reject Life Policy?</h2><p className="mt-1 text-[11px] text-[#667085]">This policy will leave the active Policy Register and its case will move to Rejected. The policy history and documents will be retained.</p></div><div className="space-y-2 p-5"><label htmlFor="issued-life-rejection-reason" className="text-[10px] font-bold text-[#475467]">Reason for rejection *</label><textarea id="issued-life-rejection-reason" autoFocus rows={4} maxLength={2000} value={rejectReason} onChange={e=>setRejectReason(e.target.value)} placeholder="Enter the reason for rejecting this policy..." className="w-full resize-y rounded-xl border border-[#CBD5E1] bg-white px-3 py-2.5 text-[12px] text-[#17203A] outline-none focus:border-[#315B9A] focus:ring-2 focus:ring-[#DCE8FA]"/>{rejectError?<p role="alert" className="text-[11px] font-semibold text-red-700">{rejectError}</p>:null}</div><div className="flex justify-end gap-2 border-t border-[#E6ECF5] bg-[#F8FAFC] p-4"><button type="button" disabled={rejectPending} onClick={()=>{setRejectOpen(false);setRejectReason("");setRejectError(null)}} className="rounded-xl border border-[#CBD5E1] bg-white px-4 py-2.5 text-[10px] font-semibold">Cancel</button><button type="button" disabled={rejectPending||!rejectReason.trim()} onClick={confirmReject} className="rounded-xl bg-[#C42B31] px-5 py-2.5 text-[10px] font-bold text-white disabled:opacity-50">{rejectPending?"Rejecting…":"Confirm Reject"}</button></div></div></div>,document.body):null}
    {dateApprovalOpen&&dateApprovalRequired?<PolicyDateApprovalDialog issuanceDate={form.sourcingDate} policyNumber={form.policyNumber} operation="edit" existingPolicyId={form.policyId} intermediaryCode={selectedSource?.code} verifiedApprovalId={dateApprovalId} onApproved={id=>setDateApproval(id?{id,key:approvalKey}:null)} onClose={()=>setDateApprovalOpen(false)} onConfirm={()=>save(true)} submitting={pending}/>:null}
    {remarksModalOpen&&typeof document!=="undefined"?createPortal(<div className="fixed inset-0 z-[9999] grid h-[100dvh] w-screen place-items-center bg-[#071D49]/60 p-3 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Add policy remark"><div className="w-full max-w-[520px] overflow-hidden rounded-2xl border border-[#D9E2F0] bg-white shadow-2xl"><div className="flex items-center justify-between border-b border-[#E6EBF2] px-5 py-4"><h2 className="text-[14px] font-bold text-[#17365D]">Add Remark</h2><button type="button" aria-label="Close remark popup" onClick={()=>setRemarksModalOpen(false)} disabled={remarkPending} className="rounded-lg px-2 py-1 text-lg text-[#667085] hover:bg-[#F8FAFC]">×</button></div><div className="space-y-3 p-5"><p className="text-[10px] text-[#667085]">Saved remarks are read-only. A new remark is appended to the history.</p><textarea autoFocus aria-label="New remark" rows={5} maxLength={2000} value={remarkDraft} onChange={e=>setRemarkDraft(e.target.value)} placeholder="Write a new remark…" className="w-full resize-y rounded-xl border border-[#D8DEE9] p-3 text-[11px] text-[#17203A] outline-none focus:border-[#315B9A] focus:ring-2 focus:ring-[#DCE8FA]"/>{remarkError?<p role="alert" className="text-[10px] text-red-600">{remarkError}</p>:null}</div><div className="flex justify-end gap-2 border-t border-[#E6EBF2] bg-[#F8FAFC] p-4"><button type="button" onClick={()=>setRemarksModalOpen(false)} disabled={remarkPending} className="rounded-xl border border-[#CBD5E1] px-4 py-2.5 text-[10px] font-semibold">Cancel</button><button type="button" onClick={saveRemark} disabled={remarkPending||!remarkDraft.trim()} className="rounded-xl bg-[#17365D] px-5 py-2.5 text-[10px] font-bold text-white disabled:opacity-50">{remarkPending?"Adding…":"Add Remark"}</button></div></div></div>,document.body):null}
    {commercialModal==="payin"?<ProjectedPayinModal commercial={commercial} update={updateCommercial} calculations={commercialCalculations} onBasisChange={(basis)=>changeCommercialBasis("payin",basis)} onClose={()=>setCommercialModal(null)}/>:null}
    {commercialModal==="payout"?<PartnerPayoutModal commercial={commercial} update={updateCommercial} calculations={commercialCalculations} onBasisChange={(basis)=>changeCommercialBasis("payout",basis)} onClose={()=>setCommercialModal(null)}/>:null}
  </div>;
}

function money(value:number){return new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(Number.isFinite(value)?value:0)}
function CommercialStatus({commercial,calculations,onOpen}:{commercial:{payinBasis:CommercialBasis;payinPercent:string;payinFixedAmount:string;insurerSchemeAmount:string;payoutBasis:CommercialBasis;payoutPercent:string;payoutFixedAmount:string};calculations:{payinBase:number;totalPayin:number;tds:number;payinAfterTds:number;totalPayout:number;retention:number};onOpen:(modal:CommercialModal)=>void}){
  const payinDetail=commercial.payinBasis==="FIXED_AMOUNT"?"Fixed amount":`${commercial.payinPercent||"0"}% of Net Premium`;
  const payoutDetail=commercial.payoutBasis==="FIXED_AMOUNT"?"Fixed amount":`${commercial.payoutPercent||"0"}% of Net Premium`;
  return <div className="px-3 py-3 sm:px-4">
    <div className="mb-2 flex items-center gap-2"><HandCoins className="h-3.5 w-3.5 text-[#315B9A]"/><p className="text-[8px] font-bold uppercase tracking-[0.09em] text-[#667085]">Payin–Payout</p></div>
    <div className="grid grid-cols-2 gap-2.5">
      <CommercialSummaryButton label="Insurer Pay-in" value={calculations.totalPayin} detail={payinDetail} onClick={()=>onOpen("payin")} kind="payin"/>
      <CommercialSummaryButton label="Partner Payout" value={calculations.totalPayout} detail={payoutDetail} onClick={()=>onOpen("payout")} kind="payout"/>
    </div>
  </div>;
}
function CommercialSummaryButton({label,value,detail,onClick,kind}:{label:string;value:number;detail:string;onClick:()=>void;kind:"payin"|"payout"}){
  const payin=kind==="payin";
  return <button type="button" onClick={onClick} aria-label={`Edit ${label}`} className={`min-w-0 rounded-xl border px-2.5 py-2 text-left transition hover:brightness-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#315B9A] sm:px-3 ${payin?"border-[#D1E6E3] bg-[#F3FAF9]":"border-[#E1D9EF] bg-[#FAF8FE]"}`}>
    <span className="flex min-w-0 items-center gap-2">
      <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg ${payin?"bg-[#E4F7F5] text-[#11857E]":"bg-[#F0EAFE] text-[#6B54B6]"}`}>{payin?<ArrowDown className="h-3.5 w-3.5"/>:<HandCoins className="h-3.5 w-3.5"/>}</span>
      <span className="min-w-0 text-[10px] font-bold leading-4 text-[#17365D]">{label}</span>
    </span>
    <span className="mt-2 flex min-w-0 items-end justify-between gap-1.5">
      <span className="min-w-0"><span className="block break-words text-[11px] font-bold text-[#17365D]">{money(value)}</span><span className="mt-0.5 block break-words text-[8px] text-[#667085]">{detail}</span></span>
      <span className="shrink-0 text-[9px] font-bold text-[#315B9A]">Edit</span>
    </span>
  </button>;
}
function ProjectedPayinModal({commercial,update,calculations,onBasisChange,onClose}:{commercial:{payinBasis:CommercialBasis;payinPercent:string;payinFixedAmount:string;insurerSchemeAmount:string;payoutBasis:CommercialBasis;payoutPercent:string;payoutFixedAmount:string};update:(key:string,value:string)=>void;calculations:{payinBase:number;totalPayin:number;tds:number;payinAfterTds:number;totalPayout:number;retention:number};onBasisChange:(basis:CommercialBasis)=>void;onClose:()=>void}){return <CommercialModalShell title="Projected Insurer Pay-in" subtitle="Expected insurer income for this policy. This does not create billing or confirm the insurer's actual recognized pay-in." onClose={onClose}><div className="grid gap-3 sm:grid-cols-2"><ModalSelect label="Pay-in basis" value={commercial.payinBasis} onChange={(value)=>onBasisChange(value as CommercialBasis)} options={[["NET_PREMIUM_PERCENT","Net Premium %"],["FIXED_AMOUNT","Fixed Amount"]]}/>{commercial.payinBasis==="NET_PREMIUM_PERCENT"?<ModalField label="Pay-in %" type="number" min="0" max="100" step="0.01" value={commercial.payinPercent} onChange={(value)=>update("payinPercent",commercialNumeric(value))} placeholder="0.00"/>:<ModalField label="Projected pay-in amount" value={commercial.payinFixedAmount} onChange={(value)=>update("payinFixedAmount",commercialNumeric(value))} inputMode="decimal" placeholder="₹ 0.00"/>}<ModalField label="Insurer scheme / incentive" value={commercial.insurerSchemeAmount} onChange={(value)=>update("insurerSchemeAmount",commercialNumeric(value))} inputMode="decimal" placeholder="₹ 0.00"/><CalculatedField label="Base projected pay-in" value={moneyPrecise(calculations.payinBase)}/><CalculatedField label="Projected total pay-in" value={moneyPrecise(calculations.totalPayin)}/><CalculatedField label="TDS @ 10%" value={moneyPrecise(calculations.tds)}/><CalculatedField label="Pay-in after TDS" value={moneyPrecise(calculations.payinAfterTds)}/></div><p className="mt-4 rounded-xl border border-[#DCE6F2] bg-[#F8FAFD] px-3 py-2.5 text-[9px] leading-4 text-[#667085]">Blank means projected pay-in has not been entered. Entering 0 explicitly is valid and is preserved as an entered commercial value.</p></CommercialModalShell>}
function PartnerPayoutModal({commercial,update,calculations,onBasisChange,onClose}:{commercial:{payinBasis:CommercialBasis;payinPercent:string;payinFixedAmount:string;insurerSchemeAmount:string;payoutBasis:CommercialBasis;payoutPercent:string;payoutFixedAmount:string};update:(key:string,value:string)=>void;calculations:{payinBase:number;totalPayin:number;tds:number;payinAfterTds:number;totalPayout:number;retention:number};onBasisChange:(basis:CommercialBasis)=>void;onClose:()=>void}){return <CommercialModalShell title="Partner Payout" subtitle="Agreed payout for the Lead Source selected in Section 01. Payment approval, voucher and settlement remain in the partner-payment workflow." onClose={onClose}><div className="grid gap-3 sm:grid-cols-2"><ModalSelect label="Payout basis" value={commercial.payoutBasis} onChange={(value)=>onBasisChange(value as CommercialBasis)} options={[["NET_PREMIUM_PERCENT","Net Premium %"],["FIXED_AMOUNT","Fixed Amount"]]}/>{commercial.payoutBasis==="NET_PREMIUM_PERCENT"?<ModalField label="Payout %" type="number" min="0" max="100" step="0.01" value={commercial.payoutPercent} onChange={(value)=>update("payoutPercent",commercialNumeric(value))} placeholder="0.00"/>:<ModalField label="Agreed payout amount" value={commercial.payoutFixedAmount} onChange={(value)=>update("payoutFixedAmount",commercialNumeric(value))} inputMode="decimal" placeholder="₹ 0.00"/>}<CalculatedField label="Total agreed payout" value={moneyPrecise(calculations.totalPayout)}/><CalculatedField label="Projected retention" value={moneyPrecise(calculations.retention)} negative={calculations.retention<0}/></div><p className="mt-4 rounded-xl border border-[#E4DFF2] bg-[#FAF8FF] px-3 py-2.5 text-[9px] leading-4 text-[#667085]">The payout is tagged automatically to the intermediary type and code selected in Section 01. Negative retention is allowed as a commercial exception and is highlighted for finance review.</p></CommercialModalShell>}
function CommercialModalShell({title,subtitle,onClose,children}:{title:string;subtitle:string;onClose:()=>void;children:ReactNode}){if(typeof document==="undefined")return null;return createPortal(<div className="fixed inset-0 z-[9999] grid h-[100dvh] w-screen place-items-center overflow-hidden bg-[#071D49]/60 p-3 backdrop-blur-sm sm:p-5" role="dialog" aria-modal="true" aria-label={title}><div className="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-[560px] flex-col overflow-hidden rounded-2xl border border-white/60 bg-white shadow-[0_24px_80px_rgba(7,29,73,.4)]"><div className="flex shrink-0 items-start justify-between border-b border-[#E6EBF2] bg-[linear-gradient(135deg,#F8FAFD,#EEF4FB)] px-4 py-3.5 sm:px-5"><div className="min-w-0 pr-3"><p className="text-[14px] font-bold text-[#102A4C]">{title}</p><p className="mt-1 text-[9.5px] leading-4 text-[#667085]">{subtitle}</p></div><button type="button" onClick={onClose} aria-label="Close" className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-[#D8DEE9] bg-white text-[17px] text-[#475467] transition hover:bg-[#F8FAFC]">×</button></div><div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">{children}</div><div className="shrink-0 border-t border-[#E6EBF2] bg-[#F8FAFC] px-4 py-3 sm:px-5"><div className="flex justify-end"><button type="button" onClick={onClose} className="rounded-xl bg-[#17365D] px-5 py-2.5 text-[10px] font-bold text-white">Save & Close</button></div></div></div></div>,document.body)}
function ModalField({label,value,onChange,type="text",inputMode,placeholder,min,max,step}:{label:string;value:string;onChange:(value:string)=>void;type?:string;inputMode?:"decimal"|"numeric";placeholder?:string;min?:string;max?:string;step?:string}){return <div><label className={labelClass}>{label}</label><input className={inputClass} type={type} inputMode={inputMode} min={min} max={max} step={step} value={value} onChange={(e)=>onChange(e.target.value)} placeholder={placeholder}/></div>}
function ModalSelect({label,value,onChange,options}:{label:string;value:string;onChange:(value:string)=>void;options:Array<[string,string]>}){return <div><label className={labelClass}>{label}</label><select className={inputClass} value={value} onChange={(e)=>onChange(e.target.value)}>{options.map(([optionValue,optionLabel])=><option key={optionValue} value={optionValue}>{optionLabel}</option>)}</select></div>}
function CalculatedField({label,value,negative=false}:{label:string;value:string;negative?:boolean}){return <div><label className={labelClass}>{label}</label><div className={`grid h-10 w-full items-center rounded-xl border border-[#D8DEE9] bg-[#F8FAFC] px-3 text-[11px] font-semibold ${negative?"text-red-600":"text-[#17203A]"}`}>{value}</div></div>}
function commercialNumeric(value:string){const cleaned=value.replace(/[^0-9.]/g,"");const [whole,...rest]=cleaned.split(".");return rest.length?`${whole}.${rest.join("").slice(0,2)}`:whole}
function moneyPrecise(value:number){return new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2}).format(Number.isFinite(value)?value:0)}
function Section({number,title,children}:{number:string;title:string;children:React.ReactNode}){return <section className="overflow-hidden rounded-xl border border-[#D9E2F0] bg-white shadow-sm"><div className="flex items-center gap-2.5 border-b border-[#E5ECF5] px-3 py-2"><span className="grid h-8 w-8 place-items-center rounded-lg bg-[#17365D] text-[10px] font-bold text-white">{number}</span><h2 className="text-[12px] font-semibold text-[#17365D]">{title}</h2></div><div className="grid gap-2.5 p-3 md:grid-cols-2 xl:grid-cols-5">{children}</div></section>}
function Field({label,value,onChange,type="text",disabled=false,required=false}:{label:string;value:string;onChange?:(v:string)=>void;type?:string;disabled?:boolean;required?:boolean}){return <div><label className={labelClass}>{label}{required?<Req/>:null}</label><input type={type} className={inputClass} value={value} onChange={(e)=>onChange?.(e.target.value)} disabled={disabled}/></div>}
function Select({label,value,onChange,options,optional=false}:{label:string;value:string;onChange:(v:string)=>void;options:string[];optional?:boolean}){return <div><label className={labelClass}>{label}{optional?null:<Req/>}</label><select className={inputClass} value={value} onChange={(e)=>onChange(e.target.value)}>{optional?<option value="">Select term</option>:null}{options.map((o)=><option key={o} value={o}>{o}</option>)}</select></div>}
function Meta({label,value}:{label:string;value:string}){return <span className="mt-1.5 text-[10px] font-semibold text-[#244C73]"><span className="mr-1 text-[8px] uppercase text-[#7A8799]">{label}</span>{value}</span>}
function Req(){return <span className="text-red-500">*</span>}