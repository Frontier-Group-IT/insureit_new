import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read=(path)=>readFileSync(new URL(path,import.meta.url),"utf8");
const page=read("../app/customer/(protected)/add-policy/page.tsx");
const fields=read("../app/customer/(protected)/add-policy/policy-reference-fields.tsx");
const selection=read("../components/customer-portal/customer-policy-selections.tsx");
const hero=read("../app/customer/(protected)/add-policy/policy-hero-selection.tsx");
const css=read("../app/customer/(protected)/add-policy/add-policy-reference.module.css");

// The only change is the Add Policy layout; the authorized server action, form fields and uploads remain intact.
for(const value of ["Vehicle Details","Insurance Details","Upload Policy Copy","<PolicyVehiclePicker/>","<PolicyVehicleDetails/>","create_customer_external_policy","resolveCustomerWebScope(accountId)","This vehicle already has an active policy"]) assert.ok(page.includes(value),value);
assert.ok(page.indexOf("<CustomerPolicySaveForm") < page.indexOf("<PolicyVehiclePicker/>"));
assert.ok(page.includes("key={account.id}"));
assert.ok(!page.includes("<CustomerPolicyCoverageCards"));
assert.ok(!page.includes("Fetch RC"));
assert.ok(page.includes('name="account" value={account.id}'));
for(const f of ['name="number"','name="start"','name="end"','name="insurer"','name="type"','name="idv"','name="premium"','name="copy"']) assert.ok((page+hero+fields+selection).includes(f),f);
assert.ok(page.includes('selectedVehicle = permittedVehicles.find'));
assert.ok(page.includes('create_customer_external_policy'));
assert.ok(page.includes('await db.storage.from("customer-documents").remove([storagePath])'));
assert.ok(page.includes('upload.size > 5 * 1024 * 1024'));
assert.ok(fields.includes('input.current.files=transfer.files'));
assert.ok(fields.includes('disabled={!enabled}'));
assert.equal((page.match(/<PolicyProductSearchField\/>/g)||[]).length,1);
for(const value of ["Package","Third Party","SAOD","Bundled","Long Term Package","Long Term Third Party"]) assert.ok(selection.includes(value),value);

// Reference layout: no hero banner, one full-width Select Vehicle above the 2x2 vehicle details,
// artwork at the left with fixed matched desktop height, and only two timeline links.
assert.match(page, /<header className=\{styles.pageHeader\}>/);
assert.match(page, /<div className=\{styles.topLayout\}>\s*<div className=\{styles.imageCard\}/);
assert.match(page, /<div className=\{styles.topRightStack\}>\s*<section className=\{styles.selectCard\}>\s*<PolicyVehiclePicker\/>\s*<\/section>\s*<section id="policy-step-vehicle"/);
assert.ok(page.indexOf('<PolicyHeroVehicle accountId={account.id}/>') < page.indexOf('<PolicyVehiclePicker/>'));
assert.ok(page.indexOf('<PolicyVehiclePicker/>') < page.indexOf('<PolicyVehicleDetails/>'));
assert.ok(!page.includes('href="#policy-step-vehicle"'), "Do not show Vehicle Details in timeline");
assert.match(page, /<a href="#policy-step-details"><b>1<\/b>Policy Details<\/a>/);
assert.match(page, /<a href="#policy-step-coverage"><b>2<\/b>Coverage &amp; Premium<\/a>/);
assert.ok(css.includes('.topLayout{display:grid;grid-template-columns:minmax(0,35fr) minmax(0,65fr);gap:12px;height:350px'));
assert.ok(css.includes('.topRightStack{display:grid;grid-template-rows:112px minmax(0,1fr)'));
assert.ok(css.includes('.selectCard .selector{width:100%;height:100%;max-width:none'));
assert.ok(css.includes('.imageCard{display:flex;align-items:center;justify-content:center'));
assert.ok(css.includes('width:96%;height:96%;max-height:100%;object-fit:contain;object-position:center'));
assert.ok(css.includes('.vehicleRows{padding:6px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:repeat(2,minmax(0,1fr))'));
assert.ok(!css.includes('bannervehicle.jpeg'),"Remove the visual banner from the new layout");
assert.ok(css.includes('@media(max-width:850px)') && css.includes('.imageCard{height:220px}'));

// Keep vehicle image loading, protected searchable picker, read-only fields and insurer logos intact.
assert.ok(hero.includes('/assets/exchange-vehicles/pcp-car.webp'));
assert.ok(hero.includes('/api/customer/vehicle-image-preview?'));
assert.ok(hero.includes('key={selected + src}'));
assert.ok(hero.includes('getVehicleBrandLogo(make)'));
assert.ok(hero.includes('getInsurerLogo(name)'));
assert.ok(hero.includes('name="vehicle" required value={selected}'));
assert.ok(hero.includes('blocked.includes(id)'));
assert.ok(hero.includes('role="combobox"'));
assert.ok(hero.includes('import { createPortal } from "react-dom"'));
assert.match(hero, /createPortal\(<div ref=\{optionsRef\} id=\{listId\} role="listbox"/);
assert.ok(hero.includes('document.body'));
assert.ok(hero.includes('measureViewportDropdown(anchor,260)'));
assert.ok(hero.includes('name="insurer" value={insurer} onChange={setInsurer}'));
assert.equal((hero.match(/\{field\("(?:Registration date|Manufacturer|MFG Year|Model)"/g)||[]).length,4);
assert.ok(hero.includes('readOnly value='));
assert.ok(!hero.includes('field("Customer"'));
assert.ok(!hero.includes('field("Registration number"'));

// Four compact insurance columns across two rows on desktop, with Upload Policy Copy at right.
assert.ok(css.includes('.insuranceGrid{display:grid;grid-template-columns:minmax(0,68fr) minmax(250px,32fr)'));
assert.ok(css.includes('.insuranceRows{grid-template-columns:repeat(4,minmax(0,1fr));grid-template-rows:repeat(2,max-content)'));
assert.ok(css.includes('.insuranceRows .two{display:contents}'));
assert.match(page, /<div className=\{styles.insuranceAside\}>\s*<section id="policy-step-save"/);
assert.match(page, /<div id="policy-step-coverage" className=\{styles.productField\}><PolicyProductSearchField\/><\/div>/);
// Keep insurance rows content-sized instead of stretching fields to the upload panel.
assert.ok(css.includes('grid-template-rows:repeat(2,max-content);align-content:start;align-items:start;gap:10px 9px'));
assert.ok(css.includes('gap:10px;align-items:start;padding:5px'));
assert.ok(css.includes('font-size:clamp(23px,2.15vw,28px)'));
assert.ok(css.includes('padding:6px 9px;font-size:13px;font-weight:800'));
assert.ok(css.includes('.topLayout{height:350px;grid-template-columns:minmax(0,34fr)'));
assert.ok(css.includes('background:#f5f9ff;padding:6px'));
assert.ok(css.includes('.dropzone{min-height:140px;flex:1;'));
assert.ok(fields.includes('name="copy"'));
// Searchable Insurer and Policy Type overlays use the same existing provider + submitted select names.
const floating=read("../app/customer/(protected)/add-policy/policy-floating-select.tsx");
assert.ok(page.includes('import { PolicyProductSearchField } from "./policy-floating-select"'));
assert.ok(hero.includes('import { FloatingPolicySelect } from "./policy-floating-select"'));
assert.ok(floating.includes('name: "insurer" | "type"'));
assert.ok(floating.includes('name={name}') && floating.includes('required') && floating.includes('value={value}'));
assert.ok(floating.includes('onInvalid={() => { setOpen(true); inputRef.current?.focus({preventScroll:true}); }}'));
assert.ok(floating.includes('usePolicySelection()') && floating.includes('options={products.map'));
assert.ok(floating.includes('onChange={setProduct}'));
assert.ok(floating.includes('option.label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())'));
assert.ok(floating.includes('aria-autocomplete="list"') && floating.includes('role="combobox"'));
assert.ok(floating.includes('createPortal(') && floating.includes('document.body'));
assert.ok(floating.includes('top: position.top') && floating.includes('bottom: position.bottom') && floating.includes('measureViewportDropdown(anchor,240)'));
assert.ok(floating.includes('observeDropdownViewport(placeMenu)'));
assert.ok(hero.includes('observeDropdownViewport(positionOptions)') && hero.includes('bottom:optionsPosition.bottom'));
assert.ok(floating.includes('document.addEventListener("pointerdown", outside)'));
assert.ok(floating.includes('document.addEventListener("focusin", outside)'));
assert.ok(floating.includes('event.key === "Escape"') && floating.includes('event.key === "ArrowDown"'));
assert.ok(css.includes('.floatingOptions{z-index:1200;'));
assert.ok(css.includes('.fields .floatingNativeSelect{position:absolute;'));
assert.ok(css.includes('.productSearchInput{box-sizing:border-box;'));
assert.ok(!floating.includes('setTimeout('));

console.log("Customer Web Add Policy stacked vehicle and right-side upload regression passed");
