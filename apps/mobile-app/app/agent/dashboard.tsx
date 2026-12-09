import { View } from 'react-native';

import { OperationsDashboard } from '@/components/operations-dashboard';
import { PartnerLaunchIntro } from '@/components/partner-launch-intro';

export default function AgentDashboardScreen() {
  return (
    <View style={{ flex: 1 }}>
      <OperationsDashboard mode="agent" />
      <PartnerLaunchIntro />
    </View>
  );
}
