import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getScopedPospMispManager } from "@/lib/master-data-server";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";

const ALLOWED_TYPES = new Set([
  "aadhaar_front", "aadhaar_back", "pan_copy", "cancelled_cheque", "photograph",
  "gst_copy", "training_certificate", "registration_certificate", "agreement_copy",
  "signed_registration_form", "custom_1", "custom_2", "custom_3", "custom_4",
  "education_10th_marksheet", "education_12th_marksheet",
  "education_graduation_marksheet", "education_post_graduation_marksheet",
]);
const EDITABLE_STATUSES = new Set(["submitted", "under_review", "changes_requested"]);

export async function DELETE(request: Request) {
  const payload = (await request.json().catch(() => null)) as { application_id?: string; document_type?: string; owner_application_id?: string } | null;
  const applicationId = payload?.application_id?.trim();
  const documentType = payload?.document_type?.trim();
  const ownerApplicationId = payload?.owner_application_id?.trim() || applicationId;
  if (!applicationId || !ownerApplicationId || !documentType || !ALLOWED_TYPES.has(documentType)) {
    return NextResponse.json({ ok: false, message: "Invalid document deletion request." }, { status: 400 });
  }
  const reviewer = await getScopedPospMispManager(applicationId);
  if (!reviewer?.id) {
    return NextResponse.json({ ok: false, message: "You are not authorized to delete this document." }, { status: 403 });
  }
  const admin = createSupabaseAdminClient();
  if (ownerApplicationId !== applicationId) {
    if (documentType !== "signed_registration_form" || !(await getScopedPospMispManager(ownerApplicationId))?.id) {
      return NextResponse.json({ ok: false, message: "Linked document deletion is not authorized." }, { status: 403 });
    }
    const [{ data: parent }, { data: child }] = await Promise.all([
      admin.from("intermediary_onboarding_applications").select("partner_record_id,draft_data").eq("id", applicationId).maybeSingle(),
      admin.from("intermediary_onboarding_applications").select("partner_record_id,draft_data").eq("id", ownerApplicationId).maybeSingle(),
    ]);
    const parentDraft = parent?.draft_data as Record<string, unknown> | null;
    const childDraft = child?.draft_data as Record<string, unknown> | null;
    const related = parentDraft?.account_context === "partner" && (childDraft?.account_context === "posp" || childDraft?.account_context === "misp")
      && (childDraft?.parent_partner_application_id === applicationId || (Boolean(parent?.partner_record_id) && parent?.partner_record_id === child?.partner_record_id));
    if (!related) return NextResponse.json({ ok: false, message: "This document does not belong to the linked intermediary." }, { status: 403 });
  }
  const [{ data: application }, { data: profile }] = await Promise.all([
    admin.from("intermediary_onboarding_applications").select("status,registration_status,partner_status").eq("id", applicationId).maybeSingle(),
    admin.from("posp_misp_onboarding_profiles").select("workflow_stage").eq("application_id", applicationId).maybeSingle(),
  ]);
  if (!application || !profile) return NextResponse.json({ ok: false, message: "Application not found." }, { status: 404 });
  const maintenanceMode = application.partner_status === "active_partner"
    || application.registration_status === "iib_registered" || profile.workflow_stage === "completed";
  const editable = EDITABLE_STATUSES.has(application.status) || maintenanceMode;
  if (!editable || (profile.workflow_stage !== "iib_processing" && !maintenanceMode)) {
    return NextResponse.json({ ok: false, message: "Documents cannot be changed at this stage." }, { status: 409 });
  }
  const { data: document, error: lookupError } = await admin.from("intermediary_onboarding_documents")
    .select("id,storage_bucket,storage_path").eq("application_id", ownerApplicationId)
    .eq("document_type", documentType).maybeSingle();
  if (lookupError) return NextResponse.json({ ok: false, message: "Could not verify the document." }, { status: 500 });
  if (!document) return NextResponse.json({ ok: false, message: "This document is already missing. Refresh the page." }, { status: 404 });
  const { data: deleted, error } = await admin.from("intermediary_onboarding_documents")
    .delete().eq("id", document.id).eq("application_id", ownerApplicationId).select("id").maybeSingle();
  if (error || !deleted) return NextResponse.json({ ok: false, message: "Document deletion failed. Please retry." }, { status: 500 });
  // Remove the object only if no other record references it.
  const { count, error: referenceError } = await admin.from("intermediary_onboarding_documents")
    .select("id", { count: "exact", head: true }).eq("storage_bucket", document.storage_bucket)
    .eq("storage_path", document.storage_path);
  if (!referenceError && count === 0) await admin.storage.from(document.storage_bucket).remove([document.storage_path]);
  revalidatePath(`/intermediaries/applications/${ownerApplicationId}`);
  revalidatePath(`/intermediaries/applications/${ownerApplicationId}/workflow`);
  revalidatePath(`/intermediaries/applications/${applicationId}`);
  revalidatePath(`/intermediaries/applications/${applicationId}/workflow`);
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
