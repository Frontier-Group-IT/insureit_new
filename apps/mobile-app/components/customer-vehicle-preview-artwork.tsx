import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, type ImageStyle, type StyleProp, View } from 'react-native';
import { getCurrentSession } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { customerVehicleFallback } from '@/components/customer-vehicle-artwork';

const PORTAL_ORIGIN = (process.env.EXPO_PUBLIC_PORTAL_URL || 'https://portal.insureit.in').replace(/\/$/, '');
const defaultVehicle = require('../assets/vehicles/pcp-car.webp');
type PreviewProps = { account: string; make: string; model: string; year: string; vehicleType: string; style: StyleProp<ImageStyle>; enabled?: boolean; modelOnly?: boolean; loading?: boolean; frameHeights?: { compact: number; model: number } };

export function CustomerVehiclePreviewArtwork(props: PreviewProps) {
  const key = JSON.stringify([props.account, props.make.trim(), props.model.trim(), props.year, props.vehicleType, props.enabled !== false, props.modelOnly === true, props.loading === true]);
  return <PreviewRequest key={key} {...props} />;
}

function PreviewRequest({ account, make, model, year, vehicleType, style, enabled = true, modelOnly = false, loading = false, frameHeights }: PreviewProps) {
  const [token, setToken] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [waiting, setWaiting] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const latestToken = useRef<string | null>(null);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeAttempt = useRef(0);
  const ready = Boolean(enabled && account && make.trim() && model.trim() && make.length <= 120 && model.length <= 180 && (!year || /^\d{4}$/.test(year)));
  useEffect(() => {
    if (!ready) return;
    let active = true;
    let authEventSeen = false;
    const update = (session: Awaited<ReturnType<typeof getCurrentSession>>) => {
      if (!active) return;
      const next = session?.access_token ?? null;
      if (next === latestToken.current) return;
      latestToken.current = next;
      if (retryTimer.current !== null) { clearTimeout(retryTimer.current); retryTimer.current = null; }
      activeAttempt.current = 0;
      setToken(next);
      setAttempt(0);
      setWaiting(false);
      setLoaded(false);
    };
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      authEventSeen = true;
      update(session);
    });
    const timer = setTimeout(() => {
      void getCurrentSession().then(session => { if (!authEventSeen) update(session); }).catch(() => {});
    }, 400);
    return () => {
      active = false;
      clearTimeout(timer);
      data.subscription.unsubscribe();
      if (retryTimer.current !== null) { clearTimeout(retryTimer.current); retryTimer.current = null; }
      latestToken.current = null;
    };
  }, [ready]);
  const fallback = enabled && vehicleType ? customerVehicleFallback({ id: '', customer_id: account, vehicle_type: vehicleType }) : defaultVehicle;
  const params = 'account=' + encodeURIComponent(account) + '&make=' + encodeURIComponent(make.trim()) + '&model=' + encodeURIComponent(model.trim()) + '&year=' + encodeURIComponent(year) + '&type=' + encodeURIComponent(vehicleType);
  const useRemote = Boolean(ready && token && attempt <= 2 && !waiting);
  const fail = () => {
    if (!useRemote || latestToken.current !== token || activeAttempt.current !== attempt || retryTimer.current !== null) return;
    setLoaded(false);
    if (attempt >= 2) { activeAttempt.current = 3; setAttempt(3); return; }
    setWaiting(true);
    retryTimer.current = setTimeout(() => {
      retryTimer.current = null;
      activeAttempt.current = attempt + 1;
      setAttempt(attempt + 1);
      setWaiting(false);
    }, attempt === 0 ? 500 : 1500);
  };
  const showFallback = !modelOnly && (!loaded || !useRemote);
  const showLoading = modelOnly && !loaded && (loading || (ready && attempt <= 2 && (Boolean(token) || waiting)));
  const content = <>
    {showFallback ? <Image source={fallback} resizeMode="contain" style={style} accessibilityLabel="Vehicle category illustration" /> : null}
    {showLoading ? <View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator size="small" color="#0A43A3" /></View> : null}
    {useRemote ? <Image key={attempt} source={{ uri: PORTAL_ORIGIN + '/api/customer/vehicle-image-preview?' + params + (attempt ? '&retry=' + attempt : ''), headers: { Authorization: 'Bearer ' + token }, cache: 'default' }} style={[style, { position: 'absolute', top: 0, left: 0, opacity: loaded ? 1 : 0 }]} resizeMode="contain" accessibilityLabel="Vehicle model illustration" accessible={loaded} onLoad={() => { if (latestToken.current === token && activeAttempt.current === attempt && retryTimer.current === null) setLoaded(true); }} onError={fail} /> : null}
  </>;
  // The keyed request owns its loaded state: stale identities, retries and auth changes stay compact.
  // Only the Add Vehicle screen opts into this frame; other callers keep their existing layout.
  if (!frameHeights) return content;
  const frameHeight = loaded && useRemote ? frameHeights.model : frameHeights.compact;
  return <View style={{ width: '100%', height: frameHeight, alignItems: 'center', justifyContent: 'center' }}>{content}</View>;
}
