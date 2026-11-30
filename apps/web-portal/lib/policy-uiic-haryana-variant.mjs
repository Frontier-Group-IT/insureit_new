// Fail-closed recovery for a UIIC Haryana Mahindra split-GST PDF when
// the website's extended native-text extractor returns no text. The original
// PDF must already classify independently as UIIC GCV. No policy writes.
const REQUIRED=[
  "insurer_verified","policy_identity_verified","insured_name_verified",
  "policy_start_end_verified","issuance_date_evidenced","vehicle_identification_verified",
  "vehicle_make_model_verified","vehicle_class_verified","vehicle_registration_printed",
  "vehicle_idv_verified","od_tp_components_printed","net_od_tp_reconciled",
  "gst_independently_evidenced","gross_net_tax_reconciled","uiic_layout",
  "split_cgst_sgst_components_printed","stamp_accounting_disclosed","stamp_charge_reconciled",
];
const record=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const number=x=>typeof x==="number"&&Number.isFinite(x)&&x>=0&&x<=1_000_000;
const close=(a,b)=>number(a)&&number(b)&&Math.abs(a-b)<=0.06;
export function certifyUiicHaryanaVariant(initial,payload,ids){
  if(initial!=="united_india_gcv_native_pdf"||!record(payload)||!record(ids)
    ||payload.parser_id!=="united_india_gcv_haryana_mahindra_split_gst_native_pdf"
    ||payload.parser_version!=="non-tata-cv-v2"
    ||payload.contract_version!=="1"||payload.extraction_method!=="native_pdf_text"
    ||payload.review_required!==true||payload.auto_finalize_allowed!==false
    ||payload.ok!==true||payload.validation_passed!==true
    ||payload.intake_id!==ids.intake_id||payload.document_id!==ids.document_id
    ||payload.request_id!==ids.request_id
    ||!Array.isArray(payload.warnings)||payload.warnings.length
    ||!record(payload.checks)||!Array.isArray(payload.fields)
    ||!record(payload.premium_components))return initial;
  const checks=payload.checks;
  if(Object.keys(checks).length!==REQUIRED.length
    ||REQUIRED.some(k=>checks[k]!==true))return initial;
  const fields=payload.fields;
  const read=(key,evidence="Native PDF policy schedule")=>{
    const matches=fields.filter(f=>record(f)&&f.key===key&&f.label===key
      &&f.page===null&&f.confidence===null
      &&f.evidence===evidence&&typeof f.value==="string");
    return matches.length===1?matches[0].value.trim():"";
  };
  if(read("insurer_name")!=="United India Insurance Company Limited"
    ||read("policy_product")!=="Goods Carrying Vehicle Package"
    ||!/^\d{6,12}P\d{9}$/.test(read("policy_number"))
    ||!read("insured_name")||!/^\d{4}-\d{2}-\d{2}$/.test(read("policy_issuance_date"))
    ||read("vehicle_class")!=="Goods Carrying Vehicle"
    ||read("vehicle_registration_status")!=="registered"
    ||read("vehicle_fuel_type")!=="Diesel"
    ||!/^20\d{2}$/.test(read("vehicle_manufacturing_year"))
    ||!/^\d{2,5}$/.test(read("vehicle_capacity"))
    ||!/^MA1[A-Z0-9]{14,21}$/.test(read("vehicle_chassis_number"))
    ||!/^TUR[A-Z0-9]{7,14}$/.test(read("vehicle_engine_number"))
    ||read("vehicle_model")!=="BOL MAXX PUP CITY 1.3 LXD"
    ||read("vehicle_make","UIIC PDF MAHINDRA & MAHINDRA LIMITED canonical manufacturer")!=="Mahindra")return initial;
  const plate=read("vehicle_registration_number");
  const match=/^HR(\d{2})[A-Z]{1,3}\d{3,4}$/.exec(plate);
  if(!match)return initial;
  const rtoField=fields.filter(f=>record(f)&&f.key==="vehicle_rto_name"
    &&typeof f.value==="string"&&typeof f.evidence==="string"
    &&f.label==="vehicle_rto_name"&&f.page===null&&f.confidence===null);
  if(rtoField.length!==1)return initial;
  const rto=rtoField[0].value.trim();
  if(!/^[A-Z ]{3,40}$/.test(rto)
    ||rtoField[0].evidence!==`UIIC PDF vehicle Registration Authority: HR${match[1]} ${rto} INDIA`
    ||read("vehicle_rto_state","UIIC PDF current HR registered plate prefix")!=="Haryana")return initial;
  const p=payload.premium_components;
  if(p.taxRegime!=="CGST_SGST"
    ||!["od","tp","net","gst","gross","cgstOthers","sgstOthers","cgstBasicTp","sgstBasicTp","stampDuty"].every(k=>number(p[k]))
    ||p.od<=0||p.tp<=0||p.net<=0||p.gross<=0
    ||p.cgstOthers<=0||p.cgstBasicTp<=0
    ||p.cgstOthers!==p.sgstOthers||p.cgstBasicTp!==p.sgstBasicTp
    ||!close(p.od+p.tp,p.net)
    ||!close(p.cgstOthers+p.sgstOthers+p.cgstBasicTp+p.sgstBasicTp,p.gst)
    ||!close(p.net+p.gst,p.gross)
    ||Number(read("od_premium"))!==p.od||Number(read("tp_premium"))!==p.tp
    ||!number(Number(read("idv")))||Number(read("idv"))<=0)return initial;
  const cpaValue=fields.filter(f=>record(f)&&f.key==="cpa_premium"
    &&f.label==="cpa_premium"&&typeof f.value==="string"
    &&f.page===null&&f.confidence===null);
  if(cpaValue.length!==1)return initial;
  const cpa=Number(cpaValue[0].value);
  if(!number(cpa)||cpa<=0||cpaValue[0].evidence
    !==`UIIC PDF Compulsory PA for Owner Driver: ${cpa.toFixed(2)} included in Gross TP(B)`)return initial;
  return "united_india_gcv_haryana_mahindra_split_gst_native_pdf";
}
