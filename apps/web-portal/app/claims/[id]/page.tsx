import "./operations-completed-motion.css";
import { ClaimAnimatedAmount } from "@/components/claim-manager/claim-animated-amount";
import { notFound, redirect } from "next/navigation";
import { ExternalLink, FileDown } from "lucide-react";
import { formatIndianDate } from "@/lib/indian-date";
import { operationsClaimPdfReady } from "@/lib/operations-completed-claim";
import { ClaimManagerShell } from "@/components/claim-manager/claim-manager-shell";
import { ClaimActivityStatus } from "@/components/claim-activity-status";
import { OperationsClaimStages } from "@/components/claim-manager/operations-claim-stages";
import { finalDocumentDefinitions } from "@/components/final-documents/final-document-groups";
import { FinalDocumentsWorkspaceV2, type DealershipDetailsV2, type FinalDocumentRowV2 } from "@/components/final-documents/final-documents-workspace-v2";
import { SpotClaimHeader, SpotSurveyWorkspace, type SpotSurveyClaim, type SpotSurveyDocument, type SpotSurveyVerification, type SurveyorDetails } from "@/components/spot-survey/spot-survey-workspace-v2";
import { matchesClaimIntimationDocument } from "@insureit/claim-journey";
import { type ClaimStatus } from "@/lib/claim-workflow";
import { hasEffectiveCapability } from "@/lib/effective-permissions";
import { canAccessCustomer } from "@/lib/employee-access-scope";
import { requireCapability } from "@/lib/master-data-server";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { readInternalSpotIntimationDetails, type InternalSpotIntimationDetails } from "@/lib/internal-spot-intimation";
import { readDriverInjury } from "@/lib/customer-spot-driver-injury";
import { findExistingLinkedClaimCopy, findLinkedClaimPolicyCopy } from "@/lib/linked-claim-policy-copy";

type ClaimDetail = SpotSurveyClaim & {
  customer_id: string;
  vehicle_id: string;
  policy_id: string | null;
  external_policy_id: string | null;
  current_status: ClaimStatus;
  claim_service_mode: "broker_managed" | "self_managed" | null;
  assistance_status: "not_requested" | "requested" | "accepted" | "declined" | "cancelled" | null;
  assistance_notes: string | null;
  policy_service_source: "sibl" | "external" | null;
  accident_at: string | null;
  spot_intimation_at: string | null;
  accident_description: string | null;
  customer_driver_injury?: unknown;
  estimated_loss: number | null;
  approved_amount: number | null;
  settlement_amount: number | null;
  updated_at: string | null;
  created_at: string | null;
  customers: { company_name: string | null; contact_name: string; phone: string | null; email: string | null } | null;
  vehicles: { vehicle_no: string; vehicle_type: string | null; make: string | null; model: string | null } | null;
  policies: { policy_no: string | null; policy_type: string | null; start_date: string | null; end_date: string | null; premium_amount: number | null; insured_declared_value: number | null } | null;
  insurance_companies: { name: string | null; contact_email: string | null; contact_phone: string | null } | null;
};

type ClaimDocument = SpotSurveyDocument & {
  storage_bucket: string;
  storage_path: string;
  replacement_at: string | null;
};

type StageDetailRow = {
  id: string;
  claim_id: string;
  details: Record<string, unknown> | null;
  stage: string | null;
  created_at: string;
};

type CustomerMilestoneRow = {
  milestone_key: string;
  milestone_status: string;
  details: Record<string, unknown> | null;
};

const claimIntimationStageStatuses: ClaimStatus[] = [
  "Vehicle Inspected",
  "Spot Survey Completed",
  "Final Documents Awaited",
  "Final Documents Verification Pending",
  "Final Documents Submitted",
  "Final Documents Verified",
  "Claim Intimation",
  "Final Surveyor Details",
  "Survey Status",
];

export default async function ClaimDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams?: Promise<{ stage?: string }> }) {
  const { id } = await params;
  const requestedStage = (await searchParams)?.stage;
  const profile = await requireCapability("view_claims");
  if (!profile?.id) redirect("/access-denied");

  const admin = createSupabaseAdminClient();
  const { data: claim, error } = await admin
    .from("claims")
    .select("id, claim_no, insurer_claim_no, customer_id, vehicle_id, policy_id, external_policy_id, current_status, claim_service_mode, assistance_status, assistance_notes, policy_service_source, accident_at, spot_intimation_at, accident_location, accident_description, customer_driver_injury, estimated_loss, approved_amount, settlement_amount, updated_at, created_at, customers(company_name, contact_name, phone, email), vehicles(vehicle_no, vehicle_type, make, model), policies(policy_no, policy_type, start_date, end_date, premium_amount, insured_declared_value), insurance_companies(name, contact_email, contact_phone)")
    .eq("id", id)
    .maybeSingle<ClaimDetail>();

  if (error || !claim) notFound();
  if (!(await canAccessCustomer(profile.id, profile.role, claim.customer_id, "view_claims"))) notFound();

  const { data: vehiclePolicies } = await admin
    .from("policies")
    .select("id, vehicle_id, customer_id, policy_no, policy_type, start_date, end_date, premium_amount, insured_declared_value")
    .eq("vehicle_id", claim.vehicle_id)
    .eq("customer_id", claim.customer_id)
    .order("end_date", { ascending: false });

  const { data: externalPolicy } = claim.external_policy_id
    ? await admin
      .from("external_policies")
      .select("id, policy_no, policy_type, start_date, end_date, premium_amount, insured_declared_value, document_storage_path")
      .eq("id", claim.external_policy_id)
      .eq("customer_id", claim.customer_id)
      .eq("vehicle_id", claim.vehicle_id)
      .maybeSingle<{
        id: string;
        policy_no: string | null;
        policy_type: string | null;
        start_date: string | null;
        end_date: string | null;
        premium_amount: number | null;
        insured_declared_value: number | null;
        document_storage_path: string | null;
      }>()
    : { data: null };

  const incidentDate = claim.accident_at?.slice(0, 10) ?? null;
  const exactClaimPolicy = (vehiclePolicies ?? []).find((policy) => policy.id === claim.policy_id) ?? null;
  const policyCoveringIncident = incidentDate
    ? (vehiclePolicies ?? []).find((policy) => policy.start_date <= incidentDate && policy.end_date >= incidentDate) ?? null
    : null;
  const vehicleRegisterPolicy = exactClaimPolicy ?? policyCoveringIncident ?? vehiclePolicies?.[0] ?? null;
  const linkedPolicy = externalPolicy
    ? {
        policy_no: externalPolicy.policy_no,
        policy_type: externalPolicy.policy_type,
        start_date: externalPolicy.start_date,
        end_date: externalPolicy.end_date,
        premium_amount: externalPolicy.premium_amount,
        insured_declared_value: externalPolicy.insured_declared_value,
      }
    : vehicleRegisterPolicy
      ? vehicleRegisterPolicy
      : claim.policies
        ? claim.policies
        : null;
  const claimForVerification: ClaimDetail = {
    ...claim,
    policies: linkedPolicy
  };

  const [{ data: documents }, { data: verificationRows }, { data: stageRows, error: stageRowsError }] = await Promise.all([
    admin
      .from("claim_documents")
      .select("id, document_type, file_name, storage_bucket, storage_path, verification_status, rejection_reason, created_at, replacement_at, superseded_by_document_id")
      .eq("claim_id", id)
      .order("created_at", { ascending: false })
      .returns<ClaimDocument[]>(),
    admin
      .from("claim_document_verifications")
      .select("id, claim_id, document_id, document_type, verification_type, incident_date, is_valid, invalid_reason, details, created_at")
      .eq("claim_id", id)
      .order("created_at", { ascending: false })
      .returns<SpotSurveyVerification[]>(),
    admin
      .from("claim_stage_details")
      .select("id, claim_id, stage, details, created_at")
      .eq("claim_id", id)
      .order("created_at", { ascending: false })
      .returns<StageDetailRow[]>()
  ]);

  const signedDocs: SpotSurveyDocument[] = (documents ?? []).filter(document => document && !document.superseded_by_document_id).map((document) => ({
    ...document,
    document_type: cleanText(document.document_type) || "Unclassified Spot Attachment",
    file_name: cleanText(document.file_name) || "Unnamed claim document",
    signedUrl: `/claim-documents/${document.id}/open`
  }));
  const policyDocument = await findLinkedClaimPolicyCopy(admin, claim).catch(() => null);
  const hasLinkedClaimPolicyCopy = policyDocument
    ? Boolean(await findExistingLinkedClaimCopy(admin, claim.id, claim.customer_id, policyDocument).catch(() => true))
    : false;
  // The header can show the customer's uploaded Insurance Copy even when the
  // policy master has no separate policy_copy document. Claim documents were
  // already loaded for this authorized claim, newest first; never use a
  // superseded, rejected or storage-less attachment as a policy copy.
  const uploadedInsuranceCopy = (documents ?? []).find(document =>
    !document.superseded_by_document_id &&
    Boolean(document.storage_bucket && document.storage_path) &&
    document.verification_status !== "rejected" &&
    (document.document_type ?? "").trim().toLowerCase().replace(/[\s_-]+/g, "") === "insurancecopy"
  );
  const policyCopy = policyDocument
    ? {
        fileName: policyDocument.file_name,
        signedUrl: claim.external_policy_id
          ? `/customers/documents/${policyDocument.id}/open`
          : `/policies/documents/${policyDocument.id}/open`,
        documentId: policyDocument.id
      }
    : uploadedInsuranceCopy
      ? {
          fileName: cleanText(uploadedInsuranceCopy.file_name) || "Insurance Copy",
          signedUrl: `/claim-documents/${uploadedInsuranceCopy.id}/open`,
          documentId: uploadedInsuranceCopy.id
        }
      : null;

  const stageVerifications = (stageRows ?? [])
    .filter((row) => row.details?.verification_type === "spot_survey_document")
    .map((row): SpotSurveyVerification => {
      const details = row.details ?? {};
      const documentId = typeof details.document_id === "string" ? details.document_id : null;
      const documentType = typeof details.document_type === "string" ? details.document_type : "Document";
      return {
        id: `stage-${row.id}`,
        claim_id: row.claim_id,
        document_id: documentId,
        document_type: documentType,
        verification_type: verificationTypeFromDocument(documentType),
        incident_date: typeof details.incident_date === "string" ? details.incident_date : claimForVerification.accident_at,
        is_valid: details.is_valid !== false,
        invalid_reason: typeof details.invalid_reason === "string" ? details.invalid_reason : null,
        details,
        created_at: row.created_at
      };
    });

  const surveyorDetails = extractSurveyorDetails(stageRows ?? []);
  const replacementTimes = new Map((documents ?? []).map(document => [document.id, document.replacement_at]));
  const mergedVerifications = [...(verificationRows ?? []), ...stageVerifications].filter(row => {
    const replacedAt = row.document_id ? replacementTimes.get(row.document_id) : null;
    return !replacedAt || Date.parse(row.created_at) >= Date.parse(replacedAt);
  });
  const spotDetails = readInternalSpotIntimationDetails(stageRows ?? [], claim);
  const claimWithSpotIntimation = {
    ...claimForVerification,
    spotIntimationAt: spotDetails.spot_intimation_at,
    spotDetails
  };
  const finalRows: FinalDocumentRowV2[] = finalDocumentDefinitions.map((document, index) => {
    const uploaded = (documents ?? []).find((item) => !item.superseded_by_document_id && matchesClaimIntimationDocument(item.document_type ?? "", document.type) && item.verification_status !== "rejected");
    return {
      sr: index + 1,
      groupIndex: document.groupIndex,
      groupSr: document.groupSr,
      type: document.type,
      name: document.name,
      documentId: uploaded?.id ?? null,
      fileName: uploaded?.file_name ?? null,
      viewUrl: uploaded?.id ? `/claim-documents/${uploaded.id}/open` : null,
      status: uploaded?.verification_status === "verified" ? "Verified" : uploaded ? "Uploaded" : "Pending"
    };
  });
  const dealershipDetails = extractDealershipDetails(stageRows ?? []);
  // Keep Customer and Operations PDF availability identical: nine persisted stages.
  const { data: pdfMilestones, error: pdfMilestonesError } = await admin
    .from("claim_milestones").select("milestone_key,milestone_status,details").eq("claim_id", claim.id);
  const allNineCompletedForPdf = !pdfMilestonesError && !stageRowsError && operationsClaimPdfReady(claim.current_status, pdfMilestones ?? [], stageRows ?? []);
  const canAddClaimNumber = allNineCompletedForPdf && !claim.insurer_claim_no?.trim() && await hasEffectiveCapability(profile, "manage_claims", "edit") && await canAccessCustomer(profile.id, profile.role, claim.customer_id, "manage_claims");
  const pdfUrl = `/claims/${encodeURIComponent(claim.id)}/download`;
  const claimPdfActions = allNineCompletedForPdf ? (
    <div className="flex flex-wrap items-center justify-end gap-2" aria-label="Completed claim PDF actions">
      <a href={pdfUrl + "?preview=1"} target="_blank" rel="noopener noreferrer"
        className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-[#B9CBE2] bg-white px-3 text-[12px] font-semibold text-[#174A87] hover:bg-[#F1F6FF]">
        <ExternalLink className="h-4 w-4" /> Open PDF
      </a>
      <a href={pdfUrl}
        className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-[#B9CBE2] bg-white px-3 text-[12px] font-semibold text-[#174A87] hover:bg-[#F1F6FF]">
        <FileDown className="h-4 w-4" /> Download PDF
      </a>
    </div>
  ) : null;
  const backHref = "/claims";
  const title = `Documents Verification - ${claimForVerification.claim_no}${claimForVerification.insurer_claim_no ? ` / ${claimForVerification.insurer_claim_no}` : ""}`;

  const externalCustomerMilestoneResult = claim.policy_service_source === "external"
    ? await admin
      .from("claim_milestones")
      .select("milestone_key, milestone_status, details")
      .eq("claim_id", id)
      .returns<CustomerMilestoneRow[]>()
    : null;
  const externalCustomerMilestones = externalCustomerMilestoneResult && !externalCustomerMilestoneResult.error
    ? externalCustomerMilestoneResult.data ?? []
    : undefined;
  const externalCustomerFallbackRows: StageDetailRow[] = (externalCustomerMilestones ?? [])
    .filter((milestone) => milestone.details && Object.keys(milestone.details).length > 0)
    .map((milestone) => ({
      id: `external-customer-${milestone.milestone_key}`,
      claim_id: id,
      stage: null,
      details: {
        ...(milestone.details ?? {}),
        milestone_key: milestone.milestone_key,
        external_customer_live_fallback: true,
      },
      created_at: "1970-01-01T00:00:00.000Z",
    }));
  const customerSpotIntimationDetails = externalCustomerMilestones?.find((milestone) => milestone.milestone_key === "spot_intimation")?.details;
  // Only unsubmitted claims can show customer drafts. Existing finalized / Operations
  // stage details take precedence; draft values never complete a stage by themselves.
  const { data: spotDraft } = claim.current_status === "Draft"
    ? await admin.from("claim_spot_intimation_drafts")
        .select("fields")
        .eq("claim_id", id)
        .eq("customer_id", claim.customer_id)
        .maybeSingle<{ fields: Record<string, unknown> }>()
    : { data: null };
  // External customer Stage 1 corrections persist on the customer-owned claim.
  // Read the latest claim fields before older milestone/stage snapshots.
  const externalDriverName = claim.claim_service_mode === "self_managed" ? claim.accident_description?.match(/(?:^|\n)Driver:\s*([^\n]+)/i)?.[1]?.trim() || null : null;
  const externalDriverPhone = claim.claim_service_mode === "self_managed" ? claim.accident_description?.match(/(?:^|\n)Driver phone:\s*([^\n]+)/i)?.[1]?.trim() || null : null;
  const externalDriverInjury = claim.claim_service_mode === "self_managed" ? readDriverInjury(claim.customer_driver_injury) : null;
  const externalMilestoneSpot = mergeExternalSpotDetails(spotDetails, customerSpotIntimationDetails);
  const submittedSpotDetails = claim.policy_service_source === "external"
    ? {
        ...externalMilestoneSpot,
        driver_name: externalDriverName ?? externalMilestoneSpot.driver_name,
        driver_phone: externalDriverPhone ?? externalMilestoneSpot.driver_phone,
        driver_injured: externalDriverInjury?.driver_injured ?? externalMilestoneSpot.driver_injured,
        driver_deceased: externalDriverInjury?.driver_deceased ?? externalMilestoneSpot.driver_deceased,
        driver_injury_remarks: externalDriverInjury ? externalDriverInjury.driver_injury_remarks : externalMilestoneSpot.driver_injury_remarks,
      }
    : spotDetails;
  const effectiveSpotDetails = mergeCustomerSpotDraft(submittedSpotDetails, spotDraft?.fields);
  const effectiveClaimWithSpotIntimation = {
    ...claimWithSpotIntimation,
    spotIntimationAt: effectiveSpotDetails.spot_intimation_at,
    spotDetails: effectiveSpotDetails,
  };
  const isExternalOperationsClaim = claim.policy_service_source === "external";
  // Match the completed internal layout for either policy source only when all nine
  // persisted stages are complete; external claim editing remains unchanged.
  const completedClaimLayout = allNineCompletedForPdf;
  const financialValue = (key: string, field: string) => {
    const saved = (stageRows ?? []).find(row => row.details?.milestone_key === key && row.details?.[field] != null)?.details?.[field];
    const milestone = (pdfMilestones ?? []).find(row => row.milestone_key === key)?.details;
    return saved ?? (milestone && typeof milestone === "object" && !Array.isArray(milestone) ? (milestone as Record<string, unknown>)[field] : null);
  };
  const canAdvanceClaimIntimation = !["Claim Complete", "Settled", "Closed"].includes(claim.current_status) && (!isExternalOperationsClaim || claimIntimationStageStatuses.includes(claim.current_status));

  return (
    <ClaimManagerShell title={title} backHref={backHref}>
      <div data-operations-completed-motion={completedClaimLayout ? "true" : undefined}>
      <div>
        <SpotClaimHeader headerActions={claimPdfActions} canAddClaimNumber={canAddClaimNumber} claim={{ ...effectiveClaimWithSpotIntimation, policySource: externalPolicy ? "external" : "sibl", policyCopy }} completedLayout={completedClaimLayout} />
      </div>
      {completedClaimLayout ? <div className="mt-2 grid grid-cols-[auto_repeat(2,minmax(0,1fr))] gap-y-2 rounded-xl bg-[linear-gradient(110deg,#073B9F,#075AD7_65%,#0879E5)] px-2 py-2.5 text-white sm:grid-cols-[auto_repeat(3,minmax(0,1fr))] lg:grid-cols-[auto_repeat(7,minmax(0,1fr))]" aria-label="Completed claim financial summary">
        <div className="row-span-4 flex items-center justify-center px-2 sm:row-span-3 lg:row-span-1" aria-label="Claim completion: 100%"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 border-[#79E5BA] text-[9px] font-bold"><svg aria-hidden="true" viewBox="0 0 32 32" className="operations-completion-ring"><circle cx="16" cy="16" r="14" pathLength="100" fill="none" stroke="#79E5BA" strokeWidth="2" /></svg>100%</span></div>
        <div className="flex min-w-0 items-center gap-1.5 px-2 lg:border-l lg:border-white/35">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-white"><img src="/assets/Custom-Icons/optimized-128/renewal.png" alt="" className="h-6 w-6 object-contain"/></span>
          <div className="min-w-0"><p className="text-[10px] font-semibold">Cover Dates</p><p className="break-words text-[11px] font-bold tabular-nums">{formatIndianDate(effectiveClaimWithSpotIntimation.policies?.start_date) || "—"} – {formatIndianDate(effectiveClaimWithSpotIntimation.policies?.end_date) || "—"}</p></div>
        </div>
        <div className="flex min-w-0 items-center gap-1.5 px-2 lg:border-l lg:border-white/35">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-white"><img src="/assets/Custom-Icons/optimized-128/policy-booked.png" alt="" className="h-6 w-6 object-contain"/></span>
          <div className="min-w-0"><p className="text-[10px] font-semibold">Premium / IDV</p><p className="break-words text-[11px] font-bold tabular-nums">{effectiveClaimWithSpotIntimation.policies?.premium_amount?.toLocaleString("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2}) ?? "—"} / {effectiveClaimWithSpotIntimation.policies?.insured_declared_value?.toLocaleString("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2}) ?? "—"}</p></div>
        </div>
        {[{label:"Estimate Amount",value:financialValue("claim_intimation","estimate_amount"),icon:"claim-assessment.png"},{label:"Bill Amount",value:financialValue("billing","bill_amount"),icon:"policy.png"},{label:"Delivery Order",value:financialValue("delivery_order","do_amount"),icon:"claim-intimation.png"},{label:"Amount Received",value:financialValue("payment_encashment","payment_received_amount"),icon:"claim-approval.png"}].map(item=><div key={item.label} className="flex min-w-0 items-center gap-1.5 px-2 lg:border-l lg:border-white/35">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-white"><img src={`/assets/Custom-Icons/optimized-128/${item.icon}`} alt="" className="h-6 w-6 object-contain"/></span>
          <div className="min-w-0"><p className="text-[10px] font-semibold">{item.label}</p><p className="break-words text-[16px] font-bold tabular-nums"><ClaimAnimatedAmount value={item.value} /></p></div>
        </div>)}
        <div className="flex min-w-0 items-center gap-1.5 px-2 lg:border-l lg:border-white/35">
          <FileDown aria-hidden="true" className="h-5 w-5 shrink-0" />
          <div className="min-w-0"><p className="text-[10px] font-semibold">Policy Copy</p>{policyCopy?.signedUrl ? <a href={policyCopy.signedUrl} target="_blank" rel="noopener noreferrer" title={policyCopy.fileName} className="block truncate text-[11px] font-bold text-white underline underline-offset-2">{policyCopy.fileName || "Policy copy"}</a> : <p className="text-[11px] font-bold">Not available</p>}</div>
        </div>
      </div> : null}
      <div className="mt-[6px]">
        <OperationsClaimStages
          completedLayout={completedClaimLayout}
          completedPolicySource={isExternalOperationsClaim || Boolean(externalPolicy) || Boolean(claim.external_policy_id) ? "External policy" : "Sankalp policy"}
          claimId={claim.id}
          currentStatus={claim.current_status}
          insurerClaimNo={claim.insurer_claim_no}
          details={[...(stageRows ?? []), ...externalCustomerFallbackRows]}
          activityContent={<ClaimActivityStatus claimId={claim.id}/>}
          accidentAt={claim.accident_at}
          spotIntimationAt={effectiveClaimWithSpotIntimation.spotIntimationAt}
          spotDetails={effectiveSpotDetails}
          inlineStageOneAttachments
          spotContent={<SpotSurveyWorkspace inlineStageOneAttachments claim={{ ...effectiveClaimWithSpotIntimation, policySource: externalPolicy ? "external" : "sibl", policyCopy }} documents={signedDocs} verifications={mergedVerifications} surveyorDetails={surveyorDetails} showContext={false} showSpotDetails={false} canReusePolicyCopy={Boolean(policyDocument && !hasLinkedClaimPolicyCopy && (claim.claim_service_mode === "broker_managed" || claim.policy_service_source === "external" || claim.external_policy_id))} />}
          billDocuments={signedDocs.filter(document=>document.document_type==="Final Workshop Bill").map(document=>({id:document.id,file_name:document.file_name,verification_status:document.verification_status,rejection_reason:document.rejection_reason,superseded_by_document_id:document.superseded_by_document_id}))}
          claimIntimationContent={<FinalDocumentsWorkspaceV2 externalExplicitSave={isExternalOperationsClaim} claimId={claim.id} rows={finalRows} dealershipDetails={dealershipDetails} allowStageAdvance={canAdvanceClaimIntimation} showClaimNumberPrompt={claim.policy_service_source !== "external" && !claim.insurer_claim_no?.trim()} />}
          initialStageKey={requestedStage}
          externalCustomerMilestones={externalCustomerMilestones?.map((milestone) => ({ key: milestone.milestone_key, status: milestone.milestone_status }))}
          unrestrictedStageEditing={isExternalOperationsClaim}
        />
      </div>

      </div>
    </ClaimManagerShell>
  );
}

function mergeCustomerSpotDraft(
  submitted: InternalSpotIntimationDetails,
  draft: Record<string, unknown> | null | undefined,
): InternalSpotIntimationDetails {
  if (!draft) return submitted;
  const get = (key: string) => typeof draft[key] === "string" && (draft[key] as string).trim()
    ? (draft[key] as string).trim() : null;
  const timestamp = (dateKey: string, timeKey: string) => {
    const date = get(dateKey);
    const time = get(timeKey);
    if (!date || !time || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
    const parsed = new Date(`${date}T${time}:00+05:30`);
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
  };
  return {
    ...submitted,
    incident_at: submitted.incident_at ?? timestamp("accidentDate", "accidentTime"),
    spot_intimation_at: submitted.spot_intimation_at ?? timestamp("spotDate", "spotTime"),
    driver_name: submitted.driver_name ?? get("driver"),
    driver_phone: submitted.driver_phone ?? get("phone"),
    location: submitted.location ?? get("location"),
    driver_injured: submitted.driver_injured ?? (get("driverInjured") === "true" ? true : get("driverInjured") === "false" ? false : null),
    driver_deceased: submitted.driver_deceased ?? (get("driverInjured") === "true" ? get("driverDeceased") === "true" : null),
    driver_injury_remarks: submitted.driver_injury_remarks ?? (get("driverInjured") === "true" ? get("driverInjuryRemarks") : null),
  };
}

function mergeExternalSpotDetails(operations: InternalSpotIntimationDetails, customerDetails: Record<string, unknown> | null | undefined): InternalSpotIntimationDetails {
  const customerText = (key: string) => {
    const value = customerDetails?.[key];
    return typeof value === "string" && value.trim() ? value.trim() : null;
  };
  return {
    incident_at: operations.incident_at ?? customerText("incident_at") ?? customerText("accident_at"),
    spot_intimation_at: operations.spot_intimation_at ?? customerText("spot_intimation_at"),
    driver_name: operations.driver_name ?? customerText("driver_name"),
    driver_phone: operations.driver_phone ?? customerText("driver_phone"),
    driver_injured: operations.driver_injured ?? (typeof customerDetails?.driver_injured === "boolean" ? customerDetails.driver_injured : null),
    driver_deceased: operations.driver_deceased ?? (typeof customerDetails?.driver_deceased === "boolean" ? customerDetails.driver_deceased : null),
    driver_injury_remarks: operations.driver_injury_remarks ?? customerText("driver_injury_remarks"),
    location: operations.location ?? customerText("location") ?? customerText("accident_location"),
    accident_description: operations.accident_description ?? customerText("accident_description"),
  };
}

function extractSurveyorDetails(rows: StageDetailRow[]): SurveyorDetails | null {
  const row = rows.find((item) => item.details?.verification_type === "spot_surveyor_deputation");
  if (!row?.details) return null;
  const name = typeof row.details.surveyor_name === "string" ? row.details.surveyor_name : "";
  const mobile = typeof row.details.surveyor_number === "string" ? row.details.surveyor_number : "";
  const email = typeof row.details.surveyor_email === "string" ? row.details.surveyor_email : "";
  const deputedAt = typeof row.details.deputed_at === "string" ? row.details.deputed_at : row.created_at;
  if (!name && !mobile && !email) return null;
  return { name, mobile, email, deputedAt };
}

function extractDealershipDetails(rows: StageDetailRow[]): DealershipDetailsV2 | null {
  const row = rows.find((item) => item.details?.verification_type === "final_documents_dealership_details");
  if (!row?.details) return null;
  return {
    dealership_name: typeof row.details.dealership_name === "string" ? row.details.dealership_name : "",
    dealership_address: typeof row.details.dealership_address === "string" ? row.details.dealership_address : "",
    contact_person_name: typeof row.details.contact_person_name === "string" ? row.details.contact_person_name : "",
    contact_number: typeof row.details.contact_number === "string" ? row.details.contact_number : ""
  };
}

function verificationTypeFromDocument(documentType: string): "rc" | "insurance" | "document" | "detail" {
  const normalized = documentType.toLowerCase();
  if (normalized.includes("registration") || normalized.includes("rc")) return "rc";
  if (normalized.includes("policy") || normalized.includes("insurance")) return "insurance";
  return "document";
}

function cleanText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}