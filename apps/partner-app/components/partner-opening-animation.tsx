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
const MIN_INTRO_MS = 6000;
const SLOW_CONNECTION_MS = 5500;
const CAROUSEL_STEP_MS = 1400;
const CAROUSEL_MOVE_MS = 950;
const CARD_STEP = 82;
const CARD_WIDTH = 70;
const ROAD_FLOW_MS = 4200;
const ROAD_DASH_COUNT = 9;
let playedInThisRuntime = false;

function ArtworkIcon({
  name, size = 27, selected = false,
}: { name: FloatIcon | ServiceIconName; size?: number; selected?: boolean }) {
  // Layered blue/white glyphs give a dimensional finish without any icon tile background.
  return (
    <View style={[styles.artwork, { width: size + 10, height: size + 10 }]}>
      <MaterialCommunityIcons name={name} size={size} color={selected ? '#143E9E' : '#7DB4FF'}
        style={styles.artworkBackGlyph} />
      <MaterialCommunityIcons name={name} size={size} color={selected ? '#FFFFFF' : '#1260E4'}
        style={styles.artworkFrontGlyph} />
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

/**
 * Road stripes move only from the distant horizon toward the viewer.
 * Each stripe fades out before its modulo phase resets, hiding the seam.
 * The static bundled photograph stays behind them, so no image jumps backward.
 */
function ForwardRoadMotion({ progress, width, height }: {
  progress: Animated.Value;
  width: number;
  height: number;
}) {
  const horizon = height * 0.38;
  const travel = height - horizon + 65;
  return (
    <View pointerEvents="none" style={styles.roadMarkingLayer}>
      {Array.from({ length: ROAD_DASH_COUNT }, (_, index) => {
        const phase = Animated.modulo(
          Animated.add(progress, index / ROAD_DASH_COUNT), 1,
        );
        const translateY = phase.interpolate({
          inputRange: [0, 1],
          outputRange: [0, travel],
        });
        const size = phase.interpolate({
          inputRange: [0, 1],
          outputRange: [0.18, 1.85],
        });
        const opacity = phase.interpolate({
          inputRange: [0, 0.11, 0.67, 0.88, 1],
          outputRange: [0, 0.31, 0.36, 0.12, 0],
        });
        return ([-1, 1] as const).map((side) => {
          const x = phase.interpolate({
            inputRange: [0, 1],
            outputRange: [side * width * 0.055, side * width * 0.245],
          });
          return (
            <Animated.View
              key={`${index}-${side}`}
              style={[styles.roadDash, {
                top: horizon,
                left: width / 2 - 4,
                opacity,
                transform: [
                  { translateY },
                  { translateX: x },
                  { scaleX: size },
                  { scaleY: size },
                ],
              }]}
            />
          );
        });
      })}
    </View>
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

export function PartnerOpeningAnimation({ onFinished }: { onFinished?: () => void }) {
  const { status: sessionStatus } = usePartnerSession();
  const { isOffline } = usePartnerNetwork();
  const [show, setShow] = useState(() => !playedInThisRuntime);
  const [introComplete, setIntroComplete] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [slowLoading, setSlowLoading] = useState(false);
  const [active, setActive] = useState(0);
  const finishedNotified = useRef(false);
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
    const carouselTimers: ReturnType<typeof setTimeout>[] = [];
    let drive: Animated.CompositeAnimation | undefined;
    let bounce: Animated.CompositeAnimation | undefined;
    let entrance: Animated.CompositeAnimation | undefined;
    let move: Animated.CompositeAnimation | undefined;
    // Three smooth moves; Renewals (index 3) remains selected until the intro fades out.

    void AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((reduce) => {
      if (!live) return;
      setReducedMotion(reduce);
      if (!reduce) {
        // Constant forward flow: one-way linear phases; opacity hides every reset seam.
        drive = Animated.loop(Animated.timing(roadDrive, {
          toValue: 1, duration: ROAD_FLOW_MS, easing: Easing.linear,
          useNativeDriver: true, isInteraction: false,
        }));
        bounce = Animated.loop(Animated.sequence([
          Animated.timing(carDrive, {
            toValue: 1, duration: 1900, easing: Easing.inOut(Easing.sin),
            useNativeDriver: true, isInteraction: false,
          }),
          Animated.timing(carDrive, {
            toValue: 0, duration: 1900, easing: Easing.inOut(Easing.sin),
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
        for (let index = 1; index < SERVICES.length; index += 1) {
          carouselTimers.push(setTimeout(() => {
            if (!live) return;
            move?.stop();
            move = Animated.timing(slideIndex, {
              toValue: index, duration: CAROUSEL_MOVE_MS,
              easing: Easing.inOut(Easing.cubic), useNativeDriver: true,
              isInteraction: false,
            });
            move.start(({ finished }) => {
              if (live && finished) setActive(index);
            });
          }, index * CAROUSEL_STEP_MS));
        }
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
      carouselTimers.forEach(clearTimeout);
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

  // The lock modal is allowed to appear only after the intro has completely faded.
  useEffect(() => {
    if (show || finishedNotified.current) return;
    finishedNotified.current = true;
    onFinished?.();
  }, [show, onFinished]);

  if (!show) return null;

  // Overlay fades at both ends so the one-way zoom can restart invisibly.
  const roadScale = roadDrive.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] });
  const roadY = roadDrive.interpolate({ inputRange: [0, 1], outputRange: [0, 20] });
  const roadFlowOpacity = roadDrive.interpolate({
    inputRange: [0, 0.12, 0.72, 0.94, 1],
    outputRange: [0, 0.16, 0.16, 0.035, 0],
  });
  const carY = carDrive.interpolate({ inputRange: [0, 1], outputRange: [0, -5] });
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
      <Image
        source={road}
        resizeMode="stretch"
        style={[styles.perspectiveRoad, { width, height }]}
      />
      <Animated.Image
        pointerEvents="none"
        source={road}
        resizeMode="stretch"
        style={[styles.perspectiveRoad, {
          width, height, opacity: roadFlowOpacity,
          transform: [{ translateY: roadY }, { scale: roadScale }],
        }]}
      />
      <ForwardRoadMotion progress={roadDrive} width={width} height={height} />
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
  roadMarkingLayer: { ...StyleSheet.absoluteFillObject, overflow: 'hidden' },
  roadDash: {
    position: 'absolute', width: 8, height: 26, borderRadius: 4,
    backgroundColor: '#FFFFFF',
    shadowColor: '#FFFFFF', shadowOpacity: 0.16, shadowRadius: 3,
  },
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
    justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4, paddingVertical: 7,
  },
  floatingCardCompact: { width: 68, minHeight: 83 },
  floatLeft: { left: 8 },
  floatRight: { right: 8 },
  floatingLabel: { color: '#081E4A', fontSize: 11, fontWeight: '800', marginTop: 3, textAlign: 'center' },
  floatingLabelCompact: { fontSize: 9 },
  artwork: { alignItems: 'center', justifyContent: 'center' },
  artworkBackGlyph: { position: 'absolute', transform: [{ translateY: 2 }, { translateX: 1 }] },
  artworkFrontGlyph: { textShadowColor: 'rgba(8,53,138,0.26)', textShadowRadius: 3 },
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
