import { PartnerVehicleArtwork } from '@/components/partner-vehicle-artwork';
import { formatAppDate } from '@/lib/indian-date';
import { Children, useCallback, useEffect, useState, type ReactNode } from 'react';
import { BackHandler, Image, LayoutAnimation, Linking, Platform, type ImageSourcePropType, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { useActivityMotion } from '@/components/activity-motion';
import { partnerAlert } from '@/components/ui/partner-alert-provider';
import { PartnerPolicyDocuments } from '@/components/partner-policy-documents';
import { listPartnerPolicyDocuments, openPartnerPolicyDocument } from '@/lib/policy-documents';
import { PartnerScreen } from '@/components/partner-screen';
import { PartnerCaseBottomNavigation } from '@/components/partner-case-bottom-navigation';
import { PartnerStateView } from '@/components/ui/partner-state-view';
import { PartnerInsurerLogo } from '@/components/ui/partner-insurer-logo';
import { PartnerPolicyDetailIcon, type PartnerPolicyDetailIconKind } from '@/components/ui/partner-policy-detail-icon';
import { getPartnerPolicyDetail, getPartnerPolicyIntermediaryName, getPartnerPolicyHistory, type PartnerHistoricalPolicy, type PartnerPolicyDetail } from '@/lib/policies';
import { formatIndianCurrency } from '@/lib/format';
import { PartnerAssets } from '@/lib/partner-assets';
import { partnerTheme } from '@/lib/theme';


export default function PolicyDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [currentData, setData] = useState<PartnerPolicyDetail | null>(null);
  const [history, setHistory] = useState<PartnerHistoricalPolicy[]>([]);
  const [historyIndex, setHistoryIndex] = useState<number|null>(null);
  const [historyError, setHistoryError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [currentIntermediaryName, setIntermediaryName] = useState<string | null>(null);
  const [showOverviewDetails, setShowOverviewDetails] = useState(false);
  const [showPremiumDetails, setShowPremiumDetails] = useState(false);
  const { motion } = useActivityMotion();
  const togglePremiumDetails = () => {
    if (motion && Platform.OS !== 'web') LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setShowPremiumDetails((value) => !value);
  };
  useEffect(() => { setShowPremiumDetails(false); }, [id]);
  const [showCommercialDetails, setShowCommercialDetails] = useState(true);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    setHistory([]);setHistoryIndex(null);setHistoryError(false);
    try {
      const detail = await getPartnerPolicyDetail(id);
      setData(detail);
      try { setHistory(await getPartnerPolicyHistory(id)); } catch { setHistoryError(true); }
      setIntermediaryName(null);
      if (detail.commercial.intermediary_code) {
        // Name lookup is scoped by the same policy access check as policy details.
        void getPartnerPolicyIntermediaryName(id).then(setIntermediaryName).catch(() => setIntermediaryName(null));
      }
    } catch {
      setError('This policy could not be loaded in your Partner scope.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (historyIndex !== null) setHistoryIndex(null); else router.back();
      return true;
    });
    return () => subscription.remove();
  }, [router,historyIndex]);

  const openFirstDocument = useCallback(async () => {
    if (!id) return;
    try {
      const documents = await listPartnerPolicyDocuments(id);
      const file = historyIndex!==null ? documents.find(item=>item.id===history[historyIndex]?.document_id) : history.length ? documents.find(item => item.id === history.at(-1)?.latest_document_id) : documents.find(item => item.type === 'policy_copy') || documents[0];
      if (!file) { partnerAlert('Policy Document', 'No documents available for this policy.'); return; }
      await Linking.openURL(await openPartnerPolicyDocument(id, file));
    } catch (cause) {
      partnerAlert('Policy Document', cause instanceof Error ? cause.message : 'Could not open the policy document.');
    }
  }, [id,history,historyIndex]);
  const historical = historyIndex===null?null:history[historyIndex]??null;
  const data = currentData && historical ? historicalPolicyDetail(currentData.policy.id,historical) : currentData;
  const intermediaryName = historical ? null : currentIntermediaryName;
  const category = data ? policyCategory(data) : 'Policy';
  const policyNumber = data?.policy.policy_no || data?.policy.policy_code || 'Policy';
  const isVerified = data && !historical ? ['active', 'issued', 'in_force', 'in force'].includes((data.policy.status || data.policy.lifecycle_status || '').toLowerCase().replaceAll('-', '_')) : false;

  return (
    <PartnerScreen title="Policy Details" hideTopBar navyStatusBar bottomNavigationNavy bottomNavigation={<PartnerCaseBottomNavigation activeTab="Policies" />}>
      <View style={styles.pageHeader}>
        <View style={styles.headerTitleRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={() => historyIndex!==null?setHistoryIndex(null):router.back()}
            hitSlop={8}
            style={({ pressed }) => [styles.headerBackButton, pressed && styles.pressed]}
          >
            <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
          </Pressable>
          <Ionicons name="document-text" size={23} color="#FFFFFF" />
          <Text style={styles.headerTitle}>Policy Details</Text>
        </View>
      </View>

      {loading ? (
        <View style={styles.stateWrap}><PartnerStateView state="loading" title="Loading policy" /></View>
      ) : error || !data ? (
        <View style={styles.stateWrap}><PartnerStateView state="error" title="Policy unavailable" message={error || 'This policy could not be loaded.'} actionLabel="Try again" onAction={() => void load()} /></View>
      ) : (
        <View style={styles.contentWrap}>
          <View style={styles.summaryCard}>
            <View style={styles.summaryTop}>
              <View style={styles.summaryArtworkWrap}>
                <PartnerInsurerLogo name={data.insurer.name} fallback={policyArtwork(category)} style={styles.summaryArtwork} />
              </View>
              <View style={styles.summaryBody}>
                <View style={styles.policyNoRow}><Text numberOfLines={1} style={styles.summaryPolicyNo}>{policyNumber}</Text>{isVerified ? <Ionicons name="checkmark-circle" color="#38D99C" size={19} /> : null}</View>
                <Text style={styles.summaryNetPremium}>Net Premium - {nullableMoney(data.premium.net_premium)}</Text>
              </View>
              <View style={styles.summaryBadges}>
                <View style={[styles.categoryPill, category === 'Motor' && styles.motorCategoryPill]}><Ionicons name={data.vehicle ? "car" : "shield-checkmark"} color={category === 'Motor' ? '#FFFFFF' : '#12498D'} size={15}/><Text style={[styles.categoryLabel, category === 'Motor' && styles.motorCategoryLabel]}>{category}</Text></View>
                <Text style={styles.periodValue}>{formatDate(data.policy.start_date)} – {formatDate(data.policy.end_date)}</Text>
              </View>
            </View>
          </View>

          <View style={styles.quickSection}>
            <Text style={styles.quickSectionHeading}>Quick Actions</Text>
            <View style={styles.quickGrid}>
              <QuickAction iconKind="policy-document" label="Policy Document" onPress={() => void openFirstDocument()} />
              <QuickAction iconKind="renew-policy" label="Renew Policy" onPress={() => router.push('/renewals' as never)} disabled={Boolean(historical)} />
              <QuickAction iconKind="raise-claim" label="Raise Claim" onPress={() => router.push('/claims' as never)} disabled={Boolean(historical)} />
              <QuickAction iconKind="customer-details" label="Customer Details" onPress={() => data.customer.id ? router.push(`/customer/${data.customer.id}` as never) : undefined} disabled={Boolean(historical)} />
            </View>
          </View>

          {historical ? <View style={styles.historyControls}>
            <Pressable accessibilityRole="button" style={styles.historyButton} onPress={()=>setHistoryIndex(null)}><Ionicons name="arrow-back" size={18} color="#FFFFFF"/><Text style={styles.historyButtonText}>Current Policy Details</Text></Pressable>
            <Text style={styles.cardTitle}>{historyIndex===0?'Original Policy Detail':`Endorsement ${historyIndex} Detail`} · View only</Text>
            <View style={styles.historyTabs}>{history.map((version,index)=><Pressable key={version.id} accessibilityRole="button" accessibilityState={{selected:index===historyIndex}} style={[styles.historyTab,index===historyIndex&&styles.historyTabSelected]} onPress={()=>setHistoryIndex(index)}><Text style={[styles.cardTitle,index===historyIndex&&{color:'#FFFFFF'}]}>{index===0?'Original':`Endorsement ${index}`}</Text></Pressable>)}</View>
          </View>:history.length>0?<Pressable accessibilityRole="button" style={styles.historyButton} onPress={()=>setHistoryIndex(0)}><Ionicons name="time-outline" size={19} color="#FFFFFF"/><Text style={styles.historyButtonText}>Original Policy Detail</Text><Ionicons name="chevron-forward" size={18} color="#FFFFFF"/></Pressable>:historyError?<Pressable onPress={()=>void load()}><Text style={styles.cardTitle}>Policy history unavailable · Retry</Text></Pressable>:null}

          <View style={styles.externalSection}>
            <View style={styles.externalSectionHeading}><CardHeader title="Customer & Vehicle Details" /></View>
            <Card highlighted>
              <Pressable
                accessibilityRole={data.customer.id ? "button" : undefined}
                disabled={!data.customer.id}
                accessibilityLabel={data.vehicle ? `Open customer details: ${data.customer.name}, ${data.vehicle.vehicle_no || "vehicle"}` : `Open customer details: ${data.customer.name}`}
                onPress={data.customer.id ? () => router.push(`/customer/${data.customer.id}` as never) : undefined}
                style={({ pressed }) => [styles.customerVehicleRow, pressed && data.customer.id ? styles.pressed : null]}
              >
                <View style={{ alignItems: 'center' }}>
                  {data.vehicle && !historical ? <PartnerVehicleArtwork kind="policy" recordId={data.policy.id} vehicleId={data.vehicle.id} vehicleType={data.vehicle.vehicle_type} style={{ width: 76, height: 48 }} /> : (
                    <View style={styles.entityIcon}>
                      {data.vehicle && historical ? <Image source={policyArtwork(category)} style={styles.entityArtwork} resizeMode="contain" /> : <Image source={PartnerAssets.products.commercialInsurance} style={styles.entityArtwork} resizeMode="contain" />}
                    </View>
                  )}
                </View>
                <View style={styles.entityBody}>
                  <View style={styles.customerVehicleTitleRow}>
                    <Text numberOfLines={1} style={styles.entityTitle}>{data.insuredCorrection?.insured_name || data.customer.name || "Customer"}</Text>
                    {data.insuredCorrection?.insured_address ? <Text numberOfLines={2}>{data.insuredCorrection.insured_address}</Text> : null}
                    {data.vehicleCorrection ? <Text numberOfLines={2}>Chassis: {data.vehicleCorrection.chassis} · Engine: {data.vehicleCorrection.engine}</Text> : null}
                    {(data.vehicleCorrection?.registration || data.vehicle?.vehicle_no) ? (
                      <Text numberOfLines={1} style={styles.customerVehicleRegistration}>|  {data.vehicleCorrection?.registration || data.vehicle?.vehicle_no}</Text>
                    ) : null}
                  </View>
                  <Text numberOfLines={1} style={styles.entityMeta}>
                    {data.vehicle
                      ? displayParts(data.vehicle.make, data.vehicle.model, data.vehicle.year) || humanize(data.vehicle.vehicle_type || "vehicle")
                      : data.policy.policy_product || data.policy.policy_type || data.policy.business_line || "Non-motor insured risk"}
                  </Text>
                </View>
              </Pressable>
            </Card>
          </View>

          <View style={styles.separatedDetails}>
          <View style={[styles.policyDetailSection, styles.policyOverviewSection]}>
            <CardHeader iconKind="policy-overview" title="Policy Overview" actionLabel="View All" onAction={() => setShowOverviewDetails((value) => !value)} />
            <View style={styles.overviewGrid}>
              <DetailRow>
              <OverviewItem iconKind="category" label="Category" value={category} />
              <OverviewItem iconKind="product" label="Product" value={data.policy.policy_product || data.policy.policy_type || data.policy.business_line || 'Not recorded'} />
              <OverviewItem iconKind="business-type" label="Business Type" value={data.policy.business_type || 'Not recorded'} />
              </DetailRow>
              <DetailRow>
              <OverviewItem iconKind="issuance-date" label="Issuance Date" value={formatDate(data.policy.issuance_date)} />
              <OverviewItem iconKind="idv" label="IDV" value={data.policy.insured_declared_value != null ? formatIndianCurrency(data.policy.insured_declared_value) : 'Not recorded'} />
              <Pressable accessibilityRole="button" accessibilityLabel={`Total Premium, ${nullableMoney(data.premium.gross_premium)}, premium breakup`} accessibilityState={{ expanded: showPremiumDetails }} onPress={togglePremiumDetails} style={({ pressed }) => [styles.premiumToggle, pressed && styles.pressed]}>
                <OverviewItem iconKind="premium-breakup" label="Total Premium" value={nullableMoney(data.premium.gross_premium)} />
                <Ionicons name={showPremiumDetails ? "chevron-up" : "chevron-down"} size={14} color="#102A51" />
              </Pressable>
              </DetailRow>
            </View>
            {showOverviewDetails ? (
              <View style={styles.detailGrid}>
                <DetailRow>
                <InsurerMiniInfo name={data.insurer.name} />
                <MiniInfo label="Policy number" value={data.policy.policy_no || data.policy.policy_code || 'Not recorded'} />
                </DetailRow>
                <DetailRow>
                <MiniInfo label="Policy status" value={historical?"Historical · View only":humanize(data.policy.status || data.policy.lifecycle_status)} threeColumn />
                <MiniInfo label="Start date" value={formatDate(data.policy.start_date)} threeColumn />
                <MiniInfo label="End date" value={formatDate(data.policy.end_date)} threeColumn />
                </DetailRow>
              </View>
            ) : null}
          </View>
          {showPremiumDetails ? (
          <View style={[styles.policyDetailSection, styles.premiumSection]}>
            <View style={styles.premiumDisclosure}>
              <PartnerPolicyDetailIcon kind="premium-breakup" size={22} showBadge={false} />
              <View style={styles.disclosureText}><Text style={styles.cardTitle}>Premium breakup</Text></View><Text style={styles.premiumHeaderAmount}>{formatIndianCurrency(data.premium.gross_premium)}</Text>

            </View>
                <View style={styles.premiumDetailGrid}>
                <DetailRow>
                <MiniInfo compact label="Net premium" value={nullableMoney(data.premium.net_premium)} />
                <MiniInfo compact label="OD premium" value={nullableMoney(data.premium.od_premium)} />
                <MiniInfo compact label="TP premium" value={nullableMoney(data.premium.tp_premium)} />
                </DetailRow>
                <DetailRow>
                <MiniInfo compact label="GST" value={nullableMoney(data.premium.gst_amount)} />
                <MiniInfo compact label="CPA" value={data.premium.cpa_opted ? nullableMoney(data.premium.cpa_amount) : 'Not opted / not recorded'} />
                </DetailRow>
                </View>
          </View>
          ) : null}
          <View style={[styles.policyDetailSection, styles.salesSection]}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: showCommercialDetails }} onPress={() => setShowCommercialDetails((value) => !value)} style={({ pressed }) => [styles.commercialRow, pressed && styles.pressed]}>
              <PartnerPolicyDetailIcon kind="sales-ownership" size={22} showBadge={false} />
              <View style={styles.disclosureText}><Text style={styles.cardTitle}>Sales ownership</Text><Text numberOfLines={1} style={styles.disclosureSummary}>{[data.commercial.rm_name, data.commercial.intermediary_code].filter(Boolean).join(' · ') || 'View details'}</Text></View>

            </Pressable>
            {showCommercialDetails ? (
                <View style={styles.detailGrid}>
                <DetailRow>
                <MiniInfo label="Intermediary" value={intermediaryName || "Not recorded"} />
                <MiniInfo label="RM" value={data.commercial.rm_name || 'Not recorded'} />
                </DetailRow>
                <DetailRow>
                <MiniInfo label="Group" value={[data.commercial.group_name, data.commercial.group_code].filter(Boolean).join(' · ') || 'No policy snapshot'} />
                <MiniInfo label="Policy lifecycle" value={historical?"Historical · View only":humanize(data.policy.lifecycle_status)} />
                </DetailRow>
                </View>
            ) : null}
          </View>
          </View>
          <PartnerPolicyDocuments policyId={data.policy.id} historicalDocumentId={historical?historical.document_id:undefined} />

        </View>
      )}
    </PartnerScreen>
  );
}

// Build a display-only model from the immutable historical projection. Never fill
// missing historical fields with current policy values or current master records.
function historicalPolicyDetail(policyId:string,v:PartnerHistoricalPolicy):PartnerPolicyDetail {
  const motor=v.business_line?.toLowerCase()==='motor'||Boolean(v.registration);
  return {
    policy:{id:policyId,policy_code:null,policy_no:v.policy_number,policy_type:v.product,policy_product:v.product,business_line:v.business_line,business_type:null,start_date:v.start_date,end_date:v.end_date,issuance_date:v.issuance_date,status:'historical',insured_declared_value:v.idv,lifecycle_status:'expired'},
    premium:{gross_premium:v.gross_premium,net_premium:v.net_premium,od_premium:v.od_premium,tp_premium:v.tp_premium,gst_amount:v.gst_amount,cpa_amount:v.cpa_amount,cpa_opted:v.cpa_amount!==null},
    customer:{id:null,name:v.insured_name??'Not recorded',customer_code:null},
    vehicle:motor?{id:'',vehicle_no:v.registration,vehicle_type:null,make:v.make,model:v.model,year:v.year&&Number.isFinite(Number(v.year))?Number(v.year):null,vehicle_category:null,is_commercial:null}:null,
    insurer:{id:null,name:v.insurer_name},commercial:{intermediary_type:null,intermediary_code:null,rm_name:null,group_code:null,group_name:null},
    insuredCorrection:null,vehicleCorrection:null
  };
}

function Card({ children, onPress, accessibilityLabel, highlighted = false }: { children: ReactNode; onPress?: () => void; accessibilityLabel?: string; highlighted?: boolean }) {
  if (onPress) return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress} style={({ pressed }) => [styles.card, highlighted && styles.customerVehicleBorder, pressed && styles.pressed]}>{children}</Pressable>;
  return <View style={[styles.card, highlighted && styles.customerVehicleBorder]}>{children}</View>;
}

function CardHeader({ iconKind, title, actionLabel, onAction }: { iconKind?: PartnerPolicyDetailIconKind; title: string; actionLabel?: string; onAction?: () => void }) {
  return (
    <View style={[styles.cardHeader, !iconKind && !actionLabel ? styles.cardHeaderCompact : styles.sectionHeaderFill]}>
      <View style={styles.cardHeaderLeft}>{iconKind ? <PartnerPolicyDetailIcon kind={iconKind} size={22} showBadge={false} /> : null}<Text style={styles.cardTitle}>{title}</Text></View>
      {actionLabel ? (
        <Pressable accessibilityRole="button" disabled={!onAction} onPress={onAction} hitSlop={8} style={({ pressed }) => [styles.cardHeaderAction, pressed && onAction ? styles.pressed : null]}>
          <Text style={styles.cardHeaderActionText}>{actionLabel}</Text>
          <Ionicons name="chevron-forward" size={13} color="#0969CF" />
        </Pressable>
      ) : null}
    </View>
  );
}

function QuickAction({ iconKind, label, onPress, disabled=false }: {
  iconKind: PartnerPolicyDetailIconKind; label: string; onPress: () => void; disabled?:boolean;
}) {
  // Reuse the exact Home quick-action artwork for Renewals and Claims.
  // Keep the existing Policy Document / Customer Details assets unchanged.
  const illustration = iconKind === 'renew-policy'
    ? PartnerAssets.actions.quickRenewals
    : iconKind === 'raise-claim'
      ? PartnerAssets.actions.quickClaims
      : iconKind === 'policy-document'
        ? require('../../assets/partner/quick-actions/policy-document.png')
        : require('../../assets/partner/quick-actions/customer-details.png');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{disabled}}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.quickAction, (pressed||disabled) && styles.pressed]}
    >
      <View style={styles.quickActionIcon}>
        <Image source={illustration} style={iconKind === 'renew-policy' || iconKind === 'raise-claim' ? styles.quickActionArtworkCompact : styles.quickActionArtwork} resizeMode="contain" accessibilityIgnoresInvertColors />
      </View>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={styles.quickLabel}>{label}</Text>
    </Pressable>
  );
}

function DetailRow({ children }: { children: ReactNode }) {
  return <View style={styles.detailRow}>{Children.toArray(children).map((child, index) => <View key={index} style={[styles.detailCell, index > 0 && styles.detailCellDivider]}>{child}</View>)}</View>;
}

function OverviewItem({ iconKind, label, value, insurerName }: { iconKind: PartnerPolicyDetailIconKind; label: string; value: string; insurerName?: string | null }) {
  return <View style={styles.overviewItem}><View style={styles.overviewLabelRow}>{insurerName ? <View style={styles.overviewLogoWrap}><PartnerInsurerLogo name={insurerName} fallback={PartnerAssets.products.motorInsurance} style={styles.overviewLogo} /></View> : <PartnerPolicyDetailIcon kind={iconKind} size={14} tone="neutral" />}<Text style={styles.overviewLabel}>{label}</Text></View><Text style={styles.overviewValue}>{value}</Text></View>;
}

function EntityRow({ image, icon, title, subtitle, onPress }: { image?: ImageSourcePropType; icon?: keyof typeof Ionicons.glyphMap; title: string; subtitle: string; onPress?: () => void }) {
  return <Pressable accessibilityRole={onPress ? 'button' : undefined} disabled={!onPress} onPress={onPress} style={({ pressed }) => [styles.entityRow, pressed && onPress ? styles.pressed : null]}><View style={styles.entityIcon}>{icon ? <Ionicons name={icon} size={20} color="#2468D7" /> : image ? <Image source={image} style={styles.entityArtwork} resizeMode="contain" /> : null}</View><View style={styles.entityBody}><Text numberOfLines={1} style={styles.entityTitle}>{title}</Text><Text numberOfLines={1} style={styles.entityMeta}>{subtitle}</Text></View></Pressable>;
}

// Display-only insurer labels. Match known master-data variants first, keeping
// the original insurer name unchanged for logo resolution, API calls and storage.
const INSURER_SHORT_LABELS: ReadonlyArray<readonly [RegExp, string]> = [
  [/^icici[\s.-]*lombard\b/i, 'ICICI Lombard'],
  [/^iffco[\s.-]*tokio\b/i, 'IFFCO-TOKIO'],
  [/^tata\s*aig\b/i, 'TATA AIG'],
  [/^hdfc\s*ergo\b/i, 'HDFC ERGO'],
  [/^bajaj\s*allianz\s*life\b/i, 'Bajaj Allianz Life'],
  [/^bajaj\s*allianz\b/i, 'Bajaj Allianz'],
  [/^sbi\s*life\b/i, 'SBI Life'],
  [/^sbi\s*general\b/i, 'SBI General'],
  [/^reliance\s*general\b/i, 'Reliance General'],
  [/^future\s*generali\s*india\s*life\b/i, 'Future Generali Life'],
  [/^future\s*generali\b/i, 'Future Generali'],
  [/^liberty\s*general\b/i, 'Liberty General'],
  [/^royal\s*sundaram\b/i, 'Royal Sundaram'],
  [/^(?:cholamandalam\s*ms|chola\s*ms)\b/i, 'Chola MS'],
  [/^(?:the\s+)?new\s+india\s+assurance\b/i, 'New India Assurance'],
  [/^united\s+india\s+insurance\b/i, 'United India'],
  [/^(?:the\s+)?oriental\s+insurance\b/i, 'Oriental Insurance'],
  [/^national\s+insurance\b/i, 'National Insurance'],
  [/^star\s+health\b/i, 'Star Health'],
  [/^care\s+health\b/i, 'Care Health'],
  [/^niva\s*bupa\b/i, 'Niva Bupa'],
  [/^aditya\s+birla\s+health\b/i, 'Aditya Birla Health'],
  [/^manipal\s*cigna\b/i, 'ManipalCigna'],
  [/^max\s*life\b/i, 'Max Life'],
  [/^hdfc\s*life\b/i, 'HDFC Life'],
  [/^icici\s*prudential\b/i, 'ICICI Prudential'],
  [/^tata\s*aia\b/i, 'TATA AIA'],
  [/^lic\b/i, 'LIC'],
];

function displayInsurerSummary(name: string | null | undefined): string {
  const fullName = name?.trim().replace(/\s+/g, ' ') || 'Not recorded';
  if (fullName === 'Not recorded') return fullName;
  const known = INSURER_SHORT_LABELS.find(([pattern]) => pattern.test(fullName));
  if (known) return known[1];
  // Unknown insurer: remove legal suffixes, but retain meaningful words such as
  // Life, Health, India or General so unrelated brands do not collapse together.
  const compact = fullName
    .replace(/\s+(?:company|co\.?)(?:\s+(?:private|pvt\.?))?\s+(?:limited|ltd\.?)$/i, '')
    .replace(/\s+(?:private|pvt\.?)?\s*(?:limited|ltd\.?)$/i, '')
    .replace(/\s+insurance\s+company$/i, '')
    .replace(/\s+insurance$/i, '')
    .trim();
  return compact || fullName;
}
function InsurerMiniInfo({ name }: { name: string | null | undefined }) {
  return (
    <View style={[styles.miniInfo, styles.insurerMiniInfo]}>
      <View style={styles.insurerMiniLogo}>
        <PartnerInsurerLogo name={name || ''} fallback={PartnerAssets.products.motorInsurance} style={styles.overviewLogo} />
      </View>
      <View style={styles.insurerMiniCopy}>
        <Text style={styles.miniLabel}>Insurer</Text>
        <Text numberOfLines={2} style={styles.miniValue}>{displayInsurerSummary(name)}</Text>
      </View>
    </View>
  );
}
function MiniInfo({ label, value, compact = false, threeColumn = false }: { label: string; value: string; compact?: boolean; threeColumn?: boolean }) {
  return <View style={[styles.miniInfo, compact && styles.miniInfoCompact, threeColumn && styles.miniInfoThreeColumn]}><Text style={styles.miniLabel}>{label}</Text><Text style={styles.miniValue}>{value}</Text></View>;
}
function policyArtwork(category: string): ImageSourcePropType { if (category === 'Motor') return PartnerAssets.products.motorInsurance; if (category === 'Health') return PartnerAssets.products.healthInsurance; if (category === 'Life') return PartnerAssets.products.familyInsurance; return PartnerAssets.products.commercialInsurance; }
function displayParts(...values: Array<string | number | null | undefined>) { return values.map((value) => value == null ? '' : String(value).trim()).filter((value) => value && value.toLowerCase() !== 'null' && value.toLowerCase() !== 'undefined').join(' · '); }
function policyCategory(data: PartnerPolicyDetail) { const value = [data.policy.policy_type, data.policy.policy_product, data.policy.business_line].filter(Boolean).join(' ').toLowerCase(); if (value.includes('health')) return 'Health'; if (value.includes('life')) return 'Life'; if (value.includes('motor') || data.vehicle) return 'Motor'; return 'Non-Motor'; }
function humanize(value: string) { return value.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()); }
function formatDate(value: string | null) { return formatAppDate(value, '—'); }
function nullableMoney(value: number | string | null) { return value == null ? 'Not recorded' : formatIndianCurrency(value); }

const styles = StyleSheet.create({
  historyControls:{gap:6},
  historyButton:{backgroundColor:'#0A234A',borderRadius:12,padding:12,flexDirection:'row',alignItems:'center',gap:8,marginVertical:4},
  historyButtonText:{flex:1,color:'#FFFFFF',fontWeight:'700',fontSize:13},
  historyTabs:{flexDirection:'row',flexWrap:'wrap',gap:6},
  historyTab:{padding:9,borderRadius:8,backgroundColor:'#EAF3FF'},
  historyTabSelected:{backgroundColor:'#0A234A'},
  pageHeader: { height: 52, marginHorizontal: -partnerTheme.spacing.lg, paddingHorizontal: 16, justifyContent: 'center', backgroundColor: '#0A234A', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#244269' },
  headerTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerBackButton: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { color: '#FFFFFF', fontSize: 16, lineHeight: 22, fontWeight: '700', letterSpacing: -0.12 },
  stateWrap: { marginTop: 14 },
  contentWrap: { marginTop: 0, gap: 5, paddingBottom: 15 },
  summaryCard: {
    paddingHorizontal: 14, paddingTop: 6, paddingBottom: 5,
    marginHorizontal: -partnerTheme.spacing.lg,
    backgroundColor: '#FFFFFF', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E3E9F1',
  },
  summaryTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  summaryArtworkWrap: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  summaryArtwork: { width: 34, height: 34 },
  summaryBody: { flex: 1, minWidth: 0 },
  summaryPolicyNo: { color: '#1B2536', fontSize: 18, lineHeight: 23, fontWeight: '800', flexShrink: 1, minWidth: 0 },
  policyNoRow: { flexDirection: 'row', alignItems: 'center', gap: 7, minWidth: 0 },
  summaryNetPremium: { marginTop: 2, color: '#53677F', fontSize: 12, lineHeight: 17, fontWeight: '700' },
  categoryPill: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#FFF2DE', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 },
  categoryLabel: { color: '#895519', fontSize: 10, fontWeight: '700' },
  motorCategoryPill: { backgroundColor: '#0A234A' },
  motorCategoryLabel: { color: '#FFFFFF' },
  periodIcon: { width: 30, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1375DC' },
  summaryInsurer: { color: '#75849A', fontSize: 9, lineHeight: 12, marginTop: 2 },
  summaryBadges: { alignItems: 'flex-end', justifyContent: 'center', gap: 3, maxWidth: '45%' },
  summaryDivider: { height: StyleSheet.hairlineWidth, marginTop: 12, backgroundColor: '#E6EBF2' },
  premiumRow: { minHeight: 47, flexDirection: 'row', alignItems: 'center', paddingTop: 7 },
  premiumBlock: { flex: 1 }, premiumLabel: { color: '#718096', fontSize: 9, lineHeight: 11 },
  premiumValue: { marginTop: 1, color: '#1B344F', fontSize: 14, lineHeight: 20, fontWeight: '800', letterSpacing: -0.3 },
  periodDivider: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch', marginHorizontal: 12, backgroundColor: '#E6EBF2' },
  periodBlock: { flex: 1.03, minWidth: 0 }, periodTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  periodLabel: { color: '#718096', fontSize: 9, lineHeight: 11 },
  periodValue: { color: '#53677F', fontSize: 10, lineHeight: 14, fontWeight: '700', textAlign: 'right' },
  externalSection: { gap: 5 },
  separatedDetails: { gap: 11 },
  policyDetailSection: { borderRadius: 14, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, paddingVertical: 4 },
  policyOverviewSection: { backgroundColor: '#EAF3FF', borderColor: '#D6E7FC' },
  premiumSection: { backgroundColor: '#E8F7F0', borderColor: '#D1ECDD' },
  salesSection: { backgroundColor: '#F0ECFF', borderColor: '#DFD6FC' },
  sectionHeaderFill: { backgroundColor: 'transparent' },
  externalSectionHeading: { marginLeft: -6, paddingLeft: 0, paddingRight: 2 },
  card: { overflow: 'hidden', borderRadius: 15, borderWidth: StyleSheet.hairlineWidth, borderColor: '#DEDFF1', backgroundColor: '#FFFFFF' },
  customerVehicleBorder: { borderColor: '#3993F5', borderWidth: 1, backgroundColor: '#FFFFFF' },
  cardHeader: { minHeight: 32, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardHeaderCompact: { minHeight: 26 },
  cardHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 7 }, cardTitle: { color: '#102A51', fontSize: 13, lineHeight: 17, fontWeight: '700' },
  cardHeaderAction: { flexDirection: 'row', alignItems: 'center', gap: 1, minHeight: 32, paddingLeft: 8 }, cardHeaderActionText: { color: '#0969CF', fontSize: 9, lineHeight: 12, fontWeight: '700' },
  quickSection: { marginHorizontal: 0, paddingVertical: 3 },
  quickSectionHeading: { marginLeft: 3, marginRight: 3, marginBottom: 4, color: '#17365D', fontSize: 13, lineHeight: 18, fontWeight: '800' },
  quickGrid: { flexDirection: 'row', alignItems: 'stretch', gap: 6 },
  quickAction: {
    flex: 1, minWidth: 0, minHeight: 68, alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: 3, paddingVertical: 3, gap: 3, borderRadius: 13,
    backgroundColor: 'transparent',
  },
  quickActionIcon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  quickActionArtwork: { width: 44, height: 44 },
  quickActionArtworkCompact: { width: 38, height: 38 },
  quickLabel: {
    color: '#102D55', textAlign: 'center', fontSize: 9.25, lineHeight: 12,
    fontWeight: '800', width: '100%', includeFontPadding: false,
  },
  overviewGrid: { paddingHorizontal: 8 },
  premiumToggle: { flex: 1, minWidth: 0, minHeight: 44, flexDirection: 'row', alignItems: 'center', paddingRight: 3 },
  overviewItem: { flex: 1, minWidth: 0, minHeight: 35, justifyContent: 'center', gap: 2, paddingVertical: 4, paddingHorizontal: 6 },
  overviewLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  overviewLogoWrap: { width: 23, height: 23, borderRadius: 9, backgroundColor: '#F0F5FC', alignItems: 'center', justifyContent: 'center' }, overviewLogo: { width: 20, height: 20 }, overviewCopy: { flex: 1, minWidth: 0 }, overviewLabel: { flexShrink: 1, color: '#53677F', fontSize: 9, lineHeight: 12 }, overviewValue: { color: '#192B46', fontSize: 11, lineHeight: 14, fontWeight: '700' },
  unifiedSectionDivider: { height: StyleSheet.hairlineWidth, backgroundColor: '#E3E9F1', marginHorizontal: 10, marginVertical: 2 },
  premiumDisclosure: { minHeight: 32, paddingHorizontal: 11, paddingVertical: 3, flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: 'transparent' },
  commercialRow: { minHeight: 32, paddingHorizontal: 11, paddingVertical: 3, flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: 'transparent' },
  premiumHeaderAmount: { color: '#102A51', fontSize: 12, fontWeight: '700', flexShrink: 1 },
  disclosureText: { flex: 1, minWidth: 0 }, disclosureTitle: { color: '#152945', fontSize: 10.5, lineHeight: 13, fontWeight: '700' }, disclosureSummary: { marginTop: 2, color: '#6F7F94', fontSize: 8.5, lineHeight: 11 },
  premiumDetailGrid: { paddingHorizontal: 8 },
  detailRow: { flexDirection: 'row', alignItems: 'stretch', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#C3D1E0' },
  detailCell: { flex: 1, minWidth: 0 },
  detailCellDivider: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: '#C3D1E0' },
  detailGrid: { paddingHorizontal: 8 }, miniInfo: { flex: 1, minWidth: 0, minHeight: 34, paddingVertical: 5, paddingHorizontal: 6, justifyContent: 'center' }, miniLabel: { color: '#53677F', fontSize: 9, lineHeight: 12, textTransform: 'uppercase' }, miniValue: { marginTop: 2, color: '#21334E', fontSize: 11, lineHeight: 14, fontWeight: '700' },
  miniInfoCompact: { paddingHorizontal: 6 },
  miniInfoThreeColumn: { minWidth: 0 },
  insurerMiniInfo: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  insurerMiniLogo: { width: 25, height: 25, alignItems: 'center', justifyContent: 'center' },
  insurerMiniCopy: { flex: 1, minWidth: 0 },
  customerVehicleRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 12, paddingVertical: 5 },
  customerVehicleTitleRow: { flexDirection: 'row', alignItems: 'center', minWidth: 0, gap: 5 },
  customerVehicleRegistration: { color: '#142A49', fontSize: 10, lineHeight: 13, fontWeight: '800', flexShrink: 1 },
  entityStack: { paddingHorizontal: 10, paddingBottom: 8 }, entityRow: { minHeight: 45, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#EDF1F6' }, entityIcon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EAF5FF' }, entityArtwork: { width: 27, height: 27 }, entityBody: { flex: 1, minWidth: 0 }, entityTitle: { color: '#142A49', fontSize: 10, lineHeight: 13, fontWeight: '800' }, entityMeta: { marginTop: 2, color: '#7C899B', fontSize: 8.5, lineHeight: 11 },
  pressed: { opacity: 0.68 },
});