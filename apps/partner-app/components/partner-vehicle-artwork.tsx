import { useEffect, useState } from 'react';
import { Image, type ImageSourcePropType, type ImageStyle, type StyleProp } from 'react-native';
import { usePartnerSession } from '@/providers/partner-session-provider';
import { supabase } from '@/lib/supabase';

const origin = (process.env.EXPO_PUBLIC_PORTAL_URL || 'https://portal.insureit.in').replace(/\/$/, '');
type Kind = 'customer' | 'policy' | 'claim' | 'selector';
function fallback(type?: string | null): ImageSourcePropType {
  const value = (type ?? '').toLowerCase();
  if (/tractor|jcb|excavator|construction|miscellaneous|misd|cpm/.test(value)) return require('../../mobile-app/assets/vehicles/misd-cpm-jcb.png');
  if (/two.wheeler|motorcycle|bike|scooter|twp/.test(value)) return require('../../mobile-app/assets/vehicles/twp-bike.png');
  if (/bus|passenger carrying|pcv/.test(value)) return require('../../mobile-app/assets/vehicles/pcv-bus.webp');
  if (/truck|goods|gcv|commercial|lorry/.test(value)) return require('../../mobile-app/assets/vehicles/gcv-truck.webp');
  if (/pcp|car|private/.test(value)) return require('../../mobile-app/assets/vehicles/pcp-car.webp');
  return require('../assets/partner/products/motor-insurance.png');
}
export function PartnerVehicleArtwork({ kind, recordId, vehicleId, vehicleType, fit = 'thumb', style }: {
  kind: Kind; recordId: string | null; vehicleId: string | null; vehicleType?: string | null; fit?: 'thumb' | 'hero'; style: StyleProp<ImageStyle>;
}) {
  const { status, context, cacheScopeKey } = usePartnerSession();
  const userId = status === 'ready' ? context?.identity.auth_user_id : undefined;
  const permission = kind === 'customer' ? 'view_customers' : kind === 'policy' ? 'view_policies' : kind === 'selector' && context?.identity.actor_kind === 'employee' ? 'manage_claims' : 'view_claims';
  const level = context?.permissions[permission];
  const allowed = Boolean(userId && level && level !== 'none' && (kind !== 'selector' || context?.identity.actor_kind !== 'employee' || level === 'edit' || level === 'approve'));
  const key = JSON.stringify([cacheScopeKey, userId, kind, recordId, vehicleId, fit]);
  const [credential, setCredential] = useState<{ key: string; token: string } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    setCredential(null);
    setFailed(null);
    if (!allowed || !recordId || !vehicleId || !userId) return;
    const update = (session: { user: { id: string }; access_token: string } | null) => {
      if (active) setCredential(session?.user.id === userId ? { key, token: session.access_token } : null);
    };
    void supabase.auth.getSession().then(({ data, error }) => update(error ? null : data.session)).catch(() => update(null));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => update(session));
    return () => { active = false; data.subscription.unsubscribe(); };
  }, [allowed, key, recordId, vehicleId, userId]);
  const remote = allowed && credential?.key === key && failed !== key ? credential : null;
  const source = remote ? {
    uri: origin + '/api/partner/vehicle-image?kind=' + kind + '&record=' + encodeURIComponent(recordId!) + '&vehicle=' + encodeURIComponent(vehicleId!) + '&fit=' + fit,
    headers: { Authorization: 'Bearer ' + remote.token },
    cache: 'reload' as const,
  } : fallback(vehicleType);
  return <Image key={key + (remote ? ':remote' : ':fallback')} source={source} style={style} resizeMode="contain" accessibilityLabel={remote ? 'Vehicle model illustration' : 'Vehicle category illustration'} onError={() => { if (remote) setFailed(key); }} />;
}
