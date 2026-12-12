import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const support = readFileSync(new URL('../app/customer/support.tsx', import.meta.url), 'utf8');
for (const removed of ['styles.quickChevron', 'quickChevron:', 'WhatsApp', 'wa.me/', 'name="whatsapp"']) {
  assert.ok(!support.includes(removed), 'Support must not include ' + removed);
}
assert.match(support, /<View style=\{styles\.contactActions\}>/, 'Contact actions replace the removed policy promotion card');
assert.match(support, /quickHelp\.map\(\(item\) => \(/);
assert.match(support, /<Pressable key=\{item\.title\} accessibilityRole="button" accessibilityLabel=\{item\.title\} onPress=/);
assert.match(support, /name="chevron-right" size=\{20\}/, 'Support category rows use reference chevrons');
assert.ok(!support.includes('styles.quickTile'), 'Old two-column tiles are removed');
for (const action of ['Call Us', 'Email Us', 'Chat with Us', 'FAQs']) assert.ok(support.includes("title: '" + action + "'"), 'Contact action retained: ' + action);
assert.ok(support.includes('Still need help?') && support.includes('styles.ticketBanner'), 'Compact ticket CTA banner');
assert.match(support, /filteredEnquiries\.map\(\(item\) => \(/);
assert.match(support, /filteredTickets\.map\(\(ticket\) => \(/);
assert.match(support, /router\.push\(\{ pathname: '\/customer\/support-ticket-detail'/);
assert.match(support, /item\.service_type === 'support_ticket' \? '\/customer\/support-ticket-detail' : '\/customer\/service-enquiry-detail'/);
assert.match(support, /action: \(\) => void callPhone\(fallbackPhone\)/, 'Call Us retains working dialer action');
assert.match(support, /onPress=\{item\.action\}/, 'Quick contact buttons invoke their configured actions');
assert.match(support, /async function callPhone\(phone: string\)/);
assert.match(support, /Linking\.openURL\(`tel:/);
assert.match(support, /router\.push\('\/customer\/help-faqs'\)/);
console.log('Customer Support card navigation, Call action and arrow/WhatsApp removal verified.');
