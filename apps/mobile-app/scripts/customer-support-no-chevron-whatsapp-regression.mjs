import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const support = readFileSync(new URL('../app/customer/support.tsx', import.meta.url), 'utf8');
for (const removed of ['name="chevron-right"', 'styles.quickChevron', 'quickChevron:', 'WhatsApp', 'wa.me/', 'name="whatsapp"']) {
  assert.ok(!support.includes(removed), 'Support must not include ' + removed);
}
assert.match(support, /accessibilityLabel="Ask for policy help" onPress=\{\(\) => router\.push/);
assert.match(support, /quickHelp\.map\(\(item\) => \(/);
assert.match(support, /<Pressable key=\{item\.title\} accessibilityRole="button" onPress=/);
assert.match(support, /filteredEnquiries\.map\(\(item\) => \(/);
assert.match(support, /filteredTickets\.map\(\(ticket\) => \(/);
assert.match(support, /router\.push\(\{ pathname: '\/customer\/support-ticket-detail'/);
assert.match(support, /item\.service_type === 'support_ticket' \? '\/customer\/support-ticket-detail' : '\/customer\/service-enquiry-detail'/);
assert.match(support, /onPress=\{\(\) => void callPhone\(fallbackPhone\)\}/);
assert.match(support, /async function callPhone\(phone: string\)/);
assert.match(support, /Linking\.openURL\(`tel:/);
assert.match(support, /router\.push\('\/customer\/help-faqs'\)/);
console.log('Customer Support card navigation, Call action and arrow/WhatsApp removal verified.');
