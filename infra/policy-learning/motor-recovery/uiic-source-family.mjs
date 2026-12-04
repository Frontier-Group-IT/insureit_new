/**
 * United India Motor *source-layout* classifier (read-only).
 *
 * Must run on the native text of the ORIGINAL current PDF, never OCR guesses.
 * This does not issue approval, extract fields, or create a policy.
 *
 * Exact schedule signatures keep motorcycle TP, bundled private car,
 * and replacement endorsements out of the existing GCV parser.
 */
export function classifyUiicMotorSource(text){
  if(typeof text!=="string"||text.length<80||text.length>1_500_000)
    return {family:"unverified",reason:"source_unavailable"};
  const source=text.replace(/\u00a0/g," ").replace(/\r/g,"");
  const lead=source.slice(0,6000).replace(/\s+/g," ").toUpperCase();
  if(!lead.includes("UNITED INDIA INSURANCE COMPANY LIMITED"))
    return {family:"unverified",reason:"insurer_not_evidenced"};
  const endorsement=/\bENDORSEMENT SCHEDULE\b/.test(lead)
    &&/\b(?:REPLACEMENT OF VEHICLE|IMT\.\s*4\.\s*REPLACEMENT OF VEHICLE)\b/.test(lead);
  const gcv=/\bGCV PUBLIC CARRIER OTHER THAN 3 WHEELER\b/.test(lead);
  const motorcycle=/\bMOTORCYCLE\s*\/\s*SCOOTER\s*-\s*LIABILITY ONLY\b/.test(lead);
  const bundledPrivate=/\bPRIVATE CAR\s*-\s*1 YEAR OWN DAMAGE COVER BUNDLED WITH 3 YEARS LIABILITY COVER\b/.test(lead);
  const distinct=[gcv,motorcycle,bundledPrivate].filter(Boolean).length;
  if(distinct>1 && !endorsement)
    return {family:"unverified",reason:"conflicting_product_headers"};
  if(endorsement){
    if(!gcv||!/\bCERTIFICATE OF INSURANCE\b/.test(source))
      return {family:"unverified",reason:"endorsement_current_certificate_unverified"};
    return {family:"gcv_replacement_endorsement",reason:"vehicle_replacement_requires_canonical_review"};
  }
  if(motorcycle)return {family:"motorcycle_liability",reason:"separate_product_parser_required"};
  if(bundledPrivate)return {family:"private_car_bundled",reason:"separate_product_parser_required"};
  if(gcv)return {family:"gcv",reason:"source_product_evidenced"};
  return {family:"unverified",reason:"product_layout_not_recognized"};
}
