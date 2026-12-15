import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";
import { PDFDocument } from "pdf-lib";
import { extractText, getDocumentProxy } from "unpdf";

const require = createRequire(import.meta.url);
const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const renderer = read("../lib/completed-claim-pdf.ts");
const logo = read("../lib/completed-claim-pdf-logo.ts");
const compile = (source, resolve = require) => {
  const module = { exports: {} };
  const result = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }, reportDiagnostics: true });
  assert.equal((result.diagnostics ?? []).filter(diagnostic => diagnostic.category === ts.DiagnosticCategory.Error).length, 0);
  new Function("require", "module", "exports", result.outputText)(resolve, module, module.exports);
  return module.exports;
};
const asset = compile(logo);
const { buildCompletedClaimPdf, formatCompletedClaimPdfCell, renderCompletedClaimPdf } = compile(renderer, id => id === "./completed-claim-pdf-logo" ? asset : require(id));

assert.deepEqual(formatCompletedClaimPdfCell("bill_amount", "123456.5"), { text: "1,23,456.50", currency: true, verify: false });
assert.equal(formatCompletedClaimPdfCell("accident_at", "2026-12-01T13:09:00Z").text, "01/12/2026, 01:09 PM");
assert.equal(formatCompletedClaimPdfCell("do_date", "2026-12-05").text, "05/12/2026");
assert.equal(formatCompletedClaimPdfCell("ri_required", "yes").text, "Yes");
assert.equal(formatCompletedClaimPdfCell("cashless", false).text, "No");
assert.equal(formatCompletedClaimPdfCell("contact_number", "0123456789").text, "0123456789");
assert.deepEqual(formatCompletedClaimPdfCell("contact_person_name", "2026-12-02"), { text: "2026-12-02 (verify)", currency: false, verify: true });
assert.equal(formatCompletedClaimPdfCell("contact_number", "10-12-2026").verify, true);
assert.equal(formatCompletedClaimPdfCell("bill_amount", "not recorded").currency, false);
assert.match(renderer, /const labelWidth = 117/);
assert.match(renderer, /await pdf\.embedPng\(COMPLETED_CLAIM_PDF_LOGO\)/);
assert.match(renderer, /page\.drawSvgPath\(/);
assert.match(renderer, /header\(\);[\s\S]*?const nextPage = \(\) => \{[\s\S]*?header\(\);/);
assert.match(renderer, /Other Recorded Particulars/);

const claim = {
  claim_no: "TEST/001", insurer_claim_no: null, current_status: "Claim Complete",
  policy_service_source: "external", external_policy_id: "test", insurer_name: "Sample General Insurance Company Limited",
  policy_no: "P-TEST-001", vehicle_no: "TEST-VEHICLE", vehicle_make: "Sample Vehicle Manufacturer Limited",
  vehicle_model: "Sample Vehicle", accident_at: "2026-12-01T11:10:00Z", spot_intimation_at: "2026-12-01T13:09:00Z",
  accident_location: "A long example address, district and state, India",
};
const details = {
  driver_name: "Sample Driver", driver_phone: "0123456789", dealership_name: "Sample Workshop",
  dealership_location: "Sample City", contact_person_name: "2026-12-02", contact_number: "10-12-2026",
  surveyor_name: "Sample Surveyor", surveyor_phone: "0123456789", surveyor_email: "sample@example.com",
  gate_in_date: "2026-12-03", spot_survey_done_date: "2026-12-02",
  estimate_amount: 123456.5, assessment_received: false, claim_intimation_date: "2026-12-02",
  approval_received_date: "2026-12-04", ri_required: "yes", ri_requested_date: "2026-12-04",
  ri_done_date: "2026-12-05", repair_complete_date: "2026-12-06", vehicle_received: true,
  vehicle_received_date: "2026-12-07", cashless: "no", bill_date: "2026-12-06", bill_amount: "4345",
  do_amount: 3000, do_date: "2026-12-06", documents_submit_date: "2026-12-07",
  payment_received_date: "2026-12-08", payment_received_amount: 3231, depreciation_submitted: "no", satisfaction_submitted: "no",
  claim_id: "MUST-NOT-LEAK-CLAIM-ID",
};
const documents = ["RC Copy", "Insurance Copy", "Final Workshop Bill", "Accident Photo", "Accident Video", "Incident Voice Note", "Other Document", "Other Document"].map(document_type => ({ document_type }));
const bytes = await buildCompletedClaimPdf(claim, [{ details }], documents);
const pdf = await PDFDocument.load(bytes);
assert.equal(pdf.getPageCount(), 1, "An ordinary completed claim must fit on exactly one A4 page");
for (const page of pdf.getPages()) {
  assert.ok(Math.abs(page.getWidth() - 595.28) < .01);
  assert.ok(Math.abs(page.getHeight() - 841.89) < .01);
}
const extracted = await extractText(await getDocumentProxy(bytes.slice()), { mergePages: true });
const text = Array.isArray(extracted.text) ? extracted.text.join(" ") : extracted.text;
for (const expected of ["MOTOR INSURANCE CLAIM FORM", "TEST/001", "CLAIM & POLICY DETAILS", "DRIVER PARTICULARS", "WORKSHOP & SURVEYOR DETAILS", "ASSESSMENT & REPAIR DETAILS", "BILLING & SETTLEMENT DETAILS", "DOCUMENTS SUBMITTED", "1,23,456.50", "4,345.00", "2026-12-02 (verify)", "10-12-2026 (verify)", "2 uploaded", "Amounts in INR", "Page 1 of 1"]) assert.ok(text.includes(expected), "Missing PDF text: " + expected);
assert.doesNotMatch(text, /MUST-NOT-LEAK-CLAIM-ID/);

const longBytes = await buildCompletedClaimPdf(claim, [{ details: { ...details, custom_particular: "W".repeat(2100) + " END-MARK", another_particular: "Preserved unknown field" } }], documents);
const longPdf = await PDFDocument.load(longBytes);
assert.ok(longPdf.getPageCount() > 1, "Oversized records retain readable continuation pages instead of clipping");
const longExtract = await extractText(await getDocumentProxy(longBytes.slice()), { mergePages: true });
const longText = Array.isArray(longExtract.text) ? longExtract.text.join(" ") : longExtract.text;
assert.ok(longText.includes("END-MARK"));
assert.ok(longText.includes("Preserved unknown field"));
assert.ok(longText.includes("OTHER RECORDED PARTICULARS"));
assert.ok(longText.includes("Page " + longPdf.getPageCount() + " of " + longPdf.getPageCount()));

const response = await renderCompletedClaimPdf(claim, [{ details }], documents, true);
assert.equal(response.headers.get("content-type"), "application/pdf");
assert.match(response.headers.get("content-disposition"), /^inline/);
assert.equal(response.headers.get("cache-control"), "private, no-store");
console.log("Completed claim PDF layout, real PNG embedding, grouping, formatting and pagination regression passed.");
