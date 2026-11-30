import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import test from "node:test";

// Pure synthetic source fixture. No insured/vehicle/policy identifiers from production.
const source = `HDFC ERGO General Insurance Company Limited
Motor Insurance - Two Wheeler Liability only
Vehicle Details Policy Details
Make TVS
Policy No. 1234 5678 9012 3456 789 Model - Variant JUPITER-SMW Period of
Insurance From 27 Nov, 2026 00:01 hrs
Registration No HP-86-6153 To 26 Nov, 2027 Midnight
Engine No. GG5HM123456 Issuance Date 26/11/2026
Chassis No. MD626123456789012
Cubic Capacity/Watts 110
Year of Manufacture 2021
RTO DEHRA DUN EIA No.
MR TEST CUSTOMER Communication Address
Premium Details
Basic Third Party Liability 1000.00
Net Liability Premium 1000.00
Integrated Tax 18% 180.00
Total Premium 1180.00
Geographical Area
Compulsory PA cover for owner driver has not been provided
stamp duty of Rs. 0.5`;

const here = path.dirname(fileURLToPath(import.meta.url));
const code = readFileSync(path.resolve(here, "../../../infra/n8n-local/parser-fixtures/hdfc-ergo-two-wheeler-tp-code-node.js"), "utf8");
const evaluate = new Function("$input", "$", code);

function parse(pdfText, routedText = "ROUTED ITEM HAS STALE/TAMPERED TEXT") {
  const incoming = { first: () => ({ json: { text: routedText } }) };
  const lookup = name => {
    assert.equal(name,"Read Policy PDF Text");
    return { first: () => ({ json: { text: pdfText } }) };
  };
  return evaluate(incoming,lookup)[0].json;
}

test("reads original source, not stale routed item, with full 18/18 HDFC checks", () => {
  const x = parse(source);
  assert.equal(x.parser_id,"hdfc_ergo_two_wheeler_tp_native_pdf");
  assert.equal(x.ok,true);
  assert.equal(x.validation_passed,true);
  assert.equal(x.auto_finalize_allowed,false);
  assert.equal(Object.keys(x.checks).length,18);
  assert.ok(Object.values(x.checks).every(Boolean));
  assert.equal(x.fields.find(f=>f.key==="vehicle_make")?.value,"TVS");
  assert.equal(x.fields.find(f=>f.key==="vehicle_fuel_type")?.value,"Petrol");
});

test("rejects missing/unknown make, unverified registration and wrong product", () => {
  const cases = [
    source.replace("Make TVS", "Make UNKNOWN"),
    source.replace("Registration No HP-86-6153", "Registration No ZZ-99-9999"),
    source.replace("Motor Insurance - Two Wheeler Liability only", "Untrained Vehicle Product"),
  ];
  for (const sample of cases) {
    const x = parse(sample);
    assert.equal(x.ok,false);
    assert.equal(x.auto_finalize_allowed,false);
    assert.ok(x.failed_checks.length > 0);
  }
});

test("rejects premium tampering and missing CPA waiver", () => {
  const cases = [
    source.replace("Total Premium 1180.00", "Total Premium 1181.00"),
    source.replace("Integrated Tax 18% 180.00", "Integrated Tax 18% 999.00"),
    source.replace("Compulsory PA cover for owner driver has not been provided", "No owner-driver evidence"),
  ];
  for (const sample of cases) {
    const x = parse(sample);
    assert.equal(x.ok,false);
    assert.equal(x.auto_finalize_allowed,false);
    assert.ok(x.failed_checks.length > 0);
  }
});
