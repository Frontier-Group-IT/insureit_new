// Indian legacy HP registration printed as "HP-86-6153" (no series).
// This is not a general relaxation of registered-vehicle identity validation.
// Only the trained HDFC two-wheeler TP source with explicit original-PDF
// registration evidence and 18 passing checks can admit this shape.
export function isVerifiedHdfcHpNoSeriesRegistration(parserId,plate,fields,checks){
  if(parserId!=="hdfc_ergo_two_wheeler_tp_native_pdf"
    ||typeof plate!=="string"||!/^HP\d{6}$/.test(plate)
    ||!Array.isArray(fields)||!checks||typeof checks!=="object"
    ||Object.keys(checks).length!==18
    ||Object.values(checks).some(v=>v!==true))return false;
  const evidence=(key,value,source)=>{
    const rows=fields.filter(f=>f&&typeof f==="object"&&f.key===key);
    return rows.length===1&&rows[0].value===value&&rows[0].evidence===source;
  };
  const originalReg=fields.find(f=>f?.key==="vehicle_registration_number");
  return evidence("vehicle_registration_number",plate,"Native PDF: Registration No.")
    &&evidence("vehicle_registration_status","registered","Native PDF: Registration No.")
    &&evidence("vehicle_rto_state","Himachal Pradesh","Printed HP state plate prefix")
    &&fields.filter(f=>f?.key==="vehicle_rto_name").length===1
    &&fields.some(f=>f?.key==="vehicle_rto_name"
      &&typeof f.value==="string"&&f.value.trim().length>=3
      &&f.evidence==="Native PDF: RTO source schedule")
    &&originalReg?.confidence===null;
}
