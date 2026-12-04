/**
 * Agent A standalone proposal: exact-source IFFCO geography handoff guard.
 *
 * An absent source-labelled RTO-city field is not proof of a city and does
 * not require an invented provenance remark. The upstream IFFCO eligibility
 * assessor deliberately permits optional RTO geography; the downstream
 * canonical Motor transaction remains authoritative.
 *
 * This module is deliberately NOT wired into shared handoff-actions.ts.
 * Coordinator integration is required after review.
 */
const PROVISIONAL = "IFFCO_PROVISIONAL_RTO_FROM_INSURED_ADDRESS:";
const REGISTERED = "IFFCO_REGISTERED_RTO_FROM_PLATE:";

export function verifyIffcoRtoHandoff({fields,draft}) {
  const fail = (reason) => ({ok:false,reason});
  if(!Array.isArray(fields)||!draft||typeof draft!=="object")
    return fail("invalid_iffco_rto_arguments");
  const values = (key) => fields.filter(f=>f && f.key===key);
  const registration = values("vehicle_registration_status");
  if(registration.length!==1 || !["registration_pending","registered"].includes(registration[0].value))
    return fail("iffco_registration_status_unverified");
  const pending = registration[0].value==="registration_pending";
  const rto=values("vehicle_rto_name");
  if(rto.length>1) return fail("iffco_rto_field_ambiguous");
  const remarks=String(draft.remarks??"");
  const city=String(draft.rtoName??"").trim();
  const provisionalNote=remarks.includes(PROVISIONAL);
  const registeredNote=remarks.includes(REGISTERED);
  if(provisionalNote&&registeredNote) return fail("iffco_rto_mixed_provenance");

  if(rto.length===0){
    // No PDF-sourced authority/city: never manufacture provenance or a city.
    if(provisionalNote||registeredNote) return fail("iffco_rto_note_without_source");
    // The city cannot be sourced for a registered vehicle either: a plate
    // alone does not authorize deriving a city without the separately
    // source-labelled IFFCO MP RTO evidence.
    if(city) return fail("iffco_rto_city_without_source");
    return {ok:true,reason:""};
  }
  const value=String(rto[0].value??"").trim();
  const evidence=String(rto[0].evidence??"");
  if(!/^[A-Za-z][A-Za-z -]{2,45}$/.test(value)||city!==value)
    return fail("iffco_rto_city_mismatch");
  if(pending){
    if(!evidence.startsWith("IFFCO policyholder address city only;")||!provisionalNote||registeredNote)
      return fail("iffco_provisional_rto_provenance_missing");
    if(!remarks.includes(PROVISIONAL+" "+value+","))
      return fail("iffco_provisional_note_mismatch");
  }else{
    const plate=values("vehicle_registration_number");
    if(plate.length!==1) return fail("iffco_registered_plate_missing");
    const normalized=(v)=>String(v??"").toUpperCase().replace(/[ -]/g,"");
    if(!evidence.startsWith("Registered plate ")||!evidence.includes(" (MP RTO registry);")
      ||!registeredNote||provisionalNote)
      return fail("iffco_registered_rto_provenance_missing");
    const sourcePlate=evidence.match(/^Registered plate (\S+)\s/);
    if(!sourcePlate||normalized(sourcePlate[1])!==normalized(plate[0].value)
      ||!remarks.includes(REGISTERED+" "+evidence))
      return fail("iffco_registered_plate_mismatch");
  }
  return {ok:true,reason:""};
}
