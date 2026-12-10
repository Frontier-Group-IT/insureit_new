import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo, Animated, Easing, Image, StyleSheet, Text, useWindowDimensions, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { usePartnerNetwork } from '@/providers/partner-network-provider';
import { usePartnerSession } from '@/providers/partner-session-provider';

// Use only the owner's locally bundled Partner-specific images.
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
  { label: 'Insurance', icon: 'shield-check', side: 'left', row: 0 },
  { label: 'Renewals', icon: 'autorenew', side: 'left', row: 1 },
  { label: 'Policies', icon: 'file-document', side: 'right', row: 0 },
  { label: 'Claims', icon: 'clipboard-check', side: 'right', row: 1 },
] as const;

type Side = 'left' | 'right';
type FloatIcon = (typeof FLOATING_SERVICES)[number]['icon'];
type ServiceIconName = (typeof SERVICES)[number]['icon'];

// Session readiness controls visibility; the animation is no longer a fixed-duration mask.
const MIN_INTRO_MS = 3400;
const SLOW_CONNECTION_MS = 5500;
const CAROUSEL_TICK_MS = 750;
const CARD_STEP = 82;
const CARD_WIDTH = 70;
let playedInThisRuntime = false;

function ArtworkIcon({
  name, size = 27, selected = false,
}: { name: FloatIcon | ServiceIconName; size?: number; selected?: boolean }) {
  return (
    <View style={[styles.artwork, { width: size + 18, height: size + 18 }]}>
      <View style={[styles.artworkDepth, selected && styles.artworkDepthSelected]} />
      <View style={[styles.artworkFace, selected && styles.artworkFaceSelected]}>
        <View style={styles.artworkShine} />
        <MaterialCommunityIcons
          name={name}
          color={selected ? '#FFFFFF' : '#1559D9'}
          size={size}
          style={styles.artworkGlyph}
        />
      </View>
    </View>
  );
}

function FloatingService({
  label, icon, side, top, reveal, compact,
}: {
  label: string;
  icon: FloatIcon;
  side: Side;
  top: number;
  reveal: Animated.Value;
  compact: boolean;
}) {
  const slide = reveal.interpolate({
    inputRange: [0, 1], outputRange: [side === 'left' ? -15 : 15, 0],
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.floatingCard,
        compact && styles.floatingCardCompact,
        side === 'left' ? styles.floatLeft : styles.floatRight,
        { top, opacity: reveal, transform: [{ translateX: slide }] },
      ]}
    >
      <ArtworkIcon name={icon} size={compact ? 23 : 28} />
      <Text style={[styles.floatingLabel, compact && styles.floatingLabelCompact]} numberOfLines={1}>
        {label}
      </Text>
    </Animated.View>
  );
}

function CurvedArrow({ side, top, compact, reveal }: {
  side: Side; top: number; compact: boolean; reveal: Animated.Value;
}) {
  const arrowWidth = compact ? 37 : 52;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.arrowArea,
        side === 'left' ? { left: compact ? 38 : 56 } : { right: compact ? 38 : 56 },
        { top, width: arrowWidth, opacity: reveal },
      ]}
    >
      <View style={[styles.curve, side === 'left' ? styles.curveLeft : styles.curveRight]} />
      <MaterialCommunityIcons
        name={side === 'left' ? 'arrow-top-left' : 'arrow-top-right'}
        size={compact ? 17 : 20}
        color="#3179EB"
        style={side === 'left' ? styles.arrowTipLeft : styles.arrowTipRight}
      />
    </Animated.View>
  );
}

function ServiceIcon({ icon, label, selected }: {
  icon: ServiceIconName; label: string; selected: boolean;
}) {
  const progress = useRef(new Animated.Value(selected ? 1 : 0)).current;
  useEffect(() => {
    const a = Animated.spring(progress, {
      toValue: selected ? 1 : 0, friction: 8, tension: 80, useNativeDriver: true,
    });
    a.start();
    return () => a.stop();
  }, [progress, selected]);
  const scale = progress.interpolate({ inputRange: [0, 1], outputRange: [1, 1.13] });
  const glow = progress.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1.5] });
  return (
    <View style={styles.serviceSlot}>
      <View style={styles.iconCenter}>
        <Animated.View style={[styles.selectedHalo, {
          opacity: progress, transform: [{ scale: glow }],
        }]} />
        <Animated.View style={[styles.carouselIcon, {
          transform: [{ scale }],
          backgroundColor: selected ? '#2864EB' : 'rgba(7,29,73,0.84)',
        }]}>
          <ArtworkIcon name={icon} size={25} selected />
        </Animated.View>
      </View>
      <Text style={[styles.serviceLabel, selected && styles.serviceLabelSelected]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

export function PartnerOpeningAnimation() {
  const { status: sessionStatus } = usePartnerSession();
  const { isOffline } = usePartnerNetwork();
  const [show, setShow] = useState(() => !playedInThisRuntime);
  const [introComplete, setIntroComplete] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [slowLoading, setSlowLoading] = useState(false);
  const [active, setActive] = useState(0);
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const roadDrive = useRef(new Animated.Value(0)).current;
  const carDrive = useRef(new Animated.Value(0)).current;
  const reveal = useRef(new Animated.Value(0)).current;
  const fadeOut = useRef(new Animated.Value(1)).current;
  const slideIndex = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!show) return;
    playedInThisRuntime = true;
    let live = true;
    let introTimer: ReturnType<typeof setTimeout> | undefined;
    let slowTimer: ReturnType<typeof setTimeout> | undefined;
    let tick: ReturnType<typeof setInterval> | undefined;
    let drive: Animated.CompositeAnimation | undefined;
    let bounce: Animated.CompositeAnimation | undefined;
    let entrance: Animated.CompositeAnimation | undefined;
    let move: Animated.CompositeAnimation | undefined;
    let step = 0;

    void AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((reduce) => {
      if (!live) return;
      setReducedMotion(reduce);
      if (!reduce) {
        // Continuous subtle perspective movement while startup needs the overlay.
        drive = Animated.loop(Animated.sequence([
          Animated.timing(roadDrive, {
            toValue: 1, duration: 2600, easing: Easing.inOut(Easing.sin),
            useNativeDriver: true, isInteraction: false,
          }),
          Animated.timing(roadDrive, {
            toValue: 0, duration: 2600, easing: Easing.inOut(Easing.sin),
            useNativeDriver: true, isInteraction: false,
          }),
        ]));
        bounce = Animated.loop(Animated.sequence([
          Animated.timing(carDrive, {
            toValue: 1, duration: 1200, easing: Easing.inOut(Easing.sin),
            useNativeDriver: true, isInteraction: false,
          }),
          Animated.timing(carDrive, {
            toValue: 0, duration: 1200, easing: Easing.inOut(Easing.sin),
            useNativeDriver: true, isInteraction: false,
          }),
        ]));
        entrance = Animated.timing(reveal, {
          toValue: 1, duration: 650, delay: 230,
          easing: Easing.out(Easing.cubic), useNativeDriver: true,
        });
        drive.start();
        bounce.start();
        entrance.start();
        tick = setInterval(() => {
          if (!live) return;
          step = (step + 1) % SERVICES.length;
          setActive(step);
          move?.stop();
          move = Animated.timing(slideIndex, {
            toValue: step, duration: 560,
            easing: Easing.inOut(Easing.cubic), useNativeDriver: true,
          });
          move.start();
        }, CAROUSEL_TICK_MS);
      } else {
        reveal.setValue(1);
      }
      introTimer = setTimeout(() => { if (live) setIntroComplete(true); }, reduce ? 250 : MIN_INTRO_MS);
      slowTimer = setTimeout(() => { if (live) setSlowLoading(true); }, SLOW_CONNECTION_MS);
    });

    return () => {
      live = false;
      if (introTimer) clearTimeout(introTimer);
      if (slowTimer) clearTimeout(slowTimer);
      if (tick) clearInterval(tick);
      drive?.stop(); bounce?.stop(); entrance?.stop(); move?.stop();
    };
  }, [show, roadDrive, carDrive, reveal, slideIndex]);

  useEffect(() => {
    if (!show || !introComplete || sessionStatus === 'loading') return;
    if (reducedMotion) {
      setShow(false);
      return;
    }
    const fade = Animated.timing(fadeOut, {
      toValue: 0, duration: 260, useNativeDriver: true,
    });
    fade.start(({ finished }) => { if (finished) setShow(false); });
    return () => fade.stop();
  }, [show, introComplete, reducedMotion, sessionStatus, fadeOut]);

  if (!show) return null;

  const roadScale = roadDrive.interpolate({ inputRange: [0, 1], outputRange: [1, 1.045] });
  const roadY = roadDrive.interpolate({ inputRange: [0, 1], outputRange: [0, 7] });
  const carY = carDrive.interpolate({ inputRange: [0, 1], outputRange: [0, -4] });
  const carouselX = slideIndex.interpolate({
    inputRange: [0, SERVICES.length - 1],
    outputRange: [0, -(SERVICES.length - 1) * CARD_STEP],
  });
  const compact = width < 365;
  const carWidth = Math.min(width * 0.57, 258);
  const carouselBottom = Math.max(insets.bottom + 16, 30);
  const carouselTop = height - carouselBottom - 145;
  const carTop = Math.max(insets.top + 195, Math.min(height * 0.475, carouselTop - carWidth * 0.87 - 20));
  // Reference image: upper pair above the front of the vehicle, lower pair level with its roof.
  const upperCardTop = carTop - Math.min(124, height * 0.11);
  const lowerCardTop = carTop + Math.min(56, height * 0.055);

  return (
    <Animated.View
      pointerEvents="auto"
      accessibilityLabel="INSUREIT Partner startup loading animation"
      style={[styles.overlay, { opacity: fadeOut }]}
    >
      <Animated.Image
        source={road}
        resizeMode="stretch"
        style={[styles.perspectiveRoad, {
          width, height, transform: [{ translateY: roadY }, { scale: roadScale }],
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
        transform: [{ translateY: carY }],
      }]}>
        <View style={styles.carShadow} />
        <Image source={car} resizeMode="contain" style={styles.vehicle} />
      </Animated.View>

      {FLOATING_SERVICES.map((item) => (
        <FloatingService
          key={item.label}
          label={item.label}
          icon={item.icon}
          side={item.side}
          top={item.row === 0 ? upperCardTop : lowerCardTop}
          reveal={reveal}
          compact={compact}
        />
      ))}
      <CurvedArrow side="left" top={upperCardTop + 66} reveal={reveal} compact={compact} />
      <CurvedArrow side="right" top={upperCardTop + 66} reveal={reveal} compact={compact} />
      <CurvedArrow side="left" top={lowerCardTop + 65} reveal={reveal} compact={compact} />
      <CurvedArrow side="right" top={lowerCardTop + 65} reveal={reveal} compact={compact} />

      {sessionStatus === 'loading' && (slowLoading || isOffline) ? (
        <View pointerEvents="none" style={[styles.connectionNote, { top: Math.max(insets.top + 165, carTop - 102) }]}>
          <Text style={styles.connectionText}>
            {isOffline ? 'No internet connection. Checking connectivity…' : 'Connecting securely…'}
          </Text>
        </View>
      ) : null}

      <Animated.View style={[styles.carousel, { bottom: carouselBottom, opacity: reveal }]}>
        <View style={styles.carouselClip}>
          <Animated.View style={[styles.carouselStrip, {
            left: (width - CARD_WIDTH) / 2, transform: [{ translateX: carouselX }],
          }]}>
            {SERVICES.map((service, i) => (
              <ServiceIcon key={service.label} icon={service.icon} label={service.label} selected={active === i} />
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
    position: 'absolute', width: 87, minHeight: 92,
    backgroundColor: 'rgba(255,255,255,0.98)', borderRadius: 22,
    justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4, paddingVertical: 7,
    borderWidth: 1, borderColor: '#E9F1FF',
    shadowColor: '#2767D6', shadowOpacity: 0.21, shadowRadius: 14,
    shadowOffset: { width: 0, height: 9 }, elevation: 8,
  },
  floatingCardCompact: { width: 68, minHeight: 83, borderRadius: 17 },
  floatLeft: { left: 8 },
  floatRight: { right: 8 },
  floatingLabel: { color: '#081E4A', fontSize: 11, fontWeight: '800', marginTop: 3, textAlign: 'center' },
  floatingLabelCompact: { fontSize: 9 },
  artwork: { alignItems: 'center', justifyContent: 'center' },
  artworkDepth: {
    position: 'absolute', width: '90%', height: '90%', borderRadius: 14,
    backgroundColor: '#A6C7FF', transform: [{ translateY: 3 }, { translateX: 1 }],
  },
  artworkDepthSelected: { backgroundColor: '#133D9D' },
  artworkFace: {
    position: 'absolute', width: '90%', height: '90%', borderRadius: 14,
    backgroundColor: '#E4EEFF', alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: '#C1D6FF', overflow: 'hidden',
  },
  artworkFaceSelected: { backgroundColor: '#3978F6', borderColor: '#6394FF' },
  artworkShine: {
    position: 'absolute', top: 2, left: 4, right: 4, height: '32%',
    borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.42)',
  },
  artworkGlyph: { textShadowColor: 'rgba(15,48,109,0.18)', textShadowRadius: 2 },
  arrowArea: { position: 'absolute', height: 32 },
  curve: {
    position: 'absolute', top: 6, height: 22, width: '100%',
    borderBottomWidth: 3, borderColor: '#8CB7FF',
  },
  curveLeft: { borderBottomLeftRadius: 48, transform: [{ rotate: '-13deg' }] },
  curveRight: { borderBottomRightRadius: 48, transform: [{ rotate: '13deg' }] },
  arrowTipLeft: { position: 'absolute', left: -3, top: -1 },
  arrowTipRight: { position: 'absolute', right: -3, top: -1 },
  vehicleBox: { position: 'absolute' },
  carShadow: {
    position: 'absolute', left: '17%', right: '17%', bottom: '3%',
    height: 24, borderRadius: 30, backgroundColor: 'rgba(0,0,0,0.29)',
    transform: [{ scaleX: 0.95 }],
  },
  vehicle: { width: '100%', height: '100%' },
  carousel: { position: 'absolute', left: 0, right: 0, height: 140 },
  carouselClip: { width: '100%', height: 105, overflow: 'hidden' },
  carouselStrip: { position: 'absolute', top: 0, flexDirection: 'row' },
  serviceSlot: { width: CARD_WIDTH, marginRight: CARD_STEP - CARD_WIDTH, alignItems: 'center' },
  iconCenter: { width: 76, height: 79, alignItems: 'center', justifyContent: 'center' },
  selectedHalo: {
    position: 'absolute', width: 63, height: 63, borderRadius: 32,
    backgroundColor: 'rgba(51,111,255,0.29)',
  },
  carouselIcon: {
    width: 60, height: 60, borderRadius: 31, alignItems: 'center',
    justifyContent: 'center', shadowColor: '#3770FF',
    shadowOpacity: 0.35, shadowRadius: 9, elevation: 5,
  },
  serviceLabel: {
    marginTop: 1, color: '#FFFFFF', fontSize: 11, fontWeight: '700', textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.8)', textShadowRadius: 5,
  },
  serviceLabelSelected: { color: '#E3EEFF', fontWeight: '900' },
  footer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 5 },
  footerText: {
    color: '#FFFFFF', fontSize: 9, fontWeight: '800',
    textShadowColor: 'rgba(0,0,0,0.9)', textShadowRadius: 5,
  },
  connectionNote: {
    position: 'absolute', left: 65, right: 65, alignItems: 'center',
  },
  connectionText: {
    backgroundColor: 'rgba(255,255,255,0.94)', borderRadius: 12,
    color: '#132E5B', fontSize: 11, fontWeight: '700',
    textAlign: 'center', paddingHorizontal: 9, paddingVertical: 7,
  },
});
