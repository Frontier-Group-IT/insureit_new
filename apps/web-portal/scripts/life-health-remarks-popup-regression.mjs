import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(path, "utf8");
const create = read("components/life-health-policy-form.tsx");
const detail = read("components/life-health-case-detail.tsx");
const editor = read("components/life-health-remarks-editor.tsx");
const register = read("components/life-health-case-register.tsx");
const registerPage = read("app/policies/life-health-cases/page.tsx");
const newAction = read("app/policies/life-health-policy-actions.ts");
const editAction = read("app/policies/life-health-case-edit-actions.ts");

assert.match(create, /<LifeHealthRemarksEditor value=\{form\.remarks\}/, "Create Case uses remarks popup");
assert.doesNotMatch(create, /<textarea value=\{form\.remarks\}/, "No inline remarks textarea in Create Case");
// Case Details presents all existing document actions inside one section before activity/remarks.
const docsStart = detail.indexOf('<section aria-label="Documents"');
const docsEnd = detail.indexOf('</section>', docsStart);
const activityStart = detail.indexOf('aria-label="Activity Status and Remarks"');
assert.ok(docsStart >= 0 && docsEnd > docsStart && activityStart > docsEnd, "Documents section precedes Activity Status and Remarks");
const documents = detail.slice(docsStart, docsEnd);
assert.match(documents, /<h2[^>]*>Documents<\/h2>/, "Documents section has a visible title");
assert.match(documents, /role="group" aria-label="Case documents"/, "Existing case document action group remains inside Documents");
assert.match(documents, /grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5/, "All five document actions should span the row on wide screens and wrap responsively");
assert.match(detail, /if\(!existing\)return <label title=\{buttonLabel\} className=\{\`flex h-10 w-full min-w-0/, "Empty document slots stretch to full column width");
assert.match(detail, /return <div role="group" aria-label=\{.*?\} className=\{\`flex h-10 w-full min-w-0/, "Existing document slots stretch to full column width");
assert.match(detail, /infoTab==="activity"\?"bg-\[#17365D\] text-white shadow-sm"/, "Selected Activity Status button uses navy background");
assert.match(detail, /infoTab==="remarks"\?"bg-\[#17365D\] text-white shadow-sm"/, "Selected Remarks button uses navy background");
assert.match(detail, /hover:bg-\[#E8EFF9\] hover:shadow-sm/, "Inactive activity/remarks buttons have a rounded hover treatment");

for (const type of ["policy_copy", "proposal_form", "benefit_illustration", "premium_receipt", "other_document"]) {
  assert.ok(documents.includes('type="' + type + '"'), "Documents section keeps " + type + " upload/replace controls");
}
assert.ok(detail.indexOf('<section className="flex flex-wrap items-center justify-end', activityStart) > activityStart, "Case action footer remains after Activity Status and Remarks");
assert.match(detail, /useState<"activity"\|"remarks">\("activity"\)/, "Activity Status is the selected default tab");
assert.match(detail, /\[infoExpanded,setInfoExpanded\]=useState\(false\)/, "Activity Status content starts collapsed");
assert.match(detail, /role="group" aria-label="Activity Status and Remarks"/, "Case Details retains both activity and remarks controls");
assert.match(detail, /onClick=\{\(\)=>toggleInfoTab\("activity"\)\}/, "Activity Status toggles open and closed");
assert.match(detail, /onClick=\{\(\)=>toggleInfoTab\("remarks"\)\}/, "Remarks toggles open and closed");
assert.match(detail, /\{infoExpanded\?<div id="life-health-case-info-panel"/, "Selected tab can remain highlighted with no content panel");
assert.match(detail, /if\(infoTab===tab\)setInfoExpanded\(open=>!open\)/, "Clicking the selected tab toggles its panel");
assert.match(detail, /else\{setInfoTab\(tab\);setInfoExpanded\(true\);\}/, "Switching tabs opens selected content");
assert.match(detail, /aria-expanded=\{infoExpanded&&infoTab==="activity"\}/, "Activity Status exposes its actual expanded state");
assert.match(detail, /aria-expanded=\{infoExpanded&&infoTab==="remarks"\}/, "Remarks exposes its actual expanded state");
assert.doesNotMatch(detail, /Saved remarks · Read only/, "Remove redundant Saved remarks / Read only heading from case Remarks tab");
const premiumSection = detail.slice(detail.indexOf('<Section number="04" title="Premium & payment"'), detail.indexOf('<Section number="05"'));
assert.match(premiumSection, /title="Premium amount"/, "Premium amount remains in section 04");
assert.match(premiumSection, /title="Payment mode"/, "Payment mode remains in section 04");
assert.match(premiumSection, /<FieldWrap title="Remarks"><button/, "Remarks has its own third field beside Payment Mode");
assert.match(premiumSection, /<MessageSquareText className="h-4 w-4"\/>Add Remark/, "Third field has the Add Remark button");
const remarksTab = detail.slice(detail.indexOf('{infoTab==="activity"?'),detail.indexOf('{remarkOpen?<div'));
assert.doesNotMatch(remarksTab, /setRemarkOpen\(true\)/, "Remarks tab must only display history, not another Add Remark button");
assert.match(remarksTab, /savedRemarks\.trim\(\)\?splitCaseRemarkHistory\(savedRemarks\)/, "Remarks tab renders the stored history");
assert.match(remarksTab, /No remarks added yet\./, "Remarks tab retains an empty state");
assert.match(remarksTab, /text-right[^"]*">\{activityDate\(activity.createdAt\)\}/, "Activity timestamp is right-aligned at all widths");
assert.match(remarksTab, /text-right[^"]*">\{entry.timestamp\}/, "Remark timestamp is right-aligned at all widths");
assert.match(remarksTab, /whitespace-pre-wrap break-words[^"]*">\{entry.message\}/, "Remark text preserves multiline formatting");
assert.match(detail, /role="dialog" aria-modal="true" aria-label="Add case remark"/, "Case Details new remark opens an accessible popup");
assert.match(detail, /appendLifeHealthCaseRemark\(data\)/, "New Case Details remark uses append-only server action");
assert.doesNotMatch(detail, /<LifeHealthRemarksEditor/, "Do not retain editable remarks popup on Case Details");
assert.doesNotMatch(detail, /aria-expanded=\{remarksOpen\}/, "Remove duplicate legacy remarks accordion");
assert.match(editor, /role="dialog" aria-modal="true"/, "Accessible add-only modal dialog");
assert.match(editor, /aria-label="Add Remark"/, "Create Case button is always Add Remark");
assert.doesNotMatch(editor, /New remarks are appended to this case draft and saved when you select Create Case/, "Remove explanatory paragraph from Add Remark popup");
assert.doesNotMatch(editor, /Edit Remarks|View or edit remarks|setDraft\(value\)/, "Previously added remarks cannot be reopened for editing");
assert.match(editor, /setDraft\(""\)/, "Add Remark initializes a fresh draft");
assert.match(editor, /onChange\(previous \?/, "New remarks append to existing case draft");
assert.match(editor, /Existing remarks · Read only/, "Previously added remarks are shown read-only inside the popup");
assert.match(editor, /Remarks added · Read only/, "Remarks status remains in the field");
assert.match(editor, /aria-label="Added remarks"/, "Added remarks are displayed below the field");
assert.match(editor, /Added remarks · Read only/, "Previously added remarks are read-only below the Add Remark control");
assert.doesNotMatch(editor, /aria-label="Current remarks"/, "No separate remarks preview beneath the input field");
assert.match(editor, /onClick=\{\(\) => setOpen\(false\)\}/, "Cancel dismisses without changing committed remarks");
assert.match(newAction, /remarks:remarks\|\|null/, "Create Case still persists remarks");
assert.doesNotMatch(editAction.slice(editAction.indexOf("export async function updateLifeHealthCaseDetails"), editAction.indexOf("export async function appendLifeHealthCaseRemark")), /remarks: clean\(formData\.get\("remarks"\)\)/, "Normal Case Details saves must not overwrite remark history");
assert.match(editAction, /export async function appendLifeHealthCaseRemark/, "Only the append action writes new Case Details remarks");
assert.match(editAction, /requireOperationsHeadRecordOwnership\("life_health_case",caseId\)/, "Append keeps operations-head ownership guard");
assert.match(editAction, /requirePolicyCreator\(\)/, "Append keeps creator authorization guard");
assert.match(editAction, /\.is\("final_policy_id",null\)/, "Issued cases cannot receive new editable case remarks");
assert.match(registerPage, /lead_source,remarks,final_policy_id/, "Register loads authorized saved remarks");
assert.match(registerPage, /remarks: row\.remarks \|\| ""/, "Register mapping retains remarks");
assert.doesNotMatch(register, /<th[^>]*>Remarks<\/th>/, "Life & Health Case Register has no Remarks column");
assert.doesNotMatch(register, /setRemarksToView|remarksToView|MessageSquareText|register-remarks-title/, "Life & Health Case Register removes the remarks popup and actions");
assert.match(register, /<th className="px-3 py-3 text-center">Action<\/th>/, "Action column is preserved and centered with consistent compact padding");
assert.match(register, /<LifeHealthIssuedPolicyButton policyId=\{row\.finalPolicyId\}/, "Issued policy navigation is preserved");
assert.match(register, /href=\{\`\/policies\/life-health-cases\/\$\{row\.id\}\`\}/, "Pending case navigation is preserved");
console.log("Life/Health remarks preservation and Remarks-free Case Register regression passed");

const { splitCaseRemarkHistory } = await import("../lib/life-health-remark-history.ts");
const first = "13 Nov 2026, 12:08 pm";
const second = "13 Nov 2026, 01:48 pm";
assert.deepEqual(splitCaseRemarkHistory(""), []);
assert.deepEqual(splitCaseRemarkHistory("Old note\n\nSecond paragraph"), [{message:"Old note\n\nSecond paragraph",timestamp:null}]);
assert.deepEqual(splitCaseRemarkHistory("Legacy note\n\n[" + first + "] Line 1\n\nLine 2\n\n[" + second + "] Case rejected: reason"), [
  {message:"Legacy note",timestamp:null},
  {message:"Line 1\n\nLine 2",timestamp:first},
  {message:"Case rejected: reason",timestamp:second},
]);
assert.deepEqual(splitCaseRemarkHistory("[" + first + "] Text [not a timestamp]"), [{message:"Text [not a timestamp]",timestamp:first}]);
assert.deepEqual(splitCaseRemarkHistory("[" + first + "] A\r\n\r\n[" + second + "] B"), [{message:"A",timestamp:first},{message:"B",timestamp:second}]);
console.log("Life/Health case history timestamp layout and legacy remarks regression passed");

// Issued policy rejection timestamps omit the comma after the year.
// Verify both formats with real parser output, rather than source-string matching.
assert.deepEqual(splitCaseRemarkHistory("[21 Dec 2026 04:36 PM] Issued policy rejected: Free-look Cancelled"), [
  {message:"Issued policy rejected: Free-look Cancelled",timestamp:"21 Dec 2026 04:36 PM"},
]);
assert.deepEqual(splitCaseRemarkHistory("[21 Dec 2026, 04:36 PM] Earlier remark"), [
  {message:"Earlier remark",timestamp:"21 Dec 2026, 04:36 PM"},
]);
