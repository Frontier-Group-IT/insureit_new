import Constants from 'expo-constants';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { LoadingState, Message, Screen } from '@/components/ui';
import { getCurrentSession, getCustomerForUser } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { palette, roleTheme } from '@/lib/theme';
import type { Claim, SupportTicket } from '@/lib/types';

type PickedFile = { uri: string; name: string; mimeType: string | null; size: number | null };
const categories: { key: SupportTicket['category']; label: string; icon: keyof typeof MaterialCommunityIcons.glyphMap }[] = [
  { key: 'claim', label: 'Claim Support', icon: 'shield-check-outline' }, { key: 'policy', label: 'Policy Support', icon: 'file-document-edit-outline' }, { key: 'documents', label: 'Document Help', icon: 'cloud-upload-outline' }, { key: 'roadside', label: 'Roadside Help', icon: 'car-wrench' }, { key: 'other', label: 'Other', icon: 'message-question-outline' },
];

export default function RaiseSupportTicketScreen() {
  const router = useRouter();
  const { category: initialCategory, reportMode } = useLocalSearchParams<{ category?: SupportTicket['category']; reportMode?: string }>();
  const reportKind = reportMode === 'app' || reportMode === 'fraud' ? reportMode : null;
  const reportTitle = reportKind === 'fraud' ? 'Report suspicious activity' : 'Report a Problem';
  const [claims, setClaims] = useState<Claim[]>([]); const [customerId, setCustomerId] = useState(''); const [userId, setUserId] = useState('');
  const [claimId, setClaimId] = useState(''); const [category, setCategory] = useState<SupportTicket['category']>(initialCategory && categories.some((item) => item.key === initialCategory) ? initialCategory : 'claim'); const [priority, setPriority] = useState<SupportTicket['priority']>('medium'); const [subject, setSubject] = useState(''); const [description, setDescription] = useState(''); const [file, setFile] = useState<PickedFile | null>(null); const [loading, setLoading] = useState(true); const [submitting, setSubmitting] = useState(false); const [message, setMessage] = useState('');

  useEffect(() => { async function load() { const session = await getCurrentSession(); if (!session?.user) return router.replace('/login'); const customer = await getCustomerForUser(session.user.id); if (!customer) return router.replace('/customer/home'); const { data } = await supabase.from('claims').select('*').eq('customer_id', customer.id).order('updated_at', { ascending: false }); setCustomerId(customer.id); setUserId(session.user.id); setClaims(data ?? []); if (data?.length === 1) setClaimId(data[0].id); setLoading(false); } void load(); }, [router]);
  const selectedClaim = useMemo(() => reportKind ? null : claims.find((item) => item.id === claimId) ?? null, [claims, claimId, reportKind]);

  async function pickFile() { const result = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'], copyToCacheDirectory: true }); if (!result.canceled && result.assets[0]) { const asset = result.assets[0]; if (asset.size && asset.size > 5 * 1024 * 1024) return setMessage('Please choose a file smaller than 5 MB.'); setFile({ uri: asset.uri, name: asset.name, mimeType: asset.mimeType ?? null, size: asset.size ?? null }); } }
  async function submit() {
    if (submitting) return;
    setMessage(''); if (!subject.trim() || subject.trim().length < 3) return setMessage('Add a short subject for your request.'); if (description.trim().length < 10) return setMessage('Please add a little more detail so our support team can help.'); if (!reportKind && (category === 'claim' || category === 'documents') && !selectedClaim) return setMessage('Select the related claim first.'); setSubmitting(true);
    const { data: ticket, error } = await (supabase as any)
      .from('service_enquiries')
      .insert({
        enquiry_no: '',
        service_type: 'support_ticket',
        source: 'customer_dashboard',
        customer_id: customerId,
        created_by: userId,
        guest_name: null,
        guest_phone: null,
        guest_email: null,
        vehicle_id: selectedClaim?.vehicle_id ?? null,
        vehicle_no: null,
        claim_id: selectedClaim?.id ?? null,
        assigned_to: selectedClaim?.assigned_to ?? null,
        category: reportKind ? 'other' : category,
        priority,
        subject: reportKind ? (reportKind === 'fraud' ? '[Fraud report] ' : '[App problem] ') + subject.trim().slice(0,100) : subject.trim(),
        description: description.trim(),
        details: { supportCategory: reportKind ? 'other' : category, priority, claimNo: selectedClaim?.claim_no ?? null, ...(reportKind ? { reportKind, platform: Platform.OS, appVersion: Constants.expoConfig?.version ?? 'unknown' } : {}) },
        consent_accepted: false,
        consent_accepted_at: null,
        consent_version: null,
        terms_version: null,
        privacy_policy_version: null,
        whatsapp_opt_in: false,
        status: 'open',
      })
      .select('id,enquiry_no,status')
      .single();
    if (error || !ticket) { setSubmitting(false); return setMessage('Your ticket could not be created right now. Please try again shortly.'); }
    let attachmentWarning = false;
    if (file) {
      const extension = file.name.includes('.') ? file.name.split('.').pop() : 'bin';
      const path = `${customerId}/${ticket.id}/${Date.now()}.${extension}`;
      try {
        const body = await (await fetch(file.uri)).arrayBuffer();
        const upload = await supabase.storage.from('support-ticket-files').upload(path, body, { contentType: file.mimeType ?? 'application/octet-stream' });
        if (upload.error) {
          console.warn('Support ticket attachment upload failed', upload.error.message);
          attachmentWarning = true;
        } else {
          const attachmentResult = await (supabase as any).from('service_enquiry_attachments').insert({ enquiry_id: ticket.id, file_name: file.name, storage_path: path, mime_type: file.mimeType, file_size: file.size, uploaded_by: userId });
          if (attachmentResult.error) {
            console.warn('Support ticket attachment record failed', attachmentResult.error.message);
            attachmentWarning = true;
          }
        }
      } catch (error) {
        console.warn('Support ticket attachment failed', error);
        attachmentWarning = true;
      }
    }
    router.replace({ pathname: '/customer/support-ticket-detail', params: { id: ticket.id, attachmentWarning: attachmentWarning ? '1' : undefined } });
  }
  if (loading) return <Screen title="Raise Ticket"><LoadingState label="Preparing your ticket" /></Screen>;
  return <Screen title="Raise Ticket" showTitleHeader={false}><View style={styles.heading}><Text style={styles.title}>{reportKind ? reportTitle : "Raise a Support Ticket"}</Text><Text style={styles.sub}>{reportKind ? "Describe the issue for INSUREIT support. Never include passwords, OTPs, payment PINs or unlock patterns. Review attachments for sensitive information." : "Tell us what you need and we’ll route it to your claim manager."}</Text></View>{message ? <Message type="error">{message}</Message> : null}
    {!reportKind ? <View style={styles.claimCard}><Text style={styles.step}>1. RELATED CLAIM</Text>{claims.length ? <View style={styles.claimOptions}>{claims.map((claim) => <Pressable key={claim.id} accessibilityRole="button" onPress={() => setClaimId(claim.id)} style={[styles.claimOption, claimId === claim.id && styles.claimOptionActive]}><View><Text style={[styles.claimNo, claimId === claim.id && styles.claimNoActive]}>{claim.claim_no}</Text><Text style={styles.claimStatus}>{claim.current_status}</Text></View><MaterialCommunityIcons name={claimId === claim.id ? 'check-circle' : 'circle-outline'} size={20} color={claimId === claim.id ? roleTheme.customer.accent : palette.slate} /></Pressable>)}</View> : <Text style={styles.noClaims}>No claims are available yet. You can still raise a general support ticket.</Text>}</View> : null}
    <View style={styles.formCard}>{!reportKind ? <><Text style={styles.step}>2. SELECT CATEGORY</Text><View style={styles.categoryGrid}>{categories.map((item) => <Pressable key={item.key} accessibilityRole="button" onPress={() => setCategory(item.key)} style={[styles.category, category === item.key && styles.categoryActive]}><MaterialCommunityIcons name={item.icon} size={20} color={category === item.key ? roleTheme.customer.accent : palette.slate} /><Text style={[styles.categoryText, category === item.key && styles.categoryTextActive]}>{item.label}</Text></Pressable>)}</View></> : null}
      <Text style={[styles.step, styles.fieldStep]}>{reportKind ? "1. PRIORITY" : "3. PRIORITY"}</Text><View style={styles.priorityRow}>{(['low', 'medium', 'high'] as const).map((item) => <Pressable key={item} accessibilityRole="button" onPress={() => setPriority(item)} style={[styles.priority, priority === item && (item === 'low' ? styles.priorityLow : item === 'medium' ? styles.priorityMedium : styles.priorityHigh)]}><Text style={[styles.priorityText, priority === item && styles.priorityTextActive]}>{item}</Text></Pressable>)}</View>
      <Text style={[styles.step, styles.fieldStep]}>{reportKind ? "2. SUBJECT" : "4. SUBJECT"}</Text><TextInput value={subject} onChangeText={setSubject} placeholder="Briefly describe the issue" placeholderTextColor="#8090A6" maxLength={120} style={styles.input} /><Text style={styles.counter}>{subject.length}/120</Text>
      <Text style={[styles.step, styles.fieldStep]}>{reportKind ? "3. DESCRIPTION" : "5. DESCRIPTION"}</Text><TextInput value={description} onChangeText={setDescription} placeholder={reportKind ? "Describe what happened and how to reproduce the issue" : "Share the details your claim manager needs to investigate"} placeholderTextColor="#8090A6" maxLength={2000} multiline textAlignVertical="top" style={[styles.input, styles.textArea]} /><Text style={styles.counter}>{description.length}/2000</Text>
      <Text style={[styles.step, styles.fieldStep]}>{reportKind ? "4. ATTACH FILE (OPTIONAL)" : "6. ATTACH FILE (OPTIONAL)"}</Text><Pressable accessibilityRole="button" onPress={() => void pickFile()} style={styles.uploadBox}><MaterialCommunityIcons name="cloud-upload-outline" size={25} color={roleTheme.customer.accent} /><Text style={styles.uploadTitle}>{file ? file.name : 'Tap to attach a file'}</Text><Text style={styles.uploadSub}>{file ? 'Ready to upload' : 'PDF, JPG, PNG or WEBP · Max 5 MB'}</Text></Pressable>
      <Pressable accessibilityRole="button" disabled={submitting} onPress={() => void submit()} style={[styles.submitButton, submitting && styles.disabled]}><Text style={styles.submitText}>{submitting ? 'Creating ticket…' : 'Submit Ticket'}</Text><MaterialCommunityIcons name="arrow-right" size={18} color="#FFFFFF" /></Pressable>
    </View></Screen>;
}

const styles = StyleSheet.create({ heading: { marginTop: 0, marginBottom: 10 }, title: { color: palette.ink, fontSize: 23, fontWeight: Platform.OS === 'ios' ? '500' : '900' }, sub: { color: palette.slate, fontSize: 11.5, lineHeight: 16, fontWeight: Platform.OS === 'ios' ? '400' : '700', marginTop: 3 }, claimCard: { borderRadius: 18, backgroundColor: '#F8FCFF', borderWidth: 1, borderColor: '#CFE0FF', padding: 12, marginBottom: 10 }, formCard: { borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DCE8F4', padding: 12, marginBottom: 10 }, step: { color: palette.navy, fontSize: 10, fontWeight: Platform.OS === 'ios' ? '400' : '900', letterSpacing: .4 }, claimOptions: { gap: 7, marginTop: 8 }, claimOption: { minHeight: 53, borderRadius: 12, paddingHorizontal: 10, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DCE8F4', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, claimOptionActive: { borderColor: '#8FC3B1', backgroundColor: '#F7FFFB' }, claimNo: { color: palette.ink, fontSize: 12, fontWeight: Platform.OS === 'ios' ? '400' : '900' }, claimNoActive: { color: roleTheme.customer.accent }, claimStatus: { color: palette.slate, fontSize: 10, fontWeight: Platform.OS === 'ios' ? '400' : '700', marginTop: 2 }, noClaims: { color: palette.slate, fontSize: 11, lineHeight: 16, fontWeight: Platform.OS === 'ios' ? '400' : '700', marginTop: 7 }, categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 8 }, category: { width: '48.8%', minHeight: 57, borderRadius: 12, borderWidth: 1, borderColor: '#DCE8F4', padding: 8, flexDirection: 'row', alignItems: 'center', gap: 7 }, categoryActive: { borderColor: '#8FC3B1', backgroundColor: '#F7FFFB' }, categoryText: { color: palette.slate, fontSize: 10.5, fontWeight: Platform.OS === 'ios' ? '400' : '800', flex: 1 }, categoryTextActive: { color: palette.ink }, fieldStep: { marginTop: 15 }, priorityRow: { flexDirection: 'row', gap: 7, marginTop: 8 }, priority: { flex: 1, height: 34, borderRadius: 10, borderWidth: 1, borderColor: '#DCE8F4', alignItems: 'center', justifyContent: 'center' }, priorityLow: { borderColor: '#BFEBD0', backgroundColor: '#F7FFFB' }, priorityMedium: { borderColor: '#C7DAFF', backgroundColor: '#EEF5FF' }, priorityHigh: { borderColor: '#F8BFD7', backgroundColor: '#FFF0F6' }, priorityText: { color: palette.slate, fontSize: 10.5, fontWeight: Platform.OS === 'ios' ? '400' : '900', textTransform: 'capitalize' }, priorityTextActive: { color: palette.ink }, input: { minHeight: 43, borderRadius: 12, borderWidth: 1, borderColor: '#DCE8F4', backgroundColor: '#F8FBFF', paddingHorizontal: 10, color: palette.ink, fontSize: 12, fontWeight: Platform.OS === 'ios' ? '400' : '700', marginTop: 8 }, textArea: { minHeight: 98, paddingTop: 10 }, counter: { color: palette.slate, fontSize: 9, fontWeight: Platform.OS === 'ios' ? '500' : '700', alignSelf: 'flex-end', marginTop: 3 }, uploadBox: { minHeight: 82, borderRadius: 13, borderWidth: 1, borderColor: '#AFC7EF', borderStyle: 'dashed', backgroundColor: '#F8FBFF', alignItems: 'center', justifyContent: 'center', marginTop: 8 }, uploadTitle: { color: roleTheme.customer.accent, fontSize: 11.5, fontWeight: Platform.OS === 'ios' ? '500' : '900', marginTop: 3 }, uploadSub: { color: palette.slate, fontSize: 9.5, fontWeight: Platform.OS === 'ios' ? '400' : '700', marginTop: 2 }, submitButton: { height: 46, borderRadius: 14, backgroundColor: roleTheme.customer.accent, marginTop: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }, submitText: { color: '#FFFFFF', fontSize: 13, fontWeight: Platform.OS === 'ios' ? '400' : '900' }, disabled: { opacity: .6 } });
