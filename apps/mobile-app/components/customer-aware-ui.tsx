import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SupportArtwork } from '@/components/customer-support-artwork';
import { useLocalSearchParams, usePathname, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  Children,
  isValidElement,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  type GestureResponderEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { InlineSelectorScrollContext, VehicleSelectorOverlayContext, type VehicleOverlayBounds, type VehicleOverlayEntry } from '@/components/anchored-search-select';
import { CustomerAccountSwitcherButton } from '@/components/customer-account-switcher';
import { BrandLogo } from '@/components/first-look';
import { CustomerRegisterEmptyState } from '@/components/customer-register-empty-state';
import { CustomerPageSkeleton } from '@/components/customer-page-skeleton';
import { NotificationBell } from '@/components/realtime-notifications';
import { getCurrentSession, getProfile } from '@/lib/auth';
import {
  getSelectedCustomerContext,
  isPortfolioCustomerContext,
  type CustomerAccountContext,
} from '@/lib/customer-context';
import { palette, roleTheme } from '@/lib/theme';
import {
  LoadingState as BaseLoadingState,
  Screen as BaseScreen,
  UniversalBottomTabs as BaseUniversalBottomTabs,
  styles as baseStyles,
} from './ui';

export {
  Button,
  Card,
  EmptyState,
  Message,
  NavLink,
  Row,
  TextField,
  UniversalBottomTabs,
  colors,
  styles,
} from './ui';

type LoadingStateProps = ComponentProps<typeof BaseLoadingState>;
type ScreenProps = ComponentProps<typeof BaseScreen>;
type SplitChildren = { floating: ReactNode[]; sticky: ReactNode[]; body: ReactNode[] };

export function LoadingState({ label }: LoadingStateProps) {
  const pathname = usePathname();
  if (pathname.startsWith('/customer')) {
    return <CustomerPageSkeleton pathname={pathname} label={label} />;
  }
  return <BaseLoadingState label={label} />;
}

export function Screen(props: ScreenProps) {
  const pathname = usePathname();
  const { children } = props;
  const loadingOnly = isValidElement(children) && children.type === LoadingState;

  if (!pathname.startsWith('/customer')) {
    if (!loadingOnly) return <BaseScreen {...props} />;
    const loadingProps = children.props as LoadingStateProps;
    return (
      <BaseScreen {...props}>
        <BaseLoadingState label={loadingProps.label} />
      </BaseScreen>
    );
  }

  const loadingProps = loadingOnly ? (children.props as LoadingStateProps) : null;
  return (
    <CustomerFixedScreen {...props}>
      {loadingOnly ? <CustomerPageSkeleton pathname={pathname} label={loadingProps?.label} /> : children}
    </CustomerFixedScreen>
  );
}

function CustomerFixedScreen({
  title,
  subtitle,
  children,
  showTitleHeader = true,
  showBackNavigation = true,
  topSpacing = 'default',
  connectCustomerHeader = false,
  showVerticalScrollIndicator = false,
  keyboardLayout = 'automatic',
  pinnedCustomerTitle,
}: ScreenProps) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useLocalSearchParams();
  const insets = useSafeAreaInsets();
  const [profileInitial, setProfileInitial] = useState('I');
  const [customerContext, setCustomerContext] = useState<CustomerAccountContext | null | undefined>(undefined);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [selectorScrollOffset, setSelectorScrollOffset] = useState(0);
  const addPolicyPage = pathname === '/customer/add-policy';
  const stablePolicySelector = addPolicyPage && keyboardLayout === 'stable';
  const addVehiclePage = pathname === '/customer/add-vehicle';
  const stableVehicleSelector = pathname === '/customer/add-vehicle' && keyboardLayout === 'stable';
  const trackSelectorScroll = addPolicyPage || addVehiclePage;
  const stableSelector = stablePolicySelector || stableVehicleSelector;
  const showBackButton = showBackNavigation && pathname !== '/customer/home';
  const loadingOnly = isValidElement(children) && children.type === CustomerPageSkeleton;
  const split = useMemo(
    () => splitCustomerChildren(pathname, children, Boolean(showTitleHeader), loadingOnly),
    [children, loadingOnly, pathname, showTitleHeader],
  );
  const whiteRegisterPage = ['/customer/policies', '/customer/vehicles', '/customer/claims'].includes(pathname);
  const fullRegisterEmpty = split.body.some(child => isValidElement(child) && child.type === CustomerRegisterEmptyState);
  // Vehicle Details places its full-width hero directly beneath the 58pt customer header.
  // Other customer pages keep their existing top-spacing behavior.
  const connectedVehicleHero = pathname === '/customer/vehicle-detail' && connectCustomerHeader && !showTitleHeader;
  const vehicleDetailPage = pathname === '/customer/vehicle-detail';
  const profilePage = normalizeCustomerListPath(pathname) === '/customer/profile';
  const legalDocumentPage = pathname.startsWith('/customer/legal/') && !showTitleHeader && !loadingOnly;
  const fixedTopPadding = insets.top + (connectedVehicleHero || legalDocumentPage ? 58 : topPaddingFor(topSpacing));

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const session = await getCurrentSession();
        if (!session?.user || !active) return;
        const [profile, context] = await Promise.all([
          getProfile(session.user.id),
          getSelectedCustomerContext(),
        ]);
        if (!active) return;
        setProfileInitial(initialFor(profile?.full_name ?? session.user.email ?? 'InsureIT'));
        setCustomerContext(context);
      } catch {
        if (active) {
          setProfileInitial('I');
          setCustomerContext(null);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [pathname]);

  useEffect(() => {
    const showSubscription = Keyboard.addListener('keyboardDidShow', (event) => { setKeyboardVisible(true); if (addPolicyPage) setKeyboardHeight(event.endCoordinates.height); });
    const hideSubscription = Keyboard.addListener('keyboardDidHide', () => { setKeyboardVisible(false); if (addPolicyPage) setKeyboardHeight(0); });
    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, [addPolicyPage]);

  // This is the actual Customer screen wrapper for '@/components/ui' imports.
  // Keep these logs limited to Start Claim and never include navigation params.
  function traceStartClaimTouch(region: string, event: GestureResponderEvent) {
    if (pathname !== '/customer/start-claim') return;
    const { pageX, pageY } = event.nativeEvent;
    console.warn('[claim-navigation] live-customer-screen-touch', {
      region, x: Math.round(pageX), y: Math.round(pageY),
    });
  }

  function openDashboard() {
    if (pathname === '/customer/start-claim') {
      console.warn('[claim-navigation] replace-caller', {
        source: 'customer-fixed-screen-brand',
        destination: '/customer/home',
      });
    }
    router.replace('/customer/home');
  }

  function openBack() {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    if (pathname === '/customer/start-claim') {
      console.warn('[claim-navigation] replace-caller', {
        source: 'customer-fixed-screen-back-fallback',
        destination: '/customer/home',
      });
    }
    router.replace(customerBackTarget(pathname, params, customerContext) as never);
  }

  return (
    <>
      <StatusBar style="light" backgroundColor={palette.navy} />
      <SafeAreaView style={[baseStyles.safeArea, (vehicleDetailPage || addPolicyPage || whiteRegisterPage || profilePage) && localStyles.whiteSurface]} edges={[]}>
        {!vehicleDetailPage && !profilePage && !whiteRegisterPage ? <>
          <View pointerEvents="none" style={baseStyles.backdropTop} />
          <View pointerEvents="none" style={baseStyles.backdropBand} />
        </> : null}
        <View
          pointerEvents="none"
          style={[baseStyles.customerHeaderContentDimmer, { height: insets.top + 58 }]}
        />

        <View
          style={[baseStyles.fixedBrandRow, baseStyles.customerFixedBrandRow, { top: insets.top }]}
          onTouchStart={(event) => traceStartClaimTouch('fixed-header', event)}
        >
          {showBackButton ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Go back"
              onPress={openBack}
              style={[baseStyles.backButton, baseStyles.customerBackButton]}
            >
              {pathname === '/customer/support' ? <SupportArtwork kind="back" size={25} /> : <MaterialCommunityIcons name="chevron-left" size={25} color="#FFFFFF" />}
            </Pressable>
          ) : null}
          <View style={baseStyles.fixedBrandSlot}>
            {pathname === '/customer/start-claim' ? (
              // V6 Android trace: 8/8 unwanted Home redirects came from the live
              // fixed-header logo Pressable, including touches well below the header.
              // Keep its appearance but remove the responder on Start Claim only.
              <View pointerEvents="none" style={baseStyles.fixedBrandStatic}>
                <BrandLogo width={132} inverse />
              </View>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open dashboard"
                onPressIn={(event) => traceStartClaimTouch('fixed-header-logo-press-in', event)}
                onPress={openDashboard}
                style={baseStyles.fixedBrandPressable}
              >
                <BrandLogo width={132} inverse />
              </Pressable>
            )}
          </View>
          <View style={baseStyles.customerBellShell}>
            <NotificationBell color="#FFFFFF" />
          </View>
          <CustomerAccountSwitcherButton initial={profileInitial} />
        </View>

        <KeyboardAvoidingView behavior={Platform.OS === 'ios' && !stableSelector ? 'padding' : undefined} style={baseStyles.keyboard}>
          <View
            style={[localStyles.fixedPageArea, (vehicleDetailPage || addPolicyPage || whiteRegisterPage || profilePage) && localStyles.whiteSurface, profilePage && localStyles.profileFixedPageArea, { paddingTop: fixedTopPadding }, addPolicyPage && { paddingTop: insets.top + 58 }]}
            onTouchStart={(event) => traceStartClaimTouch('fixed-page-content', event)}
          >
            {showTitleHeader && !loadingOnly ? (
              <View style={baseStyles.header}>
                <View style={baseStyles.headerTop}>
                  <View style={[baseStyles.headerDot, { backgroundColor: roleTheme.customer.accent }]} />
                  <Text style={baseStyles.roleEyebrow}>Customer</Text>
                </View>
                <Text style={baseStyles.title}>{title}</Text>
                {subtitle ? <Text style={baseStyles.subtitle}>{subtitle}</Text> : null}
              </View>
            ) : null}
            {addPolicyPage && pinnedCustomerTitle ? (
              <View style={localStyles.addPolicyPinnedHeading}>
                <Text accessibilityRole="header" style={localStyles.addPolicyPinnedHeadingText} numberOfLines={1}>{pinnedCustomerTitle}</Text>
              </View>
            ) : null}
            {split.sticky.length ? <View style={[localStyles.stickyStack, (vehicleDetailPage || whiteRegisterPage || profilePage) && localStyles.whiteSurface]}>{split.sticky}</View> : null}
          </View>

          {split.floating}

          <VehicleScrollOverlayHost enabled={addVehiclePage} scrollOffset={selectorScrollOffset}>
          <ScrollView
            onTouchStart={(event) => traceStartClaimTouch('scroll-body', event)}
            style={[baseStyles.screen, (vehicleDetailPage || addPolicyPage || whiteRegisterPage || profilePage) && localStyles.whiteSurface]}
            contentContainerStyle={[
              baseStyles.screenContent,
              localStyles.scrollBody,
              addPolicyPage && localStyles.addPolicyScrollBody,
              profilePage && localStyles.profileScrollBody,
              legalDocumentPage && localStyles.legalScrollBody,
              loadingOnly && localStyles.loadingBody,
              fullRegisterEmpty && localStyles.fullRegisterEmptyBody,
              addVehiclePage && !keyboardVisible && { paddingBottom: 24 },
              stablePolicySelector && Platform.OS === 'android' && keyboardVisible && { paddingBottom: Math.max(156, keyboardHeight + 24) },
            ]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={showVerticalScrollIndicator}
            stickyHeaderIndices={legalDocumentPage ? [0] : undefined}
            automaticallyAdjustKeyboardInsets={!stableSelector}
            onScroll={trackSelectorScroll ? (event) => setSelectorScrollOffset(event.nativeEvent.contentOffset.y) : undefined}
            scrollEventThrottle={trackSelectorScroll ? 16 : undefined}
            removeClippedSubviews={addVehiclePage ? false : undefined}
          >
            {trackSelectorScroll ? <InlineSelectorScrollContext.Provider value={selectorScrollOffset}>{split.body}</InlineSelectorScrollContext.Provider> : split.body}
          </ScrollView>
          </VehicleScrollOverlayHost>

          {!keyboardVisible && customerContext !== undefined ? (
            <BaseUniversalBottomTabs
              role="customer"
              pathname={pathname}
              bottomInset={insets.bottom}
              inFlow={addVehiclePage || fullRegisterEmpty}
              customerContext={customerContext}
            />
          ) : null}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </>
  );
}

// The Add Vehicle scroll body occupies only the space above the real in-flow
// bottom tabs. A separate clipped overlay sibling lets the native ScrollView
// receive gestures everywhere except the menu itself.
function VehicleScrollOverlayHost({ enabled, scrollOffset, children }: { enabled: boolean; scrollOffset: number; children: ReactNode }) {
  if (!enabled) return <>{children}</>;
  return <VehicleScrollOverlayBody scrollOffset={scrollOffset}>{children}</VehicleScrollOverlayBody>;
}

function VehicleScrollOverlayBody({ scrollOffset, children }: { scrollOffset: number; children: ReactNode }) {
  const hostRef = useRef<View>(null);
  const [bounds, setBounds] = useState<VehicleOverlayBounds | null>(null);
  const [entry, setEntry] = useState<VehicleOverlayEntry | null>(null);
  const gesture = useRef<{ x: number; y: number; offset: number; entry: VehicleOverlayEntry | null; moved: boolean } | null>(null);
  const publish = useCallback((next: VehicleOverlayEntry) => setEntry(next), []);
  const clear = useCallback((owner: object) => setEntry(current => current?.owner === owner ? null : current), []);
  const context = useMemo(() => ({ bounds, publish, clear }), [bounds, publish, clear]);
  const measureHost = useCallback(() => {
    hostRef.current?.measureInWindow((x, y, width, height) => {
      if (width <= 0 || height <= 0) return;
      setBounds(previous => previous && previous.x === x && previous.y === y && previous.width === width && previous.height === height ? previous : { x, y, width, height });
    });
  }, []);
  useEffect(() => {
    const frame = requestAnimationFrame(measureHost);
    return () => cancelAnimationFrame(frame);
  }, [measureHost]);

  // Only a stationary touch outside the anchor dismisses the menu. Dragging
  // the page never dismisses it; touches within the menu are on its sibling.
  function beginTouch(event: GestureResponderEvent) {
    const { pageX, pageY } = event.nativeEvent;
    gesture.current = { x: pageX, y: pageY, offset: scrollOffset, entry, moved: false };
  }
  function moveTouch(event: GestureResponderEvent) {
    const start = gesture.current;
    if (start && Math.hypot(event.nativeEvent.pageX - start.x, event.nativeEvent.pageY - start.y) > 8) start.moved = true;
  }
  function endTouch(event: GestureResponderEvent) {
    const start = gesture.current;
    gesture.current = null;
    if (!start?.entry || start.moved || Math.abs(scrollOffset - start.offset) > 2 || entry?.owner !== start.entry.owner) return;
    const { pageX, pageY } = event.nativeEvent;
    if (Math.hypot(pageX - start.x, pageY - start.y) > 8) return;
    const a = start.entry.anchor;
    // Leave the anchor to its own toggle control. Allow for small differences
    // between Android window and touch coordinates at the status bar.
    if (pageX >= a.x - 8 && pageX <= a.x + a.width + 8 && pageY >= a.y - 48 && pageY <= a.y + a.height + 48) return;
    start.entry.dismiss();
  }

  return <View style={localStyles.vehicleOverlayBody}>
    <VehicleSelectorOverlayContext.Provider value={context}>
      <View style={localStyles.vehicleScrollTouchArea} onTouchStart={beginTouch} onTouchMove={moveTouch} onTouchEnd={endTouch} onTouchCancel={() => { gesture.current = null; }}>
        {children}
      </View>
    </VehicleSelectorOverlayContext.Provider>
    <View ref={hostRef} collapsable={false} pointerEvents="box-none" onLayout={() => { measureHost(); }} style={localStyles.vehicleOverlayLayer}>
      {entry?.content}
    </View>
  </View>;
}

function splitCustomerChildren(
  pathname: string,
  children: ReactNode,
  showTitleHeader: boolean,
  loadingOnly: boolean,
): SplitChildren {
  const items = Children.toArray(children);
  if (loadingOnly) return { floating: [], sticky: [], body: items };

  const floating: ReactNode[] = [];
  const content: ReactNode[] = [];
  for (const child of items) {
    if (isTransientOverlay(child)) floating.push(child);
    else content.push(child);
  }

  // LegalPage supplies a title followed by the document Fragment. Keep both in the
  // ScrollView; its native sticky header pins only the first (title) child.
  if (showTitleHeader || pathname.startsWith('/customer/legal/')) return { floating, sticky: [], body: content };

  const normalizedPath = normalizeCustomerListPath(pathname);
  let stickyCount = 1;
  // Fraud Protection's hero is informational content; it must scroll with the safety tips.
  if (normalizedPath === '/customer/add-policy' || normalizedPath === '/customer/fraud-protection') stickyCount = 0;
  else if (normalizedPath === '/customer/vehicles') stickyCount = 2;
  else if (normalizedPath === '/customer/policies') stickyCount = 2;
  else if (normalizedPath === '/customer/claims') stickyCount = 3;
  else if (normalizedPath === '/customer/profile') stickyCount = 1;

  const sticky: ReactNode[] = [];
  const body = [...content];

  for (let index = 0; index < stickyCount && body.length; index += 1) {
    const candidate = body[0];
    if (normalizedPath === '/customer/vehicles' && index === 1 && !isNativeView(candidate)) break;
    sticky.push(body.shift()!);
  }

  return { floating, sticky, body };
}

function isTransientOverlay(child: ReactNode) {
  if (!isValidElement(child)) return false;
  const props = child.props as { accessibilityLabel?: string };
  return props.accessibilityLabel === 'Close policy category menu';
}

function isNativeView(child: ReactNode) {
  return isValidElement(child) && child.type === View;
}

function normalizeCustomerListPath(pathname: string) {
  if (pathname === '/customer/group/fleet') return '/customer/vehicles';
  if (pathname === '/customer/group/policies') return '/customer/policies';
  if (pathname === '/customer/group/claims') return '/customer/claims';
  if (pathname === '/customer/group/profile') return '/customer/profile';
  return pathname;
}

function customerBackTarget(
  pathname: string,
  params: Record<string, string | string[]>,
  context?: CustomerAccountContext | null,
) {
  const portfolio = isPortfolioCustomerContext(context);
  const id = routeParam(params, 'id');
  const claimId = routeParam(params, 'claimId');

  if (pathname === '/customer/claim-detail') return portfolio ? '/customer/group/claims' : '/customer/claims';
  if (pathname === '/customer/policy-detail') return portfolio ? '/customer/group/policies' : '/customer/policies';
  if (pathname === '/customer/vehicle-detail') return portfolio ? '/customer/group/fleet' : '/customer/vehicles';
  if (pathname === '/customer/upload-documents') {
    return claimId ? { pathname: '/customer/claim-detail', params: { id: claimId } } : '/customer/home';
  }
  if (pathname === '/customer/report-accident') return portfolio ? '/customer/group/claims' : '/customer/home';
  if (pathname === '/customer/add-vehicle') return portfolio ? '/customer/group/fleet' : '/customer/vehicles';
  if (pathname === '/customer/add-policy') return portfolio ? '/customer/group/policies' : '/customer/policies';
  if (pathname.startsWith('/customer/legal')) return '/customer/insurance-quote';
  if (pathname.startsWith('/customer/group/')) return '/customer/home';
  if (id && pathname.includes('detail')) return '/customer/home';
  return '/customer/home';
}

function routeParam(params: Record<string, string | string[]>, key: string) {
  const value = params[key];
  return Array.isArray(value) ? value[0] : value;
}

function initialFor(name: string) {
  return name.trim().charAt(0).toUpperCase() || 'I';
}

function topPaddingFor(spacing: ScreenProps['topSpacing']) {
  switch (spacing) {
    case 'customer-register':
      // The fixed customer header is 58 dp; leave exactly 8 dp below it.
      return 66;
    case 'tight':
      return 76;
    case 'compact':
      return 82;
    case 'legacy':
      return 112;
    default:
      return 90;
  }
}

const localStyles = StyleSheet.create({
  whiteSurface: { backgroundColor: '#FFFFFF' },
  fixedPageArea: {
    paddingHorizontal: 14,
    paddingBottom: 6,
    backgroundColor: '#EEF7FF',
    zIndex: 12,
  },
  stickyStack: {
    backgroundColor: '#EEF7FF',
  },
  scrollBody: {
    paddingTop: 6,
    paddingBottom: 156,
  },
  vehicleOverlayBody: { flex: 1, position: 'relative', overflow: 'hidden' },
  vehicleScrollTouchArea: { flex: 1 },
  vehicleOverlayLayer: { ...StyleSheet.absoluteFillObject, overflow: 'hidden', zIndex: 10 },
  addPolicyPinnedHeading: { minHeight: 48, justifyContent: 'center', borderBottomWidth: 1, borderBottomColor: '#E6ECF3', backgroundColor: '#FFFFFF' },
  addPolicyPinnedHeadingText: { color: palette.navy, fontSize: 16, lineHeight: 23, fontWeight: Platform.OS === 'ios' ? '600' : '800' },
  addPolicyScrollBody: { paddingTop: 0 },
  profileFixedPageArea: { paddingBottom: 2 },
  profileScrollBody: { paddingTop: 2 },
  legalScrollBody: { paddingTop: 0 },
  fullRegisterEmptyBody: { flexGrow: 1, paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0 },
  loadingBody: {
    justifyContent: 'center',
    paddingTop: 0,
  },
});
