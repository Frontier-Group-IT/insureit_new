import { formatAppDate } from '@/lib/indian-date';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { CustomerAnimatedSearchInput } from '@/components/customer-animated-search-input';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { EmptyState, LoadingState, Message, Screen } from '@/components/ui';
import { getCurrentSession, getCustomerForUser } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { palette, roleTheme } from '@/lib/theme';
import type { Claim, SupportTicket } from '@/lib/types';

type ServiceEnquiry = {
  id: string;
  enquiry_no: string;
  service_type: 'insurance_quote' | 'challan_assistance' | 'support_ticket';
  subject: string;
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  created_at: string;
  updated_at: string;
};

const fallbackPhone = '+919355500571';

const quickHelp = [
  { title: 'Claim Support', body: 'Track claims, status, and settlement help', icon: 'shield-check-outline' as const, category: 'claim' },
  { title: 'Policy Support', body: 'Policy details, changes, and endorsements', icon: 'file-document-edit-outline' as const, category: 'policy' },
  { title: 'Upload Help', body: 'Documents and file upload assistance', icon: 'cloud-upload-outline' as const, category: 'documents' },
  { title: 'Endorsement', body: 'Request policy detail or ownership changes', icon: 'shield-edit-outline' as const, category: 'policy' },
];

export default function SupportScreen() {
  const router = useRouter();
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [enquiries, setEnquiries] = useState<ServiceEnquiry[]>([]);
  const [claims, setClaims] = useState<Claim[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    setMessage('');
    const session = await getCurrentSession();
    if (!session?.user) return router.replace('/login');
    const customer = await getCustomerForUser(session.user.id);
    if (!customer) return router.replace('/customer/home');
    const [ticketResult, enquiryResult, claimsResult] = await Promise.all([
      supabase.from('support_tickets').select('*').eq('customer_id', customer.id).order('updated_at', { ascending: false }).limit(10),
      (supabase as any).from('service_enquiries').select('id,enquiry_no,service_type,subject,status,created_at,updated_at').eq('customer_id', customer.id).order('updated_at', { ascending: false }).limit(10),
      supabase.from('claims').select('*').eq('customer_id', customer.id).order('updated_at', { ascending: false }),
    ]);
    if (ticketResult.error || enquiryResult.error) setMessage('Your support activity could not be loaded right now. Please try again shortly.');
    setTickets(ticketResult.data ?? []);
    setEnquiries((enquiryResult.data ?? []) as ServiceEnquiry[]);
    setClaims(claimsResult.data ?? []);
    setLoading(false);
  }, [router]);

  useFocusEffect(useCallback(() => {
    setLoading(true);
    void load();
  }, [load]));

  const filteredTickets = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return tickets;
    return tickets.filter((ticket) => `${ticket.ticket_no} ${ticket.subject} ${ticket.category}`.toLowerCase().includes(query));
  }, [search, tickets]);

  const filteredEnquiries = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return enquiries;
    return enquiries.filter((item) => `${item.enquiry_no} ${item.subject} ${item.service_type}`.toLowerCase().includes(query));
  }, [enquiries, search]);

  if (loading) return <Screen title="Support"><LoadingState label="Loading support" /></Screen>;

  return (
    <Screen title="Support" showTitleHeader={false} topSpacing="customer-register">
      {message ? <Message type="error">{message}</Message> : null}

      <View style={styles.searchBox}>
        <MaterialCommunityIcons name="magnify" size={22} color="#193B65" />
        <CustomerAnimatedSearchInput value={search} onChangeText={setSearch} placeholder="Search for help, issue or topic" idleHints={["Search for help, issue or topic", "Search by ticket or enquiry", "Search help and support topics"]} style={styles.searchInput} />
      </View>

      <View style={styles.contactActions}>
        {([
          { title: 'Call Us', icon: 'phone-outline' as const, color: '#059669', tint: '#DDF9EA', action: () => void callPhone(fallbackPhone), hint: 'Call INSUREIT support' },
          { title: 'Email Us', icon: 'email-outline' as const, color: '#168BDB', tint: '#E4F5FF', action: () => router.push({ pathname: '/customer/raise-support-ticket', params: { category: 'other' } }), hint: 'Create a support ticket for email assistance' },
          { title: 'Chat with Us', icon: 'message-text-outline' as const, color: '#059669', tint: '#E0F8EE', action: () => router.push({ pathname: '/customer/raise-support-ticket', params: { category: 'other' } }), hint: 'Create a support ticket to message our team' },
          { title: 'FAQs', icon: 'help-circle-outline' as const, color: '#6D46B7', tint: '#F0E9FF', action: () => router.push('/customer/help-faqs'), hint: 'Read frequently asked questions' },
        ]).map(item => (
          <Pressable key={item.title} accessibilityRole="button" accessibilityLabel={item.title} accessibilityHint={item.hint} onPress={item.action} style={({ pressed }) => [styles.contactAction, pressed && styles.cardPressed]}>
            <View style={[styles.contactActionIcon, { backgroundColor: item.tint }]}>
              <MaterialCommunityIcons name={item.icon} size={25} color={item.color} />
            </View>
            <Text style={styles.contactActionText} numberOfLines={2}>{item.title}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.supportHeading}>
        <View style={styles.headingAccent} />
        <Text style={styles.supportTitle}>Get Support</Text>
      </View>

      <View style={styles.supportRows}>
        {quickHelp.map((item) => (
          <Pressable key={item.title} accessibilityRole="button" accessibilityLabel={item.title} onPress={() => router.push({ pathname: '/customer/raise-support-ticket', params: { category: item.category } })} style={({ pressed }) => [styles.supportRow, pressed && styles.cardPressed]}>
            <View style={styles.supportRowIcon}>
              <MaterialCommunityIcons name={item.icon} size={23} color="#1491D0" />
            </View>
            <View style={styles.supportRowCopy}>
              <Text style={styles.supportRowTitle}>{item.title}</Text>
              <Text style={styles.supportRowBody} numberOfLines={2}>{item.body}</Text>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={20} color="#14345E" />
          </Pressable>
        ))}
      </View>

      <View style={styles.ticketBanner}>
        <View style={styles.ticketBannerIllustration}>
          <MaterialCommunityIcons name="clipboard-check-outline" size={40} color="#0B82C6" />
          <MaterialCommunityIcons name="shield-check" size={24} color="#0577BC" style={styles.bannerShield} />
        </View>
        <View style={styles.ticketBannerCopy}>
          <Text style={styles.ticketBannerTitle}>Still need help?</Text>
          <Text style={styles.ticketBannerBody}>Raise a support ticket and our team will get back to you soon.</Text>
        </View>
        <Pressable accessibilityRole="button" onPress={() => router.push('/customer/raise-support-ticket')} style={styles.bannerButton}>
          <MaterialCommunityIcons name="plus" size={15} color="#FFFFFF" />
          <Text style={styles.bannerButtonText}>Raise Ticket</Text>
        </Pressable>
      </View>

      <View style={styles.sectionTop}>
        <View><Text style={styles.sectionEyebrow}>Your activity</Text><Text style={styles.sectionTitle}>Requests & tickets</Text></View>
        <Pressable accessibilityRole="button" onPress={() => router.push('/customer/raise-support-ticket')} style={styles.raiseSmall}><MaterialCommunityIcons name="plus" size={16} color="#FFFFFF" /><Text style={styles.raiseSmallText}>Raise ticket</Text></Pressable>
      </View>

      {filteredEnquiries.map((item) => (
        <Pressable key={item.id} accessibilityRole="button" onPress={() => router.push({ pathname: item.service_type === 'support_ticket' ? '/customer/support-ticket-detail' : '/customer/service-enquiry-detail', params: { id: item.id } })} style={({ pressed }) => [styles.ticketCard, pressed && styles.cardPressed]}>
          <View style={[styles.ticketIcon, { backgroundColor: item.service_type === 'insurance_quote' ? '#EEF5FF' : '#EAF9F7' }]}><MaterialCommunityIcons name={item.service_type === 'insurance_quote' ? 'file-document-edit-outline' : 'ticket-confirmation-outline'} size={20} color={item.service_type === 'insurance_quote' ? '#0B63CE' : '#0F9F9A'} /></View>
          <View style={styles.ticketCopy}><View style={styles.ticketTitleRow}><Text style={styles.ticketNo}>{item.enquiry_no}</Text><View style={[styles.ticketStatus, { backgroundColor: ticketTone(item.status).soft }]}><Text style={[styles.ticketStatusText, { color: ticketTone(item.status).accent }]}>{statusLabel(item.status)}</Text></View></View><Text style={styles.ticketSubject} numberOfLines={1}>{item.service_type === 'support_ticket' ? item.subject : item.service_type === 'insurance_quote' ? 'Insurance Quote' : 'Challan Assistance'}</Text><Text style={styles.ticketMeta}>{formatDate(item.updated_at ?? item.created_at)}</Text></View>
        </Pressable>
      ))}

      {filteredTickets.map((ticket) => (
        <Pressable key={ticket.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/customer/support-ticket-detail', params: { id: ticket.id } })} style={({ pressed }) => [styles.ticketCard, pressed && styles.cardPressed]}>
          <View style={[styles.ticketIcon, { backgroundColor: ticketTone(ticket.status).soft }]}><MaterialCommunityIcons name={categoryIcon(ticket.category)} size={20} color={ticketTone(ticket.status).accent} /></View>
          <View style={styles.ticketCopy}><View style={styles.ticketTitleRow}><Text style={styles.ticketNo}>{ticket.ticket_no}</Text><View style={[styles.ticketStatus, { backgroundColor: ticketTone(ticket.status).soft }]}><Text style={[styles.ticketStatusText, { color: ticketTone(ticket.status).accent }]}>{statusLabel(ticket.status)}</Text></View></View><Text style={styles.ticketSubject} numberOfLines={1}>{ticket.subject}</Text><Text style={styles.ticketMeta}>{formatDate(ticket.updated_at ?? ticket.created_at)}</Text></View>
        </Pressable>
      ))}

      {!filteredEnquiries.length && !filteredTickets.length ? <EmptyState title={search ? 'No matching activity' : 'No support activity yet'} body={search ? 'Try a different request number or topic.' : 'Your quote, challan and support requests will appear here.'} /> : null}

      {claims.length === 0 ? <Text style={styles.claimHint}>Add a claim first to route claim-specific support directly to its manager.</Text> : null}
    </Screen>
  );
}

function categoryIcon(category: SupportTicket['category']): keyof typeof MaterialCommunityIcons.glyphMap { return category === 'policy' ? 'file-document-edit-outline' : category === 'documents' ? 'cloud-upload-outline' : category === 'roadside' ? 'car-wrench' : category === 'other' ? 'message-question-outline' : 'shield-check-outline'; }
function ticketTone(status: SupportTicket['status']) { return status === 'resolved' || status === 'closed' ? { accent: '#12805C', soft: '#E8F8F0' } : status === 'in_progress' ? { accent: '#0B63CE', soft: '#EEF5FF' } : { accent: '#B7791F', soft: '#FFF4E2' }; }
function statusLabel(status: SupportTicket['status']) { return status === 'in_progress' ? 'In progress' : status === 'resolved' ? 'Resolved' : status === 'closed' ? 'Closed' : 'Open'; }
function formatDate(value?: string) { return formatAppDate(value, 'Today'); }
async function callPhone(phone: string) { await Linking.openURL(`tel:${phone.replace(/\s+/g, '')}`); }

const styles = StyleSheet.create({
  searchBox: { minHeight: 49, borderRadius: 26, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DFEAF5', paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12, shadowColor: '#1A4E83', shadowOpacity: .07, shadowRadius: 10, elevation: 2 },
  searchInput: { flex: 1, minWidth: 0, color: palette.ink, fontSize: 12, fontWeight: '500' },
  contactActions: { flexDirection: 'row', gap: 7, marginBottom: 19 },
  contactAction: { flex: 1, minWidth: 0, minHeight: 84, borderRadius: 15, backgroundColor: '#FFFFFF', paddingHorizontal: 3, paddingVertical: 9, alignItems: 'center', justifyContent: 'center', gap: 6, shadowColor: '#1A4E83', shadowOpacity: .09, shadowRadius: 9, elevation: 2 },
  contactActionIcon: { width: 41, height: 41, alignItems: 'center', justifyContent: 'center', borderRadius: 13 },
  contactActionText: { color: '#0B234A', fontSize: 10.5, fontWeight: '700', textAlign: 'center', lineHeight: 13 },
  supportHeading: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 11 },
  headingAccent: { height: 23, width: 4, borderRadius: 5, backgroundColor: '#19C5E5' },
  supportTitle: { color: '#0B234A', fontSize: 19, fontWeight: '800' },
  supportRows: { gap: 8, marginBottom: 15 },
  supportRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 65, borderRadius: 13, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5EEF7', shadowColor: '#174A76', shadowOpacity: .06, shadowRadius: 7, elevation: 1 },
  supportRowIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#E9F7FF', alignItems: 'center', justifyContent: 'center' },
  supportRowCopy: { flex: 1, minWidth: 0, gap: 2 },
  supportRowTitle: { color: '#0B234A', fontSize: 12.5, fontWeight: '800' },
  supportRowBody: { color: '#687789', fontSize: 10, lineHeight: 13 },
  ticketBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 16, backgroundColor: '#D9F8FF', borderWidth: 1, borderColor: '#B5EEF8', paddingHorizontal: 10, paddingVertical: 11, marginBottom: 20 },
  ticketBannerIllustration: { width: 52, height: 51, alignItems: 'center', justifyContent: 'center' },
  bannerShield: { position: 'absolute', bottom: 0, right: 0 },
  ticketBannerCopy: { flex: 1, minWidth: 0 },
  ticketBannerTitle: { color: '#0B234A', fontWeight: '800', fontSize: 12.5 },
  ticketBannerBody: { color: '#415A73', fontSize: 9.5, lineHeight: 13, marginTop: 2 },
  bannerButton: { minHeight: 34, borderRadius: 10, backgroundColor: '#103B78', paddingHorizontal: 8, flexDirection: 'row', gap: 3, alignItems: 'center', justifyContent: 'center' },
  bannerButtonText: { color: '#FFFFFF', fontSize: 9, fontWeight: '800' },
  sectionTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  sectionEyebrow: { color: palette.slate, fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: .4 },
  sectionTitle: { color: palette.navy, fontSize: 15.5, fontWeight: '800', marginTop: 2 },
  raiseSmall: { minHeight: 33, borderRadius: 10, backgroundColor: roleTheme.customer.accent, paddingHorizontal: 9, flexDirection: 'row', alignItems: 'center', gap: 3 },
  raiseSmallText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  ticketCard: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DCE8F4', padding: 11, marginBottom: 8 },
  ticketIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  ticketCopy: { flex: 1, minWidth: 0 },
  ticketTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  ticketNo: { color: palette.navy, fontSize: 11.5, fontWeight: '800' },
  ticketStatus: { borderRadius: 8, paddingHorizontal: 7, paddingVertical: 3 },
  ticketStatusText: { fontSize: 8.5, fontWeight: '800' },
  ticketSubject: { color: palette.ink, fontSize: 11.5, fontWeight: '800', marginTop: 3 },
  ticketMeta: { color: palette.slate, fontSize: 9.8, fontWeight: '700', marginTop: 2 },
  cardPressed: { opacity: 0.72 },
  claimHint: { color: palette.slate, fontSize: 10.5, lineHeight: 15, fontWeight: '500', marginTop: 8, textAlign: 'center' },
});
