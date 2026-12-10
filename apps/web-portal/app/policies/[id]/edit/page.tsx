import { ManualEndorsementVerificationForm } from "@/components/manual-endorsement-verification-form";
import { PolicyEndorsementSuccessToast } from "@/components/policy-endorsement-success-toast";
import { EndorsementRelationshipError, loadEndorsementContext, loadEndorsementHistory, loadEndorsedCustomerDetails } from "@/lib/policy-endorsement-server";
import { EndorsementHistoryPanel, EndorsementVersionActions } from "@/components/policy-endorsement-history";
import { notFound } from "next/navigation";
import Link from "next/link";
import { AppShell } from "@/components/shell";
import { LifeHealthIssuedPolicyEditForm, type LifeHealthIssuedEditSource } from "@/components/life-health-issued-policy-edit-form";
import { requirePolicyEditor } from "@/lib/policy-access-server";
import { canStartPolicyEditEndorsementForRole } from "@/lib/policy-edit-endorsement-role";
import { hasEffectiveCapability } from "@/lib/effective-permissions";
import { canAccessPolicy } from "@/lib/policy-access-scope";
import { canAccessPolicyCommercials } from "@/lib/policy-commercial-access";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { getActiveInsuranceCompanyOptions } from "@/lib/reference-data-cache";
import { loadPolicyActivityHistory } from "@/lib/policy-activity";
import StandardPolicyEditPage from "./policy-edit-standard";
import { chooseEndorsementEditor } from "@/lib/policy-endorsement-route";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type PolicyRouteRow = { id:string; business_line:string|null; customer_id:string; insurance_company_id:string|null; issuance_date:string|null; start_date:string|null; end_date:string|null; premium_amount:number|null; insured_declared_value:number|null; remarks:string|null; policy_no:string|null; rm_name:string|null; rm_employee_id:string|null; created_by:string|null; created_at:string|null; updated_at:string|null };
type CaseEditRow = { id:string; business_line:"Life"|"Health"; sourcing_date:string; intermediary_id:string|null; intermediary_type:string|null; intermediary_code:string|null; lead_source:string|null; rm_employee_id:string|null; rm_name:string|null; rm_code:string|null; customer_id:string; insurance_company_id:string; product_name:string; proposal_number:string; premium_paying_term:string|null; policy_duration:string|null; payment_frequency:string; payment_mode:string; premium_amount:number; remarks:string|null };
type CustomerRow = { contact_name:string; company_name:string|null; phone:string; email:string|null; address:string|null };
type IntermediaryRow = { id:string; intermediary_type:"posp"|"misp"|"partner"; display_name:string; intermediary_code:string|null; mobile:string|null; associate_employee_id:string|null };
type EmployeeRow = { id:string; full_name:string|null; employee_code:string|null };
type DocumentRow = { id:string; document_type:string; file_name:string; storage_bucket:string; storage_path:string };
type PayinRow = { commercial_status:string|null; commercial_basis:string|null; projected_commission_percent:number|null; projected_commission_amount:number|null; insurer_scheme_amount:number|null; total_projected_payin:number|null; payin_after_tds:number|null };
type PayoutRow = { commercial_status:string|null; payout_basis:string|null; partner_payout_percent:number|null; partner_payout_amount:number|null; gross_payout:number|null; retention_amount:number|null };

export default async function EditPolicyPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams?: Promise<{ endorsement_intake?:string; history?:string; endorsement_saved?:string; endorsement_same_line?:string; endorsement_conversion?:string; endorsement_direct?:string }> }) {
  const resolvedParams = await params;
  const policyEditor = await requirePolicyEditor(resolvedParams.id);
  const commercialAccess = canAccessPolicyCommercials(policyEditor, policyEditor.role === "operations_head_life");
  const admin = createSupabaseAdminClient();
  const { data: policy, error } = await admin.from("policies").select("id,business_line,customer_id,insurance_company_id,issuance_date,start_date,end_date,premium_amount,insured_declared_value,remarks,policy_no,rm_name,rm_employee_id,created_by,created_at,updated_at").eq("id", resolvedParams.id).maybeSingle<PolicyRouteRow>();

  const query=await searchParams;
  if(query?.history&&policy&&!error){
    const history=await loadEndorsementHistory(policy.id);
    const version=query.history==="original"?history[0]:history.find(h=>h.id===query.history);
    const snapshot=version?.before_details.policy as {insurance_company_id?:string}|undefined;
    const insurer=snapshot?.insurance_company_id?await admin.from("insurance_companies").select("name").eq("id",snapshot.insurance_company_id).maybeSingle():null;
    return <AppShell title="Old Policy Details"><EndorsementHistoryPanel policyId={policy.id} history={history} selected={query.history} insurerName={insurer?.data?.name}/></AppShell>;
  }
  // Both intake duplicate and Edit Policy header enter this same route.
  const endorsementReference=query?.endorsement_direct==="1"?"direct":query?.endorsement_intake;
  let endorsement: Awaited<ReturnType<typeof loadEndorsementContext>> | null = null;
  try {
    if (!error && policy && endorsementReference) endorsement = await loadEndorsementContext(policy.id, endorsementReference);
  } catch (failure) {
    // Only recover expected relationship validation failures, after the existing
    // editor, intake-finalizer, policy-scope and source-document checks pass.
    if (!(failure instanceof EndorsementRelationshipError) || !endorsementReference || endorsementReference === "direct") throw failure;
    const intakeHref = `/policy-intakes/${encodeURIComponent(endorsementReference)}`;
    return <AppShell title="Process as Endorsement">
      <section role="alert" className="mx-auto my-8 max-w-lg rounded-xl border border-amber-200 bg-white p-6 shadow-sm dark:border-amber-800 dark:bg-slate-900">
        <h2 className="text-lg font-semibold">Policy relationship verification required</h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{failure.missingPolicyNumber
          ? "The uploaded policy copy does not have a verified policy number yet. Verify the PDF manually below if eligible, or return to the intake for extraction."
          : "The uploaded policy details could not be matched to the original policy. Return to the intake and verify the policy number or vehicle identity before continuing."}</p>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">No endorsement has been saved.</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link href={intakeHref} className="rounded-lg bg-[#17365D] px-4 py-2 text-sm font-semibold text-white">Return to Intake</Link>
          <a href={`${intakeHref}/document`} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold">View Uploaded Copy</a>
        </div>
        {failure.manualDocumentId&&failure.manualDocumentVersion?<ManualEndorsementVerificationForm policyId={resolvedParams.id} intakeId={endorsementReference} documentId={failure.manualDocumentId} motor={failure.manualMotor} objectId={failure.manualDocumentVersion.objectId} objectUpdatedAt={failure.manualDocumentVersion.updatedAt}/>:null}
      </section>
    </AppShell>;
  }
  const endorsementEditor=endorsement?chooseEndorsementEditor(endorsement.sourceBusinessLine,endorsement.intakePolicyType,endorsement.intakeId!=="direct"&&!endorsement.manualVerification&&query?.endorsement_conversion==="1",canStartPolicyEditEndorsementForRole(policyEditor.role)):null;
  if(endorsementEditor==="same-line"&&!canStartPolicyEditEndorsementForRole(policyEditor.role))notFound();
  if (!error && policy && (policy.business_line === "Life" || policy.business_line === "Health")) {
    const canShowEndorsement = process.env.POLICY_ENDORSEMENT_ENABLED === "true" && canStartPolicyEditEndorsementForRole(policyEditor.role) && await hasEffectiveCapability(policyEditor,"finalize_policy_intakes","approve") && await canAccessPolicy(policyEditor.id,policyEditor.role,policy.id,"view_policies",true);
    const { data: lifeHealthCase } = await admin.from("life_health_cases").select("id,business_line,sourcing_date,intermediary_id,intermediary_type,intermediary_code,lead_source,rm_employee_id,rm_name,rm_code,customer_id,insurance_company_id,product_name,proposal_number,premium_paying_term,policy_duration,payment_frequency,payment_mode,premium_amount,remarks").eq("final_policy_id", resolvedParams.id).order("converted_at", { ascending:false }).limit(1).maybeSingle<CaseEditRow>();
    if (!lifeHealthCase) notFound();

    const [{ data: customer }, { data: issuedDetails }, { data: intermediaryRows }, { data: caseDocumentRows }, { data: policyCopyRows }, insurerOptions, activityHistory, payinResult, payoutResult] = await Promise.all([
      admin.from("customers").select("contact_name,company_name,phone,email,address").eq("id", lifeHealthCase.customer_id).maybeSingle<CustomerRow>(),
      admin.from("life_health_policy_details").select("additional_details").eq("policy_id", policy.id).maybeSingle<{additional_details:Record<string,unknown>|null}>(),
      admin.from("intermediaries").select("id,intermediary_type,display_name,intermediary_code,mobile,associate_employee_id").in("intermediary_type", ["posp","misp","partner"]).eq("account_status","active").order("display_name", { ascending:true }).returns<IntermediaryRow[]>(),
      admin.from("life_health_case_documents").select("id,document_type,file_name,storage_bucket,storage_path").eq("case_id", lifeHealthCase.id).in("document_type", ["proposal_form","benefit_illustration","premium_receipt","other_document"]).returns<DocumentRow[]>(),
      admin.from("policy_documents").select("id,document_type,file_name,storage_bucket,storage_path").eq("policy_id", policy.id).eq("document_type", "policy_copy").order("created_at", { ascending:false }).limit(1).returns<DocumentRow[]>(),
      getActiveInsuranceCompanyOptions(),
      loadPolicyActivityHistory({ policyId:policy.id, createdBy:policy.created_by, createdAt:policy.created_at, updatedAt:policy.updated_at }),
      commercialAccess ? admin.from("policy_payin_details").select("commercial_status,commercial_basis,projected_commission_percent,projected_commission_amount,insurer_scheme_amount,total_projected_payin,payin_after_tds").eq("policy_id", policy.id).maybeSingle<PayinRow>() : Promise.resolve({ data:null as PayinRow|null, error:null }),
      commercialAccess ? admin.from("policy_intermediary_payouts").select("commercial_status,payout_basis,partner_payout_percent,partner_payout_amount,gross_payout,retention_amount").eq("policy_id", policy.id).order("created_at", { ascending:false }).limit(1).maybeSingle<PayoutRow>() : Promise.resolve({ data:null as PayoutRow|null, error:null }),
    ]);
    if (!customer) notFound();
    const history=process.env.POLICY_ENDORSEMENT_ENABLED==="true"?await loadEndorsementHistory(policy.id):[];
    const correction=await loadEndorsedCustomerDetails(admin,policy.id,policy.customer_id);
    if (payinResult.error) throw new Error(`Unable to load Life/Health PayIn summary: ${payinResult.error.message}`);
    if (payoutResult.error) throw new Error(`Unable to load Life/Health payout summary: ${payoutResult.error.message}`);

    const employeeIds = Array.from(new Set([...(intermediaryRows ?? []).map((row)=>row.associate_employee_id), lifeHealthCase.rm_employee_id, policy.rm_employee_id].filter((id): id is string => Boolean(id))));
    const { data: employees } = employeeIds.length ? await admin.from("employees").select("id,full_name,employee_code").in("id", employeeIds).returns<EmployeeRow[]>() : { data:[] as EmployeeRow[] };
    const employeeById = new Map((employees ?? []).map((employee)=>[employee.id, employee]));
    const savedRmEmployee = (lifeHealthCase.rm_employee_id ? employeeById.get(lifeHealthCase.rm_employee_id) : null) ?? (policy.rm_employee_id ? employeeById.get(policy.rm_employee_id) : null);
    const savedRmName = savedRmEmployee?.full_name?.trim() || lifeHealthCase.rm_name?.trim() || policy.rm_name?.trim() || "";
    const savedRmCode = savedRmEmployee?.employee_code?.trim() || lifeHealthCase.rm_code?.trim() || "";

    const sources: LifeHealthIssuedEditSource[] = (intermediaryRows ?? []).map((row) => {
      const employee = row.associate_employee_id ? employeeById.get(row.associate_employee_id) : null;
      const isSavedSource = row.id === lifeHealthCase.intermediary_id;
      return { id:row.id, type:row.intermediary_type === "posp" ? "POSP" : row.intermediary_type === "misp" ? "MISP" : "SIBL / Partner", label:row.display_name, code:row.intermediary_code?.trim() || "", mobile:row.mobile?.replace(/\D/g, "").slice(-10) || "", rmName:employee?.full_name?.trim() || (isSavedSource ? savedRmName : ""), rmCode:employee?.employee_code?.trim() || (isSavedSource ? savedRmCode : "") };
    });
    if (lifeHealthCase.intermediary_id && !sources.some((source)=>source.id === lifeHealthCase.intermediary_id)) sources.unshift({ id:lifeHealthCase.intermediary_id, type:lifeHealthCase.intermediary_type === "POSP" ? "POSP" : lifeHealthCase.intermediary_type === "MISP" ? "MISP" : "SIBL / Partner", label:lifeHealthCase.lead_source || "Saved source", code:lifeHealthCase.intermediary_code || "", mobile:"", rmName:savedRmName, rmCode:savedRmCode });
    const insurers = insurerOptions.filter((option)=>option.segment === "life" || option.segment === "health" || option.value === lifeHealthCase.insurance_company_id).map(({ value,label })=>({ value,label }));

    const documentRows = [...(caseDocumentRows ?? []), ...(policyCopyRows ?? [])];
    const documents = await Promise.all(documentRows.map(async (row) => {
      const { data:signed } = await admin.storage.from(row.storage_bucket).createSignedUrl(row.storage_path, 60 * 60);
      return { id:row.id, type:row.document_type as "policy_copy"|"proposal_form"|"benefit_illustration"|"premium_receipt"|"other_document", fileName:row.file_name, viewUrl:signed?.signedUrl || "" };
    }));
    const activityItems = activityHistory.map((activity)=>({ id:activity.id, title:activity.action, changes:activity.changes, meta:[activity.meta, activity.actorName !== "Not recorded" ? `By: ${activity.actorName}` : null].filter(Boolean).join(" · ") || null, at:activity.at }));
    const payin = payinResult.data;
    const payout = payoutResult.data;
    const payinBasis: "NET_PREMIUM_PERCENT"|"FIXED_AMOUNT" = payin?.commercial_basis === "NET_PREMIUM_PERCENT" ? "NET_PREMIUM_PERCENT" : "FIXED_AMOUNT";
    const payoutBasis: "NET_PREMIUM_PERCENT"|"FIXED_AMOUNT" = payout?.payout_basis === "NET_PREMIUM_PERCENT" ? "NET_PREMIUM_PERCENT" : "FIXED_AMOUNT";
    const payinBase = Number(payin?.projected_commission_amount ?? 0);
    const insurerSchemeAmount = Number(payin?.insurer_scheme_amount ?? 0);
    const insurerPayin = Number(payin?.total_projected_payin ?? 0) || payinBase + insurerSchemeAmount;
    const payinAfterTds = Number(payin?.payin_after_tds ?? 0) || insurerPayin * 0.9;
    const partnerPayout = Number(payout?.partner_payout_amount ?? payout?.gross_payout ?? 0);
    const commercialSummary = {
      payinEntered:Boolean(payin),
      payoutEntered:Boolean(payout),
      payinBasis,
      payinPercent:Number(payin?.projected_commission_percent ?? 0),
      payinFixedAmount:payinBasis === "FIXED_AMOUNT" ? payinBase : 0,
      insurerSchemeAmount,
      payoutBasis,
      payoutPercent:Number(payout?.partner_payout_percent ?? 0),
      payoutFixedAmount:payoutBasis === "FIXED_AMOUNT" ? partnerPayout : 0,
      insurerPayin,
      partnerPayout,
      payinAfterTds,
      retention:payinAfterTds - partnerPayout,
    };

    const additional = issuedDetails?.additional_details ?? {};
    const issuedSchedule = additional.issued_schedule && typeof additional.issued_schedule === "object" && !Array.isArray(additional.issued_schedule) ? additional.issued_schedule as Record<string,unknown> : {};
    return <AppShell title={endorsement?"Process as Endorsement":"Edit Policy"}>{query?.endorsement_saved==="1"&&history.length?<PolicyEndorsementSuccessToast key={history[history.length-1].id}/>:null}<LifeHealthIssuedPolicyEditForm key={`${policy.id}:${endorsement?.intakeId??"current"}:${policy.updated_at??""}`} endorsement={endorsement} initial={{
      policyId:policy.id, caseId:lifeHealthCase.id, businessLine:lifeHealthCase.business_line, sourcingDate:policy.issuance_date || lifeHealthCase.sourcing_date || "", proposalDate:lifeHealthCase.sourcing_date || "", customerAddress:correction?correction.insured_address??"":customer.address||"", pptEndDate:String(issuedSchedule.ppt_end_date || ""), nextInstallmentDate:String(issuedSchedule.next_installment_date || ""), sourceId:lifeHealthCase.intermediary_id || sources[0]?.id || "", customerName:correction?.insured_name??(customer.company_name?.trim() || customer.contact_name), customerPhone:correction?.insured_phone??customer.phone, customerEmail:correction?.email_overridden ? correction.insured_email??"" : customer.email || "", insurerId:lifeHealthCase.insurance_company_id || policy.insurance_company_id || "", productName:lifeHealthCase.product_name, policyNumber:endorsement?.incomingNumber||policy.policy_no || "", proposalNumber:lifeHealthCase.proposal_number, ppt:lifeHealthCase.premium_paying_term || "", pd:lifeHealthCase.policy_duration || "", paymentFrequency:lifeHealthCase.payment_frequency, premiumAmount:String(lifeHealthCase.premium_amount ?? ""), paymentMode:lifeHealthCase.payment_mode, remarks:policy.remarks || lifeHealthCase.remarks || "", startDate:policy.start_date || "", endDate:policy.end_date || "", finalPremium:String(policy.premium_amount ?? lifeHealthCase.premium_amount ?? ""), sumInsured:policy.insured_declared_value == null ? "" : String(policy.insured_declared_value),
    }} insurers={insurers} sources={sources} activityItems={activityItems} documents={documents} commercialAccess={commercialAccess} commercialSummary={commercialSummary} showEndorsement={canShowEndorsement&&!endorsement} historyActions={history.length?<EndorsementVersionActions policyId={policy.id} history={history} processing={Boolean(endorsement)}/>:undefined} /></AppShell>;
  }
  return <StandardPolicyEditPage params={Promise.resolve(resolvedParams)} searchParams={searchParams} fullSameLine={endorsementEditor==="same-line"} />;
}
