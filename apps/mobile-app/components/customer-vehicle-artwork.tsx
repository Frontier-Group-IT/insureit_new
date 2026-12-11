import { useEffect, useRef, useState } from 'react';
import { Image, type ImageSourcePropType, type ImageStyle, type StyleProp, View } from 'react-native';
import { getCurrentSession } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

const PORTAL_ORIGIN = (process.env.EXPO_PUBLIC_PORTAL_URL || 'https://portal.insureit.in').replace(/\/$/, '');
type VehicleIdentity = { id: string; customer_id: string; make?: string | null; model?: string | null; year?: number | null; vehicle_type?: string | null };

export function customerVehicleFallback(vehicle: VehicleIdentity): ImageSourcePropType {
  const type = (vehicle.vehicle_type ?? '').toLowerCase();
  if (/tractor|jcb|excavator|construction|miscellaneous|cpm/.test(type)) return require('../assets/vehicles/misd-cpm-jcb.png');
  if (/two.wheeler|motorcycle|bike|scooter|twp/.test(type)) return require('../assets/vehicles/twp-bike.png');
  if (/bus|passenger carrying|pcv/.test(type)) return require('../assets/vehicles/pcv-bus.webp');
  if (/truck|goods|gcv|commercial|lorry/.test(type)) return require('../assets/vehicles/gcv-truck.webp');
  return require('../assets/vehicles/pcp-car.webp');
}

export function CustomerVehicleArtwork({ vehicle, fallback, style, fitHero = false, frameHeights }: { vehicle: VehicleIdentity; fallback?: ImageSourcePropType; style: StyleProp<ImageStyle>; fitHero?: boolean; frameHeights?: { compact: number; model: number } }) {
  const key = JSON.stringify([vehicle.customer_id, vehicle.id, vehicle.make, vehicle.model, vehicle.year, fitHero]);
  return <VehicleArtworkRequest key={key} vehicle={vehicle} fallback={fallback} style={style} fitHero={fitHero} frameHeights={frameHeights} />;
}

function VehicleArtworkRequest({ vehicle, fallback, style, fitHero, frameHeights }: { vehicle: VehicleIdentity; fallback?: ImageSourcePropType; style: StyleProp<ImageStyle>; fitHero: boolean; frameHeights?: { compact: number; model: number } }) {
  const [token, setToken] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [waiting, setWaiting] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestToken = useRef<string | null>(null);
  useEffect(() => {
    let active = true;
    let authEventSeen = false;
    const update = (session: Awaited<ReturnType<typeof getCurrentSession>>) => {
      if (!active) return;
      const next = session?.access_token ?? null;
      if (next === latestToken.current) return;
      latestToken.current = next;
      if (timer.current !== null) { clearTimeout(timer.current); timer.current = null; }
      setToken(next);
      setAttempt(0);
      setWaiting(false);
      setLoaded(false);
    };
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      authEventSeen = true;
      update(session);
    });
    void getCurrentSession().then(session => { if (!authEventSeen) update(session); }).catch(() => {});
    return () => {
      active = false;
      data.subscription.unsubscribe();
      if (timer.current !== null) { clearTimeout(timer.current); timer.current = null; }
    };
  }, []);
  const useRemote = Boolean(token && vehicle.model && attempt <= 2 && !waiting);
  const source = {
    uri: PORTAL_ORIGIN + '/api/customer/vehicle-image?account=' + encodeURIComponent(vehicle.customer_id) + '&vehicle=' + encodeURIComponent(vehicle.id) + (fitHero ? '&fit=hero' : '&fit=thumb') + (attempt ? '&retry=' + attempt : ''),
    headers: { Authorization: 'Bearer ' + (token ?? '') },
    cache: 'default' as const,
  };
  const fail = () => {
    if (!useRemote || latestToken.current !== token || timer.current !== null) return;
    setLoaded(false);
    if (attempt >= 2) { setAttempt(3); return; }
    setWaiting(true);
    timer.current = setTimeout(() => {
      timer.current = null;
      setAttempt(value => value + 1);
      setWaiting(false);
    }, attempt === 0 ? 500 : 1500);
  };
  const artwork = <Image key={useRemote ? 'remote:' + attempt : 'fallback'} source={useRemote ? source : fallback ?? customerVehicleFallback(vehicle)} style={style} resizeMode="contain" accessibilityLabel={useRemote && loaded ? 'Vehicle model illustration' : 'Vehicle category illustration'} onLoad={() => { if (useRemote && latestToken.current === token) setLoaded(true); }} onError={fail} />;
  // Opt-in frame follows the keyed request's current remote image success, not selection alone.
  if (!frameHeights) return artwork;
  const frameHeight = loaded && useRemote ? frameHeights.model : frameHeights.compact;
  return <View style={{ width: '100%', height: frameHeight, alignItems: 'center', justifyContent: 'center' }}>{artwork}</View>;
}
