import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Platform, ActivityIndicator, Alert, Image, Keyboard, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions, type ImageSourcePropType } from 'react-native';

import { AnchoredSearchSelect } from '@/components/anchored-search-select';
import { Screen } from '@/components/ui';
import { CustomerVehiclePreviewArtwork } from '@/components/customer-vehicle-preview-artwork';
import { getCurrentSession } from '@/lib/auth';
import { getInsurerLogoSource, getVehicleBrandLogoSource } from '@/lib/catalog-logos';
import { customerAccountTitle, getOperationalCustomerContexts, isPortfolioCustomerContext, partnerTypeLabel, type CustomerAccountContext } from '@/lib/customer-context';
import { lookupCustomerRc } from '@/lib/customer-rc-lookup';
import { supabase } from '@/lib/supabase';
import { palette } from '@/lib/theme';
import type { InsuranceCompany } from '@/lib/types';

const vehicleClasses = [
  { value: 'PCP', label: 'PCP - Private Car' },
  { value: 'TWP', label: 'TWP - Two Wheeler' },
  { value: 'GCV', label: 'GCV - Goods Carrying Vehicle' },
  { value: 'PCV', label: 'PCV - Passenger Carrying Vehicle' },
  { value: 'MISD', label: 'MISD - Miscellaneous Vehicle' },
  { value: 'CPM', label: 'CPM - Contractor Plant & Machinery' },
];
const fuelOptions = ['Petrol', 'Diesel', 'CNG', 'Electric', 'Hybrid', 'Bi-Fuel', 'Other'];
const MAX_POLICY_COPY_SIZE_BYTES = 5 * 1024 * 1024;
type PickedPolicyCopy = { uri: string; name: string; mimeType: string | null; size: number | null };
type RcLookupState = 'idle' | 'loading' | 'success' | 'error';
type ComplianceKey = 'fitness' | 'puc' | 'road_tax' | 'national_permit' | 'local_permit';
type ErrorPopupState = { title: string; message: string; actionLabel?: string; onAction?: () => void } | null;

export default function AddVehicleScreen() {
  const { width: windowWidth } = useWindowDimensions();
  const vehicleHeroHeight = Math.min(110, Math.max(76, Math.round((windowWidth - 28) * 0.25)));
  const router = useRouter();
  const params = useLocalSearchParams<{ fromExchange?: string | string[] }>();
  const fromExchangeParam = Array.isArray(params.fromExchange) ? params.fromExchange[0] : params.fromExchange;
  const returnToExchange = fromExchangeParam === '1';
  const [contexts, setContexts] = useState<CustomerAccountContext[]>([]);
  const [manufacturers, setManufacturers] = useState<string[]>([]);
  const [companies, setCompanies] = useState<InsuranceCompany[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [accountOpen, setAccountOpen] = useState(false);
  const [activeSelector, setActiveSelector] = useState<'make' | 'year' | 'class' | 'fuel' | 'insurer' | null>(null);
  const makeOpen = activeSelector === 'make';
  const setMakeOpen = (open: boolean) => setActiveSelector(current => open ? 'make' : current === 'make' ? null : current);
  const [makeQuery, setMakeQuery] = useState('');
  const insurerOpen = activeSelector === 'insurer';
  const setInsurerOpen = (open: boolean) => setActiveSelector(current => open ? 'insurer' : current === 'insurer' ? null : current);
  const [vehicleNo, setVehicleNo] = useState('');
  const [vehicleType, setVehicleType] = useState('');
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('');
  const [chassisNo, setChassisNo] = useState('');
  const [engineNo, setEngineNo] = useState('');
  const [fuelType, setFuelType] = useState('');
  const [gvwKg, setGvwKg] = useState('');
  const [engineCapacityCc, setEngineCapacityCc] = useState('');
  const [seatingCapacity, setSeatingCapacity] = useState('');
  const [lastFetchedRc, setLastFetchedRc] = useState('');
  const [insurerQuery, setInsurerQuery] = useState('');
  const [selectedCompanyId, setSelectedCompanyId] = useState('');
  const [policyNo, setPolicyNo] = useState('');
  const [policyStartDate, setPolicyStartDate] = useState('');
  const [policyEndDate, setPolicyEndDate] = useState('');
  const [premium, setPremium] = useState('');
  const [idv, setIdv] = useState('');
  const [policyCopy, setPolicyCopy] = useState<PickedPolicyCopy | null>(null);
  const [registrationDate, setRegistrationDate] = useState('');
  const [fitnessExpiryDate, setFitnessExpiryDate] = useState('');
  const [pucExpiryDate, setPucExpiryDate] = useState('');
  const [roadTaxExpiryDate, setRoadTaxExpiryDate] = useState('');
  const [nationalPermitExpiryDate, setNationalPermitExpiryDate] = useState('');
  const [localPermitExpiryDate, setLocalPermitExpiryDate] = useState('');
  const [dateTarget, setDateTarget] = useState<{ label: string; value: string; onChange: (value: string) => void; autoEnd?: boolean; range?: { start: string; end: string } } | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorPopup, setErrorPopup] = useState<ErrorPopupState>(null);
  const [rcLookupState, setRcLookupState] = useState<RcLookupState>('idle');
  const [rcLookupMessage, setRcLookupMessage] = useState('');
  const [rcSuccessPopup, setRcSuccessPopup] = useState('');
  const [insurerFetchedLocked, setInsurerFetchedLocked] = useState(false);
  const [policyNumberFetchedLocked, setPolicyNumberFetchedLocked] = useState(false);

  const selectedInsurer = companies.find((company) => company.id === selectedCompanyId) ?? null;
  const normalizedRc = normalizeRc(vehicleNo);
  const rcReady = isValidIndianRegistrationNumber(normalizedRc);
  const showVehiclePreview = rcLookupState !== 'loading' && (!lastFetchedRc || lastFetchedRc === normalizedRc);
  const modelOnlyPreview = Boolean(lastFetchedRc || (make.trim() && model.trim()) || rcLookupState === 'loading');
  const complianceKeys = useMemo(() => complianceKeysForVehicleType(vehicleType), [vehicleType]);
  const visibleDateFields = useMemo(() => {
    const all: Array<{ key: ComplianceKey; label: string; value: string; onChange: (value: string) => void }> = [
      { key: 'fitness', label: 'Fitness expiry', value: fitnessExpiryDate, onChange: setFitnessExpiryDate },
      { key: 'puc', label: 'PUC expiry', value: pucExpiryDate, onChange: setPucExpiryDate },
      { key: 'road_tax', label: 'Road tax expiry', value: roadTaxExpiryDate, onChange: setRoadTaxExpiryDate },
      { key: 'national_permit', label: 'National permit expiry', value: nationalPermitExpiryDate, onChange: setNationalPermitExpiryDate },
      { key: 'local_permit', label: 'Local permit expiry', value: localPermitExpiryDate, onChange: setLocalPermitExpiryDate },
    ];
    return all.filter((field) => complianceKeys.includes(field.key));
  }, [complianceKeys, fitnessExpiryDate, localPermitExpiryDate, nationalPermitExpiryDate, pucExpiryDate, roadTaxExpiryDate]);

  const capacity = capacityFieldForVehicleType(vehicleType, {
    gvwKg,
    engineCapacityCc,
    seatingCapacity,
    setGvwKg,
    setEngineCapacityCc,
    setSeatingCapacity,
  });

  useEffect(() => {
    let active = true;
    async function loadContexts() {
      const session = await getCurrentSession();
      if (!session?.user) return router.replace('/login');
      const operationalContexts = await getOperationalCustomerContexts();
      const groupParent = operationalContexts.find((context) => context.partner_type === 'group' && context.access_source === 'direct');
      const nextContexts = groupParent
        ? operationalContexts.filter((context) => context.customer_id !== groupParent.customer_id)
        : operationalContexts;
      if (!active) return;
      setContexts(nextContexts);
      setSelectedCustomerId(nextContexts[0]?.customer_id ?? '');
    }
    void loadContexts();
    return () => { active = false; };
  }, [router]);

  useEffect(() => {
    let active = true;
    async function loadLookups() {
      const [manufacturerResult, companyResult] = await Promise.all([
        supabase.from('vehicle_manufacturer_brands').select('brand_name').eq('is_active', true).order('brand_name', { ascending: true }),
        supabase.from('insurance_companies').select('*').order('name'),
      ]);
      if (!active) return;
      setCompanies((companyResult.data ?? []) as InsuranceCompany[]);
      if (manufacturerResult.error) setManufacturers([]);
      else setManufacturers(Array.from(new Set((manufacturerResult.data ?? []).map((item) => item.brand_name).filter(Boolean))));
    }
    void loadLookups();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!rcSuccessPopup) return;
    const timeout = setTimeout(() => setRcSuccessPopup(''), 1500);
    return () => clearTimeout(timeout);
  }, [rcSuccessPopup]);

  function showError(title: string, message: string, actionLabel?: string, onAction?: () => void) {
    setErrorPopup({ title, message, actionLabel, onAction });
  }

  function changeVehicleNo(value: string) {
    const next = value.replace(/[^A-Za-z0-9 -]/g, '').toUpperCase();
    setVehicleNo(next);
    if (normalizeRc(next) !== lastFetchedRc) {
      setRcLookupState('idle');
      setRcLookupMessage('');
      setRcSuccessPopup('');
      setInsurerFetchedLocked(false);
      setPolicyNumberFetchedLocked(false);
    }
  }

  async function fetchRcDetails() {
    if (rcLookupState === 'loading') return;
    setErrorPopup(null);
    setRcLookupMessage('');
    setRcSuccessPopup('');
    setInsurerFetchedLocked(false);
    setPolicyNumberFetchedLocked(false);

    const normalized = normalizeRc(vehicleNo);
    if (!isValidIndianRegistrationNumber(normalized)) {
      setRcLookupState('error');
      setRcLookupMessage('');
      return showError('Invalid registration number', 'Please enter the complete vehicle registration number.');
    }
    if (lastFetchedRc === normalized && rcLookupState === 'success') {
      Keyboard.dismiss();
      return;
    }

    if (selectedCustomerId) {
      const { data: existingVehicles } = await supabase.from('vehicles').select('id,vehicle_no').eq('customer_id', selectedCustomerId).limit(250);
      const duplicate = (existingVehicles ?? []).find((item) => normalizeRc(String(item.vehicle_no ?? '')) === normalized);
      if (duplicate) {
        setRcLookupState('error');
        setRcLookupMessage('');
        return showError('Vehicle already added', 'This vehicle is already added to this account.');
      }
    }

    setRcLookupState('loading');
    setRcLookupMessage('Fetching vehicle details…');
    try {
      const response = await lookupCustomerRc(normalized);
      const details = response.details;
      setVehicleNo(details.registrationNumber || normalized);
      if (details.registrationDate) setRegistrationDate(details.registrationDate);

      let manufacturerNeedsConfirmation = false;
      if (details.manufacturer) {
        const resolvedMake = resolveManufacturer(details.manufacturer, manufacturers);
        if (resolvedMake) {
          setMake(resolvedMake);
          setMakeQuery(resolvedMake);
          setMakeOpen(false);
        } else {
          setMake('');
          setMakeQuery(details.manufacturer);
          setMakeOpen(true);
          manufacturerNeedsConfirmation = true;
        }
      }

      let insurerNeedsConfirmation = false;
      if (details.insuranceCompany) {
        const resolvedInsurer = resolveInsuranceCompany(details.insuranceCompany, companies);
        if (resolvedInsurer) {
          setSelectedCompanyId(resolvedInsurer.id);
          setInsurerQuery(resolvedInsurer.name);
          setInsurerFetchedLocked(true);
        } else {
          setSelectedCompanyId('');
          setInsurerQuery(details.insuranceCompany);
          insurerNeedsConfirmation = true;
        }
      }
      if (details.policyNumber) {
        setPolicyNo(details.policyNumber.replace(/\s/g, '').toUpperCase());
        setPolicyNumberFetchedLocked(true);
      }
      if (details.policyStartDate) setPolicyStartDate(details.policyStartDate);
      else if (details.policyExpiryDate) setPolicyStartDate(defaultPolicyStartDate(details.policyExpiryDate));
      if (details.policyExpiryDate) setPolicyEndDate(details.policyExpiryDate);

      if (details.model) setModel(cleanProviderModel(details.model, details.manufacturer));
      if (details.manufacturingYear) setYear(details.manufacturingYear);
      const fetchedVehicleType = details.vehicleClass && vehicleClasses.some((item) => item.value === details.vehicleClass)
        ? details.vehicleClass
        : '';
      if (fetchedVehicleType) setVehicleType(fetchedVehicleType);
      if (details.chassisNumber) setChassisNo(details.chassisNumber);
      if (details.engineNumber) setEngineNo(details.engineNumber);
      if (details.fuelType && fuelOptions.includes(details.fuelType)) setFuelType(details.fuelType);

      setGvwKg('');
      setEngineCapacityCc('');
      setSeatingCapacity('');
      if ((fetchedVehicleType === 'GCV' || fetchedVehicleType === 'CPM') && isPositiveNumberString(details.gvwKg)) {
        setGvwKg(details.gvwKg!);
      } else if (fetchedVehicleType === 'PCV' && isPositiveIntegerString(details.seatingCapacity)) {
        setSeatingCapacity(details.seatingCapacity!);
      } else if (fetchedVehicleType && isPositiveNumberString(details.engineCapacityCc)) {
        setEngineCapacityCc(details.engineCapacityCc!);
      }
      if (details.fitnessExpiryDate) setFitnessExpiryDate(details.fitnessExpiryDate);
      if (details.pucExpiryDate) setPucExpiryDate(details.pucExpiryDate);
      if (details.roadTaxExpiryDate) setRoadTaxExpiryDate(details.roadTaxExpiryDate);
      if (details.nationalPermitExpiryDate) setNationalPermitExpiryDate(details.nationalPermitExpiryDate);
      if (details.localPermitExpiryDate) setLocalPermitExpiryDate(details.localPermitExpiryDate);

      setLastFetchedRc(normalized);
      setRcLookupState('success');
      Keyboard.dismiss();
      if (response.isStale) {
        setRcLookupMessage('Vehicle and policy details found from an earlier lookup. Please review before saving.');
      } else if (manufacturerNeedsConfirmation && insurerNeedsConfirmation) {
        setRcLookupMessage('Vehicle and policy details found. Please confirm the manufacturer and insurer before saving.');
      } else if (manufacturerNeedsConfirmation) {
        setRcLookupMessage('Vehicle and policy details found. Please confirm the manufacturer before saving.');
      } else if (insurerNeedsConfirmation) {
        setRcLookupMessage('Vehicle and policy details found. Please confirm the insurer before saving.');
      } else {
        setRcLookupMessage('');
        setRcSuccessPopup('Vehicle Details Fetched Successfully');
      }
    } catch (error) {
      setRcLookupState('error');
      setRcLookupMessage('');
      showError('Vehicle lookup failed', error instanceof Error ? error.message : 'We could not fetch vehicle details. You can continue manually.');
    }
  }

  function cancel() {
    if (saving || rcLookupState === 'loading') return;
    const leave = () => {
      if (router.canGoBack()) router.back();
      else router.replace(returnToExchange ? '/customer/exchange' : (contexts.some(isPortfolioCustomerContext) ? '/customer/group/fleet' : '/customer/vehicles'));
    };
    if (![vehicleNo, vehicleType, make, model, year, chassisNo, engineNo, fuelType, gvwKg, engineCapacityCc, seatingCapacity, registrationDate, fitnessExpiryDate, pucExpiryDate, roadTaxExpiryDate, nationalPermitExpiryDate, localPermitExpiryDate, selectedCompanyId, policyNo, policyStartDate, policyEndDate, premium, idv, policyCopy].some(Boolean)) return leave();
    Alert.alert('Discard vehicle details?', 'Your unsaved changes will be lost.', [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: leave },
    ]);
  }

  async function save() {
    setErrorPopup(null);
    if (saving) return;
    const session = await getCurrentSession();
    if (!session?.user) return router.replace('/login');
    const target = contexts.find((context) => context.customer_id === selectedCustomerId);
    if (!target) return showError('Customer account required', 'Please select the customer account for this vehicle.');
    if (!isValidIndianRegistrationNumber(normalizeRc(vehicleNo))) return showError('Invalid registration number', 'Please enter the complete vehicle registration number.');
    if (!vehicleType) return showError('Vehicle class required', 'Please select the vehicle class first.');
    if (!make.trim()) return showError('Manufacturer required', 'Please select the vehicle manufacturer first.');
    if (!model.trim()) return showError('Vehicle model required', 'Please enter the vehicle model first.');
    if (!year.trim()) return showError('Manufacturing year required', 'Please select the manufacturing year first.');
    const parsedYear = Number(year);
    if (!Number.isInteger(parsedYear) || parsedYear < 1950 || parsedYear > new Date().getFullYear() + 1) return showError('Invalid manufacturing year', 'Please enter a valid manufacturing year.');

    const usesGvw = vehicleType === 'GCV' || vehicleType === 'CPM';
    const usesSeats = vehicleType === 'PCV';
    const usesEngineCapacity = !usesGvw && !usesSeats;

    const parsedGvw = usesGvw && gvwKg ? Number(gvwKg) : null;
    const parsedCc = usesEngineCapacity && engineCapacityCc ? Number(engineCapacityCc) : null;
    const parsedSeats = usesSeats && seatingCapacity ? Number(seatingCapacity) : null;

    if (usesGvw && parsedGvw !== null && (!Number.isFinite(parsedGvw) || parsedGvw <= 0)) return showError('Invalid GVW', 'Please enter a valid GVW.');
    if (usesEngineCapacity && parsedCc !== null && (!Number.isFinite(parsedCc) || parsedCc <= 0)) return showError('Invalid engine capacity', 'Please enter a valid engine capacity.');
    if (usesSeats && parsedSeats !== null && (!Number.isInteger(parsedSeats) || parsedSeats <= 0)) return showError('Invalid seating capacity', 'Please enter a valid seating capacity.');

    const hasPolicyDetails = Boolean(selectedCompanyId || policyNo.trim() || policyStartDate || policyEndDate || premium.trim() || idv.trim() || policyCopy);
    if (hasPolicyDetails && !selectedCompanyId) return showError('Insurer not selected', 'Please select the insurer first to save the policy details.', 'Select Insurer', () => setInsurerOpen(true));
    if (hasPolicyDetails && !policyNo.trim()) return showError('Policy number required', 'Please enter the policy number first.');
    if (hasPolicyDetails && !policyStartDate) return showError('Policy start date required', 'Please select the policy start date first.');
    if (hasPolicyDetails && !policyEndDate) return showError('Policy end date required', 'Please select the policy end date first.');
    if (hasPolicyDetails && new Date(policyEndDate).getTime() < new Date(policyStartDate).getTime()) return showError('Invalid policy dates', 'Policy end date must be after the policy start date.');
    const premiumValue = premium ? Number(premium) : null;
    if (hasPolicyDetails && premiumValue !== null && (!Number.isFinite(premiumValue) || premiumValue < 0)) return showError('Invalid premium', 'Please enter a valid premium amount.');
    const idvValue = idv ? Number(idv) : null;
    if (hasPolicyDetails && idvValue !== null && (!Number.isFinite(idvValue) || idvValue < 0)) return showError('Invalid IDV', 'Please enter a valid IDV amount.');

    const rpcPayload = {
      p_customer_id: target.customer_id,
      p_vehicle_no: normalizeRc(vehicleNo),
      p_vehicle_type: vehicleType || null,
      p_make: make.trim(),
      p_model: model.trim(),
      p_year: parsedYear,
      p_chassis_no: cleanCode(chassisNo),
      p_engine_no: cleanCode(engineNo),
      p_permit_no: null,
      p_gvw_kg: parsedGvw,
      p_engine_capacity_cc: parsedCc,
      p_seating_capacity: parsedSeats,
      p_fuel_type: fuelType || null,
      p_registration_date: cleanDate(registrationDate),
      p_fitness_expiry_date: cleanDate(fitnessExpiryDate),
      p_puc_expiry_date: cleanDate(pucExpiryDate),
      p_road_tax_expiry_date: cleanDate(roadTaxExpiryDate),
      p_national_permit_expiry_date: cleanDate(nationalPermitExpiryDate),
      p_local_permit_expiry_date: cleanDate(localPermitExpiryDate),
    };

    setSaving(true);
    let { data: vehicleData, error } = await (supabase.rpc as any)('create_customer_vehicle_v2', rpcPayload);
    if (isMissingVehicleRpcSignature(error, 'create_customer_vehicle_v2')) {
      console.warn('create_customer_vehicle_v2 is unavailable; retrying compatible vehicle save');
      const compatiblePayload = {
        p_customer_id: rpcPayload.p_customer_id,
        p_vehicle_no: rpcPayload.p_vehicle_no,
        p_vehicle_type: rpcPayload.p_vehicle_type,
        p_make: rpcPayload.p_make,
        p_model: rpcPayload.p_model,
        p_year: rpcPayload.p_year,
        p_chassis_no: rpcPayload.p_chassis_no,
        p_engine_no: rpcPayload.p_engine_no,
        p_permit_no: rpcPayload.p_permit_no,
        p_gvw_kg: rpcPayload.p_gvw_kg,
        p_fuel_type: rpcPayload.p_fuel_type,
        p_registration_date: rpcPayload.p_registration_date,
        p_fitness_expiry_date: rpcPayload.p_fitness_expiry_date,
        p_puc_expiry_date: rpcPayload.p_puc_expiry_date,
        p_road_tax_expiry_date: rpcPayload.p_road_tax_expiry_date,
        p_national_permit_expiry_date: rpcPayload.p_national_permit_expiry_date,
        p_local_permit_expiry_date: rpcPayload.p_local_permit_expiry_date,
      };
      const fallback = await (supabase.rpc as any)('create_customer_vehicle', compatiblePayload);
      vehicleData = fallback.data;
      error = fallback.error;
      if (isMissingVehicleRpcSignature(error, 'create_customer_vehicle')) {
        const legacy = await (supabase.rpc as any)('create_customer_vehicle', {
          p_customer_id: rpcPayload.p_customer_id,
          p_vehicle_no: rpcPayload.p_vehicle_no,
          p_vehicle_type: rpcPayload.p_vehicle_type,
          p_make: rpcPayload.p_make,
          p_model: rpcPayload.p_model,
          p_year: rpcPayload.p_year,
        });
        vehicleData = legacy.data;
        error = legacy.error;
      }
    }
    if (error) {
      console.warn('Customer vehicle save failed', error.message);
      if (isDuplicateVehicleRegistrationError(error)) {
        const { data: existingVehicles } = await supabase
          .from('vehicles')
          .select('id,vehicle_no')
          .eq('customer_id', target.customer_id)
          .limit(250);
        const alreadyInThisAccount = (existingVehicles ?? []).some(
          (item) => normalizeRc(String(item.vehicle_no ?? '')) === rpcPayload.p_vehicle_no,
        );
        setSaving(false);
        if (alreadyInThisAccount) {
          return showError('Vehicle already added', 'This vehicle is already added to this account.');
        }
        return showError(
          'Vehicle already linked',
          'This vehicle is already linked to another customer. Please verify the vehicle details before continuing.',
        );
      }
      setSaving(false);
      return showError('Vehicle could not be saved', 'We could not save this vehicle right now. Please try again.');
    }

    const createdVehicle = Array.isArray(vehicleData) ? vehicleData[0] : vehicleData;
    if (!createdVehicle?.id) {
      setSaving(false);
      return showError('Vehicle confirmation failed', 'Vehicle was saved, but we could not confirm the new vehicle record.');
    }

    if (hasPolicyDetails) {
      const policyPayload = {
        p_customer_id: target.customer_id,
        p_vehicle_id: createdVehicle.id,
        p_insurance_company_id: selectedCompanyId,
        p_policy_no: policyNo.trim().toUpperCase(),
        p_policy_type: 'Motor',
        p_start_date: policyStartDate,
        p_end_date: policyEndDate,
        p_premium_amount: premiumValue,
        p_insured_declared_value: idvValue,
      };
      const policyResult = await (supabase.rpc as any)('create_customer_external_policy', policyPayload);
      if (policyResult.error) {
        console.warn('Customer vehicle policy save failed', policyResult.error.message);
        setSaving(false);
        return showError('Policy could not be saved', 'Vehicle was saved successfully, but the policy details could not be saved. You can add the policy again from the vehicle screen.');
      }
      if (policyCopy) {
        const uploadError = await uploadPolicyCopy(target.customer_id, policyCopy, session.user.id);
        if (uploadError) {
          console.warn('Customer vehicle policy copy upload failed', uploadError);
          setSaving(false);
          return showError('Policy copy upload failed', 'Vehicle and policy were saved, but the policy copy could not be uploaded. You can upload it again later.');
        }
      }
    }
    setSaving(false);
    router.replace(returnToExchange ? '/customer/exchange' : (contexts.some(isPortfolioCustomerContext) ? '/customer/group/fleet' : '/customer/vehicles'));
  }

  async function pickPolicyCopy() {
    setErrorPopup(null);
    const result = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'], copyToCacheDirectory: true });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    if (asset.size && asset.size > MAX_POLICY_COPY_SIZE_BYTES) return showError('Policy copy too large', 'Policy copy must be 5 MB or smaller.');
    setPolicyCopy({ uri: asset.uri, name: asset.name, mimeType: asset.mimeType ?? null, size: asset.size ?? null });
  }

  return (
    <Screen title="Add Vehicle" showLogout showTitleHeader={false} keyboardLayout={activeSelector ? 'stable' : 'aware'} topSpacing="customer-register" showVerticalScrollIndicator>
      <View style={styles.stickyPageHeading}>
        <Text accessibilityRole="header" style={styles.compactTitle}>Add Vehicle</Text>
      </View>
        {contexts.length > 1 ? <AccountDropdown contexts={contexts} selectedCustomerId={selectedCustomerId} open={accountOpen} onToggle={() => setAccountOpen((value) => !value)} onSelect={(customerId) => { setSelectedCustomerId(customerId); setAccountOpen(false); setRcLookupState('idle'); setRcLookupMessage(''); setRcSuccessPopup(''); setInsurerFetchedLocked(false); setPolicyNumberFetchedLocked(false); setLastFetchedRc(''); }} /> : null}
      <View style={styles.vehicleHero}>
        <View pointerEvents="none" style={styles.heroArtwork}>
          <CustomerVehiclePreviewArtwork account={selectedCustomerId} make={make} model={model} year={year} vehicleType={vehicleType} style={styles.heroImage} enabled={showVehiclePreview} modelOnly={modelOnlyPreview} loading={rcLookupState === 'loading'} frameHeights={{ compact: vehicleHeroHeight, model: vehicleHeroHeight }} />
        </View>
        <View style={styles.heroRcControls}>
          <RcLookupField value={vehicleNo} state={rcLookupState} valid={rcReady} fetched={rcLookupState === 'success' && lastFetchedRc === normalizedRc} onChangeText={changeVehicleNo} onFetch={() => void fetchRcDetails()} />
          {rcLookupMessage ? <Text accessibilityLiveRegion="polite" style={styles.rcHint}>{rcLookupMessage}</Text> : null}
        </View>
      </View>
      <View style={styles.formCard}>

        <FormSection title="Vehicle ownership" icon="truck-outline" tone="vehicle" logo={getVehicleBrandLogoSource(make)}>
          <PremiumDateField label="Registration date" value={registrationDate} onPress={() => setDateTarget({ label: 'Registration date', value: registrationDate, onChange: setRegistrationDate })} />
          <MakeDropdown required manufacturers={manufacturers} selectedMake={make} query={makeQuery} open={makeOpen} onToggle={() => { if (makeOpen) setMakeQuery(''); setMakeOpen(!makeOpen); }} onQueryChange={setMakeQuery} onSelect={(value) => { setMake(value); setMakeQuery(''); setMakeOpen(false); }} />
          <View style={styles.twoColumnRow}>
            <View style={styles.column}><InputField required icon="car-info" label="Model" value={model} onChangeText={setModel} /></View>
            <View style={styles.column}><YearDropdown open={activeSelector === 'year'} onOpenChange={open => setActiveSelector(current => open ? 'year' : current === 'year' ? null : current)} value={year} onSelect={setYear} /></View>
          </View>
        </FormSection>

        <FormSection title="Vehicle specification" icon="identifier" tone="identity">
          <VehicleTypeDropdown open={activeSelector === 'class'} onOpenChange={open => setActiveSelector(current => open ? 'class' : current === 'class' ? null : current)} required value={vehicleType} onSelect={(value) => {
            setVehicleType(value);
            if (value !== 'GCV' && value !== 'CPM') setGvwKg('');
            if (value !== 'PCV') setSeatingCapacity('');
            if (value === 'GCV' || value === 'CPM' || value === 'PCV') setEngineCapacityCc('');
          }} />
          <MaskedCodeField icon="barcode" label="Chassis number" value={chassisNo} onChangeText={setChassisNo} />
          <MaskedCodeField icon="engine-outline" label="Engine number" value={engineNo} onChangeText={setEngineNo} />
          <View style={styles.twoColumnRow}>
            <View style={styles.column}><FuelDropdown open={activeSelector === 'fuel'} onOpenChange={open => setActiveSelector(current => open ? 'fuel' : current === 'fuel' ? null : current)} value={fuelType} onSelect={setFuelType} /></View>
            <View style={styles.column}><InputField icon={capacity.icon} label={capacity.label} keyboardType={capacity.keyboardType} value={capacity.value} onChangeText={capacity.onChangeText} /></View>
          </View>
        </FormSection>

        {visibleDateFields.length ? (
          <FormSection title="Compliance & permit" icon="clipboard-pulse-outline" tone="operational">
            <View style={styles.dateGrid}>
              {visibleDateFields.map((field) => <View key={field.key} style={styles.dateCell}><PremiumDateField label={field.label} value={field.value} onPress={() => setDateTarget(field)} /></View>)}
            </View>
          </FormSection>
        ) : null}

        <FormSection title="Policy details · Optional" icon="file-document-outline" tone="policy" logo={getInsurerLogoSource(selectedInsurer?.name)}>
          <SearchInsurer locked={insurerFetchedLocked} query={insurerQuery} selectedInsurer={selectedInsurer} companies={companies.filter((company) => !insurerQuery.trim() || company.name.toLowerCase().includes(insurerQuery.trim().toLowerCase())).slice(0, 30)} open={insurerOpen} onToggle={() => { if (insurerOpen) setInsurerQuery(''); setInsurerOpen(!insurerOpen); }} onChange={setInsurerQuery} onSelect={(company) => { setSelectedCompanyId(company.id); setInsurerQuery(''); setInsurerOpen(false); }} />
          <MaskedCodeField locked={policyNumberFetchedLocked} icon="identifier" label="Policy no." value={policyNo} onChangeText={setPolicyNo} />
          <View style={styles.twoColumnRow}>
            <View style={styles.column}><PremiumDateField label="Start date" value={policyStartDate} onPress={() => setDateTarget({ label: 'Policy validity range', value: policyStartDate, onChange: setPolicyStartDate, range: { start: policyStartDate, end: policyEndDate } })} /></View>
            <View style={styles.column}><ReadonlyDateField label="End date" value={policyEndDate} /></View>
          </View>
          <View style={styles.twoColumnRow}>
            <View style={styles.column}><MoneyField label="IDV" icon="car-info" value={idv} onChangeText={setIdv} /></View>
            <View style={styles.column}><MoneyField label="Premium" icon="currency-inr" value={premium} onChangeText={setPremium} /></View>
          </View>
          <Pressable accessibilityRole="button" onPress={() => void pickPolicyCopy()} style={styles.policyCopyButton}>
            <MaterialCommunityIcons name="file-upload-outline" size={18} color="#0A43A3" />
            <View style={styles.flex}><Text style={styles.policyCopyTitle}>{policyCopy ? 'Policy copy selected' : 'Upload policy copy'}</Text><Text style={styles.policyCopyText} numberOfLines={1} adjustsFontSizeToFit={Platform.OS === 'ios'} minimumFontScale={0.72}>{policyCopy?.name ?? 'PDF or image, up to 5 MB'}</Text></View>
            <MaterialCommunityIcons name="upload-outline" size={18} color="#0A43A3" />
          </Pressable>
        </FormSection>

        <View style={styles.actionRow}>
          <Pressable accessibilityRole="button" disabled={saving || rcLookupState === 'loading'} onPress={cancel} style={({ pressed }) => [styles.cancelButton, (pressed || saving || rcLookupState === 'loading') && styles.actionDim]}><Text style={styles.cancelText}>Cancel</Text></Pressable>
          <Pressable accessibilityRole="button" accessibilityState={{ busy: saving, disabled: saving || rcLookupState === 'loading' }} disabled={saving || rcLookupState === 'loading'} onPress={save} style={({ pressed }) => [styles.saveButton, (pressed || saving || rcLookupState === 'loading') && styles.actionDim]}>{saving ? <ActivityIndicator size="small" color="#FFFFFF" /> : null}<Text style={styles.saveText}>{saving ? 'Saving...' : 'Save Vehicle'}</Text></Pressable>
        </View>
      </View>
      <PremiumCalendarModal target={dateTarget} onClose={() => setDateTarget(null)} onSelect={(value) => { dateTarget?.onChange(value); setDateTarget(null); }} onSelectRange={(start, end) => { setPolicyStartDate(start); setPolicyEndDate(end); setDateTarget(null); }} />
      <Modal visible={Boolean(rcSuccessPopup)} transparent animationType="fade" statusBarTranslucent onRequestClose={() => setRcSuccessPopup('')}>
        <View style={styles.fetchPopupOverlay}>
          <View style={styles.fetchPopupCard}>
            <View style={styles.fetchPopupIcon}>
              <MaterialCommunityIcons name="check" size={15} color="#FFFFFF" />
            </View>
            <Text style={styles.fetchPopupText} numberOfLines={1}>{rcSuccessPopup}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close success message" onPress={() => setRcSuccessPopup('')} style={styles.fetchPopupClose}>
              <MaterialCommunityIcons name="close" size={16} color="#27815C" />
            </Pressable>
          </View>
        </View>
      </Modal>
      <Modal visible={Boolean(errorPopup)} transparent animationType="fade" statusBarTranslucent onRequestClose={() => setErrorPopup(null)}>
        <View style={styles.errorPopupOverlay}>
          <View style={styles.errorPopupCard}>
            <View style={styles.errorPopupIcon}><MaterialCommunityIcons name="alert-circle-outline" size={24} color="#B54747" /></View>
            <Text style={styles.errorPopupTitle}>{errorPopup?.title}</Text>
            <Text style={styles.errorPopupMessage}>{errorPopup?.message}</Text>
            <View style={styles.errorPopupActions}>
              {errorPopup?.actionLabel ? (
                <Pressable accessibilityRole="button" onPress={() => setErrorPopup(null)} style={styles.errorPopupSecondaryButton}>
                  <Text style={styles.errorPopupSecondaryText}>Cancel</Text>
                </Pressable>
              ) : null}
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  const action = errorPopup?.onAction;
                  setErrorPopup(null);
                  action?.();
                }}
                style={styles.errorPopupPrimaryButton}
              >
                <Text style={styles.errorPopupPrimaryText}>{errorPopup?.actionLabel ?? 'OK'}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

function FormSection({ title, icon, logo, tone = 'default', children }: { title: string; icon: keyof typeof MaterialCommunityIcons.glyphMap; logo?: ImageSourcePropType | null; tone?: 'default' | 'vehicle' | 'identity' | 'operational' | 'policy'; children: React.ReactNode }) {
  return <View style={[styles.section, tone === 'vehicle' && styles.vehicleSection, tone === 'identity' && styles.identitySection, tone === 'operational' && styles.operationalSection, tone === 'policy' && styles.policySection]}><View style={[styles.sectionHeader, tone === 'vehicle' && styles.vehicleSectionHeader, tone === 'identity' && styles.identitySectionHeader, tone === 'operational' && styles.operationalSectionHeader, tone === 'policy' && styles.policySectionHeader]}><View style={[styles.sectionIcon, tone === 'vehicle' && styles.vehicleSectionIcon, tone === 'identity' && styles.identitySectionIcon, tone === 'operational' && styles.operationalSectionIcon, tone === 'policy' && styles.policySectionIcon]}>{logo ? <Image source={logo} style={styles.sectionLogo} resizeMode="contain" accessible={false} /> : <MaterialCommunityIcons name={icon} size={18} color="#0A43A3" />}</View><Text style={styles.sectionTitle}>{title}</Text></View><View style={styles.sectionBody}>{children}</View></View>;
}

function RcLookupField({ value, state, valid, fetched, onChangeText, onFetch }: { value: string; state: RcLookupState; valid: boolean; fetched: boolean; onChangeText: (value: string) => void; onFetch: () => void }) {
  const loading = state === 'loading';
  const disabled = loading || !valid || fetched;
  const label = loading ? 'Fetching' : fetched ? 'Fetched' : 'Fetch';
  return <View style={styles.field}><Text style={styles.fieldLabel}>RC Number<Text style={styles.requiredMarker}> *</Text></Text><View style={styles.rcRow}><View style={[styles.inputShell, styles.rcInputShell, valid && styles.rcInputValid]}><TextInput accessibilityLabel="RC Number" value={value} onChangeText={onChangeText} autoCapitalize="characters" placeholder="MP20AB1234" placeholderTextColor="#9AA7B8" style={[styles.input, styles.rcHeroInput]} maxLength={15} /></View><Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled, busy: loading }} disabled={disabled} onPress={onFetch} style={({ pressed }) => [styles.rcFetchButton, !valid && styles.rcFetchButtonInvalid, fetched && styles.rcFetchButtonFetched, pressed && !disabled && styles.rcFetchButtonPressed]}>{loading ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Text numberOfLines={1} style={[styles.rcFetchText, !valid && styles.rcFetchTextDisabled]}>{label}</Text>}</Pressable></View>{!valid && normalizeRc(value).length >= 4 ? <Text style={styles.rcHint}>Enter the complete registration number to enable Fetch.</Text> : null}</View>;
}

function InputField({ label, icon, style, required = false, ...props }: React.ComponentProps<typeof TextInput> & { label: string; icon: keyof typeof MaterialCommunityIcons.glyphMap; required?: boolean }) {
  return <View style={styles.field}><Text style={styles.fieldLabel}>{label}{required ? <Text style={styles.requiredMarker}> *</Text> : null}</Text><View style={styles.inputShell}><MaterialCommunityIcons name={icon} size={17} color="#6A7A90" /><TextInput {...props} placeholderTextColor="#9AA7B8" style={[styles.input, style]} /></View></View>;
}

function MaskedCodeField({ label, icon, value, onChangeText, locked = false }: { label: string; icon: keyof typeof MaterialCommunityIcons.glyphMap; value: string; onChangeText: (value: string) => void; locked?: boolean }) {
  const [focused, setFocused] = useState(false);
  const displayValue = !locked && focused ? value : maskAlternateCharacters(value);
  return <View style={styles.field}><Text style={styles.fieldLabel}>{label}</Text><View style={[styles.inputShell, locked && styles.lockedCodeField]}><MaterialCommunityIcons name={icon} size={17} color="#6A7A90" /><TextInput editable={!locked} selectTextOnFocus={!locked} value={displayValue} onFocus={() => { if (!locked) setFocused(true); }} onBlur={() => setFocused(false)} onChangeText={locked ? undefined : (next) => onChangeText(next.replace(/\s/g, '').toUpperCase())} autoCapitalize="characters" placeholder="Optional" placeholderTextColor="#9AA7B8" style={styles.input} /></View></View>;
}

function VehicleTypeDropdown({ open, onOpenChange, value, onSelect, required = false }: { open: boolean; onOpenChange: (open: boolean) => void; value: string; onSelect: (value: string) => void; required?: boolean }) {
  const [query, setQuery] = useState('');
  const selected = vehicleClasses.find(item => item.value === value);
  return <AnchoredSearchSelect
    label={'Vehicle class' + (required ? ' *' : '')}
    redRequiredMarker
    selectedId={value || null}
    selectedLabel={selected?.label ?? null}
    placeholder="Select class"
    searchPlaceholder="Search vehicle class"
    query={query}
    open={open}
    options={vehicleClasses.filter(item => item.label.toLowerCase().includes(query.trim().toLowerCase())).map(item => ({ id: item.value, label: item.label }))}
    icon="truck-outline"
    fixedInput
    anchorSearchAtField
    keyboardAwareOverlay
    inlineInput
    onToggle={() => { if (open) setQuery(''); onOpenChange(!open); }}
    onQueryChange={setQuery}
    onSelect={option => { onSelect(option.id); setQuery(''); onOpenChange(false); }}
  />;
}

function YearDropdown({ open, onOpenChange, value, onSelect }: { open: boolean; onOpenChange: (open: boolean) => void; value: string; onSelect: (value: string) => void }) {
  const [query, setQuery] = useState('');
  const maxYear = new Date().getFullYear() + 1;
  const years = useMemo(() => Array.from({ length: maxYear - 1949 }, (_, index) => String(maxYear - index)), [maxYear]);
  return <AnchoredSearchSelect
    label="Manufacturing year *"
    redRequiredMarker
    selectedId={value || null}
    selectedLabel={value || null}
    placeholder="Select year"
    searchPlaceholder="Search year"
    query={query}
    open={open}
    options={years.filter(item => item.includes(query.trim())).map(item => ({ id: item, label: item }))}
    icon="calendar-blank-outline"
    fixedInput
    anchorSearchAtField
    keyboardAwareOverlay
    inlineInput
    onToggle={() => { if (open) setQuery(''); onOpenChange(!open); }}
    onQueryChange={setQuery}
    onSelect={option => { onSelect(option.id); setQuery(''); onOpenChange(false); }}
  />;
}

function FuelDropdown({ open, onOpenChange, value, onSelect }: { open: boolean; onOpenChange: (open: boolean) => void; value: string; onSelect: (value: string) => void }) {
  const [query, setQuery] = useState('');
  return <AnchoredSearchSelect
    label="Fuel type"
    selectedId={value || null}
    selectedLabel={value || null}
    placeholder="Select fuel (optional)"
    searchPlaceholder="Search fuel"
    query={query}
    open={open}
    options={fuelOptions.filter(item => item.toLowerCase().includes(query.trim().toLowerCase())).map(item => ({ id: item, label: item }))}
    icon="gas-station-outline"
    fixedInput
    anchorSearchAtField
    keyboardAwareOverlay
    inlineInput
    onToggle={() => { if (open) setQuery(''); onOpenChange(!open); }}
    onQueryChange={setQuery}
    onSelect={option => { onSelect(option.id); setQuery(''); onOpenChange(false); }}
  />;
}

function SearchInsurer({ query, selectedInsurer, companies, open, onToggle, onChange, onSelect, locked = false }: { query: string; selectedInsurer: InsuranceCompany | null; companies: InsuranceCompany[]; open: boolean; onToggle: () => void; onChange: (value: string) => void; onSelect: (company: InsuranceCompany) => void; locked?: boolean }) {
  if (locked) {
    return <View style={styles.field}><Text style={styles.fieldLabel}>Insurer</Text><View style={[styles.inputShell, styles.fetchedInsurerShell]}><Text style={styles.fetchedInsurerText} numberOfLines={1} adjustsFontSizeToFit={Platform.OS === 'ios'} minimumFontScale={0.72}>••••••••••••••••••••••••••••</Text></View></View>;
  }
  return (
    <AnchoredSearchSelect
      label="Insurer"
      selectedId={selectedInsurer?.id ?? null}
      selectedLabel={selectedInsurer?.name ?? null}
      selectedLogo={getInsurerLogoSource(selectedInsurer?.name)}
      placeholder="Select insurer"
      searchPlaceholder="Search insurer"
      query={query}
      open={open}
      options={companies.map((company) => ({ id: company.id, label: company.name, logo: getInsurerLogoSource(company.name) }))}
      icon="domain"
      fixedInput
      anchorSearchAtField
      keyboardAwareOverlay
    inlineInput
      onToggle={onToggle}
      onQueryChange={onChange}
      onSelect={(option) => {
        const company = companies.find((item) => item.id === option.id);
        if (company) onSelect(company);
      }}
      emptyText="No matching insurer found."
      autoCapitalize="words"
    />
  );
}

function ReadonlyDateField({ label, value }: { label: string; value: string }) {
  return <View style={styles.field}><Text style={styles.fieldLabel}>{label}</Text><View style={[styles.dateButton, styles.readonlyDate]}><View style={styles.dateIcon}><MaterialCommunityIcons name="calendar-sync-outline" size={17} color="#0A43A3" /></View><Text style={[styles.dateValue, !value && styles.datePlaceholder]} numberOfLines={1}>{value ? formatDisplayDate(value) : 'Auto after start'}</Text></View></View>;
}

function MoneyField({ label, icon, value, onChangeText }: { label: string; icon: keyof typeof MaterialCommunityIcons.glyphMap; value: string; onChangeText: (value: string) => void }) {
  return <View style={styles.field}><Text style={styles.fieldLabel}>{label} optional</Text><View style={styles.inputShell}><MaterialCommunityIcons name={icon} size={17} color="#12805C" /><Text style={styles.moneyPrefix}>Rs.</Text><TextInput value={value} onChangeText={(next) => onChangeText(next.replace(/[^0-9.]/g, ''))} keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor="#9AA7B8" style={styles.input} /></View></View>;
}

function AccountDropdown({ contexts, selectedCustomerId, open, onToggle, onSelect }: { contexts: CustomerAccountContext[]; selectedCustomerId: string; open: boolean; onToggle: () => void; onSelect: (customerId: string) => void }) {
  const selected = contexts.find((context) => context.customer_id === selectedCustomerId);
  return <View style={styles.accountBlock}><Text style={styles.fieldLabel}>Add for</Text><Pressable accessibilityRole="button" onPress={onToggle} style={styles.dropdownButton}><View style={styles.accountCopy}><Text style={styles.accountTitle} numberOfLines={1} adjustsFontSizeToFit={Platform.OS === 'ios'} minimumFontScale={0.72}>{selected ? customerAccountTitle(selected) : 'Select customer'}</Text><Text style={styles.accountMeta}>{selected ? `${accountSelectorRoleLabel(selected)} - ${partnerTypeLabel(selected.partner_type)}` : 'Choose where this vehicle belongs'}</Text></View><MaterialCommunityIcons name={open ? 'chevron-up' : 'chevron-down'} size={22} color={palette.navy} /></Pressable>{open ? <View style={styles.dropdownMenu}>{contexts.map((context) => { const active = context.customer_id === selectedCustomerId; return <Pressable key={context.customer_id} accessibilityRole="button" onPress={() => onSelect(context.customer_id)} style={[styles.dropdownItem, active && styles.dropdownItemActive]}><View style={styles.accountCopy}><Text style={[styles.accountTitle, active && styles.accountTitleActive]} numberOfLines={1} adjustsFontSizeToFit={Platform.OS === 'ios'} minimumFontScale={0.72}>{customerAccountTitle(context)}</Text><Text style={[styles.accountMeta, active && styles.accountMetaActive]}>{accountSelectorRoleLabel(context)} - {partnerTypeLabel(context.partner_type)}</Text></View>{active ? <MaterialCommunityIcons name="check-circle" size={19} color={palette.navy} /> : null}</Pressable>; })}</View> : null}</View>;
}

function accountSelectorRoleLabel(context: CustomerAccountContext) {
  if (context.group_customer_id || context.access_source === 'group_child') return 'Associated account';
  return 'Parent account';
}

function MakeDropdown({ manufacturers, selectedMake, query, open, onToggle, onQueryChange, onSelect, required = false }: { manufacturers: string[]; selectedMake: string; query: string; open: boolean; onToggle: () => void; onQueryChange: (value: string) => void; onSelect: (make: string) => void; required?: boolean }) {
  const visibleManufacturers = manufacturers
    .filter((manufacturer) => !query.trim() || manufacturer.toLowerCase().includes(query.trim().toLowerCase()))
    .slice(0, 30);
  return (
    <AnchoredSearchSelect
      label={`Manufacturer${required ? ' *' : ''}`}
      redRequiredMarker
      selectedId={selectedMake || null}
      selectedLabel={selectedMake || null}
      selectedLogo={getVehicleBrandLogoSource(selectedMake)}
      placeholder="Select manufacturer"
      searchPlaceholder="Search manufacturer"
      query={query}
      open={open}
      options={visibleManufacturers.map((manufacturer) => ({ id: manufacturer, label: manufacturer, logo: getVehicleBrandLogoSource(manufacturer) }))}
      icon="factory"
      fixedInput
      anchorSearchAtField
      keyboardAwareOverlay
    inlineInput
      onToggle={onToggle}
      onQueryChange={onQueryChange}
      onSelect={(option) => onSelect(option.label)}
      emptyText="No matching manufacturer found."
      autoCapitalize="words"
      allowCustomValue
      onCustomValue={onSelect}
    />
  );
}

function PremiumDateField({ label, value, onPress }: { label: string; value: string; onPress: () => void }) {
  return <View style={styles.field}><Text style={styles.fieldLabel}>{label}</Text><Pressable accessibilityRole="button" onPress={onPress} style={styles.dateButton}><View style={styles.dateIcon}><MaterialCommunityIcons name="calendar-month-outline" size={17} color="#0A43A3" /></View><Text style={[styles.dateValue, !value && styles.datePlaceholder]} numberOfLines={1}>{value ? formatDisplayDate(value) : 'Select date'}</Text></Pressable></View>;
}

function PremiumCalendarModal({ target, onClose, onSelect, onSelectRange }: { target: { label: string; value: string; onChange: (value: string) => void; autoEnd?: boolean; range?: { start: string; end: string } } | null; onClose: () => void; onSelect: (value: string) => void; onSelectRange: (start: string, end: string) => void }) {
  const [cursor, setCursor] = useState(() => monthStart(parseDate(target?.value ?? '') ?? new Date()));
  const [rangeStart, setRangeStart] = useState<string | null>(null);
  const selected = parseDate(target?.value ?? '');
  const startDate = parseDate(rangeStart ?? target?.range?.start ?? '');
  const endDate = rangeStart ? null : parseDate(target?.range?.end ?? '');
  const chooseDate = (value: string) => {
    if (!target?.range) { onSelect(value); return; }
    if (!rangeStart) { setRangeStart(value); return; }
    const first = value < rangeStart ? value : rangeStart;
    const last = value < rangeStart ? rangeStart : value;
    setRangeStart(null);
    onSelectRange(first, last);
  };
  const days = useMemo(() => buildMondayMonthDays(cursor), [cursor]);
  useEffect(() => { if (target) { setCursor(monthStart(parseDate(target.value) ?? new Date())); setRangeStart(null); } }, [target]);
  return (
    <Modal visible={Boolean(target)} transparent animationType="fade" presentationStyle="overFullScreen" onRequestClose={onClose}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close date picker" style={styles.compactCalendarBackdrop} onPress={onClose}>
        <Pressable onPress={event => event.stopPropagation()} style={styles.compactCalendarDialog}>
          <View style={styles.compactCalendarTop}>
            <Pressable accessibilityRole="button" accessibilityLabel="Previous month" style={styles.compactCalendarArrow} onPress={() => setCursor(c => new Date(c.getFullYear(), c.getMonth() - 1, 1))}><MaterialCommunityIcons name="chevron-left" size={22} color="#6451B8" /></Pressable>
            <Text accessibilityRole="header" style={styles.compactCalendarMonth}>{cursor.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Next month" style={styles.compactCalendarArrow} onPress={() => setCursor(c => new Date(c.getFullYear(), c.getMonth() + 1, 1))}><MaterialCommunityIcons name="chevron-right" size={22} color="#6451B8" /></Pressable>
          </View>
          {target?.range ? <Text style={styles.compactRangeHint}>{rangeStart ? 'Select end date' : 'Select start date, then end date'}</Text> : null}
          <View style={styles.compactCalendarWeek}>{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((label, index) => <Text key={index} style={styles.compactCalendarWeekday}>{label}</Text>)}</View>
          <View style={styles.compactCalendarGrid}>{days.map((day, index) => {
            const chosen = Boolean(target?.range ? ((startDate && sameDate(startDate, day.date)) || (endDate && sameDate(endDate, day.date))) : (selected && sameDate(selected, day.date)));
            const inRange = Boolean(target?.range && startDate && endDate && day.date > startDate && day.date < endDate);
            return <Pressable key={index} accessibilityRole="button" accessibilityLabel={day.inMonth ? formatDisplayDate(formatIsoDate(day.date)) : undefined} accessibilityState={{ selected: chosen, disabled: !day.inMonth }} disabled={!day.inMonth} onPress={() => chooseDate(formatIsoDate(day.date))} style={[styles.compactCalendarDay, !day.inMonth && styles.compactCalendarDayMuted, inRange && styles.compactCalendarInRange, chosen && styles.compactCalendarDaySelected]}><Text style={[styles.compactCalendarDayText, !day.inMonth && styles.compactCalendarDayTextMuted, chosen && styles.compactCalendarDayTextSelected]} >{day.inMonth ? day.date.getDate() : ''}</Text></Pressable>;
          })}</View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function normalizeRc(value: string) { return value.replace(/[^A-Za-z0-9]/g, '').toUpperCase(); }
function isValidIndianRegistrationNumber(value: string) { if (/^\d{2}BH\d{4}[A-Z]{2}$/.test(value)) return true; return /^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{1,4}$/.test(value) && value.length >= 7 && value.length <= 12; }
function normalizeManufacturer(value: string) { return value.toUpperCase().replace(/&/g, ' AND ').replace(/\b(PRIVATE|PVT|LIMITED|LTD|MOTORS?|AUTOMOBILES?|AUTOMOTIVE|INDIA|COMPANY|CO)\b/g, ' ').replace(/[^A-Z0-9]/g, ' ').replace(/\s+/g, ' ').trim(); }
function resolveManufacturer(providerValue: string, manufacturers: string[]) {
  const provider = normalizeManufacturer(providerValue);
  if (!provider) return null;
  const exact = manufacturers.find((item) => normalizeManufacturer(item) === provider);
  if (exact) return exact;
  const candidates = manufacturers.filter((item) => { const normalized = normalizeManufacturer(item); return normalized.length >= 3 && (provider.includes(normalized) || normalized.includes(provider)); });
  return candidates.length === 1 ? candidates[0] : null;
}
function normalizeInsurer(value: string) { return value.toUpperCase().replace(/&/g, ' AND ').replace(/\b(INSURANCE|GENERAL|COMPANY|CO|LIMITED|LTD)\b/g, ' ').replace(/[^A-Z0-9]/g, ' ').replace(/\s+/g, ' ').trim(); }
function resolveInsuranceCompany(providerValue: string, companies: InsuranceCompany[]) {
  const provider = normalizeInsurer(providerValue);
  if (!provider) return null;
  const exact = companies.find((company) => normalizeInsurer(company.name) === provider);
  if (exact) return exact;
  const candidates = companies.filter((company) => { const normalized = normalizeInsurer(company.name); return normalized.length >= 3 && (provider.includes(normalized) || normalized.includes(provider)); });
  return candidates.length === 1 ? candidates[0] : null;
}
function cleanProviderModel(model: string, manufacturer: string | null) {
  let next = model.replace(/\s+/g, ' ').trim();
  if (manufacturer) {
    const makerWords = manufacturer.split(/\s+/).filter((word) => word.length >= 3);
    for (const word of makerWords) next = next.replace(new RegExp(`^${escapeRegExp(word)}\\s+`, 'i'), '');
  }
  return next.trim() || model.trim();
}
function escapeRegExp(value: string) { return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
function maskAlternateCharacters(value: string) { return value.split('').map((char, index) => index % 2 === 1 ? '•' : char).join(''); }
function maskAllCharacters(value: string) { return value.split('').map((char) => char === ' ' ? ' ' : '•').join(''); }
function complianceKeysForVehicleType(vehicleType: string): ComplianceKey[] {
  if (vehicleType === 'TWP') return ['road_tax'];
  if (vehicleType === 'PCP') return ['puc', 'road_tax'];
  if (vehicleType === 'GCV' || vehicleType === 'PCV') return ['fitness', 'puc', 'road_tax', 'national_permit', 'local_permit'];
  if (vehicleType === 'CPM') return ['fitness', 'road_tax', 'national_permit', 'local_permit'];
  if (vehicleType === 'MISD') return ['fitness', 'puc', 'road_tax'];
  return ['fitness', 'puc', 'road_tax', 'national_permit', 'local_permit'];
}
function capacityFieldForVehicleType(vehicleType: string, state: { gvwKg: string; engineCapacityCc: string; seatingCapacity: string; setGvwKg: (value: string) => void; setEngineCapacityCc: (value: string) => void; setSeatingCapacity: (value: string) => void }) {
  if (vehicleType === 'PCV') return { label: 'Seating capacity', icon: 'seat-passenger' as const, value: state.seatingCapacity, keyboardType: 'number-pad' as const, onChangeText: (value: string) => state.setSeatingCapacity(value.replace(/[^0-9]/g, '')) };
  if (vehicleType === 'GCV' || vehicleType === 'CPM') return { label: 'GVW (KG)', icon: 'weight-kilogram' as const, value: state.gvwKg, keyboardType: 'decimal-pad' as const, onChangeText: (value: string) => state.setGvwKg(value.replace(/[^0-9.]/g, '')) };
  return { label: 'Engine capacity (CC)', icon: 'engine-outline' as const, value: state.engineCapacityCc, keyboardType: 'decimal-pad' as const, onChangeText: (value: string) => state.setEngineCapacityCc(value.replace(/[^0-9.]/g, '')) };
}
function isPositiveNumberString(value?: string | null) {
  if (!value) return false;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0;
}

function isPositiveIntegerString(value?: string | null) {
  if (!value) return false;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0;
}

function cleanDate(value: string) { const next = value.trim(); return next ? next : null; }
function cleanCode(value: string) { const next = value.replace(/\s/g, '').toUpperCase(); return next ? next : null; }
async function uploadPolicyCopy(customerId: string, file: PickedPolicyCopy, userId: string) {
  const extension = file.name.includes('.') ? file.name.split('.').pop() : 'bin';
  const storagePath = `${customerId}/policy-copy/${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`;
  try {
    const body = await (await fetch(file.uri)).arrayBuffer();
    const uploadResult = await supabase.storage.from('customer-documents').upload(storagePath, body, { contentType: file.mimeType ?? 'application/octet-stream', upsert: false });
    if (uploadResult.error) return uploadResult.error.message;
    const recordResult = await supabase.from('customer_documents').insert({ customer_id: customerId, document_type: 'policy_copy', file_name: file.name, storage_bucket: 'customer-documents', storage_path: storagePath, mime_type: file.mimeType, file_size: file.size, uploaded_by: userId });
    if (recordResult.error) { await supabase.storage.from('customer-documents').remove([storagePath]); return recordResult.error.message; }
    return null;
  } catch (error) { return error instanceof Error ? error.message : 'Upload failed.'; }
}
function defaultPolicyStartDate(endIso: string) { const end = parseDate(endIso); if (!end) return ''; const start = new Date(end.getFullYear() - 1, end.getMonth(), end.getDate()); start.setDate(start.getDate() + 1); return formatIsoDate(start); }
function defaultPolicyEndDate(startIso: string) { const start = parseDate(startIso); if (!start) return ''; const end = new Date(start.getFullYear() + 1, start.getMonth(), start.getDate()); end.setDate(end.getDate() - 1); return formatIsoDate(end); }
function isMissingVehicleRpcSignature(error: { code?: string; message?: string } | null | undefined, functionName: string) { const message = error?.message?.toLowerCase() ?? ''; return error?.code === 'PGRST202' || (message.includes(functionName.toLowerCase()) && (message.includes('schema cache') || message.includes('could not find the function'))); }
function isDuplicateVehicleRegistrationError(error: { code?: string; message?: string; details?: string } | null | undefined) {
  if (!error) return false;
  const combined = `${error.message ?? ''} ${error.details ?? ''}`.toLowerCase();
  return error.code === '23505' && (combined.includes('vehicles_vehicle_no_key') || combined.includes('vehicle_no'));
}
function parseDate(value: string) { if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null; const [year, month, day] = value.split('-').map(Number); const parsed = new Date(year, month - 1, day); if (parsed.getFullYear() !== year || parsed.getMonth() !== month - 1 || parsed.getDate() !== day) return null; return parsed; }
function monthStart(date: Date) { return new Date(date.getFullYear(), date.getMonth(), 1); }
function buildMondayMonthDays(month: Date) { const first = monthStart(month); const offset = (first.getDay() + 6) % 7; const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate(); return Array.from({ length: Math.ceil((offset + daysInMonth) / 7) * 7 }, (_, index) => { const date = new Date(first); date.setDate(index - offset + 1); return { date, inMonth: index >= offset && index < offset + daysInMonth }; }); }
function sameDate(a: Date, b: Date) { return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }
function formatIsoDate(date: Date) { const year = date.getFullYear(); const month = String(date.getMonth() + 1).padStart(2, '0'); const day = String(date.getDate()).padStart(2, '0'); return `${year}-${month}-${day}`; }
function formatDisplayDate(value: string) { const parsed = parseDate(value); return parsed ? parsed.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : value; }

const styles = StyleSheet.create({
  flex: { flex: 1 },
  vehicleHero: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, width: '100%', paddingTop: 0, paddingBottom: 0, marginBottom: 0, backgroundColor: 'transparent' },
  stickyPageHeading: { width: '100%', minWidth: 0, backgroundColor: 'transparent', paddingVertical: 5 },
  heroArtwork: { flex: 0.72, minWidth: 0, alignItems: 'flex-start', justifyContent: 'flex-start', marginLeft: -4, marginTop: -4, backgroundColor: 'transparent' },
  heroRcControls: { flex: 1.65, minWidth: 0, alignSelf: 'flex-start', paddingTop: 0, gap: 5 },
  heroImage: { width: '100%', height: '100%' },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 2 },
  cancelButton: { flex: 1, minHeight: 46, borderRadius: 12, borderWidth: 1, borderColor: '#CDD5DF', backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  saveButton: { flex: 1, minHeight: 46, borderRadius: 12, backgroundColor: '#071D49', flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center' },
  cancelText: { color: '#475569', fontSize: 14, fontWeight: '600' },
  saveText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  actionDim: { opacity: 0.65 },
  modalSub: { color: palette.slate, fontSize: 10, lineHeight: 14, fontWeight: Platform.OS === 'ios' ? '400' : '700', marginTop: 0 },
  modalClose: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: '#DCE8F4', backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  compactTitle: { color: palette.navy, fontSize: 18, lineHeight: 22, fontWeight: Platform.OS === 'ios' ? '600' : '800', marginBottom: 0, marginTop: 0, letterSpacing: 0 },
  formCard: { borderRadius: 16, padding: 0, gap: 9, backgroundColor: '#FFFFFF', borderWidth: 0, shadowOpacity: 0, elevation: 0 },
  formAccentOne: { position: 'absolute', right: -28, top: -18, width: 110, height: 58, borderRadius: 18, backgroundColor: 'rgba(10,67,163,0.08)', transform: [{ rotate: '-10deg' }] },
  formAccentTwo: { position: 'absolute', left: -20, bottom: 80, width: 86, height: 48, borderRadius: 16, backgroundColor: 'rgba(18,128,92,0.08)', transform: [{ rotate: '12deg' }] },
  errorPopupOverlay: { flex: 1, backgroundColor: 'rgba(8,21,43,0.42)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  errorPopupCard: { width: '100%', maxWidth: 360, borderRadius: 18, backgroundColor: '#FFFFFF', paddingHorizontal: 18, paddingTop: 18, paddingBottom: 14, alignItems: 'center', shadowColor: '#08152B', shadowOpacity: 0.18, shadowRadius: 18, elevation: 8 },
  errorPopupIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#FFF1EF', alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  errorPopupTitle: { color: palette.navy, fontSize: 15, lineHeight: 20, fontWeight: Platform.OS === 'ios' ? '500' : '900', textAlign: 'center' },
  errorPopupMessage: { color: '#526176', fontSize: 11.8, lineHeight: 17, fontWeight: Platform.OS === 'ios' ? '400' : '600', textAlign: 'center', marginTop: 5 },
  errorPopupActions: { alignSelf: 'stretch', flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 16 },
  errorPopupSecondaryButton: { minWidth: 88, minHeight: 40, borderRadius: 11, borderWidth: 1, borderColor: '#D7E0EA', backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  errorPopupSecondaryText: { color: '#607089', fontSize: 11.5, fontWeight: Platform.OS === 'ios' ? '400' : '800' },
  errorPopupPrimaryButton: { minWidth: 96, minHeight: 40, borderRadius: 11, backgroundColor: '#0A43A3', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  errorPopupPrimaryText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: Platform.OS === 'ios' ? '500' : '900' },
  accountBlock: { gap: 6 },
  accountPill: { minHeight: 52, borderRadius: 14, borderWidth: 1, borderColor: '#CFE0F8', backgroundColor: '#F8FBFF', paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', gap: 9 },
  accountPillLabel: { color: '#607089', fontSize: 9.5, fontWeight: Platform.OS === 'ios' ? '500' : '700' },
  accountPillTitle: { color: palette.navy, fontSize: 12, fontWeight: Platform.OS === 'ios' ? '500' : '800', marginTop: 1 },
  section: { borderRadius: 16, borderWidth: 1, borderColor: '#DCE8F4', backgroundColor: 'rgba(255,255,255,0.94)', overflow: 'hidden', shadowColor: '#0A43A3', shadowOpacity: 0.035, shadowRadius: 8, elevation: 1 },
  vehicleSection: { borderColor: '#B8D4F7', backgroundColor: '#FFFFFF' },
  identitySection: { borderColor: '#D9CCF8', backgroundColor: '#FFFFFF' },
  operationalSection: { borderColor: '#B9E6D0', backgroundColor: '#FFFFFF' },
  policySection: { borderColor: '#F1D1A6', backgroundColor: '#FFFFFF' },
  sectionHeader: { minHeight: 42, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#F1F7FF', borderBottomWidth: 1, borderBottomColor: '#E1ECF8' },
  vehicleSectionHeader: { backgroundColor: '#DDEEFF', borderBottomColor: '#B8D4F7' },
  identitySectionHeader: { backgroundColor: '#EEE7FF', borderBottomColor: '#D9CCF8' },
  operationalSectionHeader: { backgroundColor: '#DCF6EA', borderBottomColor: '#B9E6D0' },
  policySectionHeader: { backgroundColor: '#FFECD0', borderBottomColor: '#F1D1A6' },
  sectionIcon: { width: 28, height: 28, borderRadius: 10, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DCE8F4', alignItems: 'center', justifyContent: 'center' },
  vehicleSectionIcon: { backgroundColor: '#FFFFFF', borderColor: '#B8D4F7' },
  identitySectionIcon: { backgroundColor: '#FFFFFF', borderColor: '#D9CCF8' },
  operationalSectionIcon: { backgroundColor: '#FFFFFF', borderColor: '#B9E6D0' },
  policySectionIcon: { backgroundColor: '#FFFFFF', borderColor: '#F1D1A6' },
  sectionLogo: { width: 25, height: 25 },
  sectionTitle: { color: palette.navy, fontSize: 13, fontWeight: Platform.OS === 'ios' ? '500' : '800', letterSpacing: 0 },
  sectionBody: { padding: 10, gap: 8 },
  field: { gap: 5 },
  requiredMarker: { color: '#DC2626' },
  fieldLabel: { color: '#3F4D63', fontSize: 10.5, fontWeight: Platform.OS === 'ios' ? '400' : '700', letterSpacing: 0 },
  inputShell: { minHeight: 45, borderRadius: 12, borderWidth: 1, borderColor: '#D7E0EA', backgroundColor: '#FBFDFF', paddingHorizontal: 9, flexDirection: 'row', alignItems: 'center', gap: 7 },
  input: { flex: 1, minHeight: 43, color: palette.navy, fontSize: 12.6, fontWeight: Platform.OS === 'ios' ? '400' : '600', letterSpacing: 0 },
  rcRow: { flexDirection: 'row', gap: 5, alignItems: 'center' },
  rcInputShell: { flex: 1, minWidth: 0, minHeight: 45, paddingHorizontal: 6, backgroundColor: '#FFFFFF' },
  rcHeroInput: { fontSize: 11.5, minWidth: 0 },
  rcInputValid: { borderColor: '#9EC4F3', backgroundColor: '#FFFFFF' },
  rcFetchButton: { width: 58, minHeight: 45, flexShrink: 0, borderRadius: 12, backgroundColor: '#12805C', paddingHorizontal: 3, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  rcFetchButtonInvalid: { backgroundColor: '#E8EEF5', borderWidth: 1, borderColor: '#D5DFEA' },
  rcFetchButtonFetched: { backgroundColor: '#12805C' },
  rcFetchButtonPressed: { opacity: 0.84, transform: [{ scale: 0.97 }] },
  rcFetchText: { color: '#FFFFFF', fontSize: 10.4, fontWeight: Platform.OS === 'ios' ? '400' : '900' },
  rcFetchTextDisabled: { color: '#7F8EA4' },
  rcHint: { color: '#6E7C90', fontSize: 9.8, lineHeight: 13, fontWeight: Platform.OS === 'ios' ? '400' : '600' },
  rcStatus: { minHeight: 40, borderRadius: 11, borderWidth: 1, paddingHorizontal: 9, paddingVertical: 7, flexDirection: 'row', alignItems: 'center', gap: 7 },
  rcStatusSuccess: { backgroundColor: '#EFFAF5', borderColor: '#B9E6D0' },
  rcStatusError: { backgroundColor: '#FFF4F2', borderColor: '#F0C3BC' },
  rcStatusInfo: { backgroundColor: '#EEF6FF', borderColor: '#B8D4F7' },
  rcStatusText: { flex: 1, color: '#526176', fontSize: 10.2, lineHeight: 14, fontWeight: Platform.OS === 'ios' ? '400' : '700' },
  twoColumnRow: { flexDirection: 'row', gap: 9 },
  column: { flex: 1, minWidth: 0 },
  columnWide: { flex: 1.12, minWidth: 0 },
  dateGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  dateCell: { width: '48.5%' },
  selectButton: { minHeight: 45, borderRadius: 12, borderWidth: 1, borderColor: '#D7E0EA', backgroundColor: '#FBFDFF', paddingHorizontal: 9, flexDirection: 'row', alignItems: 'center', gap: 7 },
  selectIcon: { width: 28, height: 28, borderRadius: 10, backgroundColor: '#EEF5FF', alignItems: 'center', justifyContent: 'center' },
  selectValue: { flex: 1, color: palette.navy, fontSize: 12.1, fontWeight: Platform.OS === 'ios' ? '500' : '700' },
  placeholder: { color: '#7A8798' },
  selectMenu: { borderRadius: 13, borderWidth: 1, borderColor: '#DCE8F4', backgroundColor: '#FFFFFF', overflow: 'hidden' },
  yearMenu: { maxHeight: 228, borderRadius: 13, borderWidth: 1, borderColor: '#DCE8F4', backgroundColor: '#FFFFFF', overflow: 'hidden' },
  selectOption: { minHeight: 43, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: '#EEF2F6' },
  selectOptionActive: { backgroundColor: '#EEF5FF' },
  selectOptionText: { flex: 1, color: '#607089', fontSize: 11.5, fontWeight: Platform.OS === 'ios' ? '400' : '700' },
  selectOptionTextActive: { color: palette.navy, fontWeight: Platform.OS === 'ios' ? '400' : '800' },
  emptyLookupText: { color: '#7A8799', fontSize: 11, fontWeight: Platform.OS === 'ios' ? '400' : '700', paddingHorizontal: 11, paddingVertical: 12 },
  dropdownButton: { minHeight: 54, borderRadius: 14, borderWidth: 1, borderColor: '#CFE0F8', backgroundColor: '#F8FBFF', padding: 10, flexDirection: 'row', alignItems: 'center', gap: 10 },
  dropdownMenu: { borderRadius: 15, borderWidth: 1, borderColor: '#DCE8F4', backgroundColor: '#FFFFFF', overflow: 'hidden' },
  dropdownItem: { minHeight: 54, paddingHorizontal: 11, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#EEF2F6', flexDirection: 'row', alignItems: 'center', gap: 8 },
  dropdownItemActive: { backgroundColor: '#EEF5FF' },
  accountCopy: { flex: 1, minWidth: 0 },
  accountTitle: { color: palette.ink, fontSize: 12.5, fontWeight: Platform.OS === 'ios' ? '500' : '800' },
  accountTitleActive: { color: palette.navy },
  accountMeta: { color: palette.slate, fontSize: 10, fontWeight: Platform.OS === 'ios' ? '500' : '700', marginTop: 2 },
  accountMetaActive: { color: '#315C99' },
  makeMenu: { borderRadius: 14, borderWidth: 1, borderColor: '#DCE8F4', backgroundColor: '#FFFFFF', overflow: 'hidden' },
  makeSearch: { minHeight: 42, backgroundColor: '#F8FBFF', borderBottomWidth: 1, borderBottomColor: '#E8EFF7', paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 7 },
  makeSearchInput: { flex: 1, minHeight: 40, color: palette.navy, fontSize: 12.5, fontWeight: Platform.OS === 'ios' ? '400' : '600' },
  makeOption: { minHeight: 42, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: '#EEF2F6' },
  dateButton: { minHeight: 45, borderRadius: 12, borderWidth: 1, borderColor: '#CFE0F8', backgroundColor: '#F7FBFF', paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', gap: 7 },
  readonlyDate: { backgroundColor: '#F3F8FC' },
  dateIcon: { width: 28, height: 28, borderRadius: 10, backgroundColor: '#EAF3FF', alignItems: 'center', justifyContent: 'center' },
  dateValue: { flex: 1, color: palette.navy, fontSize: 11.5, fontWeight: Platform.OS === 'ios' ? '500' : '700' },
  datePlaceholder: { color: '#7F8EA4', fontWeight: Platform.OS === 'ios' ? '400' : '600' },
  moneyPrefix: { color: '#12805C', fontSize: 11, fontWeight: Platform.OS === 'ios' ? '400' : '900' },
  policyCopyButton: { minHeight: 56, borderRadius: 14, borderWidth: 1, borderColor: '#B8D4F7', backgroundColor: '#F8FBFF', paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', gap: 9 },
  policyCopyTitle: { color: palette.navy, fontSize: 11.5, fontWeight: Platform.OS === 'ios' ? '500' : '900' },
  policyCopyText: { color: '#607089', fontSize: 10, fontWeight: Platform.OS === 'ios' ? '400' : '700', marginTop: 2 },
  policyHintBox: { minHeight: 45, borderRadius: 12, borderWidth: 1, borderColor: '#CFE0F8', backgroundColor: '#F8FBFF', paddingHorizontal: 9, flexDirection: 'row', alignItems: 'center', gap: 7 },
  policyHintText: { flex: 1, color: '#607089', fontSize: 10.3, lineHeight: 14, fontWeight: Platform.OS === 'ios' ? '400' : '700' },
  fetchedLockedField: { opacity: 1 },
  fetchedInsurerShell: { backgroundColor: '#F7FAFD', borderColor: '#D7E0EA', paddingHorizontal: 12 },
  fetchedInsurerText: { flex: 1, color: '#C7D0DC', fontSize: 12.6, fontWeight: Platform.OS === 'ios' ? '400' : '600', letterSpacing: 0.35, lineHeight: 14 },
  fetchedInsurerThreeRowShell: { minHeight: 64, paddingVertical: 8, alignItems: 'flex-start' },
  fetchedInsurerRows: { flex: 1, justifyContent: 'center', gap: 2 },
  lockedCodeField: { backgroundColor: '#EEF2F6', opacity: 0.72 },
  fetchPopupOverlay: { flex: 1, alignItems: 'flex-end', justifyContent: 'flex-start', paddingTop: 126, paddingRight: 12, paddingLeft: 96, backgroundColor: 'transparent' },
  fetchPopupCard: { width: '100%', maxWidth: 286, minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: '#BDE8CE', backgroundColor: '#F3FFF8', paddingLeft: 8, paddingRight: 6, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 7, shadowColor: '#0A5B3F', shadowOpacity: 0.12, shadowRadius: 9, shadowOffset: { width: 0, height: 3 }, elevation: 6 },
  fetchPopupIcon: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#13915F', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  fetchPopupText: { flex: 1, minWidth: 0, color: '#14744E', fontSize: 10.2, lineHeight: 13, fontWeight: Platform.OS === 'ios' ? '400' : '800' },
  fetchPopupClose: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  compactCalendarBackdrop: { flex: 1, backgroundColor: 'rgba(9,20,43,0.48)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  compactCalendarDialog: { width: '100%', maxWidth: 370, padding: 14, borderRadius: 19, backgroundColor: '#FFFFFF', shadowColor: '#071D49', shadowOpacity: 0.14, shadowRadius: 18, elevation: 12 },
  compactCalendarTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 42, marginBottom: 8 },
  compactCalendarArrow: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  compactCalendarMonth: { color: '#151725', fontSize: 15, fontWeight: '700' },
  compactCalendarWeek: { flexDirection: 'row', marginBottom: 5 },
  compactCalendarWeekday: { width: '14.285714%', textAlign: 'center', color: '#526078', fontSize: 11, fontWeight: '600' },
  compactCalendarGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  compactCalendarDay: { width: '14.285714%', height: 39, alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  compactCalendarDayMuted: { opacity: 0.35 },
  compactCalendarInRange: { backgroundColor: '#E9E6FF' },
  compactRangeHint: { color: '#6451B8', fontSize: 11, fontWeight: '700', textAlign: 'center', marginBottom: 9 },
  compactCalendarDaySelected: { backgroundColor: '#6451B8' },
  compactCalendarDayText: { color: palette.navy, fontSize: 13, fontWeight: '600' },
  compactCalendarDayTextMuted: { color: '#8B96A8' },
  compactCalendarDayTextSelected: { color: '#FFFFFF', fontWeight: '800' },
  compactCalendarActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 9 },
  compactCalendarToday: { paddingVertical: 9, paddingHorizontal: 13, borderRadius: 9, backgroundColor: '#F2F6FF' },
  compactCalendarTodayText: { color: palette.navy, fontSize: 12, fontWeight: '700' },
  compactCalendarDone: { paddingVertical: 9, paddingHorizontal: 13, borderRadius: 9, backgroundColor: '#0A43A3' },
  compactCalendarDoneText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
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