import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo, Animated, Easing, Image, StyleSheet, Text, useWindowDimensions, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Local assets, intentionally shared by every Partner user. No customer vehicle lookup.
const partnerLogo = require('../assets/partner-app-icon.jpg');
const car = require('../assets/partner-intro/blue-suzuki-rear-transparent.png');
const road = require('../assets/partner-intro/road-without-yellow-line.jpg');

const SERVICES = [
  { label: 'Insurance', icon: 'shield-car' },
  { label: 'Policies', icon: 'file-document-outline' },
  { label: 'Claims', icon: 'clipboard-check-outline' },
  { label: 'Renewals', icon: 'calendar-refresh' },
  { label: 'Business', icon: 'chart-line' },
] as const;

let playedInThisRuntime = false;
const DURATION_MS = 3500;
const TILE_SIZE = 66;
const TILE_GAP = 12;
const TILE_STEP = TILE_SIZE + TILE_GAP;

export function PartnerOpeningAnimation() {
  const [show, setShow] = useState(() => !playedInThisRuntime);
  const [activeService, setActiveService] = useState(0);
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const roadMotion = useRef(new Animated.Value(0)).current;
  const carEntry = useRef(new Animated.Value(0)).current;
  const labelOpacity = useRef(new Animated.Value(0)).current;
  const fadeOut = useRef(new Animated.Value(1)).current;
  const carouselMotion = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!show) return;
    playedInThisRuntime = true;
    let alive = true;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const animations: Animated.CompositeAnimation[] = [];
    const later = (callback: () => void, ms: number) => {
      timers.push(setTimeout(() => { if (alive) callback(); }, ms));
    };

    void AccessibilityInfo.isReduceMotionEnabled().then((reduceMotion) => {
      if (!alive) return;
      if (reduceMotion) {
        setShow(false);
        return;
      }
      const entrance = Animated.parallel([
        Animated.timing(roadMotion, {
          toValue: 1, duration: DURATION_MS, easing: Easing.linear, useNativeDriver: true,
        }),
        Animated.spring(carEntry, { toValue: 1, bounciness: 3, speed: 9, useNativeDriver: true }),
        Animated.timing(labelOpacity, { toValue: 1, delay: 350, duration: 300, useNativeDriver: true }),
      ]);
      animations.push(entrance);
      entrance.start();

      // Advance the horizontal service strip one item at a time, with the
      // highlighted feature always centered in the available screen width.
      for (let step = 1; step < SERVICES.length; step++) {
        later(() => {
          setActiveService(step);
          const slide = Animated.timing(carouselMotion, {
            toValue: step, duration: 370, easing: Easing.inOut(Easing.cubic), useNativeDriver: true,
          });
          animations.push(slide);
          slide.start();
        }, 450 + step * 565);
      }
      later(() => {
        const outro = Animated.timing(fadeOut, {
          toValue: 0, duration: 240, easing: Easing.inOut(Easing.quad), useNativeDriver: true,
        });
        animations.push(outro);
        outro.start(({ finished }) => { if (alive && finished) setShow(false); });
      }, DURATION_MS - 240);
    }).catch(() => {
      if (alive) setShow(false);
    });
    return () => {
      alive = false;
      timers.forEach(clearTimeout);
      animations.forEach((animation) => animation.stop());
    };
  }, [show, roadMotion, carEntry, labelOpacity, fadeOut, carouselMotion]);

  if (!show) return null;

  const roadShift = roadMotion.interpolate({ inputRange: [0, 1], outputRange: [0, height] });
  const carTranslate = carEntry.interpolate({ inputRange: [0, 1], outputRange: [45, 0] });
  const carScale = carEntry.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] });
  const carWidth = Math.min(width * 0.76, 320);
  const serviceTranslate = carouselMotion.interpolate({
    inputRange: [0, SERVICES.length - 1],
    outputRange: [0, -TILE_STEP * (SERVICES.length - 1)],
  });
  const carouselBottom = Math.max(insets.bottom, 12) + 14;

  return (
    <Animated.View
      style={[styles.overlay, { opacity: fadeOut }]}
      accessibilityLabel="INSUREIT Partner opening animation"
    >
      <Animated.View style={[styles.roadStrip, { height: height * 2, top: -height, transform: [{ translateY: roadShift }] }]}>
        <Image source={road} resizeMode="stretch" style={{ width, height }} />
        <Image source={road} resizeMode="stretch" style={{ width, height }} />
      </Animated.View>
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 24) + 14 }]}>
        <Image source={partnerLogo} resizeMode="contain" style={styles.brandMark} />
        <Text style={styles.logo}>insureit</Text>
        <Text style={styles.tagline}>YOUR SAFETY, OUR PROMISE</Text>
        <Text style={styles.partner}>PARTNER</Text>
      </View>
      <Animated.View style={[styles.vehicleBox, {
        width: carWidth, height: carWidth * 0.84,
        left: (width - carWidth) / 2, top: Math.max(210, height * 0.34),
        transform: [{ translateY: carTranslate }, { scale: carScale }],
      }]}>
        <Image source={car} resizeMode="contain" style={styles.vehicle} />
      </Animated.View>

      <Animated.View style={[styles.carousel, { bottom: carouselBottom, opacity: labelOpacity }]}>
        <View style={styles.carouselWindow}>
          <Animated.View style={[
            styles.carouselStrip,
            { left: width / 2 - TILE_SIZE / 2, transform: [{ translateX: serviceTranslate }] },
          ]}>
            {SERVICES.map((service, index) => {
              const active = index === activeService;
              return (
                <View key={service.label} style={styles.carouselItem}>
                  <View style={[styles.serviceIconBox, active && styles.serviceIconBoxActive]}>
                    <MaterialCommunityIcons
                      name={service.icon} size={29} color={active ? '#FFFFFF' : '#F1F5FB'}
                    />
                  </View>
                </View>
              );
            })}
          </Animated.View>
        </View>
        <Text style={styles.carouselLabel}>{SERVICES[activeService].label}</Text>
        <View style={styles.trustPill}>
          <MaterialCommunityIcons name="shield-check-outline" size={15} color="#0C3375" />
          <Text style={styles.trustText}>INSUREIT PARTNER</Text>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: '#F6FAFF', overflow: 'hidden', zIndex: 30000, elevation: 30000 },
  roadStrip: { position: 'absolute', left: 0, right: 0 },
  header: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  brandMark: { width: 65, height: 65, borderRadius: 18, marginBottom: 5 },
  logo: { fontSize: 38, color: '#071D49', fontWeight: '900', backgroundColor: 'rgba(255,255,255,0.94)', paddingHorizontal: 16, borderRadius: 16, overflow: 'hidden' },
  tagline: { marginTop: 4, color: '#071D49', fontWeight: '900', fontSize: 9, letterSpacing: 0.7, backgroundColor: 'rgba(255,255,255,0.94)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, overflow: 'hidden' },
  partner: { marginTop: 6, fontSize: 12, fontWeight: '900', letterSpacing: 2, color: '#071D49', backgroundColor: 'rgba(255,255,255,0.94)', paddingHorizontal: 15, paddingVertical: 5, borderRadius: 14, overflow: 'hidden' },
  vehicleBox: { position: 'absolute' },
  vehicle: { width: '100%', height: '100%' },
  carousel: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  carouselWindow: { height: 72, width: '100%', overflow: 'hidden' },
  carouselStrip: { position: 'absolute', top: 0, flexDirection: 'row', gap: TILE_GAP, alignItems: 'center' },
  carouselItem: { width: TILE_SIZE, height: 72, justifyContent: 'center', alignItems: 'center' },
  serviceIconBox: { width: TILE_SIZE, height: TILE_SIZE, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: '#586B87', borderWidth: 1, borderColor: 'rgba(255,255,255,0.8)' },
  serviceIconBoxActive: { backgroundColor: '#2F63F5', transform: [{ scale: 1.06 }] },
  carouselLabel: { color: '#0C3375', fontSize: 13, fontStyle: 'italic', fontWeight: '900', marginTop: 3, backgroundColor: 'rgba(255,255,255,0.94)', paddingHorizontal: 12, paddingVertical: 3, borderRadius: 12, overflow: 'hidden' },
  trustPill: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(255,255,255,0.95)', borderRadius: 12, marginTop: 8, paddingVertical: 5, paddingHorizontal: 12 },
  trustText: { color: '#173052', fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
});
