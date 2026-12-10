import { Redirect, Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { PartnerAlertProvider } from '@/components/ui/partner-alert-provider';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { canPartnerAccess, canPartnerAccessCaseRegister, canPartnerSearch, canPartnerStartClaim, canPartnerUseAiStudio, requiredPartnerRoutePermission } from '@/lib/partner-permissions';
import { usePartnerSession } from '@/providers/partner-session-provider';
import { PartnerErrorBoundary } from '@/components/partner-error-boundary';
import { PartnerBiometricLockProvider } from '@/providers/partner-biometric-lock-provider';
import { PartnerNativeRuntimeProvider } from '@/providers/partner-native-runtime-provider';
import { PartnerNetworkProvider } from '@/providers/partner-network-provider';
import { PartnerSensitivePrivacyProvider } from '@/providers/partner-sensitive-privacy-provider';
import { PartnerSearchProvider } from '@/providers/partner-search-provider';
import { PartnerSessionProvider } from '@/providers/partner-session-provider';
import { PartnerOpeningAnimation } from '@/components/partner-opening-animation';

export default function RootLayout() {
  const [startupIntroPending, setStartupIntroPending] = useState(true);
  return (
    <SafeAreaProvider>
      <PartnerErrorBoundary>
        <PartnerAlertProvider>
        <PartnerNetworkProvider>
        <PartnerSessionProvider>
          <PartnerBiometricLockProvider startupIntroPending={startupIntroPending}>
            <PartnerNativeRuntimeProvider>
              <PartnerSensitivePrivacyProvider>
                <PartnerSearchProvider>
                  <StatusBar style="dark" />
                  <PartnerPermissionBoundary>
                  <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
                    <Stack.Screen name="index" />
                    <Stack.Screen name="login" />
                    <Stack.Screen name="(tabs)" />
                    <Stack.Screen name="home" />
                    <Stack.Screen name="renewals" />
                    <Stack.Screen name="customers" />
                    <Stack.Screen name="customer-new" />
                    <Stack.Screen name="activity" />
                    <Stack.Screen name="profile" />
                    <Stack.Screen name="pulse" />
                    <Stack.Screen name="impact" />
                    <Stack.Screen name="journey" />
                    <Stack.Screen name="network" />
                    <Stack.Screen name="learn" />
                    <Stack.Screen name="stories" />
                    <Stack.Screen name="weekly-story" />
                    <Stack.Screen name="recognition" />
                    <Stack.Screen name="support" />
                    <Stack.Screen name="search" />
                    <Stack.Screen name="settings" />
                    <Stack.Screen name="customer/[id]" />
                    <Stack.Screen name="policy/[id]" />
                    <Stack.Screen name="claim/[id]" />
                    <Stack.Screen name="claim/stage" />
                    <Stack.Screen name="claim/new" />
                    <Stack.Screen name="life-health-cases/index" />
                    <Stack.Screen name="life-health-cases/[id]" />
                    <Stack.Screen name="ai-policy-studio" />
                    <Stack.Screen name="policy-intakes" />
                    <Stack.Screen name="policy-intake-new" />
                    <Stack.Screen name="policy-new" />
                    <Stack.Screen name="partner-new" />
                    <Stack.Screen name="partner-documents" />
                    <Stack.Screen name="policy-intakes/[id]" />
                    <Stack.Screen name="policy-intakes/onboarding" />
                    <Stack.Screen name="access-denied" />
                  </Stack>
                  </PartnerPermissionBoundary>
                  <PartnerOpeningAnimation onFinished={() => setStartupIntroPending(false)} />
                </PartnerSearchProvider>
              </PartnerSensitivePrivacyProvider>
            </PartnerNativeRuntimeProvider>
          </PartnerBiometricLockProvider>
        </PartnerSessionProvider>
        </PartnerNetworkProvider>
        </PartnerAlertProvider>
      </PartnerErrorBoundary>
    </SafeAreaProvider>
  );
}

function PartnerPermissionBoundary({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { context, status } = usePartnerSession();
  const required = requiredPartnerRoutePermission(pathname);
  if (status === 'ready' && pathname === '/ai-policy-studio' && !canPartnerUseAiStudio(context)) {
    return <Redirect href="/access-denied" />;
  }
  if (status === 'ready' && /^\/life-health-cases(?:\/|$)/.test(pathname) && !canPartnerAccessCaseRegister(context)) {
    return <Redirect href="/access-denied" />;
  }
  if (status === 'ready' && pathname === '/search' && !canPartnerSearch(context)) {
    return <Redirect href="/access-denied" />;
  }
  if (status === 'ready' && required) {
    const allowed = /^\/claim\/(?:new|select-vehicle)(?:\/|$)/.test(pathname)
      ? canPartnerStartClaim(context)
      : canPartnerAccess(context, required.capability, required.minimum);
    if (!allowed) {
      // Accounts and other narrow employee roles must still reach their
      // permitted account/profile features without seeing dashboard data.
      if (required.capability === 'view_dashboard' && (pathname === '/' || pathname === '/home' || pathname === '/(tabs)')) {
        return <Redirect href="/(tabs)/more" />;
      }
      return <Redirect href="/access-denied" />;
    }
  }
  return <>{children}</>;
}
