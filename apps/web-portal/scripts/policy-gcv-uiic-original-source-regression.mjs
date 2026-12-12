import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {assessSourceBoundUiicGcvSchedule} from "../lib/policy-gcv-gvw-source-evidence.mjs";

// Source-only anonymized layout fixture, not a real user's PDF.
const vehicleFields=[
  {key:"vehicle_class",value:"Goods Carrying Vehicle"},
  {key:"vehicle_manufacturing_year",value:"2026"},
  {key:"policy_number",value:"1234567890P000000001"},
  {key:"vehicle_chassis_number",value:"MAT00000000000001"},
  {key:"vehicle_capacity",value:"6702",evidence:"Native PDF vehicle schedule"},
];
const schedule=[
  "UNITED INDIA INSURANCE COMPANY LIMITED",
  "GCV PUBLIC CARRIER OTHER THAN 3 WHEELER PACKAGE POLICY",
  "Policy No.: 1234567890P000000001",
  "Particulars of Vehicle Insured",
  "Registration No Engine No Chassis No Make/Model",
  "NEW No ENGSYNTHETIC000123 MAT00000000000001 TATA MOTORS LTD / SIGNA 3532",
  "Type of Body / Fuel HP / Cubic Capacity GVW Seats Carrier",
  "Fully Built / Diesel 6702 35000 2 Public",
  "Insured's Declared Value 5668043",
].join("\n");
const valid={
  parserId:"united_india_gcv_native_pdf",checksPassed:18,
  warnings:[],fields:vehicleFields,pages:[schedule],
};
const accepted=assessSourceBoundUiicGcvSchedule(valid);
assert.equal(accepted.status,"certified",JSON.stringify(accepted));
assert.equal(accepted.gvwKg,35000);
assert.equal(accepted.engineCc,6702);
/** Anonymized line wrapping copied from a successful 18/18 United India
 * GCV schedule: OPEN BODY / Diesel / 2026 6702 / 35000. IDs are synthetic.
 * The current insurer parser deliberately returns CC=6702.
 */
const wrapped=schedule.replace(
 "Type of Body / Fuel HP / Cubic Capacity GVW Seats Carrier",
 "Type of Body / Fuel HP/Cubic\nCapacity\nGVW Vehicle Trailer",
).replace(
 "Fully Built / Diesel 6702 35000 2 Public",
 "OPEN\nBODY /\nDiesel\n2026 6702\n35000",
);
const openBody=assessSourceBoundUiicGcvSchedule({...valid,pages:[wrapped]});
assert.equal(openBody.status,"certified",JSON.stringify(openBody));
assert.equal(openBody.gvwKg,35000,"Use the SECOND numeric vehicle column as kg GVW");
assert.equal(openBody.engineCc,6702,"Keep first numeric column as engine CC");

function rejected(candidate,reason){
  const result=assessSourceBoundUiicGcvSchedule(candidate);
  assert.equal(result.status,"review",JSON.stringify(result));
  if(reason)assert.equal(result.reason,reason);
}
const replace=(from,to)=>schedule.replace(from,to);
rejected({...valid,parserId:"united_india_gcv_punjab_split_gst_native_pdf"},"uiic_schedule_parser_not_certified");
rejected({...valid,checksPassed:17},"uiic_schedule_extraction_unverified");
rejected({...valid,warnings:["unverified"]},"uiic_schedule_extraction_unverified");
rejected({...valid,fields:vehicleFields.map(f=>f.key==="vehicle_class"?{...f,value:"PCP"}:f)},"uiic_schedule_class_unverified");
rejected({...valid,fields:vehicleFields.filter(f=>f.key!=="policy_number")},"uiic_schedule_source_identity_missing_or_duplicate");
rejected({...valid,fields:[...vehicleFields,vehicleFields[3]]},"uiic_schedule_source_identity_missing_or_duplicate");
rejected({...valid,pages:[replace("UNITED INDIA","GENERAL INDIA")]},"uiic_schedule_insurer_source_mismatch");
rejected({...valid,pages:[replace("1234567890P000000001","1234567890P000000002")]},"uiic_schedule_policy_source_mismatch");
rejected({...valid,pages:[replace("MAT00000000000001","MAT00000000000002")]},"uiic_schedule_chassis_source_mismatch");
rejected({...valid,pages:[replace("GVW Seats","Weight Seats")]},"uiic_schedule_column_headings_unverified");
rejected({...valid,pages:[replace("HP / Cubic Capacity","Engine CC")]},"uiic_schedule_column_headings_unverified");
rejected({...valid,pages:[replace("6702 35000","6703 35000")]},"uiic_schedule_cc_gvw_value_conflict");
rejected({...valid,pages:[wrapped.replace("2026 6702","2026 6703")]},"uiic_schedule_cc_gvw_value_conflict");
rejected({...valid,fields:vehicleFields.filter(f=>f.key!=="vehicle_manufacturing_year"),pages:[wrapped]},
  "uiic_schedule_year_source_mismatch");
rejected({...valid,fields:vehicleFields.map(f=>f.key==="vehicle_manufacturing_year"?{...f,value:"2025"}:f),pages:[wrapped]},
  "uiic_schedule_year_source_mismatch");

rejected({...valid,pages:[wrapped.replace("2026 6702","6702")]},"uiic_schedule_cc_gvw_row_ambiguous");
rejected({...valid,pages:[wrapped.replace("35000","999999")]},"uiic_schedule_cc_gvw_value_conflict");
rejected({...valid,pages:[wrapped.replace("35000","6702")]},"uiic_schedule_cc_gvw_value_conflict");
rejected({...valid,pages:[wrapped.replace("Insured\'s Declared Value",
 "Fully Built / Diesel 6702 40000 2 Public\\nInsured\'s Declared Value")]},"uiic_schedule_cc_gvw_row_ambiguous");

rejected({...valid,pages:[replace("6702 35000","6702 6702")]},"uiic_schedule_cc_gvw_value_conflict");
rejected({...valid,pages:[replace("35000 2 Public",
 "35000 2 Public\nFully Built / Diesel 6702 40000 2 Public")]},"uiic_schedule_cc_gvw_row_ambiguous");
rejected({...valid,pages:[schedule+"\nParticulars of Vehicle Insured"]},"uiic_schedule_vehicle_table_ambiguous");
rejected({...valid,fields:vehicleFields.map(f=>f.key==="vehicle_capacity"?{...f,value:"35000"}:f)},"uiic_schedule_vehicle_identity_invalid");
rejected({...valid,pages:[]},"uiic_schedule_pdf_text_unavailable");
rejected({...valid,pages:[""]},"uiic_schedule_insurer_source_mismatch");

// The source reader is server-only, bounded, single-source and non-mutating.
const server=readFileSync(new URL("../lib/policy-gcv-gvw-original-pdf-server.ts",import.meta.url),"utf8");
for(const part of [
  "createCurrentIntakePdfSignedSource(", "input.currentDocumentId",
  "extractNativePdfTextPages(", "maxTextPages:MAX_NATIVE_PAGES",
  'redirect:"error"', "assessSourceBoundUiicGcvSchedule(",
  "uiic_original_pdf_size_exceeded","uiic_original_pdf_signature_invalid",
]) assert.ok(server.includes(part),"Missing original PDF safety: "+part);
for(const forbidden of [".from(\"policies\").update", ".from(\"vehicles\").update",
  ".from(\"policy_party_snapshots\").update", "upsert("]) {
  assert.ok(!server.includes(forbidden),"Original PDF verifier must be read-only");
}
const conversion=readFileSync(new URL("../app/development/ai-policy-onboarding/actions.ts",import.meta.url),"utf8");
for(const required of [
 'gcvGvwMode==="enforce"&&isGcvVehicleClass(pdfField("vehicle_class"))',
 'extracted.preview.parserId==="united_india_gcv_native_pdf"',
 'currentDocumentId:queued.document_id',
 "assessCurrentOriginalUiicGcvSchedule(",
 "payload.vehicle.capacity=verifiedGvw",
 "payload.vehicle.grossWeight=verifiedGvw",
 "await onboardPolicy(payload)",
])assert.ok(conversion.includes(required),"Missing source-bound booking gate: "+required);
assert.ok(!/assessCurrentOriginalUiicGcvSchedule\(\{[\s\S]{0,150}policyNo:/.test(conversion),
  "Do not accept untrusted policy numbers as signed-source locations.");
assert.ok(!conversion.includes('gcvGvwMode!=="off"&&isGcvVehicleClass(pdfField("vehicle_class"))'),
  "Shadow must not download a second original PDF or increase auto-booking latency");
console.log("GCV United India original PDF source adapter: identity, GVW headings, CC/weight, existing controls PASS");
