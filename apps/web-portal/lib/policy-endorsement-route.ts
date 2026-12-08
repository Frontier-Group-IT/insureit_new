/** Single route for Duplicate, ownership conflict and Edit Policy entry points. */
export function policyEndorsementHref(policyId:string,intakeId:string){
 return `/policies/${encodeURIComponent(policyId)}/edit?endorsement_intake=${encodeURIComponent(intakeId)}`;
}
export function chooseEndorsementEditor(line:string,intakeType:string,explicitConversion=false,allowSameLine=true):"motor"|"conversion"|"same-line"{
 if(line==="Motor")return "motor";
 if(line==="Non Motor")return explicitConversion||!allowSameLine||intakeType!=="non_motor"?"conversion":"same-line";
 return "same-line";
}

/** Direct Edit Policy entry; no intake is created or required. */
export function directPolicyEndorsementHref(policyId:string){return `/policies/${encodeURIComponent(policyId)}/edit?endorsement_direct=1`;}
