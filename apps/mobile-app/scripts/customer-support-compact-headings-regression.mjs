import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const faq = read('app/customer/help-faqs.tsx');
const ticket = read('app/customer/raise-support-ticket.tsx');
const support = read('app/customer/support.tsx');
const wrapper = read('components/customer-aware-ui.tsx');

for (const [name, source] of [['Help & FAQs', faq], ['Raise a Support Ticket / Report a Problem', ticket], ['Support', support]]) {
  assert.equal((source.match(/topSpacing="customer-register"/g) || []).length, 1, name + ' must opt in to the existing compact Customer header');
  if (name !== 'Support') assert.ok(source.includes('marginTop: 0, marginBottom: 6'), name + ' should compact the title-to-content gap');
  assert.ok(!source.includes('styles.sub}'), name + ' must not render heading subtitles');
}
assert.ok(faq.includes('<Text style={styles.title}>Help & FAQs</Text>'));
assert.ok(!faq.includes('Answers for your claim journey.'));
assert.ok(faq.includes("CustomerAnimatedSearchInput"));
assert.ok(faq.includes('Create ticket'));
assert.ok(ticket.includes('{reportKind ? reportTitle : "Raise a Support Ticket"}'));
assert.ok(ticket.includes("reportKind === 'fraud' ? 'Report suspicious activity' : 'Report a Problem'"));
assert.ok(!ticket.includes('Tell us what you need and we’ll route it to your claim manager.'));
assert.ok(!ticket.includes('Describe the issue for INSUREIT support.'));
assert.ok(ticket.includes('<Text style={reportStyles.privacyText}>Never include passwords, OTPs, payment PINs or unlock patterns. Review attachments for sensitive information.</Text>'));
assert.ok(ticket.includes("reportStyles.upload") && ticket.includes("void pickFile()"));
assert.ok(ticket.includes('disabled={submitting}'));
assert.ok(support.includes('<View style={styles.contactActions}>'), 'Support uses compact contact action grid');
assert.ok(!support.includes('Fast help for every mile.'));
assert.ok(support.includes('<Text style={styles.supportTitle}>Explore Support</Text>'), 'Support uses the approved Explore Support heading');
assert.ok(!support.includes('styles.hero'), 'Remove oversized Support hero and promotional section');
assert.ok(wrapper.includes("case 'customer-register':"));
assert.ok(wrapper.includes('return 66;'));
assert.ok(wrapper.includes('height: insets.top + 58'));
console.log('Customer Support/FAQ/Report compact headings and retained safety guidance regression passed.');

assert.ok(support.includes('Help &amp; Support') && !support.includes('How can we help you today?'));
assert.match(support, /helpBanner: \{[^\n]*minHeight: 62/);
assert.match(support, /searchBox: \{ minHeight: 44/);

const artwork = read('components/customer-support-artwork.tsx');
assert.ok(!support.includes('MaterialCommunityIcons') && !support.includes('helpSubtitle'));
for (const kind of ['phone','mail','message','faq','claim','policy','upload','endorsement']) assert.ok(support.includes("icon: '" + kind + "' as const"));
for (const kind of ['headset','search','plus']) assert.ok(support.includes('kind="' + kind + '"'));
assert.ok(artwork.includes('LinearGradient') && artwork.includes('Ellipse'));
