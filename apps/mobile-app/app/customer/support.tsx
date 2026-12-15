import { formatAppDate } from '@/lib/indian-date';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { CustomerAnimatedSearchInput } from '@/components/customer-animated-search-input';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { EmptyState, LoadingState, Message, Screen } from '@/components/ui';
import { getCurrentSession, getCustomerForUser } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { palette } from '@/lib/theme';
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

const activityFilters = [{ key: 'all', label: 'All activity' }, { key: 'open', label: 'Open' }, { key: 'in_progress', label: 'In progress' }, { key: 'resolved', label: 'Resolved' }] as const;
type ActivityFilter = typeof activityFilters[number]['key'];
function matchesActivity(status: string, filter: ActivityFilter) { return filter === 'all' || status === filter || (filter === 'resolved' && status === 'closed'); }

const quickHelp = [
  { title: 'Claim Support', body: 'Track claims, status, and settlement help', icon: 'shield-check-outline' as const, category: 'claim', color: '#0874BD', tint: '#E8F4FF' },
  { title: 'Policy Support', body: 'Policy details, changes, and endorsements', icon: 'file-document-edit-outline' as const, category: 'policy', color: '#00896A', tint: '#E5F6EF' },
  { title: 'Upload Help', body: 'Documents and file upload assistance', icon: 'cloud-upload-outline' as const, category: 'documents', color: '#0874BD', tint: '#E8F4FF' },
  { title: 'Endorsement', body: 'Request policy detail or ownership changes', icon: 'shield-edit-outline' as const, category: 'policy', color: '#7952B3', tint: '#F0EAFC' },
];

export default function SupportScreen() {
  const router = useRouter();
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [enquiries, setEnquiries] = useState<ServiceEnquiry[]>([]);
  const [claims, setClaims] = useState<Claim[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [search, setSearch] = useState('');
  const [activityFilter, setActivityFilter] = useState<ActivityFilter>('all');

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
    return tickets.filter(ticket => matchesActivity(ticket.status, activityFilter) && (!query || `${ticket.ticket_no} ${ticket.subject} ${ticket.category}`.toLowerCase().includes(query)));
  }, [search, tickets, activityFilter]);

  const filteredEnquiries = useMemo(() => {
    const query = search.trim().toLowerCase();
    return enquiries.filter(item => matchesActivity(item.status, activityFilter) && (!query || `${item.enquiry_no} ${item.subject} ${item.service_type}`.toLowerCase().includes(query)));
  }, [enquiries, search, activityFilter]);

  if (loading) return <Screen title="Support"><LoadingState label="Loading support" /></Screen>;

  return (
    <Screen title="Support" showTitleHeader={false} topSpacing="customer-register">
      {message ? <Message type="error">{message}</Message> : null}

      <View style={styles.helpBanner}>
        <View style={styles.helpBannerCopy}>
          <Text accessibilityRole="header" style={styles.helpTitle}>Help &amp; Support</Text>
          <Text style={styles.helpSubtitle}>How can we help you today?</Text>
          <View style={styles.helpAccent} />
        </View>
        <View accessible={false} style={styles.helpArtwork}>
          <MaterialCommunityIcons name="headset" size={43} color="#174F95" />
          <View style={styles.helpArtworkBadge}><MaterialCommunityIcons name="shield-check" size={19} color="#FFFFFF" /></View>
        </View>
      </View>
      <View style={styles.searchBox}>
        <MaterialCommunityIcons name="magnify" size={22} color="#193B65" />
        <CustomerAnimatedSearchInput value={search} onChangeText={setSearch} placeholder="Search tickets or enquiries" idleHints={["Search tickets or enquiries", "Search by request number", "Search by subject"]} style={styles.searchInput} />
      </View>

      <View style={styles.contactActions}>
        {([
          { title: 'Call Us', icon: 'phone-outline' as const, color: '#059669', tint: '#DDF9EA', action: () => void callPhone(fallbackPhone), hint: 'Call INSUREIT support' },
          { title: 'Email Help', icon: 'email-outline' as const, color: '#168BDB', tint: '#E4F5FF', action: () => router.push({ pathname: '/customer/raise-support-ticket', params: { category: 'other' } }), hint: 'Create a support ticket for email assistance' },
          { title: 'Message Us', icon: 'message-text-outline' as const, color: '#059669', tint: '#E0F8EE', action: () => router.push({ pathname: '/customer/raise-support-ticket', params: { category: 'other' } }), hint: 'Create a support ticket to message our team' },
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
        <Text style={styles.supportTitle}>Explore Support</Text>
      </View>

      <View style={styles.supportRows}>
        {quickHelp.map((item) => (
          <Pressable key={item.title} accessibilityRole="button" accessibilityLabel={item.title} onPress={() => router.push({ pathname: '/customer/raise-support-ticket', params: { category: item.category } })} style={({ pressed }) => [styles.supportRow, pressed && styles.cardPressed]}>
            <View style={[styles.supportRowIcon, { backgroundColor: item.tint }]}>
              <MaterialCommunityIcons name={item.icon} size={23} color={item.color} />
            </View>
            <View style={styles.supportRowCopy}>
              <Text style={styles.supportRowTitle}>{item.title}</Text>
              <Text style={styles.supportRowBody} numberOfLines={2}>{item.body}</Text>
            </View>
          </Pressable>
        ))}
      </View>

      <View style={styles.ticketBanner}>
        <View style={styles.ticketBannerIllustration}>
          <MaterialCommunityIcons name="headset" size={30} color="#C5E5FF" />
        </View>
        <View style={styles.ticketBannerCopy}>
          <Text style={styles.ticketBannerTitle}>Still need help?</Text>
          <Text style={styles.ticketBannerBody}>We’re here to assist you.</Text>
        </View>
        <Pressable accessibilityRole="button" onPress={() => router.push('/customer/raise-support-ticket')} style={styles.bannerButton}>
          <MaterialCommunityIcons name="plus" size={15} color="#102D58" />
          <Text style={styles.bannerButtonText}>Raise Ticket</Text>
        </Pressable>
      </View>

      <View style={styles.sectionTop}>
        <View><Text style={styles.sectionEyebrow}>Your activity</Text><Text style={styles.sectionTitle}>Requests & tickets</Text></View>

      </View>

      <View style={styles.activityFilters}>
        {activityFilters.map(item => {
          const active = activityFilter === item.key;
          return <Pressable key={item.key} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={() => setActivityFilter(item.key)} style={[styles.filterChip, active && styles.filterChipActive]}><Text style={[styles.filterText, active && styles.filterTextActive]}>{item.label}</Text></Pressable>;
        })}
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

      {!filteredEnquiries.length && !filteredTickets.length ? <EmptyState title={search || activityFilter !== 'all' ? 'No matching activity' : 'No support activity yet'} body={search || activityFilter !== 'all' ? 'Try another search or status filter.' : 'Your quote, challan and support requests will appear here.'} /> : null}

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
  helpBanner: { flexDirection: 'row', alignItems: 'center', minHeight: 78, gap: 8, marginBottom: 8, paddingHorizontal: 4 },
  helpBannerCopy: { flex: 1, minWidth: 0, gap: 3 },
  helpTitle: { color: '#091F46', fontSize: 22, fontWeight: '800' },
  helpSubtitle: { color: '#64748B', fontSize: 12, lineHeight: 16 },
  helpAccent: { width: 35, height: 3, borderRadius: 2, backgroundColor: '#19A8D8', marginTop: 4 },
  helpArtwork: { width: 72, height: 72, borderRadius: 36, backgroundColor: '#E3F0FD', alignItems: 'center', justifyContent: 'center', marginRight: 5 },
  helpArtworkBadge: { position: 'absolute', right: 2, bottom: 5, width: 27, height: 27, borderRadius: 9, backgroundColor: '#1864AC', borderWidth: 2, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  activityFilters: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginBottom: 8 },
  filterChip: { minHeight: 36, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 9, borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DFE6EE' },
  filterChipActive: { backgroundColor: '#102D58', borderColor: '#102D58' },
  filterText: { color: '#526176', fontSize: 11, fontWeight: '600' },
  filterTextActive: { color: '#FFFFFF' },
  searchBox: { minHeight: 44, borderRadius: 14, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DFE6EE', paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  searchInput: { flex: 1, minWidth: 0, color: palette.ink, fontSize: 12, fontWeight: '500' },
  contactActions: { flexDirection: 'row', gap: 6, marginBottom: 12 },
  contactAction: { flex: 1, minWidth: 0, minHeight: 72, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DFE6EE', paddingHorizontal: 3, paddingVertical: 7, alignItems: 'center', justifyContent: 'center', gap: 4 },
  contactActionIcon: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 11 },
  contactActionText: { color: '#0B234A', fontSize: 10.5, fontWeight: '700', textAlign: 'center', lineHeight: 13 },
  supportHeading: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 8 },
  headingAccent: { height: 19, width: 3, borderRadius: 5, backgroundColor: '#19C5E5' },
  supportTitle: { color: '#091F46', fontSize: 16, fontWeight: '800' },
  supportRows: { flexDirection: 'column', gap: 8, marginBottom: 12 },
  supportRow: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 60, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 8, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DFE6EE' },
  supportRowIcon: { width: 40, height: 40, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  supportRowCopy: { flex: 1, minWidth: 0, gap: 2 },
  supportRowTitle: { color: '#0B234A', fontSize: 12.5, fontWeight: '800' },
  supportRowBody: { color: '#64748B', fontSize: 11, lineHeight: 14 },
  ticketBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 12, backgroundColor: '#102D58', paddingHorizontal: 10, paddingVertical: 10, minHeight: 68, marginBottom: 12 },
  ticketBannerIllustration: { width: 34, height: 40, alignItems: 'center', justifyContent: 'center' },
  ticketBannerCopy: { flex: 1, minWidth: 0 },
  ticketBannerTitle: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  ticketBannerBody: { color: '#C5D9EF', fontSize: 10, lineHeight: 13, marginTop: 2 },
  bannerButton: { minHeight: 40, borderRadius: 9, backgroundColor: '#FFFFFF', paddingHorizontal: 8, flexDirection: 'row', gap: 3, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  bannerButtonText: { color: '#102D58', fontSize: 10, fontWeight: '800' },
  sectionTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  sectionEyebrow: { color: palette.slate, fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: .4 },
  sectionTitle: { color: palette.navy, fontSize: 15.5, fontWeight: '800', marginTop: 2 },
  ticketCard: { flexDirection: 'row', alignItems: 'center', gap: 9, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DFE6EE', padding: 9, marginBottom: 8 },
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
