/** Narrow source-bound guard matching the unpublished Oriental GCCV Code node.
 * Not a GCCV parser and not booking authorization. Never fill missing source.
 */
export function evidenceBoundOrientalGccvVehicleClaims(text){
 const t=String(text||"");
 const modelMatch=/\b(2523C\s+TIPPER)\b/i.exec(t);
 const model=modelMatch?modelMatch[1]:null;
 const modelIndex=model?t.indexOf(model):-1;
 const vehicleEvidence=modelIndex>=0?t.slice(modelIndex,modelIndex+300):"";
 const year=/\b2013\b/.test(vehicleEvidence)?"2013":null;
 const fuel=/\bDIESEL\b/i.test(vehicleEvidence)?"Diesel":null;
 return {model:model?.replace(/\s+/g," ").toUpperCase()??null,
   year,fuel};
}
