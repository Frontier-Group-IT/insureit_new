import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import test from "node:test";

// Synthetic United India GCV IGST/CPA-waived fixture: no real customer, VIN, engine or policy data.
const source = `UNITED INDIA INSURANCE COMPANY LIMITED
GCV PUBLIC CARRIER OTHER THAN 3 WHEELER
VEHICLE NO. : NEW
Policy No. 12345678P123456789
Certificate Number 12345678P123456789
Name of the Insured
MR TEST CUSTOMER
Address of the Insured
From 00:00 Hrs of 26/11/2026
To Midnight of 25/11/2027
Date of Issue 25/11/2026
Particulars of Vehicle Insured
NEW No
9TESTENGINE123456
MATTESTCHASSIS123456
Tata Motors / TEST MODEL Closed / Diesel 2021 1200
Registration Authority
PALWAL INDIA
Insured's Declared Value 500000
Gross OD(A) 1000.00
Gross TP(B) 1000.00
Gross OD & TP: (A) + (B) 2000.00
IGST-Others(18%): 180.00
IGST-Basic TP(5%): 50.00
Total (Rounded Off): 2230.00
Stamp Duty: 0.50
B. Basic - T P 1000.00
Compulsory Personal Accident (CPA) cover is removed`;

const here = path.dirname(fileURLToPath(import.meta.url));
const script = readFileSync(path.resolve(here, "../../../infra/n8n-local/parser-fixtures/united-india-gcv-code-node.js"), "utf8");
const evaluate = new Function("$input", "$", script);

function parse(pdfText, routedText = "STALE ROUTED TEXT") {
  const incoming = { all: () => [{ json: { text: routedText } }] };
  const lookup = name => {
    if (name === "Read Policy PDF Text") return { first: () => ({ json: {text:pdfText} }) };
    if (name === "Validate Policy Intake Request") return { first: () => ({json:{}}) };
    throw Error("Unexpected n8n node reference: "+name);
  };
  return evaluate(incoming,lookup)[0].json;
}
test("passes complete UIIC GCV IGST + zero CPA only from original extracted PDF", () => {
  const x = parse(source);
  assert.equal(x.parser_id,"united_india_gcv_native_pdf");
  assert.equal(x.ok,true);
  assert.equal(x.auto_finalize_allowed,false);
  assert.equal(Object.keys(x.checks).length,18);
  assert.ok(Object.values(x.checks).every(Boolean));
  assert.equal(x.fields.find(f=>f.key==="cpa_premium")?.value,"0");
  assert.equal(x.premium_components.gst,230);
  assert.equal(x.premium_components.gross,2230);
});

test("rejects forged issuer even if routed item looks like United India", () => {
  const x = parse(source.replace("UNITED INDIA INSURANCE COMPANY LIMITED","ANOTHER INSURER"),
    source);
  assert.equal(x.ok,false);
  assert.equal(x.error_code,"insurer_source_mismatch");
  assert.equal(x.checks.insurer_verified,false);
});

test("never treats missing CPA waiver, financial discrepancy or vehicle identity as verified", () => {
  const altered = [
    source.replace("Compulsory Personal Accident (CPA) cover is removed","No CPA disposition stated"),
    source.replace("IGST-Basic TP(5%): 50.00","IGST-Basic TP(5%): 250.00"),
    source.replace("Total (Rounded Off): 2230.00","Total (Rounded Off): 2240.00"),
    source.replace("9TESTENGINE123456","ENGINE NUMBER NOT PRINTED"),
  ];
  for (const pdf of altered) {
    const x = parse(pdf);
    assert.equal(x.ok,false);
    assert.equal(x.auto_finalize_allowed,false);
    assert.ok((x.warnings?.length ?? 0) > 0 || Object.values(x.checks||{}).includes(false));
  }
});

test("never accepts a good routed item over an invalid current PDF", () => {
  const x=parse("UNRECOGNIZED CURRENT PDF",source);
  assert.equal(x.ok,false);
  assert.equal(x.error_code,"insurer_source_mismatch");
});

const zeroCcVehicle = `UNITED INDIA INSURANCE COMPANY LIMITED
GCV PUBLIC CARRIER OTHER THAN 3 WHEELER
Policy No. 12345678P123456789
Certificate Number 12345678P123456789
VEHICLE NO.: HR - 55 - AA - 8213
Name of the Insured
MR TEST CUSTOMER
Address of the Insured
From 00:00 Hrs of 26/11/2026
To Midnight of 25/11/2027
Date of Issue: 25/11/2026
Particulars of Vehicle Insured
Registration No. Obsolete Vehicle Engine No. Chassis No. Make/Model Year of Mfg Vehicle Trailer (if any)
HR - 55 - AA - 8213 No ABCDEFGHIJKLMNOP12 MATTESTCHASSIS123 TATA MOTORS LTD / LPT 3118 2016
Type of Body / Fuel Type HP/Cubic Capacity GVW Seating Capacity Public/Private
TRUCK (OPEN BODY) / Diesel 0 31000 3 Public
Insured's Declared Value 500000
Gross OD(A) 1000.00
Gross TP(B) 1000.00
Gross OD & TP: (A) + (B) 2000.00
IGST-Others(18%): 180.00
IGST-Basic TP(5%): 50.00
Total (Rounded Off): 2230.00
Stamp Duty: 0.50
B. Basic - T P 1000.00
Compulsory Personal Accident (CPA) cover is removed`;

test("extracts source-labelled alphanumeric engine row but never invents CC from printed 0", () => {
  const parsed = parse(zeroCcVehicle);
  assert.equal(parsed.fields.find(f=>f.key==="vehicle_engine_number")?.value,"ABCDEFGHIJKLMNOP12");
  assert.equal(parsed.fields.find(f=>f.key==="vehicle_fuel_type")?.value,"Diesel");
  assert.equal(parsed.fields.find(f=>f.key==="vehicle_capacity"),undefined);
  assert.equal(parsed.ok,false);
  assert.ok(parsed.warnings.includes("Review required: year_and_capacity_certified"));
  assert.ok(parsed.warnings.includes("Review required: printed_zero_cubic_capacity_review"));
  const badHeader=parse(zeroCcVehicle.replace("Engine No. Chassis No.","Unverified ID Chassis No."));
  assert.equal(badHeader.ok,false);
  assert.equal(badHeader.fields.find(f=>f.key==="vehicle_engine_number"),undefined);
});
