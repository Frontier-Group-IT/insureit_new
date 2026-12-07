import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRef } from 'react';
import { Alert, Pressable, Share, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

type Props = {
  title: string;
  saved: boolean;
  onSave: () => void;
  disabled?: boolean;
  canShare?: boolean;
  appearance?: 'default' | 'bare';
  style?: StyleProp<ViewStyle>;
};

// Share only public listing display text. No signed media URLs, owner information,
// customer identifiers, or unverified external/deep links are included.
export function ExchangeListingActions({ title, saved, onSave, disabled = false, canShare = true, appearance = 'default', style }: Props) {
  const sharing = useRef(false);
  const bare = appearance === 'bare';
  const iconColor = bare ? '#081F48' : '#FFFFFF';
  async function shareListing() {
    if (sharing.current || disabled || !canShare) return;
    sharing.current = true;
    try {
      await Share.share({ message: title + '\nExplore this vehicle in the INSUREIT app — Exchange.' });
    } catch {
      Alert.alert('Unable to share', 'Please try again.');
    } finally {
      sharing.current = false;
    }
  }
  return (
    <View style={[styles.actions, bare && styles.bareActions, style]}>
      {canShare ? <>
        <Pressable accessibilityRole="button" accessibilityLabel="Share vehicle" disabled={disabled} onPress={event => { event.stopPropagation(); void shareListing(); }} style={styles.button}>
          <MaterialCommunityIcons name="share-variant-outline" size={19} color={iconColor} style={bare ? styles.bareIcon : undefined} />
        </Pressable>
        {!bare ? <View style={styles.divider} /> : null}
      </> : null}
      <Pressable accessibilityRole="button" accessibilityLabel={saved ? 'Remove saved vehicle' : 'Save vehicle'} accessibilityState={{ selected: saved, disabled }} disabled={disabled} onPress={event => { event.stopPropagation(); onSave(); }} style={[styles.button, !bare && styles.saveButton]}>
        <MaterialCommunityIcons name={saved ? 'bookmark' : 'bookmark-outline'} size={20} color={iconColor} style={bare ? styles.bareIcon : undefined} />
      </Pressable>
    </View>
  );
}
const styles = StyleSheet.create({
  actions: { position: 'absolute', top: 9, right: 9, zIndex: 3, flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(15,35,58,0.88)', borderRadius: 22, overflow: 'hidden' },
  bareActions: { backgroundColor: 'transparent', borderRadius: 0, overflow: 'visible' },
  bareIcon: { textShadowColor: '#FFFFFF', textShadowRadius: 3, textShadowOffset: { width: 0, height: 0 } },
  button: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  saveButton: { backgroundColor: 'rgba(255,255,255,0.12)' },
  divider: { width: StyleSheet.hairlineWidth, height: 23, backgroundColor: 'rgba(255,255,255,0.3)' },
});
