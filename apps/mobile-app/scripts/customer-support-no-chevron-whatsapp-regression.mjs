import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const support = readFileSync(new URL('../app/customer/support.tsx', import.meta.url), 'utf8');
for (const removed of ['styles.quickChevron', 'quickChevron:', 'WhatsApp', 'wa.me/', 'name="whatsapp"']) {
  assert.ok(!support.includes(removed), 'Support must not include ' + removed);
}
assert.match(support, /<View style=\{styles\.contactActions\}>/, 'Contact actions replace the removed policy promotion card');
assert.match(support, /quickHelp\.map\(\(item\) => \(/);
assert.match(support, /<Pressable key=\{item\.title\} accessibilityRole="button" accessibilityLabel=\{item\.title\} onPress=/);
assert.doesNotMatch(support, /name="chevron-right"/, 'Support category cards have no arrows');
assert.ok(!support.includes('styles.quickTile'), 'Old two-column tiles are removed');
for (const action of ['Call Us', 'Email Help', 'Message Us', 'FAQs']) assert.ok(support.includes("title: '" + action + "'"), 'Contact action retained: ' + action);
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

assert.match(support, /supportRows: \{ flexDirection: 'column'/);
assert.match(support, /supportRow: \{ width: '100%'[^\n]*minHeight: 60[^\n]*backgroundColor: '#FFFFFF'/);
assert.match(support, /contactAction: \{[^\n]*backgroundColor: '#FFFFFF'/);
assert.match(support, /ticketCard: \{[^\n]*backgroundColor: '#FFFFFF'/);
assert.match(support, /ticketBanner: \{[^\n]*backgroundColor: '#102D58'/);
assert.equal((support.match(/>Raise Ticket<\/Text>/g) ?? []).length, 1);
assert.match(support, /matchesActivity\(ticket.status, activityFilter\)/);
assert.match(support, /matchesActivity\(item.status, activityFilter\)/);
assert.match(support, /accessibilityState=\{\{ selected: active \}\}/);
assert.match(support, /placeholder="Search tickets or enquiries"/);
assert.match(support, /\.eq\('customer_id', customer.id\)/);
const expression = support.match(/function matchesActivity\(status: string, filter: ActivityFilter\) \{ return ([^;]+); \}/);
assert.ok(expression);
const matches = new Function('status', 'filter', 'return ' + expression[1]);
for (const status of ['open', 'in_progress', 'resolved', 'closed']) {
  assert.equal(matches(status, 'all'), true);
  assert.equal(matches(status, 'open'), status === 'open');
  assert.equal(matches(status, 'in_progress'), status === 'in_progress');
  assert.equal(matches(status, 'resolved'), status === 'resolved' || status === 'closed');
}
console.log('Customer Support white single-column cards and status filter contracts passed.');
