import { useEffect, useState } from 'react';
import { Image, type ImageStyle, type StyleProp } from 'react-native';
import { getCurrentSession } from '@/lib/auth';
import { customerVehicleFallback } from '@/components/customer-vehicle-artwork';

const PORTAL_ORIGIN = (process.env.EXPO_PUBLIC_PORTAL_URL || 'https://portal.insureit.in').replace(/\/$/, '');
const defaultVehicle = require('../assets/vehicles/pcp-car.webp');
type PreviewProps = { account: string; make: string; model: string; year: string; vehicleType: string; style: StyleProp<ImageStyle> };

export function CustomerVehiclePreviewArtwork(props: PreviewProps) {
  const key = JSON.stringify([props.account, props.make.trim(), props.model.trim(), props.year, props.vehicleType]);
  return <PreviewRequest key={key} {...props} />;
}

function PreviewRequest({ account, make, model, year, vehicleType, style }: PreviewProps) {
  const [token, setToken] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const ready = Boolean(account && make.trim() && model.trim() && make.length <= 120 && model.length <= 180 && (!year || /^\d{4}$/.test(year)));
  useEffect(() => {
    if (!ready) return;
    let active = true;
    const timer = setTimeout(() => {
      void getCurrentSession().then(session => { if (active) setToken(session?.access_token ?? null); }).catch(() => {});
    }, 400);
    return () => { active = false; clearTimeout(timer); };
  }, [ready]);
  const fallback = vehicleType ? customerVehicleFallback({ id: '', customer_id: account, vehicle_type: vehicleType }) : defaultVehicle;
  const params = 'account=' + encodeURIComponent(account) + '&make=' + encodeURIComponent(make.trim()) + '&model=' + encodeURIComponent(model.trim()) + '&year=' + encodeURIComponent(year) + '&type=' + encodeURIComponent(vehicleType);
  return <>
    <Image source={fallback} resizeMode="contain" style={style} accessibilityLabel="Vehicle category illustration" />
    {ready && token && !failed ? <Image source={{ uri: PORTAL_ORIGIN + '/api/customer/vehicle-image-preview?' + params, headers: { Authorization: 'Bearer ' + token }, cache: 'reload' }} style={[style, { position: 'absolute', top: 0, left: 0, opacity: loaded ? 1 : 0 }]} resizeMode="contain" accessibilityLabel="Vehicle model illustration" accessible={loaded} onLoad={() => setLoaded(true)} onError={() => { setFailed(true); setLoaded(false); }} /> : null}
  </>;
}
