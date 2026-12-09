import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { CustomerAnimatedSearchInput } from '@/components/customer-animated-search-input';
import { Platform, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/ui';
import { palette, roleTheme } from '@/lib/theme';

type Category = 'Popular' | 'Policies' | 'Vehicles' | 'Claims' | 'Account';
type Faq = { id: string; category: Exclude<Category, 'Popular'>; question: string; answer: string; popular?: boolean };
const categories: Category[] = ['Popular', 'Policies', 'Vehicles', 'Claims', 'Account'];

// Answers describe existing Customer App journeys only. Do not promise an
// automated renewal, notification, claim settlement or policy correction.
const faqs: Faq[] = [
  { id: 'policy-copy', category: 'Policies', popular: true, question: 'How can I view or download my insurance policy?', answer: 'Open Policies, select your policy, and check the available policy documents for the view or download option.' },
  { id: 'policy-expiry', category: 'Policies', question: 'Where can I check my policy expiry date?', answer: 'Open Policies and select your insurance policy to see the coverage start and expiry dates.' },
  { id: 'policy-correction', category: 'Policies', question: 'What if my policy details are incorrect?', answer: 'Open Support and create a Policy Support ticket. Describe the correction and attach supporting documents if requested. Any insurer-issued change needs confirmation.' },
  { id: 'policy-covers', category: 'Policies', question: 'What is comprehensive vs third-party insurance?', answer: 'Third-party insurance addresses covered third-party liabilities. A comprehensive policy also includes own-damage protection, subject to the policy terms, exclusions and deductibles.' },
  { id: 'policy-endorsement', category: 'Policies', question: 'How do I request a policy endorsement?', answer: 'Open Support and choose Policy Support or Endorsement. Share the correction needed and follow up through your support request. INSUREIT does not change an insurer-issued policy automatically.' },
  { id: 'insurance-terms', category: 'Policies', question: 'What are IDV, NCB and a deductible?', answer: 'IDV is the vehicle’s insured declared value. NCB is a no-claim discount when applicable. A deductible is the amount you bear under your policy terms.' },
  { id: 'add-vehicle', category: 'Vehicles', popular: true, question: 'How do I add a vehicle to my account?', answer: 'Open Vehicles and choose Add Vehicle. Enter the vehicle details requested by the app and follow the steps to save.' },
  { id: 'vehicle-missing', category: 'Vehicles', question: 'Why are my vehicle details not showing?', answer: 'Confirm the registration number and entered vehicle information. If the vehicle still cannot be found, create a support ticket.' },
  { id: 'renewal', category: 'Policies', popular: true, question: 'How can I renew my insurance policy?', answer: 'Open the relevant policy or the renewal section, if available. Review the renewal options shown or contact Support for assistance.' },
  { id: 'renewal-reminder', category: 'Policies', question: 'Will I get a reminder before my policy expires?', answer: 'You can check your expiry date under Policies. Check Notifications for available reminders; delivery depends on enabled services and notification settings.' },
  { id: 'claim-create', category: 'Claims', question: 'How do I register a new insurance claim?', answer: 'Open Claims, start a claim and provide the incident and policy information requested in the app. Follow the submission steps.' },
  { id: 'claim-track', category: 'Claims', popular: true, question: 'How can I track my claim status?', answer: 'Open Claims, select your claim, and follow its journey card for available status, document, survey and settlement updates.' },
  { id: 'claim-upload', category: 'Claims', question: 'How do I upload claim documents?', answer: 'Open your claim and choose Upload Documents when available. Add photos or files as requested for the claim stage.' },
  { id: 'claim-documents', category: 'Claims', question: 'What documents are required for a claim?', answer: 'Requirements depend on the insurer and type of claim. Check the Upload Documents checklist for the documents requested at your current claim stage.' },
  { id: 'claim-approval', category: 'Claims', question: 'How long does claim approval take?', answer: 'Timelines vary with the insurer, documents, assessment and survey. Follow the claim journey for its current stage.' },
  { id: 'claim-manager', category: 'Claims', question: 'How do I contact my claim manager?', answer: 'Create a claim support ticket and select the related claim, so the request can be routed to the claim’s current manager.' },
  { id: 'cashless-claim', category: 'Claims', question: 'What is a cashless claim?', answer: 'For eligible claims at a network garage, approved repair costs can be settled directly with the insurer. Deductibles, exclusions and non-covered expenses may still apply.' },
  { id: 'accident', category: 'Claims', question: 'What should I do immediately after an accident?', answer: 'Prioritize safety and emergency services where needed. Document the incident and notify the insurer promptly. Use Claims or Report Accident to begin the applicable process.' },
  { id: 'claim-delay', category: 'Claims', question: 'Why is my claim taking longer than expected?', answer: 'Verification, surveys, documents and insurer approvals can affect timelines. Check the claim journey or raise a claim support ticket for an update.' },
  { id: 'account-update', category: 'Account', question: 'How can I update my profile details?', answer: 'Open Profile to check the available account settings. For details that cannot be changed there, contact Support.' },
  { id: 'account-login', category: 'Account', question: 'What if I cannot log in?', answer: 'Use Forgot Password on the login screen if applicable. If you still cannot access your account, contact INSUREIT Support. Never share your password or OTP.' },
  { id: 'support-ticket', category: 'Account', question: 'How do I create and track a support ticket?', answer: 'Open Support, choose the relevant help topic and create a ticket. You can view your requests and their status in Support.' },
];

export default function HelpFaqsScreen() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<Category>('Popular');
  const [open, setOpen] = useState<string | null>('policy-copy');
  const normalizedQuery = query.trim().toLowerCase();
  const items = useMemo(() => faqs.filter(item => (
    normalizedQuery
      ? (item.question + ' ' + item.answer + ' ' + item.category).toLowerCase().includes(normalizedQuery)
      : category === 'Popular' ? item.popular : item.category === category
  )), [category, normalizedQuery]);

  return <Screen title="Help & FAQs" showTitleHeader={false} topSpacing="customer-register">
    <View style={styles.heading}><Text style={styles.title}>Help & FAQs</Text></View>
    <View style={styles.search}>
      <MaterialCommunityIcons name="magnify" size={20} color={palette.slate} />
      <CustomerAnimatedSearchInput value={query} onChangeText={setQuery} placeholder="Search FAQs or topics" idleHints={["Search FAQs or topics", "Search by question", "Search help topics"]} style={styles.searchInput} />
    </View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={styles.categoryScroller} contentContainerStyle={styles.categoryChips} accessibilityLabel="FAQ categories">
      {categories.map(item => <Pressable key={item} accessibilityRole="button" accessibilityLabel={item + ' questions'} accessibilityState={{selected: category === item}} onPress={() => { setCategory(item); setOpen(null); setQuery(''); }} style={[styles.categoryChip, category === item && styles.categoryChipSelected]}>
        <Text style={[styles.categoryText, category === item && styles.categoryTextSelected]}>{item}</Text>
      </Pressable>)}
    </ScrollView>
    {normalizedQuery ? <Text style={styles.searchNote}>Showing results across all help topics</Text> : null}
    <View style={styles.list}>
      {items.map(item => {
        const expanded = open === item.id;
        return <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={item.question} accessibilityState={{expanded}} onPress={() => setOpen(expanded ? null : item.id)} style={styles.faq}>
          <View style={styles.faqTop}><View style={styles.questionIcon}><MaterialCommunityIcons name="help" size={16} color="#FFFFFF" /></View><Text style={styles.question}>{item.question}</Text><MaterialCommunityIcons name={expanded ? 'chevron-up' : 'chevron-down'} size={20} color={palette.slate} /></View>
          {expanded ? <Text style={styles.answer}>{item.answer}</Text> : null}
        </Pressable>;
      })}
    </View>
    {!items.length ? <Text style={styles.empty}>No help topics match that search or category.</Text> : null}
    <View style={styles.helpCard}>
      <View style={styles.helpIcon}><MaterialCommunityIcons name="headset" size={26} color={roleTheme.customer.accent} /></View>
      <Text style={styles.helpTitle}>Still need help?</Text>
      <Text style={styles.helpBody}>Our support team is here to help with policies, vehicles and claims.</Text>
      <View style={styles.helpActions}>
        <Pressable accessibilityRole="button" onPress={() => void Linking.openURL('tel:+916264911014')} style={styles.chatButton}><MaterialCommunityIcons name="phone-outline" size={16} color={roleTheme.customer.accent} /><Text style={styles.chatText}>Call us</Text></Pressable>
        <Pressable accessibilityRole="button" onPress={() => router.push('/customer/raise-support-ticket')} style={styles.ticketButton}><MaterialCommunityIcons name="plus" size={16} color="#FFFFFF" /><Text style={styles.ticketText}>Create ticket</Text></Pressable>
      </View>
    </View>
  </Screen>;
}

const styles = StyleSheet.create({
  heading: { marginTop: 0, marginBottom: 6 },
  title: { color: palette.ink, fontSize: 23, fontWeight: Platform.OS === 'ios' ? '500' : '900' },
  search: { height: 48, borderRadius: 14, borderWidth: 1, borderColor: '#DCE8F4', backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 11, marginBottom: 12 },
  searchInput: { flex: 1, color: palette.ink, fontSize: 12, fontWeight: Platform.OS === 'ios' ? '400' : '700' },
  categoryScroller: { height: 48, maxHeight: 48, flexGrow: 0, flexShrink: 0, alignSelf: 'stretch' },
  categoryChips: { gap: 8, paddingRight: 14, paddingBottom: 8, alignItems: 'center' },
  categoryChip: { height: 38, minHeight: 38, borderRadius: 20, paddingHorizontal: 15, borderWidth: 1, borderColor: '#D6E3F1', backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  categoryChipSelected: { backgroundColor: roleTheme.customer.accent, borderColor: roleTheme.customer.accent },
  categoryText: { color: '#36516F', fontSize: 11, fontWeight: '700' },
  categoryTextSelected: { color: '#FFFFFF' },
  searchNote: { fontSize: 10, color: palette.slate, marginBottom: 9, marginLeft: 3 },
  list: { gap: 8 },
  faq: { borderRadius: 15, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DCE8F4', padding: 11 },
  faqTop: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  questionIcon: { width: 26, height: 26, borderRadius: 13, backgroundColor: roleTheme.customer.accent, alignItems: 'center', justifyContent: 'center' },
  question: { flex: 1, color: palette.ink, fontSize: 12, lineHeight: 16, fontWeight: Platform.OS === 'ios' ? '400' : '900' },
  answer: { color: palette.slate, fontSize: 11, lineHeight: 16, fontWeight: Platform.OS === 'ios' ? '400' : '700', marginLeft: 35, marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#E5ECF5' },
  empty: { color: palette.slate, textAlign: 'center', marginVertical: 20, fontSize: 12, fontWeight: Platform.OS === 'ios' ? '400' : '700' },
  helpCard: { alignItems: 'center', borderRadius: 19, backgroundColor: '#F0F6FF', borderWidth: 1, borderColor: '#D1E1FA', padding: 16, marginTop: 14, marginBottom: 8 },
  helpIcon: { width: 48, height: 48, borderRadius: 16, backgroundColor: '#E8F8F0', alignItems: 'center', justifyContent: 'center' },
  helpTitle: { color: palette.navy, fontSize: 17, fontWeight: Platform.OS === 'ios' ? '500' : '900', marginTop: 8 },
  helpBody: { color: palette.slate, fontSize: 11, lineHeight: 16, fontWeight: Platform.OS === 'ios' ? '400' : '700', textAlign: 'center', marginTop: 3 },
  helpActions: { flexDirection: 'row', gap: 8, width: '100%', marginTop: 13 },
  chatButton: { flex: 1, height: 39, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#BFEBD0', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  chatText: { color: roleTheme.customer.accent, fontSize: 10.5, fontWeight: Platform.OS === 'ios' ? '400' : '900' },
  ticketButton: { flex: 1, height: 39, borderRadius: 12, backgroundColor: roleTheme.customer.accent, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  ticketText: { color: '#FFFFFF', fontSize: 10.5, fontWeight: Platform.OS === 'ios' ? '400' : '900' },
});
