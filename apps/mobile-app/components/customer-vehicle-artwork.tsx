import { useEffect, useRef, useState } from 'react';
import { Image, type ImageSourcePropType, type ImageStyle, type StyleProp, type ViewStyle, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { getCurrentSession } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

const PORTAL_ORIGIN = (process.env.EXPO_PUBLIC_PORTAL_URL || 'https://portal.insureit.in').replace(/\/$/, '');
type VehicleIdentity = { id: string; customer_id: string; make?: string | null; model?: string | null; year?: number | null; vehicle_type?: string | null };

// Artwork classification only; never changes the insurance vehicle class.
export function customerVehicleArtworkCategory(vehicle: Pick<VehicleIdentity, 'make' | 'model' | 'vehicle_type'>) {
  const type = (vehicle.vehicle_type ?? '').toLowerCase();
  const make = (vehicle.make ?? '').toLowerCase().trim();
  const model = (vehicle.model ?? '').toLowerCase().trim();
  const identity = make + ' ' + model;
  if (/\b(jcb|backhoe|excavator|wheel loader|bulldozer)\b/.test(identity + ' ' + type)) return 'construction';
  if (/\b(tractor truck|truck tractor|tractor head|prime mover|semi.trailer)\b/.test(identity + ' ' + type)) return 'truck';
  if (/\b(tractor|agricultural|farm tractor)\b/.test(type + ' ' + model) ||
      /^(tafe|tractors and farm equipment|massey ferguson|swaraj|sonalika|farmtrac|powertrac|eicher tractor|john deere|preet|new holland)(\b|$)/.test(make) ||
      (/^mahindra\b/.test(make) && /\b(575 di|475 di|275 di|arjun|yuv o|yuvo|jivo|novo)\b/.test(model))) return 'tractor';
  if (/two.wheeler|motorcycle|bike|scooter|twp/.test(type)) return 'bike';
  if (/bus|passenger carrying|pcv/.test(type)) return 'bus';
  if (/truck|goods|gcv|commercial|lorry/.test(type)) return 'truck';
  if (/construction|cpm|plant|machinery/.test(type)) return 'construction';
  if (/pcp|private car|passenger car|\bcar\b/.test(type)) return 'car';
  return type || make || model ? 'neutral' : 'car';
}

const tractorArtwork = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 160 100\"><defs><linearGradient id=\"body\" x2=\"0\" y2=\"1\"><stop stop-color=\"#91bfa0\"/><stop offset=\"1\" stop-color=\"#36744c\"/></linearGradient></defs><ellipse cx=\"80\" cy=\"88\" rx=\"65\" ry=\"6\" fill=\"#64748b\" opacity=\".22\"/><path d=\"M34 61V28h5v33M34 29h34v5H34\" fill=\"none\" stroke=\"#28394a\" stroke-width=\"5\"/><path d=\"M44 50h22l6 12H47z\" fill=\"#334155\"/><path d=\"M38 62h39V42h45q13 0 13 12v17H38z\" fill=\"url(#body)\" stroke=\"#264b38\" stroke-width=\"2\"/><path d=\"M78 45h41v5H78z\" fill=\"#c2d9c7\"/><path d=\"M124 48h10v18h-10z\" fill=\"#344454\"/><path d=\"M127 51h5v3h-5z\" fill=\"#f5df98\"/><path d=\"M92 42V23h5v19\" fill=\"#364152\"/><path d=\"M73 66h30v7H73\" fill=\"#536477\"/><path d=\"M65 50l10-9\" stroke=\"#29384a\" stroke-width=\"3\"/><path d=\"M69 42l11 4\" stroke=\"#29384a\" stroke-width=\"4\" stroke-linecap=\"round\"/><circle cx=\"43\" cy=\"71\" r=\"24\" fill=\"#263241\" stroke=\"#111827\" stroke-width=\"3\"/><circle cx=\"43\" cy=\"71\" r=\"13\" fill=\"#aab8c3\" stroke=\"#586b7a\" stroke-width=\"3\"/><circle cx=\"43\" cy=\"71\" r=\"5\" fill=\"#64748b\"/><circle cx=\"119\" cy=\"77\" r=\"15\" fill=\"#263241\" stroke=\"#111827\" stroke-width=\"3\"/><circle cx=\"119\" cy=\"77\" r=\"7\" fill=\"#aab8c3\"/><path d=\"M19 51q22-22 47-1\" fill=\"none\" stroke=\"#4c8b59\" stroke-width=\"7\" stroke-linecap=\"round\"/></svg>";
const neutralArtwork = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100"><rect x="20" y="12" width="120" height="76" rx="14" fill="#EEF4FA"/><path d="M44 61h72M50 60l7-18h46l7 18M44 60v13h72V60" fill="none" stroke="#8495AA" stroke-width="5" stroke-linejoin="round"/><circle cx="58" cy="73" r="7" fill="#52677E"/><circle cx="102" cy="73" r="7" fill="#52677E"/></svg>';

export function customerVehicleFallback(vehicle: VehicleIdentity): ImageSourcePropType {
  switch (customerVehicleArtworkCategory(vehicle)) {
    case 'construction': return require('../assets/vehicles/misd-cpm-jcb.png');
    case 'bike': return require('../assets/vehicles/twp-bike.png');
    case 'bus': return require('../assets/vehicles/pcv-bus.webp');
    case 'truck': return require('../assets/vehicles/gcv-truck.webp');
    default: return require('../assets/vehicles/pcp-car.webp');
  }
}

export function CustomerVehicleFallbackArtwork({ vehicle, style }: { vehicle: VehicleIdentity; style: StyleProp<ImageStyle> }) {
  const category = customerVehicleArtworkCategory(vehicle);
  if (category === 'tractor' || category === 'neutral') {
    return <View style={style as StyleProp<ViewStyle>} accessible accessibilityLabel={category === 'tractor' ? 'Agricultural tractor illustration' : 'Vehicle category illustration'}><SvgXml xml={category === 'tractor' ? tractorArtwork : neutralArtwork} width="100%" height="100%" /></View>;
  }
  return <Image source={customerVehicleFallback(vehicle)} style={style} resizeMode="contain" accessibilityLabel="Vehicle category illustration" />;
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
  const category = customerVehicleArtworkCategory(vehicle);
  // An explicit legacy fallback must not turn a tractor or unknown vehicle into a JCB.
  const artwork = useRemote ? <Image key={'remote:' + attempt} source={source} style={style} resizeMode="contain" accessibilityLabel="Vehicle model illustration" onLoad={() => { if (useRemote && latestToken.current === token) setLoaded(true); }} onError={fail} /> : category === 'tractor' || category === 'neutral' || !fallback ? <CustomerVehicleFallbackArtwork vehicle={vehicle} style={style} /> : <Image source={fallback} style={style} resizeMode="contain" accessibilityLabel="Vehicle category illustration" />;
  // Opt-in frame follows the keyed request's current remote image success, not selection alone.
  if (!frameHeights) return artwork;
  const frameHeight = loaded && useRemote ? frameHeights.model : frameHeights.compact;
  return <View style={{ width: '100%', height: frameHeight, alignItems: 'center', justifyContent: 'center' }}>{artwork}</View>;
}
