import fs from 'node:fs';

const page = fs.readFileSync(new URL('../app/customer/(protected)/spot-intimation/page.tsx', import.meta.url), 'utf8');

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

assert(!page.includes('Back to Start Claim'), 'Back to Start Claim must be removed.');
assert(page.includes('Accident &amp; Spot Intimation Details'), 'Reference section title must be present.');
assert(page.includes('-mx-4 -mt-1 border-b border-[#D8E3F1] px-4 py-2 sm:-mx-5 sm:-mt-1'), 'Spot Intimation title and divider must sit lower inside the card.');
assert(page.includes('Accident Date &amp; Time'), 'Accident date/time must be grouped.');
assert(page.includes('Spot Intimation Date &amp; Time'), 'Spot intimation date/time must be grouped.');
assert(page.includes('Driver Number'), 'Driver Number label must match the reference.');
assert(page.includes('min-[1440px]:grid-cols-5'), 'Wide desktop section must use five aligned columns and reflow responsively.');
assert(page.includes('centerSummaryIcons'), 'Spot Intimation must center Vehicle Number and Policy Source icons.');
assert(page.includes('text-[11px] font-bold uppercase leading-5'), 'Input labels must be larger and legible.');
assert(page.includes('h-[42px]'), 'Form inputs must use taller controls.');
const dateInput = fs.readFileSync(new URL('../components/customer-portal/customer-date-input.tsx', import.meta.url), 'utf8');
assert(page.includes('CustomerDateInput compact splitTime name="accidentDate"'), 'Accident date must use the width-sharing compact picker.');
assert(page.includes('CustomerDateInput compact splitTime name="spotDate"'), 'Spot intimation date must use the width-sharing compact picker.');
assert(dateInput.includes('h-[34px] min-h-[34px] min-w-0 flex-[3_1_0%]'), 'Split date picker must keep 34px height and a shrinkable 60% width.');
assert(page.includes('h-[34px] min-w-0 flex-[2_1_0%] self-center'), 'Time picker must keep 34px height and the remaining 40% width.');
assert(page.includes('flex h-[42px] w-full min-w-0 overflow-hidden'), 'Combined date/time outer control must remain 42px high.');

assert(page.includes('gap-y-4 py-2'), 'Spot details card must provide additional vertical spacing.');

const strip = fs.readFileSync(new URL('../components/customer-portal/customer-claim-stage-strip.tsx', import.meta.url), 'utf8');
assert(strip.includes('centerSummaryIcons && (label === "Vehicle No." || label === "Policy Source")'), 'Summary icon alignment must be scoped to the two requested fields.');
assert(strip.includes('centerSummaryIcons && label === "Vehicle No." ? <CustomerClaimLogo value={claimSummary.manufacturer} kind="vehicle" size={32} />'), 'Spot Intimation Vehicle No. must show manufacturer branding.');
assert(strip.includes('centerSummaryIcons && label === "Policy Source" ? <CustomerClaimLogo value={claimSummary.insurer} kind="insurer" size={32} />'), 'Spot Intimation Policy Source must show insurer branding.');
const uploads = fs.readFileSync(new URL('../components/customer-portal/customer-claim-multiple-upload.tsx', import.meta.url), 'utf8');
assert(uploads.includes('const [expanded,setExpanded]=useState(false)'), 'Bulk files should start collapsed.');
assert(uploads.includes('setExpanded(false);\n        router.refresh()'), 'Bulk uploads must collapse on every claim workflow after upload.');
assert(uploads.includes('sm:grid-cols-2 xl:grid-cols-4'), 'Expanded bulk documents should show four columns on large screens.');

console.log('Customer portal Spot Intimation reference layout regression checks passed.');

const saveForm = fs.readFileSync(new URL('../app/customer/(protected)/spot-intimation/spot-intimation-save-form.tsx', import.meta.url), 'utf8');
const evidence = fs.readFileSync(new URL('../components/customer-portal/customer-claim-evidence-workspace.tsx', import.meta.url), 'utf8');
const voice = fs.readFileSync(new URL('../components/customer-portal/customer-claim-voice-recorder.tsx', import.meta.url), 'utf8');
assert(saveForm.indexOf('</form>') < saveForm.indexOf('{evidence}') && saveForm.indexOf('{evidence}') < saveForm.indexOf('form="customer-spot-intimation-form"'), 'Independent document forms precede the final save controls');
assert(page.includes('returnToSpotIntimation compactPairedLayout voiceNote=') && page.includes('pairedLayout compactPairedLayout/>'), 'Compact evidence is opted in only on Spot Intimation editor');
assert(evidence.includes('compactPairedLayout && voiceNote') && evidence.includes('gap-2 px-3 pb-3') && evidence.includes('lg:items-start'), 'Compact evidence row has tighter spacing and independent natural heights');
assert(uploads.includes('min-h-[64px] p-2') && voice.includes('min-h-[64px] p-2'), 'Both upload panels use compact minimum height');
assert(uploads.includes('compactPairedLayout=false') && voice.includes('compactPairedLayout = false'), 'Other evidence consumers retain previous layout');

assert(saveForm.includes('name="driverInjured"') && saveForm.includes('Is the driver injured?'), 'Customer claim injury checkbox is present');
assert(saveForm.includes('name="driverDeceased"') && saveForm.includes('name="driverInjuryRemarks"') && saveForm.includes('required={injuryVisible}'), 'Conditional death and remarks controls are present');
assert(saveForm.includes('input.checked = values[name] === "true"') && saveForm.includes('String(input.checked)'), 'Draft round-trip preserves checkbox values');
assert(page.includes('customer_driver_injury:driverInjury') && page.includes('finalize_self_managed_external_claim_draft_with_injury'), 'Both broker and self-managed claim save paths persist injury');
const injuryMigration=fs.readFileSync(new URL('../../../supabase/migrations/20261212063000_customer_spot_driver_injury.sql', import.meta.url),'utf8');
assert(injuryMigration.includes('security invoker') && injuryMigration.includes('if not found then raise exception'), 'External finalization retains RLS and rolls back on failed milestone write');

assert(saveForm.indexOf("{evidence}") < saveForm.indexOf('form="customer-spot-intimation-form"'), "Evidence precedes final save controls");
assert(!saveForm.includes("{activity}"), "Customer Spot Intimation must not render Activity Status");
assert(evidence.includes("lg:grid-cols-2 lg:items-start"),"Equal desktop columns in compact evidence");
assert(!page.includes("StandardActivityStatusCard"), "Customer Spot Intimation must not render Activity Status");
const customerStagePage = fs.readFileSync(new URL('../app/customer/(protected)/claims/[id]/stage/[stage]/page.tsx', import.meta.url), 'utf8');
assert(!customerStagePage.includes("StandardActivityStatusCard"), "Customer claim stage must not render Activity Status");

// Shared reference is white, horizontally aligned, and retains all original form actions.
const operationsInjury=fs.readFileSync(new URL("../components/claim-manager/operations-claim-stages.tsx",import.meta.url),"utf8");
const injuryStrip=fs.readFileSync(new URL("../components/claim-driver-injury-strip.tsx",import.meta.url),"utf8");
assert(operationsInjury.includes('data-driver-injury-fields') && operationsInjury.includes('bg-white px-3 py-2 lg:flex-nowrap'),"Operations and Partner Stage 1 share the white aligned injury strip");
assert(operationsInjury.includes('Save Details"}</button>') && operationsInjury.includes('saveRemarksOnly()'),"Keep dedicated saved-description action with approved label");
assert(saveForm.includes('bg-white px-3 py-2 lg:flex-nowrap') && saveForm.includes('name="driverInjuryRemarks"'),"Customer white strip and saved injury payload remain");
assert(injuryStrip.includes('border border-[#DCE2EA] bg-white'),"Shared read-only injury strip has white background");
assert(injuryStrip.includes('data-completed-customer-injury') && injuryStrip.includes('bg-white'),"Completed customer injury view remains white");
