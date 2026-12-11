import fs from 'node:fs';

const raise = fs.readFileSync(new URL('../app/customer/raise-support-ticket.tsx', import.meta.url), 'utf8');
const detail = fs.readFileSync(new URL('../app/customer/support-ticket-detail.tsx', import.meta.url), 'utf8');

const checks = [
  [raise.includes(".from('service_enquiries')"), 'Raise Support Ticket must insert into service_enquiries'],
  [raise.includes("service_type: 'support_ticket'"), 'Support requests must use service_type=support_ticket'],
  [raise.includes(".from('service_enquiry_attachments')"), 'Support attachments must use service_enquiry_attachments'],
  [!raise.includes(".from('support_tickets').insert"), 'New support tickets must not insert into legacy support_tickets'],
  [detail.includes(".from('service_enquiries')"), 'Ticket detail must load from service_enquiries'],
  [detail.includes(".from('service_enquiry_messages')"), 'Ticket conversation must use service_enquiry_messages'],
];

const failed = checks.filter(([ok]) => !ok).map(([, message]) => message);
if (failed.length) {
  console.error(failed.join('\n'));
  process.exit(1);
}
console.log('Customer support -> Service Enquiries regression passed.');

const appReport = raise.slice(raise.indexOf("{reportKind === 'app' ? <View"), raise.indexOf('</View> : <>'));
const referenceChecks = [
  [appReport.includes('reportSteps.map') && appReport.includes('reportStyles.connector'), 'App report has connected four-step progress'],
  [raise.includes("['Priority', 'Subject', 'Details', 'Attachment'] as const"), 'Reference progress labels retained'],
  [appReport.includes("(['low', 'medium', 'high'] as const)") && appReport.includes('setPriority(item)') && appReport.includes('selected: active'), 'Priority buttons preserve selection and accessibility'],
  [appReport.includes('value={subject} onChangeText={setSubject}') && appReport.includes('maxLength={120}') && appReport.includes('{subject.length}/120'), 'Subject and inline count use existing state'],
  [appReport.includes('value={description} onChangeText={setDescription}') && appReport.includes('maxLength={2000}') && appReport.includes('{description.length}/2000'), 'Description and inline count use existing state'],
  [appReport.includes('Never include passwords, OTPs, payment PINs or unlock patterns. Review attachments for sensitive information.'), 'Full privacy guidance preserved'],
  [appReport.includes('void pickFile()') && appReport.includes('Max 5 MB') && appReport.includes('file.name'), 'Original attachment handler and file limit retained'],
  [appReport.includes('disabled={submitting}') && appReport.includes('void submit()'), 'Original submit handler and duplicate guard retained'],
  [appReport.includes('<ReportGradient />') && appReport.includes('send-outline'), 'Reference gradient and submit artwork'],
  [raise.includes('!reportKind ? <View style={styles.claimCard}>') && raise.includes('styles.formCard'), 'Other ticket modes preserve legacy layout'],
];
const referenceFailed = referenceChecks.filter(([ok]) => !ok).map(([, message]) => message);
if (referenceFailed.length) throw new Error(referenceFailed.join('\n'));
console.log('Customer Report a Problem reference layout and unchanged handler contracts passed.');
