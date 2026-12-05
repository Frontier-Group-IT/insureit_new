import { CustomerVehicleArtwork } from '@/components/customer-vehicle-artwork';
import { formatAppDate } from '@/lib/indian-date';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Platform, Animated, Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { Card, EmptyState, LoadingState, Screen } from '@/components/ui';
import { getCurrentSession } from '@/lib/auth';
import { getInsurerLogoSource } from '@/lib/catalog-logos';
import { getOperationalCustomerContexts } from '@/lib/customer-context';
import { formatExternalPolicyNumber } from '@/lib/policy-number-display';
import { supabase } from '@/lib/supabase';
import { palette } from '@/lib/theme';
import type { InsuranceCompany, Vehicle } from '@/lib/types';

const truckSketch = require('../../assets/vehicles/gcv-truck.webp');
const carSketch = require('../../assets/vehicles/pcp-car.webp');
const busSketch = require('../../assets/vehicles/pcv-bus.webp');
const bikeSketch = require('../../assets/vehicles/twp-bike.png');
const jcbSketch = require('../../assets/vehicles/misd-cpm-jcb.png');

type VehiclePolicyDisplay = {
  id: string;
  vehicle_id: string;
  insurance_company_id: string;
  policy_no: string;
  start_date: string;
  end_date: string;
  source: 'sibl' | 'external';
};

export default function VehicleDetailScreen() {
  const router = useRouter();
  const { width: screenWidth } = useWindowDimensions();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [policies, setPolicies] = useState<VehiclePolicyDisplay[]>([]);
  const [companies, setCompanies] = useState<InsuranceCompany[]>([]);
  const [loading, setLoading] = useState(true);
  const [alertsExpanded, setAlertsExpanded] = useState(false);

  useEffect(() => {
    async function load() {
      if (!id) return;
      const session = await getCurrentSession();
      if (!session?.user) return router.replace('/login');
      const contexts = await getOperationalCustomerContexts();
      const ids = contexts.map((context) => context.customer_id);
      if (!ids.length) {
        setLoading(false);
        return;
      }

      const vehicleResult = await supabase.from('vehicles').select('*').eq('id', id).in('customer_id', ids).maybeSingle();
      setVehicle(vehicleResult.data);
      if (vehicleResult.data) {
        const [policyResult, externalPolicyResult, companyResult] = await Promise.all([
          supabase.from('policies').select('id,vehicle_id,insurance_company_id,policy_no,start_date,end_date').eq('vehicle_id', vehicleResult.data.id).in('customer_id', ids),
          (supabase as any).from('external_policies').select('id,vehicle_id,insurance_company_id,policy_no,start_date,end_date').eq('vehicle_id', vehicleResult.data.id).in('customer_id', ids),
          supabase.from('insurance_companies').select('*'),
        ]);
        const nextPolicies: VehiclePolicyDisplay[] = [
          ...((policyResult.data ?? []).map((policy) => ({ ...policy, source: 'sibl' as const }))),
          ...(((externalPolicyResult.data ?? []) as Omit<VehiclePolicyDisplay, 'source'>[]).map((policy) => ({ ...policy, source: 'external' as const }))),
        ];
        setPolicies(nextPolicies);
        setCompanies(companyResult.data ?? []);
      }
      setLoading(false);
    }
    void load();
  }, [id, router]);

  const latestPolicy = useMemo(() => selectVehiclePolicy(policies), [policies]);
  const latestPolicyActive = latestPolicy ? isPolicyActive(latestPolicy) : false;
  const latestPolicyCompany = latestPolicy ? companies.find((company) => company.id === latestPolicy.insurance_company_id) : null;
  const latestPolicyLogo = getInsurerLogoSource(latestPolicyCompany?.name);
  const latestPolicyNumber = latestPolicy
    ? latestPolicy.source === 'external'
      ? formatExternalPolicyNumber(latestPolicy.policy_no)
      : latestPolicy.policy_no
    : '';
  const policyState = latestPolicy ? policyStatus(latestPolicy.end_date) : { label: 'No policy', tone: 'red' as const, helper: 'Add a policy to complete protection' };
  const vehicleSummary = [vehicle?.make, vehicle?.model].filter(Boolean).join(' · ') || '-';
  const complianceItems = useMemo(() => vehicleComplianceItems(vehicle, latestPolicy), [latestPolicy, vehicle]);
  const alertItems = complianceItems.filter((item) => item.status !== 'ok');
  const vehicleImage = vehicle ? vehicleSketchFor(vehicle) : truckSketch;

  if (loading) return <Screen title="Vehicle Detail"><LoadingState /></Screen>;
  if (!vehicle) return <Screen title="Vehicle Detail"><EmptyState title="Vehicle not found" body="Please choose another vehicle from your list." /></Screen>;

  return (
    <Screen title="Vehicle Detail" subtitle={vehicle.vehicle_no} showLogout showTitleHeader={false} connectCustomerHeader>
      <View style={styles.heroTop}>
          <View style={styles.heroCopy}>
            <View style={styles.heroVehicleLine}>
              <Text style={styles.vehicleNo} numberOfLines={1} adjustsFontSizeToFit={Platform.OS === 'ios'} minimumFontScale={0.72}>{vehicle.vehicle_no}</Text>
              {policyState.tone === 'red' ? <PulseDot tone="red" /> : null}
            </View>
            <Text style={styles.vehiclePolicyHelper} numberOfLines={1} adjustsFontSizeToFit={Platform.OS === 'ios'} minimumFontScale={0.72}>
              {vehicleSummary}
            </Text>
          </View>
          {latestPolicyActive ? (
            <View style={styles.activeBadge}>
              <ActivePulseIndicator />
              <Text style={styles.activeBadgeText}>Active</Text>
            </View>
          ) : (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/customer/add-policy', params: { vehicleId: vehicle.id } } as any)}
              style={({ pressed }) => [styles.compactPolicyAction, pressed && styles.actionPressed]}
            >
              <MaterialCommunityIcons name="shield-plus-outline" size={14} color="#FFFFFF" />
              <Text style={styles.compactPolicyActionText}>Add policy</Text>
            </Pressable>
          )}
      </View>
      <View style={styles.heroCard}>
        <View style={[styles.vehicleImageShell, { height: Math.min(320, Math.round(screenWidth * (vehicleClassCode(vehicle) === 'PCP' ? 0.56 : 0.72))) }]}>
          <CustomerVehicleArtwork vehicle={vehicle} fallback={vehicleImage} fitHero style={styles.vehicleImage} />
        </View>
      </View>

      {!latestPolicyActive ? (
        <Card accessibilityRole="button" onPress={() => setAlertsExpanded((value) => !value)} style={styles.alertSection}>
          <View style={styles.compactSectionRow}>
            <View style={styles.alertIcon}>
              <MaterialCommunityIcons name="calendar-alert-outline" size={18} color="#B7791F" />
            </View>
            <View style={styles.sectionCopy}>
              <Text style={styles.sectionTitle}>Alerts and dues</Text>
              <Text style={styles.sectionHint}>Expired and renewal-due documents</Text>
            </View>
            <View style={[styles.alertCountBox, alertItems.length > 0 && styles.alertCountBoxWarning]}>
              <Text style={styles.alertCount}>{alertItems.length}</Text>
              <MaterialCommunityIcons name={alertsExpanded ? 'chevron-up' : 'chevron-down'} size={17} color={palette.navy} />
            </View>
          </View>
          {alertsExpanded ? <>
            <View style={styles.alertLegend}>
              <Dot tone="red" /><Text style={styles.legendText}>Expired</Text>
              <Dot tone="yellow" /><Text style={styles.legendText}>Renewal due</Text>
            </View>
            {alertItems.length ? alertItems.map((item) => <ComplianceRow key={item.key} item={item} />) : <Text style={styles.emptyText}>No expired or renewal-due documents found.</Text>}
          </> : null}
        </Card>
      ) : null}

      <Card style={styles.detailSection}>
        <View style={styles.sectionRow}>
          <View style={styles.detailIcon}>
            <MaterialCommunityIcons name="card-account-details-outline" size={19} color={palette.navy} />
          </View>
          <View style={styles.sectionCopy}>
            <Text style={styles.sectionTitle}>Vehicle details</Text>
            <Text style={styles.sectionHint}>Details stored for this vehicle</Text>
          </View>
        </View>
        <Text style={styles.detailGroupLabel}>Identity and registration</Text>
        <View style={styles.detailGrid}>
          <DetailCell icon="truck-outline" label="Vehicle type" value={vehicle.vehicle_type} />
          <DetailCell icon="factory" label="Make" value={vehicle.make} />
          <DetailCell icon="car-info" label="Model" value={vehicle.model} />
          <DetailCell icon="calendar-blank-outline" label="Manufacturing year" value={vehicle.year ? String(vehicle.year) : null} />
          <DetailCell icon="weight-kilogram" label="GVW" value={vehicle.gvw_kg ? `${vehicle.gvw_kg.toLocaleString('en-IN')} kg` : isPrivateVehicle(vehicle) ? 'N/A' : null} />
          <DetailCell icon="calendar-check-outline" label="Registration date" value={formatDate(vehicle.registration_date)} />
          <DetailCell icon="barcode" label="Chassis no." value={maskAlternateCharacters(vehicle.chassis_no)} />
          <DetailCell icon="engine-outline" label="Engine no." value={maskAlternateCharacters(vehicle.engine_no)} />
        </View>
        <Text style={styles.detailGroupLabel}>Compliance and permits</Text>
        <View style={styles.detailGrid}>
          <DetailCell icon="file-certificate-outline" label="Permit no." value={storedValueOrClassFallback(vehicle, vehicle.permit_no)} />
          <DetailCell icon="calendar-alert" label="Fitness expiry" value={storedDateOrClassFallback(vehicle, vehicle.fitness_expiry_date)} status={complianceStatus(vehicle.fitness_expiry_date).status} />
          <DetailCell icon="smog" label="PUC expiry" value={formatDate(vehicle.puc_expiry_date)} status={complianceStatus(vehicle.puc_expiry_date).status} />
          <DetailCell icon="road-variant" label="Road tax expiry" value={storedDateOrClassFallback(vehicle, vehicle.road_tax_expiry_date)} status={complianceStatus(vehicle.road_tax_expiry_date).status} />
          <DetailCell icon="map-marker-path" label="National permit expiry" value={storedDateOrClassFallback(vehicle, vehicle.national_permit_expiry_date)} status={complianceStatus(vehicle.national_permit_expiry_date).status} />
          <DetailCell icon="map-marker-radius-outline" label="Local permit expiry" value={storedDateOrClassFallback(vehicle, vehicle.local_permit_expiry_date)} status={complianceStatus(vehicle.local_permit_expiry_date).status} />
        </View>
      </Card>

      {latestPolicy ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open policy details"
          onPress={() => router.push({ pathname: '/customer/policy-detail', params: { id: latestPolicy.id, source: latestPolicy.source } } as any)}
          style={({ pressed }) => [styles.activePolicyCard, pressed && styles.activePolicyCardPressed]}
        >
          <View style={styles.activePolicyLogoWrap}>
            {latestPolicyLogo ? (
              <Image source={latestPolicyLogo} resizeMode="contain" style={styles.activePolicyLogo} />
            ) : (
              <MaterialCommunityIcons name="shield-outline" size={28} color={palette.navy} />
            )}
          </View>
          <View style={styles.activePolicyCopy}>
            <Text style={styles.activePolicyInsurer} numberOfLines={1} adjustsFontSizeToFit={Platform.OS === 'ios'} minimumFontScale={0.72}>{latestPolicyCompany?.name ?? 'Insurance policy'}</Text>
            <Text style={styles.activePolicyNumber} numberOfLines={1} adjustsFontSizeToFit={Platform.OS === 'ios'} minimumFontScale={0.72}>{latestPolicyNumber}</Text>
            <Text
              style={[
                styles.policyStatusHelper,
                policyState.tone === 'red' && styles.policyStatusHelperExpired,
                policyState.tone === 'orange' && styles.policyStatusHelperDue,
              ]}
              numberOfLines={1} adjustsFontSizeToFit={Platform.OS === 'ios'} minimumFontScale={0.72}
            >
              {policyState.helper}
            </Text>
          </View>
          <MaterialCommunityIcons name="arrow-right" size={30} color={palette.navy} />
        </Pressable>
      ) : null}
    </Screen>
  );
}

function DetailCell({ icon, label, value, status = 'ok' }: { icon: keyof typeof MaterialCommunityIcons.glyphMap; label: string; value?: string | null; status?: 'expired' | 'due' | 'ok' }) {
  const showDateDot = status === 'expired' || status === 'due';
  return <View style={styles.detailCell}><MaterialCommunityIcons name={icon} size={15} color={showDateDot ? status === 'expired' ? '#C43D2D' : '#B7791F' : palette.navy} /><View style={styles.detailCopy}><Text style={styles.detailLabel}>{label}</Text><View style={styles.detailValueRow}>{showDateDot ? <PulseDot tone={status === 'expired' ? 'red' : 'yellow'} /> : null}<Text style={[styles.detailValue, status === 'expired' && styles.detailValueExpired, status === 'due' && styles.detailValueDue]} numberOfLines={2}>{value || '-'}</Text></View></View></View>;
}

function maskAlternateCharacters(value?: string | null) {
  const normalized = String(value ?? '').trim();
  if (!normalized) return null;
  return normalized.split('').map((char, index) => index % 2 === 1 ? '•' : char).join('');
}

function selectVehiclePolicy(policies: VehiclePolicyDisplay[]) {
  return [...policies].sort((a, b) => {
    const activeDelta = Number(isPolicyActive(b)) - Number(isPolicyActive(a));
    return activeDelta || new Date(b.end_date).getTime() - new Date(a.end_date).getTime();
  })[0] ?? null;
}

function isPolicyActive(policy: Pick<VehiclePolicyDisplay, 'start_date' | 'end_date'>) {
  const now = new Date();
  const currentDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  return policy.start_date <= currentDate && policy.end_date >= currentDate;
}

function policyStatus(endDate: string) {
  const days = Math.ceil((new Date(endDate).getTime() - Date.now()) / 86400000);
  if (days < 0) return { label: 'Expired', tone: 'red' as const, helper: `Expired ${Math.abs(days)} day${Math.abs(days) === 1 ? '' : 's'} ago` };
  if (days <= 30) return { label: 'Renewal due', tone: 'orange' as const, helper: `${days} day${days === 1 ? '' : 's'} left for renewal` };
  return { label: 'Protected', tone: 'green' as const, helper: `${days} day${days === 1 ? '' : 's'} of cover remaining` };
}

type ComplianceItem = { key: string; label: string; date: string | null; status: 'expired' | 'due' | 'ok'; helper: string };

function ComplianceRow({ item }: { item: ComplianceItem }) {
  return (
    <View style={styles.complianceRow}>
      <View style={styles.complianceCopy}>
        <Text style={styles.complianceTitle}>{item.label}</Text>
        <View style={styles.complianceDateRow}>
          <PulseDot tone={item.status === 'expired' ? 'red' : 'yellow'} />
          <Text style={styles.complianceDate}>{formatDate(item.date)}</Text>
        </View>
      </View>
      <Text style={[styles.complianceStatus, item.status === 'expired' ? styles.complianceExpired : styles.complianceDue]}>{item.helper}</Text>
    </View>
  );
}

function Dot({ tone }: { tone: 'red' | 'yellow' }) {
  return <View style={[styles.statusDot, tone === 'red' ? styles.redDot : styles.yellowDot]} />;
}

function ActivePulseIndicator() {
  const progress = useRef(new Animated.Value(0)).current;
  const [reduceMotion, setReduceMotion] = useState(true);

  useEffect(() => {
    let mounted = true;
    let receivedChange = false;
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
      receivedChange = true;
      if (mounted) setReduceMotion(enabled);
    });
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (mounted && !receivedChange) setReduceMotion(enabled);
    }).catch(() => {});
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    progress.setValue(0);
    if (reduceMotion) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(progress, { toValue: 1, duration: 1150, useNativeDriver: true, isInteraction: false }),
      Animated.timing(progress, { toValue: 0, duration: 0, useNativeDriver: true, isInteraction: false }),
      Animated.delay(450),
    ]));
    loop.start();
    return () => loop.stop();
  }, [progress, reduceMotion]);

  return (
    <View style={styles.activeIndicator} accessible={false} importantForAccessibility="no-hide-descendants">
      {!reduceMotion ? <Animated.View pointerEvents="none" style={[styles.activePulseRing, {
        opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] }),
        transform: [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [1, 2.3] }) }],
      }]} /> : null}
      <View style={styles.activeIndicatorDot} />
    </View>
  );
}

function PulseDot({ tone }: { tone: 'red' | 'yellow' }) {
  const opacity = useRef(new Animated.Value(1)).current;
  const scale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.parallel([
        Animated.timing(opacity, { toValue: 0.35, duration: 650, useNativeDriver: true }),
        Animated.timing(scale, { toValue: 1.35, duration: 650, useNativeDriver: true }),
      ]),
      Animated.parallel([
        Animated.timing(opacity, { toValue: 1, duration: 650, useNativeDriver: true }),
        Animated.timing(scale, { toValue: 1, duration: 650, useNativeDriver: true }),
      ]),
    ]));
    loop.start();
    return () => loop.stop();
  }, [opacity, scale]);

  return <Animated.View style={[styles.animatedDot, tone === 'red' ? styles.redDot : styles.yellowDot, { opacity, transform: [{ scale }] }]} />;
}

function vehicleComplianceItems(vehicle: Vehicle | null, policy: VehiclePolicyDisplay | null): ComplianceItem[] {
  if (!vehicle) return [];
  return [
    { key: 'policy', label: 'Insurance policy', date: policy?.end_date ?? null },
    { key: 'fitness', label: 'Fitness certificate', date: vehicle.fitness_expiry_date },
    { key: 'puc', label: 'PUC certificate', date: vehicle.puc_expiry_date },
    { key: 'road_tax', label: 'Road tax', date: vehicle.road_tax_expiry_date },
    { key: 'national_permit', label: 'National permit', date: vehicle.national_permit_expiry_date },
    { key: 'local_permit', label: 'Local permit', date: vehicle.local_permit_expiry_date },
  ].map((item) => ({ ...item, ...complianceStatus(item.date) }));
}

function complianceStatus(date: string | null) {
  if (!date) return { status: 'ok' as const, helper: 'Not available' };
  const days = Math.ceil((new Date(date).getTime() - Date.now()) / 86400000);
  if (days < 0) return { status: 'expired' as const, helper: `${Math.abs(days)}d overdue` };
  if (days <= 45) return { status: 'due' as const, helper: `${days}d left` };
  return { status: 'ok' as const, helper: `${days}d left` };
}

function vehicleClassCode(vehicle: Vehicle) {
  const normalized = (vehicle.vehicle_type ?? '').trim().toUpperCase();
  if (normalized === 'PCP' || normalized.startsWith('PCP ')) return 'PCP';
  if (
    normalized === 'TWP'
    || normalized.startsWith('TWP ')
    || normalized.includes('TWO WHEEL')
    || normalized.includes('TWO-WHEEL')
    || normalized.includes('2 WHEEL')
    || normalized.includes('MOTORCYCLE')
    || normalized.includes('MOTOR CYCLE')
    || normalized.includes('BIKE')
    || normalized.includes('SCOOTER')
  ) return 'TWP';
  if (normalized === 'PCV' || normalized.startsWith('PCV ') || normalized.includes('PASSENGER') || normalized.includes('BUS')) return 'PCV';
  if (normalized === 'MISD' || normalized.startsWith('MISD ') || normalized.includes('MISCELLANEOUS')) return 'MISD';
  if (normalized === 'CPM' || normalized.startsWith('CPM ') || normalized.includes('PLANT') || normalized.includes('MACHINERY')) return 'CPM';
  if (normalized === 'GCV' || normalized.startsWith('GCV ') || normalized.includes('GOODS')) return 'GCV';
  if (normalized.includes('PRIVATE') || normalized.includes('CAR')) return 'PCP';
  return normalized || 'GCV';
}

function vehicleSketchFor(vehicle: Vehicle) {
  switch (vehicleClassCode(vehicle)) {
    case 'PCP': return carSketch;
    case 'PCV': return busSketch;
    case 'TWP': return bikeSketch;
    case 'MISD':
    case 'CPM': return jcbSketch;
    default: return truckSketch;
  }
}

function isPrivateVehicle(vehicle: Vehicle) {
  return vehicleClassCode(vehicle) === 'PCP';
}

function storedValueOrClassFallback(vehicle: Vehicle, value?: string | null) {
  const normalized = String(value ?? '').trim();
  if (normalized) return normalized;
  return isPrivateVehicle(vehicle) ? 'N/A' : null;
}

function storedDateOrClassFallback(vehicle: Vehicle, value?: string | null) {
  if (value) return formatDate(value);
  return isPrivateVehicle(vehicle) ? 'N/A' : '-';
}

function formatDate(value?: string | null) {
  if (!value) return '-';
  return formatAppDate(value);
}

const styles = StyleSheet.create({
  heroCard: { marginTop: 0, marginHorizontal: -14, overflow: 'hidden', borderRadius: 0, marginBottom: 10, backgroundColor: '#FFFFFF' },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingTop: 10, paddingBottom: 6, backgroundColor: '#FFFFFF' },
  heroCopy: { flex: 1, minWidth: 0 },
  heroVehicleLine: { flexDirection: 'row', alignItems: 'center', gap: 7, minWidth: 0 },
  vehicleNo: { flexShrink: 1, color: palette.navy, fontSize: 18, lineHeight: 22, fontWeight: Platform.OS === 'ios' ? '400' : '900' },
  vehiclePolicyHelper: { color: '#617086', fontSize: 10.5, lineHeight: 14, fontWeight: Platform.OS === 'ios' ? '400' : '700', marginTop: 3 },
  vehiclePolicyHelperExpired: { color: '#FFD8D5' },
  vehicleImageShell: { width: '100%', alignItems: 'center', justifyContent: 'center' },
  vehicleImage: { width: '100%', height: '100%' },
  compactPolicyAction: { minHeight: 30, borderRadius: 10, borderWidth: 1, borderColor: palette.navy, paddingHorizontal: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, backgroundColor: palette.navy, marginLeft: 'auto', shadowColor: palette.navy, shadowOpacity: 0.16, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  compactPolicyActionText: { color: '#FFFFFF', fontSize: 9.5, fontWeight: Platform.OS === 'ios' ? '400' : '900' },
  activeBadge: { minHeight: 28, borderRadius: 999, paddingHorizontal: 11, flexDirection: 'row', gap: 5, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E9F8EE', borderWidth: 1, borderColor: '#B7E4C7', marginLeft: 'auto' },
  activeIndicator: { width: 14, height: 14, alignItems: 'center', justifyContent: 'center' },
  activeIndicatorDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#22A557' },
  activePulseRing: { position: 'absolute', width: 8, height: 8, borderRadius: 4, backgroundColor: '#22A557' },
  activeBadgeText: { color: '#18794E', fontSize: 10.5, fontWeight: Platform.OS === 'ios' ? '400' : '900' },
  actionPressed: { opacity: 0.86, transform: [{ scale: 0.97 }] },
  activePolicyCard: { minHeight: 82, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D9E3F0' },
  activePolicyCardPressed: { opacity: 0.88, transform: [{ scale: 0.99 }] },
  activePolicyLogoWrap: { width: 56, height: 56, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F8FAFD', overflow: 'hidden' },
  activePolicyLogo: { width: 48, height: 48 },
  activePolicyCopy: { flex: 1, minWidth: 0 },
  activePolicyInsurer: { color: '#64748B', fontSize: 9, lineHeight: 12, fontWeight: Platform.OS === 'ios' ? '400' : '800', textTransform: 'uppercase' },
  activePolicyNumber: { color: palette.navy, fontSize: 12.5, lineHeight: 16, fontWeight: Platform.OS === 'ios' ? '500' : '900', marginTop: 3 },
  policyStatusHelper: { color: '#18794E', fontSize: 8, lineHeight: 10.5, fontWeight: Platform.OS === 'ios' ? '400' : '700', marginTop: 2 },
  policyStatusHelperExpired: { color: '#B42318' },
  policyStatusHelperDue: { color: '#946200' },
  alertSection: { padding: 10, backgroundColor: '#FFFBF3', borderColor: '#E8D7B5', borderWidth: 1 },
  detailSection: { backgroundColor: '#FFFFFF', borderColor: '#E2E8F0' },
  sectionRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 6 },
  compactSectionRow: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 9 },
  alertIcon: { width: 34, height: 34, borderRadius: 11, backgroundColor: '#FFF1D8', alignItems: 'center', justifyContent: 'center' },
  alertCountBox: { minWidth: 44, height: 30, borderRadius: 10, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E8D7B5', paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2 },
  alertCountBoxWarning: { backgroundColor: '#FFF4E2', borderColor: '#D8B978' },
  alertCount: { color: '#8A641E', fontSize: 14, fontWeight: Platform.OS === 'ios' ? '500' : '900' },
  detailIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: '#EAF3FF', alignItems: 'center', justifyContent: 'center' },
  sectionCopy: { flex: 1, minWidth: 0 },
  sectionTitle: { color: palette.navy, fontSize: 14.5, lineHeight: 18, fontWeight: Platform.OS === 'ios' ? '500' : '700' },
  sectionHint: { color: palette.slate, fontSize: 11, fontWeight: '500', lineHeight: 15, marginTop: 1, marginBottom: 2 },
  alertLegend: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4, marginBottom: 8 },
  legendText: { color: '#5F6B7A', fontSize: 10.5, fontWeight: Platform.OS === 'ios' ? '400' : '600', marginRight: 8 },
  complianceRow: { minHeight: 48, borderRadius: 13, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E8D7B5', paddingHorizontal: 10, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 7 },
  complianceCopy: { flex: 1, minWidth: 0 },
  complianceTitle: { color: palette.navy, fontSize: 12.5, lineHeight: 16, fontWeight: Platform.OS === 'ios' ? '500' : '700' },
  complianceDateRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 1 },
  complianceDate: { color: '#667085', fontSize: 11, lineHeight: 14, fontWeight: '500', marginTop: 1 },
  complianceStatus: { fontSize: 11, fontWeight: Platform.OS === 'ios' ? '400' : '700' },
  complianceExpired: { color: '#C43D2D' },
  complianceDue: { color: '#B7791F' },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  animatedDot: { width: 8, height: 8, borderRadius: 4 },
  redDot: { backgroundColor: '#C43D2D' },
  yellowDot: { backgroundColor: '#F6C33B' },
  detailGroupLabel: { color: '#0A43A3', fontSize: 9.5, fontWeight: Platform.OS === 'ios' ? '400' : '900', letterSpacing: .55, textTransform: 'uppercase', marginTop: 8, marginBottom: 2 },
  detailGrid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 10, rowGap: 0, marginTop: 4 },
  detailCell: { width: '48%', minHeight: 50, paddingVertical: 8, flexDirection: 'row', gap: 7, borderBottomWidth: 1, borderBottomColor: '#E5ECF5' },
  detailCopy: { flex: 1, minWidth: 0 },
  detailLabel: { color: '#64748B', fontSize: 9.5, fontWeight: '500', textTransform: 'uppercase' },
  detailValueRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
  detailValue: { flex: 1, color: palette.ink, fontSize: 12, lineHeight: 15, fontWeight: '500' },
  detailValueExpired: { color: '#B42318', fontWeight: Platform.OS === 'ios' ? '500' : '800' },
  detailValueDue: { color: '#946200', fontWeight: Platform.OS === 'ios' ? '500' : '800' },
  emptyText: { color: palette.slate, fontSize: 12.5, lineHeight: 18, fontWeight: '500', marginTop: 6 },
});