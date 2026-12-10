import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync(new URL("../app/policy-intakes/[id]/page.tsx", import.meta.url), "utf8");
const documentButton = readFileSync(new URL("../components/policy-intake-document-button.tsx", import.meta.url), "utf8");
const handoffButton = readFileSync(new URL("../components/policy-intake-handoff-button.tsx", import.meta.url), "utf8");
assert.match(handoffButton, /createPortal\(<div className="fixed inset-0/, "Reviewer confirmation must render in a body-level portal, not inside sticky sidebar");
assert.match(handoffButton, /document\.body\)/, "Reviewer dialog must anchor to the document viewport");
assert.match(handoffButton, /preparePolicyIntakeHandoff\(id, takeOver\)/, "Preserve authorized reviewer takeover action");

assert.ok(page.includes("bg-gradient-to-r from-[#062D7E]"), "Keep navy Insurance Record header");
assert.match(page, /<main className="min-w-0 space-y-3">/);
assert.doesNotMatch(page, /aria-label="Intake overview"/, "Do not duplicate Sales values in separate overview tiles");
assert.ok(page.includes("lg:grid-cols-[minmax(0,1fr)_340px]"), "Restore compact 340px Policy Copy & Review sidebar");
assert.ok(page.includes('<aside aria-label="Policy Copy & Review" className="min-w-0 lg:sticky lg:top-[88px]'), "Policy Copy & Review must render in sticky right aside");
assert.ok(page.indexOf('<aside aria-label="Policy Copy & Review"') < page.indexOf('<ReviewSection kind="document"'), "Policy Copy & Review remains in sidebar");
assert.match(page, /col-span-full flex min-w-0 flex-col gap-3/, "Sidebar actions must stack rather than form wide columns");
assert.doesNotMatch(page, /<details open|<summary|ChevronDown/, "All sections remain visible without disclosure controls");
assert.match(page, /return <section className="group\/intake-section min-w-0 overflow-hidden rounded-2xl/, "Use permanently visible, motion-safe sections");

for (const [kind, title] of [["customer","Source & Customer"],["vehicle","Vehicle Details"],["policy","Policy & Premium"],["document","Policy Copy & Review"]]) {
  assert.ok(page.includes('<ReviewSection kind="'+kind+'"'), "Section "+kind+" missing");
  assert.ok(page.includes('title="'+title+'"'), "Section title missing: "+title);
}
const art = readFileSync(new URL("../components/policy-intake-3d-icon.tsx", import.meta.url), "utf8");
assert.ok(page.includes('<PolicyIntake3DIcon kind={kind}/>'), "Section headings use supplied 3D icons");
assert.ok(!page.includes('number="01"') && !page.includes('number="02"') && !page.includes('number="03"') && !page.includes('number="04"'), "Number badges removed");
for (const kind of ["customer","vehicle","policy","document"]) assert.ok(art.includes('section-'+kind+'.webp'), "Missing icon "+kind);
assert.ok(page.includes('subtitle="Document, status & review actions."') && page.includes('kind === "document" ? "whitespace-nowrap" : ""'), "Policy Copy subtitle single line");
assert.ok(page.includes("motion.sectionIcon"), "Preserve updated detail animations");
assert.ok(page.includes('subtitle="Customer and source related information." headerExtra={<span'), "Submitted by must be in Source & Customer header");
assert.ok(page.includes('headerExtra?: React.ReactNode'), "Review section must support an optional right-aligned header value");
assert.ok(page.includes('whitespace-nowrap text-right text-[9px]'), "Submitted by and name stay on one line");
assert.ok(page.includes('>Submitted by - <span className="inline-flex shrink-0 items-center gap-1"'), "Show Submitted by - NAME on one line");
assert.ok(page.includes('ml-auto min-w-0 shrink-0 self-start sm:self-center'), "Submitter must align at far right without changing section layout");
assert.ok(!page.includes('col-span-full border-b border-[#E9EEF7] px-3 py-2 text-[10px] text-[#607593]">Submitted by'), "No duplicate Submitted by row beneath customer cards");
assert.match(page, /col-span-full grid overflow-hidden rounded-xl border/, "Sales source values must share a joined card");
assert.match(page, /sm:grid-cols-3/, "Joined Sales card uses three columns at desktop widths");
for (const token of ["Customer","Lead Source","Intermediary","data.customer_mobile","data.lead_source_name","data.lead_source_code","Submitted by","submittedBy"]) {
  assert.ok(page.includes(token), "Joined Sales card missing "+token);
}
assert.ok(page.includes("bg-white px-3 py-2.5") && page.includes("sm:border-r"), "OCR detail cells must be white with responsive dividers");
assert.ok(page.includes("sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-5"), "Extracted details must show five fields in a desktop row");
assert.ok(page.includes("lg:[&:nth-child(5n)]:border-r-0"), "Last field of each five-column row must not have a right divider");
assert.ok(!page.includes("lg:grid-cols-4"), "Do not revert to four extracted detail columns");
assert.match(page, /source="OCR"/, "Vehicle and policy fields retain OCR provenance");
assert.ok(page.includes("ocrLabel(data.ocr_status)"), "Detail Fetch must use the actual short OCR state labels");
assert.match(page, /<SideMeta label="Detail Fetch"/, "Detail Fetch label must replace the previous verbose label");

for (const token of ["<PolicyIntakeDocumentButton","<PolicyIntakeHandoffButton","<PolicyIntakeRejectButton","<PolicyIntakeResponseUpload","loadPolicyIntakeDuplicateMatches","canAccessPolicy","hasEffectiveCapability","requirePolicyIntakeViewer","getPartnerEmployeeIntakeReadScope","PolicyIntakeOcrField","ocr_warnings","data.attention_reason","<Link","statusLabel","ReviewField","confidence","finalizer"]) {
  assert.ok(page.includes(token), "Preserve "+token);
}
assert.ok(![".insert(", ".update(", ".delete(", ".upsert("].some(token => page.includes(token)), "Detail page must remain read-only");
assert.ok(page.includes('loading={data.ocr_status!=="failed"}'));
assert.ok(page.includes("min-h-10 items-center justify-center gap-2 rounded-xl bg-[#EAF2FF]"));
assert.match(page, /LoaderCircle/);
assert.match(page, /tone="amber"|"amber"/);

assert.ok(page.includes('<PolicyIntakeDocumentButton id={data.id} fileName={data.file_name} withHeader />'));
assert.doesNotMatch(documentButton, /aria-label="View policy copy"/, "Separate header View action must be absent");
assert.ok(documentButton.includes("onClick={open}"), "Filename action remains interactive");
assert.ok(documentButton.includes("openPolicyIntakeDocument(id)"), "Retain secured document action");

assert.match(page, /lg:flex-nowrap/);
assert.match(page, /<CalendarDays className="h-4 w-4 shrink-0"/);
assert.ok(page.includes('Submitted by <strong className="font-bold text-white">{submittedBy}</strong> · <time'));
assert.ok(page.includes("<time dateTime={data.created_at}>"));
assert.ok(page.includes('toLocaleString("en-IN",{timeZone:"Asia/Kolkata",day:"numeric",month:"numeric",year:"numeric",hour:"numeric",minute:"2-digit",second:"2-digit",hour12:true})'));
assert.doesNotMatch(page, /Submission Date:/);
assert.ok(page.includes('<span className="font-medium text-[#DFECFF]">Status:</span>'), "View Only status appears beside submitter");
assert.ok(page.includes('{automatic ? "View Only" : data.status === "processing" && !duplicateMatch ? "Fetching Details" : statusLabel(data,Boolean(duplicateMatch))}'), "Header must show the concise Fetching Details label for active non-duplicate processing");
assert.ok(page.includes('duplicateMatch || data.status === "rejected"'), "Duplicate and Rejected must use the red header status badge");
assert.ok(page.includes('bg-[#C62828] text-white'), "Red statuses must have a red background and white text");
assert.ok(page.includes('bg-[#FFF2C6] text-[#805600]'), "Fetching Details must have a yellow background");
assert.ok(page.includes('bg-[#DCFCE7] text-[#166534]'), "Completed must have a green background");
assert.match(page, /role="status" aria-live="polite"/, "Right header shows detail extraction progress");
assert.match(page, /Fetching Policy & Vehicle Details/, "Retain prominent fetch message");
assert.match(page, /xl:whitespace-nowrap/, "Keep compact submitter line");
assert.ok(page.includes('(duplicateMatch || data.status === "rejected") ? "bg-[#C62828] text-white" : automatic ? "bg-[#D4EEFF] text-[#124F9B]"'), "Rejected and duplicate View Only must remain red, while other View Only statuses are light blue");
assert.ok(page.includes('{automatic ? "View Only"'), "View Only label must remain for automatic records");
const detailMotion = readFileSync(new URL("../app/policy-intakes/[id]/policy-intake-detail-motion.module.css", import.meta.url), "utf8");
assert.ok(detailMotion.includes("translateY(-1px)") && detailMotion.includes("3.8s ease-in-out infinite"), "3D icon micro-motion must stay very subtle");
assert.ok(detailMotion.includes("intakeDotBreathing 3.2s ease-in-out infinite"), "Status indicator must use a restrained visible dot animation");
assert.ok(!detailMotion.includes("6px rgba(47, 143, 111, .30)") && !detailMotion.includes("5px rgba(42, 99, 170, .30)") && !detailMotion.includes("box-shadow:"), "Status badges must never gain thick background glows");
assert.ok(detailMotion.includes("@media (prefers-reduced-motion: reduce)"), "Respect reduced motion preferences");
assert.ok(page.includes('automatic ? motion.reviewerBadge : motion.workflowBadge'), "Header status badges must animate for all workflow states");
console.log("Policy Intake review static sections, joined Sales card, white OCR cells, secured document access and header/detail status contracts passed");
