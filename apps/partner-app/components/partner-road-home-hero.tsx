import { useIsFocused } from '@react-navigation/native';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

const road = require('../assets/partner-intro/road-perspective-IMAGEEE.jpeg');
const car = require('../assets/partner-intro/blue-suzuki-rear-transparent.png');
const greenery = require('../assets/partner-intro/road-aerial-no-centerline.png');

/**
 * Purely decorative Partner Home hero. Keep all existing policy/business data,
 * navigation and permissions outside this component.
 */
export function PartnerRoadHomeHero() {
  const focused = useIsFocused();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const [reduceMotion, setReduceMotion] = useState(true);
  const roadProgress = useRef(new Animated.Value(0)).current;
  const carProgress = useRef(new Animated.Value(0)).current;
  const width = Math.max(260, windowWidth - 32);
  const height = Math.min(360, Math.max(265, windowHeight * 0.37));
  const carWidth = Math.min(width * 0.52, 212);

  useEffect(() => {
    let alive = true;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => { if (alive) setReduceMotion(v); })
      .catch(() => { if (alive) setReduceMotion(true); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!focused || reduceMotion) {
      roadProgress.setValue(0);
      carProgress.setValue(0);
      return;
    }
    const drive = Animated.loop(Animated.sequence([
      Animated.timing(roadProgress, {
        toValue: 1, duration: 2500, easing: Easing.inOut(Easing.sin),
        useNativeDriver: true, isInteraction: false,
      }),
      Animated.timing(roadProgress, {
        toValue: 0, duration: 2500, easing: Easing.inOut(Easing.sin),
        useNativeDriver: true, isInteraction: false,
      }),
    ]));
    const vehicle = Animated.loop(Animated.sequence([
      Animated.timing(carProgress, {
        toValue: 1, duration: 1400, easing: Easing.inOut(Easing.sin),
        useNativeDriver: true, isInteraction: false,
      }),
      Animated.timing(carProgress, {
        toValue: 0, duration: 1400, easing: Easing.inOut(Easing.sin),
        useNativeDriver: true, isInteraction: false,
      }),
    ]));
    drive.start();
    vehicle.start();
    return () => { drive.stop(); vehicle.stop(); };
  }, [focused, reduceMotion, roadProgress, carProgress]);

  const zoom = roadProgress.interpolate({ inputRange: [0, 1], outputRange: [1, 1.04] });
  const roadY = roadProgress.interpolate({ inputRange: [0, 1], outputRange: [0, 6] });
  const carY = carProgress.interpolate({ inputRange: [0, 1], outputRange: [0, -4] });
  const treeEdge = width * 0.12;

  return (
    <View style={[styles.hero, { width, height }]}>
      <Animated.Image
        source={road} resizeMode="stretch"
        style={[styles.road, { width, height, transform: [{ translateY: roadY }, { scale: zoom }] }]}
      />
      <View style={[styles.treeClip, { width: treeEdge, height: height * 0.31, left: 0 }]}>
        <Image source={greenery} resizeMode="stretch" style={{ position: 'absolute', left: 0, top: 0, width, height }} />
      </View>
      <View style={[styles.treeClip, { width: treeEdge, height: height * 0.31, right: 0 }]}>
        <Image source={greenery} resizeMode="stretch" style={{ position: 'absolute', right: 0, top: 0, width, height }} />
      </View>
      <View style={styles.brand}>
        <Text style={styles.brandTitle}>INSUREIT PARTNER</Text>
        <Text style={styles.brandSub}>YOUR SAFETY, OUR PROMISE</Text>
      </View>
      <Animated.View style={[styles.vehicleHolder, {
        width: carWidth, height: carWidth * 0.86, left: (width - carWidth) / 2,
        top: height * 0.47,
        transform: [{ translateY: carY }],
      }]}>
        <View style={styles.shadow} />
        <Image source={car} resizeMode="contain" style={styles.car} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    position: 'relative', overflow: 'hidden', borderRadius: 22,
    backgroundColor: '#FFFFFF', marginBottom: 16,
  },
  road: { position: 'absolute', top: 0, left: 0 },
  treeClip: { position: 'absolute', top: 0, overflow: 'hidden' },
  brand: { position: 'absolute', top: 24, alignSelf: 'center', alignItems: 'center' },
  brandTitle: { color: '#071D49', fontSize: 17, fontWeight: '900', letterSpacing: 1 },
  brandSub: { marginTop: 3, color: '#23375A', fontSize: 9, fontWeight: '800', letterSpacing: 0.6 },
  vehicleHolder: { position: 'absolute' },
  car: { width: '100%', height: '100%' },
  shadow: {
    position: 'absolute', bottom: '5%', left: '18%', right: '18%',
    height: 16, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.24)',
  },
});
