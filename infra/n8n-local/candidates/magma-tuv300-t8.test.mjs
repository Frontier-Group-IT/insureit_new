import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const candidate = readFileSync(new URL("./magma-tuv300-t8-n8n-candidate.js", import.meta.url), "utf8");
function parse(text) {
  const result = vm.runInNewContext("(function () {\n" + candidate + "\n})()", {
    $input: { first: () => ({ json: { text } }) },
  }, { timeout: 1000 });
  return JSON.parse(JSON.stringify(result[0].json));
}
const fixture = readFileSync(new URL("./magma-tuv300-t8.synthetic.txt", import.meta.url), "utf8");

test("all existing Magma Renault/Kia fixtures and negative checks stay unchanged", () => {
  // Execute the *same fixture assertions* already maintained by the working
  // Magma regression suite, but against this candidate. Do not modify that suite.
  const suite = readFileSync(new URL("../tests/magma-private-car-source-regression.mjs", import.meta.url), "utf8");
  const begin = suite.indexOf("function mock(");
  const end = suite.lastIndexOf("console.log(");
  assert.ok(begin >= 0 && end > begin, "Existing regression fixture must be readable");
  const evaluate = new Function("parse", "assert", suite.slice(begin, end));
  evaluate(parse, assert);
});


test("TUV300 T8 exact source passes 18 checks and reconciles PA", () => {
  const parsed = parse(fixture);
  assert.equal(parsed.ok, true);
  assert.equal(Object.values(parsed.checks).filter(Boolean).length, 18);
  assert.equal(parsed.fields.find(x => x.key === "vehicle_fuel_type")?.value, "Diesel");
  assert.equal(parsed.premium_components.tp, 4266);
  assert.equal(parsed.premium_components.net, 6148);
  assert.equal(parsed.premium_components.gross, 7255);
});
test("Different model does not inherit TUV fuel or PA exception", () => {
  const parsed = parse(fixture.replaceAll("TUV300 T8", "TUV300 T6"));
  assert.equal(parsed.ok, false);
  assert.equal(parsed.checks.vehicle_fuel_source_verified, false);
});
test("Missing unnamed PA row remains a liability mismatch", () => {
  const parsed = parse(fixture.replace("Personal Accident Cover-Unnamed (SI 100000 Per Persons) 350.00\n", ""));
  assert.equal(parsed.ok, false);
  assert.equal(parsed.checks.tp_cpa_paid_driver_reconciled, false);
});
test("Wrong unnamed PA charge is never forced to match total", () => {
  const parsed = parse(fixture.replace("Personal Accident Cover-Unnamed (SI 100000 Per Persons) 350.00", "Personal Accident Cover-Unnamed (SI 100000 Per Persons) 250.00"));
  assert.equal(parsed.ok, false);
  assert.equal(parsed.checks.tp_cpa_paid_driver_reconciled, false);
});
