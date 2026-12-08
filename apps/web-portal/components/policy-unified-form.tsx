"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import motionStyles from "./policy-form-motion.module.css";
import { displayPolicyMoney } from "@/lib/policy-money-precision";
import { normalizePolicyIdentifier, normalizePolicyIdentifierFields } from "@/lib/policy-identifier-normalization";
import { ArrowDownToLine, CheckCircle2, ChevronRight, HandCoins, IndianRupee, Phone } from "lucide-react";
import { savePolicyIntakeOnboardingDraft, type PolicyIntakeDraft } from "@/app/policy-intakes/handoff-actions";
import type { NiaPrintedPremiumReference } from "@/lib/policy-n8n-onboarding-premium";
import { PolicyDateApprovalDialog } from "@/components/policy-date-approval-dialog";
import { needsPolicyDateApproval, policyDateDecision } from "@/lib/policy-date-rule";
import { lookupPolicyRegistrationRc, type PolicyRcReview } from "@/app/policies/authbridge-rc-actions";
import { findOwnershipEndorsementCandidates, type OwnershipEndorsementCandidate } from "@/app/policies/ownership-endorsement-actions";
import { prepareEndorsementCopy } from "@/app/policies/endorsement-upload-actions";
import { resolvePolicyEditEndorsementIntake } from "@/app/policies/policy-edit-endorsement-actions";
import { updatePolicyOnboarding, type PolicyEditPayload, type EndorsementConversion } from "@/app/policies/policy-edit-actions";
import { type PolicyOcrField } from "@/app/policies/policy-ocr-actions";
import {
  loadExistingVehicleForPolicyOnboarding,
  onboardPolicy,
  type PolicyCustomerCandidate,
  type PolicyOnboardingPayload,
  type PolicyOwnershipConflict,
} from "@/app/policies/policy-onboarding-actions";
import {
  PolicyOcrImportPanel,
  SECTION_02_OCR_FIELDS,
  type PolicyOcrApplyOutcome,
  type PolicyOcrApplyProvenance,
  type PolicyOcrImportContext,
} from "@/components/policy-ocr-import-panel";
import { LifeHealthPolicyForm } from "@/components/life-health-policy-form";
import { NonMotorUnifiedMode, type NonMotorProgress, type NonMotorUnifiedInitialValues } from "@/components/non-motor-unified-mode";
import type { ExistingNonMotorDocuments } from "@/components/non-motor-document-picker";
import type { NonMotorCustomerOption } from "@/components/non-motor-policy-form";
import { buildPolicyOcrOnboardingUpdate } from "@/lib/policy-ocr-onboarding-apply";
import { resolveVehicleManufacturer } from "@/lib/vehicle-manufacturer-resolution";
import {
  isValidVehicleRegistrationNumber as isValidRegisteredVehicleNumber,
  normalizeVehicleRegistrationNumber as normalizeRegistrationInput,
} from "@/lib/vehicle-registration";
import type { PolicyBusinessConflict } from "@/app/policies/policy-onboarding-conflicts";

export type PolicyFormMode = "create" | "edit";
export type PolicySourceOption = {
  type: "POSP" | "MISP" | "SIBL / Partner";
  value: string;
  label: string;
  code: string;
  rmName: string;
  rmCode: string;
  mobile?: string;
};
export type PolicyRmOption = { value: string; label: string };
export type PolicyUnifiedInitialValues = {
  policyId?: string;
  policyCode?: string;
  issuanceDate?: string;
  rmName?: string;
  intermediaryType?: string;
  leadSource?: string;
  intermediaryCode?: string;
  businessLine?: string;
  registrationNo?: string;
  insuredName?: string;
  insuredAddress?: string;
  phoneNo?: string;
  vehicleClass?: string;
  make?: string;
  model?: string;
  fuelType?: string;
  capacity?: string;
  manufacturingYear?: string;
  chassisNo?: string;
  engineNo?: string;
  rtoState?: string;
  rtoName?: string;
  policyProduct?: string;
  idv?: string;
  od?: string;
  tp?: string;
  addOnPremium?: string;
  cpaOpted?: "Yes" | "No";
  cpa?: string;
  policyNo?: string;
  insurerId?: string;
  validFrom?: string;
  validUpto?: string;
  tpValidUpto?: string;
  cpaValidUpto?: string;
  payoutBasis?: string;
  projectedOdPercent?: string;
  projectedTpPercent?: string;
  partialTp?: boolean;
  partialCpa?: boolean;
  insurerScheme?: string;
  payinBillNo?: string;
  payinBilledAmount?: string;
  payinBillDate?: string;
  payinStatus?: string;
  retention?: string;
  payoutOdPercent?: string;
  payoutTpPercent?: string;
  payoutPartialTp?: boolean;
  payoutPartialCpa?: boolean;
  payoutReceived?: number;
  payoutPayments?: Array<{date:string;amount:number}>;
  payinReceipts?: Array<{date:string;amount:number}>;
  flatPayoutAmount?: string;
  payoutStatus?: string;
  payoutDate?: string;
  payoutVoucherNo?: string;
  remarks?: string;
};

type SelectOption = { label: string; value: string; segment?: "general" | "life" | "health" };
type Props = {
  mode: PolicyFormMode;
  insurers: SelectOption[];
  customers?: NonMotorCustomerOption[];
  rms: PolicyRmOption[];
  sources: PolicySourceOption[];
  manufacturers?: string[];
  initialValues?: PolicyUnifiedInitialValues;
  printedPremiumReference?: NiaPrintedPremiumReference|null;
  nonMotorInitialValues?: NonMotorUnifiedInitialValues;
  nonMotorExistingDocuments?: ExistingNonMotorDocuments;
  nonMotorActivityStatus?: ReactNode;
  historyActions?: ReactNode;
  commercialAccess?: boolean;
  preselectedCustomerId?: string | null;
  preselectedVehicleId?: string | null;
  sourceIntakeId?: string | null;
  endorsementEnabled?: boolean;
  endorsement?: { financiallySettled:boolean; originalCopyUrl:string|null; sourceBusinessLine?:string; targetVehicles?:Array<{id:string;label:string;revision:string;vehicleClass:string}>; intakeId:string; documentId:string; revision:string; fileName:string; incomingNumber:string; name:string; address:string; customerRevision:string; vehicleRevision:string; registration:string; chassis:string; engine:string } | null;
  returnToAiStudio?: boolean;
  initialDraftRevision?: number | null;
  initialRegistrationMode?: VehicleRegistrationMode;
  authoritativeInitialValues?: boolean;
};

type FormState = Required<Omit<PolicyUnifiedInitialValues, "policyId" | "policyCode" | "payoutReceived" | "payoutPayments" | "payinReceipts" | "insuredAddress">>;
type ApplyGroups = { ownerIdentity: boolean; ownerAddress: boolean; vehicleIdentity: boolean; technical: boolean; compliance: boolean; finance: boolean };
type VehicleRegistrationMode = "registered" | "unregistered";
type CommercialModal = "payin" | "payout" | null;
type SectionProgress = { filled: number; total: number; complete: boolean; empty: boolean; remaining: number };

const defaultGroups: ApplyGroups = { ownerIdentity: true, ownerAddress: true, vehicleIdentity: true, technical: true, compliance: true, finance: true };
const inputClass = "h-10 w-full rounded-xl border border-[#D8DEE9] bg-white px-3 text-[11px] font-medium text-[#17203A] outline-none transition placeholder:text-[#98A2B3] hover:border-[#B8C2D1] focus:border-[#315B9A] focus:ring-2 focus:ring-[#DCE8FA] disabled:cursor-not-allowed disabled:border-[#E3E8EF] disabled:bg-[#F8FAFC] disabled:text-[#64748B]";
const labelClass = "mb-1.5 flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.055em] text-[#475467]";
const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });
const MOTOR_SECTIONS = ["Source", "Customer & Vehicle", "Policy & Premium"];
const NON_MOTOR_SECTIONS = ["Source", "Customer & Policy", "Risk", "Cover & Premium", "Additional Details", "Documents"];
const POLICY_DRAFT_KEY = "insureit:policy-onboarding:draft:v2";
const POLICY_INTAKE_PENDING_KEY = "insureit:policy-intake:pending:v1";
const POLICY_ONBOARDING_RESET_EVENT = "insureit:policy-onboarding:reset";
const vehicleClassMap: Record<string, { description: string; capacityLabel: string }> = {
  PCP: { description: "Private Car", capacityLabel: "CC" },
  TWP: { description: "Two Wheeler", capacityLabel: "CC" },
  GCV: { description: "Goods Carrying Vehicle", capacityLabel: "GVW" },
  PCV: { description: "Passenger Carrying Vehicle", capacityLabel: "Seating Capacity" },
  MISD: { description: "Miscellaneous Vehicle", capacityLabel: "Category / CC" },
  CPM: { description: "Contractor Plant & Machinery", capacityLabel: "Equipment Capacity" },
};

function today() { return new Date().toISOString().slice(0, 10); }
function stateFrom(values?: PolicyUnifiedInitialValues): FormState {
  return {
    issuanceDate: values?.issuanceDate ?? today(), rmName: values?.rmName ?? "", intermediaryType: values?.intermediaryType ?? "", leadSource: values?.leadSource ?? "", intermediaryCode: values?.intermediaryCode ?? "", businessLine: values?.businessLine ?? "Motor",
    registrationNo: values?.registrationNo ?? "", insuredName: values?.insuredName ?? "", phoneNo: values?.phoneNo ?? "", vehicleClass: values?.vehicleClass ?? "", make: values?.make ?? "", model: values?.model ?? "", fuelType: values?.fuelType ?? "", capacity: values?.capacity ?? "", manufacturingYear: values?.manufacturingYear ?? "", chassisNo: normalizePolicyIdentifier(values?.chassisNo ?? ""), engineNo: normalizePolicyIdentifier(values?.engineNo ?? ""), rtoState: values?.rtoState ?? "", rtoName: values?.rtoName ?? "",
    policyProduct: values?.policyProduct ?? "", idv: values?.idv ?? "", od: values?.od ?? "", tp: values?.tp ?? "", addOnPremium: values?.addOnPremium ?? "", cpaOpted: Number(values?.cpa ?? 0)>0?"Yes":"No", cpa: values?.cpa ?? "", policyNo: normalizePolicyIdentifier(values?.policyNo ?? ""), insurerId: values?.insurerId ?? "", validFrom: values?.validFrom ?? "", validUpto: values?.validUpto ?? "", tpValidUpto: values?.tpValidUpto ?? "", cpaValidUpto: values?.cpaValidUpto ?? "",
    payoutBasis: values?.payoutBasis ?? "NET", projectedOdPercent: values?.projectedOdPercent ?? "", projectedTpPercent: values?.projectedTpPercent ?? "", partialTp: values?.partialTp ?? false, partialCpa: values?.partialCpa ?? false, insurerScheme: values?.insurerScheme ?? "",
    payinBillNo: "", payinBilledAmount: "", payinBillDate: "", payinStatus: "Unbilled",
    retention: values?.retention ?? "", payoutOdPercent: values?.payoutOdPercent ?? "", payoutTpPercent: values?.payoutTpPercent ?? "", payoutPartialTp: values?.payoutPartialTp ?? false, payoutPartialCpa: values?.payoutPartialCpa ?? false, flatPayoutAmount: values?.flatPayoutAmount ?? "", payoutStatus: values?.payoutStatus ?? "Pending", payoutDate: values?.payoutDate ?? "", payoutVoucherNo: values?.payoutVoucherNo ?? "", remarks: values?.remarks ?? "",
  };
}
function classifyVehicle(value: string | null) { const text=(value??"").toLowerCase(); if(/two.?wheel|motor.?cycle|scooter/.test(text))return"TWP"; if(/goods|truck|cargo/.test(text))return"GCV"; if(/passenger|bus|taxi|cab/.test(text))return"PCV"; if(/plant|machinery|excavator|construction/.test(text))return"CPM"; if(/motor car|private|car|lmv/.test(text))return"PCP"; return"MISD"; }
function titleCase(value: string | null) { return value ? value.toLowerCase().replace(/\b\w/g,(c)=>c.toUpperCase()) : ""; }
function normalizeFuel(value: string | null) { const v=(value??"").toUpperCase(); if(v.includes("PETROL"))return"Petrol"; if(v.includes("DIESEL"))return"Diesel"; if(v.includes("CNG"))return"CNG"; if(v.includes("ELECTRIC"))return"Electric"; if(v.includes("HYBRID"))return"Hybrid"; if(v.includes("BI"))return"Bi-Fuel"; return value?"Other":""; }
function capacityFor(review: PolicyRcReview, vehicleClass: string) { if(vehicleClass==="PCP"||vehicleClass==="TWP"||vehicleClass==="MISD")return review.engineCapacity??review.vehicleCategory??""; if(vehicleClass==="PCV")return review.seatingCapacity??""; if(vehicleClass==="GCV"||vehicleClass==="CPM")return review.grossWeight??""; return review.vehicleCategory??review.engineCapacity??review.grossWeight??""; }
function isoDate(value: string | null) { if(!value||value==="NA")return""; if(/^\d{4}-\d{2}-\d{2}$/.test(value))return value; const match=value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); return match?`${match[3]}-${match[2].padStart(2,"0")}-${match[1].padStart(2,"0")}`:""; }
function displayDate(value:string){if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return"";const[y,m,d]=value.split("-");return`${d}/${m}/${y}`;}
function parseDisplayDate(value:string){const match=value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);if(!match)return"";const day=Number(match[1]),month=Number(match[2]),year=Number(match[3]);const date=new Date(Date.UTC(year,month-1,day));if(date.getUTCFullYear()!==year||date.getUTCMonth()!==month-1||date.getUTCDate()!==day)return"";return`${match[3]}-${match[2]}-${match[1]}`;}
function dateTyping(value:string){const digits=value.replace(/\D/g,"").slice(0,8);if(digits.length<=2)return digits;if(digits.length<=4)return`${digits.slice(0,2)}/${digits.slice(2)}`;return`${digits.slice(0,2)}/${digits.slice(2,4)}/${digits.slice(4)}`;}
function policyExpiryFrom(start:string){if(!/^\d{4}-\d{2}-\d{2}$/.test(start))return"";const[y,m,d]=start.split("-").map(Number);const expiry=new Date(Date.UTC(y+1,m-1,d));expiry.setUTCDate(expiry.getUTCDate()-1);return expiry.toISOString().slice(0,10);}
function shiftedPolicyEnd(newStart:string,oldStart:string,oldEnd:string){if(!/^\d{4}-\d{2}-\d{2}$/.test(newStart)||!/^\d{4}-\d{2}-\d{2}$/.test(oldStart)||!/^\d{4}-\d{2}-\d{2}$/.test(oldEnd))return policyExpiryFrom(newStart);const oldStartMs=new Date(`${oldStart}T00:00:00Z`).getTime(),oldEndMs=new Date(`${oldEnd}T00:00:00Z`).getTime();if(oldEndMs<oldStartMs)return policyExpiryFrom(newStart);const durationDays=Math.round((oldEndMs-oldStartMs)/86400000);const next=new Date(`${newStart}T00:00:00Z`);next.setUTCDate(next.getUTCDate()+durationDays);return next.toISOString().slice(0,10);}
function boolValue(value: string | null) { return value==="true"||value==="Yes"||value==="YES"; }
const registrationValidationMessage="Enter a valid Registration number.";

export function PolicyUnifiedForm({ mode, insurers, customers = [], rms, sources, manufacturers = [], initialValues, nonMotorInitialValues, nonMotorExistingDocuments, nonMotorActivityStatus, historyActions, commercialAccess = true, printedPremiumReference = null, preselectedCustomerId = null, preselectedVehicleId = null, sourceIntakeId = null, endorsementEnabled = false, endorsement = null, returnToAiStudio = false, initialDraftRevision = null, initialRegistrationMode = "registered", authoritativeInitialValues = false }: Props) {
  const router = useRouter();
  const [form,setForm]=useState<FormState>(()=>stateFrom(initialValues));
  const [vehicleRegistrationMode,setVehicleRegistrationMode]=useState<VehicleRegistrationMode>(initialRegistrationMode);
  const draftRevisionRef=useRef<number>(initialDraftRevision ?? 1);
  // Serialize draft writes from autosave, Save & Return, and Book Active Policy.
  // Each write must read the revision only after the preceding write settles.
  const draftSaveQueueRef=useRef<Promise<void>>(Promise.resolve());
  const saveDraftInOrder=(draft:PolicyIntakeDraft)=>{
    if(!sourceIntakeId)throw new Error("Policy Intake ID is required to save the draft.");
    const save=async()=>{
      const result=await savePolicyIntakeOnboardingDraft(sourceIntakeId,draftRevisionRef.current,draft);
      if(result.ok){draftRevisionRef.current=result.revision;setDraftSaveError(null);}
      else if(result.conflict){setDraftSaveError(result.error);}
      return result;
    };
    const operation=draftSaveQueueRef.current.then(save);
    draftSaveQueueRef.current=operation.then(()=>undefined,()=>undefined);
    return operation;
  };
  const [draftSaveError,setDraftSaveError]=useState<string|null>(null);
  const [commercialModal,setCommercialModal]=useState<CommercialModal>(null);
  const [activeSection,setActiveSection]=useState(0);
  const [nonMotorProgress,setNonMotorProgress]=useState<NonMotorProgress[]>([]);
  const [rcReview,setRcReview]=useState<PolicyRcReview|null>(null);
  const [rcReviewMake,setRcReviewMake]=useState("");
  const [appliedRc,setAppliedRc]=useState<PolicyRcReview|null>(null);
  const [applyGroups,setApplyGroups]=useState<ApplyGroups>(defaultGroups);
  const [lookupError,setLookupError]=useState<string|null>(null);
  const [registrationTouched,setRegistrationTouched]=useState(false);
  const [submitError,setSubmitError]=useState<string|null>(null);
  const [dateApprovalId,setDateApprovalId]=useState<string|null>(null);
  const [dateApprovalOpen,setDateApprovalOpen]=useState(false);
  const [customerCandidates,setCustomerCandidates]=useState<PolicyCustomerCandidate[]|null>(null);
  const [ownershipConflict,setOwnershipConflict]=useState<PolicyOwnershipConflict|null>(null);
  const [endorsementConfirmOpen,setEndorsementConfirmOpen]=useState(false);
  const [endorsementEntryOpen,setEndorsementEntryOpen]=useState(false);
  const [endorsementIntakeReference,setEndorsementIntakeReference]=useState("");
  const [endorsementEntryError,setEndorsementEntryError]=useState<string|null>(null);
  const [endorsementEntryPending,startEndorsementEntry]=useTransition();
  function openEndorsementEntry(){
    setEndorsementIntakeReference("");setEndorsementEntryError(null);setEndorsementEntryOpen(true);
  }
  function continueEndorsementEntry(){
    const policyId=initialValues?.policyId;
    if(!policyId||!endorsementIntakeReference.trim()||endorsementEntryPending)return;
    setEndorsementEntryError(null);
    startEndorsementEntry(async()=>{
      try{
        const result=await resolvePolicyEditEndorsementIntake(policyId,endorsementIntakeReference);
        if(!result.ok){setEndorsementEntryError(result.error);return;}
        router.push(`/policies/${encodeURIComponent(policyId)}/edit?endorsement_intake=${encodeURIComponent(result.intakeId)}`);
        setEndorsementEntryOpen(false);
      }catch{setEndorsementEntryError("Unable to verify the intake. Please retry.");}
    });
  }
  const [endorsementPdf,setEndorsementPdf]=useState<File|null>(null);
  const [endorsementFooter,setEndorsementFooter]=useState<HTMLElement|null>(null);
  useEffect(()=>{if(!endorsement)return;const bind=()=>setEndorsementFooter(document.querySelector<HTMLElement>("[data-policy-edit-action-footer][data-endorsement-protected]"));bind();const observer=new MutationObserver(bind);observer.observe(document.body,{childList:true,subtree:true});return()=>observer.disconnect();},[endorsement]);
  const [conversion,setConversion]=useState<EndorsementConversion|null>(null);
  function selectEndorsementTarget(target:string){
    setAdjustmentEnabled(false);setSubmitError(null);
    if(target===form.businessLine){setConversion(null);return;}
    if(target!=="Motor"&&target!=="Non Motor"&&target!=="Life"&&target!=="Health")return;
    setConversion({target,insurerId:"",product:"",category:"",net:"",gst:target==="Non Motor"||target==="Motor"?"":"0",gross:"",sumInsured:"",risk:{},proposal:"",sourcingDate:"",frequency:"",paymentMode:"",ppt:"",duration:""});
    setForm(current=>({...current,...stateFrom(initialValues),insuredName:current.insuredName,phoneNo:current.phoneNo,remarks:current.remarks}));
  }
  const [adjustmentEnabled,setAdjustmentEnabled]=useState(false);
  const [adjustment,setAdjustment]=useState({premiumDelta:"0",payinDelta:"0",payoutDelta:"0",reason:""});
  const [endorsementAddress,setEndorsementAddress]=useState(endorsement?.address??initialValues?.insuredAddress??"");
  const [businessConflict,setBusinessConflict]=useState<PolicyBusinessConflict|null>(null);
  const [replacementConflict,setReplacementConflict]=useState<Extract<PolicyBusinessConflict,{type:"coverage_overlap"}>|null>(null);
  const [selectedExistingVehicleId,setSelectedExistingVehicleId]=useState<string|null>(preselectedVehicleId);
  const [pendingPayload,setPendingPayload]=useState<PolicyOnboardingPayload|null>(null);
  const draftHydrated=useRef(false);
  const [isLookingUp,startLookup]=useTransition();
  const [isSubmitting,startSubmit]=useTransition();
  const isEdit=mode==="edit";
  const isMotorPolicy=form.businessLine==="Motor"||Boolean(endorsement);
  const isNonMotorPolicy=form.businessLine==="Non Motor"&&!endorsement;
  const isLifeHealthPolicy=form.businessLine==="Life"||form.businessLine==="Health";
  const dateApprovalRequired=needsPolicyDateApproval(form.issuanceDate,isEdit?initialValues?.issuanceDate:null);
  const dateIsInvalid=["invalid","future"].includes(policyDateDecision(form.issuanceDate));
  const isThirdPartyPolicy=!isEdit&&form.policyProduct==="Third Party";
  const isCpmClass=form.vehicleClass.trim().toUpperCase()==="CPM";
  const isElectricFuel=form.fuelType.trim().toLowerCase()==="electric";
  const registrationNoValid=vehicleRegistrationMode==="registered"&&isValidRegisteredVehicleNumber(form.registrationNo);
  const registrationNoError=vehicleRegistrationMode==="registered"&&registrationTouched&&!registrationNoValid?registrationValidationMessage:null;

  const motorSectionProgress=useMemo<SectionProgress[]>(()=>{
    // RTO State and RTO City are independent optional fields; omit from required progress.
    const vehicleIdentityFields = vehicleRegistrationMode === "registered"
      ? [form.registrationNo,form.insuredName,form.phoneNo,form.vehicleClass,form.make,form.model,form.fuelType,form.manufacturingYear,form.capacity]
      : [form.insuredName,form.phoneNo,form.vehicleClass,form.make,form.model,form.fuelType,form.manufacturingYear,form.capacity,form.chassisNo,form.engineNo];
    const groups=[
      [form.issuanceDate,form.businessLine,form.intermediaryType,form.leadSource,form.rmName,form.intermediaryCode],
      vehicleIdentityFields,
      [form.policyProduct,form.policyNo,form.insurerId,form.idv,form.od,form.tp,form.validFrom,form.validUpto],
    ];
    return groups.map(values=>{const filled=values.filter(value=>String(value??"").trim()!=="").length;return{filled,total:values.length,complete:filled===values.length,empty:filled===0,remaining:values.length-filled};});
  },[form,vehicleRegistrationMode,isCpmClass]);

  const sectionLabels=isNonMotorPolicy?NON_MOTOR_SECTIONS:MOTOR_SECTIONS;
  const sectionProgress:SectionProgress[]=isNonMotorPolicy?[motorSectionProgress[0],...nonMotorProgress]:motorSectionProgress;

  function goToSection(index:number){setActiveSection(index);document.getElementById(`policy-section-${index+1}`)?.scrollIntoView({behavior:"smooth",block:"start"});}

  useEffect(()=>{
    if(isEdit||sourceIntakeId||typeof window==="undefined"){draftHydrated.current=true;return;}
    if(authoritativeInitialValues){
      try{sessionStorage.removeItem(POLICY_DRAFT_KEY);}catch{}
      setForm(stateFrom(initialValues));
      setVehicleRegistrationMode(initialRegistrationMode);
      draftHydrated.current=true;
      return;
    }
    try{
      const raw=sessionStorage.getItem(POLICY_DRAFT_KEY);
      if(raw){
        const saved=JSON.parse(raw) as {savedAt?:number;form?:FormState;registrationMode?:VehicleRegistrationMode};
        if(saved.form&&saved.savedAt&&Date.now()-saved.savedAt<8*60*60*1000){
          setForm(normalizePolicyIdentifierFields({
            ...stateFrom(initialValues),
            ...saved.form,
            flatPayoutAmount: saved.form.flatPayoutAmount ?? "",
            businessLine:"Motor",
          }));
          setVehicleRegistrationMode(saved.registrationMode==="unregistered"?"unregistered":"registered");
        }
      }
    }catch{}
    draftHydrated.current=true;
  },[authoritativeInitialValues,initialRegistrationMode,initialValues,isEdit,sourceIntakeId]);
  useEffect(()=>{
    if(isEdit||sourceIntakeId||authoritativeInitialValues||!draftHydrated.current||typeof window==="undefined")return;
    const timer=window.setTimeout(()=>{try{sessionStorage.setItem(POLICY_DRAFT_KEY,JSON.stringify({savedAt:Date.now(),form,registrationMode:vehicleRegistrationMode}));}catch{}},250);
    return()=>window.clearTimeout(timer);
  },[form,vehicleRegistrationMode,isEdit,sourceIntakeId,authoritativeInitialValues]);
  useEffect(()=>{
    if(isEdit||!sourceIntakeId||!draftHydrated.current||isSubmitting)return;
    const timer=window.setTimeout(()=>{void saveDraftInOrder({...form,registrationMode:vehicleRegistrationMode} as PolicyIntakeDraft).then(result=>{if(result.ok){draftRevisionRef.current=result.revision;setDraftSaveError(null);}else if(result.conflict){setDraftSaveError(result.error);}});},900);
    return()=>window.clearTimeout(timer);
  },[form,vehicleRegistrationMode,isEdit,sourceIntakeId,isSubmitting]);
  useEffect(()=>{setActiveSection(0);},[form.businessLine]);

  useEffect(()=>{
    const elements=sectionLabels.map((_,index)=>document.getElementById(`policy-section-${index+1}`)).filter((item):item is HTMLElement=>Boolean(item));
    if(!elements.length)return;
    const observer=new IntersectionObserver(entries=>{
      const visible=entries.filter(entry=>entry.isIntersecting).sort((a,b)=>a.boundingClientRect.top-b.boundingClientRect.top);
      if(visible[0]){const index=Number((visible[0].target as HTMLElement).dataset.sectionIndex??0);setActiveSection(index);}
    },{rootMargin:"-145px 0px -58% 0px",threshold:[0,.05,.2]});
    elements.forEach(element=>observer.observe(element));
    return()=>observer.disconnect();
  },[sectionLabels]);

  useEffect(()=>{ if(!rcReview&&!customerCandidates&&!ownershipConflict&&!businessConflict&&!replacementConflict&&!commercialModal)return; const previous=document.body.style.overflow; document.body.style.overflow="hidden"; const close=(event:KeyboardEvent)=>{if(event.key==="Escape"){setRcReview(null);setCustomerCandidates(null);setOwnershipConflict(null);setBusinessConflict(null);setReplacementConflict(null);setCommercialModal(null);}}; window.addEventListener("keydown",close); return()=>{document.body.style.overflow=previous;window.removeEventListener("keydown",close);}; },[rcReview,customerCandidates,ownershipConflict,businessConflict,replacementConflict,commercialModal]);

  const numeric=(value:string)=>Number(value||0);
  const calculations=useMemo(()=>{ const od=numeric(form.od),tp=isCpmClass?0:numeric(form.tp),cpa=isCpmClass?0:(form.cpaOpted==="Yes"?numeric(form.cpa):0),tpWithCpa=tp+cpa,addOn=numeric(form.addOnPremium); const net=od+tpWithCpa+addOn;
    // NIA source invoices can use independently rounded split tax bases.
    // Use printed GST/gross only when all canonical premium fields still
    // match the original current PDF; otherwise show the usual estimate.
    const printedTaxMatched=Boolean(sourceIntakeId && printedPremiumReference
      && form.vehicleClass==="GCV" && form.policyProduct==="Package"
      && form.cpaOpted==="No" && cpa===0 && addOn===0
      && Math.round(od*100)===Math.round(printedPremiumReference.od*100)
      && Math.round(tp*100)===Math.round(printedPremiumReference.tp*100)
      && Math.round(net*100)===Math.round(printedPremiumReference.net*100));
    const gst=printedTaxMatched?printedPremiumReference!.gst
      :form.vehicleClass==="GCV"?((od+cpa+addOn)*.18)+(tp*.05):net*.18;
    const gross=printedTaxMatched?printedPremiumReference!.gross:net+gst; const projectedOd=(od+addOn)*numeric(form.projectedOdPercent)/100,bundled=["TWP","PCP"].includes(form.vehicleClass)&&form.policyProduct==="Bundled",years=bundled?(form.vehicleClass==="TWP"?5:3):1,projectedTp=((form.partialTp&&bundled?tp/years:tp)+(form.partialCpa&&bundled?cpa/years:cpa))*numeric(form.projectedTpPercent)/100; const totalPayin=projectedOd+projectedTp+numeric(form.insurerScheme); const flatPayout=form.payoutBasis==="FLAT"; const payoutOd=flatPayout?0:(od+addOn)*numeric(form.payoutOdPercent)/100,payoutTp=flatPayout||form.payoutBasis==="OD"?0:((form.payoutBasis==="NET"&&bundled&&form.payoutPartialTp?tp/years:tp)+(form.payoutBasis==="NET"&&bundled&&form.payoutPartialCpa?cpa/years:cpa))*numeric(form.payoutTpPercent)/100; const grossPayout=Math.max(0,flatPayout?numeric(form.flatPayoutAmount):payoutOd+payoutTp); return{net,gst,gross,printedTaxMatched,projectedOd,projectedTp,totalPayin,payoutOd,payoutTp,grossPayout}; },[form,sourceIntakeId,printedPremiumReference]);
  function update<K extends keyof FormState>(key:K,value:FormState[K]){if(key==="issuanceDate"||key==="policyNo")setDateApprovalId(null);const cleaned=(key==="policyNo"||key==="chassisNo"||key==="engineNo")&&typeof value==="string"?normalizePolicyIdentifier(value):value;setForm(current=>({...current,[key]:cleaned}));}
  function normalizePremiumField(key: "idv"|"od"|"addOnPremium"|"tp"|"cpa") {
    setForm(current=>({...current,[key]: displayPolicyMoney(current[key])}));
  }
  function changePolicyProduct(value:string){
    setForm(current=>({...current,policyProduct:value,
      validUpto:value==="Bundled"&&["TWP","PCP"].includes(current.vehicleClass)?coverExpiry(current.validFrom,1):current.validUpto,
      tpValidUpto:value==="Bundled"&&["TWP","PCP"].includes(current.vehicleClass)?coverExpiry(current.validFrom,current.vehicleClass==="TWP"?5:3):"",
      cpaValidUpto:value==="Bundled"&&["TWP","PCP"].includes(current.vehicleClass)?coverExpiry(current.validFrom,current.vehicleClass==="TWP"?5:3):"",
      ...(!isEdit&&value==="Third Party"?{idv:"0",od:"0"}:{})}));
  }
  function changeVehicleClass(value:string){if(isEdit&&!endorsement)return;setForm(current=>({...current,vehicleClass:value,capacity:"",policyProduct:"",...(value==="CPM"?{tp:"0",cpa:"0",cpaOpted:"No" as const}:{})}));}

  const availableSources=useMemo(()=>sources.filter(item=>item.type===form.intermediaryType),[sources,form.intermediaryType]);
  const selectedSource=availableSources.find(item=>item.code===form.intermediaryCode&&item.label.trim().toLowerCase()===form.leadSource.trim().toLowerCase());
  const selectedSourceId=useMemo(()=>availableSources.find(item=>item.code===form.intermediaryCode&&item.label.trim().toLowerCase()===form.leadSource.trim().toLowerCase())?.value??"",[availableSources,form.intermediaryCode,form.leadSource]);
  const lifeHealthInsurers=useMemo(()=>form.businessLine==="Health"?insurers.map(({label,value})=>({label,value})):insurers.filter(item=>item.segment==="life"||item.segment==="health").map(({label,value})=>({label,value})),[form.businessLine,insurers]);
  useEffect(()=>{if(form.rmName||!selectedSourceId)return;const selected=availableSources.find(item=>item.value===selectedSourceId);if(selected?.rmName)setForm(current=>current.rmName?current:{...current,rmName:selected.rmName});},[availableSources,form.rmName,selectedSourceId]);
  function changeIntermediaryType(value:string){ setForm(current=>({...current,intermediaryType:value,leadSource:"",intermediaryCode:"",rmName:""})); }
  function changeLeadSource(value:string){ const selected=availableSources.find(item=>item.value===value); setForm(current=>({...current,leadSource:selected?.label??"",intermediaryCode:selected?.code??"",rmName:selected?.rmName??""})); }
  function changeRegistrationMode(mode:VehicleRegistrationMode){ if(isEdit)return; setSelectedExistingVehicleId(null); setVehicleRegistrationMode(mode); setLookupError(null); setRegistrationTouched(false); setRcReview(null); setRcReviewMake(""); setAppliedRc(null); if(mode==="unregistered")setForm(current=>({...current,registrationNo:""})); }

  function fetchRcDetails(){ if(isEdit||vehicleRegistrationMode==="unregistered")return; setRegistrationTouched(true); if(!isValidRegisteredVehicleNumber(form.registrationNo)){setLookupError(null);setRcReview(null);setRcReviewMake("");return;} setLookupError(null);setRcReview(null);setRcReviewMake("");startLookup(async()=>{const result=await lookupPolicyRegistrationRc(form.registrationNo);if(!result.ok){setLookupError(result.error);return;}const resolvedMake=resolveVehicleManufacturer(result.review.make,manufacturers);setApplyGroups(defaultGroups);setRcReviewMake(resolvedMake?.value??"");setRcReview(result.review);}); }
  function useRcDetails(){ if(!rcReview||isEdit)return; const mappedClass=classifyVehicle(rcReview.vehicleClass); const reviewedRc={...rcReview,make:rcReviewMake||rcReview.make}; setForm(current=>({...current,registrationNo:normalizeRegistrationInput(rcReview.registrationNumber||current.registrationNo),insuredName:applyGroups.ownerIdentity?(current.insuredName||rcReview.ownerName||""):current.insuredName,phoneNo:applyGroups.ownerIdentity?(current.phoneNo||(rcReview.mobileNumber??"").replace(/\D/g,"").slice(-10)):current.phoneNo,vehicleClass:applyGroups.vehicleIdentity?(current.vehicleClass||mappedClass):current.vehicleClass,make:applyGroups.vehicleIdentity?(current.make||rcReviewMake||""):current.make,model:applyGroups.vehicleIdentity?(current.model||rcReview.model||""):current.model,fuelType:applyGroups.vehicleIdentity?(current.fuelType||normalizeFuel(rcReview.fuelType)):current.fuelType,capacity:applyGroups.technical?(current.capacity||capacityFor(rcReview,current.vehicleClass||mappedClass)):current.capacity,manufacturingYear:applyGroups.vehicleIdentity?(current.manufacturingYear||rcReview.manufacturingYear||""):current.manufacturingYear,chassisNo:normalizePolicyIdentifier(applyGroups.technical?(current.chassisNo||rcReview.chassisNumber||""):current.chassisNo),engineNo:normalizePolicyIdentifier(applyGroups.technical?(current.engineNo||rcReview.engineNumber||""):current.engineNo),rtoState:applyGroups.compliance?(current.rtoState||titleCase(rcReview.rtoState)):current.rtoState,rtoName:applyGroups.compliance?(current.rtoName||rcReview.rtoName||""):current.rtoName})); setAppliedRc(reviewedRc);setRcReview(null);setRcReviewMake(""); }

  function buildCreatePayload():PolicyOnboardingPayload{ const rc=vehicleRegistrationMode==="registered"?appliedRc:null; return{dateApprovalId,customer:{name:form.insuredName,phone:form.phoneNo,type:"individual",source:form.leadSource||"policy_onboarding",address:applyGroups.ownerAddress?(rc?.presentAddress||rc?.permanentAddress||""):"",city:applyGroups.ownerAddress?(rc?.ownerCity||""):"",district:applyGroups.ownerAddress?(rc?.ownerDistrict||""):"",state:applyGroups.ownerAddress?(rc?.ownerState||form.rtoState):"",pincode:applyGroups.ownerAddress?(rc?.ownerPincode||""):"",country:"India"},vehicle:{registrationMode:vehicleRegistrationMode,registrationNumber:vehicleRegistrationMode==="registered"?form.registrationNo:"",classCode:form.vehicleClass,classDescription:vehicleClassMap[form.vehicleClass]?.description||rc?.vehicleClass||"",category:rc?.vehicleCategory||"",bodyType:rc?.bodyType||"",isCommercial:rc?boolValue(rc.isCommercial):null,make:form.make,model:form.model,fuelType:form.fuelType,color:rc?.color||"",manufactureDate:rc?.manufactureDate||"",manufacturingYear:form.manufacturingYear,capacity:form.capacity,engineCapacity:rc?.engineCapacity||(form.vehicleClass==="PCP"||form.vehicleClass==="TWP"||form.vehicleClass==="MISD"?form.capacity:""),seatingCapacity:rc?.seatingCapacity||(form.vehicleClass==="PCV"?form.capacity:""),standingCapacity:rc?.standingCapacity||"",sleeperCapacity:rc?.sleeperCapacity||"",grossWeight:rc?.grossWeight||(form.vehicleClass==="GCV"||form.vehicleClass==="CPM"?form.capacity:""),unladenWeight:rc?.unladenWeight||"",wheelBase:rc?.wheelBase||"",cylinders:rc?.cylinders||"",chassisNumber:form.chassisNo,engineNumber:form.engineNo,normsType:rc?.normsType||"",registrationDate:isoDate(rc?.registrationDate||null),registrationStatus:vehicleRegistrationMode==="unregistered"?"registration_pending":rc?.registrationStatus||"",statusAsOn:isoDate(rc?.statusAsOn||null),rtoName:form.rtoName,rtoState:form.rtoState,fitnessExpiryDate:isoDate(rc?.fitnessExpiryDate||null),taxUpto:isoDate(rc?.taxUpto||null),pucNumber:rc?.pucNumber||"",pucUpto:isoDate(rc?.pucUpto||null),permitNumber:rc?.permitNumber||"",permitType:rc?.permitType||"",permitValidFrom:isoDate(rc?.permitValidFrom||null),permitValidUpto:isoDate(rc?.permitValidUpto||null),nationalPermitNumber:rc?.nationalPermitNumber||"",nationalPermitUpto:isoDate(rc?.nationalPermitUpto||null),financed:rc?boolValue(rc.financed):null,financerName:rc?.financerName||"",blacklistStatus:rc?.blacklistStatus||""},policy:{issuanceDate:form.issuanceDate,rmName:form.rmName,intermediaryType:form.intermediaryType,leadSource:form.leadSource,intermediaryCode:form.intermediaryCode,businessLine:form.businessLine,policyType:form.policyProduct,idv:form.idv,policyNumber:form.policyNo,insuranceCompanyId:form.insurerId,validFrom:form.validFrom,validUpto:form.validUpto,odValidUpto:form.validUpto,tpValidUpto:form.tpValidUpto||coverExpiry(form.validFrom,form.vehicleClass==="TWP"?5:3),cpaValidUpto:form.cpaValidUpto||coverExpiry(form.validFrom,form.vehicleClass==="TWP"?5:3),remarks:form.remarks},premium:{od:form.od,tp:isCpmClass?"0":form.tp,addOnPremium:form.addOnPremium,cpaOpted:isCpmClass?false:form.cpaOpted==="Yes",cpa:isCpmClass?"0":form.cpa},payin:{basis:form.payoutBasis,odPercent:commercialAccess?form.projectedOdPercent:"",tpPercent:commercialAccess?form.projectedTpPercent:"",scheme:commercialAccess?form.insurerScheme:"",partialTp:commercialAccess&&form.partialTp,partialCpa:commercialAccess&&form.partialCpa,provided:commercialAccess&&payinEntered},billing:{billNumber:"",billedAmount:"0",billDate:"",status:"Unbilled"},payout:{retention:commercialAccess?form.retention:"",odPercent:commercialAccess?(form.payoutBasis==="FLAT"?"0":form.payoutOdPercent):"",tpPercent:commercialAccess?(form.payoutBasis==="FLAT"?"0":form.payoutTpPercent):"",flatAmount:commercialAccess?(form.flatPayoutAmount??""):"",status:"Pending",date:"",voucherNumber:"",partialTp:commercialAccess&&form.payoutBasis==="NET"&&form.payoutPartialTp,partialCpa:commercialAccess&&form.payoutBasis==="NET"&&form.payoutPartialCpa,provided:commercialAccess&&payoutEntered},authbridge:{applied:vehicleRegistrationMode==="registered"&&Boolean(rc),transactionId:rc?.transactionId||"",providerTransactionId:rc?.providerTransactionId||"",lookedUpAt:rc?.lookedUpAt||""},resolution:{...(preselectedCustomerId?{selectedCustomerId:preselectedCustomerId}:{}),...(selectedExistingVehicleId?{selectedExistingVehicleId}: {})},sourceIntakeId:sourceIntakeId||undefined,draftRevision:sourceIntakeId?draftRevisionRef.current:undefined}; }
  function buildEditPayload():PolicyEditPayload{return{dateApprovalId,vehicleClass:form.vehicleClass,policy:{issuanceDate:form.issuanceDate,rmName:form.rmName,intermediaryType:form.intermediaryType,leadSource:form.leadSource,intermediaryCode:form.intermediaryCode,businessLine:form.businessLine,policyType:form.policyProduct,idv:form.idv,policyNumber:form.policyNo,insuranceCompanyId:form.insurerId,validFrom:form.validFrom,validUpto:form.validUpto,odValidUpto:form.validUpto,tpValidUpto:form.tpValidUpto||coverExpiry(form.validFrom,form.vehicleClass==="TWP"?5:3),cpaValidUpto:form.cpaValidUpto||coverExpiry(form.validFrom,form.vehicleClass==="TWP"?5:3),remarks:form.remarks},premium:{od:form.od,tp:isCpmClass?"0":form.tp,addOnPremium:form.addOnPremium,cpaOpted:isCpmClass?false:form.cpaOpted==="Yes",cpa:isCpmClass?"0":form.cpaOpted==="Yes"?form.cpa:"0"},payin:{basis:form.payoutBasis,odPercent:form.projectedOdPercent,tpPercent:form.projectedTpPercent,scheme:form.insurerScheme,partialTp:commercialAccess&&form.partialTp,partialCpa:commercialAccess&&form.partialCpa,provided:commercialAccess&&payinEntered},payout:{retention:form.retention,odPercent:form.payoutBasis==="FLAT"?"0":form.payoutOdPercent,tpPercent:form.payoutBasis==="FLAT"?"0":form.payoutTpPercent,flatAmount:form.flatPayoutAmount??"",status:form.payoutStatus,date:form.payoutDate,voucherNumber:form.payoutVoucherNo,partialTp:commercialAccess&&form.payoutBasis==="NET"&&form.payoutPartialTp,partialCpa:commercialAccess&&form.payoutBasis==="NET"&&form.payoutPartialCpa,provided:commercialAccess&&payoutEntered}};}

  function runCreate(payload:PolicyOnboardingPayload){
    setSubmitError(null);
    startSubmit(async()=>{
      try {
        let finalPayload=payload;
        if(sourceIntakeId){
          const saved=await saveDraftInOrder({...form,registrationMode:vehicleRegistrationMode} as PolicyIntakeDraft);
          if(!saved.ok){setDraftSaveError(saved.error);return;}
          draftRevisionRef.current=saved.revision;
          finalPayload={...payload,draftRevision:saved.revision};
        }
        const result=await onboardPolicy(finalPayload);
        if(result.ok){
          try{sessionStorage.removeItem(POLICY_DRAFT_KEY);}catch{}
          if(sourceIntakeId&&returnToAiStudio){router.push("/development/ai-policy-onboarding?view=processing");}
          else if(sourceIntakeId){router.push("/policy-intakes");}
          else{router.push(`/policies?success=policy_created&policy=${encodeURIComponent(result.policyCode)}&policy_id=${encodeURIComponent(result.policyId)}`);}
          return;
        }
        if(result.kind==="customer_match"){setPendingPayload(payload);setCustomerCandidates(result.candidates);return;}
        if(result.kind==="ownership_conflict"){setPendingPayload(payload);setOwnershipConflict(result.conflict);return;}
        if(result.kind==="business_conflict"){setPendingPayload(payload);setBusinessConflict(result.conflict);return;}
        setSubmitError(result.error);
      } catch (error) {
        // A server action may fail after committing a policy but before the
        // browser receives its result. Never automatically resubmit: the
        // previous operation may have succeeded.
        console.error("[policy-onboarding] Save action failed unexpectedly", error);
        // A page kept open across production deployments can retain a stale
        // Next.js Server Action ID. Never retry the write automatically.
        const message = error instanceof Error ? error.message : String(error);
        if (/UnrecognizedActionError|Server Action .* was not found|Failed to find Server Action/i.test(message)) {
          try {
            sessionStorage.setItem(POLICY_DRAFT_KEY, JSON.stringify({
              savedAt: Date.now(), form, registrationMode: vehicleRegistrationMode,
            }));
          } catch {}
          setSubmitError("This Policy Onboarding page is outdated after a website update. Your draft has been preserved. First check the Policy Register for this policy number, then reload the page to use the latest save action. Do not submit twice.");
          return;
        }
        setSubmitError("The policy save response could not be confirmed. Check the Policy Register for this policy number before trying again, to avoid a duplicate. Your form remains available.");
      }
    });
  }
  function submitPolicy(approvalConfirmed=false,endorsementApproved=false){ if(endorsement&&form.businessLine==="Non Motor"&&!conversion){setSubmitError("Select a target business line before saving the conversion.");return;}  if(conversion&&(!commercialAccess||!conversion.insurerId||!conversion.product.trim()||!conversion.net.trim()||!conversion.gst.trim()||!conversion.gross.trim()||!conversion.sumInsured.trim())){setSubmitError("Complete target insurer, product, premium and sum insured before conversion.");return;} if(isMotorPolicy&&dateIsInvalid){setSubmitError("Select a valid policy issuance date in the current or an earlier month.");goToSection(0);return;} if(!isEdit&&vehicleRegistrationMode==="registered"&&!isValidRegisteredVehicleNumber(form.registrationNo)){setRegistrationTouched(true);setSubmitError(registrationValidationMessage);goToSection(1);return;} if(!selectedSourceId){setSubmitError("Select a valid active Partner/POSP/MISP as the Lead Source.");goToSection(0);return;} if(!conversion&&form.cpaOpted==="Yes"&&numeric(form.cpa)<=0){setSubmitError("CPA must be positive when opted in. Select No when the insurer has no owner-driver PA cover.");goToSection(2);return;} if(isMotorPolicy&&dateApprovalRequired){const incomplete=motorSectionProgress.findIndex(section=>!section.complete);if(incomplete>=0){setSubmitError("Complete all required policy details before requesting date approval.");goToSection(incomplete);return;}if(!form.policyNo.trim()){setSubmitError("Enter the policy number before requesting approval.");goToSection(2);return;}if(!approvalConfirmed){setSubmitError(null);setDateApprovalOpen(true);return;}if(!dateApprovalId){setDateApprovalOpen(true);return;}setDateApprovalOpen(false);} if(isEdit){if(endorsement&&!endorsementApproved){setSubmitError(null);setEndorsementConfirmOpen(true);return;}const policyId=initialValues?.policyId;if(!policyId){setSubmitError("Policy reference is missing.");return;}setSubmitError(null);startSubmit(async()=>{let uploadedCopy:{storagePath:string;fileName:string}|null=null;if(endorsement&&endorsementPdf){try{const prepared=await prepareEndorsementCopy(policyId,endorsement.intakeId,{name:endorsementPdf.name,size:endorsementPdf.size,type:endorsementPdf.type});if(!prepared.ok){setSubmitError(prepared.error);return;}const response=await fetch(prepared.signedUrl,{method:"PUT",headers:{"Content-Type":"application/pdf","x-upsert":"false"},body:endorsementPdf});if(!response.ok){setSubmitError("Endorsement PDF upload failed. Please retry.");return;}uploadedCopy={storagePath:prepared.storagePath,fileName:endorsementPdf.name};}catch{setSubmitError("Endorsement PDF upload failed. Please retry.");return;}}const result=await updatePolicyOnboarding(policyId,{...buildEditPayload(),...(endorsement?{endorsement:{intakeId:endorsement.intakeId,documentId:endorsement.documentId,revision:endorsement.revision,customerRevision:endorsement.customerRevision,vehicleRevision:endorsement.vehicleRevision,master:{name:form.insuredName,address:endorsementAddress,registration:form.registrationNo,chassis:form.chassisNo,engine:form.engineNo,phone:form.phoneNo,specification:{vehicle_class_code:form.vehicleClass,make:form.make,model:form.model,fuel_type:form.fuelType,year:form.manufacturingYear,rto_state:form.rtoState,rto_name:form.rtoName,capacity:form.capacity}},confirmed:endorsementApproved,uploadedCopy,conversion,adjustment:endorsement.financiallySettled&&commercialAccess&&!conversion&&adjustmentEnabled?adjustment:null}}:{})});if(!result.ok){setSubmitError(result.error);return;}if(endorsement){router.push(`/policies/${policyId}/edit?endorsement_saved=1`);router.refresh();return;}const policyRef=result.policyCode||initialValues?.policyCode||form.policyNo;router.push(`/policies?success=policy_updated&policy=${encodeURIComponent(policyRef||"")}`);router.refresh();});return;}runCreate(buildCreatePayload()); }
  function chooseCustomer(id:string|null){if(!pendingPayload)return;const selected=id?customerCandidates?.find(candidate=>candidate.id===id):null;if(selected)setForm(current=>({...current,insuredName:selected.name,phoneNo:selected.phone}));setCustomerCandidates(null);runCreate({...pendingPayload,customer:selected?{...pendingPayload.customer,name:selected.name,phone:selected.phone}:pendingPayload.customer,resolution:{...pendingPayload.resolution,selectedCustomerId:id,createNewCustomer:!id}});}
  function resolveOwnership(decision:"keep_existing"|"transfer"){if(!pendingPayload||!ownershipConflict)return;const existingCustomer=ownershipConflict;if(decision==="keep_existing")setForm(current=>({...current,insuredName:existingCustomer.customerName,phoneNo:existingCustomer.customerPhone||current.phoneNo}));setOwnershipConflict(null);runCreate({...pendingPayload,customer:decision==="keep_existing"?{...pendingPayload.customer,name:existingCustomer.customerName,phone:existingCustomer.customerPhone||pendingPayload.customer.phone}:pendingPayload.customer,resolution:{...pendingPayload.resolution,selectedCustomerId:decision==="keep_existing"?ownershipConflict.customerId:pendingPayload.resolution?.selectedCustomerId,createNewCustomer:decision==="transfer"?pendingPayload.resolution?.createNewCustomer:false,ownershipDecision:decision,transferReason:"Confirmed during policy onboarding"}});}
  function selectExistingVehicleFromConflict(){
    if(!businessConflict||businessConflict.type!=="vehicle_identity_conflict"||!pendingPayload)return;
    const conflict=businessConflict;
    startSubmit(async()=>{
      const result=await loadExistingVehicleForPolicyOnboarding(conflict.existingVehicleId);
      if(!result.ok){setSubmitError(result.error);return;}
      const selected=result.selection;
      setSelectedExistingVehicleId(selected.vehicleId);
      setVehicleRegistrationMode("registered");
      setAppliedRc(null);
      setRcReview(null);
      setLookupError(null);
      setRegistrationTouched(false);
      setForm(current=>({...current,registrationNo:selected.registrationNo,insuredName:selected.insuredName,phoneNo:selected.phoneNo,vehicleClass:selected.vehicleClass,make:selected.make,model:selected.model,fuelType:selected.fuelType,manufacturingYear:selected.manufacturingYear,capacity:selected.capacity,chassisNo:normalizePolicyIdentifier(selected.chassisNo),engineNo:normalizePolicyIdentifier(selected.engineNo),rtoState:selected.rtoState,rtoName:selected.rtoName}));
      setBusinessConflict(null);
      runCreate({...pendingPayload,resolution:{...pendingPayload.resolution,selectedExistingVehicleId:selected.vehicleId,selectedCustomerId:selected.customerId,createNewCustomer:false,ownershipDecision:"keep_existing"}});
    });
  }
  function resolveBusinessConflict(action:"process_endorsement"|"view_existing"|"edit_existing_policy"|"use_existing_vehicle"|"edit_vehicle"|"edit_manufacturer"|"edit_policy_number"|"edit_dates"|"use_suggested_start"|"continue_gap"|"continue_active"|"continue_expired"|"replace_existing"){
    if(!businessConflict)return;
    if(action==="process_endorsement"&&endorsementEnabled&&sourceIntakeId&&"existingPolicyId" in businessConflict&&businessConflict.source==="managed"){router.push(`/policies/${businessConflict.existingPolicyId}/edit?endorsement_intake=${encodeURIComponent(sourceIntakeId)}`);return;}
    if(action==="view_existing"){if("existingPath" in businessConflict)window.open(businessConflict.existingPath,"_blank","noopener,noreferrer");return;}
    if(action==="edit_existing_policy"){if("existingPath" in businessConflict)window.open(`${businessConflict.existingPath}/edit`,"_blank","noopener,noreferrer");return;}
    if(action==="use_existing_vehicle"){selectExistingVehicleFromConflict();return;}
    if(action==="continue_gap"&&businessConflict.type==="coverage_gap"&&pendingPayload){setBusinessConflict(null);runCreate({...pendingPayload,resolution:{...pendingPayload.resolution,acceptCoverageGap:true,acceptExpiredPolicyHistory:true}});return;}
    if(action==="continue_active"&&businessConflict.type==="active_policy_notice"&&pendingPayload){setBusinessConflict(null);runCreate({...pendingPayload,resolution:{...pendingPayload.resolution,acceptActivePolicyNotice:true}});return;}
    if(action==="continue_expired"&&businessConflict.type==="expired_policy_history"&&pendingPayload){setBusinessConflict(null);runCreate({...pendingPayload,resolution:{...pendingPayload.resolution,acceptExpiredPolicyHistory:true}});return;}
    if(action==="replace_existing"&&businessConflict.type==="coverage_overlap"&&businessConflict.canReplace&&!sourceIntakeId){setReplacementConflict(businessConflict);setBusinessConflict(null);return;}
    if(action==="use_suggested_start"&&(businessConflict.type==="coverage_overlap"||businessConflict.type==="coverage_gap")){const start=businessConflict.suggestedStartDate;setForm(current=>({...current,validFrom:start,validUpto:shiftedPolicyEnd(start,current.validFrom,current.validUpto)}));setBusinessConflict(null);goToSection(2);return;}
    setBusinessConflict(null);
    if(action==="edit_vehicle"||action==="edit_manufacturer")goToSection(1);else goToSection(2);
  }
  function confirmPolicyReplacement(reason:string,effectiveDate:string){
    if(!replacementConflict||!pendingPayload)return;
    const nextEnd=shiftedPolicyEnd(effectiveDate,String(pendingPayload.policy.validFrom??""),String(pendingPayload.policy.validUpto??""));
    setForm(current=>({...current,validFrom:effectiveDate,validUpto:nextEnd}));
    const conflict=replacementConflict;
    setReplacementConflict(null);
    runCreate({...pendingPayload,policy:{...pendingPayload.policy,validFrom:effectiveDate,validUpto:nextEnd},resolution:{...pendingPayload.resolution,confirmPolicyReplacement:true,replacementPolicyId:conflict.existingPolicyId,replacementReason:reason,replacementEffectiveDate:effectiveDate,acceptActivePolicyNotice:true,acceptExpiredPolicyHistory:true}});
  }

  function clearPolicyForm(){
    if(isEdit)return;
    try{sessionStorage.removeItem(POLICY_DRAFT_KEY);sessionStorage.removeItem(POLICY_INTAKE_PENDING_KEY);window.dispatchEvent(new Event(POLICY_ONBOARDING_RESET_EVENT));}catch{}
    setForm({...stateFrom(initialValues),businessLine:"Motor"});
    setVehicleRegistrationMode("registered");
    setCommercialModal(null);
    setActiveSection(0);
    setNonMotorProgress([]);
    setRcReview(null);
    setRcReviewMake("");
    setAppliedRc(null);
    setApplyGroups(defaultGroups);
    setLookupError(null);
    setRegistrationTouched(false);
    setSubmitError(null);
    setCustomerCandidates(null);
    setOwnershipConflict(null);
    setBusinessConflict(null);
    setReplacementConflict(null);
    setSelectedExistingVehicleId(null);
    setPendingPayload(null);
  }

  function applyPolicyOcrFields(fields:PolicyOcrField[],provenance?:PolicyOcrApplyProvenance):PolicyOcrApplyOutcome{
    const result=buildPolicyOcrOnboardingUpdate({
      mode,
      registrationMode:vehicleRegistrationMode,
      current:{registrationNo:form.registrationNo,insuredName:form.insuredName,phoneNo:form.phoneNo,vehicleClass:form.vehicleClass,make:form.make,model:form.model,fuelType:form.fuelType,manufacturingYear:form.manufacturingYear,capacity:form.capacity,chassisNo:form.chassisNo,engineNo:form.engineNo,rtoState:form.rtoState,rtoName:form.rtoName,policyProduct:form.policyProduct,idv:form.idv,od:form.od,tp:form.tp,cpa:form.cpa,addOnPremium:form.addOnPremium,tpValidUpto:form.tpValidUpto,cpaValidUpto:form.cpaValidUpto,policyNo:form.policyNo,insurerId:form.insurerId,validFrom:form.validFrom,validUpto:form.validUpto},
      fields,
      manufacturers,
      insurers,
      rcVerified:Boolean(appliedRc),
    });
    if(result.applied){
      // The 3005/C3503 bundled schedule explicitly charges owner-driver CPA.
      // The import helper intentionally does not toggle CPA for general policies
      // (where liability additions can be confused with owner-driver cover).
      // Only enable it for this verified insurer/model/amount combination.
      const selectedCpa=fields.find(field=>field.key==="cpa_premium");
      const exactIciciChetakC3503=result.next.vehicleClass==="TWP"
        && result.next.policyProduct==="Bundled"
        && /^C3503$/i.test(result.next.model)
        && /ICICI\s+LOMBARD/i.test(insurers.find(item=>item.value===result.next.insurerId)?.label??"")
        && fields.some(field=>field.key==="vehicle_fuel_type"&&field.value==="Electric")
        && fields.some(field=>field.key==="vehicle_motor_power_kw"&&field.value==="4.2")
        && selectedCpa?.value.replace(/,/g,"")==="575";
      setForm(current=>normalizePolicyIdentifierFields({...current,...result.next}));
      if(exactIciciChetakC3503)setForm(current=>({...current,cpaOpted:"Yes"}));
      const verifiedTata = provenance?.nativeVerified
        && /^tata_aig_(?:private_car_(?:saod|package|bundled)|two_wheeler_bundled)_n8n_native_pdf$/.test(provenance.parserId);
      const explicitTataCpa = fields.find(field=>field.key==="cpa_opted")?.value;
      if (verifiedTata && (explicitTataCpa==="Yes" || explicitTataCpa==="No")
        && fields.some(field=>field.key==="cpa_premium")
        && (explicitTataCpa==="Yes")===(Number(result.next.cpa)>0)) {
        setForm(current=>({...current,cpaOpted:explicitTataCpa}));
      }
      if(result.registrationMode!==vehicleRegistrationMode)setVehicleRegistrationMode(result.registrationMode);
      if(result.touchedSection02){setLookupError(null);setRegistrationTouched(false);setRcReview(null);if(!appliedRc)setAppliedRc(null);}
    }
    return{applied:result.applied,skipped:result.skipped};
  }

  const vehicleMeta=vehicleClassMap[form.vehicleClass];
  const policyProducts=form.vehicleClass==="PCP"||form.vehicleClass==="TWP"?["Package","Third Party","SAOD","Bundled","Long Term Package","Long Term Third Party"]:["Package","Third Party","SAOD"];
  const policyTypeOptions=isEdit&&(!endorsement||!commercialAccess)?[initialValues?.businessLine||"Motor"]:["Motor","Life","Non Motor","Health"];
  const headerTitle=isEdit?(historyActions&&!endorsement?"Endorsement Policy Details":"Edit Policy"):"Policy Onboarding";
  const submitText=isEdit?(endorsement||historyActions?"Save Changes":"Save Policy Changes"):"Book Active Policy";
  const pendingText=isEdit?"Saving changes…":"Booking policy…";
  const currentInsurerLabel=insurers.find(item=>item.value===form.insurerId)?.label??"";
  const completion=Math.round(motorSectionProgress.reduce((sum,item)=>sum+item.filled,0)/Math.max(1,motorSectionProgress.reduce((sum,item)=>sum+item.total,0))*100);
  const payinEntered=form.projectedOdPercent.trim()!==""||form.projectedTpPercent.trim()!==""||form.insurerScheme.trim()!=="";
  const payoutEntered=form.payoutBasis==="FLAT"?(form.flatPayoutAmount??"").trim()!=="":form.payoutOdPercent.trim()!==""||form.payoutTpPercent.trim()!=="";
  const ocrImportContext:PolicyOcrImportContext={
    mode,
    registrationMode:vehicleRegistrationMode,
    currentValues:{
      vehicle_registration_status:vehicleRegistrationMode==="registered"?"Registered":"Unregistered",
      vehicle_registration_number:form.registrationNo,
      vehicle_class:form.vehicleClass,
      vehicle_make:form.make,
      vehicle_model:form.model,
      vehicle_fuel_type:form.fuelType,
      vehicle_manufacturing_year:form.manufacturingYear,
      vehicle_capacity:form.capacity,
      vehicle_chassis_number:form.chassisNo,
      vehicle_engine_number:form.engineNo,
      vehicle_rto_name:form.rtoName,
      vehicle_rto_state:form.rtoState,
      policy_product:form.policyProduct,
      idv:form.idv,
      od_premium:form.od,
      add_on_premium:form.addOnPremium,
      tp_premium:form.tp,
      cpa_premium:form.cpa,
      policy_number:form.policyNo,
      insurer_name:currentInsurerLabel,
      policy_start_date:form.validFrom,
      policy_end_date:form.validUpto,
      third_party_end_date:form.tpValidUpto,
      cpa_end_date:form.cpaValidUpto,
    },
    protectedKeys:appliedRc?[...SECTION_02_OCR_FIELDS]:[],
  };
  if(selectedExistingVehicleId&&!(ocrImportContext.protectedKeys?.length))ocrImportContext.protectedKeys=[...SECTION_02_OCR_FIELDS];

  const sourceSection=<Section number="01" title="Policy source & ownership">
    <div><DateField label={isLifeHealthPolicy?"Proposal date":"Policy issuance date"} value={form.issuanceDate} onChange={value=>{if(!conversion)update("issuanceDate",value);}} required/><CompactSourceMeta label="Month" value={form.issuanceDate?new Date(`${form.issuanceDate}T00:00:00`).toLocaleDateString("en-US",{month:"short",year:"2-digit"}):"—"}/></div>
    <div><Select label="Policy type" value={conversion?.target??form.businessLine} onChange={e=>endorsement?selectEndorsementTarget(e.target.value):update("businessLine",e.target.value)} options={policyTypeOptions} placeholder="Select policy type" disabled={isEdit&&(!endorsement||!commercialAccess)} required/></div>
    <div><Select label="Intermediary type" value={form.intermediaryType} onChange={e=>changeIntermediaryType(e.target.value)} disabled={Boolean(conversion)} options={["POSP","MISP","SIBL / Partner"]} placeholder="Select type" required/><div className="flex min-w-0 flex-wrap items-center gap-x-3"><CompactSourceMeta label="RM" value={form.rmName||"Select lead source"}/>{selectedSource?.rmCode?<span className="mt-1.5 inline-flex min-h-[18px] items-center text-[10px] font-semibold text-[#244C73]">ID · {selectedSource.rmCode}</span>:null}</div><input type="hidden" aria-label="RM name" value={form.rmName} readOnly/></div>
    <div><label className={labelClass}>Lead source {form.intermediaryType?<Required/>:null}</label><select className={inputClass} value={selectedSourceId} onChange={e=>changeLeadSource(e.target.value)} disabled={!form.intermediaryType||Boolean(conversion)} required><option value="">{form.intermediaryType?"Select registered source":"Select intermediary type first"}</option>{availableSources.map(item=><option key={item.value} value={item.value}>{item.label} · {item.code}</option>)}</select><div className="flex min-w-0 flex-wrap items-center gap-x-3"><CompactSourceMeta label="ID" value={form.intermediaryCode||"Select lead source"}/>{selectedSource?.mobile?<span className="mt-1.5 inline-flex min-h-[18px] items-center gap-1 text-[10px] font-semibold text-[#244C73]" aria-label={`Lead source mobile ${selectedSource.mobile}`}><Phone className="h-3 w-3" aria-hidden="true"/>{selectedSource.mobile}</span>:null}</div><input type="hidden" aria-label="Intermediary code" value={form.intermediaryCode} readOnly/></div>
  </Section>;

  const progressAt=(index:number):SectionProgress=>sectionProgress[index]??{filled:0,total:1,complete:false,empty:true,remaining:1};
  const showSectionNav=isMotorPolicy||isNonMotorPolicy;

  return <div className={`${motionStyles.policyPage} mx-auto w-full max-w-[1480px] pb-6`}>
    <div className={`${motionStyles.policyHeader} overflow-hidden rounded-t-xl border border-b-0 border-[#D9E2F0] bg-white shadow-[0_8px_22px_rgba(15,23,42,.05)]`}>
      <div className="flex min-h-[52px] items-center bg-[linear-gradient(135deg,#071D49_0%,#123B75_60%,#315B9A_100%)] px-4 py-2 text-white sm:px-5">
        <div className="flex w-full items-center justify-between gap-3"><h1 className="text-[15px] font-semibold tracking-[-0.01em]">{headerTitle}</h1>{!conversion&&!endorsement&&(isMotorPolicy||(isEdit&&isNonMotorPolicy&&endorsementEnabled))?<div className="flex shrink-0 flex-wrap items-center justify-end gap-2">{isEdit&&endorsementEnabled&&initialValues?.policyId?<button type="button" onClick={openEndorsementEntry} disabled={isSubmitting} className="min-h-9 rounded-lg border border-white/40 bg-white/10 px-3 py-2 text-center text-[10px] font-semibold text-white transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-60">Process as Endorsement</button>:null}{isMotorPolicy?<PolicyOcrImportPanel variant="header" context={ocrImportContext} onApply={applyPolicyOcrFields} onClearForm={clearPolicyForm}/>:null}</div>:null}</div>
      </div>
    </div>
    <nav aria-label="Policy sections" className={`${showSectionNav?"sticky top-[72px] z-50 mb-3 flex":"hidden"} min-h-[36px] items-stretch gap-4 overflow-x-auto rounded-b-xl border border-t-0 border-[#D9E2F0] bg-white/96 px-4 shadow-[0_5px_14px_rgba(15,23,42,.06)] backdrop-blur`}>{sectionLabels.map((section,index)=>{const progress=progressAt(index);const active=activeSection===index;return <button key={section} type="button" onClick={()=>goToSection(index)} title={progress.complete?`${section} complete`:`${progress.remaining} required item${progress.remaining===1?"":"s"} remaining`} aria-current={active?"step":undefined} className={`${motionStyles.policyNavStep} group relative flex min-w-fit items-center gap-1.5 border-b-2 px-0.5 py-2 text-[9px] font-semibold transition ${active?"border-[#4F46E5] text-[#3346B8]":"border-transparent text-[#667085] hover:border-[#CBD5E1] hover:text-[#344054]"}`}>{progress.complete?<svg aria-hidden="true" viewBox="0 0 20 20" className={`${motionStyles.policyCheck} h-3 w-3 shrink-0 text-[#159566]`} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m5 10 3 3 7-7"/></svg>:<span className={`text-[8px] font-bold tabular-nums ${active?"text-[#4F46E5]":"text-[#98A2B3]"}`}>{String(index+1).padStart(2,"0")}</span>}<span>{section}</span></button>})}</nav>

    {isNonMotorPolicy?<NonMotorUnifiedMode mode={mode} policyId={initialValues?.policyId} initialValues={nonMotorInitialValues} existingDocuments={nonMotorExistingDocuments} activityStatus={nonMotorActivityStatus} historyActions={historyActions} originalIssuanceDate={isEdit?initialValues?.issuanceDate:null} sourceSection={sourceSection} source={{issuanceDate:form.issuanceDate,intermediaryType:form.intermediaryType,sourceId:selectedSourceId,leadSource:form.leadSource,intermediaryCode:form.intermediaryCode,rmName:form.rmName}} insurers={insurers} customers={customers} manufacturers={manufacturers} sources={sources} onProgressChange={setNonMotorProgress}/>:isMotorPolicy?<>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_336px]"><div className="space-y-4">
        {sourceSection}
        {conversion||endorsement?.sourceBusinessLine==="Non Motor"?<Section number="02" title="Insured identity"><Field label="Insured name" value={form.insuredName} onChange={e=>update("insuredName",e.target.value.toUpperCase())} required/><Field label="Phone number" value={form.phoneNo} onChange={e=>update("phoneNo",e.target.value.replace(/\D/g,"").slice(0,10))} required/><Field label="Insured address" value={endorsementAddress} onChange={e=>setEndorsementAddress(e.target.value)}/><Field label="Policy number" value={form.policyNo} onChange={e=>update("policyNo",e.target.value)} required/></Section>:<>
        <Section number="02" title="Insured & vehicle identification" subtitle={endorsement?"Corrections apply to this policy only; shared customer and vehicle records are preserved.":isEdit?"Linked customer and vehicle details are protected from policy-level edits.":undefined} action={!isEdit?<VehicleRegistrationModeToggle mode={vehicleRegistrationMode} onChange={changeRegistrationMode}/>:null}>
          <div>
            <label className={labelClass}>Registration No. {vehicleRegistrationMode==="registered"&&!isEdit&&!selectedExistingVehicleId?<Required/>:null}<RcStatusIcon state={vehicleRegistrationMode==="unregistered"?"pending":lookupError?"error":isLookingUp?"checking":appliedRc||isEdit?"verified":"idle"}/></label>
            <div className="flex">
              <input className={`${inputClass} min-w-0 rounded-r-none border-r-0 uppercase focus:z-10`} value={form.registrationNo} onChange={e=>{if((!isEdit||endorsement)&&vehicleRegistrationMode==="registered"){setSelectedExistingVehicleId(null);update("registrationNo",normalizeRegistrationInput(e.target.value));setAppliedRc(null);setLookupError(null);}}} onBlur={()=>{if(!isEdit&&vehicleRegistrationMode==="registered")setRegistrationTouched(true);}} aria-invalid={registrationNoError?true:undefined} readOnly={(isEdit&&!endorsement)||vehicleRegistrationMode==="unregistered"} disabled={(isEdit&&!endorsement)||vehicleRegistrationMode==="unregistered"||(!endorsement&&Boolean(selectedExistingVehicleId))} placeholder={vehicleRegistrationMode==="registered"?"MP20AB1234":"Pending after RTO registration"} required={vehicleRegistrationMode==="registered"}/>
              {!isEdit?<button type="button" onClick={fetchRcDetails} disabled={vehicleRegistrationMode==="unregistered"||Boolean(selectedExistingVehicleId)||isLookingUp||!registrationNoValid} aria-label={vehicleRegistrationMode==="unregistered"?"RC lookup unavailable for unregistered vehicles":isLookingUp?"Fetching RC details":"Fetch RC details"} title={vehicleRegistrationMode==="unregistered"?"Available after permanent registration number is issued":isLookingUp?"Fetching RC details":"Fetch RC details"} className="group grid h-10 w-11 shrink-0 place-items-center rounded-l-none rounded-r-xl border border-[#17365D] bg-[#17365D] text-white transition hover:bg-[#214A7A] focus:outline-none focus:ring-2 focus:ring-[#DCE8FA] disabled:cursor-not-allowed disabled:border-[#A8B4C3] disabled:bg-[#A8B4C3] disabled:opacity-70">{isLookingUp?<RcFetchSpinner/>:<RcFetchIcon/>}</button>:null}
            </div>
            {lookupError?<p className="mt-1 text-[8.5px] font-semibold text-red-600">{lookupError}</p>:null}{selectedExistingVehicleId?<div className="mt-1 flex items-center gap-2 text-[8.5px] font-semibold text-[#18794E]"><span>Existing vehicle selected</span><button type="button" onClick={()=>setSelectedExistingVehicleId(null)} className="text-[#315B9A] underline underline-offset-2">Use different vehicle</button></div>:null}
          </div>
          <Field label="Insured name" value={form.insuredName} onChange={e=>update("insuredName",e.target.value.toUpperCase())} placeholder="Customer / insured name" required disabled={!endorsement&&(isEdit||Boolean(selectedExistingVehicleId))}/>
          {endorsement||historyActions?<Field label="Insured address" value={endorsementAddress} onChange={e=>setEndorsementAddress(e.target.value)} placeholder="Insured address" disabled={!endorsement}/>:null}
          <Field label="Phone number" value={form.phoneNo} onChange={e=>update("phoneNo",e.target.value.replace(/\D/g,"").slice(0,10))} placeholder="Mandatory 10 digit mobile" inputMode="numeric" required disabled={!endorsement&&(isEdit||Boolean(selectedExistingVehicleId))}/>
          <div><label className={labelClass}>Class {!isEdit&&!selectedExistingVehicleId?<Required/>:null}{vehicleMeta?<span className="ml-1 truncate text-[8.5px] font-semibold normal-case tracking-normal text-[#315B6B]">{vehicleMeta.description}</span>:null}</label><select className={inputClass} value={form.vehicleClass} onChange={e=>changeVehicleClass(e.target.value)} required disabled={!endorsement&&(isEdit||Boolean(selectedExistingVehicleId))}><option value="">Select class</option>{Object.keys(vehicleClassMap).map(option=><option key={option} value={option}>{option}</option>)}</select></div>
          {isEdit?<Field label="Make" value={form.make} onChange={e=>update("make",e.target.value)} placeholder="Manufacturer" disabled={!endorsement}/>:<Select label="Make" value={form.make} onChange={e=>update("make",e.target.value)} options={manufacturers} placeholder="Select manufacturer" disabled={Boolean(selectedExistingVehicleId)}/>}
          <Field label="Model" value={form.model} onChange={e=>update("model",e.target.value)} placeholder="Model / variant" disabled={!endorsement&&(isEdit||Boolean(selectedExistingVehicleId))}/>
          <div><Select label="Fuel type" value={form.fuelType} onChange={e=>update("fuelType",e.target.value)} options={["Petrol","Diesel","CNG","Electric","Hybrid","Bi-Fuel","Other"]} placeholder="Select fuel" disabled={!endorsement&&(isEdit||Boolean(selectedExistingVehicleId))}/>{form.fuelType==="Diesel"&&form.remarks.includes("IFFCO_FUEL_FROM_JCB_MODEL:")?<p role="note" className="mt-1 text-[10px] leading-4 text-amber-800">Diesel inferred from the JCB 3DX Plus manufacturer model; the policy does not print fuel type.</p>:null}</div>
          <div><Select label="Year of manufacturing" value={form.manufacturingYear} onChange={e=>update("manufacturingYear",e.target.value)} options={Array.from({length:new Date().getFullYear()-1900+1},(_,i)=>String(new Date().getFullYear()-i))} placeholder="Select year" disabled={!endorsement&&(isEdit||Boolean(selectedExistingVehicleId))}/>{form.manufacturingYear && form.remarks.includes("REGISTRATION_YEAR_MANUFACTURING_FALLBACK:") && form.remarks.includes("policy; "+form.manufacturingYear+" was taken") ? <p className="mt-1 text-[10px] leading-4 text-amber-800" role="note">Registration-year fallback — manufacturing year not separately printed on the policy.</p> : null}</div>
          <div><label className={labelClass}>RTO State / City <span className="text-[9px] font-normal text-slate-500">(Optional)</span></label><div className="grid grid-cols-[.9fr_1.1fr] gap-2"><input aria-label="RTO state" className={inputClass} value={form.rtoState} onChange={e=>update("rtoState",e.target.value)} placeholder={isCpmClass?"Not required for CPM":"State"} disabled={(!endorsement&&(isEdit||Boolean(selectedExistingVehicleId)))||isCpmClass}/><input aria-label="RTO city" className={inputClass} value={form.rtoName} onChange={e=>update("rtoName",e.target.value)} placeholder={isCpmClass?"Not required for CPM":"City / RTO name"} disabled={(!endorsement&&(isEdit||Boolean(selectedExistingVehicleId)))||isCpmClass}/></div>{form.remarks.includes("NIA_PROVISIONAL_RTO_FROM_ISSUING_OFFICE:")&&form.rtoName&&form.remarks.includes("NIA_PROVISIONAL_RTO_FROM_ISSUING_OFFICE: "+form.rtoName+",")?<p role="note" className="mt-1 text-[10px] leading-4 text-amber-800">Provisional city from the NIA issuing office; actual registration authority is not printed and must be confirmed when RTO registration is completed.</p>:null}{form.rtoName&&form.remarks.includes("IFFCO_PROVISIONAL_RTO_FROM_INSURED_ADDRESS: "+form.rtoName+",")?<p role="note" className="mt-1 text-[10px] leading-4 text-amber-800">Provisional IFFCO policyholder address city; this is not the registered RTO authority. Update it after the vehicle is registered.</p>:null}</div>
          <Field label={isElectricFuel?"Capacity (kW)":vehicleMeta?`Capacity (${vehicleMeta.capacityLabel})`:"Capacity"} value={form.capacity} onChange={e=>update("capacity",e.target.value)} placeholder={isElectricFuel?"Enter kW":vehicleMeta?`Enter ${vehicleMeta.capacityLabel.toLowerCase()}`:"Select class first"} disabled={(!endorsement&&(isEdit||Boolean(selectedExistingVehicleId)))||!form.vehicleClass}/>
          <Field label="Chassis number" value={form.chassisNo} onChange={e=>update("chassisNo",e.target.value)} placeholder={vehicleRegistrationMode==="unregistered"?"Mandatory for new vehicle":"Fetched from RC or enter manually"} disabled={!endorsement&&(isEdit||Boolean(selectedExistingVehicleId))} required={vehicleRegistrationMode==="unregistered"}/>
          <Field label="Engine number" value={form.engineNo} onChange={e=>update("engineNo",e.target.value)} placeholder={vehicleRegistrationMode==="unregistered"?"Mandatory for new vehicle":"Fetched from RC or enter manually"} disabled={!endorsement&&(isEdit||Boolean(selectedExistingVehicleId))} required={vehicleRegistrationMode==="unregistered"}/>
        </Section>

        <Section number="03" title="Policy product, premium & validity">
          <Select label="Policy product" value={form.policyProduct} onChange={e=>changePolicyProduct(e.target.value)} options={policyProducts} placeholder="Select product" disabled={!form.vehicleClass} required/>
          <Field label="Policy number" value={form.policyNo} onChange={e=>update("policyNo",e.target.value)} placeholder="Policy number" required/>
          <div><label className={labelClass}>Insurance company <Required/></label><select className={inputClass} value={form.insurerId} onChange={e=>update("insurerId",e.target.value)} required><option value="">Select insurer</option>{insurers.map(i=><option key={i.value} value={i.value}>{i.label}</option>)}</select></div>
          <Field label="IDV" type="number" min="0" step="any" value={isThirdPartyPolicy?"0":form.idv} onChange={e=>update("idv",e.target.value)} onBlur={()=>normalizePremiumField("idv")} placeholder="₹ 0.00" disabled={isThirdPartyPolicy} required/>
          <Field label="OD premium" type="number" min="0" step="any" value={isThirdPartyPolicy?"0":form.od} onChange={e=>update("od",e.target.value)} onBlur={()=>normalizePremiumField("od")} placeholder="₹ 0.00" disabled={isThirdPartyPolicy} required/>
          <Field label="Add-on premium" type="number" min="0" step="any" value={form.addOnPremium} onChange={e=>update("addOnPremium",e.target.value)} onBlur={()=>normalizePremiumField("addOnPremium")} placeholder="₹ 0.00"/>
          {isCpmClass
            ? <BlockedPremiumField label="TP premium"/>
            : <Field label="TP premium" type="number" min="0" step="any" value={form.tp} onChange={e=>update("tp",e.target.value)} onBlur={()=>normalizePremiumField("tp")} placeholder="₹ 0.00" required={form.policyProduct!=="SAOD"}/>}
          {isCpmClass
            ? <BlockedPremiumField label="CPA amount"/>
            : <Field label="CPA amount" type="number" min="0" step="0.01" value={form.cpa} onChange={e=>{const value=e.target.value;setForm(current=>({...current,cpa:value,cpaOpted:Number(value||0)>0?"Yes":"No"}));}} onBlur={()=>normalizePremiumField("cpa")} placeholder="₹ 0.00" required={false}/>}
          {["TWP","PCP"].includes(form.vehicleClass) && form.policyProduct==="Bundled" ? (
            <div className="col-span-full grid gap-3 sm:grid-cols-4">
              <div>
                <label className={labelClass}>Policy Validity From <Required/></label>
                <FormattedDateInput ariaLabel="Policy Validity From" value={form.validFrom}
                  onChange={value=>setForm(current=>({...current,validFrom:value,validUpto:coverExpiry(value,1),tpValidUpto:coverExpiry(value,current.vehicleClass==="TWP"?5:3),cpaValidUpto:coverExpiry(value,current.vehicleClass==="TWP"?5:3)}))}
                  required className="h-10 w-full rounded-xl border border-[#D8DEE9] bg-white px-3 text-[10px]"/>
              </div>
              {[
                {name:"OD Validity Upto",key:"validUpto" as const,years:1},
                {name:"TP Validity Upto",key:"tpValidUpto" as const,years:form.vehicleClass==="TWP"?5:3},
                {name:"CPA Validity Upto",key:"cpaValidUpto" as const,years:form.vehicleClass==="TWP"?5:3}
              ].map(cover=><div key={cover.name}>
                <label className={labelClass}>{cover.name} <Required/></label>
                <FormattedDateInput ariaLabel={cover.name} value={form[cover.key]||coverExpiry(form.validFrom,cover.years)}
                  onChange={value=>update(cover.key,value)} required
                  className="h-10 w-full rounded-xl border border-[#D8DEE9] bg-white px-3 text-[10px]"/>
              </div>)}
            </div>
          ) : <PolicyValidityField validFrom={form.validFrom} validUpto={form.validUpto} onFromChange={value=>setForm(current=>({...current,validFrom:value,validUpto:policyExpiryFrom(value)}))} onUptoChange={value=>update("validUpto",value)}/>}
        </Section></>}
        {conversion?<EndorsementConversionFields value={conversion} onChange={next=>{setConversion(next);}} insurers={insurers} targetVehicles={endorsement?.targetVehicles??[]}/>:null}
      </div>{conversion||endorsement?.sourceBusinessLine==="Non Motor"?null:<LiveSummary completion={completion} net={calculations.net} gst={calculations.gst} gross={calculations.gross} printedTaxMatched={calculations.printedTaxMatched} hasPrintedPremiumReference={Boolean(printedPremiumReference)} access={commercialAccess} payinEntered={payinEntered} payoutEntered={payoutEntered} totalPayin={calculations.totalPayin} totalPayout={calculations.grossPayout} payinOd={form.projectedOdPercent} payinTp={form.projectedTpPercent} payoutOd={form.payoutOdPercent} payoutTp={form.payoutTpPercent} onOpen={setCommercialModal}/>}</div>


      {endorsement?(()=>{
        const documentActions=<div className="order-first mr-auto flex min-w-0 flex-wrap items-center gap-2 text-[10px]">
          {endorsement.originalCopyUrl?<a href={endorsement.originalCopyUrl} target="_blank" rel="noreferrer" className="rounded-xl border border-[#CBD5E1] px-3 py-2 font-semibold text-[#17365D]">View Original Copy</a>:<span className="text-slate-500">Original copy unavailable</span>}
          <a href={`/policy-intakes/${encodeURIComponent(endorsement.intakeId)}/document`} target="_blank" rel="noopener noreferrer" className="rounded-xl border border-[#CBD5E1] px-3 py-2 font-semibold text-[#17365D]">View Endorsement Copy</a>
          <label className="inline-flex max-w-[220px] cursor-pointer items-center gap-1 rounded-xl border border-[#CBD5E1] px-3 py-2 font-semibold text-[#17365D]" title="Optional endorsement PDF, max 15 MB"><span className="truncate">{endorsementPdf?.name??"Upload Endorsement Copy"}</span><input type="file" accept="application/pdf,.pdf" className="sr-only" disabled={isSubmitting} onChange={e=>{const file=e.target.files?.[0]??null;if(file&&(!file.name.toLowerCase().endsWith(".pdf")||file.size<5||file.size>15*1024*1024)){setEndorsementPdf(null);e.target.value="";setSubmitError("Select a PDF up to 15 MB.");return;}setSubmitError(null);setEndorsementPdf(file);}}/></label>
        </div>;
        return endorsementFooter?createPortal(documentActions,endorsementFooter):documentActions;
      })():null}
      <div role="region" aria-label="Policy save actions" className="mt-4 rounded-xl border border-[#D9E2F0] bg-white px-4 py-3 shadow-sm" data-policy-edit-original-actions={isEdit ? "" : undefined}>
        <div className="mx-auto flex max-w-[1480px] items-center justify-end gap-2">{draftSaveError?<span className="mr-auto text-[9px] font-semibold text-red-600">{draftSaveError}</span>:null}{sourceIntakeId?<button type="button" onClick={()=>{void saveDraftInOrder({...form,registrationMode:vehicleRegistrationMode} as PolicyIntakeDraft).then(result=>{if(result.ok){draftRevisionRef.current=result.revision;if(returnToAiStudio){router.push("/development/ai-policy-onboarding?view=processing");}else{router.push(`/policy-intakes/${encodeURIComponent(sourceIntakeId)}`);}}else setDraftSaveError(result.error);});}} className="rounded-xl border border-[#CBD5E1] px-4 py-2.5 text-[10px] font-semibold">{returnToAiStudio ? "Save & Return to AI Studio" : <>Save &amp; Return to Intake</>}</button>:<Link href="/policies" onClick={()=>{if(!isEdit)try{sessionStorage.removeItem(POLICY_DRAFT_KEY);}catch{}}} className="rounded-xl border border-[#CBD5E1] px-4 py-2.5 text-[10px] font-semibold">Cancel</Link>}<button type="button" onClick={()=>submitPolicy()} disabled={isSubmitting||Boolean(draftSaveError)} className="rounded-xl bg-[#17365D] px-5 py-2.5 text-[10px] font-bold text-white disabled:opacity-60">{isSubmitting?pendingText:submitText}</button></div></div>
    </>:isLifeHealthPolicy?<div className="space-y-3">{sourceSection}<LifeHealthPolicyForm key={form.businessLine} policyType={form.businessLine as "Life"|"Health"} insurers={lifeHealthInsurers} source={{sourcingDate:form.issuanceDate,intermediaryType:form.intermediaryType,sourceId:selectedSourceId,leadSource:form.leadSource,intermediaryCode:form.intermediaryCode,rmName:form.rmName,rmCode:selectedSource?.rmCode??""}}/></div>:null}

    {dateApprovalOpen&&isMotorPolicy&&dateApprovalRequired?<PolicyDateApprovalDialog issuanceDate={form.issuanceDate} policyNumber={form.policyNo} operation={isEdit?"edit":"create"} existingPolicyId={isEdit?initialValues?.policyId:null} intermediaryCode={form.intermediaryCode} verifiedApprovalId={dateApprovalId} onApproved={setDateApprovalId} onClose={()=>setDateApprovalOpen(false)} onConfirm={()=>submitPolicy(true)} submitting={isSubmitting}/>:null}
    {endorsementEntryOpen&&isEdit&&endorsementEnabled&&!endorsement?<ModalShell title="Process as Endorsement" subtitle="Select the Policy Intake containing the insurer-issued endorsement PDF for this policy." onClose={()=>{if(!endorsementEntryPending)setEndorsementEntryOpen(false);}} footer={<div className="flex flex-wrap justify-end gap-2"><button type="button" disabled={endorsementEntryPending} onClick={()=>setEndorsementEntryOpen(false)} className="rounded-xl border border-[#CBD5E1] px-4 py-2.5 text-[10px] font-semibold disabled:opacity-60">Cancel</button><button type="button" disabled={endorsementEntryPending||!endorsementIntakeReference.trim()} onClick={continueEndorsementEntry} className="rounded-xl bg-[#17365D] px-5 py-2.5 text-[10px] font-bold text-white disabled:opacity-60">{endorsementEntryPending?"Verifying…":"Continue"}</button></div>}>
      {isNonMotorPolicy?<p role="note" className="mb-3 rounded-lg bg-amber-50 p-2 text-[10px] font-medium text-amber-900">The current Non-Motor endorsement workflow supports changing the business line only. Same-line endorsements are not yet supported.</p>:null}
      <label className="block text-xs font-semibold text-[#17365D]" htmlFor="endorsement-intake-reference">Policy Intake number</label>
      <input id="endorsement-intake-reference" autoFocus value={endorsementIntakeReference} onChange={event=>{setEndorsementIntakeReference(event.target.value);setEndorsementEntryError(null);}} disabled={endorsementEntryPending} maxLength={64} placeholder="PIR-YYMMDD-XXXXXX" onKeyDown={event=>{if(event.key==="Enter"){event.preventDefault();continueEndorsementEntry();}}} className="mt-2 w-full rounded-xl border border-[#CBD5E1] px-3 py-2.5 text-xs text-[#17365D]"/>
      <p className="mt-2 text-[10px] leading-4 text-slate-600">The intake must contain the current endorsement PDF and match this policy. Continuing opens the saved policy in endorsement mode; unsaved edits on this page are not carried over.</p>
      <Link href="/policy-intakes" target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-[10px] font-semibold text-[#315B9A] underline">Open Policy Intakes</Link>
      {endorsementEntryError?<p role="alert" className="mt-3 rounded-lg bg-rose-50 p-2 text-[10px] font-semibold text-rose-700">{endorsementEntryError}</p>:null}
    </ModalShell>:null}
    {endorsement&&endorsementConfirmOpen?<ModalShell title="Confirm endorsement" subtitle="Confirm that the changes are based on the insurer-issued endorsement." onClose={()=>setEndorsementConfirmOpen(false)} footer={<div className="flex justify-end gap-2"><button type="button" onClick={()=>setEndorsementConfirmOpen(false)} className="rounded-xl border border-[#CBD5E1] px-4 py-2.5 text-[10px] font-semibold">Cancel</button><button type="button" disabled={isSubmitting} onClick={()=>{if(adjustmentEnabled&&endorsement.financiallySettled&&commercialAccess&&!conversion){const values=[adjustment.premiumDelta,adjustment.payinDelta,adjustment.payoutDelta];if(adjustment.reason.trim().length<5||values.some(v=>! /^-?[0-9]{1,10}([.][0-9]{1,2})?$/.test(v))||values.every(v=>Number(v)===0)){setEndorsementConfirmOpen(false);setSubmitError("Enter a valid non-zero financial difference and a reason of at least 5 characters.");return;}}setEndorsementConfirmOpen(false);submitPolicy(dateApprovalRequired,true);}} className="rounded-xl bg-[#17365D] px-5 py-2.5 text-[10px] font-bold text-white disabled:opacity-60">Confirm &amp; Save</button></div>}>
      <p className="text-xs text-[#475467]">The original policy copy and endorsement history will be preserved.</p>
      {endorsement.financiallySettled&&commercialAccess&&!conversion?<div className="mt-3 border-t border-[#E6EBF2] pt-3">
        <p className="text-xs text-[#475467]">Existing financial transactions are settled and cannot be overwritten.</p>
        {!adjustmentEnabled?<button type="button" onClick={()=>setAdjustmentEnabled(true)} className="mt-2 rounded-lg border border-[#CBD5E1] px-3 py-2 text-[10px] font-semibold text-[#17365D]">Add financial adjustment</button>:<div className="mt-2 grid gap-2 sm:grid-cols-2">
          <p className="col-span-full text-xs text-[#475467]">Enter signed differences, not revised totals. Accounts approval is required. Keep the original posted premium fields unchanged.</p>
          {(["premiumDelta","payinDelta","payoutDelta","reason"] as const).map(key=><label key={key} className="block text-xs">{({premiumDelta:"Premium difference (₹)",payinDelta:"Insurer pay-in difference (₹)",payoutDelta:"Partner payout difference (₹)",reason:"Reason"})[key]}<input className="mt-1 block w-full rounded border p-2" value={adjustment[key]} onChange={e=>setAdjustment(previous=>({...previous,[key]:e.target.value}))}/></label>)}
          <button type="button" onClick={()=>{setAdjustmentEnabled(false);setAdjustment({premiumDelta:"0",payinDelta:"0",payoutDelta:"0",reason:""});}} className="col-span-full justify-self-start text-xs font-semibold text-[#17365D]">Remove financial adjustment</button>
        </div>}
      </div>:null}
    </ModalShell>:null}
    {submitError?<ValidationErrorDialog message={submitError} onClose={()=>setSubmitError(null)}/>:null}
    {commercialModal==="payin"?<ProjectedPayinModal form={form} update={update} calculations={calculations} receipts={initialValues?.payinReceipts??[]} onClose={()=>setCommercialModal(null)}/>:null}
    {commercialModal==="payout"?<PartnerPayoutModal form={form} update={update} calculations={calculations} onClose={()=>setCommercialModal(null)}/>:null}
    {!isEdit&&rcReview?<RcModal review={rcReview} groups={applyGroups} setGroups={setApplyGroups} manufacturers={manufacturers} selectedMake={rcReviewMake} setSelectedMake={setRcReviewMake} onCancel={()=>{setRcReview(null);setRcReviewMake("");}} onUse={useRcDetails}/>:null}
    {!isEdit&&customerCandidates?<CustomerMatchModal candidates={customerCandidates} onChoose={chooseCustomer} onCancel={()=>setCustomerCandidates(null)}/>:null}
    {!isEdit&&ownershipConflict?<OwnershipModal conflict={ownershipConflict} onResolve={resolveOwnership} onCancel={()=>setOwnershipConflict(null)} endorsementIntakeId={endorsementEnabled?sourceIntakeId:null} onEndorse={policyId=>{if(sourceIntakeId)router.push(`/policies/${encodeURIComponent(policyId)}/edit?endorsement_intake=${encodeURIComponent(sourceIntakeId)}`);}}/>:null}
    {!isEdit&&businessConflict?<PolicyBusinessConflictModal allowEndorsement={endorsementEnabled&&Boolean(sourceIntakeId)} conflict={businessConflict} onAction={resolveBusinessConflict} onCancel={()=>setBusinessConflict(null)}/>:null}
    {!isEdit&&replacementConflict?<PolicyReplacementModal conflict={replacementConflict} defaultEffectiveDate={form.validFrom} onConfirm={confirmPolicyReplacement} onCancel={()=>setReplacementConflict(null)}/>:null}
  </div>;
}

function ProjectedPayinModal({form,update,calculations,receipts,onClose}:{form:FormState;update:<K extends keyof FormState>(key:K,value:FormState[K])=>void;calculations:{projectedOd:number;projectedTp:number;totalPayin:number};receipts:Array<{date:string;amount:number}>;onClose:()=>void}){
 const [expanded,setExpanded]=useState(false);
 const bundled=["TWP","PCP"].includes(form.vehicleClass)&&form.policyProduct==="Bundled";
 const years=bundled?(form.vehicleClass==="TWP"?5:3):1;
 const total=calculations.totalPayin;
 const received=receipts.reduce((sum,item)=>sum+Math.max(0,item.amount),0);
 const pending=Math.max(0,total-received);
 const tp=Number(form.tp||0),cpa=form.cpaOpted==="Yes"?Number(form.cpa||0):0,rate=Number(form.projectedTpPercent||0)/100;
 const recurring=bundled?((form.partialTp?tp/years:0)+(form.partialCpa?cpa/years:0))*rate:0;
 const firstYearAmount=total;
 let consumed=0;
 const dates=Array.from({length:years},(_,i)=>{
   const base=form.validFrom||form.issuanceDate;
   const date=i===0?base:coverExpiry(base,i).replace(/^(\\d{4})-(\\d{2})-(\\d{2})$/,(_,y,month,day)=>{const d=new Date(Date.UTC(Number(y),Number(month)-1,Number(day)+1));return d.toISOString().slice(0,10);});
   const expected=i===0?firstYearAmount:recurring;
   const got=Math.min(expected,Math.max(0,received-consumed));consumed+=expected;
   return {date,expected,received:got,pending:Math.max(0,expected-got)};
 });
 return <ModalShell title="Projected Insurer Pay-in" subtitle="Projected pay-in only. This does not create billing or confirm what the insurer will actually pay." onClose={onClose} footer={<div className="flex justify-end"><button type="button" onClick={onClose} className="rounded-xl bg-[#17365D] px-5 py-2.5 text-[10px] font-bold text-white">Save & Close</button></div>}>
  <div className="grid gap-3 sm:grid-cols-2">
   <div><PercentField label="OD Pay-in %" value={form.projectedOdPercent} onChange={v=>update("projectedOdPercent",v)}/></div>
   <div>
    <div className="mb-1.5 flex items-center justify-between gap-1">
     <label className="text-[9px] font-bold uppercase tracking-[0.055em] text-[#475467]">TP/CPA Pay-in %</label>
     {bundled?<div className="flex items-center gap-1.5 text-[8px] font-semibold text-[#475467]"><span className="text-[7px] uppercase">Partial</span>
      <label className="flex items-center gap-0.5">TP <input aria-label="Partial TP pay-in" type="checkbox" checked={form.partialTp} onChange={e=>update("partialTp",e.target.checked)} className="h-3 w-3 accent-green-600"/></label>
      <label className="flex items-center gap-0.5">CPA <input aria-label="Partial CPA pay-in" type="checkbox" checked={form.partialCpa} onChange={e=>update("partialCpa",e.target.checked)} className="h-3 w-3 accent-green-600"/></label>
     </div>:null}
    </div>
    <input aria-label="TP/CPA Pay-in %" type="number" min="0" max="100" step="0.01" value={form.projectedTpPercent} onChange={e=>update("projectedTpPercent",e.target.value)} placeholder="0.00" className={inputClass}/>
   </div>
   <Field label="Insurer scheme" type="number" min="0" step="0.01" value={form.insurerScheme} onChange={e=>update("insurerScheme",e.target.value)} placeholder="₹ 0.00"/>
   <CalculatedField label="Projected total pay-in" value={money.format(total)}/>
  </div>
  <div className="mt-4 rounded-xl border border-[#E4DFF2] bg-[#FAF8FF] p-3">
   <div className="flex items-center justify-between gap-2"><span className="text-[10px] font-semibold text-[#17365D]">Pay-in summary</span><button type="button" onClick={()=>setExpanded(v=>!v)} className="text-[9px] font-bold text-[#315B9A]">{expanded?"Show Less":"Show More"}</button></div>
   <div className="mt-2 grid grid-cols-3 gap-2">{[["Total Projected Payin",total],["Total Payin Received",received],["Payin Pending",pending]].map(([label,value])=><div key={String(label)}><p className="text-[8px] text-[#667085]">{label}</p><p className="text-[11px] font-bold text-[#17365D]">{money.format(Number(value))}</p></div>)}</div>
   {expanded?<div className="mt-3 overflow-auto"><table className="w-full text-left text-[9px]"><thead><tr>{["Date","Projected Payin","Received Payin","Pending Payin"].map(h=><th key={h} className="border-b py-2">{h}</th>)}</tr></thead><tbody>{dates.map((row,i)=><tr key={i}><td className="py-2">{displayDate(row.date)||"—"}</td><td>{money.format(row.expected)}</td><td>{money.format(row.received)}</td><td>{money.format(row.pending)}</td></tr>)}</tbody></table><p className="mt-1 text-[8px] text-[#667085]">Year 1 is the current projected pay-in; future dates are indicative partial-cover renewals, not booked receivables. Actual receipts are displayed oldest first.</p></div>:null}
  </div>
 </ModalShell>;
}
function PartnerPayoutModal({form,update,calculations,onClose}:{form:FormState;update:<K extends keyof FormState>(key:K,value:FormState[K])=>void;calculations:{payoutOd:number;payoutTp:number;grossPayout:number};onClose:()=>void}){
 const net=form.payoutBasis==="NET";
 const bundled=["PCP","TWP"].includes(form.vehicleClass)&&form.policyProduct==="Bundled";
 return <ModalShell title="Partner Payout" subtitle="Actual agreed partner payout for this policy. It remains independent from insurer actual pay-in." onClose={onClose} footer={<div className="flex justify-end"><button type="button" onClick={onClose} className="rounded-xl bg-[#17365D] px-5 py-2.5 text-[10px] font-bold text-white">Save & Close</button></div>}>
 <div className="grid gap-3 sm:grid-cols-2">
  <div><PercentField label="Payout OD %" value={form.payoutOdPercent} onChange={v=>update("payoutOdPercent",v)} disabled={form.payoutBasis==="FLAT"}/></div>
  <div>
   <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1">
    <label className="text-[9px] font-bold uppercase tracking-[0.055em] text-[#475467]">Payout TP/CPA %</label>
    {net&&bundled?<div className="flex items-center gap-1.5 text-[8px] font-semibold text-[#475467]"><span className="text-[7px] uppercase tracking-wide">Partial</span>
     <label className="flex items-center gap-1">TP <input aria-label="Partial TP payout" type="checkbox" checked={form.payoutPartialTp} onChange={e=>update("payoutPartialTp",e.target.checked)} className="h-3 w-3 accent-green-600"/></label>
     <label className="flex items-center gap-1">CPA <input aria-label="Partial CPA payout" type="checkbox" checked={form.payoutPartialCpa} onChange={e=>update("payoutPartialCpa",e.target.checked)} className="h-3 w-3 accent-green-600"/></label>
    </div>:null}
   </div>
   <input aria-label="Payout TP/CPA %" type="number" min="0" max="100" step="0.01" value={form.payoutTpPercent} onChange={e=>update("payoutTpPercent",e.target.value)} disabled={!net} placeholder="0.00" className={inputClass}/>
  </div>
  <Select label="Payout basis" value={form.payoutBasis} onChange={e=>update("payoutBasis",e.target.value)} options={["NET","OD","FLAT"]} placeholder="Select basis"/>
  {form.payoutBasis==="FLAT"?<Field label="Total agreed payout" type="number" min="0" step="0.01" value={form.flatPayoutAmount} onChange={e=>update("flatPayoutAmount",e.target.value)}/>:<CalculatedField label="Total agreed payout" value={money.format(calculations.grossPayout)}/> }
 </div>

 </ModalShell>;
}
function Section({number,title,subtitle,badge,action,children}:{number:string;title:string;subtitle?:string;badge?:string;action?:ReactNode;children:ReactNode}){const index=Math.max(0,Number(number)-1);return <section id={`policy-section-${index+1}`} data-section-index={index} className={`${motionStyles.policySection} scroll-mt-[148px] overflow-hidden rounded-2xl border border-[#D9E2F0] bg-white shadow-sm`}><div className="flex min-h-12 items-center justify-between border-b bg-[#FBFCFE] px-4 py-2.5"><div className="flex items-center gap-3"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#17365D] text-[9px] font-bold text-white">{number}</span><div className="flex min-h-8 flex-col justify-center"><h2 className="text-[13px] font-semibold leading-tight">{title}</h2>{subtitle?<p className="mt-0.5 text-[9px] leading-tight text-[#667085]">{subtitle}</p>:null}</div></div><div className="flex items-center gap-2">{badge?<span className="rounded-full border bg-white px-2.5 py-1 text-[8px] text-[#667085]">{badge}</span>:null}{action}</div></div><div className="grid gap-3 p-4 md:grid-cols-2 xl:grid-cols-4">{children}</div></section>;}
function coverExpiry(from:string,years:number):string{
  if(!/^\d{4}-\d{2}-\d{2}$/.test(from))return "";
  const [y,m,d]=from.split("-").map(Number);
  const anniversary=new Date(Date.UTC(y+years,m-1,d));
  if(Number.isNaN(anniversary.getTime()))return "";
  anniversary.setUTCDate(anniversary.getUTCDate()-1);
  return anniversary.toISOString().slice(0,10);
}
function PolicyValidityField({validFrom,validUpto,onFromChange,onUptoChange}:{validFrom:string;validUpto:string;onFromChange:(value:string)=>void;onUptoChange:(value:string)=>void}){return <div><label className={labelClass}>Policy validity <Required/></label><div className="grid h-10 grid-cols-2 overflow-hidden rounded-xl border border-[#D8DEE9] bg-white transition hover:border-[#B8C2D1] focus-within:border-[#315B9A] focus-within:ring-2 focus-within:ring-[#DCE8FA]"><label className="relative min-w-0 border-r border-[#E1E6ED]"><span className="pointer-events-none absolute left-3 top-1 z-10 text-[7px] font-bold uppercase tracking-[.06em] text-[#7A8798]">From</span><FormattedDateInput ariaLabel="Valid from" value={validFrom} onChange={onFromChange} required className="h-full w-full border-0 bg-transparent px-3 pb-0.5 pt-3 text-[9.5px] font-medium text-[#17203A] outline-none"/></label><label className="relative min-w-0"><span className="pointer-events-none absolute left-3 top-1 z-10 text-[7px] font-bold uppercase tracking-[.06em] text-[#7A8798]">Upto</span><FormattedDateInput ariaLabel="Valid upto" value={validUpto} onChange={onUptoChange} required className="h-full w-full border-0 bg-transparent px-3 pb-0.5 pt-3 text-[9.5px] font-medium text-[#17203A] outline-none"/></label></div></div>;}
function CalendarIcon(){return <svg aria-hidden="true" viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="5.5" width="16" height="14" rx="2"/><path d="M8 3.5v4"/><path d="M16 3.5v4"/><path d="M4 10h16"/></svg>;}
function FormattedDateInput({ariaLabel,value,onChange,required,className}:{ariaLabel:string;value:string;onChange:(value:string)=>void;required?:boolean;className:string}){const[display,setDisplay]=useState(()=>displayDate(value));const pickerRef=useRef<HTMLInputElement>(null);useEffect(()=>{setDisplay(displayDate(value));},[value]);const commit=()=>{if(!display.trim()){onChange("");return;}const parsed=parseDisplayDate(display);if(parsed){onChange(parsed);setDisplay(displayDate(parsed));}else setDisplay(displayDate(value));};return <div className="relative h-10 w-full"><input aria-label={ariaLabel} value={display} onChange={e=>setDisplay(dateTyping(e.target.value))} onBlur={commit} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();commit();}}} inputMode="numeric" maxLength={10} placeholder="DD/MM/YYYY" required={required} className={`${className} pr-8 placeholder:text-[#A8B2C0]`}/><input ref={pickerRef} aria-hidden="true" tabIndex={-1} type="date" value={value} onChange={e=>{onChange(e.target.value);setDisplay(displayDate(e.target.value));}} className="pointer-events-none absolute bottom-0 right-0 h-px w-px opacity-0"/><button type="button" tabIndex={-1} aria-label={`Open ${ariaLabel} calendar`} onMouseDown={e=>e.preventDefault()} onClick={()=>{const picker=pickerRef.current;if(!picker)return;if(typeof picker.showPicker==="function")picker.showPicker();else picker.click();}} className="absolute inset-y-0 right-1.5 my-auto grid h-7 w-7 place-items-center rounded-md text-[#53657D] transition hover:bg-[#EEF3F8] hover:text-[#17365D]"><CalendarIcon/></button></div>;}
function DateField({label,value,onChange,required}:{label:string;value:string;onChange:(value:string)=>void;required?:boolean}){return <div><label className={labelClass}>{label}{required?<Required/>:null}</label><FormattedDateInput ariaLabel={label} value={value} onChange={onChange} required={required} className={inputClass}/></div>;}
function Field({label,required,...props}:InputHTMLAttributes<HTMLInputElement>&{label:string}){return <div><label className={labelClass}>{label}{required&&!props.disabled?<Required/>:null}</label><input {...props} required={required&&!props.disabled} className={inputClass}/></div>;}
function BlockedPremiumField({label}:{label:string}){return <div><label className={labelClass}>{label}</label><div aria-disabled="true" className={`${inputClass} flex cursor-not-allowed items-center bg-[#F4F7FA] text-[#64748B]`}>0</div></div>;}
const CONVERSION_RISK_FIELDS:Record<string,Array<[string,string]>>={
 "Fire & Property":[["riskTitle","Risk description"],["riskLocation","Risk location"],["occupancyType","Occupancy type"]],
 "Burglary":[["riskTitle","Risk description"],["riskLocation","Risk location"],["occupancyType","Occupancy type"]],
 "Package Policy":[["riskTitle","Risk description"],["riskLocation","Risk location"],["occupancyType","Occupancy type"]],
 "Marine":[["cargoDescription","Cargo description"],["transitFrom","Transit from"],["transitTo","Transit to"],["transitMode","Transit mode"]],
 "Engineering":[["projectName","Project / equipment"],["riskLocation","Risk location"]],
 "Liability":[["natureOfBusiness","Nature of business"],["liabilityType","Liability type"]],
 "Employee Compensation":[["natureOfBusiness","Nature of business"],["employeeCount","Employee count"],["annualWages","Annual wages"]],
 "Cyber":[["businessName","Business name"],["natureOfBusiness","Nature of business"]],
 "Contractor Plant & Machinery":[["cpmMake","Make"],["cpmModel","Model"],["cpmFuel","Fuel"],["cpmYear","Manufacturing year"],["cpmCapacity","Capacity"],["cpmChassis","Chassis"],["cpmEngine","Engine"],["cpmOd","OD premium"],["cpmAddOn","Add-on premium"]],
 "Travel":[["riskTitle","Risk description"],["riskLocation","Risk location"]],
 "Personal Accident":[["riskTitle","Risk description"],["riskLocation","Risk location"]],
 "Other":[["riskTitle","Risk description"],["riskLocation","Risk location"]]
};
function EndorsementConversionFields({value,onChange,insurers,targetVehicles}:{value:EndorsementConversion;onChange:(v:EndorsementConversion)=>void;insurers:Props["insurers"];targetVehicles:Array<{id:string;label:string;revision:string;vehicleClass:string}>}){
 const set=(key:keyof EndorsementConversion,next:string)=>onChange({...value,[key]:next});
 return <Section number="03" title={`Convert to ${value.target}`}>
  <p className="col-span-full text-xs text-slate-600">Enter the actual target policy details from the insurer document. The original policy ID, source, dates and document history are retained. Conversion is restricted to policies without claims, posted accounts or entered commercial projections.</p>
  <div><label className={labelClass}>Target insurer <Required/></label><select className={inputClass} value={value.insurerId} onChange={e=>set("insurerId",e.target.value)}><option value="">Select insurer</option>{insurers.filter(i=>value.target==="Non Motor"||value.target==="Motor"?i.segment==="general":value.target==="Life"?i.segment==="life":i.segment==="general"||i.segment==="health").map(i=><option key={i.value} value={i.value}>{i.label}</option>)}</select></div>
  {value.target==="Motor"?<Select label="Target product" value={value.product} onChange={e=>set("product",e.target.value)} options={["Package","Third Party","SAOD","Bundled"]} placeholder="Select product" required/>:<Field label="Target product" value={value.product} onChange={e=>set("product",e.target.value)} required/>}
  {value.target==="Motor"?<><div><label className={labelClass}>Verified customer vehicle <Required/></label><select className={inputClass} value={value.risk.vehicleId??""} onChange={e=>{const v=targetVehicles.find(x=>x.id===e.target.value);onChange({...value,risk:{...value.risk,vehicleId:v?.id??"",vehicleRevision:v?.revision??"",vehicleClass:v?.vehicleClass??""}});}}><option value="">Select matching vehicle</option>{targetVehicles.map(v=><option key={v.id} value={v.id}>{v.label} · {v.vehicleClass}</option>)}</select>{!targetVehicles.length?<p className="text-xs text-red-600">No customer vehicle matches the intake registration or chassis. Verify the vehicle master before conversion.</p>:null}</div>{(["od","tp","addOn","cpa"] as const).map(k=><Field key={k} label={{od:"OD premium",tp:"TP premium",addOn:"Add-on premium",cpa:"CPA premium"}[k]} type="number" min="0" step="0.01" value={value.risk[k]??""} onChange={e=>onChange({...value,risk:{...value.risk,[k]:e.target.value}})} required/>)}{value.product==="Bundled"?<><DateField label="TP valid up to" value={value.risk.tpValidUpto??""} onChange={date=>onChange({...value,risk:{...value.risk,tpValidUpto:date}})} required/><DateField label="CPA valid up to" value={value.risk.cpaValidUpto??""} onChange={date=>onChange({...value,risk:{...value.risk,cpaValidUpto:date}})} required/></>:null}</>:value.target==="Non Motor"?<><Select label="Risk category" value={value.category} onChange={e=>onChange({...value,category:e.target.value,risk:{}})} options={Object.keys(CONVERSION_RISK_FIELDS)} placeholder="Select category" required/>{(CONVERSION_RISK_FIELDS[value.category]??[]).map(([key,label])=>key==="transitMode"?<Select key={key} label={label} value={value.risk[key]??""} onChange={e=>onChange({...value,risk:{...value.risk,[key]:e.target.value}})} options={["Road","Rail","Air","Sea","Multimodal"]} placeholder="Select mode" required/>:<Field key={key} label={label} value={value.risk[key]??""} onChange={e=>onChange({...value,risk:{...value.risk,[key]:e.target.value}})} required/>)}</>:<>
  <Field label="Proposal number" value={value.proposal} onChange={e=>set("proposal",e.target.value)} required/><DateField label="Original proposal date" value={value.sourcingDate} onChange={date=>set("sourcingDate",date)} required/>
  <Select label="Payment frequency" value={value.frequency} onChange={e=>set("frequency",e.target.value)} options={["Monthly","Quarterly","Half Yearly","Annually","One Time"]} placeholder="Select frequency" required/>
  <Select label="Payment mode" value={value.paymentMode} onChange={e=>set("paymentMode",e.target.value)} options={["Cheque","NEFT/RTGS","UPI","Credit/Debit Card","Net Banking"]} placeholder="Select mode" required/>
  <Field label="Premium paying term" value={value.ppt} onChange={e=>set("ppt",e.target.value)}/><Field label="Policy duration" value={value.duration} onChange={e=>set("duration",e.target.value)}/></>}
  {(["net","gst","gross","sumInsured"] as const).map(key=><Field key={key} label={{net:"Net premium",gst:"GST",gross:"Gross premium",sumInsured:"Sum insured"}[key]} type="number" min="0" step="0.01" value={value[key]} onChange={e=>set(key,e.target.value)} disabled={key==="gst"&&value.target!=="Non Motor"&&value.target!=="Motor"} required/>)}
 </Section>;
}
function Select({label,options,placeholder,required,...props}:SelectHTMLAttributes<HTMLSelectElement>&{label:string;options:string[];placeholder:string}){const unique=Array.from(new Set(options.filter(Boolean)));return <div><label className={labelClass}>{label}{required&&!props.disabled?<Required/>:null}</label><select {...props} required={required&&!props.disabled} className={inputClass}><option value="">{placeholder}</option>{unique.map(o=><option key={o} value={o}>{o}</option>)}</select></div>;}
function VehicleRegistrationModeToggle({mode,onChange}:{mode:VehicleRegistrationMode;onChange:(mode:VehicleRegistrationMode)=>void}){const registered=mode==="registered";return <div className="inline-flex h-8 items-center rounded-full border border-[#D5E0EF] bg-white p-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,.9),0_5px_14px_rgba(15,23,42,.06)]" role="radiogroup" aria-label="Vehicle registration status"><button type="button" role="radio" aria-checked={registered} onClick={()=>onChange("registered")} className={`relative inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[8.5px] font-bold transition ${registered?"bg-[#17365D] text-white shadow-[0_5px_12px_rgba(23,54,93,.22)]":"text-[#667085] hover:bg-[#F5F8FC]"}`}><RegistrationBadgeIcon active={registered}/><span>Registered</span></button><button type="button" role="radio" aria-checked={!registered} onClick={()=>onChange("unregistered")} className={`relative inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[8.5px] font-bold transition ${!registered?"bg-[linear-gradient(135deg,#315B9A,#19A7A0)] text-white shadow-[0_5px_12px_rgba(25,167,160,.22)]":"text-[#667085] hover:bg-[#F5F8FC]"}`}><PendingBadgeIcon active={!registered}/><span>Unregistered</span></button></div>;}
function CalculatedSubline({value}:{value:string}){return <div className="mt-1.5 px-0.5 text-[9px] text-[#7A8798]">Calculated Amt. : <span className="font-semibold text-[#315B6B]">{value}</span></div>;}
function CalculatedField({label,value}:{label:string;value:string}){return <div><label className={labelClass}>{label}</label><div className="flex h-10 items-center rounded-xl border border-[#E1E7EF] bg-[#F8FAFC] px-3"><span className="text-[11px] font-bold text-[#17365D]">{value}</span><span className="ml-auto text-[7.5px] font-semibold uppercase tracking-[.05em] text-[#98A2B3]">Auto</span></div></div>;}
function PercentField({label,value,onChange,disabled}:{label:string;value:string;onChange:(v:string)=>void;disabled?:boolean}){return <Field label={label} type="number" min="0" max="100" step="0.01" value={value} onChange={e=>onChange(e.target.value)} disabled={disabled} placeholder="0.00"/>;}
function Required(){return <span className="text-red-500">*</span>;}
function RegistrationBadgeIcon({active}:{active:boolean}){return <svg aria-hidden="true" viewBox="0 0 20 20" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={active?2.1:1.8} strokeLinecap="round" strokeLinejoin="round"><rect x="3.5" y="5" width="13" height="10" rx="2.2"/><path d="M6.5 8h7"/><path d="M6.5 11h3.5"/><path d="m12 12 1.1 1.1 2.2-2.7"/></svg>;}
function PendingBadgeIcon({active}:{active:boolean}){return <svg aria-hidden="true" viewBox="0 0 20 20" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={active?2.1:1.8} strokeLinecap="round" strokeLinejoin="round"><path d="M5 6.5 10 3l5 3.5v7L10 17l-5-3.5z"/><path d="M10 7.2v3.3"/><path d="M10 13.5h.01"/></svg>;}
function RcFetchIcon(){return <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[17px] w-[17px]" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M16 3h3a2 2 0 0 1 2 2v3"/><path d="M8 21H5a2 2 0 0 1-2-2v-3"/><circle cx="13" cy="12" r="4"/><path d="m16 15 3 3"/></svg>;}
function RcFetchSpinner(){return <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[17px] w-[17px] animate-spin" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M21 12a9 9 0 1 1-6.2-8.56"/></svg>;}
function RcStatusIcon({state}:{state:"idle"|"checking"|"verified"|"error"|"pending"}){const config={idle:{title:"RC not checked",className:"text-[#98A2B3]",node:<circle cx="12" cy="12" r="6"/>},checking:{title:"Checking RC",className:"animate-spin text-[#3B82F6]",node:<path d="M20 12a8 8 0 1 1-5.5-7.61"/>},verified:{title:"RC verified",className:"text-[#16A36A]",node:<><circle cx="12" cy="12" r="8"/><path d="m8.5 12 2.2 2.2 4.8-5"/></>},error:{title:"RC verification error",className:"text-[#DC3545]",node:<><circle cx="12" cy="12" r="8"/><path d="M12 8v5"/><path d="M12 16h.01"/></>},pending:{title:"Registration pending",className:"text-[#315B9A]",node:<><circle cx="12" cy="12" r="8"/><path d="M12 8v4"/><path d="m10 14 2 2 2-2"/></>}}[state];return <span className="inline-flex items-center" title={config.title} aria-label={config.title}><svg aria-hidden="true" viewBox="0 0 24 24" className={`h-3.5 w-3.5 ${config.className}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{config.node}</svg></span>;}
function CompactSourceMeta({label,value,source}:{label:string;value:string;source?:string}){const sourceTone=source==="Auto"?"text-[#16825D]":source==="Assigned"?"text-[#3B6EA8]":source==="Master"?"text-[#7657A6]":"text-[#718096]";const hasValue=Boolean(value&&value!=="Select lead source");return <div className="mt-1.5 min-h-[18px] px-0.5"><div className="flex min-w-0 items-center gap-1.5 leading-[1.15]"><span className="shrink-0 text-[8.5px] font-semibold tracking-[.015em] text-[#718096]">{label}</span>{source?<span className={`shrink-0 text-[7.5px] font-bold uppercase tracking-[.07em] ${sourceTone}`}>{source}</span>:null}<span className="shrink-0 text-[8.5px] font-semibold text-[#C1CAD6]">·</span><span className={`min-w-0 truncate text-[10px] font-semibold tracking-[.005em] ${hasValue?"text-[#244C73]":"text-[#98A2B3]"}`}>{value}</span></div></div>;}
function CompletionRing({value}:{value:number}){const clamped=Math.max(0,Math.min(100,value));const radius=19,circumference=2*Math.PI*radius,offset=circumference-(clamped/100)*circumference;return <div className="policy-completion-ring relative h-12 w-12 shrink-0" aria-label={`${clamped}% complete`} title={`${clamped}% complete`}><svg viewBox="0 0 48 48" className="h-12 w-12 -rotate-90"><circle cx="24" cy="24" r={radius} fill="none" stroke="#E3EAF2" strokeWidth="5"/><circle cx="24" cy="24" r={radius} fill="none" stroke="url(#policyCompletionGradient)" strokeWidth="5" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={offset} className={motionStyles.policyRing}/><defs><linearGradient id="policyCompletionGradient" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse"><stop stopColor="#315B9A"/><stop offset="1" stopColor="#19B5A5"/></linearGradient></defs></svg><span className="absolute inset-0 grid place-items-center text-[9px] font-bold text-[#17365D]">{clamped}%</span></div>;}
function LiveSummary({completion,net,gst,gross,printedTaxMatched,hasPrintedPremiumReference,access,payinEntered,payoutEntered,totalPayin,totalPayout,payinOd,payinTp,payoutOd,payoutTp,onOpen}:{completion:number;net:number;gst:number;gross:number;printedTaxMatched:boolean;hasPrintedPremiumReference:boolean;access:boolean;payinEntered:boolean;payoutEntered:boolean;totalPayin:number;totalPayout:number;payinOd:string;payinTp:string;payoutOd:string;payoutTp:string;onOpen:(kind:Exclude<CommercialModal,null>)=>void}){const anchorRef=useRef<HTMLDivElement>(null);const boundaryRef=useRef<HTMLElement>(null);const[position,setPosition]=useState<{left:number;width:number;top:number}|null>(null);useEffect(()=>{let frame=0;const boundaryElement=boundaryRef.current;if(!boundaryElement){setPosition(null);return;}const updatePosition=()=>{if(window.innerWidth<1280||!anchorRef.current){setPosition(null);return;}const anchorRect=anchorRef.current.getBoundingClientRect();const boundaryRect=boundaryElement.getBoundingClientRect();const fixedCard=document.getElementById("policy-summary-fixed-card");const cardHeight=fixedCard?.getBoundingClientRect().height??0;const preferredTop=Math.max(anchorRect.top,172);const boundaryTop=cardHeight>0?boundaryRect.bottom-cardHeight:preferredTop;setPosition({left:anchorRect.left,width:anchorRect.width,top:Math.min(preferredTop,boundaryTop)});};const scheduleUpdate=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(updatePosition);};updatePosition();frame=requestAnimationFrame(updatePosition);window.addEventListener("resize",scheduleUpdate);window.addEventListener("scroll",scheduleUpdate,true);const observer=new ResizeObserver(scheduleUpdate);observer.observe(boundaryElement);observer.observe(document.documentElement);return()=>{cancelAnimationFrame(frame);window.removeEventListener("resize",scheduleUpdate);window.removeEventListener("scroll",scheduleUpdate,true);observer.disconnect();};},[]);const complete=completion>=100;const payinRates=payinEntered?`OD ${payinOd||"0"}% · TP/CPA ${payinTp||"0"}%`:"Add projected insurer terms";const payoutRates=payoutEntered?`OD ${payoutOd||"0"}% · TP/CPA ${payoutTp||"0"}%`:"Add agreed partner payout";const card=<div className={`${motionStyles.policySummary} overflow-hidden rounded-2xl border border-[#D9E2F0] bg-white shadow-[0_10px_30px_rgba(15,23,42,.10)]`}><div className="flex items-center gap-3 border-b bg-[#F8FAFC] px-4 py-3"><div className="min-w-0 flex-1"><p className="text-[8px] font-bold uppercase tracking-[.11em] text-[#64748B]">Policy status</p><h3 className="mt-0.5 truncate text-[13px] font-semibold text-[#17365D]">Onboarding summary</h3></div><CompletionRing value={completion}/><span data-register-status={complete?"green":"amber"} className={`shrink-0 rounded-full px-2.5 py-1 text-[8px] font-bold ${complete?"bg-[#E8F7EF] text-[#14845B]":"bg-[#FFF3CD] text-[#A96A00]"}`}>{complete?"Complete":"In progress"}</span></div><div className="px-4 py-3"><div className="mb-1.5 flex items-center gap-2"><span className="grid h-6 w-6 place-items-center rounded-lg bg-[#EEF4FB] text-[#315B9A]"><IndianRupee className="h-3.5 w-3.5" strokeWidth={2}/></span><p className="text-[8px] font-bold uppercase tracking-[.1em] text-[#64748B]">Premium</p></div><div className="divide-y divide-[#E8EDF3]"><SummaryRow label="Net premium" value={money.format(net)}/><SummaryRow label={printedTaxMatched?"GST · PDF schedule":hasPrintedPremiumReference?"GST · estimate":"GST"} value={money.format(gst)}/><SummaryRow label={printedTaxMatched?"Gross · PDF schedule":hasPrintedPremiumReference?"Gross premium · estimate":"Gross premium"} value={money.format(gross)} bold accent/></div></div>{access?<div className="border-t border-[#E8EDF3] px-3.5 py-3"><div className="mb-2"><p className="text-[8px] font-bold uppercase tracking-[.1em] text-[#64748B]">Payin–Payout</p><p className="mt-0.5 text-[8px] text-[#98A2B3]">Sensitive terms · popup entry</p></div><div className="space-y-2"><button type="button" onClick={()=>onOpen("payin")} className={`${motionStyles.policySummaryAction} group flex w-full items-center gap-2.5 rounded-xl border border-[#DCE6F1] bg-[#F8FBFE] px-2.5 py-2.5 text-left transition hover:border-[#AFC5DE] hover:bg-[#F2F7FC]`}><span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#E4F7F5] text-[#11857E]"><ArrowDownToLine className="h-4 w-4" strokeWidth={2}/></span><span className="min-w-0 flex-1"><span className="flex items-center gap-1.5 text-[10px] font-bold text-[#17365D]">Insurer Pay-in{payinEntered?<CheckCircle2 className="h-3.5 w-3.5 text-[#159566]" strokeWidth={2.2}/>:null}</span><span className="mt-0.5 block truncate text-[8.5px] text-[#667085]">{payinRates}</span></span><span className="flex shrink-0 items-center gap-1.5"><span data-register-status={payinEntered?"green":"slate"} className={`rounded-full px-2 py-1 text-[7.5px] font-bold ${payinEntered?"bg-[#EAF7F2] text-[#18794E]":"bg-[#F1F4F8] text-[#7A8798]"}`}>{payinEntered?money.format(totalPayin):"Not entered"}</span><ChevronRight className="h-3.5 w-3.5 text-[#8A98AA] transition group-hover:translate-x-0.5" strokeWidth={2}/></span></button><button type="button" onClick={()=>onOpen("payout")} className={`${motionStyles.policySummaryAction} group flex w-full items-center gap-2.5 rounded-xl border border-[#E3DEF1] bg-[#FBFAFE] px-2.5 py-2.5 text-left transition hover:border-[#C4B8DF] hover:bg-[#F7F4FC]`}><span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#F0EAFE] text-[#6B54B6]"><HandCoins className="h-4 w-4" strokeWidth={2}/></span><span className="min-w-0 flex-1"><span className="flex items-center gap-1.5 text-[10px] font-bold text-[#17365D]">Partner Payout{payoutEntered?<CheckCircle2 className="h-3.5 w-3.5 text-[#159566]" strokeWidth={2.2}/>:null}</span><span className="mt-0.5 block truncate text-[8.5px] text-[#667085]">{payoutRates}</span></span><span className="flex shrink-0 items-center gap-1.5"><span data-register-status={payoutEntered?"green":"slate"} className={`rounded-full px-2 py-1 text-[7.5px] font-bold ${payoutEntered?"bg-[#EAF7F2] text-[#18794E]":"bg-[#F1F4F8] text-[#7A8798]"}`}>{payoutEntered?money.format(totalPayout):"Not entered"}</span><ChevronRight className="h-3.5 w-3.5 text-[#8A98AA] transition group-hover:translate-x-0.5" strokeWidth={2}/></span></button></div></div>:null}</div>;return <aside ref={boundaryRef} className="xl:self-stretch"><div className="xl:hidden">{card}</div><div ref={anchorRef} className="hidden h-px w-full xl:block" aria-hidden="true"/>{position&&typeof document!=="undefined"?createPortal(<div id="policy-summary-fixed-card" className="fixed z-30" style={{left:position.left,width:position.width,top:position.top}}>{card}</div>,document.body):null}</aside>;}
function SummaryRow({label,value,bold,accent}:{label:string;value:string;bold?:boolean;accent?:boolean}){return <div className="flex items-center justify-between gap-3 py-2.5"><span className={`text-[10.5px] ${bold?"font-semibold text-[#344054]":"font-medium text-[#667085]"}`}>{label}</span><span data-policy-summary-accent={accent?"true":undefined} className={`text-[11px] ${bold?"font-bold":"font-semibold"} ${accent?"text-[#4F46E5]":"text-[#17365D]"}`}>{value}</span></div>;}
function ValidationErrorDialog({message,onClose}:{message:string;onClose:()=>void}){const okRef=useRef<HTMLButtonElement>(null);useEffect(()=>{const previous=document.body.style.overflow;document.body.style.overflow="hidden";okRef.current?.focus();return()=>{document.body.style.overflow=previous;};},[]);if(typeof document==="undefined")return null;return createPortal(<div className="fixed inset-0 z-[10000] grid min-h-[100dvh] w-screen place-items-center bg-[#071D49]/60 p-4 backdrop-blur-[2px]" role="alertdialog" aria-modal="true"><div className="w-full max-w-[420px] overflow-hidden rounded-2xl border border-white/70 bg-white shadow-[0_24px_70px_rgba(7,29,73,.38)]"><div className="px-6 pb-5 pt-6 text-center"><div className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-[#FFF3E8] text-[19px] font-bold text-[#D45B16] ring-6 ring-[#FFF8F2]">!</div><h2 className="mt-4 text-[15px] font-bold text-[#102A4C]">Check details</h2><p className="mx-auto mt-2 max-w-sm text-[11px] leading-5 text-[#667085]">{message}</p></div><div className="border-t border-[#E6EBF2] bg-[#F8FAFC] px-5 py-3.5"><button ref={okRef} type="button" onClick={onClose} className="h-10 w-full rounded-xl bg-[#17365D] px-5 text-[10px] font-bold text-white">OK</button></div></div></div>,document.body);}
function ModalShell({title,subtitle,onClose,children,footer,size="compact"}:{title:string;subtitle:string;onClose:()=>void;children:ReactNode;footer:ReactNode;size?:"compact"|"wide"}){if(typeof document==="undefined")return null;const widthClass=size==="wide"?"max-w-6xl":"max-w-[560px]";return createPortal(<div className="fixed inset-0 z-[9999] grid h-[100dvh] w-screen place-items-center overflow-hidden bg-[#071D49]/60 p-3 backdrop-blur-sm sm:p-5" role="dialog" aria-modal="true" aria-label={title}><div className={`flex max-h-[calc(100dvh-1.5rem)] w-full ${widthClass} flex-col overflow-hidden rounded-2xl border border-white/60 bg-white shadow-[0_24px_80px_rgba(7,29,73,.4)]`}><div className="flex shrink-0 items-start justify-between border-b border-[#E6EBF2] bg-[linear-gradient(135deg,#F8FAFD,#EEF4FB)] px-4 py-3.5 sm:px-5"><div className="min-w-0 pr-3"><p className="text-[14px] font-bold text-[#102A4C]">{title}</p><p className="mt-1 text-[9.5px] leading-4 text-[#667085]">{subtitle}</p></div><button type="button" onClick={onClose} aria-label="Close" className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-[#D8DEE9] bg-white text-[17px] text-[#475467] transition hover:bg-[#F8FAFC]">×</button></div><div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">{children}</div><div className="shrink-0 border-t border-[#E6EBF2] bg-[#F8FAFC] px-4 py-3 sm:px-5">{footer}</div></div></div>,document.body);}
function RcModal({review,groups,setGroups,manufacturers,selectedMake,setSelectedMake,onCancel,onUse}:{review:PolicyRcReview;groups:ApplyGroups;setGroups:(value:ApplyGroups)=>void;manufacturers:string[];selectedMake:string;setSelectedMake:(value:string)=>void;onCancel:()=>void;onUse:()=>void}){const toggles:Array<[keyof ApplyGroups,string,string]>=[["ownerIdentity","Owner identity","Name and available mobile"],["ownerAddress","Owner address","Address and location"],["vehicleIdentity","Vehicle identity","Class, make, model, fuel and year"],["technical","Technical details","Capacity, chassis and engine"],["compliance","Registration & compliance","RTO, fitness, tax, permit and PUC"],["finance","Hypothecation","Financed status and financer"]];const autoResolved=resolveVehicleManufacturer(review.make,manufacturers)?.value??"";const makeRequired=groups.vehicleIdentity;const makeUnresolved=Boolean(review.make)&&!autoResolved;const canUse=!makeRequired||Boolean(selectedMake);const masterOptions=Array.from(new Set(manufacturers.filter(Boolean)));return <ModalShell size="wide" title="AuthBridge RC Verification" subtitle={`${review.registrationNumber} · Review before applying`} onClose={onCancel} footer={<div className="flex justify-end gap-2"><button type="button" onClick={onCancel} className="rounded-xl border px-4 py-2.5 text-[10px] font-semibold">Cancel</button><button type="button" onClick={onUse} disabled={!canUse} className="rounded-xl bg-emerald-700 px-5 py-2.5 text-[10px] font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">Use These Details</button></div>}><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{toggles.map(([key,title,text])=><label key={key} className="flex cursor-pointer gap-3 rounded-xl border p-3"><input type="checkbox" checked={groups[key]} onChange={e=>setGroups({...groups,[key]:e.target.checked})}/><span><span className="block text-[10px] font-bold">{title}</span><span className="text-[8px] text-[#667085]">{text}</span></span></label>)}</div><div className="mt-5 rounded-xl border border-[#DCE6F1] bg-[#F8FAFD] p-3.5"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-[9px] font-bold uppercase tracking-[.12em] text-[#315B9A]">Manufacturer review</p><p className="mt-1 text-[8.5px] leading-4 text-[#667085]">Use the INSUREIT manufacturer master value before applying vehicle details.</p></div>{autoResolved?<span className="rounded-full bg-[#EAF7F2] px-2 py-1 text-[7.5px] font-bold text-[#18794E]">Matched to master</span>:makeUnresolved?<span className="rounded-full bg-[#FFF3CD] px-2 py-1 text-[7.5px] font-bold text-[#9A6700]">Review required</span>:null}</div><div className="mt-3 grid gap-3 md:grid-cols-2"><div><label className={labelClass}>Make {makeRequired&&groups.vehicleIdentity?<Required/>:null}</label><select className={inputClass} value={selectedMake} onChange={e=>setSelectedMake(e.target.value)} disabled={!groups.vehicleIdentity} required={makeRequired}><option value="">Select manufacturer</option>{masterOptions.map(make=><option key={make} value={make}>{make}</option>)}</select></div><div className="rounded-xl border border-[#E1E7EF] bg-white px-3 py-2.5"><p className="text-[7px] font-bold uppercase text-[#52749E]">AuthBridge value</p><p className="mt-1 text-[9.5px] font-semibold text-[#17203A]">{review.make||"Not provided"}</p></div></div>{makeUnresolved&&groups.vehicleIdentity?<p className="mt-2 text-[8.5px] font-semibold text-[#9A6700]">Could not match this AuthBridge manufacturer to the INSUREIT master. Select the correct manufacturer before applying vehicle identity.</p>:null}</div><RcGroup title="Vehicle summary" items={[["Registration",review.registrationNumber],["Owner / insured",review.ownerName],["Vehicle class",review.vehicleClass],["Model",review.model],["Fuel",review.fuelType],["Chassis number",review.chassisNumber],["Engine number",review.engineNumber],["RTO",review.rtoName]]}/></ModalShell>;}
function CustomerMatchModal({candidates,onChoose,onCancel}:{candidates:PolicyCustomerCandidate[];onChoose:(id:string|null)=>void;onCancel:()=>void}){const [confirmSharedPhone,setConfirmSharedPhone]=useState(false);const hasPhoneMatch=candidates.some(candidate=>candidate.phoneMatch);const title=hasPhoneMatch?"Mobile Number Already Registered":candidates.length===1?"Existing Customer Found":"Possible Customers Found";const subtitle=hasPhoneMatch?"This number is linked to an existing customer. Select the customer, or create a separate customer if this is a different person.":"Select the matching customer, or create a new customer if this is a different person.";return <ModalShell title={title} subtitle={subtitle} onClose={onCancel} footer={<div className="flex items-center justify-end gap-2"><button type="button" onClick={onCancel} className="rounded-xl border border-[#D7DEE8] bg-white px-3.5 py-2 text-[9.5px] font-semibold text-[#475467]">Keep Editing</button><button type="button" onClick={()=>hasPhoneMatch?setConfirmSharedPhone(true):onChoose(null)} className="rounded-xl border border-[#AFC0D6] bg-white px-3.5 py-2 text-[9.5px] font-bold text-[#17365D]">Create New Customer</button></div>}><div className="space-y-2">{candidates.map(candidate=>{const location=[candidate.city,candidate.state].filter(Boolean).join(", ");return <button type="button" key={candidate.id} onClick={()=>onChoose(candidate.id)} className="group flex w-full items-center gap-3 rounded-xl border border-[#DCE3EC] bg-white px-3.5 py-3 text-left transition hover:border-[#9FB4CF] hover:bg-[#F8FAFD] focus:outline-none focus:ring-2 focus:ring-[#DCE8FA]"><div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#EEF4FB] text-[11px] font-bold text-[#315B9A]">{candidate.name.trim().charAt(0).toUpperCase()||"C"}</div><div className="min-w-0 flex-1"><div className="flex min-w-0 items-center gap-2"><p className="truncate text-[11px] font-bold text-[#17203A]">{candidate.name}</p><span className={`shrink-0 rounded-full px-2 py-0.5 text-[7.5px] font-bold ${candidate.phoneMatch?"bg-[#FFF3CD] text-[#9A6700]":"bg-[#EEF7F2] text-[#18794E]"}`}>{candidate.phoneMatch?"Same mobile":candidate.nameMatch?"Same name":"Existing"}</span></div><div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[9px] text-[#667085]"><span>{candidate.phone}</span>{location?<><span className="text-[#C7CFDA]">•</span><span>{location}</span></>:null}</div></div><span className="shrink-0 rounded-lg bg-[#17365D] px-3 py-2 text-[8.5px] font-bold text-white transition group-hover:bg-[#214A7A]">Use Customer</span></button>;})}</div>{confirmSharedPhone?<div role="alertdialog" aria-modal="true" aria-label="Confirm shared mobile number" className="mt-4 rounded-xl border border-[#F3D7A4] bg-[#FFFBF1] p-4"><p className="text-[12px] font-bold text-[#8A5712]">Create a customer with an existing mobile number?</p><p className="mt-1 text-[11px] text-[#795F3A]">This mobile number is already registered. Continue only if this is a different customer who shares the contact number. An exact matching name and mobile may still need to use the existing customer.</p><div className="mt-3 flex justify-end gap-2"><button type="button" onClick={()=>setConfirmSharedPhone(false)} className="rounded-lg border px-3 py-2 text-[10px] font-semibold">Cancel</button><button type="button" onClick={()=>onChoose(null)} className="rounded-lg bg-[#17365D] px-3 py-2 text-[10px] font-bold text-white">Create Separate Customer</button></div></div>:null}</ModalShell>;}
function OwnershipModal({conflict,onResolve,onCancel,endorsementIntakeId,onEndorse}:{conflict:PolicyOwnershipConflict;onResolve:(decision:"keep_existing"|"transfer")=>void;onCancel:()=>void;endorsementIntakeId?:string|null;onEndorse:(policyId:string)=>void}){
 const [pending,startTransition]=useTransition();
 const [candidates,setCandidates]=useState<OwnershipEndorsementCandidate[]>([]);
 const [selected,setSelected]=useState("");
 const [error,setError]=useState("");
 function processEndorsement(){
   if(!endorsementIntakeId||pending)return;
   if(candidates.length){if(candidates.some(c=>c.id===selected))onEndorse(selected);return;}
   setError("");
   startTransition(async()=>{
     try{
       const result=await findOwnershipEndorsementCandidates(endorsementIntakeId,conflict.vehicleId);
       if(!result.ok){setError(result.error);return;}
       if(result.candidates.length===1){onEndorse(result.candidates[0].id);return;}
       setCandidates(result.candidates);
     }catch{setError("Could not verify the original policy. Please retry.");}
   });
 }
 return <ModalShell title="Vehicle Belongs to Another Customer" subtitle={`${conflict.registrationNumber} already exists in InsureIt. Choose how this renewal/new policy should be linked.`} onClose={onCancel} footer={<div className="flex flex-wrap justify-end gap-2">
   <button type="button" disabled={pending} onClick={onCancel} className="rounded-xl border border-[#D7DEE8] bg-white px-3.5 py-2 text-[9.5px] font-semibold text-[#475467]">Keep Editing</button>
   {conflict.canTransfer?<a href={`/vehicles/${conflict.vehicleId}/transfer`} className="rounded-xl border border-[#D6A85D] bg-[#FFF8E8] px-3.5 py-2 text-[9.5px] font-bold text-[#8A5A12]">Open Vehicle Transfer</a>:null}
   {endorsementIntakeId?<button type="button" disabled={pending||Boolean(candidates.length&&!selected)} onClick={processEndorsement} className="rounded-xl border border-[#17365D] bg-white px-3.5 py-2 text-[9.5px] font-bold text-[#17365D] disabled:opacity-50">{pending?"Checking policy…":"Process as Endorsement"}</button>:null}
   <button type="button" disabled={pending} onClick={()=>onResolve("keep_existing")} className="rounded-xl bg-[#17365D] px-3.5 py-2 text-[9.5px] font-bold text-white">Use Existing Customer &amp; Continue</button>
 </div>}><div className="rounded-xl border border-[#E7D6AF] bg-[#FFFBF2] px-4 py-3.5"><p className="text-[8px] font-bold uppercase tracking-[.08em] text-[#8A6423]">Currently linked customer</p><p className="mt-1.5 text-[12px] font-bold text-[#17203A]">{conflict.customerName}</p>{conflict.customerPhone?<p className="mt-1 text-[9px] text-[#667085]">{conflict.customerPhone}</p>:null}</div>
 {error?<p role="alert" className="mt-3 text-[11px] font-semibold text-red-700">{error}</p>:null}
 {candidates.length>1?<div className="mt-3 space-y-2"><p className="text-xs font-semibold text-[#17365D]">Select the original policy to endorse</p>{candidates.map(c=><label key={c.id} className="flex cursor-pointer items-center gap-2 rounded-lg border p-2 text-xs"><input type="radio" name="ownership-endorsement-policy" checked={selected===c.id} onChange={()=>setSelected(c.id)}/><span>{c.policyNumber} · {c.product} · {c.startDate} to {c.endDate}</span></label>)}</div>:null}
 </ModalShell>;
}
function PolicyBusinessConflictModal({
  allowEndorsement,
  conflict,
  onAction,
  onCancel,
}: {
  allowEndorsement?: boolean;
  conflict: PolicyBusinessConflict;
  onAction: (
    action:
      | "process_endorsement"
      | "view_existing"
      | "edit_existing_policy"
      | "use_existing_vehicle"
      | "edit_vehicle"
      | "edit_manufacturer"
      | "edit_policy_number"
      | "edit_dates"
      | "use_suggested_start"
      | "continue_gap"
      | "continue_active"
      | "continue_expired"
      | "replace_existing"
  ) => void;
  onCancel: () => void;
}) {
  if (conflict.type === "manufacturer_unknown") {
    return <ModalShell title="Manufacturer Not Recognized" subtitle="The vehicle manufacturer is not mapped in the Vehicle Manufacturer Master." onClose={onCancel} footer={<div className="flex justify-end gap-2"><button type="button" onClick={onCancel} className="rounded-xl border px-3.5 py-2 text-[9.5px] font-semibold">Keep Editing</button><button type="button" onClick={()=>onAction("edit_manufacturer")} className="rounded-xl bg-[#17365D] px-4 py-2 text-[9.5px] font-bold text-white">Edit Manufacturer</button></div>}><ConflictInfo label="Entered manufacturer" value={conflict.enteredMake}/></ModalShell>;
  }

  if (conflict.type === "vehicle_identity_conflict") {
    return <ModalShell title="Vehicle Details Do Not Match" subtitle={conflict.message} onClose={onCancel} footer={<div className="flex flex-wrap justify-end gap-2"><button type="button" onClick={()=>onAction("view_existing")} className="rounded-xl border px-3.5 py-2 text-[9.5px] font-semibold">View Existing Vehicle</button><button type="button" onClick={()=>onAction("edit_vehicle")} className="rounded-xl border border-[#AFC0D6] px-3.5 py-2 text-[9.5px] font-semibold text-[#17365D]">Review Entered Details</button><button type="button" onClick={()=>onAction("use_existing_vehicle")} className="rounded-xl bg-[#17365D] px-4 py-2 text-[9.5px] font-bold text-white">Use Existing Vehicle</button></div>}><div className="grid gap-2 sm:grid-cols-2"><ConflictInfo label="Existing vehicle" value={conflict.existingVehicleNo}/><ConflictInfo label="Existing make / model" value={[conflict.existingMake,conflict.existingModel].filter(Boolean).join(" ")||"—"}/><ConflictInfo label="Entered registration" value={conflict.enteredRegistration||"—"}/><ConflictInfo label="Entered chassis / engine" value={[conflict.enteredChassis,conflict.enteredEngine].filter(Boolean).join(" / ")||"—"}/></div></ModalShell>;
  }

  const endorsementAction=allowEndorsement&&conflict.source==="managed"?<button type="button" onClick={()=>onAction("process_endorsement")} className="rounded-xl bg-[#17365D] px-4 py-2 text-[9.5px] font-bold text-white">Process as Endorsement</button>:null;
  const sourceLabel=conflict.source==="external"?"External Policy":"Managed Policy";
  const details=<div className="grid gap-2 sm:grid-cols-2"><ConflictInfo label="Existing policy" value={conflict.existingPolicyNo}/><ConflictInfo label="Source" value={sourceLabel}/><ConflictInfo label="Policy product" value={conflict.existingPolicyType}/><ConflictInfo label="Validity" value={`${displayDate(conflict.validFrom)} – ${displayDate(conflict.validUpto)}`}/></div>;

  if(conflict.type==="policy_duplicate"){
    return <ModalShell title="Policy Already Exists" subtitle="This policy number is already registered. Open the existing policy or change the policy number; the rest of your form will remain unchanged." onClose={onCancel} footer={<div className="flex flex-wrap justify-end gap-2"><button type="button" onClick={()=>onAction("view_existing")} className="rounded-xl border px-3.5 py-2 text-[9.5px] font-semibold">View Existing Policy</button><button type="button" onClick={()=>onAction("edit_policy_number")} className="rounded-xl bg-[#17365D] px-4 py-2 text-[9.5px] font-bold text-white">Change Policy Number</button>{endorsementAction}</div>}>{details}</ModalShell>;
  }

  if(conflict.type==="coverage_overlap"){
    return <ModalShell title="Active Policy Coverage Conflict" subtitle="The same OD/TP coverage is already linked to this vehicle for part of the new policy period. The existing policy will not be changed unless an authorized user explicitly replaces it." onClose={onCancel} footer={<div className="flex flex-wrap justify-end gap-2"><button type="button" onClick={()=>onAction("view_existing")} className="rounded-xl border px-3.5 py-2 text-[9.5px] font-semibold">View Existing Policy</button><button type="button" onClick={()=>onAction("edit_existing_policy")} className="rounded-xl border border-[#AFC0D6] px-3.5 py-2 text-[9.5px] font-semibold text-[#17365D]">Edit Existing Policy</button><button type="button" onClick={()=>onAction("edit_dates")} className="rounded-xl border border-[#AFC0D6] px-3.5 py-2 text-[9.5px] font-semibold text-[#17365D]">Change New Policy Details</button>{endorsementAction}{conflict.canReplace?<button type="button" onClick={()=>onAction("replace_existing")} className="rounded-xl border border-[#D6A85D] bg-[#FFF8E8] px-3.5 py-2 text-[9.5px] font-bold text-[#8A5A12]">Replace Existing Policy</button>:null}<button type="button" onClick={()=>onAction("use_suggested_start")} className="rounded-xl bg-[#17365D] px-4 py-2 text-[9.5px] font-bold text-white">Start From {displayDate(conflict.suggestedStartDate)}</button></div>}>{details}</ModalShell>;
  }

  if(conflict.type==="active_policy_notice"){
    return <ModalShell title="Active Policy Already Linked" subtitle="This vehicle has an active policy, but the new policy does not conflict with the same coverage for the entered period. Review it before continuing." onClose={onCancel} footer={<div className="flex flex-wrap justify-end gap-2"><button type="button" onClick={()=>onAction("view_existing")} className="rounded-xl border px-3.5 py-2 text-[9.5px] font-semibold">View Existing Policy</button><button type="button" onClick={()=>onAction("edit_existing_policy")} className="rounded-xl border border-[#AFC0D6] px-3.5 py-2 text-[9.5px] font-semibold text-[#17365D]">Edit Existing Policy</button><button type="button" onClick={()=>onAction("edit_dates")} className="rounded-xl border border-[#AFC0D6] px-3.5 py-2 text-[9.5px] font-semibold text-[#17365D]">Change New Policy Details</button>{endorsementAction}<button type="button" onClick={()=>onAction("continue_active")} className="rounded-xl bg-[#17365D] px-4 py-2 text-[9.5px] font-bold text-white">Continue With New Policy</button></div>}>{details}</ModalShell>;
  }

  if(conflict.type==="expired_policy_history"){
    return <ModalShell title="Previous Policy Found" subtitle="This vehicle has an expired policy in its history. The previous record will remain unchanged and you can continue with the new policy." onClose={onCancel} footer={<div className="flex flex-wrap justify-end gap-2"><button type="button" onClick={()=>onAction("view_existing")} className="rounded-xl border px-3.5 py-2 text-[9.5px] font-semibold">View Previous Policy</button><button type="button" onClick={()=>onAction("continue_expired")} className="rounded-xl border border-[#D6A85D] bg-[#FFF8E8] px-3.5 py-2 text-[9.5px] font-bold text-[#8A5A12]">Continue With Existing Vehicle</button></div>}>{details}</ModalShell>;
  }

  return <ModalShell title="Coverage Gap Detected" subtitle={`The new policy starts ${conflict.gapDays} day${conflict.gapDays===1?"":"s"} after the previous matching coverage ends.`} onClose={onCancel} footer={<div className="flex flex-wrap justify-end gap-2"><button type="button" onClick={()=>onAction("view_existing")} className="rounded-xl border px-3.5 py-2 text-[9.5px] font-semibold">View Existing Policy</button><button type="button" onClick={()=>onAction("continue_gap")} className="rounded-xl border border-[#D6A85D] bg-[#FFF8E8] px-3.5 py-2 text-[9.5px] font-bold text-[#8A5A12]">Continue With Gap</button><button type="button" onClick={()=>onAction("use_suggested_start")} className="rounded-xl bg-[#17365D] px-4 py-2 text-[9.5px] font-bold text-white">Start From {displayDate(conflict.suggestedStartDate)}</button></div>}>{details}</ModalShell>;
}

function PolicyReplacementModal({
  conflict,
  defaultEffectiveDate,
  onConfirm,
  onCancel,
}: {
  conflict: Extract<PolicyBusinessConflict,{type:"coverage_overlap"}>;
  defaultEffectiveDate: string;
  onConfirm: (reason:string,effectiveDate:string) => void;
  onCancel: () => void;
}) {
  const [reason,setReason]=useState("");
  const [effectiveDate,setEffectiveDate]=useState(defaultEffectiveDate);
  const canConfirm=reason.trim()!==""&&/^\d{4}-\d{2}-\d{2}$/.test(effectiveDate);
  return <ModalShell title="Replace Existing Active Policy" subtitle="This is an audited replacement. The existing policy record, documents, claims and history will be preserved and marked superseded; the new policy will be created as a separate record." onClose={onCancel} footer={<div className="flex flex-wrap justify-end gap-2"><button type="button" onClick={onCancel} className="rounded-xl border px-3.5 py-2 text-[9.5px] font-semibold">Cancel</button><button type="button" disabled={!canConfirm} onClick={()=>onConfirm(reason,effectiveDate)} className="rounded-xl bg-[#17365D] px-4 py-2 text-[9.5px] font-bold text-white disabled:opacity-50">Confirm Replacement</button></div>}><div className="space-y-3"><div className="grid gap-2 sm:grid-cols-2"><ConflictInfo label="Existing policy" value={conflict.existingPolicyNo}/><ConflictInfo label="Current validity" value={`${displayDate(conflict.validFrom)} – ${displayDate(conflict.validUpto)}`}/></div><div><label className={labelClass}>Replacement reason <Required/></label><select className={inputClass} value={reason} onChange={e=>setReason(e.target.value)}><option value="">Select reason</option><option value="Policy cancelled by insurer">Policy cancelled by insurer</option><option value="Policy cancelled by insured">Policy cancelled by insured</option><option value="Incorrect policy entered previously">Incorrect policy entered previously</option><option value="Policy migrated or replaced">Policy migrated or replaced</option><option value="Other approved replacement">Other approved replacement</option></select></div><DateField label="Replacement effective date" value={effectiveDate} onChange={setEffectiveDate} required/><p className="rounded-xl border border-[#E7D6AF] bg-[#FFFBF2] px-3.5 py-3 text-[9px] leading-4 text-[#7A5A20]">The replacement date will also become the new policy Valid From date. The old policy is not overwritten or deleted.</p></div></ModalShell>;
}

function ConflictInfo({label,value}:{label:string;value:string}){return <div className="rounded-xl border border-[#E1E7EF] bg-[#F8FAFC] px-3.5 py-3"><p className="text-[7.5px] font-bold uppercase tracking-[.08em] text-[#667085]">{label}</p><p className="mt-1 text-[10.5px] font-semibold text-[#17203A]">{value||"—"}</p></div>;}
function RcGroup({title,items}:{title:string;items:Array<[string,string|null]>}){const visible=items.filter(([,value])=>value&&value!=="NA");if(!visible.length)return null;return <div className="mt-5"><p className="mb-2 text-[9px] font-bold uppercase tracking-[.12em] text-[#315B9A]">{title}</p><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{visible.map(([label,value])=><div key={label} className="rounded-xl border bg-[#F8FAFD] px-3 py-2.5"><p className="text-[7px] font-bold uppercase text-[#52749E]">{label}</p><p className="mt-1 text-[9.5px] font-semibold">{value}</p></div>)}</div></div>;}
