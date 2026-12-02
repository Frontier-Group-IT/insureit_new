/**
 * Insurer-independent certified vehicle model/fuel evidence registry.
 * No manufacturer-wide default. Require exact model + cc + production-year
 * generation, because model variants and powertrains change over time.
 */
const NAME=/^[a-zA-Z][a-zA-Z0-9 .()+/-]{1,90}$/;
const clean=v=>typeof v==="string" && NAME.test(v.trim()) ? v.trim().replace(/\s+/g," ").toUpperCase() : null;
const FUEL=new Set(["PETROL","DIESEL","CNG","LPG","ELECTRIC"]);
const validYear=y=>Number.isSafeInteger(y)&&y>=1990&&y<=2100;
const validCc=v=>/^[1-9]\d{2,4}$/.test(String(v));

export function proposeModelFuelFamily({make,model,capacityCc,fuel,yearFrom,yearTo}) {
  const m=clean(make), n=clean(model), f=typeof fuel==="string"?fuel.toUpperCase():null;
  if(!m || !n || !validCc(capacityCc) || !FUEL.has(f) ||
      !validYear(yearFrom) || !validYear(yearTo) || yearFrom>yearTo)
    throw new Error("invalid_model_fuel_candidate");
  return Object.freeze({
    status:"candidate",make:m,model:n,capacityCc:String(capacityCc),
    yearFrom,yearTo,fuel:f,bookingAuthority:false
  });
}

export function resolveModelFuelEvidence(input,registry) {
  const m=clean(input?.make), n=clean(input?.model);
  const year=Number(input?.manufactureYear);
  if(!m || !n || !validCc(input?.capacityCc) || !validYear(year))
    return {status:"review",reason:"invalid_model_evidence"};
  const matches=(registry??[]).filter(rule=>rule?.status==="approved"
    &&rule.make===m&&rule.model===n&&rule.capacityCc===String(input.capacityCc)
    &&validYear(rule.yearFrom)&&validYear(rule.yearTo)
    &&year>=rule.yearFrom&&year<=rule.yearTo
    &&FUEL.has(rule.fuel)&&Number.isSafeInteger(rule.version)
    &&rule.version>0&&rule.approval?.independentManufacturerEvidence===true
    &&Array.isArray(rule.approval.regressionCases)
    &&rule.approval.regressionCases.length>=2);
  if(!matches.length)return {status:"review",reason:"uncertified_model_family"};
  if(new Set(matches.map(r=>r.fuel)).size!==1)
    return {status:"review",reason:"conflicting_certified_model_fuels"};
  const best=matches.sort((a,b)=>b.version-a.version)[0];
  const printed=typeof input.printedFuel==="string"?input.printedFuel.trim().toUpperCase():"";
  if(printed && printed!==best.fuel)
    return {status:"review",reason:"printed_fuel_conflicts_with_model_family"};
  return {
    status:"model_family_certified",fuel:best.fuel,version:best.version,
    evidence:"independent_manufacturer_model_capacity_and_year",bookingAuthority:false
  };
}
