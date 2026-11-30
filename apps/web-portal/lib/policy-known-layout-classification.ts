/** Exact native-PDF product family recognition for intake diagnostics.
 * Unlike an insurer-only dispatch, a two-wheeler Package must never enter the
 * Oriental Goods Carrier parser. Never infer a policy from the lead source.
 */
export type PolicyLayoutDiagnostic =
  | "n8n_layout_untrained_liberty_two_wheeler_tp"
  | "n8n_layout_untrained_oriental_two_wheeler_package"
  | "n8n_layout_untrained_oriental_misc_class_d_package"
  | "n8n_layout_untrained_oriental_bharat_sookshma_udyam_suraksha";
export function classifyKnownUntrainedPolicyLayout(text:string):PolicyLayoutDiagnostic|null{
 const head=text.slice(0,16000).replace(/\s+/g," ").toUpperCase();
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
