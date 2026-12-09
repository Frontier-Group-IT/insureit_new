import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { partnerAlert } from '@/components/ui/partner-alert-provider';
import { listPartnerPolicyDocuments, openPartnerPolicyDocument, type PartnerPolicyDocument } from '@/lib/policy-documents';

const LABELS: Record<string, string> = {
  policy_copy: 'Policy Copy / Policy Bond',
  proposal_form: 'Proposal Form',
  benefit_illustration: 'Benefit Illustration',
  premium_receipt: 'Premium Receipt',
  endorsement: 'Endorsement',
  endorsements: 'Endorsements',
  certificate: 'Certificate',
  health_card: 'Health Card',
  policy_schedule: 'Policy Schedule',
  kyc: 'KYC Document',
  other_document: 'Other Document',
};
export function PartnerPolicyDocuments({ policyId, historicalDocumentId }: { policyId: string; historicalDocumentId?: string|null }) {
  const [files, setFiles] = useState<PartnerPolicyDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const reload = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const inventory=await listPartnerPolicyDocuments(policyId);
      setFiles(historicalDocumentId===undefined?inventory:inventory.filter(file=>file.id===historicalDocumentId && file.source==='policy'));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Documents could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [policyId,historicalDocumentId]);
  useEffect(() => { void reload(); }, [reload]);
  const open = async (file: PartnerPolicyDocument, download = false) => {
    if (busy) return;
    setBusy(file.source + ':' + file.id + (download ? ':download' : ':view'));
    try {
      const url = await openPartnerPolicyDocument(policyId, file, download);
      await Linking.openURL(url);
    } catch (cause) {
      partnerAlert(download ? 'Unable to download' : 'Unable to view document',
        cause instanceof Error ? cause.message : 'Please retry.');
    } finally { setBusy(''); }
  };
  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <View style={styles.headingLeft}>
          <View style={styles.headerIcon}><Ionicons name="folder-open-outline" color="#1769BB" size={20}/></View>
          <View style={styles.headingText}>
            <Text style={styles.title}>Documents</Text>
            <Text style={styles.subtitle}>Policy attachments</Text>
          </View>
        </View>
        {!loading && !error ? <Text style={styles.count}>{files.length} file{files.length === 1 ? '' : 's'}</Text> : null}
      </View>
      {loading ? <View style={styles.statusRow}><ActivityIndicator size="small" color="#1769BB"/><Text style={styles.hint}>Loading policy documents…</Text></View>
      : error ? <View style={styles.statusRow}><Text style={styles.hint}>{error}</Text><Pressable accessibilityRole="button" accessibilityLabel="Retry loading documents" onPress={() => void reload()} style={styles.retry}><Text style={styles.actionText}>Retry</Text></Pressable></View>
      : files.length === 0 ? <View style={styles.statusRow}><Ionicons name="document-outline" size={18} color="#7E8FA6"/><Text style={styles.hint}>No documents available for this policy.</Text></View>
      : <View style={styles.items}>
        {files.map(file => {
          const key = file.source + ':' + file.id;
          const viewing = busy === key + ':view';
          const downloading = busy === key + ':download';
          const label = LABELS[file.type] || file.type.replaceAll('_',' ').replace(/\b\w/g, letter => letter.toUpperCase());
          return <View key={key} style={styles.file}>
            <Pressable accessibilityRole="button" accessibilityLabel={'View ' + label + ', ' + file.name} accessibilityState={{ disabled: Boolean(busy), busy: viewing }} disabled={Boolean(busy)} style={({pressed}) => [styles.fileTop, pressed && styles.pressed]} onPress={() => void open(file)}>
              <View style={styles.fileIcon}><Ionicons name={file.mimeType?.includes('pdf') ? 'document-text-outline' : 'image-outline'} color="#1769BB" size={21}/></View>
              <View style={styles.fileText}>
                <Text style={styles.fileType} numberOfLines={1}>{label}</Text>
                <Text style={styles.fileName} numberOfLines={2}>{file.name}</Text>
              </View>
              {viewing ? <ActivityIndicator size="small" color="#1769BB"/> : null}
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={'Download ' + label + ', ' + file.name} accessibilityState={{ disabled: Boolean(busy), busy: downloading }} disabled={Boolean(busy)} style={({pressed}) => [styles.downloadAction, pressed && styles.pressed]} onPress={() => void open(file, true)}>
              {downloading ? <ActivityIndicator size="small" color="#1769BB"/> : <Ionicons name="download-outline" color="#1769BB" size={22}/>}
            </Pressable>
          </View>;
        })}
      </View>}
    </View>
  );
}
const styles = StyleSheet.create({
  section: { borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, borderColor: '#D2E5FA', backgroundColor: '#E9F2FC', overflow: 'hidden', padding: 10, gap: 9 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  headingLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  headingText: { flex: 1, minWidth: 0 },
  headerIcon: { width: 32, height: 32, backgroundColor: '#FFFFFF', borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  title: { color: '#102A51', fontSize: 13, lineHeight: 17, fontWeight: '700' },
  subtitle: { color: '#64738A', fontSize: 9, marginTop: 2 },
  count: { color: '#53677F', fontSize: 10, backgroundColor: '#FFFFFF', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 18, overflow: 'hidden' },
  statusRow: { minHeight: 44, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#C3D1E0', paddingVertical: 8, paddingHorizontal: 2, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  hint: { color: '#64738A', fontSize: 11, flexShrink: 1 },
  retry: { padding: 6 },
  items: { gap: 0 },
  file: { paddingVertical: 8, paddingHorizontal: 2, flexDirection: 'row', alignItems: 'center', gap: 8, borderTopColor: '#C3D1E0', borderTopWidth: StyleSheet.hairlineWidth },
  fileTop: { flex: 1, minWidth: 0, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 9 },
  fileIcon: { width: 35, height: 35, borderRadius: 9, backgroundColor: '#EDF4FD', alignItems: 'center', justifyContent: 'center' },
  fileText: { flex: 1, minWidth: 0 },
  fileType: { color: '#192B46', fontSize: 11, fontWeight: '700' },
  fileName: { color: '#64738A', fontSize: 10, marginTop: 3 },
  downloadAction: { width: 44, minHeight: 44, flexShrink: 0, alignItems: 'center', justifyContent: 'center' },
  actionText: { color: '#1769BB', fontSize: 11, fontWeight: '700' },
  pressed: { opacity: 0.74 },
});
