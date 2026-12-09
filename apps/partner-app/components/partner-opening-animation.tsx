import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo, Animated, Easing, Image, StyleSheet, Text, useWindowDimensions, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// All launch artwork is bundled locally and stays specific to the Partner app.
const partnerLogo = require('../assets/partner-app-icon.jpg');
const car = require('../assets/partner-intro/blue-suzuki-rear-transparent.png');
const road = require('../assets/partner-intro/road-aerial-no-centerline.png');

const SERVICES = [
  { label: 'Insurance', icon: 'shield-car' },
  { label: 'Policies', icon: 'file-document-outline' },
  { label: 'Claims', icon: 'clipboard-check-outline' },
  { label: 'Renewals', icon: 'calendar-sync-outline' },
  { label: 'Business', icon: 'chart-line' },
] as const;

const INTRO_MS = 3500;
const CARD_STEP = 78;
const CARD_WIDTH = 68;
const CAROUSEL_TICK_MS = 575;
let playedInThisRuntime = false;

export function PartnerOpeningAnimation() {
  const [show, setShow] = useState(() => !playedInThisRuntime);
  const [active, setActive] = useState(0);
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const roadMotion = useRef(new Animated.Value(0)).current;
  const carEntry = useRef(new Animated.Value(0)).current;
  const labelOpacity = useRef(new Animated.Value(0)).current;
  const fadeOut = useRef(new Animated.Value(1)).current;
  const slideIndex = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!show) return;
    playedInThisRuntime = true;
    let alive = true;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let interval: ReturnType<typeof setInterval> | undefined;
    let step = 0;
    const animations: Animated.CompositeAnimation[] = [];

    void AccessibilityInfo.isReduceMotionEnabled().then((reduceMotion) => {
      if (!alive) return;
      if (reduceMotion) {
        setShow(false);
        return;
      }
      const start = Animated.parallel([
        Animated.timing(roadMotion, {
          toValue: 1, duration: INTRO_MS, easing: Easing.linear, useNativeDriver: true,
        }),
        Animated.spring(carEntry, {
          toValue: 1, bounciness: 3, speed: 9, useNativeDriver: true,
        }),
        Animated.timing(labelOpacity, {
          toValue: 1, delay: 320, duration: 320, useNativeDriver: true,
        }),
      ]);
      animations.push(start);
      start.start();

      // Highlight one item at a time while the strip travels horizontally.
      interval = setInterval(() => {
        if (!alive || step >= SERVICES.length - 1) {
          if (interval) clearInterval(interval);
          return;
        }
        step += 1;
        setActive(step);
        const shift = Animated.timing(slideIndex, {
          toValue: step, duration: 440, easing: Easing.inOut(Easing.cubic), useNativeDriver: true,
        });
        animations.push(shift);
        shift.start();
      }, CAROUSEL_TICK_MS);

      timeout = setTimeout(() => {
        const outro = Animated.timing(fadeOut, {
          toValue: 0, duration: 250, useNativeDriver: true,
        });
        animations.push(outro);
        outro.start(({ finished }) => {
          if (alive && finished) setShow(false);
        });
      }, INTRO_MS - 250);
    }).catch(() => {
      if (alive) setShow(false);
    });

    return () => {
      alive = false;
      if (timeout) clearTimeout(timeout);
      if (interval) clearInterval(interval);
      animations.forEach((animation) => animation.stop());
    };
  }, [show, roadMotion, carEntry, labelOpacity, fadeOut, slideIndex]);

  if (!show) return null;

  const roadShift = roadMotion.interpolate({ inputRange: [0, 1], outputRange: [0, height] });
  const carTranslate = carEntry.interpolate({ inputRange: [0, 1], outputRange: [45, 0] });
  const carScale = carEntry.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] });
  const slideTranslate = slideIndex.interpolate({
    inputRange: [0, SERVICES.length - 1],
    outputRange: [0, -(SERVICES.length - 1) * CARD_STEP],
  });
  const carWidth = Math.min(width * 0.78, 335);
  const carouselBottom = Math.max(insets.bottom + 18, 32);
  const carouselHeight = 147;
  const carouselTop = height - carouselBottom - carouselHeight;
  const carTop = Math.max(220, Math.min(height * 0.38, carouselTop - carWidth * 0.84 - 10));
  const centerStart = (width - CARD_WIDTH) / 2;

  return (
    <Animated.View
      style={[styles.overlay, { opacity: fadeOut }]}
      accessibilityLabel="INSUREIT Partner opening animation"
    >
      <Animated.View style={[styles.roadStrip, {
        height: height * 2, top: -height, transform: [{ translateY: roadShift }],
      }]}>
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
        left: (width - carWidth) / 2, top: carTop,
        transform: [{ translateY: carTranslate }, { scale: carScale }],
      }]}>
        <Image source={car} resizeMode="contain" style={styles.vehicle} />
      </Animated.View>

      <Animated.View style={[styles.carouselPanel, { bottom: carouselBottom, opacity: labelOpacity }]}>
        <View style={styles.carouselClip}>
          <Animated.View
            style={[styles.carouselStrip, {
              left: centerStart,
              transform: [{ translateX: slideTranslate }],
            }]}
          >
            {SERVICES.map((service, i) => {
              const selected = active === i;
              return (
                <View key={service.label} style={styles.serviceSlot}>
                  <View style={[styles.serviceCard, selected && styles.serviceCardSelected]}>
                    <MaterialCommunityIcons
                      name={service.icon}
                      size={selected ? 31 : 26}
                      color={selected ? '#FFFFFF' : '#E4EAF5'}
                    />
                  </View>
                  <Text style={[styles.serviceLabel, selected && styles.serviceLabelSelected]} numberOfLines={1}>
                    {service.label}
                  </Text>
                </View>
              );
            })}
          </Animated.View>
        </View>
        <View style={styles.carouselFooter}>
          <MaterialCommunityIcons name="shield-check-outline" size={14} color="#071D49" />
          <Text style={styles.footerText}>INSUREIT PARTNER · YOUR SAFETY, OUR PROMISE</Text>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject, backgroundColor: '#F6FAFF', overflow: 'hidden',
    zIndex: 30000, elevation: 30000,
  },
  roadStrip: { position: 'absolute', left: 0, right: 0 },
  header: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  brandMark: { width: 65, height: 65, borderRadius: 18, marginBottom: 5 },
  logo: {
    fontSize: 38, color: '#071D49', fontWeight: '900',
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
  vehicleBox: { position: 'absolute' },
  vehicle: { width: '100%', height: '100%' },
  carouselPanel: {
    position: 'absolute', left: 0, right: 0, height: 147,
    backgroundColor: 'rgba(255,255,255,0.95)', paddingTop: 11,
    borderRadius: 20, overflow: 'hidden',
  },
  carouselClip: { width: '100%', height: 103, overflow: 'hidden' },
  carouselStrip: { position: 'absolute', top: 0, flexDirection: 'row' },
  serviceSlot: { width: CARD_WIDTH, marginRight: CARD_STEP - CARD_WIDTH, alignItems: 'center' },
  serviceCard: {
    width: 64, height: 69, borderRadius: 15,
    backgroundColor: '#586B89', justifyContent: 'center', alignItems: 'center',
  },
  serviceCardSelected: { backgroundColor: '#3164F2', transform: [{ scale: 1.06 }] },
  serviceLabel: {
    marginTop: 5, color: '#566579', fontSize: 10, fontWeight: '600', textAlign: 'center',
  },
  serviceLabelSelected: { color: '#204AC2', fontWeight: '900' },
  carouselFooter: {
    alignSelf: 'center', flexDirection: 'row', gap: 6, alignItems: 'center',
    paddingHorizontal: 11, paddingVertical: 5,
    borderRadius: 12, borderColor: '#E6EBF3', borderWidth: 1,
  },
  footerText: { color: '#071D49', fontSize: 9, fontWeight: '700', letterSpacing: 0.15 },
});
