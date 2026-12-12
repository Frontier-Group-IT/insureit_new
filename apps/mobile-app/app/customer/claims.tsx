import { CustomerRegisterEmptyState } from '@/components/customer-register-empty-state';
import { formatAppDate } from '@/lib/indian-date';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { projectInternalClaim } from '@insureit/claim-journey';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Platform, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { CustomerSearchBar } from '@/components/customer-animated-search-input';
import { EmptyState, LoadingState, Screen } from '@/components/ui';
import { getCurrentSession, getCustomerForUser } from '@/lib/auth';
import { hasAllRequiredDocuments, hasOutstandingRejectedDocumentsForStatus, requestedFinalDocumentTypesFor } from '@/lib/claim-documents';
import { SELF_MANAGED_MILESTONES, type ClaimMilestone } from '@/lib/claim-service-mode';
import { supabase } from '@/lib/supabase';
import { getVehicleBrandLogoSource } from '@/lib/catalog-logos';
import { palette } from '@/lib/theme';
import type { Claim, ClaimDocument, ClaimStatus, ClaimTask, InsuranceCompany, Policy, Vehicle } from '@/lib/types';

type ClaimFilter = 'All' | 'Open' | 'Action Required' | 'Completed';
type CustomerClaim = Claim & {
  external_policy_id?: string | null;
  policy_service_source?: 'sibl' | 'external' | null;
  claim_service_mode?: 'broker_managed' | 'self_managed' | null;
  assistance_status?: 'not_requested' | 'requested' | 'accepted' | 'declined' | 'cancelled' | null;
};

export default function ClaimsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ filter?: string | string[] }>();
  const requestedFilter = validClaimFilter(Array.isArray(params.filter) ? params.filter[0] : params.filter);
  const [claims, setClaims] = useState<CustomerClaim[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [policies, setPolicies] = useState<Policy[]>([]);
  const [insurers, setInsurers] = useState<InsuranceCompany[]>([]);
  const [milestones, setMilestones] = useState<ClaimMilestone[]>([]);
  const [documents, setDocuments] = useState<ClaimDocument[]>([]);
  const [tasks, setTasks] = useState<ClaimTask[]>([]);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<ClaimFilter>(requestedFilter);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setFilter(requestedFilter);
  }, [requestedFilter]);

  useEffect(() => {
    async function load() {
      const session = await getCurrentSession();
      if (!session?.user) return router.replace('/login');
      const customer = await getCustomerForUser(session.user.id);
      if (customer) {
        const [claimResult, vehicleResult, policyResult, insurerResult] = await Promise.all([
          supabase.from('claims').select('*').eq('customer_id', customer.id).order('created_at', { ascending: false }),
          supabase.from('vehicles').select('*').eq('customer_id', customer.id),
          supabase.from('policies').select('*').eq('customer_id', customer.id),
          supabase.from('insurance_companies').select('*'),
        ]);
        const nextClaims = (claimResult.data ?? []) as CustomerClaim[];
        const claimIds = nextClaims.map((claim) => claim.id);
        const [milestoneResult, documentsResult, tasksResult] = claimIds.length
          ? await Promise.all([
              (supabase as any).from('claim_milestones').select('*').in('claim_id', claimIds),
              supabase.from('claim_documents').select('*').in('claim_id', claimIds),
              supabase.from('claim_tasks').select('*').in('claim_id', claimIds).eq('status', 'open'),
            ])
          : [{ data: [], error: null }, { data: [], error: null }, { data: [], error: null }];
        if (milestoneResult.error) console.warn('Customer claim milestones load failed', milestoneResult.error.message);
        setClaims(nextClaims);
        setVehicles(vehicleResult.data ?? []);
        setPolicies(policyResult.data ?? []);
        setInsurers(insurerResult.data ?? []);
        setMilestones((milestoneResult.data ?? []) as ClaimMilestone[]);
        setDocuments(documentsResult.data ?? []);
        setTasks(tasksResult.data ?? []);
      }
      setLoading(false);
    }
    void load();
  }, [router]);

  const milestonesByClaimId = useMemo(() => {
    const grouped = new Map<string, ClaimMilestone[]>();
    for (const milestone of milestones) grouped.set(milestone.claim_id, [...(grouped.get(milestone.claim_id) ?? []), milestone]);
    return grouped;
  }, [milestones]);

  const filteredClaims = useMemo(() => {
    const search = query.trim().toLowerCase();
    return claims.filter((claim) => {
      const claimMilestones = milestonesByClaimId.get(claim.id) ?? [];
      if (!matchesFilter(claim, filter, documents, tasks, claimMilestones)) return false;
      const vehicle = vehicles.find((item) => item.id === claim.vehicle_id);
      const policy = policies.find((item) => item.id === claim.policy_id);
      const insurerId = claim.insurance_company_id || policy?.insurance_company_id;
      const insurer = insurers.find((item) => item.id === insurerId);
      const haystack = [claim.claim_no, claim.insurer_claim_no, claim.current_status, claim.accident_location, vehicle?.vehicle_no, vehicle?.make, vehicle?.model, policy?.policy_no, insurer?.name].filter(Boolean).join(' ').toLowerCase();
      return !search || haystack.includes(search);
    });
  }, [claims, documents, filter, insurers, milestonesByClaimId, policies, query, tasks, vehicles]);

  if (loading) return <Screen title="My Claims"><LoadingState /></Screen>;

  return (
    <Screen title="My Claims" showLogout showTitleHeader={false} topSpacing="customer-register">
      <View style={styles.pageHeader}>
        <Text style={styles.pageTitle}>My Claims</Text>
        <Text style={styles.pageSubtitle} numberOfLines={Platform.OS === 'ios' ? 1 : undefined} adjustsFontSizeToFit={Platform.OS === 'ios'} minimumFontScale={0.8}>Track active claims, actions and completed settlements.</Text>
      </View>

      <CustomerSearchBar value={query} onChangeText={setQuery} suggestions={claims.filter(claim => matchesFilter(claim, filter, documents, tasks, milestonesByClaimId.get(claim.id) ?? [])).flatMap(claim => [claim.claim_no,claim.insurer_claim_no || "",claim.current_status,claim.accident_location || "",vehicles.find(vehicle => vehicle.id === claim.vehicle_id)?.vehicle_no || "",policies.find(policy => policy.id === claim.policy_id)?.policy_no || ""])} placeholder="Search vehicle, control or claim no." idleHints={["Search vehicle, control or claim no.", "Search by vehicle number", "Search by claim number"]} />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroller} contentContainerStyle={styles.filterWrap}>
        {(['All', 'Open', 'Action Required', 'Completed'] as ClaimFilter[]).map((item) => (
          <Pressable key={item} accessibilityRole="button" accessibilityState={{ selected: filter === item }} onPress={() => setFilter(item)} style={[styles.filterChip, filter === item && styles.filterChipActive]}>
            <Text style={[styles.filterText, filter === item && styles.filterTextActive]}>{item} ({countForFilter(item, claims, documents, tasks, milestonesByClaimId)})</Text>
          </Pressable>
        ))}
      </ScrollView>

      {claims.length === 0 ? <CustomerRegisterEmptyState kind="claims" onStartClaim={() => router.push('/customer/start-claim')} /> : null}

      {filteredClaims.map((claim) => {
        const vehicle = vehicles.find((item) => item.id === claim.vehicle_id);
        const policy = policies.find((item) => item.id === claim.policy_id);
        const insurerId = claim.insurance_company_id || policy?.insurance_company_id;
        const insurer = insurers.find((item) => item.id === insurerId);
        const tone = claimTone(claim.current_status);
        const policyExpiredBeforeIncident = isIncidentAfterPolicyExpiry(claim, policy);
        const externalClaim = isExternalPolicyClaim(claim);
        const selfTracked = claim.claim_service_mode === 'self_managed';
        const claimMilestones = milestonesByClaimId.get(claim.id) ?? [];
        const completed = externalClaim ? isExternalJourneyComplete(claimMilestones) : ['Closed', 'Settled', 'Claim Complete'].includes(claim.current_status);
        const externalStatusColor = completed ? '#12805C' : '#0A43A3';
        const assistanceRequested = externalClaim && selfTracked && !completed && claim.assistance_status === 'requested';
        const claimDocuments = documents.filter((document) => document.claim_id === claim.id);
        const requestedFinalDocumentTypes = requestedFinalDocumentTypesFor(claim.id, tasks);
        const internalProjection = externalClaim ? null : projectInternalClaim(claim.current_status, {
          hasRejectedDocuments: hasOutstandingRejectedDocumentsForStatus(claim, claimDocuments, requestedFinalDocumentTypes),
          hasRequiredDocuments: hasAllRequiredDocuments(claim, claimDocuments, requestedFinalDocumentTypes),
        });
        const externalModeLabel = completed ? 'EXTERNAL CLAIM · COMPLETED' : selfTracked ? 'SELF TRACKED' : 'EXTERNAL CLAIM';

        return (
          <Pressable key={claim.id} accessibilityRole="button" accessibilityLabel={`Open claim ${claim.claim_no}`} onPress={() => router.push({ pathname: externalClaim ? '/customer/self-managed-claim-detail' : '/customer/claim-detail', params: { id: claim.id } })} style={[styles.claimCard, externalClaim && styles.externalCard, { borderColor: externalClaim ? '#C9DAF2' : tone.border }]}>
            <View style={[styles.accentBar, { backgroundColor: palette.navy }]} />

            <View style={styles.claimTop}>
              {getVehicleBrandLogoSource(vehicle?.make) ? (
                <View style={styles.manufacturerIcon}>
                  <Image source={getVehicleBrandLogoSource(vehicle?.make)!} resizeMode="contain" style={styles.manufacturerIconImage} />
                </View>
              ) : null}
              <View style={styles.claimTitleCopy}>
                <Text style={[styles.modeLabel, { color: externalClaim ? externalStatusColor : tone.accent }]}>{externalClaim ? externalModeLabel : claimStageLabel(claim.current_status)}</Text>
                <Text style={styles.vehicleNo} numberOfLines={1} adjustsFontSizeToFit={Platform.OS === 'ios'} minimumFontScale={0.72}>{vehicle?.vehicle_no ?? 'Vehicle linked'}</Text>
              </View>
              <View style={styles.milestoneRight}>
                <Text
                  style={[
                    styles.milestoneRightValue,
                    styles.externalMilestoneRightValue,
                  ]}
                  numberOfLines={1}
                >
                  {externalClaim ? externalCurrentMilestone(claimMilestones) : internalProjection?.stageLabel ?? claim.current_status}
                </Text>
              </View>
            </View>

            <View style={styles.identityRow}>
              <View style={styles.identityBlock}><Text style={styles.identityLabel}>INCIDENT</Text><Text style={styles.identityValue} numberOfLines={1} adjustsFontSizeToFit={Platform.OS === 'ios'} minimumFontScale={0.72}>{claim.accident_at ? formatDate(claim.accident_at) : '-'}</Text></View>
              <View style={[styles.identityBlock, styles.identityBlockCenter]}><Text style={styles.identityLabel}>CONTROL NO.</Text><Text style={styles.identityValue} numberOfLines={1} adjustsFontSizeToFit={Platform.OS === 'ios'} minimumFontScale={0.72}>{claim.claim_no}</Text></View>
              <View style={[styles.identityBlock, styles.identityBlockRight]}><Text style={styles.identityLabel}>CLAIM NO.</Text><Text style={styles.identityValue} numberOfLines={1} adjustsFontSizeToFit={Platform.OS === 'ios'} minimumFontScale={0.72}>{claim.insurer_claim_no || 'Awaiting insurer'}</Text></View>
            </View>

            {assistanceRequested ? <View style={styles.assistancePill}><MaterialCommunityIcons name="clock-outline" size={13} color="#805700" /><Text style={styles.assistancePillText}>Assistance requested</Text></View> : null}
            {policyExpiredBeforeIncident ? <View style={styles.expiredClaimWarning}><MaterialCommunityIcons name="alert-octagon-outline" size={16} color="#B42318" /><Text style={styles.expiredClaimWarningText}>Policy expired before loss date</Text></View> : null}

          </Pressable>
        );
      })}

      {claims.length > 0 && filteredClaims.length === 0 ? <EmptyState title="No matching claim" body="Try another search or filter." /> : null}
    </Screen>
  );
}

function completedExternalMilestoneKeys(milestones: ClaimMilestone[]) {
  return new Set(milestones.filter((item) => item.milestone_status === 'completed' || item.milestone_status === 'not_applicable').map((item) => item.milestone_key));
}

function isExternalJourneyComplete(milestones: ClaimMilestone[]) {
  const completed = completedExternalMilestoneKeys(milestones);
  return SELF_MANAGED_MILESTONES.every((stage) => completed.has(stage.key));
}

function externalCurrentMilestone(milestones: ClaimMilestone[]) {
  const completed = completedExternalMilestoneKeys(milestones);
  if (SELF_MANAGED_MILESTONES.every((stage) => completed.has(stage.key))) return 'Claim Complete';
  return SELF_MANAGED_MILESTONES.find((stage) => !completed.has(stage.key))?.label ?? 'Spot Intimation';
}

function isExternalPolicyClaim(claim: CustomerClaim) {
  return claim.policy_service_source === 'external' || Boolean(claim.external_policy_id);
}

function validClaimFilter(value?: string): ClaimFilter {
  return value === 'Open' || value === 'Action Required' || value === 'Completed' || value === 'All' ? value : 'All';
}

function matchesFilter(claim: CustomerClaim, filter: ClaimFilter, documents: ClaimDocument[], tasks: ClaimTask[], milestones: ClaimMilestone[]) {
  const externalClaim = isExternalPolicyClaim(claim);
  const externalCompleted = externalClaim && isExternalJourneyComplete(milestones);
  if (filter === 'All') return true;
  if (filter === 'Completed') return externalClaim ? externalCompleted : ['Closed', 'Settled', 'Claim Complete'].includes(claim.current_status);
  if (filter === 'Action Required') {
    if (externalClaim) {
      if (externalCompleted || claim.claim_service_mode !== 'self_managed') return false;
      return claim.current_status.includes('Document') || claim.current_status.includes('Awaited') || claim.current_status.includes('Pending');
    }
    const claimDocuments = documents.filter((document) => document.claim_id === claim.id);
    const requestedFinalDocumentTypes = requestedFinalDocumentTypesFor(claim.id, tasks);
    return projectInternalClaim(claim.current_status, {
      hasRejectedDocuments: hasOutstandingRejectedDocumentsForStatus(claim, claimDocuments, requestedFinalDocumentTypes),
      hasRequiredDocuments: hasAllRequiredDocuments(claim, claimDocuments, requestedFinalDocumentTypes),
    }).customerActionRequired;
  }
  if (externalClaim) return !externalCompleted && claim.current_status !== 'Rejected';
  return !['Closed', 'Settled', 'Claim Complete', 'Rejected'].includes(claim.current_status);
}
function countForFilter(filter: ClaimFilter, claims: CustomerClaim[], documents: ClaimDocument[], tasks: ClaimTask[], milestonesByClaimId: Map<string, ClaimMilestone[]>) { return claims.filter((claim) => matchesFilter(claim, filter, documents, tasks, milestonesByClaimId.get(claim.id) ?? [])).length; }
function claimStageLabel(status: ClaimStatus) { if (status.includes('Document') || status.includes('Awaited')) return 'DOCUMENT STAGE'; if (status.includes('Survey') || status.includes('Inspected')) return 'SURVEY STAGE'; if (status.includes('Approval') || status.includes('Estimate')) return 'APPROVAL STAGE'; if (status.includes('Repair') || status.includes('DO') || status.includes('RA')) return 'REPAIR / DO STAGE'; if (status.includes('Payment') || status.includes('Settlement')) return 'PAYMENT STAGE'; if (status === 'Closed' || status === 'Settled' || status === 'Claim Complete') return 'COMPLETED'; return 'CLAIM STAGE'; }
function claimTone(status: ClaimStatus) { if (status === 'Closed' || status === 'Settled' || status === 'Claim Complete') return { accent: '#12805C', soft: '#E8F8F0', border: '#BFEBD0' }; if (status === 'Rejected') return { accent: '#C43838', soft: '#FDECEC', border: '#F2C6C6' }; if (status.includes('Payment') || status.includes('Settlement')) return { accent: '#B7791F', soft: '#FFF4E2', border: '#F7DCA2' }; if (status.includes('Repair') || status.includes('DO') || status.includes('RA')) return { accent: '#7C3AED', soft: '#F0E9FF', border: '#D8C8FF' }; if (status.includes('Document') || status.includes('Awaited')) return { accent: '#C83272', soft: '#FFF0F6', border: '#F8BFD7' }; return { accent: '#0B63CE', soft: '#EEF5FF', border: '#CFE0FF' }; }
function formatDate(value?: string | null) { return formatAppDate(value); }
function isIncidentAfterPolicyExpiry(claim: CustomerClaim, policy?: Policy | null) { const incident = claim.accident_at ? new Date(claim.accident_at) : null; const expiry = policyExpiryEndOfDay(policy?.end_date); if (!incident || Number.isNaN(incident.getTime()) || !expiry) return false; return incident.getTime() > expiry.getTime(); }
function policyExpiryEndOfDay(value?: string | null) { if (!value || !/^\d{4}-\d{2}-\d{2}/.test(value)) return null; const [year, month, day] = value.slice(0, 10).split('-').map(Number); const parsed = new Date(year, month - 1, day, 23, 59, 59, 999); return Number.isNaN(parsed.getTime()) ? null : parsed; }

const styles = StyleSheet.create({
  pageHeader: { marginBottom: 12 }, eyebrow: { color: '#0A43A3', fontSize: 10, fontWeight: Platform.OS === 'ios' ? '400' : '900', letterSpacing: 1 }, pageTitle: { color: palette.navy, fontSize: Platform.OS === 'ios' ? 13 : 24, fontWeight: Platform.OS === 'ios' ? '500' : '900', marginTop: 2 }, pageSubtitle: { color: '#667085', fontSize: Platform.OS === 'ios' ? 9.6 : 11.5, lineHeight: 16, fontWeight: Platform.OS === 'ios' ? '500' : '600', marginTop: 3 },
  filterScroller: { maxHeight: 44, marginTop: 10, marginBottom: 12 }, filterWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingRight: 14 }, filterChip: { minHeight: 36, borderRadius: 999, paddingHorizontal: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DCE8F4', alignItems: 'center', justifyContent: 'center' }, filterChipActive: { backgroundColor: palette.navy, borderColor: palette.navy }, filterText: { color: palette.slate, fontSize: 11, fontWeight: Platform.OS === 'ios' ? '400' : '900' }, filterTextActive: { color: '#FFFFFF' },
  claimCard: { borderWidth: 1, borderRadius: 17, padding: 12, paddingLeft: 17, marginBottom: 10, overflow: 'hidden', backgroundColor: '#FFFFFF' }, externalCard: { backgroundColor: '#FBFDFF' }, accentBar: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 4 }, claimTop: { flexDirection: 'row', alignItems: 'center', gap: 8 }, manufacturerIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E4EAF2', alignItems: 'center', justifyContent: 'center' }, manufacturerIconImage: { width: 26, height: 26 }, claimTitleCopy: { flex: 1, minWidth: 0 }, modeLabel: { fontSize: 9, fontWeight: Platform.OS === 'ios' ? '400' : '900', letterSpacing: 0.6 }, vehicleNo: { color: palette.navy, fontSize: 17, fontWeight: Platform.OS === 'ios' ? '400' : '900', marginTop: 1 }, milestoneRight: { maxWidth: 112, alignItems: 'flex-end', justifyContent: 'center' }, milestoneRightWide: { maxWidth: 156 }, milestoneRightValue: { color: palette.navy, fontSize: 10.5, lineHeight: 13, fontWeight: Platform.OS === 'ios' ? '500' : '900', textAlign: 'right' }, externalMilestoneRightValue: { color: '#C43838' }, internalInitialDocumentsRequired: { color: '#C43838' }, identityRow: { marginTop: 11, paddingTop: 10, paddingHorizontal: 9, borderTopWidth: 1, borderTopColor: '#EEF2F6', flexDirection: 'row', gap: 8 }, identityBlock: { flex: 1, minWidth: 0 }, identityBlockCenter: { alignItems: 'center' }, identityBlockRight: { alignItems: 'flex-end' }, identityLabel: { color: '#98A2B3', fontSize: 8.5, fontWeight: Platform.OS === 'ios' ? '400' : '900', letterSpacing: 0.4 }, identityValue: { color: '#344054', fontSize: 10.3, fontWeight: Platform.OS === 'ios' ? '500' : '900', marginTop: 2 }, assistancePill: { alignSelf: 'flex-start', marginTop: 9, flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 999, backgroundColor: '#FFF4CC', paddingHorizontal: 9, paddingVertical: 5 }, assistancePillText: { color: '#805700', fontSize: 9, fontWeight: Platform.OS === 'ios' ? '400' : '900' }, expiredClaimWarning: { marginTop: 9, borderRadius: 10, backgroundColor: '#FFF1F0', padding: 8, flexDirection: 'row', alignItems: 'center', gap: 6 }, expiredClaimWarningText: { color: '#B42318', fontSize: 9.5, fontWeight: Platform.OS === 'ios' ? '400' : '900' }, managedMeta: { color: '#7A8799', fontSize: 9.5, fontWeight: Platform.OS === 'ios' ? '400' : '600', marginTop: 8 },
});