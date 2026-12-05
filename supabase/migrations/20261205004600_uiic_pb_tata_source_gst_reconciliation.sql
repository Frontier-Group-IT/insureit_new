-- Source-certified United India Punjab Tata Signa four-component GST.
-- Generic GCV tax (18% OD+CPA, 5% all TP) incorrectly classified the
-- separately printed paid-driver liability and lost component rounding.
-- Scope: ORIGINAL current PDF, trained exact layout and 18/18 checks only.
-- A prior completed policy is corrected once with a separate immutable audit.
CREATE TABLE public.policy_intake_ai_uiic_source_gst_reconciliation_audit (
 policy_id uuid PRIMARY KEY REFERENCES public.policies(id),
 intake_id uuid NOT NULL REFERENCES public.policy_intake_requests(id),
 document_id uuid NOT NULL REFERENCES public.policy_intake_documents(id),
 extraction_fingerprint text NOT NULL CHECK (extraction_fingerprint ~ '^[a-f0-9]{64}$'),
 old_gst numeric NOT NULL,
 old_gross numeric NOT NULL,
 source_gst numeric NOT NULL,
 source_gross numeric NOT NULL,
 reason text NOT NULL CHECK(reason='uiic_pb_tata_verified_split_cgst_sgst_source_v1'),
 created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.policy_intake_ai_uiic_source_gst_reconciliation_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.policy_intake_ai_uiic_source_gst_reconciliation_audit FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.policy_intake_ai_uiic_source_gst_reconciliation_audit TO service_role;

-- BEFORE INSERT can amend ONLY the freshly constructed premium row, inside
-- the same canonical policy transaction, with a current source-verified PDF.
-- It never acts on a GCV from another insurer, other model or unverified OCR.
CREATE FUNCTION public.uiic_pb_tata_verified_source_gst_insert_v1()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public','pg_catalog'
AS $source$
DECLARE
 v_source record;
 v_source_count integer;
 v_policy record;
 v_amounts text[];
 v_od numeric;v_tp numeric;v_net numeric;v_gst numeric;v_gross numeric;
BEGIN
 SELECT p.id,p.policy_no_normalized,p.remarks,s.make,s.model,s.registration_number
 INTO v_policy FROM public.policies p
 JOIN public.policy_party_snapshots s ON s.policy_id=p.id
 WHERE p.id=NEW.policy_id;
 IF v_policy.id IS NULL
   OR v_policy.make<>'Tata'
   OR v_policy.model<>'SIGNA 2832.TK BSVI HD 16BOX'
   OR v_policy.registration_number !~ '^PB[0-9]{2}[A-Z]{1,3}[0-9]{3,4}$'
   OR position('independently validated commercial-motor PDF (united_india_gcv_punjab_split_gst_native_pdf)' in coalesce(v_policy.remarks,''))=0
 THEN RETURN NEW; END IF;
 SELECT count(*) INTO v_source_count
 FROM public.policy_intake_requests i
 JOIN public.policy_intake_ai_processing_queue q ON q.intake_id=i.id
 JOIN public.policy_intake_documents d ON d.id=q.document_id AND d.intake_id=i.id
 WHERE i.processing_lane='automation' AND i.policy_type='motor'
   AND i.status='in_review' AND i.final_policy_id IS NULL
   AND i.ocr_status='completed' AND i.assigned_to_profile_id IS NULL
   AND q.state IN ('verified','exception')
   AND q.exception_codes IN (ARRAY[]::text[],ARRAY['booking_review_required']::text[])
   AND q.parser_id='united_india_gcv_punjab_split_gst_native_pdf'
   AND q.checks_passed=18
   AND q.extraction_fingerprint ~ '^[a-f0-9]{64}$'
   AND d.is_current=true
   AND d.storage_bucket=i.storage_bucket AND d.storage_path=i.storage_path
   AND i.ocr_fields @> jsonb_build_array(
     jsonb_build_object('key','policy_number','value',v_policy.policy_no_normalized),
     jsonb_build_object('key','vehicle_make','value','Tata Motors'),
     jsonb_build_object('key','vehicle_model','value','SIGNA 2832.TK BSVI HD 16BOX'),
     jsonb_build_object('key','vehicle_registration_number','value',v_policy.registration_number),
     jsonb_build_object('key','policy_product','value','Goods Carrying Vehicle Package')
   );
 IF v_source_count=0 THEN RETURN NEW; END IF;
 IF v_source_count<>1 THEN RAISE EXCEPTION 'uiic_pb_tata_source_intake_ambiguous'; END IF;
 SELECT i.id AS intake_id,q.document_id,q.extraction_fingerprint
 INTO STRICT v_source
 FROM public.policy_intake_requests i
 JOIN public.policy_intake_ai_processing_queue q ON q.intake_id=i.id
 JOIN public.policy_intake_documents d ON d.id=q.document_id AND d.intake_id=i.id
 WHERE i.processing_lane='automation' AND i.policy_type='motor'
   AND i.status='in_review' AND i.final_policy_id IS NULL
   AND i.ocr_status='completed' AND i.assigned_to_profile_id IS NULL
   AND q.state IN ('verified','exception')
   AND q.exception_codes IN (ARRAY[]::text[],ARRAY['booking_review_required']::text[])
   AND q.parser_id='united_india_gcv_punjab_split_gst_native_pdf'
   AND q.checks_passed=18
   AND q.extraction_fingerprint ~ '^[a-f0-9]{64}$'
   AND d.is_current=true
   AND d.storage_bucket=i.storage_bucket AND d.storage_path=i.storage_path
   AND i.ocr_fields @> jsonb_build_array(
     jsonb_build_object('key','policy_number','value',v_policy.policy_no_normalized),
     jsonb_build_object('key','vehicle_make','value','Tata Motors'),
     jsonb_build_object('key','vehicle_model','value','SIGNA 2832.TK BSVI HD 16BOX'),
     jsonb_build_object('key','vehicle_registration_number','value',v_policy.registration_number),
     jsonb_build_object('key','policy_product','value','Goods Carrying Vehicle Package')
   );
 v_amounts:=regexp_match(coalesce(v_policy.remarks,''),
   'Printed OD ([0-9.]+), TP including liabilities ([0-9.]+), Net ([0-9.]+), GST ([0-9.]+), Gross ([0-9.]+)\.');
 IF v_amounts IS NULL OR cardinality(v_amounts)<>5
 THEN RAISE EXCEPTION 'uiic_pb_tata_certified_invoice_missing'; END IF;
 v_od:=v_amounts[1]::numeric;v_tp:=v_amounts[2]::numeric;
 v_net:=v_amounts[3]::numeric;v_gst:=v_amounts[4]::numeric;
 v_gross:=v_amounts[5]::numeric;
 IF v_od<>NEW.od_premium OR v_tp<>NEW.tp_premium+NEW.cpa_amount
    OR v_net<>NEW.net_premium OR v_gross<>v_net+v_gst
    OR v_gst<0 OR v_net<=0 OR v_gross<=0
    OR NEW.cpa_opted IS DISTINCT FROM (NEW.cpa_amount>0)
    OR EXISTS(SELECT 1 FROM public.policy_intake_ai_uiic_source_gst_reconciliation_audit
      WHERE policy_id=NEW.policy_id)
 THEN RAISE EXCEPTION 'uiic_pb_tata_certified_invoice_unreconciled'; END IF;
 IF NEW.gst_amount IS DISTINCT FROM v_gst OR NEW.gross_premium IS DISTINCT FROM v_gross THEN
   INSERT INTO public.policy_intake_ai_uiic_source_gst_reconciliation_audit
     (policy_id,intake_id,document_id,extraction_fingerprint,
       old_gst,old_gross,source_gst,source_gross,reason)
   VALUES(NEW.policy_id,v_source.intake_id,v_source.document_id,v_source.extraction_fingerprint,
       NEW.gst_amount,NEW.gross_premium,v_gst,v_gross,
       'uiic_pb_tata_verified_split_cgst_sgst_source_v1');
   NEW.gst_amount:=v_gst;NEW.gross_premium:=v_gross;
   NEW.gst_rule:='Verified insurer PDF: component-rounded CGST/SGST 9% Others, 2.5% Basic TP';
   NEW.calculation_overridden:=true;
   NEW.override_reason:='Source-verified original United India split-GST invoice; no generic GCV GST substitution';
 END IF;
 RETURN NEW;
END;
$source$;
REVOKE ALL ON FUNCTION public.uiic_pb_tata_verified_source_gst_insert_v1() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER uiic_pb_tata_verified_source_gst_before_insert
 BEFORE INSERT ON public.policy_premium_details
 FOR EACH ROW EXECUTE FUNCTION public.uiic_pb_tata_verified_source_gst_insert_v1();

-- Repair exactly the source-verified policy already booked before this guard.
-- The original register, old booking review and single original PDF remain
-- intact; change ONLY its wrong computed GST/gross, with immutable audit.
DO $repair$
DECLARE source_row record; changed integer;
BEGIN
 SELECT i.id AS intake_id,q.document_id,q.extraction_fingerprint,
   pd.policy_id,pd.gst_amount AS old_gst,pd.gross_premium AS old_gross
 INTO source_row
 FROM public.policy_intake_requests i
 JOIN public.policy_intake_ai_processing_queue q ON q.intake_id=i.id
 JOIN public.policy_intake_documents d ON d.id=q.document_id AND d.intake_id=i.id
 JOIN public.policies p ON p.id=i.final_policy_id
 JOIN public.policy_premium_details pd ON pd.policy_id=p.id
 JOIN public.policy_intake_ai_uiic_pb_tata_booking_recovery_attempts rec ON rec.intake_id=i.id
 JOIN public.policy_intake_ai_auto_booking_attempts original ON original.intake_id=i.id
 WHERE i.id='73eaf092-888f-4004-b964-5a3dacbc036d'::uuid
   AND i.intake_number='PIR-261205-0D9A8D' AND i.status='completed'
   AND i.final_policy_id='d83244ff-9cd0-4c7e-96ec-1a4d33e5c978'::uuid
   AND p.policy_no_normalized='2009003126P113722520'
   AND p.remarks LIKE '%independently validated commercial-motor PDF (united_india_gcv_punjab_split_gst_native_pdf)%'
   AND p.remarks LIKE '%Printed OD 18695, TP including liabilities 44375, Net 63070, GST 5640, Gross 68710.%'
   AND q.parser_id='united_india_gcv_punjab_split_gst_native_pdf' AND q.checks_passed=18
   AND q.extraction_fingerprint='f73ad041f7c5ff1c66b6763e55bcc4f068389156a7c61dd6df90bc3bd4f291a4'
   AND d.is_current=true AND d.storage_bucket=i.storage_bucket AND d.storage_path=i.storage_path
   AND rec.state='booked' AND rec.policy_id=p.id AND rec.failure_code IS NULL
   AND original.state='review_required' AND original.failure_code='source_pdf_review'
   AND pd.od_premium=18695 AND pd.tp_premium=44050
   AND pd.cpa_opted=true AND pd.cpa_amount=325
   AND pd.net_premium=63070 AND pd.gst_amount=5626.10
   AND pd.gross_premium=68696.10 AND pd.calculation_overridden=false
   AND (select count(*) from public.policy_documents x where x.source_intake_id=i.id and x.policy_id=p.id)=1
   AND (select count(*) from public.policies x where x.policy_no_normalized=p.policy_no_normalized)=1
 FOR UPDATE OF pd;
 IF source_row.intake_id IS NULL
 THEN RAISE EXCEPTION 'uiic_pb_tata_exact_source_gst_repair_refused'; END IF;
 INSERT INTO public.policy_intake_ai_uiic_source_gst_reconciliation_audit
   (policy_id,intake_id,document_id,extraction_fingerprint,old_gst,old_gross,
    source_gst,source_gross,reason)
 VALUES(source_row.policy_id,source_row.intake_id,source_row.document_id,
   source_row.extraction_fingerprint,source_row.old_gst,source_row.old_gross,
   5640,68710,'uiic_pb_tata_verified_split_cgst_sgst_source_v1');
 UPDATE public.policy_premium_details pd
 SET gst_amount=5640,gross_premium=68710,
     gst_rule='Verified insurer PDF: component-rounded CGST/SGST 9% Others, 2.5% Basic TP',
     calculation_overridden=true,
     override_reason='Source-verified original United India split-GST invoice; no generic GCV GST substitution',
     updated_at=now()
 WHERE pd.policy_id=source_row.policy_id AND pd.od_premium=18695
   AND pd.tp_premium=44050 AND pd.cpa_opted=true AND pd.cpa_amount=325
   AND pd.net_premium=63070 AND pd.gst_amount=5626.10 AND pd.gross_premium=68696.10
   AND pd.calculation_overridden=false;
 GET DIAGNOSTICS changed=ROW_COUNT;
 IF changed<>1 THEN RAISE EXCEPTION 'uiic_pb_tata_exact_source_gst_compare_and_swap_failed'; END IF;
END;
$repair$;
