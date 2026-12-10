import { Ionicons } from '@expo/vector-icons';
import { AppState, type AppStateStatus, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { createContext, type PropsWithChildren, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { partnerSuccessHaptic, partnerWarningHaptic } from '@/lib/partner-haptics';
import {
  authenticatePartnerLocally,
  getPartnerBiometricCapability,
  getPartnerBiometricLockEnabled,
  setPartnerBiometricLockEnabled,
} from '@/lib/partner-native-security';
import { PartnerPatternPad } from '@/components/partner-pattern-pad';
import { getPatternRecord, savePattern, clearPattern, verifyPattern } from '@/lib/partner-pattern-security';
import { partnerTheme } from '@/lib/theme';
import { usePartnerSession } from '@/providers/partner-session-provider';

const REENTRY_AFTER_MS = 2 * 60 * 1000;

type PartnerBiometricLockValue = {
  enabled: boolean;
  patternEnabled: boolean;
  configurePattern: (pattern: string | null) => Promise<{ok:boolean;reason?:string}>;
  available: boolean;
  locked: boolean;
  ready: boolean;
  setEnabled: (enabled: boolean) => Promise<{ ok: boolean; reason?: string }>;
  unlock: () => Promise<boolean>;
};

const PartnerBiometricLockContext = createContext<PartnerBiometricLockValue | null>(null);

export function PartnerBiometricLockProvider({ children, startupIntroPending = false }: PropsWithChildren<{ startupIntroPending?: boolean }>) {
  const session = usePartnerSession();
  const [enabled, setEnabledState] = useState(false);
  const [patternEnabled,setPatternEnabled]=useState(false);
  const [storageError,setStorageError]=useState(false);
  const [patternMessage,setPatternMessage]=useState('');
  const busy=useRef(false);
  const [available, setAvailable] = useState(false);
  const [locked, setLocked] = useState(false);
  const [ready, setReady] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const backgroundedAt = useRef<number | null>(null);
  const appState = useRef<AppStateStatus>(AppState.currentState);
  const promptedForReadySession = useRef(false);

  useEffect(() => {
    let active = true;
    if (Platform.OS === 'web') {
      setReady(true);
      return () => { active = false; };
    }

    void Promise.all([getPartnerBiometricLockEnabled(), getPartnerBiometricCapability(),getPatternRecord()]).then(([stored, capability, pattern]) => {
      if (!active) return;
      setEnabledState(stored);
      setPatternEnabled(Boolean(pattern));
      if(stored||pattern)setLocked(true);
      setAvailable(capability.available);
      setReady(true);
    }).catch(()=>{if(active){setStorageError(true);setLocked(true);setReady(true);}});

    return () => { active = false; };
  }, []);

  const unlock = useCallback(async () => {
    if (!ready) return false;
    if ((!enabled && !patternEnabled && !storageError) || Platform.OS === 'web') {
      setLocked(false);
      return true;
    }
    if (busy.current) return false;
    busy.current=true;
    setUnlocking(true);
    try {
      const result = await authenticatePartnerLocally();
      if (result.success) {
        setLocked(false);
        void partnerSuccessHaptic();
        return true;
      }
      void partnerWarningHaptic();
      return false;
    } finally {
      busy.current=false;
      setUnlocking(false);
    }
  }, [enabled, patternEnabled, storageError, ready]);

  const setEnabled = useCallback(async (next:boolean) => {
    if(Platform.OS==='web')return {ok:false,reason:'Biometric lock is available in the installed mobile app.'};
    if(busy.current)return {ok:false,reason:'Another security action is in progress.'};
    busy.current=true;
    try{
      const capability=await getPartnerBiometricCapability();
      setAvailable(capability.available);
      if(!capability.available)return {ok:false,reason:'Enrolled device authentication is required.'};
      const result=await authenticatePartnerLocally(next?'Enable biometric lock':'Disable biometric lock');
      if(!result.success)return {ok:false,reason:'Device verification was not completed.'};
      await setPartnerBiometricLockEnabled(next);setEnabledState(next);
      promptedForReadySession.current=true;
      void partnerSuccessHaptic();
      return {ok:true};
    }catch{return {ok:false,reason:'Could not change biometric settings.'};}
    finally{busy.current=false;}
  },[]);
  const configurePattern=useCallback(async(pattern:string|null)=>{
    if(Platform.OS==='web')return {ok:false,reason:'Pattern lock is available in the installed mobile app.'};
    if(busy.current)return {ok:false,reason:'Another security action is in progress.'};
    busy.current=true;
    try{
      const result=await authenticatePartnerLocally(pattern?'Set or change app pattern':'Disable app pattern');
      if(!result.success)return {ok:false,reason:'Verify your device identity to change the app lock.'};
      if(pattern)await savePattern(pattern);else await clearPattern();
      setPatternEnabled(Boolean(pattern));setStorageError(false);setPatternMessage('');
      promptedForReadySession.current=true;
      return {ok:true};
    }catch{return {ok:false,reason:'Unable to save pattern settings.'};}
    finally{busy.current=false;}
  },[]);
  const unlockPattern=useCallback(async(pattern:string)=>{
    if(busy.current)return;
    busy.current=true;
    try{
      const result=await verifyPattern(pattern);
      setPatternMessage(result.message);
      if(result.ok){setLocked(false);void partnerSuccessHaptic();}
      else void partnerWarningHaptic();
    }catch{setPatternMessage('Pattern unavailable. Use device authentication.');}
    finally{busy.current=false;}
  },[]);

  useEffect(() => {
    if (!ready || startupIntroPending || (!enabled && !patternEnabled && !storageError) || session.status !== 'ready' || Platform.OS === 'web') {
      if (session.status !== 'ready') {promptedForReadySession.current = false;setLocked(false);}
      return;
    }
    if (promptedForReadySession.current) return;
    promptedForReadySession.current = true;
    setLocked(true);
    if (enabled && !patternEnabled) void unlock();
  }, [ready, startupIntroPending, enabled, patternEnabled, storageError, session.status, unlock]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      const previous = appState.current;
      appState.current = nextState;

      if (nextState === 'background' || nextState === 'inactive') {
        if (previous === 'active') backgroundedAt.current = Date.now();
        return;
      }

      if (nextState === 'active' && (enabled || patternEnabled || storageError) && session.status === 'ready' && backgroundedAt.current) {
        const elapsed = Date.now() - backgroundedAt.current;
        backgroundedAt.current = null;
        if (elapsed >= REENTRY_AFTER_MS) {
          setLocked(true);
          if (enabled && !patternEnabled) void unlock();
        }
      }
    });
    return () => subscription.remove();
  }, [enabled, patternEnabled, storageError, session.status, unlock]);

  const value = useMemo(() => ({ enabled, patternEnabled, configurePattern, available, locked, ready, setEnabled, unlock }), [enabled, patternEnabled, configurePattern, available, locked, ready, setEnabled, unlock]);

  // While the intro owns the screen, suppress only lock presentation, never the security gate.
  const lockRequired = Platform.OS !== 'web' && session.status === 'ready'
    && (!ready || locked || ((enabled || patternEnabled || storageError) && !promptedForReadySession.current));
  const showLock = lockRequired && !startupIntroPending;
  return (
    <PartnerBiometricLockContext.Provider value={value}>
      <View style={{flex:1}} importantForAccessibility={lockRequired?'no-hide-descendants':'auto'} accessibilityElementsHidden={lockRequired}>{children}</View>
      {showLock ? (
        <Modal visible animationType="none" presentationStyle="fullScreen" onRequestClose={()=>{}}>
        <View accessibilityViewIsModal style={styles.overlay}>
          <View style={styles.lockCard}>
            <View style={styles.iconWrap}>
              <Ionicons name="finger-print-outline" size={28} color={partnerTheme.colors.brand} />
            </View>
            <Text style={styles.title}>INSUREIT Partner is locked</Text>
            <Text style={styles.copy}>{ready?'Confirm it is you to return to your Partner workspace.':'Checking device security…'}</Text>
            {ready&&patternEnabled?<PartnerPatternPad disabled={!ready||unlocking} onComplete={pattern=>void unlockPattern(pattern)}/>:null}
            {patternMessage?<Text accessibilityLiveRegion="polite" style={styles.copy}>{patternMessage}</Text>:null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Unlock INSUREIT Partner"
              disabled={unlocking}
              onPress={() => void unlock()}
              style={({ pressed }) => [styles.primary, pressed && styles.pressed, unlocking && styles.disabled]}
            >
              <Text style={styles.primaryText}>{unlocking ? 'Confirming…' : patternEnabled?'Forgot pattern? Use device authentication':'Unlock'}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => void session.signOut()} style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}>
              <Text style={styles.secondaryText}>Sign out</Text>
            </Pressable>
          </View>
        </View>
        </Modal>
      ) : null}
    </PartnerBiometricLockContext.Provider>
  );
}

export function usePartnerBiometricLock() {
  const value = useContext(PartnerBiometricLockContext);
  if (!value) throw new Error('usePartnerBiometricLock must be used inside PartnerBiometricLockProvider.');
  return value;
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 9999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    backgroundColor: partnerTheme.colors.canvas,
  },
  lockCard: { width: '100%', maxWidth: 420, alignItems: 'center', padding: 12, borderRadius: partnerTheme.radius.xl, borderWidth: 1, borderColor: partnerTheme.colors.line, backgroundColor: partnerTheme.colors.surface },
  iconWrap: { width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: partnerTheme.colors.brandSoft },
  title: { marginTop: 14, color: partnerTheme.colors.ink, textAlign: 'center', ...partnerTheme.typography.sectionTitle },
  copy: { marginTop: 6, color: partnerTheme.colors.inkMuted, textAlign: 'center', ...partnerTheme.typography.body },
  primary: { width: '100%', minHeight: partnerTheme.control.minTouchTarget, marginTop: 18, alignItems: 'center', justifyContent: 'center', borderRadius: partnerTheme.radius.lg, backgroundColor: partnerTheme.colors.brand },
  primaryText: { color: '#FFFFFF', ...partnerTheme.typography.bodyStrong },
  secondary: { minHeight: partnerTheme.control.minTouchTarget, marginTop: 6, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { color: partnerTheme.colors.brand, ...partnerTheme.typography.bodyStrong },
  pressed: { opacity: 0.82 },
  disabled: { opacity: 0.6 },
});
