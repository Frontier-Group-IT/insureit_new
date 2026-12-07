import { Redirect } from 'expo-router';

// Preserve existing links while keeping all settings on Profile.
export default function CustomerSettingsAppInfoScreen() {
  return <Redirect href="/customer/profile" />;
}
