import { MaterialCommunityIcons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import * as Updates from 'expo-updates';
import { useEffect, useRef, useState } from 'react';
import { Alert, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { getCurrentSession, getCustomerForUser, signOut } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { CustomerPatternPad } from '@/components/customer-pattern-pad';
import { validPattern } from '@/lib/customer-pattern-security';
import { UniversalBottomTabs } from '@/components/ui';
import { getSelectedCustomerContext, type CustomerAccountContext } from '@/lib/customer-context';
import { checkForCustomerUpdate } from '@/lib/customer-updates';
import { palette, roleTheme } from '@/lib/theme';
import { useCustomerBiometricLock } from '@/providers/customer-biometric-lock-provider';

export default function CustomerSettingsAppInfoScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [selectedContext, setSelectedContext] = useState<CustomerAccountContext | null>(null);
  const [contextReady, setContextReady] = useState(false);

  useEffect(() => {
    let mounted = true;
    void getSelectedCustomerContext()
      .then((context) => { if (mounted) setSelectedContext(context); })
      .catch(() => { /* Keep the standard customer navigation if context is unavailable. */ })
      .finally(() => { if (mounted) setContextReady(true); });
    return () => { mounted = false; };
  }, []);
  const biometricLock = useCustomerBiometricLock();
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateMessage, setUpdateMessage] = useState('');
  const [securityMessage, setSecurityMessage] = useState('');

  const [section, setSection] = useState<'main' | 'security' | 'about'>('main');
  const [patternSetup,setPatternSetup]=useState(false);
  const [firstPattern,setFirstPattern]=useState<string|null>(null);
  const [patternMessage,setPatternMessage]=useState('');
  const [patternSaving,setPatternSaving]=useState(false);
  const [feedback, setFeedback] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [sending, setSending] = useState(false);
  const sendingRef = useRef(false);

  const appVersion = Constants.expoConfig?.version ?? '0.3.0';
  const runtimeVersion = Updates.runtimeVersion ?? appVersion;

  async function changePattern(pattern:string|null) {
    if(patternSaving)return;
    setPatternSaving(true);
    try {
      const result=await biometricLock.configurePattern(pattern);
      if(result.ok){setPatternSetup(false);setFirstPattern(null);setSecurityMessage(pattern?'Pattern lock enabled.':'Pattern lock disabled.');}
      else {setPatternMessage(result.reason||'Unable to change pattern.');setSecurityMessage(result.reason||'Unable to change pattern.');}
    }finally{setPatternSaving(false);}
  }
  function handlePattern(pattern:string){
    if(!validPattern(pattern)){setPatternMessage('Connect at least four different dots.');return;}
    if(!firstPattern){setFirstPattern(pattern);setPatternMessage('Draw the same pattern again to confirm.');return;}
    if(firstPattern!==pattern){setFirstPattern(null);setPatternMessage('Patterns did not match. Create your pattern again.');return;}
    void changePattern(pattern);
  }
  async function submitFeedback(rating: 'positive' | 'negative') {
    if (sendingRef.current) return;
    sendingRef.current = true; setSending(true); setFeedbackMessage('');
    try {
      const session = await getCurrentSession();
      if (!session?.user) throw new Error('Please sign in again.');
      const customer = await getCustomerForUser(session.user.id);
      if (!customer) throw new Error('Your customer account is unavailable.');
      const sentiment = rating === 'positive' ? 'Love it' : 'Needs improvement';
      const { error } = await (supabase as any).from('service_enquiries').insert({
        enquiry_no: '', service_type: 'support_ticket', source: 'customer_dashboard',
        customer_id: customer.id, created_by: session.user.id, category: 'other', priority: 'low',
        guest_name:null,guest_phone:null,guest_email:null,vehicle_id:null,vehicle_no:null,claim_id:null,assigned_to:null,
        consent_accepted_at:null,consent_version:null,terms_version:null,privacy_policy_version:null,
        subject: 'Customer app feedback: ' + sentiment,
        description: sentiment,
        details: { supportCategory: 'other', priority: 'low', feedback: true, sentiment: rating, appVersion, runtimeVersion },
        consent_accepted: false, whatsapp_opt_in: false, status: 'open',
      });
      if (error) throw error;
      await AsyncStorage.removeItem('insureit.feedback.reminder.' + session.user.id).catch(()=>undefined);
      setFeedback(false);
      Alert.alert('Thank you', 'Your feedback has been submitted.');
    } catch { setFeedbackMessage('Feedback could not be submitted. Please try again.'); }
    finally { sendingRef.current = false; setSending(false); }
  }

  async function remindLater() {
    if (sendingRef.current) return;
    sendingRef.current = true; setSending(true); setFeedbackMessage('');
    try {
      const session = await getCurrentSession();
      if (!session?.user) throw new Error('Sign in required');
      await AsyncStorage.setItem('insureit.feedback.reminder.' + session.user.id, String(Date.now() + 7 * 86400000));
      setFeedback(false);
    } catch { setFeedbackMessage('Could not save your reminder.'); }
    finally { sendingRef.current = false; setSending(false); }
  }

  async function openFeedback() {
    setFeedbackMessage(''); setFeedback(true);
  }

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const session = await getCurrentSession();
        if (!session?.user) return;
        const key = 'insureit.feedback.reminder.' + session.user.id;
        const due = await AsyncStorage.getItem(key);
        if (active && due && Number(due) <= Date.now()) {
          await AsyncStorage.removeItem(key);
          if (active) setFeedback(true);
        }
      } catch { /* Settings remain available. */ }
    })();
    return () => { active = false; };
  }, []);

  async function changeBiometricLock(enabled: boolean) {
    setSecurityMessage('');
    const result = await biometricLock.setEnabled(enabled);
    if (result.ok) {
      setSecurityMessage(enabled ? 'Biometric re-entry is enabled on this device.' : 'Biometric re-entry is disabled.');
      return;
    }
    setSecurityMessage(result.reason || 'Biometric setting could not be changed.');
  }

  async function checkForUpdate() {
    if (checkingUpdate) return;
    setCheckingUpdate(true);
    setUpdateMessage('Checking for the latest INSUREIT update…');
    try {
      const result = await checkForCustomerUpdate();
      setUpdateMessage(result.message);
    } catch {
      setUpdateMessage('Could not check for updates right now. Try again later.');
    } finally {
      setCheckingUpdate(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => section === 'main' ? router.back() : setSection('main')} style={styles.backButton}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#FFFFFF" />
        </Pressable>
        <View style={styles.headerIcon}>
          <MaterialCommunityIcons name="cog-outline" size={24} color="#FFFFFF" />
        </View>
        <View style={styles.headerCopy}>
          <Text style={styles.eyebrow}>ACCOUNT</Text>
          <Text style={styles.title}>{section === 'security' ? 'Security' : section === 'about' ? 'About INSUREIT' : 'Settings'}</Text>
        </View>
      </View>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {section === 'main' ? <>
          <SectionLabel>SECURITY & PREFERENCES</SectionLabel>
          <View style={styles.card}>
            <SettingsRow icon="shield-check-outline" title="Security" subtitle="Biometric re-entry and pattern lock" onPress={() => setSection('security')} />
            <SettingsRow icon="translate" title="Language" subtitle="English · other languages not yet available" onPress={() => Alert.alert('Language', 'INSUREIT currently supports English.')} last />
          </View>
          <SectionLabel>SUPPORT & INFORMATION</SectionLabel>
          <View style={styles.card}>
            <SettingsRow icon="message-text-outline" title="Feedback" subtitle="Tell us about your experience" onPress={() => void openFeedback()} />
            <SettingsRow icon="file-document-outline" title="Terms & Conditions" onPress={() => router.push('/customer/legal/terms-of-use' as never)} />
            <SettingsRow icon="shield-account-outline" title="Privacy Policy" onPress={() => router.push('/customer/legal/privacy-policy' as never)} />
            <SettingsRow icon="information-outline" title="About INSUREIT" subtitle={'Version ' + appVersion} onPress={() => setSection('about')} last />
          </View>
          <SectionLabel>ACCOUNT</SectionLabel>
          <View style={styles.card}>
            <SettingsRow icon="logout" title="Logout" onPress={() => Alert.alert('Sign out?', 'Sign out of this customer account?', [{text:'Cancel',style:'cancel'},{text:'Sign out',style:'destructive',onPress:()=>void signOut(router)}])} last />
          </View>
        </> : null}
        {section === 'security' ? <>
        <SectionLabel>DEVICE SECURITY</SectionLabel>
        <View style={styles.card}>
          <View style={styles.securityRow}>
            <View style={styles.rowIcon}>
              <MaterialCommunityIcons name="fingerprint" size={24} color={roleTheme.customer.accent} />
            </View>
            <View style={styles.rowCopy}>
              <Text style={styles.rowTitle}>Biometric re-entry</Text>
              <Text style={styles.rowSubtitle}>
                {biometricLock.available ? 'Lock after 2 minutes away from the app.' : 'Requires an enrolled biometric on this device.'}
              </Text>
            </View>
            <Switch
              accessibilityLabel="Biometric re-entry"
              value={biometricLock.enabled}
              disabled={!biometricLock.ready || (!biometricLock.available && !biometricLock.enabled)}
              onValueChange={(value) => void changeBiometricLock(value)}
              trackColor={{ false: '#D7DEE8', true: '#BFD8FF' }}
              thumbColor={biometricLock.enabled ? roleTheme.customer.accent : '#F8FAFC'}
            />
          </View>
        </View>
        {securityMessage ? <Text accessibilityLiveRegion="polite" style={styles.message}>{securityMessage}</Text> : null}

        <View style={[styles.card,{marginTop:10}]}>
          <SettingsRow icon="lock-pattern" title={biometricLock.patternEnabled?'Change Pattern Lock':'Set Pattern Lock'} subtitle={biometricLock.patternEnabled?'Enabled on this device':'Draw a nine-dot unlock pattern'} onPress={()=>{if(!biometricLock.ready)return;if(Platform.OS==='web'){Alert.alert('Pattern lock','Available in the installed app.');return;}setFirstPattern(null);setPatternMessage('');setPatternSetup(true);}} last={!biometricLock.patternEnabled}/>
          {biometricLock.patternEnabled?<SettingsRow icon="lock-open-outline" title="Disable Pattern Lock" onPress={()=>void changePattern(null)} last/>:null}
        </View>
        <Text style={styles.message}>When enabled, app lock activates after 2 minutes away. Pattern setup and recovery require enrolled device authentication.</Text>
        <Text style={styles.message}>Customer accounts use mobile OTP. No account password is required.</Text>
        </> : null}
        {section === 'about' ? <>
        <SectionLabel>APP INFORMATION</SectionLabel>
        <View style={styles.card}>
          <InfoRow label="App" value="INSUREIT" />
          <InfoRow label="Version" value={appVersion} />
          <InfoRow label="Runtime" value={runtimeVersion} />
          <InfoRow label="Updates" value="Automatic on launch" last />
        </View>

        </> : null}
        {section !== 'security' ? <Pressable
          accessibilityRole="button"
          accessibilityLabel="Check for updates"
          disabled={checkingUpdate}
          onPress={() => void checkForUpdate()}
          style={({ pressed }) => [styles.updateCard, pressed && styles.pressed, checkingUpdate && styles.disabled]}
        >
          <View style={styles.updateIcon}>
            <MaterialCommunityIcons name="update" size={24} color={roleTheme.customer.accent} />
          </View>
          <Text style={styles.updateTitle}>{checkingUpdate ? 'Checking for updates…' : 'Check for updates'}</Text>
          <MaterialCommunityIcons name="chevron-right" size={22} color="#9BACBE" />
        </Pressable> : null}
        {updateMessage ? <Text accessibilityLiveRegion="polite" style={styles.message}>{updateMessage}</Text> : null}
      </ScrollView>
      <Modal visible={patternSetup && biometricLock.ready && !biometricLock.locked} transparent animationType="fade" onRequestClose={()=>{if(!patternSaving){setPatternSetup(false);setFirstPattern(null);}}}>
        <View style={styles.modalBackdrop}><View style={[styles.modalCard,{alignItems:'center'}]}>
          <Text style={styles.modalTitle}>{firstPattern?'Confirm your pattern':'Create your pattern'}</Text>
          <CustomerPatternPad disabled={patternSaving} onComplete={handlePattern}/>
          <Text accessibilityLiveRegion="polite" style={styles.message}>{patternSaving?'Verifying device identity…':patternMessage}</Text>
          <Pressable accessibilityRole="button" disabled={patternSaving} onPress={()=>{setPatternSetup(false);setFirstPattern(null);}} style={styles.feedbackOption}><Text style={styles.rowTitle}>Cancel</Text></Pressable>
        </View></View>
      </Modal>
      <Modal visible={feedback && biometricLock.ready && !biometricLock.locked} transparent animationType="fade" onRequestClose={() => { if (!sending) setFeedback(false); }}>
        <View style={styles.modalBackdrop}>
          <View style={styles.feedbackCard}>
            <View style={styles.feedbackHeader}>
              <Text style={styles.feedbackHeading}>How are you liking INSUREIT?</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Close feedback" disabled={sending} onPress={()=>setFeedback(false)} hitSlop={8} style={styles.feedbackClose}>
                <MaterialCommunityIcons name="close" size={24} color="#FFFFFF" />
              </Pressable>
            </View>
            <View style={styles.feedbackBody}>
              {(['negative','positive'] as const).map(value => <Pressable key={value} accessibilityRole="button" accessibilityLabel={value==='positive'?'Love it!':'Needs improvement'} disabled={sending} onPress={()=>void submitFeedback(value)} style={({pressed})=>[styles.feedbackPill,pressed&&styles.pressed,sending&&styles.disabled]}>
                <Text style={styles.feedbackEmoji}>{value==='positive'?'😍':'☹️'}</Text>
                <View style={styles.feedbackSeparator}/>
                <Text style={styles.feedbackPillText}>{value==='positive'?'Love it!':'Needs improvement'}</Text>
              </Pressable>)}
              {sending ? <Text accessibilityLiveRegion="polite" style={styles.feedbackStatus}>Please wait…</Text> : null}
              {feedbackMessage ? <Text accessibilityLiveRegion="polite" style={styles.feedbackStatus}>{feedbackMessage}</Text> : null}
            </View>
            <Pressable accessibilityRole="button" disabled={sending} onPress={()=>void remindLater()} style={({pressed})=>[styles.feedbackFooter,pressed&&styles.pressed,sending&&styles.disabled]}>
              <MaterialCommunityIcons name="bell" size={24} color="#0755B5" />
              <Text style={styles.feedbackFooterText}>Remind me after 7 days</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
      {contextReady ? <UniversalBottomTabs role="customer" pathname="/customer/settings-app-info" bottomInset={insets.bottom} customerContext={selectedContext} /> : null}
    </SafeAreaView>
  );
}

function SettingsRow({icon,title,subtitle,onPress,last=false}:{icon:keyof typeof MaterialCommunityIcons.glyphMap;title:string;subtitle?:string;onPress:()=>void;last?:boolean}) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={[styles.securityRow,!last&&styles.divider]}>
    <View style={styles.rowIcon}><MaterialCommunityIcons name={icon} size={23} color={roleTheme.customer.accent}/></View>
    <View style={styles.rowCopy}><Text style={styles.rowTitle}>{title}</Text>{subtitle?<Text style={styles.rowSubtitle}>{subtitle}</Text>:null}</View>
    <MaterialCommunityIcons name="chevron-right" size={22} color="#9BACBE"/>
  </Pressable>;
}
function SectionLabel({ children }: { children: React.ReactNode }) {
  return <Text style={styles.sectionLabel}>{children}</Text>;
}

function InfoRow({ label, value, last = false }: { label: string; value: string; last?: boolean }) {
  return (
    <View style={[styles.infoRow, !last && styles.divider]}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  modalBackdrop:{flex:1,backgroundColor:'rgba(0,0,0,0.45)',justifyContent:'center',padding:12},
  modalCard:{backgroundColor:'#FFFFFF',borderRadius:20,padding:18,gap:8},
  modalTitle:{fontSize:18,fontWeight:'700',color:palette.navy,textAlign:'center'},
  feedbackOption:{padding:12,borderRadius:12,backgroundColor:'#EEF5FF',alignItems:'center'},
  feedbackCard:{width:'100%',maxWidth:440,alignSelf:'center',backgroundColor:'#FFFFFF',borderRadius:22,overflow:'hidden',elevation:10,shadowColor:'#000000',shadowOpacity:0.18,shadowRadius:16,shadowOffset:{width:0,height:8}},
  feedbackHeader:{backgroundColor:'#0661DF',minHeight:58,paddingLeft:16,paddingRight:10,paddingVertical:12,flexDirection:'row',alignItems:'center',gap:8},
  feedbackHeading:{flex:1,color:'#FFFFFF',fontSize:17,fontWeight:'700',textAlign:'center'},
  feedbackClose:{width:30,height:32,alignItems:'center',justifyContent:'center'},
  feedbackBody:{paddingVertical:20,paddingHorizontal:12,alignItems:'center',gap:12},
  feedbackPill:{width:'86%',minHeight:57,borderRadius:40,borderWidth:1,borderColor:'#C7DCF5',backgroundColor:'#E5F0FC',flexDirection:'row',alignItems:'center',paddingHorizontal:14,gap:12},
  feedbackEmoji:{fontSize:36,lineHeight:44,textAlign:'center'},
  feedbackSeparator:{height:27,width:1.5,backgroundColor:'#9BB4D5'},
  feedbackPillText:{flex:1,fontSize:16,fontWeight:'700',color:'#071D49'},
  feedbackFooter:{backgroundColor:'#ECF6FF',borderTopWidth:1,borderTopColor:'#DFEBF8',minHeight:54,paddingHorizontal:10,paddingVertical:12,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:10},
  feedbackFooterText:{fontSize:15,fontWeight:'600',color:'#12457E'},
  feedbackStatus:{fontSize:12,color:palette.slate,textAlign:'center'},
  safeArea: { flex: 1, backgroundColor: '#F5F7FB' },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 32 },
  header: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: palette.navy, paddingHorizontal: 18, borderBottomWidth: 1, borderBottomColor: '#12305F' },
  backButton: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  headerIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#17345B' },
  headerCopy: { flex: 1, minWidth: 0 },
  eyebrow: { color: '#BDCCE2', fontSize: 10, fontWeight: Platform.OS === 'ios' ? '400' : '900', letterSpacing: 1.4 },
  title: { marginTop: 2, color: '#FFFFFF', fontSize: 20, lineHeight: 25, fontWeight: Platform.OS === 'ios' ? '500' : '900' },
  sectionLabel: { marginTop: 20, marginBottom: 8, color: '#6F7C90', fontSize: 10, fontWeight: Platform.OS === 'ios' ? '500' : '900', letterSpacing: 1.4 },
  card: { overflow: 'hidden', borderRadius: 20, borderWidth: 1, borderColor: '#E0E6EE', backgroundColor: '#FFFFFF' },
  securityRow: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10 },
  rowIcon: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F1EDFF' },
  rowCopy: { flex: 1, minWidth: 0 },
  rowTitle: { color: palette.ink, fontSize: 14, fontWeight: Platform.OS === 'ios' ? '500' : '900' },
  rowSubtitle: { marginTop: 4, color: palette.slate, fontSize: 11.5, lineHeight: 16, fontWeight: Platform.OS === 'ios' ? '500' : '700' },
  infoRow: { minHeight: 61, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16 },
  infoLabel: { color: palette.slate, fontSize: 12, fontWeight: Platform.OS === 'ios' ? '400' : '700' },
  infoValue: { flex: 1, color: palette.ink, textAlign: 'right', fontSize: 12.5, fontWeight: Platform.OS === 'ios' ? '500' : '900' },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E8EDF3' },
  updateCard: { minHeight: 70, marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1, borderColor: '#E0E6EE', backgroundColor: '#FFFFFF' },
  updateIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EEF5FF' },
  updateTitle: { flex: 1, color: palette.ink, fontSize: 14, fontWeight: Platform.OS === 'ios' ? '500' : '900' },
  message: { marginTop: 8, paddingHorizontal: 4, color: palette.slate, fontSize: 11, lineHeight: 16, fontWeight: Platform.OS === 'ios' ? '400' : '700' },
  pressed: { opacity: 0.82 },
  disabled: { opacity: 0.58 },
});
