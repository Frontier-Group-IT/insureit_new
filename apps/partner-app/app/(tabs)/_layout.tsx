import { useEffect, useRef, type ComponentProps } from 'react';
import { Redirect, Tabs } from 'expo-router';
import { AccessibilityInfo, ActivityIndicator, Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { canPartnerAccess } from '@/lib/partner-permissions';
import { partnerTheme } from '@/lib/theme';
import { usePartnerSession } from '@/providers/partner-session-provider';

type IconName = ComponentProps<typeof Ionicons>['name'];

export default function PartnerTabsLayout() {
  const { status, context } = usePartnerSession();
  const insets = useSafeAreaInsets();

  if (status === 'loading') {
    return <View style={styles.loading}><ActivityIndicator color={partnerTheme.colors.brand} /></View>;
  }
  if (status === 'signed_out') return <Redirect href="/login" />;
  if (status === 'denied') return <Redirect href="/access-denied" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: '#163F94',
        tabBarInactiveTintColor: '#536781',
        tabBarLabelStyle: styles.label,
        tabBarIconStyle: styles.icon,
        tabBarItemStyle: styles.item,
        // No solid bar panel; real Expo tabs and their permission-scoped routes are unchanged.
        tabBarStyle: [styles.tabBar, { height: 70 + insets.bottom, paddingBottom: 9 + insets.bottom }],
      }}
    >
      <Tabs.Screen name="index" options={{ href: canPartnerAccess(context, "view_dashboard") ? undefined : null, title: 'Home', tabBarIcon: tabIcon('home-outline', 'home') }} />
      <Tabs.Screen name="business" options={{ href: canPartnerAccess(context, "view_dashboard") ? undefined : null, title: 'Business', tabBarIcon: tabIcon('briefcase-outline', 'briefcase') }} />
      <Tabs.Screen name="policies" options={{ href: canPartnerAccess(context, "view_policies") ? undefined : null, title: 'Policies', tabBarIcon: tabIcon('document-text-outline', 'document-text') }} />
      <Tabs.Screen name="claims" options={{ href: canPartnerAccess(context, "view_claims") ? undefined : null, title: 'Claims', tabBarIcon: tabIcon('shield-outline', 'shield') }} />
      <Tabs.Screen name="more" options={{ title: 'More', tabBarIcon: tabIcon('grid-outline', 'grid') }} />
    </Tabs>
  );
}

function tabIcon(inactive: IconName, active: IconName) {
  return function PartnerTabIcon({ focused }: { color: string; size: number; focused: boolean }) {
    return <AnimatedTabIcon inactive={inactive} active={active} focused={focused} />;
  };
}

function AnimatedTabIcon({
  inactive, active, focused,
}: { inactive: IconName; active: IconName; focused: boolean }) {
  const progress = useRef(new Animated.Value(focused ? 1 : 0)).current;

  useEffect(() => {
    let alive = true;
    let animation: Animated.CompositeAnimation | undefined;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (!alive) return;
      if (reduce) {
        progress.setValue(focused ? 1 : 0);
        return;
      }
      animation = Animated.timing(progress, {
        toValue: focused ? 1 : 0, duration: 240,
        easing: Easing.out(Easing.cubic), useNativeDriver: true,
      });
      animation.start();
    }).catch(() => progress.setValue(focused ? 1 : 0));
    return () => { alive = false; animation?.stop(); };
  }, [progress, focused]);

  const scale = progress.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1.1] });
  const haloScale = progress.interpolate({ inputRange: [0, 1], outputRange: [0.68, 1.28] });

  return (
    <View style={styles.iconWrap}>
      <Animated.View style={[styles.glow, {
        opacity: progress, transform: [{ scale: haloScale }],
      }]} />
      <Animated.View style={[
        styles.iconCircle, focused && styles.iconCircleActive,
        { transform: [{ scale }] },
      ]}>
        <Ionicons
          name={focused ? active : inactive}
          color={focused ? '#FFFFFF' : '#334C70'}
          size={focused ? 24 : 22}
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    backgroundColor: partnerTheme.colors.canvas,
  },
  tabBar: {
    paddingTop: 9,
    borderTopWidth: 0,
    backgroundColor: 'transparent',
    elevation: 0,
    shadowOpacity: 0,
  },
  item: { minHeight: partnerTheme.control.minTouchTarget, paddingTop: 0 },
  icon: { marginTop: -3 },
  iconWrap: { width: 54, height: 46, alignItems: 'center', justifyContent: 'center' },
  glow: {
    width: 51, height: 51, borderRadius: 26, position: 'absolute',
    backgroundColor: 'rgba(50,104,244,0.23)',
  },
  iconCircle: {
    width: 43, height: 43, borderRadius: 22,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  iconCircleActive: {
    backgroundColor: '#3164F2',
    shadowColor: '#3164F2', shadowOpacity: 0.43, shadowRadius: 9, elevation: 7,
  },
  label: {
    marginTop: 0, fontSize: 9.25, lineHeight: 12,
    fontWeight: Platform.OS === 'ios' ? '600' : '700',
  },
});
