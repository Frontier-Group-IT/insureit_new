import { readClaimDocumentBytes } from '@/lib/claim-document-upload';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, ActivityIndicator, Image, Keyboard, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { CustomerAnimatedSearchInput } from '@/components/customer-animated-search-input';
import { AnchoredSearchSelect } from '@/components/anchored-search-select';
import { Message, Screen } from '@/components/ui';
import { CustomerVehicleArtwork } from '@/components/customer-vehicle-artwork';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { getCurrentSession } from '@/lib/auth';
import { getOperationalCustomerContexts, isPortfolioCustomerContext, type CustomerAccountContext } from '@/lib/customer-context';
import { supabase } from '@/lib/supabase';
import { palette } from '@/lib/theme';
import type { InsuranceCompany, Vehicle } from '@/lib/types';

const defaultPolicyVehicle = require('../../assets/vehicles/pcp-car.webp');
const MAX_POLICY_COPY_SIZE_BYTES = 5 * 1024 * 1024;
type PickedPolicyCopy = { uri: string; name: string; mimeType: string | null; size: number | null };
type PolicyDateRow = { vehicle_id: string; start_date: string; end_date: string };
type ProtectionState = { label: string; tone: 'red' | 'orange' | 'green'; blocking: boolean };

export default function AddPolicyScreen() {
  const router = useRouter();
  const { vehicleId } = useLocalSearchParams<{ vehicleId?: string }>();
  const [contexts, setContexts] = useState<CustomerAccountContext[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [blockedVehicleIds, setBlockedVehicleIds] = useState<Set<string>>(new Set());
  const [vehicleProtection, setVehicleProtection] = useState<Map<string, ProtectionState>>(new Map());
  const [companies, setCompanies] = useState<InsuranceCompany[]>([]);
  const [vehicleQuery, setVehicleQuery] = useState('');
  const [vehicleOpen, setVehicleOpen] = useState(false);
  const [selectedVehicleId, setSelectedVehicleId] = useState('');
  const [insurerQuery, setInsurerQuery] = useState('');
  const [insurerOpen, setInsurerOpen] = useState(false);
  const [selectedCompanyId, setSelectedCompanyId] = useState('');
  const [policyNo, setPolicyNo] = useState('');
  const [policyType, setPolicyType] = useState('');
  const [policyTypeOpen, setPolicyTypeOpen] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [premium, setPremium] = useState('');
  const [idv, setIdv] = useState('');
  const [policyCopy, setPolicyCopy] = useState<PickedPolicyCopy | null>(null);
  const [dateTarget, setDateTarget] = useState<{ label: string; value: string; onChange: (value: string) => void; autoEnd?: boolean } | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  const lockedToRouteVehicle = Boolean(vehicleId && selectedVehicleId);
  const selectedVehicle = vehicles.find((vehicle) => vehicle.id === selectedVehicleId) ?? null;
  const selectedInsurer = companies.find((company) => company.id === selectedCompanyId) ?? null;
  const policyProductOptions = useMemo(() => policyProductsForVehicleClass(selectedVehicle?.vehicle_type), [selectedVehicle]);
  const lockedVehicleStatus = selectedVehicle ? (vehicleProtection.get(selectedVehicle.id) ?? { label: 'No policy', tone: 'red' as const, blocking: false }) : { label: 'Loading', tone: 'red' as const, blocking: false };

  useEffect(() => {
    let active = true;
    async function load() {
      const session = await getCurrentSession();
      if (!session?.user) return router.replace('/login');
      const nextContexts = await getOperationalCustomerContexts();
      const ids = nextContexts.map((context) => context.customer_id);
      const [vehicleResult, companyResult, policyResult, externalPolicyResult] = await Promise.all([
        ids.length ? supabase.from('vehicles').select('*').in('customer_id', ids).order('vehicle_no') : Promise.resolve({ data: [] as Vehicle[] }),
        supabase.from('insurance_companies').select('*').order('name'),
        ids.length ? supabase.from('policies').select('vehicle_id,start_date,end_date').in('customer_id', ids) : Promise.resolve({ data: [] as PolicyDateRow[] }),
        ids.length ? (supabase as any).from('external_policies').select('vehicle_id,start_date,end_date').in('customer_id', ids) : Promise.resolve({ data: [] as PolicyDateRow[] }),
      ]);
      if (!active) return;
      const nextVehicles = (vehicleResult.data ?? []) as Vehicle[];
      const rowsByVehicle = new Map<string, PolicyDateRow[]>();
      for (const row of [...((policyResult.data ?? []) as PolicyDateRow[]), ...((externalPolicyResult.data ?? []) as PolicyDateRow[])]) {
        const list = rowsByVehicle.get(row.vehicle_id) ?? [];
        list.push(row);
        rowsByVehicle.set(row.vehicle_id, list);
      }
      const nextProtection = new Map(nextVehicles.map((vehicle) => [vehicle.id, vehicleProtectionState(rowsByVehicle.get(vehicle.id) ?? [])]));
      const nextBlockedVehicleIds = new Set(Array.from(nextProtection.entries()).filter(([, state]) => state.blocking).map(([id]) => id));
      const requestedVehicle = vehicleId ? nextVehicles.find((vehicle) => vehicle.id === vehicleId) : null;
      const routeVehicle = requestedVehicle && !nextBlockedVehicleIds.has(requestedVehicle.id) ? requestedVehicle : null;
      setContexts(nextContexts);
      setVehicles(nextVehicles);
      setBlockedVehicleIds(nextBlockedVehicleIds);
      setVehicleProtection(nextProtection);
      setCompanies((companyResult.data ?? []) as InsuranceCompany[]);
      setSelectedCustomerId((routeVehicle ?? requestedVehicle)?.customer_id ?? nextContexts[0]?.customer_id ?? '');
      if (routeVehicle) {
        setSelectedVehicleId(routeVehicle.id);
        setVehicleQuery(routeVehicle.vehicle_no);
      } else if (requestedVehicle && nextBlockedVehicleIds.has(requestedVehicle.id)) {
        setMessage('This vehicle already has an active policy. A second policy cannot be added until the current policy expires.');
      }
    }
    void load();
    return () => { active = false; };
  }, [router, vehicleId]);

  const accountVehicles = useMemo(() => vehicles.filter((vehicle) => vehicle.customer_id === selectedCustomerId), [selectedCustomerId, vehicles]);
  const filteredVehicles = useMemo(() => {
    const query = vehicleQuery.trim().toLowerCase();
    const base = query ? accountVehicles.filter((vehicle) => `${vehicle.vehicle_no} ${vehicle.make ?? ''} ${vehicle.model ?? ''}`.toLowerCase().includes(query)) : accountVehicles;
    return base.slice(0, 30);
  }, [accountVehicles, vehicleQuery]);
  const filteredCompanies = useMemo(() => {
    const query = insurerQuery.trim().toLowerCase();
    const base = query ? companies.filter((company) => company.name.toLowerCase().includes(query)) : companies;
    return base.slice(0, 30);
  }, [companies, insurerQuery]);

  function chooseStartDate(value: string) {
    setStartDate(value);
    setEndDate(defaultPolicyEndDate(value));
  }

  async function pickPolicyCopy() {
    setMessage('');
    const result = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'], copyToCacheDirectory: true });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    if (asset.size && asset.size > MAX_POLICY_COPY_SIZE_BYTES) return setMessage('Policy copy must be 5 MB or smaller.');
    setPolicyCopy({ uri: asset.uri, name: asset.name, mimeType: asset.mimeType ?? null, size: asset.size ?? null });
  }

  async function save() {
    setMessage('');
    if (saving) return;
    const session = await getCurrentSession();
    if (!session?.user) return router.replace('/login');
    const target = contexts.find((context) => context.customer_id === selectedCustomerId);
    if (!target) return setMessage('Select the customer account for this policy.');
    if (!selectedVehicleId) return setMessage('Select a vehicle for this policy.');
    if (blockedVehicleIds.has(selectedVehicleId)) return setMessage('This vehicle already has an active policy.');
    if (!selectedCompanyId) return setMessage('Search and select the insurer.');
    if (!policyNo.trim()) return setMessage('Enter policy number.');
    if (!policyType.trim()) return setMessage('Select policy type.');
    if (!startDate) return setMessage('Select policy start date.');
    if (!endDate) return setMessage('Select policy end date.');
    if (new Date(endDate).getTime() < new Date(startDate).getTime()) return setMessage('End date must be after start date.');
    const premiumValue = premium ? Number(premium) : null;
    if (premiumValue !== null && (!Number.isFinite(premiumValue) || premiumValue < 0)) return setMessage('Enter a valid premium amount.');
    const idvValue = idv ? Number(idv) : null;
    if (idvValue !== null && (!Number.isFinite(idvValue) || idvValue < 0)) return setMessage('Enter a valid IDV.');

    const payload = {
      p_customer_id: target.customer_id,
      p_vehicle_id: selectedVehicleId,
      p_insurance_company_id: selectedCompanyId,
      p_policy_no: policyNo.trim().toUpperCase(),
      p_policy_type: policyType.trim(),
      p_start_date: startDate,
      p_end_date: endDate,
      p_premium_amount: premiumValue,
      p_insured_declared_value: idvValue,
    };

    setSaving(true);
    const result = await (supabase.rpc as any)('create_customer_external_policy', payload);
    if (result.error) {
      console.warn('Customer policy save failed', result.error.message);
      setSaving(false);
      return setMessage('We could not save this policy right now. Please try again.');
    }
    const createdPolicy = Array.isArray(result.data)
      ? result.data[0] as { id?: string } | undefined
      : result.data && typeof result.data === 'object' && 'id' in result.data
        ? result.data as { id?: string }
        : null;
    if (policyCopy && createdPolicy?.id) {
      const uploadError = await uploadPolicyCopy(target.customer_id, createdPolicy.id, policyCopy, session.user.id);
      if (uploadError) {
        console.warn('Customer policy copy upload failed', uploadError);
        setSaving(false);
        return setMessage('Policy saved, but the policy copy could not be uploaded. You can add the copy again later.');
      }
    }
    setSaving(false);
    router.replace(contexts.some(isPortfolioCustomerContext) ? '/customer/group/policies' : '/customer/policies');
  }

  return (
    <Screen title="Add Policy" showLogout showTitleHeader={false} topSpacing="compact">
      <View style={styles.policyHero}>
        <View pointerEvents="none" style={styles.heroGlow} />
        <View pointerEvents="none" style={styles.heroWave} />
        <View pointerEvents="none" style={styles.heroShield}><MaterialCommunityIcons name="shield-check-outline" size={64} color="#FFFFFF" /></View>
        <View style={styles.heroCopy}>
          <Text style={styles.compactTitle}>Add Policy</Text>
          <Text style={styles.heroSubtitle}>Keep your vehicle insured and secure</Text>
        </View>
        <View pointerEvents="none" style={styles.heroArtworkWrap}>
          {selectedVehicle ? <CustomerVehicleArtwork vehicle={selectedVehicle} fitHero style={styles.heroArtwork} /> : <Image source={defaultPolicyVehicle} style={styles.heroArtwork} resizeMode="contain" accessibilityLabel="Default vehicle illustration" />}
        </View>
      </View>
      <View style={styles.formCard}>
        {message ? <Message type="error">{message}</Message> : null}
        <View style={styles.referenceCard}>
          {lockedToRouteVehicle ? <LockedVehicle vehicle={selectedVehicle} status={lockedVehicleStatus} /> : <VehicleDropdown vehicles={filteredVehicles} protection={vehicleProtection} query={vehicleQuery} selectedVehicle={selectedVehicle} open={vehicleOpen} onToggle={() => setVehicleOpen((value) => !value)} onQueryChange={setVehicleQuery} onSelect={(vehicle) => { setSelectedVehicleId(vehicle.id); setVehicleQuery(''); setVehicleOpen(false); setSelectedCustomerId(vehicle.customer_id); setPolicyType((current) => (policyProductsForVehicleClass(vehicle.vehicle_type).includes(current) ? current : '')); }} />}
        </View>
        <View style={styles.referenceCard}>
          <View style={styles.referenceFieldRow}>
            <View pointerEvents="none" style={styles.redFieldIcon}><MaterialCommunityIcons name="domain" size={21} color="#CA2937" /></View>
            <View style={styles.flex}>
          <InsurerDropdown companies={filteredCompanies} query={insurerQuery} selectedInsurer={selectedInsurer} open={insurerOpen} onToggle={() => setInsurerOpen((value) => !value)} onQueryChange={setInsurerQuery} onSelect={(company) => { setSelectedCompanyId(company.id); setInsurerQuery(''); setInsurerOpen(false); }} />
            </View>
          </View>
        </View>
          <View style={styles.twoColumnRow}>
            <View style={styles.column}><InputField icon="identifier" label="Policy no. *" value={policyNo} onChangeText={(value) => setPolicyNo(value.replace(/\s/g, '').toUpperCase())} autoCapitalize="characters" /></View>
            <View style={styles.column}><PolicyTypeDropdown value={policyType} options={policyProductOptions} open={policyTypeOpen} onToggle={() => setPolicyTypeOpen((value) => !value)} onSelect={(value) => { setPolicyType(value); setPolicyTypeOpen(false); }} /></View>
          </View>

        <View style={styles.validityCard}>
          <View style={styles.validityHeading}>
            <View pointerEvents="none" style={styles.blueFieldIcon}><MaterialCommunityIcons name="calendar-check-outline" size={20} color="#174EA6" /></View>
            <Text style={styles.sectionTitle}>Policy Validity</Text>
          </View>
          <View style={styles.twoColumnRow}>
            <View style={styles.column}><PremiumDateField label="Start date *" value={startDate} onPress={() => setDateTarget({ label: 'Policy start date', value: startDate, onChange: chooseStartDate, autoEnd: true })} /></View>
            <View style={styles.column}><PremiumDateField label="End date *" value={endDate} onPress={() => setDateTarget({ label: 'Policy end date', value: endDate, onChange: setEndDate })} /></View>
          </View>

        </View>
          <View style={styles.twoColumnRow}>
            <View style={styles.column}><MoneyField label="IDV" value={idv} onChangeText={setIdv} /></View>
            <View style={styles.column}><MoneyField label="Premium" value={premium} onChangeText={setPremium} /></View>
          </View>

        <Pressable accessibilityRole="button" accessibilityLabel="Upload Policy Copy" onPress={() => void pickPolicyCopy()} style={styles.policyCopyButton}>
          <View pointerEvents="none" style={styles.redFieldIcon}><MaterialCommunityIcons name="file-document-outline" size={21} color="#CA2937" /></View>
          <View style={styles.flex}><Text style={styles.policyCopyTitle}>{policyCopy ? 'Policy copy selected' : 'Upload Policy Copy'}</Text><Text style={styles.policyCopyText} numberOfLines={1}>{policyCopy?.name ?? 'PDF or image, up to 5 MB'}</Text></View>
          <MaterialCommunityIcons name="upload-outline" size={20} color="#0A43A3" />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Save Policy" accessibilityState={{ disabled: saving, busy: saving }} disabled={saving} onPress={save} style={({ pressed }) => [styles.savePolicyButton, (pressed || saving) && styles.savePolicyDim]}>
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Svg width="100%" height="100%"><Defs><LinearGradient id="policySave" x1="0%" y1="0%" x2="100%" y2="100%"><Stop offset="0" stopColor="#EF4444" /><Stop offset="1" stopColor="#BC1025" /></LinearGradient></Defs><Rect width="100%" height="100%" fill="url(#policySave)" /></Svg>
          </View>
          {saving ? <ActivityIndicator color="#FFFFFF" /> : null}
          <Text style={styles.savePolicyText}>{saving ? 'Saving policy...' : 'Save Policy'}</Text>
        </Pressable>
      </View>
      <PremiumCalendarModal
        target={dateTarget}
        onClose={() => setDateTarget(null)}
        onSelect={(value) => {
          dateTarget?.onChange(value);
          setDateTarget(null);
        }}
      />
    </Screen>
  );
}

function LockedVehicle({ vehicle, status }: { vehicle: Vehicle | null; status: { label: string; tone: 'red' | 'orange' | 'green' } }) {
  const tone = lockedStatusTone(status.tone);
  return (
    <View style={styles.lockedVehicle}>
      <View style={styles.lockedIcon}><MaterialCommunityIcons name="truck-check-outline" size={18} color="#0A43A3" /></View>
      <View style={styles.flex}>
        <Text style={styles.lockedLabel}>Vehicle number</Text>
        <Text style={styles.lockedTitle} numberOfLines={1} adjustsFontSizeToFit={Platform.OS === 'ios'} minimumFontScale={0.72}>{vehicle?.vehicle_no ?? 'Loading vehicle'}</Text>
      </View>
      <View style={[styles.lockedStatusPill, { backgroundColor: tone.soft }]}><Text style={[styles.lockedStatusText, { color: tone.accent }]}>{status.label}</Text></View>
    </View>
  );
}

function lockedStatusTone(tone: 'red' | 'orange' | 'green') {
  if (tone === 'green') return { accent: '#12805C', soft: '#E8F8F0' };
  if (tone === 'orange') return { accent: '#B7791F', soft: '#FFF4E2' };
  return { accent: '#C43838', soft: '#FDECEC' };
}

function VehicleDropdown({ vehicles, protection, query, selectedVehicle, open, onToggle, onQueryChange, onSelect }: { vehicles: Vehicle[]; protection: Map<string, ProtectionState>; query: string; selectedVehicle: Vehicle | null; open: boolean; onToggle: () => void; onQueryChange: (value: string) => void; onSelect: (vehicle: Vehicle) => void }) {
  const anchorRef = useRef<View>(null);
  const searchInputRef = useRef<TextInput>(null);
  const [anchor, setAnchor] = useState({ x: 0, y: 0, width: 0, height: 0 });

  function focusSearchInput() {
    requestAnimationFrame(() => {
      setTimeout(() => searchInputRef.current?.focus(), 40);
    });
  }

  function closeSelector() {
    Keyboard.dismiss();
    if (open) onToggle();
  }

  function toggleSelector() {
    if (open) {
      Keyboard.dismiss();
      onToggle();
      return;
    }
    anchorRef.current?.measureInWindow((x, y, width, height) => {
      setAnchor({ x, y, width, height });
      onToggle();
    });
  }

  return (
    <View style={styles.referenceFieldRow}>
      <View pointerEvents="none" style={styles.redFieldIcon}><MaterialCommunityIcons name="car-outline" size={21} color="#CA2937" /></View>
      <View style={styles.vehicleField}>
      <Text style={styles.fieldLabel}>Vehicle Number *</Text>
      <View ref={anchorRef} collapsable={false} style={[styles.vehicleSelectButton, open && styles.vehicleSelectButtonHidden]}>
        <View pointerEvents="none" style={styles.vehicleSelectCopy}>
          <Text style={[styles.vehicleSelectValue, !selectedVehicle && styles.placeholder]} numberOfLines={1} adjustsFontSizeToFit={Platform.OS === 'ios'} minimumFontScale={0.72}>
            {selectedVehicle ? selectedVehicle.vehicle_no : 'Select vehicle'}
          </Text>
          {selectedVehicle ? (
            <Text style={styles.vehicleSelectMeta} numberOfLines={1} adjustsFontSizeToFit={Platform.OS === 'ios'} minimumFontScale={0.72}>
              {[selectedVehicle.make, selectedVehicle.model].filter(Boolean).join(' · ') || selectedVehicle.vehicle_type}
            </Text>
          ) : null}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open vehicle selector"
          accessibilityState={{ expanded: open }}
          hitSlop={8}
          onPress={toggleSelector}
          style={({ pressed }) => [styles.vehicleSelectorTrigger, pressed && styles.vehicleSelectorTriggerPressed]}
        >
          <MaterialCommunityIcons name="format-list-bulleted" size={20} color={palette.navy} />
        </Pressable>
      </View>
      </View>

      <Modal
        visible={open}
        transparent
        animationType="none"
        statusBarTranslucent
        onRequestClose={closeSelector}
        onShow={focusSearchInput}
      >
        <Pressable accessibilityRole="button" accessibilityLabel="Close vehicle selector" onPress={closeSelector} style={styles.vehicleDropdownOverlay}>
          <Pressable
            onPress={(event) => event.stopPropagation()}
            style={[
              styles.vehicleAnchoredMenu,
              {
                left: anchor.x,
                top: anchor.y + anchor.height + 4,
                width: anchor.width,
              },
            ]}
          >
            <View style={styles.vehicleSearch}>
              <MaterialCommunityIcons name="magnify" size={19} color="#145ED7" />
              <CustomerAnimatedSearchInput
                ref={searchInputRef}
                value={query}
                onChangeText={onQueryChange}
                autoCapitalize="characters"
                returnKeyType="search"
                placeholder="Search vehicle number, make or model"
                idleHints={["Search vehicle number, make or model", "Search by registration number", "Search by manufacturer or model"]}
                style={styles.vehicleSearchInput}
              />
            </View>

            <ScrollView
              keyboardShouldPersistTaps="always"
              showsVerticalScrollIndicator={false}
              style={styles.vehicleModalOptions}
            >
              {vehicles.length ? vehicles.map((vehicle) => {
                const active = selectedVehicle?.id === vehicle.id;
                const vehicleStatus = protection.get(vehicle.id) ?? { label: 'No policy', tone: 'red' as const, blocking: false };
                return (
                  <Pressable
                    key={vehicle.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active, disabled: vehicleStatus.blocking }}
                    disabled={vehicleStatus.blocking}
                    onPress={() => {
                      Keyboard.dismiss();
                      onSelect(vehicle);
                    }}
                    style={[
                      styles.vehicleOption,
                      active && styles.vehicleOptionActive,
                      vehicleStatus.blocking && styles.vehicleOptionDisabled,
                    ]}
                  >
                    <View style={styles.vehicleOptionCopy}>
                      <Text style={[styles.vehicleOptionText, active && styles.vehicleOptionTextActive, vehicleStatus.blocking && styles.disabledOptionText]} numberOfLines={1} adjustsFontSizeToFit={Platform.OS === 'ios'} minimumFontScale={0.72}>
                        {vehicle.vehicle_no}
                      </Text>
                      <Text style={styles.vehicleOptionMeta} numberOfLines={1} adjustsFontSizeToFit={Platform.OS === 'ios'} minimumFontScale={0.72}>
                        {[vehicle.make, vehicle.model].filter(Boolean).join(' · ') || vehicle.vehicle_type}
                      </Text>
                    </View>
                    {active ? <MaterialCommunityIcons name="check-circle" size={17} color="#0A43A3" /> : null}
                  </Pressable>
                );
              }) : <Text style={styles.emptyLookupText}>No matching vehicles found.</Text>}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function InsurerDropdown({ companies, query, selectedInsurer, open, onToggle, onQueryChange, onSelect }: { companies: InsuranceCompany[]; query: string; selectedInsurer: InsuranceCompany | null; open: boolean; onToggle: () => void; onQueryChange: (value: string) => void; onSelect: (company: InsuranceCompany) => void }) {
  return (
    <AnchoredSearchSelect
      label="Insurer *"
      selectedId={selectedInsurer?.id ?? null}
      selectedLabel={selectedInsurer?.name ?? null}
      placeholder="Select insurer"
      searchPlaceholder="Search insurer"
      query={query}
      open={open}
      options={companies.map((company) => ({ id: company.id, label: company.name }))}
      icon="domain"
      hideLeadingIcon
      onToggle={onToggle}
      onQueryChange={onQueryChange}
      onSelect={(option) => {
        const company = companies.find((item) => item.id === option.id);
        if (company) onSelect(company);
      }}
      emptyText="No matching insurer found."
      autoCapitalize="words"
    />
  );
}

function InputField({ label, icon, style, ...props }: React.ComponentProps<typeof TextInput> & { label: string; icon: keyof typeof MaterialCommunityIcons.glyphMap }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.inputShell}><MaterialCommunityIcons name={icon} size={17} color="#6A7A90" /><TextInput {...props} placeholderTextColor="#9AA7B8" style={[styles.input, style]} /></View>
    </View>
  );
}

function PolicyTypeDropdown({ value, options, open, onToggle, onSelect }: { value: string; options: string[]; open: boolean; onToggle: () => void; onSelect: (value: string) => void }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>Policy type *</Text>
      <Pressable accessibilityRole="button" onPress={onToggle} style={styles.selectButton}>
        <View style={styles.selectIcon}><MaterialCommunityIcons name="shield-car" size={18} color="#0A43A3" /></View>
        <Text style={[styles.selectValue, !value && styles.placeholder]} numberOfLines={1} adjustsFontSizeToFit={Platform.OS === 'ios'} minimumFontScale={0.72}>{value || 'Select'}</Text>
        <MaterialCommunityIcons name={open ? 'chevron-up' : 'chevron-down'} size={21} color={palette.navy} />
      </Pressable>
      {open ? <View style={styles.selectMenu}>{options.map((type) => {
        const active = value === type;
        return <Pressable key={type} accessibilityRole="button" onPress={() => onSelect(type)} style={[styles.selectOption, active && styles.selectOptionActive]}><Text style={[styles.selectOptionText, active && styles.selectOptionTextActive]} numberOfLines={1}>{type}</Text>{active ? <MaterialCommunityIcons name="check-circle" size={17} color={palette.navy} /> : null}</Pressable>;
      })}</View> : null}
    </View>
  );
}

function PremiumDateField({ label, value, onPress }: { label: string; value: string; onPress: () => void }) {
  return <View style={styles.field}><Text style={styles.fieldLabel}>{label}</Text><Pressable accessibilityRole="button" onPress={onPress} style={styles.dateButton}><View style={styles.dateIcon}><MaterialCommunityIcons name="calendar-month-outline" size={17} color="#0A43A3" /></View><Text style={[styles.dateValue, !value && styles.datePlaceholder]} numberOfLines={1}>{value ? formatDisplayDate(value) : label.replace(' *', '')}</Text></Pressable></View>;
}

function MoneyField({ label, value, onChangeText }: { label: string; value: string; onChangeText: (value: string) => void }) {
  return <View style={styles.moneyCard}><Text style={styles.fieldLabel}>{label} (Optional)</Text><View style={[styles.inputShell, styles.moneyInputShell]}><View pointerEvents="none" style={styles.moneyIcon}><Text style={styles.moneyPrefix}>₹</Text></View><TextInput value={value} onChangeText={(next) => onChangeText(next.replace(/[^0-9.]/g, ''))} keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor="#9AA7B8" style={styles.input} /></View></View>;
}

function PremiumCalendarModal({ target, onClose, onSelect }: { target: { label: string; value: string; onChange: (value: string) => void; autoEnd?: boolean } | null; onClose: () => void; onSelect: (value: string) => void }) {
  const [cursor, setCursor] = useState(() => monthStart(parseDate(target?.value ?? '') ?? new Date()));
  const selected = parseDate(target?.value ?? '');
  const days = useMemo(() => buildMonthDays(cursor), [cursor]);
  useEffect(() => { if (target) setCursor(monthStart(parseDate(target.value) ?? new Date())); }, [target]);
  return (
    <Modal visible={Boolean(target)} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <View style={styles.calendarScreen}>
        <View pointerEvents="none" style={styles.calendarAccent} />
        <View style={styles.calendarTopBar}>
          <Pressable accessibilityRole="button" onPress={onClose} style={styles.calendarClose}><MaterialCommunityIcons name="close" size={22} color={palette.navy} /></Pressable>
          <View style={styles.calendarHeadingCopy}><Text style={styles.calendarEyebrow}>Policy validity</Text><Text style={styles.calendarHeading} numberOfLines={1}>Select {target?.label ?? 'date'}</Text></View>
        </View>
        <View style={styles.calendarHero}><View style={styles.calendarHeroIcon}><MaterialCommunityIcons name={target?.autoEnd ? 'calendar-sync-outline' : 'calendar-check-outline'} size={27} color="#FFFFFF" /></View><View style={styles.flex}><Text style={styles.calendarHeroTitle}>{target?.label ?? 'Date'}</Text><Text style={styles.calendarHeroText}>{target?.autoEnd ? 'End date will be filled automatically' : target?.value ? formatDisplayDate(target.value) : 'No date selected yet'}</Text></View></View>
        <View style={styles.calendarCard}>
          <View style={styles.monthControl}>
            <Pressable accessibilityRole="button" onPress={() => setCursor((current) => new Date(current.getFullYear() - 1, current.getMonth(), 1))} style={styles.yearButton}><MaterialCommunityIcons name="chevron-double-left" size={19} color={palette.navy} /></Pressable>
            <Pressable accessibilityRole="button" onPress={() => setCursor((current) => new Date(current.getFullYear(), current.getMonth() - 1, 1))} style={styles.monthButton}><MaterialCommunityIcons name="chevron-left" size={22} color={palette.navy} /></Pressable>
            <View style={styles.monthTitleWrap}><Text style={styles.monthTitle}>{cursor.toLocaleDateString('en-IN', { month: 'long' })}</Text><Text style={styles.yearTitle}>{cursor.getFullYear()}</Text></View>
            <Pressable accessibilityRole="button" onPress={() => setCursor((current) => new Date(current.getFullYear(), current.getMonth() + 1, 1))} style={styles.monthButton}><MaterialCommunityIcons name="chevron-right" size={22} color={palette.navy} /></Pressable>
            <Pressable accessibilityRole="button" onPress={() => setCursor((current) => new Date(current.getFullYear() + 1, current.getMonth(), 1))} style={styles.yearButton}><MaterialCommunityIcons name="chevron-double-right" size={19} color={palette.navy} /></Pressable>
          </View>
          <View style={styles.weekRow}>{['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((item, index) => <Text key={`${item}-${index}`} style={styles.weekDay}>{item}</Text>)}</View>
          <View style={styles.calendarGrid}>{days.map((day, index) => {
            const isSelected = Boolean(selected && sameDate(selected, day.date));
            return <Pressable key={`${day.date.toISOString()}-${index}`} accessibilityRole="button" onPress={() => onSelect(formatIsoDate(day.date))} style={[styles.dayCell, !day.inMonth && styles.dayMuted, isSelected && styles.daySelected]}><Text style={[styles.dayText, !day.inMonth && styles.dayTextMuted, isSelected && styles.dayTextSelected]}>{day.date.getDate()}</Text></Pressable>;
          })}</View>
        </View>
        <View style={styles.calendarFooter}><Pressable accessibilityRole="button" onPress={() => onSelect(formatIsoDate(new Date()))} style={styles.todayButton}><Text style={styles.todayButtonText}>Use Today</Text></Pressable><Pressable accessibilityRole="button" onPress={onClose} style={styles.doneButton}><Text style={styles.doneButtonText}>Done</Text></Pressable></View>
      </View>
    </Modal>
  );
}

function vehicleProtectionState(rows: PolicyDateRow[]): ProtectionState {
  if (!rows.length) return { label: 'No policy', tone: 'red', blocking: false };
  const currentDate = formatIsoDate(new Date());
  const active = rows.filter((row) => row.start_date <= currentDate && row.end_date >= currentDate);
  const reference = (active.length ? active : rows).reduce((latest, row) => (new Date(row.end_date) > new Date(latest.end_date) ? row : latest));
  const days = Math.ceil((new Date(reference.end_date).getTime() - Date.now()) / 86400000);
  if (days < 0) return { label: 'Expired', tone: 'red', blocking: false };
  if (days <= 30) return { label: 'Renewal due', tone: 'orange', blocking: false };
  return { label: 'Protected', tone: 'green', blocking: true };
}

function policyProductsForVehicleClass(vehicleType?: string | null) {
  const normalized = (vehicleType ?? '').trim().toUpperCase();
  if (normalized === 'PCP' || normalized === 'TWP') return ['Package', 'Third Party', 'SAOD', 'Bundled', 'Long Term Package', 'Long Term Third Party'];
  return ['Package', 'Third Party', 'SAOD'];
}

function defaultPolicyEndDate(startIso: string) {
  const start = parseDate(startIso);
  if (!start) return '';
  const end = new Date(start.getFullYear() + 1, start.getMonth(), start.getDate());
  end.setDate(end.getDate() - 1);
  return formatIsoDate(end);
}

function parseDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(year, month - 1, day);
  if (parsed.getFullYear() !== year || parsed.getMonth() !== month - 1 || parsed.getDate() !== day) return null;
  return parsed;
}
function monthStart(date: Date) { return new Date(date.getFullYear(), date.getMonth(), 1); }
function buildMonthDays(month: Date) { const first = monthStart(month); const start = new Date(first); start.setDate(first.getDate() - first.getDay()); return Array.from({ length: 42 }, (_, index) => { const date = new Date(start); date.setDate(start.getDate() + index); return { date, inMonth: date.getMonth() === month.getMonth() }; }); }
function sameDate(a: Date, b: Date) { return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }
function formatIsoDate(date: Date) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; }
function formatDisplayDate(value: string) { const parsed = parseDate(value); return parsed ? parsed.toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' }) : value; }

async function uploadPolicyCopy(customerId: string, externalPolicyId: string, file: PickedPolicyCopy, userId: string) {
  const extension = file.name.includes('.') ? file.name.split('.').pop() : 'bin';
  const storagePath = `${customerId}/policy-copy/${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`;
  try {
    const body = await readClaimDocumentBytes(file.uri);
    const uploadResult = await supabase.storage.from('customer-documents').upload(storagePath, body, { contentType: file.mimeType ?? 'application/octet-stream', upsert: false });
    if (uploadResult.error) return uploadResult.error.message;
    const recordResult = await supabase.from('customer_documents').insert({ customer_id: customerId, external_policy_id: externalPolicyId, document_type: 'policy_copy', file_name: file.name, storage_bucket: 'customer-documents', storage_path: storagePath, mime_type: file.mimeType, file_size: file.size, uploaded_by: userId });
    if (recordResult.error) {
      await supabase.storage.from('customer-documents').remove([storagePath]);
      return recordResult.error.message;
    }
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : 'Upload failed.';
  }
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  compactTitle: { color: palette.navy, fontSize: 24, lineHeight: 29, fontWeight: '800' },
  policyHero: { minHeight: 150, backgroundColor: '#EAF4FF', borderRadius: 18, overflow: 'hidden', flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: 10, paddingTop: 14, marginBottom: 8 },
  heroCopy: { flex: 1, minWidth: 0, zIndex: 1 },
  heroSubtitle: { color: '#43566F', fontSize: 12, lineHeight: 17, marginTop: 4, maxWidth: 150 },
  heroGlow: { position: 'absolute', top: -28, right: -10, width: 190, height: 190, borderRadius: 95, backgroundColor: '#D6E9FC' },
  heroWave: { position: 'absolute', left: -30, right: -30, bottom: -25, height: 75, borderRadius: 70, backgroundColor: '#F2F8FF' },
  heroShield: { position: 'absolute', top: 5, right: 20, opacity: 0.85 },
  heroArtworkWrap: { width: '58%', height: 114, alignSelf: 'flex-end', justifyContent: 'flex-end', marginLeft: -8 },
  heroArtwork: { width: '100%', height: '100%' },
  formCard: { gap: 8 },
  referenceCard: { padding: 9, borderRadius: 14, borderWidth: 1, borderColor: '#E0EAF4', backgroundColor: '#F9FCFF' },
  referenceFieldRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  redFieldIcon: { width: 35, height: 35, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FDEBEC' },
  blueFieldIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F2F7FF' },
  validityCard: { padding: 9, borderRadius: 14, borderWidth: 1, borderColor: '#DAE8F8', backgroundColor: '#EAF3FD', gap: 6 },
  validityHeading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionTitle: { color: palette.navy, fontSize: 13, fontWeight: '800' },
  moneyCard: { padding: 8, gap: 5, borderRadius: 13, borderWidth: 1, borderColor: '#DCE8E5', backgroundColor: '#F9FDFB' },
  moneyInputShell: { backgroundColor: '#F3FCF7', borderColor: '#CDE9DA' },
  moneyIcon: { width: 23, height: 23, borderRadius: 7, backgroundColor: '#E5F6EB', alignItems: 'center', justifyContent: 'center' },
  savePolicyButton: { minHeight: 49, borderRadius: 15, overflow: 'hidden', backgroundColor: '#C51629', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 2 },
  savePolicyDim: { opacity: 0.75 },
  savePolicyText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  field: { gap: 5 },
  fieldLabel: { color: '#3F4D63', fontSize: 10.5, fontWeight: Platform.OS === 'ios' ? '400' : '700', letterSpacing: 0 },
  inputShell: { minHeight: 45, borderRadius: 12, borderWidth: 1, borderColor: '#D7E0EA', backgroundColor: '#FBFDFF', paddingHorizontal: 9, flexDirection: 'row', alignItems: 'center', gap: 7 },
  input: { flex: 1, minHeight: 43, color: palette.navy, fontSize: 12.6, fontWeight: Platform.OS === 'ios' ? '400' : '600', letterSpacing: 0 },
  twoColumnRow: { flexDirection: 'row', gap: 9 },
  column: { flex: 1, minWidth: 0 },
  lockedVehicle: { minHeight: 52, borderRadius: 14, borderWidth: 1, borderColor: '#B8D4F7', backgroundColor: '#FFFFFF', paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 9 },
  lockedIcon: { width: 32, height: 32, borderRadius: 11, backgroundColor: '#EAF3FF', alignItems: 'center', justifyContent: 'center' },
  lockedLabel: { color: '#607089', fontSize: 9.5, fontWeight: Platform.OS === 'ios' ? '400' : '700' },
  lockedTitle: { color: palette.navy, fontSize: 16, fontWeight: Platform.OS === 'ios' ? '500' : '900', letterSpacing: 0.3, marginTop: 1 },
  lockedStatusPill: { paddingHorizontal: 8, paddingVertical: 5, borderRadius: 999 },
  lockedStatusText: { fontSize: 9, fontWeight: Platform.OS === 'ios' ? '400' : '900' },
  vehicleField: { flex: 1, minWidth: 0, gap: 4 },
  vehicleSelectorTrigger: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', marginLeft: 'auto' },
  vehicleSelectorTriggerPressed: { backgroundColor: '#EEF5FF' },
  vehicleSelectButton: { minHeight: 45, borderRadius: 11, borderWidth: 1, borderColor: '#D7E0EA', backgroundColor: '#FFFFFF', paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  vehicleSelectButtonHidden: { opacity: 0 },
  selectVehicleArtwork: { width: 36, height: 36 },
  vehicleSelectCopy: { flex: 1, minWidth: 0 },
  vehicleSelectValue: { color: palette.navy, fontSize: 12.5, fontWeight: Platform.OS === 'ios' ? '500' : '900' },
  vehicleSelectMeta: { color: '#718198', fontSize: 10.5, fontWeight: Platform.OS === 'ios' ? '400' : '600', marginTop: 2 },
  vehicleDropdownOverlay: { flex: 1, backgroundColor: 'transparent' },
  vehicleAnchoredMenu: { position: 'absolute', maxHeight: 330, borderRadius: 15, borderWidth: 1, borderColor: '#C8D9EF', backgroundColor: '#FFFFFF', overflow: 'hidden', shadowColor: '#071D49', shadowOpacity: 0.16, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 12 },
  vehicleModalOptions: { maxHeight: 270 },
  vehicleSearch: { minHeight: 50, margin: 7, borderRadius: 12, borderWidth: 2, borderColor: '#6FA1EA', backgroundColor: '#F0F6FF', paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', gap: 8 },
  vehicleSearchInput: { flex: 1, minHeight: 46, color: palette.navy, fontSize: 13, fontWeight: Platform.OS === 'ios' ? '400' : '700' },
  vehicleOption: { minHeight: 54, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: '#EEF2F6' },
  vehicleOptionActive: { backgroundColor: '#EEF5FF' },
  vehicleOptionDisabled: { opacity: 0.48 },
  vehicleOptionText: { color: '#607089', fontSize: 12, fontWeight: Platform.OS === 'ios' ? '400' : '800' },
  vehicleOptionTextActive: { color: palette.navy, fontWeight: Platform.OS === 'ios' ? '400' : '900' },
  vehicleOptionMeta: { color: '#8A94A6', fontSize: 10.5, fontWeight: Platform.OS === 'ios' ? '400' : '600', marginTop: 2 },
  selectButton: { minHeight: 45, borderRadius: 12, borderWidth: 1, borderColor: '#D7E0EA', backgroundColor: '#FBFDFF', paddingHorizontal: 9, flexDirection: 'row', alignItems: 'center', gap: 7 },
  selectIcon: { width: 28, height: 28, borderRadius: 10, backgroundColor: '#EEF5FF', alignItems: 'center', justifyContent: 'center' },
  selectValue: { flex: 1, color: palette.navy, fontSize: 12.1, fontWeight: Platform.OS === 'ios' ? '500' : '700' },
  placeholder: { color: '#7A8798' },
  helperText: { color: '#8A94A6', fontSize: 10, lineHeight: 13, fontWeight: '500', marginTop: 4 },
  selectMenu: { borderRadius: 13, borderWidth: 1, borderColor: '#DCE8F4', backgroundColor: '#FFFFFF', overflow: 'hidden' },
  selectOption: { minHeight: 43, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: '#EEF2F6' },
  selectOptionActive: { backgroundColor: '#EEF5FF' },
  selectOptionText: { flex: 1, color: '#607089', fontSize: 11.5, fontWeight: Platform.OS === 'ios' ? '400' : '700' },
  selectOptionTextActive: { color: palette.navy, fontWeight: Platform.OS === 'ios' ? '400' : '800' },
  emptyLookupText: { color: '#7A8799', fontSize: 11, fontWeight: Platform.OS === 'ios' ? '400' : '700', paddingHorizontal: 11, paddingVertical: 12 },
  makeMenu: { borderRadius: 13, borderWidth: 1, borderColor: '#DCE8F4', backgroundColor: '#FFFFFF', overflow: 'hidden', marginTop: 7 },
  makeSearch: { minHeight: 42, backgroundColor: '#F8FBFF', borderBottomWidth: 1, borderBottomColor: '#E8EFF7', paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 7 },
  makeSearchInput: { flex: 1, minHeight: 40, color: palette.navy, fontSize: 12.5, fontWeight: Platform.OS === 'ios' ? '400' : '600' },
  makeOption: { minHeight: 46, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: '#EEF2F6' },
  makeOptionDisabled: { opacity: 0.48 },
  disabledOptionText: { color: '#8A94A6' },
  vehicleOptionCopy: { flex: 1, minWidth: 0 },
  vehicleOptionTrailing: { alignItems: 'flex-end', justifyContent: 'center', gap: 5, marginLeft: 8 },
  vehicleStatusPill: { maxWidth: 92, borderRadius: 999, paddingHorizontal: 7, paddingVertical: 4 },
  vehicleStatusText: { fontSize: 8.5, fontWeight: Platform.OS === 'ios' ? '400' : '900' },
  optionMeta: { color: '#7A8799', fontSize: 10, fontWeight: Platform.OS === 'ios' ? '400' : '600', marginTop: 2 },
  dateButton: { minHeight: 45, borderRadius: 12, borderWidth: 1, borderColor: '#CFE0F8', backgroundColor: '#F7FBFF', paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', gap: 7 },
  readonlyDate: { backgroundColor: '#F3F8FC' },
  dateIcon: { width: 28, height: 28, borderRadius: 10, backgroundColor: '#EAF3FF', alignItems: 'center', justifyContent: 'center' },
  dateValue: { flex: 1, color: palette.navy, fontSize: 11.5, fontWeight: Platform.OS === 'ios' ? '500' : '700' },
  datePlaceholder: { color: '#7F8EA4', fontWeight: Platform.OS === 'ios' ? '400' : '600' },
  moneyPrefix: { color: '#12805C', fontSize: 11, fontWeight: Platform.OS === 'ios' ? '400' : '900' },
  policyCopyButton: { minHeight: 56, borderRadius: 14, borderWidth: 1, borderColor: '#E0EAF4', backgroundColor: '#F9FCFF', paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', gap: 9 },
  policyCopyTitle: { color: palette.navy, fontSize: 11.5, fontWeight: Platform.OS === 'ios' ? '500' : '900' },
  policyCopyText: { color: '#607089', fontSize: 10, fontWeight: Platform.OS === 'ios' ? '400' : '700', marginTop: 2 },
  calendarScreen: { flex: 1, backgroundColor: '#EEF7FF', paddingHorizontal: 18, paddingTop: 18, paddingBottom: 18 },
  calendarAccent: { position: 'absolute', left: -70, right: -70, top: 118, height: 120, borderRadius: 70, backgroundColor: 'rgba(255,255,255,0.64)', transform: [{ rotate: '-7deg' }] },
  calendarTopBar: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 20 },
  calendarClose: { width: 42, height: 42, borderRadius: 15, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CFE0F8', alignItems: 'center', justifyContent: 'center' },
  calendarHeadingCopy: { flex: 1, minWidth: 0 },
  calendarEyebrow: { color: '#607089', fontSize: 10.5, fontWeight: Platform.OS === 'ios' ? '400' : '700' },
  calendarHeading: { color: palette.navy, fontSize: 20, lineHeight: 25, fontWeight: Platform.OS === 'ios' ? '500' : '800', marginTop: 1 },
  calendarHero: { minHeight: 78, borderRadius: 20, backgroundColor: palette.navy, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12, shadowColor: palette.navy, shadowOpacity: 0.16, shadowRadius: 13, elevation: 4 },
  calendarHeroIcon: { width: 46, height: 46, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.13)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  calendarHeroTitle: { color: '#FFFFFF', fontSize: 13, fontWeight: Platform.OS === 'ios' ? '500' : '800' },
  calendarHeroText: { color: '#CFE0F8', fontSize: 11.5, fontWeight: Platform.OS === 'ios' ? '400' : '600', marginTop: 3 },
  calendarCard: { flex: 1, borderRadius: 24, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DCE8F4', marginTop: 14, padding: 14, shadowColor: '#0A43A3', shadowOpacity: 0.08, shadowRadius: 16, elevation: 3 },
  monthControl: { minHeight: 52, borderRadius: 18, backgroundColor: '#F6FAFF', borderWidth: 1, borderColor: '#DCE8F4', paddingHorizontal: 7, flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 13 },
  monthButton: { width: 36, height: 36, borderRadius: 13, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DCE8F4', alignItems: 'center', justifyContent: 'center' },
  yearButton: { width: 31, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  monthTitleWrap: { flex: 1, alignItems: 'center' },
  monthTitle: { color: palette.navy, fontSize: 16, lineHeight: 20, fontWeight: Platform.OS === 'ios' ? '500' : '800' },
  yearTitle: { color: '#607089', fontSize: 11, fontWeight: Platform.OS === 'ios' ? '500' : '700', marginTop: 1 },
  weekRow: { flexDirection: 'row', marginBottom: 8 },
  weekDay: { width: `${100 / 7}%`, textAlign: 'center', color: '#607089', fontSize: 12, fontWeight: Platform.OS === 'ios' ? '400' : '800' },
  calendarGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayCell: { width: `${100 / 7}%`, aspectRatio: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 15, marginVertical: 2 },
  dayMuted: { opacity: 0.34 },
  daySelected: { backgroundColor: '#0A43A3', shadowColor: '#0A43A3', shadowOpacity: 0.18, shadowRadius: 8, elevation: 2 },
  dayText: { color: palette.navy, fontSize: 14, fontWeight: Platform.OS === 'ios' ? '400' : '700' },
  dayTextMuted: { color: '#7F8EA4' },
  dayTextSelected: { color: '#FFFFFF', fontWeight: Platform.OS === 'ios' ? '400' : '900' },
  calendarFooter: { flexDirection: 'row', gap: 10, marginTop: 14 },
  todayButton: { flex: 1, minHeight: 50, borderRadius: 15, borderWidth: 1, borderColor: '#B8D4F7', backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  todayButtonText: { color: palette.navy, fontSize: 13, fontWeight: Platform.OS === 'ios' ? '500' : '800' },
  doneButton: { flex: 1, minHeight: 50, borderRadius: 15, backgroundColor: '#0A43A3', alignItems: 'center', justifyContent: 'center' },
  doneButtonText: { color: '#FFFFFF', fontSize: 13, fontWeight: Platform.OS === 'ios' ? '500' : '800' },
});
