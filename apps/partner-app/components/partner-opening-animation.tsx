import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo, Animated, Easing, Image, StyleSheet, Text, useWindowDimensions, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Uploaded by the project owner. Bundled locally for offline use.
// Use a transparent cutout of the owner's blue Suzuki over the unchanged real road.
const partnerLogo = require('../assets/partner-app-icon.jpg');
const car = require('../assets/partner-intro/blue-suzuki-rear-transparent.png');
const road = require('../assets/partner-intro/road-aerial.jpeg');

let playedInThisRuntime = false;
const DURATION_MS = 2300;

export function PartnerOpeningAnimation() {
  const [show, setShow] = useState(() => !playedInThisRuntime);
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const roadMotion = useRef(new Animated.Value(0)).current;
  const carEntry = useRef(new Animated.Value(0)).current;
  const labelOpacity = useRef(new Animated.Value(0)).current;
  const fadeOut = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!show) return;
    playedInThisRuntime = true;
    let alive = true;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const animations: Animated.CompositeAnimation[] = [];

    void AccessibilityInfo.isReduceMotionEnabled().then((reduceMotion) => {
      if (!alive) return;
      if (reduceMotion) {
        setShow(false);
        return;
      }
      const animation = Animated.parallel([
        Animated.timing(roadMotion, { toValue: 1, duration: DURATION_MS, easing: Easing.linear, useNativeDriver: true }),
        Animated.spring(carEntry, { toValue: 1, bounciness: 3, speed: 9, useNativeDriver: true }),
        Animated.timing(labelOpacity, { toValue: 1, delay: 450, duration: 350, useNativeDriver: true }),
      ]);
      animations.push(animation);
      animation.start();
      timeout = setTimeout(() => {
        const outro = Animated.timing(fadeOut, { toValue: 0, duration: 240, useNativeDriver: true });
        animations.push(outro);
        outro.start(({ finished }) => {
          if (alive && finished) setShow(false);
        });
      }, DURATION_MS - 240);
    }).catch(() => {
      if (alive) setShow(false);
    });

    return () => {
      alive = false;
      if (timeout) clearTimeout(timeout);
      animations.forEach((animation) => animation.stop());
    };
  }, [show, roadMotion, carEntry, labelOpacity, fadeOut]);

  if (!show) return null;

  const roadShift = roadMotion.interpolate({ inputRange: [0, 1], outputRange: [0, height] });
  const carTranslate = carEntry.interpolate({ inputRange: [0, 1], outputRange: [45, 0] });
  const carScale = carEntry.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] });
  const carWidth = Math.min(width * 0.78, 335);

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
        left: (width - carWidth) / 2, top: Math.max(220, height * 0.38),
        transform: [{ translateY: carTranslate }, { scale: carScale }],
      }]}>
        <Image source={car} resizeMode="contain" style={styles.vehicle} />
      </Animated.View>
      <Animated.View style={[styles.feature, styles.featureLeft, { top: height * 0.29, opacity: labelOpacity }]}>
        <Text style={styles.featureText}>🛡 Insurance</Text>
      </Animated.View>
      <Animated.View style={[styles.feature, styles.featureRight, { top: height * 0.35, opacity: labelOpacity }]}>
        <Text style={styles.featureText}>📄 Policies</Text>
      </Animated.View>
      <Animated.View style={[styles.feature, styles.featureLeft, { top: height * 0.69, opacity: labelOpacity }]}>
        <Text style={styles.featureText}>↻ Renewals</Text>
      </Animated.View>
      <Animated.View style={[styles.feature, styles.featureRight, { top: height * 0.75, opacity: labelOpacity }]}>
        <Text style={styles.featureText}>📈 Business</Text>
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
  feature: { position: 'absolute', borderRadius: 20, paddingHorizontal: 9, paddingVertical: 9, backgroundColor: 'rgba(255,255,255,0.96)', elevation: 4, shadowColor: '#071D49', shadowOpacity: 0.14, shadowRadius: 8 },
  featureLeft: { left: 7 },
  featureRight: { right: 7 },
  featureText: { color: '#071D49', fontWeight: '800', fontSize: 12 },
});
