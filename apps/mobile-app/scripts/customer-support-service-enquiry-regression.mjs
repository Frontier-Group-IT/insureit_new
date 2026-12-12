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

const reportStart = raise.indexOf("{reportKind ? <View style={reportStyles.card}>");
const reportEnd = raise.indexOf('</View> : <>', reportStart);
if (reportStart < 0 || reportEnd < reportStart) throw new Error('Both recognized report modes must use one shared reference layout');
const appReport = raise.slice(reportStart, reportEnd);
const referenceChecks = [
  [raise.includes("reportMode === 'app' || reportMode === 'fraud' ? reportMode : null"), 'Only app and fraud modes select the shared report form'],
  [raise.includes("reportKind === 'fraud' ? 'Report suspicious activity' : 'Report a Problem'"), 'Fraud and app retain distinct page titles'],
  [appReport.includes(`reportKind === 'fraud' ? "Describe the suspicious activity and what happened." : "Describe what happened and how to reproduce the issue"`), 'Fraud-specific helper text and existing app helper retained'],
  [raise.includes("reportKind === 'fraud' ? '[Fraud report] ' : '[App problem] '") && raise.includes('reportKind, platform: Platform.OS'), 'Fraud and app report metadata and subject prefixes remain distinct'],
  [raise.includes("category: reportKind ? 'other' : category") && raise.includes('reportKind ? null : claims.find'), 'Both report modes retain existing claim-free routing'],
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
console.log('Customer app and fraud report shared reference layout and unchanged handler contracts passed.');

const attachmentChecks = [
  [appReport.includes('Tap to replace file') && appReport.includes('Tap to upload a file'), 'Upload remains a distinct select/replace control'],
  [appReport.includes("accessibilityLabel={'Open ' + file.name}") && appReport.includes('void openSelectedAttachment()') && appReport.includes('{file.name}'), 'Filename opens the selected local attachment'],
  [appReport.includes('Remove selected attachment') && appReport.includes('setAttachmentPreview(null); setFile(null);') && appReport.includes('trash-can-outline'), 'Remove clears pending attachment and preview'],
  [appReport.includes('disabled={submitting}') && raise.includes('if (!file || submitting) return;'), 'No attachment mutations/opening during submission'],
  [appReport.includes('source={{ uri: attachmentPreview.uri }}') && appReport.includes('Close document preview'), 'Local image modal uses selected URI and supports dismissal'],
  [raise.includes('FileSystem.getContentUriAsync(file.uri)') && raise.includes('Linking.openURL(uri)') && raise.includes('Share.share({ url: file.uri, title: file.name })'), 'PDF opening attempts use existing platform capabilities'],
  [raise.includes('The attachment is still selected.') && raise.includes('The attachment remains selected.'), 'Preview errors preserve attachment'],
  [raise.includes('if (file) {') && raise.includes('fetch(file.uri)') && raise.includes(".from('support-ticket-files').upload"), 'Only selected attachment is uploaded on submit'],
  [!raise.includes(".from('support-ticket-files').remove"), 'Draft removal does not delete cloud files'],
];
const attachmentFailed = attachmentChecks.filter(([ok]) => !ok).map(([, message]) => message);
if (attachmentFailed.length) throw new Error(attachmentFailed.join('\n'));
console.log('Customer app and fraud report local attachment controls regression passed.');
