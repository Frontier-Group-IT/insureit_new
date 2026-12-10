import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo, Animated, Easing, Image, StyleSheet, Text, useWindowDimensions, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Partner-only, locally bundled imagery. The new road is the owner's IMAGEEE.jpeg.
const partnerLogo = require('../assets/partner-app-icon.jpg');
const car = require('../assets/partner-intro/blue-suzuki-rear-transparent.png');
const road = require('../assets/partner-intro/road-perspective-IMAGEEE.jpeg');

const SERVICES = [
  { label: 'Insurance', icon: 'shield-car' },
  { label: 'Policies', icon: 'file-document-outline' },
  { label: 'Claims', icon: 'clipboard-check-outline' },
  { label: 'Renewals', icon: 'calendar-sync-outline' },
  { label: 'Business', icon: 'chart-line' },
] as const;

const FLOATING_SERVICES = [
  { label: 'Insurance', icon: 'shield-check-outline', side: 'left', row: 0 },
  { label: 'Renewals', icon: 'calendar-sync-outline', side: 'left', row: 1 },
  { label: 'Policies', icon: 'file-document-outline', side: 'right', row: 0 },
  { label: 'Claims', icon: 'clipboard-check-outline', side: 'right', row: 1 },
] as const;

const INTRO_MS = 3800;
const CARD_STEP = 80;
const CARD_WIDTH = 68;
const CAROUSEL_TICK_MS = 640;
let playedInThisRuntime = false;

function ServiceIcon({
  icon, label, selected,
}: {
  icon: typeof SERVICES[number]['icon'];
  label: string;
  selected: boolean;
}) {
  const progress = useRef(new Animated.Value(selected ? 1 : 0)).current;

  useEffect(() => {
    const a = Animated.spring(progress, {
      toValue: selected ? 1 : 0, friction: 7, tension: 85, useNativeDriver: true,
    });
    a.start();
    return () => a.stop();
  }, [progress, selected]);

  const selectedScale = progress.interpolate({ inputRange: [0, 1], outputRange: [1, 1.14] });
  const rippleScale = progress.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.45] });

  return (
    <View style={styles.serviceSlot}>
      <View style={styles.iconCenter}>
        <Animated.View style={[styles.selectedHalo, {
          opacity: progress, transform: [{ scale: rippleScale }],
        }]} />
        <Animated.View style={[
          styles.serviceCircle, selected && styles.serviceCircleSelected,
          { transform: [{ scale: selectedScale }] },
        ]}>
          <MaterialCommunityIcons name={icon} size={27} color="#FFFFFF" />
        </Animated.View>
      </View>
      <Text style={[styles.serviceLabel, selected && styles.serviceLabelSelected]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

function FloatingService({
  label, icon, side, top, reveal, compact,
}: {
  label: string;
  icon: typeof FLOATING_SERVICES[number]['icon'];
  side: 'left' | 'right';
  top: number;
  reveal: Animated.Value;
  compact: boolean;
}) {
  const translateX = reveal.interpolate({
    inputRange: [0, 1],
    outputRange: [side === 'left' ? -18 : 18, 0],
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.floatingCard,
        compact && styles.floatingCardCompact,
        side === 'left' ? styles.floatLeft : styles.floatRight,
        { top, opacity: reveal, transform: [{ translateX }] },
      ]}
    >
      <MaterialCommunityIcons name={icon} size={compact ? 19 : 22} color="#2464E8" />
      <Text numberOfLines={1} style={[styles.floatingLabel, compact && styles.floatingLabelCompact]}>
        {label}
      </Text>
    </Animated.View>
  );
}

export function PartnerOpeningAnimation() {
  const [show, setShow] = useState(() => !playedInThisRuntime);
  const [active, setActive] = useState(0);
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const roadDrive = useRef(new Animated.Value(0)).current;
  const carEnter = useRef(new Animated.Value(0)).current;
  const labelOpacity = useRef(new Animated.Value(0)).current;
  const sideReveal = useRef(new Animated.Value(0)).current;
  const fadeOut = useRef(new Animated.Value(1)).current;
  const slideIndex = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!show) return;
    playedInThisRuntime = true;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let ticker: ReturnType<typeof setInterval> | undefined;
    let step = 0;
    const animations: Animated.CompositeAnimation[] = [];

    void AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
      if (!alive) return;
      if (reduced) {
        setShow(false);
        return;
      }

      const enter = Animated.parallel([
        Animated.timing(roadDrive, {
          toValue: 1, duration: INTRO_MS, easing: Easing.linear, useNativeDriver: true,
        }),
        Animated.spring(carEnter, {
          toValue: 1, speed: 9, bounciness: 2, useNativeDriver: true,
        }),
        Animated.timing(labelOpacity, {
          toValue: 1, delay: 350, duration: 420, useNativeDriver: true,
        }),
        Animated.timing(sideReveal, {
          toValue: 1, delay: 650, duration: 500, easing: Easing.out(Easing.cubic), useNativeDriver: true,
        }),
      ]);
      animations.push(enter);
      enter.start();

      ticker = setInterval(() => {
        if (!alive || step >= SERVICES.length - 1) {
          if (ticker) clearInterval(ticker);
          return;
        }
        step += 1;
        setActive(step);
        const move = Animated.timing(slideIndex, {
          toValue: step, duration: 510, easing: Easing.inOut(Easing.cubic), useNativeDriver: true,
        });
        animations.push(move);
        move.start();
      }, CAROUSEL_TICK_MS);

      timer = setTimeout(() => {
        const outro = Animated.timing(fadeOut, {
          toValue: 0, duration: 280, easing: Easing.inOut(Easing.quad), useNativeDriver: true,
        });
        animations.push(outro);
        outro.start(({ finished }) => {
          if (alive && finished) setShow(false);
        });
      }, INTRO_MS - 280);
    }).catch(() => { if (alive) setShow(false); });

    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
      if (ticker) clearInterval(ticker);
      animations.forEach((a) => a.stop());
    };
  }, [show, roadDrive, carEnter, labelOpacity, sideReveal, fadeOut, slideIndex]);

  if (!show) return null;

  const roadScale = roadDrive.interpolate({ inputRange: [0, 1], outputRange: [1, 1.055] });
  const roadTranslate = roadDrive.interpolate({ inputRange: [0, 1], outputRange: [0, 15] });
  const carTranslate = carEnter.interpolate({ inputRange: [0, 1], outputRange: [42, 0] });
  const carScale = carEnter.interpolate({ inputRange: [0, 1], outputRange: [0.87, 1] });
  const slideTranslate = slideIndex.interpolate({
    inputRange: [0, SERVICES.length - 1],
    outputRange: [0, -(SERVICES.length - 1) * CARD_STEP],
  });
  const carWidth = Math.min(width * 0.58, 255);
  const carouselBottom = Math.max(insets.bottom + 20, 40);
  const carouselHeight = 132;
  const carouselTop = height - carouselBottom - carouselHeight;
  const carTop = Math.max(insets.top + 185, Math.min(height * 0.47, carouselTop - carWidth * 0.86 - 20));
  const compact = width < 365;
  const floatingRowGap = Math.min(150, Math.max(105, carWidth * 0.57));
  const floatingTop = carTop + 12;

  return (
    <Animated.View
      style={[styles.overlay, { opacity: fadeOut }]}
      accessibilityLabel="INSUREIT Partner opening road animation"
      pointerEvents="auto"
    >
      <Animated.Image
        source={road} resizeMode="stretch"
        style={[styles.perspectiveRoad, {
          width, height,
          transform: [{ translateY: roadTranslate }, { scale: roadScale }],
        }]}
      />

      <View style={[styles.header, { paddingTop: Math.max(insets.top, 24) + 14 }]}>
        <Image source={partnerLogo} resizeMode="contain" style={styles.brandMark} />
        <Text style={styles.logo}>insureit</Text>
        <Text style={styles.tagline}>YOUR SAFETY, OUR PROMISE</Text>
        <Text style={styles.partner}>PARTNER</Text>
      </View>

      <Animated.View style={[styles.vehicleBox, {
        width: carWidth, height: carWidth * 0.86,
        left: (width - carWidth) / 2, top: carTop,
        transform: [{ translateY: carTranslate }, { scale: carScale }],
      }]}>
        <View style={styles.carShadow} />
        <Image source={car} resizeMode="contain" style={styles.vehicle} />
      </Animated.View>

      {/* App-opening only: service categories float beside the Suzuki, never in the Home dashboard. */}
      {FLOATING_SERVICES.map((item) => (
        <FloatingService
          key={item.label}
          label={item.label}
          icon={item.icon}
          side={item.side}
          top={floatingTop + item.row * floatingRowGap}
          reveal={sideReveal}
          compact={compact}
        />
      ))}

      {/* Launch-service carousel mirrors the reference animation; real app tabs remain untouched. */}
      <Animated.View style={[styles.carousel, { bottom: carouselBottom, opacity: labelOpacity }]}>
        <View style={styles.carouselClip}>
          <Animated.View style={[styles.carouselStrip, {
            left: (width - CARD_WIDTH) / 2,
            transform: [{ translateX: slideTranslate }],
          }]}>
            {SERVICES.map((service, i) => (
              <ServiceIcon
                key={service.label}
                icon={service.icon}
                label={service.label}
                selected={active === i}
              />
            ))}
          </Animated.View>
        </View>
        <View style={styles.footer}>
          <MaterialCommunityIcons name="shield-check-outline" size={14} color="#FFFFFF" />
          <Text style={styles.footerText}>INSUREIT PARTNER · YOUR SAFETY, OUR PROMISE</Text>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#FFFFFF', overflow: 'hidden', zIndex: 30000, elevation: 30000,
  },
  perspectiveRoad: { position: 'absolute', left: 0, top: 0 },
  header: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  brandMark: { width: 65, height: 65, borderRadius: 18, marginBottom: 5 },
  logo: {
    fontSize: 38, fontWeight: '900', color: '#071D49',
    backgroundColor: 'rgba(255,255,255,0.94)', paddingHorizontal: 16,
    borderRadius: 16, overflow: 'hidden',
  },
  tagline: {
    marginTop: 4, color: '#071D49', fontWeight: '900', fontSize: 9,
    letterSpacing: 0.7, backgroundColor: 'rgba(255,255,255,0.94)',
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, overflow: 'hidden',
  },
  partner: {
    marginTop: 6, fontSize: 12, fontWeight: '900', letterSpacing: 2,
    color: '#071D49', backgroundColor: 'rgba(255,255,255,0.94)',
    paddingHorizontal: 15, paddingVertical: 5, borderRadius: 14, overflow: 'hidden',
  },
  floatingCard: {
    position: 'absolute', width: 76, minHeight: 73,
    backgroundColor: 'rgba(255,255,255,0.97)',
    borderRadius: 18, justifyContent: 'center', alignItems: 'center',
    paddingHorizontal: 4, paddingVertical: 9,
    shadowColor: '#2D68DA', shadowOpacity: 0.18, shadowRadius: 10,
    elevation: 4,
  },
  floatingCardCompact: { width: 61, minHeight: 66, paddingHorizontal: 2 },
  floatingLabel: { marginTop: 5, fontSize: 10, fontWeight: '800', color: '#081E4A', textAlign: 'center' },
  floatingLabelCompact: { fontSize: 8 },
  floatLeft: { left: 8 },
  floatRight: { right: 8 },
  vehicleBox: { position: 'absolute' },
  carShadow: {
    position: 'absolute', left: '17%', right: '17%', bottom: '3%', height: 24,
    borderRadius: 30, backgroundColor: 'rgba(0,0,0,0.27)',
    transform: [{ scaleX: 0.95 }],
  },
  vehicle: { width: '100%', height: '100%' },
  carousel: { position: 'absolute', left: 0, right: 0, height: 132 },
  carouselClip: { width: '100%', height: 100, overflow: 'hidden' },
  carouselStrip: { position: 'absolute', top: 0, flexDirection: 'row' },
  serviceSlot: { width: CARD_WIDTH, marginRight: CARD_STEP - CARD_WIDTH, alignItems: 'center' },
  iconCenter: { width: 68, height: 76, alignItems: 'center', justifyContent: 'center' },
  selectedHalo: {
    position: 'absolute', width: 62, height: 62, borderRadius: 31,
    backgroundColor: 'rgba(51,111,255,0.25)',
  },
  serviceCircle: {
    width: 57, height: 57, borderRadius: 29, alignItems: 'center',
    justifyContent: 'center', backgroundColor: 'rgba(13,31,64,0.62)',
  },
  serviceCircleSelected: {
    backgroundColor: '#3164F2',
    shadowColor: '#3770FF', shadowOpacity: 0.75, shadowRadius: 12, elevation: 10,
  },
  serviceLabel: {
    marginTop: 1, color: '#FFFFFF', fontSize: 10, fontWeight: '600', textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.8)', textShadowRadius: 5,
  },
  serviceLabelSelected: { fontWeight: '900', color: '#DCE8FF' },
  footer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 5 },
  footerText: {
    color: '#FFFFFF', fontSize: 9, fontWeight: '800',
    textShadowColor: 'rgba(0,0,0,0.9)', textShadowRadius: 5,
  },
});
