/** Exact native-PDF product family recognition for intake diagnostics.
 * Unlike an insurer-only dispatch, a two-wheeler Package must never enter the
 * Oriental Goods Carrier parser. Never infer a policy from the lead source.
 */
export type PolicyLayoutDiagnostic =
  | "n8n_layout_untrained_liberty_two_wheeler_tp"
  | "n8n_layout_untrained_oriental_two_wheeler_package"
  | "n8n_layout_untrained_oriental_misc_class_d_package"
  | "n8n_layout_untrained_sompo_private_car_package"
  | "n8n_layout_untrained_oriental_bharat_sookshma_udyam_suraksha"
  | "n8n_layout_untrained_uiic_motorcycle_liability"
  | "n8n_layout_untrained_uiic_private_car_bundled"
  | "n8n_layout_untrained_uiic_misc_special_package"
  | "held_uiic_replacement_endorsement_requires_review"
  | "held_uiic_endorsement_requires_review"
  | "held_iffco_commercial_vehicle_endorsement_requires_review";
export function classifyKnownUntrainedPolicyLayout(text:string):PolicyLayoutDiagnostic|null{
 const head=text.slice(0,16000).replace(/\s+/g," ").toUpperCase();
 // SOMPO is the CURRENT insurer on its own issued private-car package PDF.
 // Other insurers (e.g. SBI General) may appear later as prior-policy history,
 // and must not override the issuing company. Preserve the original PDF and
 // hold only this untrained product layout, never route it to ICICI 3005.
 if(/\bSOMPO GENERAL INSURANCE COMPANY LIMITED\s+CERTIFICATE OF INSURANCE CUM POLICY SCHEDULE\b/.test(head.slice(0,5500))
    &&/\bPRODUCT NAME\s*:\s*MOTOR\s*-\s*PRIVATE CAR PACKAGE POLICY\b/.test(head.slice(0,5500)))
    return "n8n_layout_untrained_sompo_private_car_package";
 // The short IFFCO Tokio endorsement is an amendment to an existing
 // commercial vehicle policy, not a complete fresh policy/certificate.
 // Do not route its invoice to the ordinary IFFCO CV full-policy parser.
 if(/\bIFFCO\s*-\s*TOKIO GENERAL INSURANCE CO\.?\s*LTD\b/.test(head.slice(0,3000))
   &&/\bENDORSEMENT COMMERCIAL VEHICLE PACKAGE POLICY\b/.test(head.slice(0,3500))
   &&/\bPOLICY SCHEDULE CUM TAX INVOICE\b/.test(head.slice(0,5000)))
   return "held_iffco_commercial_vehicle_endorsement_requires_review";
 // Exact United India product-family evidence in ORIGINAL native PDF.
 // GCV endorsements are NOT fresh policies: stop before generic GCV finance
 // parsing and keep canonical vehicle-replacement review mandatory.
 if(/\bUNITED INDIA INSURANCE COMPANY LIMITED\b/.test(head.slice(0,6500))) {
   if(/\bENDORSEMENT SCHEDULE\b/.test(head.slice(0,4000))
      &&/\bREPLACEMENT OF VEHICLE\b/.test(head.slice(0,6000))
      &&/\bGCV PUBLIC CARRIER OTHER THAN 3 WHEELER\b/.test(head))
     return "held_uiic_replacement_endorsement_requires_review";
   // Any original United India ENDORSEMENT SCHEDULE is an AMENDMENT, even
   // when the PDF appends a full certificate and premium pages behind it.
   // Do not run the GCV fresh-policy parser or reissue a second policy.
   // Require issuer + endorsement title at the actual document start,
   // numbered endorsement and independently printed effective-date label.
   // Native PDF extraction can reorder the issuer, title and endorsement
   // heading within the same first-page block. Require all first-page
   // endorsement proofs and never classify a certificate that PRECEDES
   // a later appended endorsement as an amendment to be newly booked.
   const currentUiic=head.slice(0,3500);
   const uiicIssuerAt=currentUiic.indexOf("UNITED INDIA INSURANCE COMPANY LIMITED");
   const endorsementAt=currentUiic.indexOf("ENDORSEMENT SCHEDULE");
   const certificateAt=currentUiic.indexOf("CERTIFICATE OF INSURANCE");
   if(uiicIssuerAt>=0 && uiicIssuerAt<190
      &&endorsementAt>=0&&endorsementAt<1500
      &&(uiicIssuerAt<endorsementAt||(endorsementAt<120&&uiicIssuerAt-endorsementAt<110))
      &&(certificateAt<0||endorsementAt<certificateAt)
      &&/\bENDORSEMENT NO\.\s*[1-9]\d{0,5}\b/.test(currentUiic)
      &&/\bENDORSEMENT EFFECTIVE\s+DATE\b/.test(currentUiic)
      &&/\bENDORSEMENT TYPE\b/.test(currentUiic))
     return "held_uiic_endorsement_requires_review";
   // Original UIIC Miscellaneous/Special Vehicles Package is NOT a GCV
   // policy even though both are Motor Package. Keep its product family
   // untrained until a dedicated source-certified OD/TP/CPA and vehicle
   // mapping contract exists; never reuse the GCV booking path.
   if(/^UNITED INDIA INSURANCE COMPANY LIMITED\s+CERTIFICATE OF INSURANCE\b/.test(head.slice(0,450))
      &&/\bMISCELLANEOUS AND SPECIAL TYPE OF VEHICLES\s*-\s*PACKAGE POLICY\b/.test(head.slice(0,1700))
      &&/\bFORM 51 OF CENTRAL MOTOR VEHICLE RULES 1989\b/.test(head.slice(0,1700)))
     return "n8n_layout_untrained_uiic_misc_special_package";
   if(/\bMOTORCYCLE\s*\/\s*SCOOTER\s*-\s*LIABILITY ONLY\b/.test(head.slice(0,4500)))
     return "n8n_layout_untrained_uiic_motorcycle_liability";
   if(/\bPRIVATE CAR\s*-\s*1 YEAR OWN DAMAGE COVER BUNDLED WITH 3 YEARS LIABILITY COVER\b/.test(head.slice(0,4500)))
     return "n8n_layout_untrained_uiic_private_car_bundled";
 }
 if(/\bLIBERTY GENERAL INSURANCE LIMITED\b/.test(head)
  &&/\bTWO WHEELER LIABILITY ONLY POLICY\s*\(\s*1 YEAR TP ONLY\s*\)/.test(head)
  &&/INSURED MOTOR VEHICLE DETAILS AND PREMIUM COMPUTATION/.test(head))
   return "n8n_layout_untrained_liberty_two_wheeler_tp";
 // The Oriental Miscellaneous Class D product is NOT GCCV or private-car SAOD.
 // The source PDF spells it MISCELANEOUS; tolerate corrected insurer spelling
 // but retain issuer + exact product heading + schedule proof.
 if(/THE ORIENTAL INSURANCE COMPANY LIMITED/.test(head)
   &&/MISC(?:ELANEOUS|ELLANEOUS) CLASS D VEHICLES PACKAGE POLICY\s*-\s*ZONE [A-C]/.test(head)
   &&/MOTOR INSURANCE CERTIFICATE CUM POLICY SCHEDULE/.test(head))
   return "n8n_layout_untrained_oriental_misc_class_d_package";
 // Non-motor property schedule: must NEVER inherit motor premium or vehicle checks.
 if(/THE ORIENTAL INSURANCE COMPANY LIMITED/.test(head)
   &&/ORIENTAL BHARAT SOOKSHMA UDYAM SURAKSHA POLICY(?:\s+POLICY)?\s+SCHEDULE/.test(head)
   &&/RISK DETAILS/.test(head)
   &&/LOCATION OF THE RISK/.test(head))
   return "n8n_layout_untrained_oriental_bharat_sookshma_udyam_suraksha";
 if(/THE ORIENTAL INSURANCE COMPANY LIMITED/.test(head)
   &&/MOTORISED-TWO WHEELERS PACKAGE POLICY\s*-\s*ZONE [A-C]/.test(head)
   &&/MOTOR INSURANCE CERTIFICATE CUM POLICY SCHEDULE/.test(head))
   return "n8n_layout_untrained_oriental_two_wheeler_package";
 return null;
}
