import { MaterialCommunityIcons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import * as Updates from 'expo-updates';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Alert, Image, Modal, Platform, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { getCurrentSession, getCustomerForUser, signOut } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { CustomerHelpSafetyMenu } from '@/components/customer-help-safety-menu';
import { CustomerPatternPad } from '@/components/customer-pattern-pad';
import { CustomerSettingsActionPopup, type CustomerSettingsDialog } from '@/components/customer-settings-action-popup';
import { validPattern } from '@/lib/customer-pattern-security';
import { checkForCustomerUpdate } from '@/lib/customer-updates';
import { palette, roleTheme } from '@/lib/theme';
import { customerProfileRowTypography, customerProfileSectionTypography } from '@/lib/customer-profile-typography';
import { useCustomerBiometricLock } from '@/providers/customer-biometric-lock-provider';

const deviceSecurityArtwork = require('../assets/custom-icons/profile/device-security.png');
const helpSupportArtwork = require('../assets/custom-icons/profile/help-support.png');

export function CustomerProfileSettings({ renderAccountPrivacy }: { renderAccountPrivacy: (openFeedback: () => void) => ReactNode }) {
  const router = useRouter();
  const biometricLock = useCustomerBiometricLock();
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateMessage, setUpdateMessage] = useState('');
  const [securityMessage, setSecurityMessage] = useState('');

  const [patternSetup,setPatternSetup]=useState(false);
  const [firstPattern,setFirstPattern]=useState<string|null>(null);
  const [patternMessage,setPatternMessage]=useState('');
  const [patternSaving,setPatternSaving]=useState(false);
  const [feedback, setFeedback] = useState(false);
  const [actionDialog, setActionDialog] = useState<CustomerSettingsDialog>(null);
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
      setActionDialog('feedback-success');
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
    <>
        {renderAccountPrivacy(() => void openFeedback())}
        <View style={styles.card}>
          <SectionHeader title="Device Security" iconSource={deviceSecurityArtwork} />
          <View style={[styles.securityRow,styles.divider]}>
            <View style={styles.rowIcon}>
              <MaterialCommunityIcons name="fingerprint" size={19} color={roleTheme.customer.accent} />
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
          <SettingsRow icon="lock-pattern" title={biometricLock.patternEnabled?'Change Pattern Lock':'Set Pattern Lock'} subtitle={biometricLock.patternEnabled?'Enabled on this device':'Draw a nine-dot unlock pattern'} onPress={()=>{if(!biometricLock.ready)return;if(Platform.OS==='web'){Alert.alert('Pattern lock','Available in the installed app.');return;}setFirstPattern(null);setPatternMessage('');setPatternSetup(true);}} last={!biometricLock.patternEnabled}/>
          {biometricLock.patternEnabled?<SettingsRow icon="lock-open-outline" title="Disable Pattern Lock" onPress={()=>void changePattern(null)} last/>:null}
        </View>
        {securityMessage ? <Text accessibilityLiveRegion="polite" style={styles.message}>{securityMessage}</Text> : null}
        <View style={styles.card}>
          <SectionHeader title="Help &amp; Support" iconSource={helpSupportArtwork} />
          <CustomerHelpSafetyMenu showCustomerSupport={false} profileTypography embedded />
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Check for updates"
          disabled={checkingUpdate}
          onPress={() => void checkForUpdate()}
          style={({ pressed }) => [styles.updateCard, pressed && styles.pressed, checkingUpdate && styles.disabled]}
        >
          <View style={styles.updateIcon}>
            <MaterialCommunityIcons name="update" size={19} color={roleTheme.customer.accent} />
          </View>
          <Text style={styles.updateTitle}>{checkingUpdate ? 'Checking for updates…' : 'Check for updates'}</Text>
          <MaterialCommunityIcons name="chevron-right" size={19} color="#9BACBE" />
        </Pressable>
        {updateMessage ? <Text accessibilityLiveRegion="polite" style={styles.message}>{updateMessage}</Text> : null}
      <Pressable accessibilityRole="button" onPress={() => setActionDialog('sign-out')} style={styles.signOut}><MaterialCommunityIcons name="logout" size={18} color="#C43838" /><Text style={styles.signOutText}>Sign out securely</Text></Pressable>
      <Modal visible={patternSetup && biometricLock.ready && !biometricLock.locked} transparent animationType="fade" onRequestClose={()=>{if(!patternSaving){setPatternSetup(false);setFirstPattern(null);}}}>
        <View style={styles.modalBackdrop}><View style={[styles.modalCard,{alignItems:'center'}]}>
          <Text style={styles.modalTitle}>{firstPattern?'Confirm your pattern':'Create your pattern'}</Text>
          <CustomerPatternPad disabled={patternSaving} onComplete={handlePattern}/>
          <Text accessibilityLiveRegion="polite" style={styles.message}>{patternSaving?'Verifying device identity…':patternMessage}</Text>
          <Pressable accessibilityRole="button" disabled={patternSaving} onPress={()=>{setPatternSetup(false);setFirstPattern(null);}} style={styles.feedbackOption}><Text style={styles.patternCancelText}>Cancel</Text></Pressable>
        </View></View>
      </Modal>
      <Modal visible={feedback && biometricLock.ready && !biometricLock.locked} transparent animationType="fade" onRequestClose={() => { if (!sending) setFeedback(false); }}>
        <View style={styles.modalBackdrop}>
          <View style={styles.feedbackCard}>
            <Pressable accessibilityRole="button" accessibilityLabel="Close feedback" disabled={sending} onPress={() => setFeedback(false)} hitSlop={10} style={styles.feedbackClose}>
              <MaterialCommunityIcons name="close" size={21} color="#243B5A" />
            </Pressable>
            <View style={styles.feedbackHeader}>
              <View style={styles.feedbackHeroIcon}>
                <MaterialCommunityIcons name="message-text-outline" size={26} color="#1554A1" />
              </View>
              <Text style={styles.feedbackHeading}>How was your experience?</Text>
              <Text style={styles.feedbackSubtitle}>Your feedback helps us improve INSUREIT.</Text>
            </View>
            <View style={styles.feedbackBody}>
              <View style={styles.feedbackChoices}>
                {(['negative', 'positive'] as const).map(value => (
                  <Pressable
                    key={value}
                    accessibilityRole="button"
                    accessibilityLabel={value === 'positive' ? 'Love it!' : 'Needs improvement'}
                    disabled={sending}
                    onPress={() => void submitFeedback(value)}
                    style={({ pressed }) => [styles.feedbackChoice, pressed && styles.pressed, sending && styles.disabled]}
                  >
                    <View style={[styles.feedbackChoiceIcon, value === 'positive' ? styles.feedbackPositiveIcon : styles.feedbackNegativeIcon]}>
                      <MaterialCommunityIcons
                        name={value === 'positive' ? 'heart-outline' : 'emoticon-sad-outline'}
                        size={26}
                        color={value === 'positive' ? '#15966D' : '#C47439'}
                      />
                    </View>
                    <Text style={styles.feedbackChoiceLabel} numberOfLines={2}>{value === 'positive' ? 'Love it!' : 'Needs improvement'}</Text>
                  </Pressable>
                ))}
              </View>
              {sending ? <Text accessibilityLiveRegion="polite" style={styles.feedbackStatus}>Please wait…</Text> : null}
              {feedbackMessage ? <Text accessibilityLiveRegion="polite" style={styles.feedbackStatus}>{feedbackMessage}</Text> : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Remind me after 7 days"
                disabled={sending}
                onPress={() => void remindLater()}
                style={({ pressed }) => [styles.feedbackFooter, pressed && styles.pressed, sending && styles.disabled]}
              >
                <MaterialCommunityIcons name="bell-outline" size={17} color="#617086" />
                <Text style={styles.feedbackFooterText}>Remind me after 7 days</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
      <CustomerSettingsActionPopup
        dialog={actionDialog}
        onClose={() => setActionDialog(null)}
        onConfirmSignOut={() => { setActionDialog(null); void signOut(router); }}
      />
    </>
  );
}

function SettingsRow({icon,title,subtitle,onPress,last=false}:{icon:keyof typeof MaterialCommunityIcons.glyphMap;title:string;subtitle?:string;onPress:()=>void;last?:boolean}) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={[styles.securityRow,!last&&styles.divider]}>
    <View style={styles.rowIcon}><MaterialCommunityIcons name={icon} size={19} color={roleTheme.customer.accent}/></View>
    <View style={styles.rowCopy}><Text style={styles.rowTitle}>{title}</Text>{subtitle?<Text style={styles.rowSubtitle}>{subtitle}</Text>:null}</View>
    <MaterialCommunityIcons name="chevron-right" size={19} color="#9BACBE"/>
  </Pressable>;
}
function SectionHeader({ title, iconSource }: { title: string; iconSource: number }) {
  return <View style={styles.sectionHeader}><View style={styles.sectionIcon}><Image source={iconSource} style={styles.cardHeaderArtwork} resizeMode="contain" /></View><Text style={styles.sectionTitle}>{title}</Text></View>;
}

const styles = StyleSheet.create({
  signOut: { minHeight: 46, borderRadius: 14, borderWidth: 1, borderColor: '#F2C6C6', backgroundColor: '#FFF7F7', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, marginTop: 12, marginBottom: 8 }, signOutText: { ...customerProfileRowTypography, color: '#C43838' },


  modalBackdrop:{flex:1,backgroundColor:'rgba(0,0,0,0.45)',justifyContent:'center',padding:12},
  modalCard:{backgroundColor:'#FFFFFF',borderRadius:20,padding:18,gap:8},
  modalTitle:{fontSize:18,fontWeight:'700',color:palette.navy,textAlign:'center'},
  feedbackOption:{padding:12,borderRadius:12,backgroundColor:'#EEF5FF',alignItems:'center'},
  feedbackCard:{width:'100%',maxWidth:360,alignSelf:'center',backgroundColor:'#FFFFFF',borderRadius:24,paddingHorizontal:18,paddingTop:20,paddingBottom:14,elevation:10,shadowColor:'#071D49',shadowOpacity:0.18,shadowRadius:18,shadowOffset:{width:0,height:10}},
  feedbackClose:{position:'absolute',top:12,right:12,width:34,height:34,alignItems:'center',justifyContent:'center',zIndex:1},
  feedbackHeader:{alignItems:'center',paddingHorizontal:18,paddingTop:2,paddingBottom:15},
  feedbackHeroIcon:{width:54,height:54,borderRadius:27,alignItems:'center',justifyContent:'center',backgroundColor:'#E9F1FF',marginBottom:10},
  feedbackHeading:{color:'#081D49',fontSize:18,lineHeight:23,fontWeight:Platform.OS==='ios'?'600':'900',textAlign:'center'},
  feedbackSubtitle:{color:'#667085',fontSize:12,lineHeight:17,fontWeight:Platform.OS==='ios'?'400':'600',textAlign:'center',marginTop:5},
  feedbackBody:{gap:8},
  feedbackChoices:{flexDirection:'row',gap:10},
  feedbackChoice:{flex:1,minWidth:0,minHeight:104,borderRadius:17,borderWidth:1,borderColor:'#DCE5F0',backgroundColor:'#FAFCFF',alignItems:'center',justifyContent:'center',paddingHorizontal:8,paddingVertical:12,gap:8},
  feedbackChoiceIcon:{width:40,height:40,borderRadius:20,alignItems:'center',justifyContent:'center'},
  feedbackNegativeIcon:{backgroundColor:'#FFF3E7'},
  feedbackPositiveIcon:{backgroundColor:'#EAF8F1'},
  feedbackChoiceLabel:{color:'#10294F',fontSize:12,lineHeight:16,fontWeight:Platform.OS==='ios'?'500':'800',textAlign:'center'},
  feedbackFooter:{minHeight:38,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7,marginTop:4},
  feedbackFooterText:{fontSize:12,fontWeight:Platform.OS==='ios'?'400':'700',color:'#617086'},
  feedbackStatus:{fontSize:12,color:palette.slate,textAlign:'center'},
  sectionHeader: { minHeight: 48, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 9, borderBottomWidth: 1, borderBottomColor: '#E8EEF5' },
  sectionIcon: { width: 32, height: 32, borderRadius: 10, backgroundColor: '#F5F8FC', alignItems: 'center', justifyContent: 'center' },
  cardHeaderArtwork: { width: 27, height: 27 },
  sectionTitle: { ...customerProfileSectionTypography },
  card: { borderRadius: 17, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DCE8F4', marginTop: 10, overflow: 'hidden', shadowColor: palette.ink, shadowOpacity: .035, shadowRadius: 8, elevation: 1 },
  securityRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 12, paddingVertical: 7 },
  rowIcon: { width: 27, alignItems: 'center' },
  rowCopy: { flex: 1, minWidth: 0 },
  rowTitle: { ...customerProfileRowTypography },
  patternCancelText: { color: palette.ink, fontSize: 14, fontWeight: Platform.OS === 'ios' ? '500' : '900' },
  rowSubtitle: { marginTop: 4, color: palette.slate, fontSize: 11.5, lineHeight: 16, fontWeight: Platform.OS === 'ios' ? '500' : '700' },
  divider: { borderBottomWidth: 1, borderBottomColor: '#EEF2F6' },
  updateCard: { minHeight: 48, marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 12, borderRadius: 17, borderWidth: 1, borderColor: '#DCE8F4', backgroundColor: '#FFFFFF' },
  updateIcon: { width: 27, alignItems: 'center' },
  updateTitle: { flex: 1, ...customerProfileRowTypography },
  message: { marginTop: 8, paddingHorizontal: 4, color: palette.slate, fontSize: 11, lineHeight: 16, fontWeight: Platform.OS === 'ios' ? '400' : '700' },
  pressed: { opacity: 0.82 },
  disabled: { opacity: 0.58 },
});
