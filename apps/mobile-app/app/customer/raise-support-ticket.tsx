import Constants from 'expo-constants';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Image, Linking, Modal, Platform, Pressable, Share, StyleSheet, Text, TextInput, View } from 'react-native';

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
  const [reportStep, setReportStep] = useState(0);
  const [attachmentPreview, setAttachmentPreview] = useState<PickedFile | null>(null);
  const [previewError, setPreviewError] = useState(false);
  const [claims, setClaims] = useState<Claim[]>([]); const [customerId, setCustomerId] = useState(''); const [userId, setUserId] = useState('');
  const [claimId, setClaimId] = useState(''); const [category, setCategory] = useState<SupportTicket['category']>(initialCategory && categories.some((item) => item.key === initialCategory) ? initialCategory : 'claim'); const [priority, setPriority] = useState<SupportTicket['priority']>('medium'); const [subject, setSubject] = useState(''); const [description, setDescription] = useState(''); const [file, setFile] = useState<PickedFile | null>(null); const [loading, setLoading] = useState(true); const [submitting, setSubmitting] = useState(false); const [message, setMessage] = useState('');

  useEffect(() => { async function load() { const session = await getCurrentSession(); if (!session?.user) return router.replace('/login'); const customer = await getCustomerForUser(session.user.id); if (!customer) return router.replace('/customer/home'); const { data } = await supabase.from('claims').select('*').eq('customer_id', customer.id).order('updated_at', { ascending: false }); setCustomerId(customer.id); setUserId(session.user.id); setClaims(data ?? []); if (data?.length === 1) setClaimId(data[0].id); setLoading(false); } void load(); }, [router]);
  const selectedClaim = useMemo(() => reportKind ? null : claims.find((item) => item.id === claimId) ?? null, [claims, claimId, reportKind]);

  async function pickFile() { const result = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'], copyToCacheDirectory: true }); if (!result.canceled && result.assets[0]) { const asset = result.assets[0]; if (asset.size && asset.size > 5 * 1024 * 1024) return setMessage('Please choose a file smaller than 5 MB.'); setFile({ uri: asset.uri, name: asset.name, mimeType: asset.mimeType ?? null, size: asset.size ?? null }); } }
  async function openSelectedAttachment() {
    if (!file || submitting) return;
    setMessage('');
    const isImage = /^(image\/jpeg|image\/png|image\/webp)$/i.test(file.mimeType ?? '') || (!file.mimeType && /\.(jpe?g|png|webp)$/i.test(file.name));
    if (isImage) {
      setPreviewError(false);
      setAttachmentPreview(file);
      return;
    }
    try {
      if (Platform.OS === 'ios') {
        // The installed runtime has no native PDF viewer. The local system share
        // sheet lets the user choose a compatible viewer without uploading it.
        await Share.share({ url: file.uri, title: file.name });
      } else if (Platform.OS === 'android') {
        const uri = file.uri.startsWith('content://') ? file.uri : await FileSystem.getContentUriAsync(file.uri);
        await Linking.openURL(uri);
      } else {
        await Linking.openURL(file.uri);
      }
    } catch {
      setMessage('This document could not be opened on this device. The attachment is still selected.');
    }
  }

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
  return <Screen title="Raise Ticket" showTitleHeader={false} topSpacing="customer-register"><View style={styles.heading}><Text style={styles.title}>{reportKind ? reportTitle : "Raise a Support Ticket"}</Text></View>{message ? <Message type="error">{message}</Message> : null}
    {reportKind ? <View style={reportStyles.card}>
      <View style={reportStyles.progress} accessibilityLabel={'Report progress: ' + reportSteps[reportStep]}>
        {reportSteps.map((label, index) => <View key={label} style={reportStyles.progressPart}>
          {index > 0 ? <View style={reportStyles.connector} /> : null}
          <View style={[reportStyles.progressPill, reportStep === index && reportStyles.progressActive]}>
            {reportStep === index ? <ReportGradient /> : null}
            <View style={[reportStyles.stepNumber, reportStep === index && reportStyles.stepNumberActive]}><Text style={reportStyles.stepNumberText}>{index + 1}</Text></View>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={[reportStyles.progressLabel, reportStep === index && reportStyles.progressLabelActive]}>{label}</Text>
          </View>
        </View>)}
      </View>
      <ReportSection icon="flag-outline" title="1. Priority" subtitle="How urgent is the issue?" />
      <View style={reportStyles.priorityRow}>{(['low', 'medium', 'high'] as const).map((item) => {
        const active = priority === item;
        const color = active ? '#FFFFFF' : item === 'low' ? '#51B88A' : item === 'medium' ? '#397AC5' : '#DB687A';
        return <Pressable key={item} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={() => { setPriority(item); setReportStep(0); }} style={[reportStyles.priority, active && reportStyles.priorityActive]}>
          {active ? <ReportGradient /> : null}
          <MaterialCommunityIcons name="signal-cellular-3" size={16} color={color} />
          <Text numberOfLines={1} style={[reportStyles.priorityLabel, active && reportStyles.progressLabelActive]}>{item}</Text>
          {active ? <MaterialCommunityIcons name="check-circle" size={15} color="#FFFFFF" /> : null}
        </Pressable>;
      })}</View>
      <ReportSection icon="email-outline" title="2. Subject" subtitle="Briefly describe the issue" />
      <View style={reportStyles.subjectShell}>
        <TextInput accessibilityLabel="Subject" value={subject} onChangeText={setSubject} onFocus={() => setReportStep(1)} placeholder="Enter a subject" placeholderTextColor="#8491A4" maxLength={120} style={reportStyles.subjectInput} />
        <Text style={reportStyles.inlineCounter}>{subject.length}/120</Text>
      </View>
      <ReportSection icon="file-document-outline" title="3. Description" subtitle={reportKind === 'fraud' ? "Describe the suspicious activity and what happened." : "Describe what happened and how to reproduce the issue"} />
      <View style={reportStyles.descriptionShell}>
        <TextInput accessibilityLabel="Description" value={description} onChangeText={setDescription} onFocus={() => setReportStep(2)} placeholder="Enter the details here..." placeholderTextColor="#8491A4" maxLength={2000} multiline textAlignVertical="top" style={reportStyles.descriptionInput} />
        <Text style={[reportStyles.inlineCounter, reportStyles.descriptionCounter]}>{description.length}/2000</Text>
      </View>
      <ReportSection icon="paperclip" title="4. Attach File (Optional)" />
      <View style={reportStyles.privacyRow}><MaterialCommunityIcons name="shield-check-outline" size={17} color="#36A780" /><Text style={reportStyles.privacyText}>Never include passwords, OTPs, payment PINs or unlock patterns. Review attachments for sensitive information.</Text></View>
      <Pressable accessibilityRole="button" accessibilityLabel={file ? "Replace attachment" : "Attach file"} disabled={submitting} onPress={() => { setReportStep(3); void pickFile(); }} style={[reportStyles.upload, submitting && styles.disabled]}>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}><Svg width="100%" height="100%" viewBox="0 0 360 80" preserveAspectRatio="none"><Path d="M0 38 Q42 34 94 80 H0Z M360 32 Q315 30 260 80 H360Z" fill="#E5EFFF" /><Path d="M0 57 Q40 54 68 80 H0Z M360 56 Q322 51 292 80 H360Z" fill="#D8E8FC" /></Svg></View>
        <MaterialCommunityIcons name="cloud-upload-outline" size={29} color="#2777CB" />
        <Text numberOfLines={1} style={reportStyles.uploadTitle}>{file ? 'Tap to replace file' : 'Tap to upload a file'}</Text>
        <Text style={reportStyles.uploadSub}>PDF, JPG, PNG or WEBP · Max 5 MB</Text>
      </Pressable>
      {file ? <View style={reportStyles.attachmentRow}>
        <View style={reportStyles.attachmentIcon}><MaterialCommunityIcons name="file-document-outline" size={23} color="#2764AB" /></View>
        <Pressable accessibilityRole="button" accessibilityLabel={'Open ' + file.name} disabled={submitting} onPress={() => void openSelectedAttachment()} style={reportStyles.attachmentName}>
          <Text numberOfLines={2} style={reportStyles.attachmentLink}>{file.name}</Text>
          <Text style={reportStyles.attachmentMeta}>Ready to upload</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Remove selected attachment" disabled={submitting} onPress={() => { setAttachmentPreview(null); setFile(null); }} style={reportStyles.removeAttachment}>
          <MaterialCommunityIcons name="trash-can-outline" size={22} color="#C43C4D" />
        </Pressable>
      </View> : null}
      <Modal visible={Boolean(attachmentPreview)} transparent animationType="fade" presentationStyle="overFullScreen" onRequestClose={() => setAttachmentPreview(null)}>
        <View style={reportStyles.previewBackdrop}>
          <View style={reportStyles.previewCard}>
            <View style={reportStyles.previewHeader}>
              <Text numberOfLines={2} style={reportStyles.previewTitle}>{attachmentPreview?.name}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Close document preview" onPress={() => setAttachmentPreview(null)} style={reportStyles.removeAttachment}><MaterialCommunityIcons name="close" size={23} color="#102C60" /></Pressable>
            </View>
            {attachmentPreview && !previewError ? <Image source={{ uri: attachmentPreview.uri }} accessibilityLabel={attachmentPreview.name} resizeMode="contain" onError={() => setPreviewError(true)} style={reportStyles.previewImage} /> : <Text style={reportStyles.previewError}>Unable to preview this image. The attachment remains selected.</Text>}
          </View>
        </View>
      </Modal>
      <Pressable accessibilityRole="button" accessibilityState={{ disabled: submitting }} disabled={submitting} onPress={() => void submit()} style={[reportStyles.submit, submitting && styles.disabled]}>
        <ReportGradient /><MaterialCommunityIcons name="send-outline" size={19} color="#FFFFFF" /><View style={reportStyles.submitDivider} /><Text style={reportStyles.submitLabel}>{submitting ? 'Creating ticket…' : 'Submit Ticket'}</Text><MaterialCommunityIcons name="arrow-right" size={18} color="#FFFFFF" />
      </Pressable>
    </View> : <>
    {!reportKind ? <View style={styles.claimCard}><Text style={styles.step}>1. RELATED CLAIM</Text>{claims.length ? <View style={styles.claimOptions}>{claims.map((claim) => <Pressable key={claim.id} accessibilityRole="button" onPress={() => setClaimId(claim.id)} style={[styles.claimOption, claimId === claim.id && styles.claimOptionActive]}><View><Text style={[styles.claimNo, claimId === claim.id && styles.claimNoActive]}>{claim.claim_no}</Text><Text style={styles.claimStatus}>{claim.current_status}</Text></View><MaterialCommunityIcons name={claimId === claim.id ? 'check-circle' : 'circle-outline'} size={20} color={claimId === claim.id ? roleTheme.customer.accent : palette.slate} /></Pressable>)}</View> : <Text style={styles.noClaims}>No claims are available yet. You can still raise a general support ticket.</Text>}</View> : null}
    <View style={styles.formCard}>{!reportKind ? <><Text style={styles.step}>2. SELECT CATEGORY</Text><View style={styles.categoryGrid}>{categories.map((item) => <Pressable key={item.key} accessibilityRole="button" onPress={() => setCategory(item.key)} style={[styles.category, category === item.key && styles.categoryActive]}><MaterialCommunityIcons name={item.icon} size={20} color={category === item.key ? roleTheme.customer.accent : palette.slate} /><Text style={[styles.categoryText, category === item.key && styles.categoryTextActive]}>{item.label}</Text></Pressable>)}</View></> : null}
      <Text style={[styles.step, styles.fieldStep]}>{reportKind ? "1. PRIORITY" : "3. PRIORITY"}</Text><View style={styles.priorityRow}>{(['low', 'medium', 'high'] as const).map((item) => <Pressable key={item} accessibilityRole="button" onPress={() => setPriority(item)} style={[styles.priority, priority === item && (item === 'low' ? styles.priorityLow : item === 'medium' ? styles.priorityMedium : styles.priorityHigh)]}><Text style={[styles.priorityText, priority === item && styles.priorityTextActive]}>{item}</Text></Pressable>)}</View>
      <Text style={[styles.step, styles.fieldStep]}>{reportKind ? "2. SUBJECT" : "4. SUBJECT"}</Text><TextInput value={subject} onChangeText={setSubject} placeholder="Briefly describe the issue" placeholderTextColor="#8090A6" maxLength={120} style={styles.input} /><Text style={styles.counter}>{subject.length}/120</Text>
      <Text style={[styles.step, styles.fieldStep]}>{reportKind ? "3. DESCRIPTION" : "5. DESCRIPTION"}</Text><TextInput value={description} onChangeText={setDescription} placeholder={reportKind ? "Describe what happened and how to reproduce the issue" : "Share the details your claim manager needs to investigate"} placeholderTextColor="#8090A6" maxLength={2000} multiline textAlignVertical="top" style={[styles.input, styles.textArea]} /><Text style={styles.counter}>{description.length}/2000</Text>
      <Text style={[styles.step, styles.fieldStep]}>{reportKind ? "4. ATTACH FILE (OPTIONAL)" : "6. ATTACH FILE (OPTIONAL)"}</Text>{reportKind ? <Text style={styles.privacyReminder}>Never include passwords, OTPs, payment PINs or unlock patterns. Review attachments for sensitive information.</Text> : null}<Pressable accessibilityRole="button" onPress={() => void pickFile()} style={styles.uploadBox}><MaterialCommunityIcons name="cloud-upload-outline" size={25} color={roleTheme.customer.accent} /><Text style={styles.uploadTitle}>{file ? file.name : 'Tap to attach a file'}</Text><Text style={styles.uploadSub}>{file ? 'Ready to upload' : 'PDF, JPG, PNG or WEBP · Max 5 MB'}</Text></Pressable>
      <Pressable accessibilityRole="button" disabled={submitting} onPress={() => void submit()} style={[styles.submitButton, submitting && styles.disabled]}><Text style={styles.submitText}>{submitting ? 'Creating ticket…' : 'Submit Ticket'}</Text><MaterialCommunityIcons name="arrow-right" size={18} color="#FFFFFF" /></Pressable>
    </View></> }</Screen>;
}

const styles = StyleSheet.create({ heading: { marginTop: 0, marginBottom: 6 }, title: { color: palette.ink, fontSize: 23, fontWeight: Platform.OS === 'ios' ? '500' : '900' }, privacyReminder: { color: palette.slate, fontSize: 10.5, lineHeight: 15, marginTop: 7, fontWeight: Platform.OS === 'ios' ? '400' : '700' }, claimCard: { borderRadius: 18, backgroundColor: '#F8FCFF', borderWidth: 1, borderColor: '#CFE0FF', padding: 12, marginBottom: 10 }, formCard: { borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DCE8F4', padding: 12, marginBottom: 10 }, step: { color: palette.navy, fontSize: 10, fontWeight: Platform.OS === 'ios' ? '400' : '900', letterSpacing: .4 }, claimOptions: { gap: 7, marginTop: 8 }, claimOption: { minHeight: 53, borderRadius: 12, paddingHorizontal: 10, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DCE8F4', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, claimOptionActive: { borderColor: '#8FC3B1', backgroundColor: '#F7FFFB' }, claimNo: { color: palette.ink, fontSize: 12, fontWeight: Platform.OS === 'ios' ? '400' : '900' }, claimNoActive: { color: roleTheme.customer.accent }, claimStatus: { color: palette.slate, fontSize: 10, fontWeight: Platform.OS === 'ios' ? '400' : '700', marginTop: 2 }, noClaims: { color: palette.slate, fontSize: 11, lineHeight: 16, fontWeight: Platform.OS === 'ios' ? '400' : '700', marginTop: 7 }, categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 8 }, category: { width: '48.8%', minHeight: 57, borderRadius: 12, borderWidth: 1, borderColor: '#DCE8F4', padding: 8, flexDirection: 'row', alignItems: 'center', gap: 7 }, categoryActive: { borderColor: '#8FC3B1', backgroundColor: '#F7FFFB' }, categoryText: { color: palette.slate, fontSize: 10.5, fontWeight: Platform.OS === 'ios' ? '400' : '800', flex: 1 }, categoryTextActive: { color: palette.ink }, fieldStep: { marginTop: 15 }, priorityRow: { flexDirection: 'row', gap: 7, marginTop: 8 }, priority: { flex: 1, height: 34, borderRadius: 10, borderWidth: 1, borderColor: '#DCE8F4', alignItems: 'center', justifyContent: 'center' }, priorityLow: { borderColor: '#BFEBD0', backgroundColor: '#F7FFFB' }, priorityMedium: { borderColor: '#C7DAFF', backgroundColor: '#EEF5FF' }, priorityHigh: { borderColor: '#F8BFD7', backgroundColor: '#FFF0F6' }, priorityText: { color: palette.slate, fontSize: 10.5, fontWeight: Platform.OS === 'ios' ? '400' : '900', textTransform: 'capitalize' }, priorityTextActive: { color: palette.ink }, input: { minHeight: 43, borderRadius: 12, borderWidth: 1, borderColor: '#DCE8F4', backgroundColor: '#F8FBFF', paddingHorizontal: 10, color: palette.ink, fontSize: 12, fontWeight: Platform.OS === 'ios' ? '400' : '700', marginTop: 8 }, textArea: { minHeight: 98, paddingTop: 10 }, counter: { color: palette.slate, fontSize: 9, fontWeight: Platform.OS === 'ios' ? '500' : '700', alignSelf: 'flex-end', marginTop: 3 }, uploadBox: { minHeight: 82, borderRadius: 13, borderWidth: 1, borderColor: '#AFC7EF', borderStyle: 'dashed', backgroundColor: '#F8FBFF', alignItems: 'center', justifyContent: 'center', marginTop: 8 }, uploadTitle: { color: roleTheme.customer.accent, fontSize: 11.5, fontWeight: Platform.OS === 'ios' ? '500' : '900', marginTop: 3 }, uploadSub: { color: palette.slate, fontSize: 9.5, fontWeight: Platform.OS === 'ios' ? '400' : '700', marginTop: 2 }, submitButton: { height: 46, borderRadius: 14, backgroundColor: roleTheme.customer.accent, marginTop: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }, submitText: { color: '#FFFFFF', fontSize: 13, fontWeight: Platform.OS === 'ios' ? '400' : '900' }, disabled: { opacity: .6 } });

const reportSteps = ['Priority', 'Subject', 'Details', 'Attachment'] as const;

function ReportGradient() {
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}><Svg width="100%" height="100%"><Defs><LinearGradient id="reportNavy" x1="0%" y1="0%" x2="100%" y2="100%"><Stop offset="0%" stopColor="#2764AB" /><Stop offset="58%" stopColor="#12366F" /><Stop offset="100%" stopColor="#071B43" /></LinearGradient></Defs><Rect width="100%" height="100%" fill="url(#reportNavy)" /></Svg></View>;
}

function ReportSection({ icon, title, subtitle }: { icon: keyof typeof MaterialCommunityIcons.glyphMap; title: string; subtitle?: string }) {
  return <View style={reportStyles.section}>
    <View style={reportStyles.sectionIcon}><MaterialCommunityIcons name={icon} size={18} color="#174A80" /></View>
    <View style={reportStyles.sectionCopy}><Text accessibilityRole="header" style={reportStyles.sectionTitle}>{title}</Text>{subtitle ? <Text style={reportStyles.sectionSubtitle}>{subtitle}</Text> : null}</View>
  </View>;
}

const reportStyles = StyleSheet.create({
  card: { backgroundColor: '#FFFFFF', borderRadius: 20, borderWidth: 1, borderColor: '#E0E9F4', padding: 13, marginBottom: 10, shadowColor: '#173B71', shadowOpacity: 0.10, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  progress: { flexDirection: 'row', alignItems: 'center', marginBottom: 5 },
  progressPart: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center' },
  connector: { width: 7, height: 1, backgroundColor: '#AEBAC9', marginHorizontal: 2 },
  progressPill: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3, minHeight: 27, paddingHorizontal: 3, borderRadius: 15, backgroundColor: '#F0F3F7', overflow: 'hidden' },
  progressActive: { backgroundColor: '#143D7D' },
  stepNumber: { width: 16, height: 16, borderRadius: 8, backgroundColor: '#9AA8B9', alignItems: 'center', justifyContent: 'center' },
  stepNumberActive: { backgroundColor: '#22549B', borderWidth: 1, borderColor: '#A9C9F4' },
  stepNumberText: { color: '#FFFFFF', fontSize: 9, fontWeight: '700' },
  progressLabel: { flexShrink: 1, fontSize: 9, color: '#526278', fontWeight: '600' },
  progressLabelActive: { color: '#FFFFFF' },
  section: { flexDirection: 'row', alignItems: 'flex-start', gap: 9, marginTop: 13, marginBottom: 7 },
  sectionIcon: { width: 30, height: 30, borderRadius: 8, backgroundColor: '#E1EEFC', alignItems: 'center', justifyContent: 'center' },
  sectionCopy: { flex: 1, minWidth: 0 },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: '#0B2149' },
  sectionSubtitle: { fontSize: 11, lineHeight: 15, color: '#5C6879' },
  priorityRow: { flexDirection: 'row', gap: 7 },
  priority: { flex: 1, minWidth: 0, minHeight: 36, borderRadius: 19, borderWidth: 1, borderColor: '#DCE4EE', backgroundColor: '#F8FAFD', flexDirection: 'row', gap: 4, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', paddingHorizontal: 4 },
  priorityActive: { borderColor: '#164586', backgroundColor: '#12366F' },
  priorityLabel: { fontSize: 11.5, fontWeight: '600', color: '#475569', textTransform: 'capitalize' },
  subjectShell: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 36, backgroundColor: '#F7FAFD', borderWidth: 1, borderColor: '#DCE4EE', borderRadius: 10, paddingHorizontal: 10 },
  subjectInput: { flex: 1, minWidth: 0, paddingVertical: 8, fontSize: 12, color: '#10284C' },
  inlineCounter: { fontSize: 10, color: '#65758B', fontWeight: '500' },
  descriptionShell: { minHeight: 78, backgroundColor: '#F7FAFD', borderWidth: 1, borderColor: '#DCE4EE', borderRadius: 10, paddingHorizontal: 10, paddingBottom: 6 },
  descriptionInput: { minHeight: 55, paddingTop: 8, paddingBottom: 4, fontSize: 12, color: '#10284C' },
  descriptionCounter: { alignSelf: 'flex-end' },
  privacyRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 5, marginLeft: 39, marginBottom: 8 },
  privacyText: { flex: 1, fontSize: 10.5, lineHeight: 14, color: '#526278' },
  upload: { minHeight: 82, borderRadius: 13, borderWidth: 1, borderStyle: 'dashed', borderColor: '#93B3DD', backgroundColor: '#F0F6FF', overflow: 'hidden', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10, paddingVertical: 7 },
  uploadTitle: { fontSize: 13, fontWeight: '800', color: '#0B2149', maxWidth: '100%', marginTop: 2 },
  uploadSub: { fontSize: 10, color: '#65758B', marginTop: 2 },
  attachmentRow: { flexDirection: 'row', alignItems: 'center', gap: 9, padding: 8, marginTop: 8, borderRadius: 11, borderWidth: 1, borderColor: '#DCE4EE', backgroundColor: '#F7FAFD' },
  attachmentIcon: { width: 36, height: 36, borderRadius: 8, backgroundColor: '#E1EEFC', alignItems: 'center', justifyContent: 'center' },
  attachmentName: { flex: 1, minWidth: 0, paddingVertical: 4 },
  attachmentLink: { fontSize: 12, fontWeight: '700', color: '#2464AD', textDecorationLine: 'underline' },
  attachmentMeta: { fontSize: 10, color: '#65758B', marginTop: 3 },
  removeAttachment: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  previewBackdrop: { flex: 1, backgroundColor: '#071B43B3', justifyContent: 'center', padding: 18 },
  previewCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 10, height: '76%' },
  previewHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  previewTitle: { flex: 1, color: '#102C60', fontWeight: '700', fontSize: 14 },
  previewImage: { flex: 1, width: '100%' },
  previewError: { color: '#526278', padding: 16 },
  submit: { minHeight: 43, borderRadius: 24, backgroundColor: '#102C60', overflow: 'hidden', marginTop: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  submitDivider: { width: 1, height: 20, backgroundColor: '#FFFFFF55' },
  submitLabel: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
});
