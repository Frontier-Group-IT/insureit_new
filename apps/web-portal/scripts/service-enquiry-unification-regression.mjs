import fs from 'node:fs';

const nav = fs.readFileSync(new URL('../components/claim-manager/app-navigation.tsx', import.meta.url), 'utf8');
const page = fs.readFileSync(new URL('../app/service-enquiries/page.tsx', import.meta.url), 'utf8');
const migration = fs.readFileSync(new URL('../../../supabase/migrations/20261007111500_unify_support_tickets_with_service_enquiries.sql', import.meta.url), 'utf8');

const checks = [
  [page.includes('const operationalEnquiryFilter = "service_type.neq.support_ticket,details->>feedback.is.null,details->>feedback.neq.true"'), "Exclude only marked feedback support tickets; retain missing/null markers and other service types"],
  [page.includes('.in("service_type", types).or(operationalEnquiryFilter)') && page.includes('.in("service_type", selectedServiceTypes).or(operationalEnquiryFilter)'), "Filter feedback before both exact tab counts and paginated search results"],
  [nav.includes('label:"Service Enquiries"'), 'Sidebar must expose Service Enquiries'],
  [!nav.includes('label:"Tasks"'), 'Sidebar Tasks heading must be removed'],
  [!nav.includes('label:"All Tasks"'), 'All Tasks child link must be removed'],
  [page.includes('"support_ticket"'), 'Service Enquiries page must support support_ticket records'],
  [page.includes('Support Ticket'), 'Service Enquiries page must label support-ticket rows'],
  [!page.includes('Get Quote Register') && !page.includes('Ticket Register'), 'Both sections must omit the redundant register heading row'],
  [page.includes('min-h-[calc(100dvh-11rem)] flex-col gap-4') && page.includes('flex min-h-[360px] flex-1 flex-col') && page.includes('flex min-h-0 flex-1 flex-col overflow-x-auto'), 'Register fills available height without stretching table rows'],
  [page.includes('!sectionRows.length && !error') && page.includes('/illustrations/service-enquiries-empty.svg'), 'Empty illustration only appears when no records and no load error'],
  [page.includes('section === "quotes" ? "No quote enquiries match the selected filters." : "No ticket enquiries match the selected filters."'), 'Preserve distinct ticket and quote empty-state labels'],
  [page.includes('Showing {totalRows') && page.includes('requestedPage < totalPages'), 'Pagination remains underneath the full-height register'],

  [page.includes('truncate whitespace-nowrap text-[10px] font-black tabular-nums') && page.includes('{row.enquiry_no}'), 'Request numbers must be compact and single-line'],
  [page.includes('Date &amp; Time') && page.includes('formatEnquiryDate(row.created_at)') && page.includes('formatEnquiryTime(row.created_at)'), 'Dedicated Date & Time column shows stacked date then time from created_at'],
  [page.includes('stripRedundantVehicleSummary(row.description)') && page.includes('replace(/(\\.)\\s+Vehicle:'), 'Details remove repeated vehicle-summary sentence without editing records'],
  [!page.includes('{row.subject}</p>') && !page.includes('{row.category || "Support"}'), 'Service column shows only the primary service label'],
  [page.includes('!sectionRows.length && !error') && page.includes('/illustrations/service-enquiries-empty.svg'), 'Existing full-height empty-only illustration is preserved'],
  [page.includes('truncate whitespace-nowrap') && page.includes('title={vehicle}') && page.includes('{vehicle}'), 'Vehicle numbers must use compact no-wrap presentation'],
  [page.includes('inline-flex max-w-full truncate whitespace-nowrap rounded-full px-2 py-1 text-[9px] font-black'), 'Consent badges must not wrap'],
  [page.includes('inline-flex max-w-full truncate whitespace-nowrap rounded-full bg-[#EAF7F2]'), 'WhatsApp consent badges must not wrap'],
  [!page.includes('formatDateTime(row.consent_accepted_at)'), 'Consent column contains badges only'],
  [page.includes('table-fixed text-left') && page.includes('className="align-middle text-[11px]'), 'Fixed compact columns must align record rows vertically'],
  [(page.match(/line-clamp-2/g) ?? []).length >= 2, 'Service and details retain their two-line limits'],
  [page.includes('block w-full truncate whitespace-nowrap font-black leading-4 text-[#171D3D]" title={name}>{name}</p>'), 'Customer names remain on one line with ellipsis and full-name hover tooltip'],
  [!page.includes('line-clamp-2 break-words font-black leading-4 text-[#171D3D]" title={name}'), 'Customer names must not wrap across two lines'],
  [page.includes('title={name}') && page.includes('title={row.description}') && page.includes('title={email}'), 'Full customer, description and contact text must remain available on hover'],
  [page.includes('formatEnquiryDate(value: string)') && page.includes('formatEnquiryTime(value: string)'), 'Date and time must use separate display formatters'],
  [page.includes('className="flex items-center gap-2 whitespace-nowrap"') && page.includes('updateServiceEnquiryStatus'), 'Status editor and Save remain in one horizontal row'],
  [page.includes('section === "quotes" ? ["insurance_quote"] : ["support_ticket", "challan_assistance"]'), 'Both Ticket and Get Quote sections use same compact table'],
  [page.includes('SectionLink href={filterUrl({ section: "tickets"') && page.includes('SectionLink href={filterUrl({ section: "quotes"'), 'Retain both enquiry section tabs'],
  [page.includes('updateServiceEnquiryStatus') && page.includes('Showing {totalRows'), 'Preserve status updates and pagination'],
  [migration.includes("'support_ticket'"), 'Migration must allow support_ticket service type'],
  [migration.includes('service_enquiry_messages'), 'Migration must provide unified support messages'],
  [migration.includes('service_enquiry_attachments'), 'Migration must provide unified support attachments'],
];

const failed = checks.filter(([ok]) => !ok).map(([, message]) => message);
if (failed.length) {
  console.error(failed.join('\n'));
  process.exit(1);
}
console.log('Service Enquiries unification regression passed.');
