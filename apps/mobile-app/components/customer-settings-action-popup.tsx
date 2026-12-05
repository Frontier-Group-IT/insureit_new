import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

export type CustomerSettingsDialog = 'feedback-success' | 'language' | 'sign-out' | null;

type Props = {
  dialog: CustomerSettingsDialog;
  onClose: () => void;
  onConfirmSignOut: () => void;
};

// Match the rounded white Customer App error/success popups, without native Alert styling.
export function CustomerSettingsActionPopup({ dialog, onClose, onConfirmSignOut }: Props) {
  const isSignOut = dialog === 'sign-out';
  const isSuccess = dialog === 'feedback-success';
  const icon: keyof typeof MaterialCommunityIcons.glyphMap = isSignOut ? 'logout' : isSuccess ? 'check-circle-outline' : 'translate';
  const title = isSignOut ? 'Sign out?' : isSuccess ? 'Thank you!' : 'Language';
  const message = isSignOut
    ? 'Are you sure you want to sign out of your customer account?'
    : isSuccess ? 'Your feedback has been submitted successfully.' : 'INSUREIT currently supports English only.';

  return (
    <Modal visible={dialog !== null} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View accessibilityRole="alert" style={styles.card}>
          <View style={[styles.icon, isSignOut ? styles.signOutIcon : isSuccess ? styles.successIcon : styles.infoIcon]}>
            <MaterialCommunityIcons name={icon} size={26} color={isSignOut ? '#C56544' : isSuccess ? '#16965A' : '#1757A6'} />
          </View>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>
          {isSignOut ? (
            <View style={styles.actions}>
              <Pressable accessibilityRole="button" accessibilityLabel="Cancel sign out" onPress={onClose} style={[styles.button, styles.secondaryButton, styles.rowButton]}>
                <Text style={styles.secondaryText}>Cancel</Text>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="Confirm sign out" onPress={onConfirmSignOut} style={[styles.button, styles.primaryButton, styles.rowButton]}>
                <Text style={styles.primaryText}>Sign Out</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable accessibilityRole="button" onPress={onClose} style={[styles.button, styles.primaryButton, styles.fullButton]}>
              <Text style={styles.primaryText}>{isSuccess ? 'Done' : 'Got it'}</Text>
            </Pressable>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(7, 24, 50, 0.48)', paddingHorizontal: 24 },
  card: { width: '100%', maxWidth: 340, borderRadius: 24, backgroundColor: '#FFFFFF', paddingHorizontal: 20, paddingTop: 20, paddingBottom: 20, alignItems: 'center', shadowColor: '#071D49', shadowOpacity: 0.18, shadowRadius: 18, shadowOffset: { width: 0, height: 10 }, elevation: 10 },
  icon: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', marginBottom: 13 },
  successIcon: { backgroundColor: '#E9F8EF' },
  infoIcon: { backgroundColor: '#EDF4FF' },
  signOutIcon: { backgroundColor: '#FFF1E8' },
  title: { color: '#081D49', fontSize: 19, lineHeight: 24, fontWeight: Platform.OS === 'ios' ? '600' : '900', textAlign: 'center' },
  message: { color: '#667085', fontSize: 13, lineHeight: 19, fontWeight: Platform.OS === 'ios' ? '400' : '600', textAlign: 'center', marginTop: 8, paddingHorizontal: 2 },
  actions: { width: '100%', flexDirection: 'row', gap: 10, marginTop: 20 },
  button: { minHeight: 46, borderRadius: 13, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
  // Single actions participate in the card's natural vertical height, not row flex sizing.
  fullButton: { alignSelf: 'stretch', flexGrow: 0, flexShrink: 0, marginTop: 20 },
  rowButton: { flex: 1 },
  primaryButton: { backgroundColor: '#07327B' },
  secondaryButton: { backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#C6D4E5' },
  primaryText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  secondaryText: { color: '#07327B', fontSize: 13, fontWeight: '800' },
});
