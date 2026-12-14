import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read=path=>readFileSync(new URL(path,import.meta.url),"utf8");
const shared=read("../components/shared/register-empty-state.tsx");
assert.match(shared,/3D%20Blue%20Clipboard%20Inspection%20Icon\.png/,"Use supplied 3D clipboard image");
assert.match(shared,/role="status"/,"Expose empty state to assistive technology");
assert.match(shared,/aria-hidden="true"/,"Illustration stays decorative");
assert.match(shared,/width=\{237\}/);
assert.match(shared,/description\?: ReactNode/,"Allow context-specific descriptions");
assert.match(shared,/action\?: ReactNode/,"Preserve optional page actions");
const pages=[
"../components/policy-intake-empty-state.tsx",
"../app/intermediaries/groups/[id]/associate-accounts/group-register-tabs.tsx",
"../app/claims/claims-workspace.tsx",
"../components/life-health-case-register.tsx",
"../app/customer/(protected)/policies/page.tsx",
"../app/customer/(protected)/claims/page.tsx",
"../app/customer/(protected)/vehicles/customer-vehicles-register.tsx",
"../app/customer/(protected)/renewals/customer-renewals-register.tsx",
"../components/backoffice-customer-register.tsx",
"../components/backoffice-policy-register.tsx",
"../components/backoffice-vehicle-register.tsx",
"../app/intermediaries/intermediary-register.tsx",
"../app/intermediaries/groups/business-group-workspace.tsx",
"../app/insurance-companies/insurance-company-register.tsx",
"../app/intermediaries/overview-register.tsx",
"../app/users/auth-directory/auth-directory-table.tsx",
"../app/partner/claims/claims-portfolio.tsx",
"../app/tasks/tasks-workspace.tsx",
"../app/timeline/timeline-workspace.tsx",
];
for(const page of pages) assert.match(read(page),/RegisterEmptyState/,"Missing shared empty state in "+page);
for(const page of [
"../app/claims/claims-workspace.tsx",
"../components/life-health-case-register.tsx",
"../components/backoffice-customer-register.tsx",
"../components/backoffice-policy-register.tsx",
"../components/backoffice-vehicle-register.tsx",
]) assert.ok(read(page).trimStart().startsWith('"use client"'),"Preserve client directive: "+page);
assert.match(read("../components/broker-register.tsx"),/return <RegisterEmptyState title=\{title\} description=\{description\}/);
assert.match(read("../app/intermediaries/groups/[id]/associate-accounts/group-register-tabs.tsx"),/colSpan=\{allowRemoval \? 8 : 7\}/,"Partner empty row must span all columns");
const claims = read("../app/claims/claims-workspace.tsx");
assert.match(claims, /md:min-h-\[calc\(100dvh-83px\)\]/, "Desktop claim portfolio fills the viewport minus the 67px shell header and 16px shell padding.");
assert.match(claims, /mt-auto flex items-center justify-between/, "Pagination stays at the bottom of the expanding section.");
assert.match(claims, /flex min-h-0 flex-1 flex-col overflow-x-auto/);
assert.match(claims, /<\/table>\s*\{!visibleRows\.length \? <div className="flex min-h-\[290px\] flex-1 items-center justify-center bg-white"><RegisterEmptyState kind="claims" prominent/, "Empty block fills the body below table headers and above pagination");
assert.match(claims, /<tbody>\{visibleRows\.map/, "Keep actual rows inside the table");
assert.match(shared, /prominent \? "w-\[180px\] sm:w-\[210px\]"/, "Larger artwork only for opted-in claims empty state");
assert.match(shared, /prominent \? "text-\[18px\] sm:text-\[20px\]"/);
assert.match(shared, /prominent \? "gap-1 py-6"/);
assert.match(read("../app/customer/(protected)/policies/page.tsx"),/canAddFirstPolicy \? "Add Policy"/,"Preserve customer policy empty-state action");
console.log("Shared web portal 3D no-result illustration, access, responsive variants and register coverage verified.");

const customerRegisterPage = read("../app/customers/page.tsx");
const customerWorkspace = read("../app/customers/customer-workspace.tsx");
const brokerRegister = read("../components/broker-register.tsx");
assert.match(customerRegisterPage, /md:flex md:min-h-\[calc\(100dvh-83px\)\] md:flex-col/);
assert.match(brokerRegister, /customerSegmentRegister \? "md:flex md:w-full md:flex-1 md:flex-col"/);
assert.match(customerWorkspace, /hidden overflow-x-auto md:block md:flex-1/);
assert.match(customerWorkspace, /<tr key=\{customer.id\} className=\{\x60h-9/);
