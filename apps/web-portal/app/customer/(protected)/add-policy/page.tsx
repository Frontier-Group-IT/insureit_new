import { redirect } from "next/navigation";
import Link from "next/link";
import { ShieldCheck, UploadCloud } from "lucide-react";
import { PolicyHeroVehicle, PolicyManufacturerIcon, PolicyInsurerIcon, PolicyInsurerField, PolicyVehiclePicker, PolicyVehicleDetails } from "./policy-hero-selection";
import { OptionalPolicyAmount, PolicyCopyDropzone } from "./policy-reference-fields";
import styles from "./add-policy-reference.module.css";
import { createCustomerServerSupabaseClient } from "@/lib/auth-server";
import { getCustomerWebSession } from "@/lib/customer-web";
import { resolveCustomerWebScope, loadCustomerWebVehicles, loadCustomerWebPolicies } from "@/lib/customer-web-data";
import { CustomerAccountTabs } from "@/components/customer-portal/customer-phase1";
import { CustomerPolicySelectionProvider } from "@/components/customer-portal/customer-policy-selections";
import { CustomerPolicySaveForm, type PolicySaveState } from "./customer-policy-save-form";
import { PolicyProductSearchField } from "./policy-floating-select";

export const dynamic = "force-dynamic";

export default async function AddCustomerPolicy({ searchParams }: { searchParams?: Promise<{ account?: string; vehicle?: string; error?: string }> }) {
  const q = searchParams ? await searchParams : {};
  const { account, accounts } = await resolveCustomerWebScope(q.account);
  const [vehicles, policies] = await Promise.all([loadCustomerWebVehicles(account.id), loadCustomerWebPolicies(account.id)]);
  const supabase = await createCustomerServerSupabaseClient();
  const companies = await supabase.from("insurance_companies").select("id,name").order("name");

  async function save(_state: PolicySaveState, form: FormData): Promise<PolicySaveState> {
    "use server";
    const accountId = String(form.get("account") || "");
    const { account: authorized } = await resolveCustomerWebScope(accountId);
    const vehicleId = String(form.get("vehicle") || "");
    const permittedVehicles = await loadCustomerWebVehicles(authorized.id);
    const selectedVehicle = permittedVehicles.find(v => v.id === vehicleId);
    if (!selectedVehicle) return { error: "Vehicle not available to your account.", policyCreated: false };
    const rows = await loadCustomerWebPolicies(authorized.id);
    const startDate = String(form.get("start") || "");
    const endDate = String(form.get("end") || "");
    if (!startDate || !endDate || endDate < startDate) return { error: "Check the policy start and end dates.", policyCreated: false };
    const today = new Date().toISOString().slice(0, 10);
    if (rows.some(p => p.vehicle_id === vehicleId && p.start_date <= today && p.end_date >= today)) return { error: "This vehicle already has an active policy.", policyCreated: false };
    const insurerId = String(form.get("insurer") || "");
    const no = String(form.get("number") || "").trim().toUpperCase();
    const kind = String(form.get("type") || "").trim();
    if (!no || !insurerId || !kind) return { error: "Complete all mandatory policy fields.", policyCreated: false };
    const allowed = selectedVehicle.vehicle_type === "PCP" || selectedVehicle.vehicle_type === "TWP" ? ["Package","Third Party","SAOD","Bundled","Long Term Package","Long Term Third Party"] : ["Package","Third Party","SAOD"];
    if (!allowed.includes(kind)) return { error: "This policy product is not valid for this vehicle.", policyCreated: false };
    const db = await createCustomerServerSupabaseClient();
    const insurerCheck = await db.from("insurance_companies").select("id").eq("id", insurerId).maybeSingle();
    if (!insurerCheck.data) return { error: "Select a valid insurance company.", policyCreated: false };
    const premium = String(form.get("premium") || "");
    const idv = String(form.get("idv") || "");
    if ([premium,idv].some(v => v !== "" && (!Number.isFinite(Number(v)) || Number(v) < 0))) return { error: "Enter valid non-negative IDV and premium values.", policyCreated: false };
    const upload = form.get("copy");
    if (upload instanceof File && upload.size > 0 && (upload.size > 5 * 1024 * 1024 || !["application/pdf","image/jpeg","image/png","image/webp"].includes(upload.type))) return { error: "Policy copy must be a PDF or image under 5 MB.", policyCreated: false };
    const { data: created, error } = await (db.rpc as unknown as (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>)("create_customer_external_policy", {
      p_customer_id: authorized.id,
      p_vehicle_id: vehicleId,
      p_insurance_company_id: insurerId,
      p_policy_no: no,
      p_policy_type: kind,
      p_start_date: startDate,
      p_end_date: endDate,
      p_premium_amount: premium === "" ? null : Number(premium),
      p_insured_declared_value: idv === "" ? null : Number(idv),
    });
    if (error) return { error: "Policy could not be saved. Please verify its details and try again.", policyCreated: false };
    const row = Array.isArray(created) ? created[0] : created;
    const newPolicyId = row && typeof row === "object" && "id" in row ? String(row.id) : "";
    if (upload instanceof File && upload.size > 0) {
      if (!newPolicyId) return { error: "Policy was created, but its document upload could not be completed. Do not submit again; check My Policies.", policyCreated: true };
      const session = await getCustomerWebSession();
      const ext = upload.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g,"") || "pdf";
      const storagePath = authorized.id + "/policy-copy/" + crypto.randomUUID() + "." + ext;
      const stored = await db.storage.from("customer-documents").upload(storagePath, upload, { contentType: upload.type, upsert: false });
      if (stored.error) return { error: "Policy was saved, but its document upload failed. Do not submit again; check My Policies.", policyCreated: true };
      const saved = await db.from("customer_documents").insert({
        customer_id: authorized.id, external_policy_id: newPolicyId, document_type: "policy_copy",
        file_name: upload.name.slice(0,180), storage_bucket: "customer-documents", storage_path: storagePath,
        mime_type: upload.type, file_size: upload.size, uploaded_by: session.user.id,
      });
      if (saved.error) {
        await db.storage.from("customer-documents").remove([storagePath]);
        return { error: "Policy was saved, but its document registration failed. Do not submit again; check My Policies.", policyCreated: true };
      }
    }
    redirect("/customer/policies?account=" + encodeURIComponent(authorized.id));
  }

  const inputClass = styles.input;
  const today = new Date().toISOString().slice(0, 10);
  return <div className={`customer-add-policy-page w-full space-y-2 ${styles.page}`}>
    <CustomerAccountTabs accounts={accounts} selectedId={account.id} pathname="/customer/add-policy"/>
<CustomerPolicySelectionProvider key={account.id} vehicles={vehicles} blocked={policies.filter(p=>p.vehicle_id&&p.start_date<=today&&p.end_date>=today).map(p=>p.vehicle_id as string)} initial={q.vehicle}>
    <CustomerPolicySaveForm action={save} accountId={account.id}>
      <input type="hidden" name="account" value={account.id}/>
      <header className={styles.pageHeader}>
        <h1><span className={styles.heroIcon}><ShieldCheck size={24}/></span>Add Policy</h1>
        <Link href={{ pathname: "/customer/policies", query: { account: account.id } }} className={styles.back}>Back</Link>
      </header>
      <div className={styles.topLayout}>
        <div className={styles.imageCard} aria-label="Selected vehicle artwork">
          <PolicyHeroVehicle accountId={account.id}/>
        </div>
        <div className={styles.topRightStack}>
          <section className={styles.selectCard}>
            <PolicyVehiclePicker/>
          </section>
          <section id="policy-step-vehicle" className={styles.card}>
            <h2 className={`${styles.heading} ${styles.vehicleHeading}`}><span><PolicyManufacturerIcon/></span>Vehicle Details</h2>
            <PolicyVehicleDetails/>
          </section>
        </div>
      </div>
      <nav aria-label="Policy form sections" className={styles.steps}>
        <a href="#policy-step-details"><b>1</b>Policy Details</a><span aria-hidden="true"/>
        <a href="#policy-step-coverage"><b>2</b>Coverage &amp; Premium</a>
      </nav>
      <div className={styles.grid}>
        <section id="policy-step-details" className={styles.card}>
          <h2 className={`${styles.heading} ${styles.insuranceHeading}`}><span><PolicyInsurerIcon companies={companies.data||[]}/></span>Insurance Details</h2>
          <div className={styles.insuranceGrid}>
            <div className={`${styles.fields} ${styles.insuranceRows}`}>
              <div className={styles.two}>
                <PolicyInsurerField companies={companies.data||[]}/>
                <label>Policy Number *<input required name="number" maxLength={100} placeholder="Enter policy number" className={inputClass}/></label>
              </div>
              <div className={styles.two}>
                <div id="policy-step-coverage" className={styles.productField}><PolicyProductSearchField/></div>
                <label>Start Date *<input required type="date" name="start" className={inputClass}/></label>
              </div>
              <div className={styles.two}>
                <label>End Date *<input required type="date" name="end" className={inputClass}/></label>
                <OptionalPolicyAmount name="idv" label="IDV"/>
              </div>
              <div className={styles.two}>
                <OptionalPolicyAmount name="premium" label="Premium"/>
              </div>
            </div>
            <div className={styles.insuranceAside}>
              <section id="policy-step-save" className={styles.uploadCard}>
                <h3 className={`${styles.heading} ${styles.uploadHeading}`}><span><UploadCloud size={19}/></span>Upload Policy Copy</h3>
                <div className={styles.uploadBody}><PolicyCopyDropzone/></div>
              </section>
            </div>
          </div>
        </section>
      </div>
    </CustomerPolicySaveForm>
    </CustomerPolicySelectionProvider>
  </div>;
}
