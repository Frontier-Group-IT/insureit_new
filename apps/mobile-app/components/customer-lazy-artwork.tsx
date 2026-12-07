import { createContext, useContext, useState, type ReactNode } from 'react';
import { View } from 'react-native';

export const CustomerArtworkViewport = createContext<{ top: number; height: number } | null>(null);
const RowArtworkEnabled = createContext(true);
export function useCustomerArtworkEnabled() { return useContext(RowArtworkEnabled); }

// Direct ScrollView child: layout coordinates are relative to its content.
export function CustomerLazyArtworkRow({ children }: { children: ReactNode }) {
  const viewport = useContext(CustomerArtworkViewport);
  const [layout, setLayout] = useState<{ y: number; height: number } | null>(null);
  const enabled = !viewport || Boolean(layout && viewport.height > 0 &&
    layout.y + layout.height >= viewport.top - 200 &&
    layout.y <= viewport.top + viewport.height + 200);
  return <View collapsable={false} onLayout={event => {
    const { y, height } = event.nativeEvent.layout;
    setLayout(previous => previous?.y === y && previous.height === height ? previous : { y, height });
  }}><RowArtworkEnabled.Provider value={enabled}>{children}</RowArtworkEnabled.Provider></View>;
}
