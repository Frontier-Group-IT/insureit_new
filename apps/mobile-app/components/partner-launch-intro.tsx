import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo, Animated, Easing, Image, StyleSheet, Text,
  useWindowDimensions, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandLogo } from '@/components/first-look';

// These are the exact blue Suzuki and road assets supplied for the Partner intro.
// The binary files must accompany this source change before CI can pass.
const blueSuzuki = require('../assets/partner-intro/blue-suzuki-rear.png');
const realRoad = require('../assets/partner-intro/road-aerial.jpg');

let introPlayedThisLaunch = false;
const INTRO_MS = 2300;

export function PartnerLaunchIntro() {
  const [visible, setVisible] = useState(() => !introPlayedThisLaunch);
  const { height, width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const roadTravel = useRef(new Animated.Value(0)).current;
  const carEntry = useRef(new Animated.Value(0)).current;
  const contentOpacity = useRef(new Animated.Value(0)).current;
  const bubbleEntry = useRef(new Animated.Value(0)).current;
  const finishOpacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!visible) return;
    introPlayedThisLaunch = true;
    let alive = true;
    let finishTimer: ReturnType<typeof setTimeout> | undefined;

    async function start() {
      const reduceMotion = await AccessibilityInfo.isReduceMotionEnabled().catch(() => false);
      if (!alive) return;
      if (reduceMotion) {
        setVisible(false);
        return;
      }
      Animated.parallel([
        Animated.timing(roadTravel, {
          toValue: 1, duration: INTRO_MS, easing: Easing.linear, useNativeDriver: true,
        }),
        Animated.spring(carEntry, {
          toValue: 1, speed: 10, bounciness: 4, useNativeDriver: true,
        }),
        Animated.timing(contentOpacity, {
          toValue: 1, duration: 340, easing: Easing.out(Easing.quad), useNativeDriver: true,
        }),
        Animated.timing(bubbleEntry, {
          toValue: 1, duration: 680, delay: 360, easing: Easing.out(Easing.cubic), useNativeDriver: true,
        }),
      ]).start();

      finishTimer = setTimeout(() => {
        Animated.timing(finishOpacity, {
          toValue: 0, duration: 240, easing: Easing.inOut(Easing.quad), useNativeDriver: true,
        }).start(({ finished }) => { if (alive && finished) setVisible(false); });
      }, INTRO_MS - 240);
    }
    void start();
    return () => {
      alive = false;
      if (finishTimer) clearTimeout(finishTimer);
      roadTravel.stopAnimation();
      carEntry.stopAnimation();
      contentOpacity.stopAnimation();
      bubbleEntry.stopAnimation();
      finishOpacity.stopAnimation();
    };
  }, [visible, roadTravel, carEntry, contentOpacity, bubbleEntry, finishOpacity]);

  if (!visible) return null;

  const carWidth = Math.min(width * 0.81, 350);
  const roadTranslate = roadTravel.interpolate({ inputRange: [0, 1], outputRange: [-175, -10] });
  const carTranslate = carEntry.interpolate({ inputRange: [0, 1], outputRange: [52, 0] });
  const carScale = carEntry.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1] });
  const bubbleTranslate = bubbleEntry.interpolate({ inputRange: [0, 1], outputRange: [20, 0] });

  return (
    <Animated.View
      style={[styles.overlay, { opacity: finishOpacity }]}
      accessibilityLabel="INSUREIT Partner App opening animation"
    >
      <Animated.Image
        source={realRoad} resizeMode="stretch"
        style={[styles.road, { height: height + 360, transform: [{ translateY: roadTranslate }] }]}
      />
      <View style={styles.roadWash} />
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 26) + 14 }]}>
        <View style={styles.brandPanel}><BrandLogo width={178} /></View>
        <Text style={styles.headerSub}>YOUR SAFETY, OUR PROMISE</Text>
      </View>
      <Animated.View style={[styles.vehicleShell, {
        top: Math.max(height * 0.39, 248), left: (width - carWidth) / 2,
        width: carWidth, height: carWidth * 0.84,
        opacity: contentOpacity, transform: [{ translateY: carTranslate }, { scale: carScale }],
      }]}>
        <Image source={blueSuzuki} resizeMode="contain" style={styles.vehicle} accessible accessibilityLabel="Blue Suzuki car" />
      </Animated.View>
      <Animated.View style={[styles.serviceChip, styles.chipLeft, {
        top: height * 0.28, opacity: bubbleEntry, transform: [{ translateY: bubbleTranslate }],
      }]}>
        <MaterialCommunityIcons name="shield-check-outline" size={19} color="#0B63CE" />
        <Text style={styles.chipText}>Insurance</Text>
      </Animated.View>
      <Animated.View style={[styles.serviceChip, styles.chipRight, {
        top: height * 0.33, opacity: bubbleEntry, transform: [{ translateY: bubbleTranslate }],
      }]}>
        <MaterialCommunityIcons name="file-document-check-outline" size={19} color="#138569" />
        <Text style={styles.chipText}>Policies</Text>
      </Animated.View>
      <Animated.View style={[styles.serviceChip, styles.chipLeft, {
        top: height * 0.66, opacity: bubbleEntry, transform: [{ translateY: bubbleTranslate }],
      }]}>
        <MaterialCommunityIcons name="calendar-refresh" size={19} color="#7E4CC4" />
        <Text style={styles.chipText}>Renewals</Text>
      </Animated.View>
      <Animated.View style={[styles.serviceChip, styles.chipRight, {
        top: height * 0.71, opacity: bubbleEntry, transform: [{ translateY: bubbleTranslate }],
      }]}>
        <MaterialCommunityIcons name="chart-line" size={19} color="#BA6917" />
        <Text style={styles.chipText}>Business</Text>
      </Animated.View>
      <View style={[styles.footer, { bottom: Math.max(insets.bottom + 18, 30) }]}>
        <View style={styles.footerPill}>
          <MaterialCommunityIcons name="shield-star-outline" size={18} color="#071D49" />
          <Text style={styles.footerText}>INSUREIT PARTNER</Text>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, zIndex: 30000, elevation: 30000, backgroundColor: '#F3F7FC', overflow: 'hidden' },
  road: { position: 'absolute', width: '100%', top: 0, left: 0 },
  roadWash: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(244,248,255,0.16)' },
  header: { position: 'absolute', alignItems: 'center', top: 0, left: 0, right: 0 },
  brandPanel: { borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.94)', paddingVertical: 7, paddingLeft: 9, paddingRight: 14, alignItems: 'center' },
  headerSub: { overflow: 'hidden', marginTop: 10, borderRadius: 12, paddingHorizontal: 15, paddingVertical: 5, backgroundColor: 'rgba(255,255,255,0.93)', color: '#071D49', fontWeight: '900', fontSize: 10, letterSpacing: 0.7 },
  vehicleShell: { position: 'absolute' },
  vehicle: { width: '100%', height: '100%' },
  serviceChip: { position: 'absolute', flexDirection: 'row', gap: 5, alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.97)', borderRadius: 22, paddingHorizontal: 10, paddingVertical: 8, shadowColor: '#071D49', shadowOpacity: 0.17, shadowRadius: 8, elevation: 5 },
  chipLeft: { left: 10 },
  chipRight: { right: 10 },
  chipText: { fontWeight: '800', fontSize: 12, color: '#172C50' },
  footer: { position: 'absolute', alignSelf: 'center' },
  footerPill: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 24, paddingHorizontal: 16, paddingVertical: 9, backgroundColor: 'rgba(255,255,255,0.95)' },
  footerText: { color: '#071D49', letterSpacing: 1, fontSize: 11, fontWeight: '900' },
});
