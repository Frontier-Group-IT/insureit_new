import { MaterialCommunityIcons } from '@expo/vector-icons';
import { usePathname } from 'expo-router';
import { AppState, type AppStateStatus, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { createContext, type PropsWithChildren, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import {
  authenticateCustomerLocally,
  getCustomerBiometricCapability,
  getCustomerBiometricLockEnabled,
  setCustomerBiometricLockEnabled,
} from '@/lib/customer-native-security';
import { CustomerPatternPad } from '@/components/customer-pattern-pad';
import { getPatternRecord, savePattern, clearPattern, verifyPattern } from '@/lib/customer-pattern-security';
import { palette, roleTheme } from '@/lib/theme';

const REENTRY_AFTER_MS = 2 * 60 * 1000;

type CustomerBiometricLockValue = {
  enabled: boolean;
  patternEnabled: boolean;
  configurePattern: (pattern: string | null) => Promise<{ok:boolean;reason?:string}>;
  available: boolean;
  locked: boolean;
  ready: boolean;
  setEnabled: (enabled: boolean) => Promise<{ ok: boolean; reason?: string }>;
  unlock: () => Promise<boolean>;
};

const CustomerBiometricLockContext = createContext<CustomerBiometricLockValue | null>(null);

export function CustomerBiometricLockProvider({ children }: PropsWithChildren) {
  const pathname = usePathname();
  const customerRoute = pathname.startsWith('/customer');
  const [enabled, setEnabledState] = useState(false);
  const [patternEnabled, setPatternEnabled] = useState(false);
  const [patternMessage, setPatternMessage] = useState('');
  const [storageError, setStorageError] = useState(false);
  const patternBusy = useRef(false);
  const [available, setAvailable] = useState(false);
  const [locked, setLocked] = useState(false);
  const [ready, setReady] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const backgroundedAt = useRef<number | null>(null);
  const appState = useRef<AppStateStatus>(AppState.currentState);
  const promptedForCustomerSession = useRef(false);

  useEffect(() => {
    let active = true;
    if (Platform.OS === 'web') {
      setReady(true);
      return () => { active = false; };
    }

    void Promise.all([getCustomerBiometricLockEnabled(), getCustomerBiometricCapability(), getPatternRecord()]).then(([stored, capability, pattern]) => {
      if (!active) return;
      setEnabledState(stored);
      setPatternEnabled(Boolean(pattern));
      setAvailable(capability.available);
      if (stored || pattern) setLocked(true);
      setReady(true);
    }).catch(() => { if(active){setStorageError(true);setLocked(true);setReady(true);} });

    return () => { active = false; };
  }, []);

  const unlock = useCallback(async () => {
    if (!ready) return false;
    if ((!enabled && !patternEnabled && !storageError) || Platform.OS === 'web') {
      setLocked(false);
      return true;
    }
    if (unlocking) return false;

    setUnlocking(true);
    try {
      const result = await authenticateCustomerLocally();
      if (result.success) {
        setLocked(false);
        return true;
      }
      return false;
    } finally {
      setUnlocking(false);
    }
  }, [enabled, patternEnabled, storageError, unlocking, ready]);

  const setEnabled = useCallback(async (next: boolean) => {
    if (Platform.OS === 'web') return { ok: false, reason: 'Biometric re-entry is available in the installed mobile app.' };

    if (!next) {
      const verified = await authenticateCustomerLocally('Disable biometric re-entry');
      if (!verified.success) return {ok:false,reason:'Device verification is required.'};
      await setCustomerBiometricLockEnabled(false);
      setEnabledState(false);
      setLocked(false);
      promptedForCustomerSession.current = true;
      return { ok: true };
    }

    const capability = await getCustomerBiometricCapability();
    setAvailable(capability.available);
    if (!capability.available) return { ok: false, reason: 'No enrolled biometric or secure device credential is available.' };

    const result = await authenticateCustomerLocally('Enable biometric re-entry');
    if (!result.success) return { ok: false, reason: 'Biometric re-entry was not enabled.' };

    await setCustomerBiometricLockEnabled(true);
    setEnabledState(true);
    setLocked(false);
    promptedForCustomerSession.current = true;
    return { ok: true };
  }, []);

  const configurePattern = useCallback(async (pattern:string|null) => {
    if (Platform.OS === 'web') return {ok:false,reason:'Available only in the installed app.'};
    if(patternBusy.current)return {ok:false,reason:'Another security action is in progress.'};
    patternBusy.current=true;
    try {
      const auth=await authenticateCustomerLocally(pattern?'Set or change app pattern':'Disable app pattern');
      if(!auth.success)return {ok:false,reason:'Verify your device identity to change the app lock.'};
      if(pattern)await savePattern(pattern);else await clearPattern();
      setPatternEnabled(Boolean(pattern));setStorageError(false);setPatternMessage('');
      promptedForCustomerSession.current=true;
      return {ok:true};
    }catch{return {ok:false,reason:'Unable to save app security settings.'};}
    finally{patternBusy.current=false;}
  },[]);
  const unlockPattern=useCallback(async(pattern:string)=>{
    if(patternBusy.current||unlocking)return;
    patternBusy.current=true;
    try{const result=await verifyPattern(pattern);setPatternMessage(result.message);if(result.ok)setLocked(false);}
    catch{setPatternMessage('Pattern verification unavailable. Use device authentication.');}
    finally{patternBusy.current=false;}
  },[unlocking]);

  useEffect(() => {
    if (!customerRoute) {
      setLocked(false);
      promptedForCustomerSession.current = false;
      return;
    }
    if (!ready || (!enabled && !patternEnabled && !storageError) || Platform.OS === 'web' || promptedForCustomerSession.current) return;

    promptedForCustomerSession.current = true;
    setLocked(true);
    if (enabled && !patternEnabled) void unlock();
  }, [customerRoute, enabled, patternEnabled, storageError, ready, unlock]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      const previous = appState.current;
      appState.current = nextState;

      if (nextState === 'background' || nextState === 'inactive') {
        if (previous === 'active') backgroundedAt.current = Date.now();
        return;
      }

      if (nextState === 'active' && (enabled || patternEnabled || storageError) && customerRoute && backgroundedAt.current) {
        const elapsed = Date.now() - backgroundedAt.current;
        backgroundedAt.current = null;
        if (elapsed >= REENTRY_AFTER_MS) {
          setLocked(true);
          if (enabled && !patternEnabled) void unlock();
        }
      }
    });

    return () => subscription.remove();
  }, [customerRoute, enabled, patternEnabled, storageError, unlock]);

  const value = useMemo(() => ({ enabled, patternEnabled, configurePattern, available, locked, ready, setEnabled, unlock }), [enabled, patternEnabled, configurePattern, available, locked, ready, setEnabled, unlock]);

  const showLock = customerRoute && Platform.OS !== 'web' && (!ready || locked || ((enabled || patternEnabled || storageError) && !promptedForCustomerSession.current));
  return (
    <CustomerBiometricLockContext.Provider value={value}>
      <View style={{flex:1}} importantForAccessibility={showLock ? 'no-hide-descendants' : 'auto'} accessibilityElementsHidden={customerRoute && (!ready || locked)}>{children}</View>
      {showLock ? (
        <Modal visible animationType="none" presentationStyle="fullScreen" onRequestClose={()=>{}}>
        <View accessibilityViewIsModal style={[styles.overlay,{flex:1}]}>
          <View style={styles.lockCard}>
            <View style={styles.iconWrap}>
              <MaterialCommunityIcons name="fingerprint" size={30} color={roleTheme.customer.accent} />
            </View>
            <Text style={styles.title}>INSUREIT is locked</Text>
            <Text style={styles.copy}>{!ready ? 'Checking device security…' : 'Confirm it is you to continue to your account.'}</Text>
            {ready && patternEnabled ? <CustomerPatternPad disabled={!ready || unlocking} onComplete={pattern=>void unlockPattern(pattern)} /> : null}
            {patternMessage ? <Text accessibilityLiveRegion="polite" style={styles.copy}>{patternMessage}</Text> : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Unlock INSUREIT"
              disabled={!ready || unlocking}
              onPress={() => void unlock()}
              style={[styles.primary, unlocking && styles.disabled]}
            >
              <Text style={styles.primaryText}>{unlocking ? 'Confirming…' : patternEnabled ? 'Forgot pattern? Use device authentication' : 'Unlock'}</Text>
            </Pressable>
          </View>
        </View>
        </Modal>
      ) : null}
    </CustomerBiometricLockContext.Provider>
  );
}

export function useCustomerBiometricLock() {
  const value = useContext(CustomerBiometricLockContext);
  if (!value) throw new Error('useCustomerBiometricLock must be used inside CustomerBiometricLockProvider.');
  return value;
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 30000,
    elevation: 30000,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    backgroundColor: '#F4F8FC',
  },
  lockCard: {
    width: '100%',
    maxWidth: 420,
    alignItems: 'center',
    padding: 12,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#DCE8F4',
    backgroundColor: '#FFFFFF',
  },
  iconWrap: { width: 58, height: 58, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EEF5FF' },
  title: { marginTop: 14, color: palette.ink, textAlign: 'center', fontSize: 19, fontWeight: '900' },
  copy: { marginTop: 6, color: palette.slate, textAlign: 'center', fontSize: 12, lineHeight: 18, fontWeight: '700' },
  primary: { width: '100%', minHeight: 48, marginTop: 18, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: roleTheme.customer.accent },
  primaryText: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  disabled: { opacity: 0.6 },
});
