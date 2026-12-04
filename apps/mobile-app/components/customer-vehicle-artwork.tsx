import { useEffect, useState } from 'react';
import { Image, type ImageSourcePropType, type ImageStyle, type StyleProp } from 'react-native';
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

export function CustomerVehicleArtwork({ vehicle, fallback, style, fitHero = false, onArtworkSize }: { vehicle: VehicleIdentity; fallback?: ImageSourcePropType; style: StyleProp<ImageStyle>; fitHero?: boolean; onArtworkSize?: (size: { width: number; height: number }) => void }) {
  const key = JSON.stringify([vehicle.customer_id, vehicle.id, vehicle.make, vehicle.model, vehicle.year]);
  const [remote, setRemote] = useState<{ key: string; token: string } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    setRemote(null);
    setFailed(null);
    const update = (session: Awaited<ReturnType<typeof getCurrentSession>>) => {
      if (active) setRemote(session?.access_token && vehicle.model ? { key, token: session.access_token } : null);
    };
    void getCurrentSession().then(update).catch(() => {});
    const { data } = supabase.auth.onAuthStateChange((_event, session) => update(session));
    return () => { active = false; data.subscription.unsubscribe(); };
  }, [key, vehicle.model]);
  const useRemote = remote?.key === key && failed !== key;
  const source = useRemote ? {
    uri: PORTAL_ORIGIN + '/api/customer/vehicle-image?account=' + encodeURIComponent(vehicle.customer_id) + '&vehicle=' + encodeURIComponent(vehicle.id) + (fitHero ? '&fit=hero' : ''),
    headers: { Authorization: 'Bearer ' + remote.token },
    cache: 'reload' as const,
  } : fallback ?? customerVehicleFallback(vehicle);
  return <Image key={useRemote ? key + ':remote' : key + ':fallback'} source={source} style={style} resizeMode="contain" onLoad={event => { const { width, height } = event.nativeEvent.source; if (fitHero && Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0) onArtworkSize?.({ width, height }); }} accessibilityLabel={useRemote ? 'Vehicle model illustration' : 'Vehicle category illustration'} onError={() => { if (useRemote) setFailed(key); }} />;
}
