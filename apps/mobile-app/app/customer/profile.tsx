import { readClaimDocumentBytes } from '@/lib/claim-document-upload';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Platform, Animated, Easing, Image, KeyboardAvoidingView, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LoadingState, Message, Screen } from '@/components/ui';
import { CustomerProfileSettings } from '@/components/customer-profile-settings';
import { customerProfileRowTypography, customerProfileSectionTypography } from '@/lib/customer-profile-typography';
import { ensureCustomerForUser, getCurrentSession, getOnboardingApplicationForUser, getProfile } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { publishCustomerProfilePhoto } from '@/lib/customer-profile-photo';
import { palette, roleTheme } from '@/lib/theme';
import type { Customer, CustomerDocument, CustomerOnboardingApplication, CustomerOnboardingDocument, Profile } from '@/lib/types';

const contactInformationIcon = require('../../assets/custom-icons/profile/contact-information.png');
const documentsKycIcon = require('../../assets/custom-icons/profile/documents-kyc.png');
const accountPrivacyIcon = require('../../assets/custom-icons/profile/account-privacy.png');
export default function ProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [onboarding, setOnboarding] = useState<CustomerOnboardingApplication | null>(null);
  const [documents, setDocuments] = useState<CustomerDocument[]>([]);
  const [kycDocuments, setKycDocuments] = useState<CustomerOnboardingDocument[]>([]);
  const [profilePhoto, setProfilePhoto] = useState<CustomerDocument | null>(null);
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const contactBusy = useRef(false);
  const [contactError, setContactError] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [draft, setDraft] = useState({ name: '', phone: '', email: '', address: '' });
  const selectedDocType = 'Other';
  const [documentUploading, setDocumentUploading] = useState(false);
  const [documentListOpen, setDocumentListOpen] = useState(false);
  const [uploadDialog, setUploadDialog] = useState(false);
  const [deleteDialog, setDeleteDialog] = useState<CustomerDocument | null>(null);
  const [documentDeleting, setDocumentDeleting] = useState(false);
  const [documentError, setDocumentError] = useState<string | null>(null);
  const documentBusy = useRef(false);
  const float = useRef(new Animated.Value(0)).current;
  const kycPulse = useRef(new Animated.Value(0)).current;
  const [reduceKycMotion, setReduceKycMotion] = useState(true);

  useEffect(() => {
    let active = true;
    let preferenceChanged = false;
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', enabled => {
      preferenceChanged = true;
      if (active) setReduceKycMotion(enabled);
    });
    void AccessibilityInfo.isReduceMotionEnabled().then(enabled => {
      if (active && !preferenceChanged) setReduceKycMotion(enabled);
    }).catch(() => {});
    return () => { active = false; subscription.remove(); };
  }, []);
  const successToastOpacity = useRef(new Animated.Value(0)).current;
  const successToastLift = useRef(new Animated.Value(-8)).current;

  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(float, { toValue: 1, duration: 2200, useNativeDriver: true }),
      Animated.timing(float, { toValue: 0, duration: 2200, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [float]);

  useEffect(() => {
    if (message?.type !== 'success') {
      successToastOpacity.setValue(0);
      successToastLift.setValue(-8);
      return;
    }

    successToastOpacity.setValue(0);
    successToastLift.setValue(-8);

    Animated.parallel([
      Animated.timing(successToastOpacity, { toValue: 1, duration: 220, useNativeDriver: true }),
      Animated.timing(successToastLift, { toValue: 0, duration: 220, useNativeDriver: true }),
    ]).start();

    const timer = setTimeout(() => {
      Animated.parallel([
        Animated.timing(successToastOpacity, { toValue: 0, duration: 220, useNativeDriver: true }),
        Animated.timing(successToastLift, { toValue: -8, duration: 220, useNativeDriver: true }),
      ]).start(({ finished }) => {
        if (finished) setMessage((current) => current?.type === 'success' ? null : current);
      });
    }, 4300);

    return () => clearTimeout(timer);
  }, [message, successToastLift, successToastOpacity]);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const session = await getCurrentSession();
        if (!session?.user) return router.replace('/login');
        const [nextProfile, nextCustomer, nextOnboarding] = await Promise.all([getProfile(session.user.id), ensureCustomerForUser(session.user), getOnboardingApplicationForUser(session.user.id, true)]);
        if (!active) return;
        const documentResult = nextCustomer
          ? await supabase.from('customer_documents').select('*').eq('customer_id', nextCustomer.id).order('created_at', { ascending: false })
          : { data: [] };
        if (!active) return;
        const loadedDocuments = documentResult.data ?? [];
        const kycResult = nextOnboarding
          ? await supabase.from('customer_onboarding_documents').select('*').eq('application_id', nextOnboarding.id).in('document_type', ['pan_copy', 'aadhaar_front', 'aadhaar_back'])
          : { data: [], error: null };
        if (kycResult.error) throw kycResult.error;
        if (!active) return;
        setKycDocuments(kycResult.data ?? []);
        const latestProfilePhoto = loadedDocuments.find((document) => document.document_type === 'Profile Photo') ?? null;
        setProfile(nextProfile);
        setCustomer(nextCustomer);
        setOnboarding(nextOnboarding);
        setProfilePhoto(latestProfilePhoto);
        const kycDocumentTypes = new Set(['pan_copy', 'aadhaar_front', 'aadhaar_back']);
        setDocuments(
          loadedDocuments.filter((document) =>
            document.document_type !== 'Profile Photo' &&
            !kycDocumentTypes.has(document.document_type.trim().toLowerCase())
          )
        );
        if (latestProfilePhoto) {
          const signedPhoto = await supabase.storage.from(latestProfilePhoto.storage_bucket).createSignedUrl(latestProfilePhoto.storage_path, 3600);
          if (active && signedPhoto.data?.signedUrl) setAvatarUri(signedPhoto.data.signedUrl);
        } else {
          setAvatarUri(null);
        }
        setDraft({ name: nextCustomer?.contact_name ?? nextProfile?.full_name ?? '', phone: nextCustomer?.phone ?? nextProfile?.phone ?? '', email: nextCustomer?.email ?? nextProfile?.email ?? '', address: nextCustomer?.address ?? '' });
      } catch {
        if (active) setMessage({ text: 'We could not load your profile. Please try again.', type: 'error' });
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [router]);

  const displayName = customer?.contact_name ?? profile?.full_name ?? 'Customer';
  const avatarLift = float.interpolate({ inputRange: [0, 1], outputRange: [0, -5] });
  const avatarScale = float.interpolate({ inputRange: [0, 1], outputRange: [1, 1.025] });
  const profileAddress = useMemo(() => formatAddress(customer), [customer]);
  const kycCompleted = onboarding?.status === 'approved';
  const kycAwaitingReview = onboarding?.status === 'submitted' || onboarding?.status === 'under_review';
  const kycStarted = Boolean(onboarding && !['not_started', 'approved', 'rejected', 'cancelled'].includes(onboarding.status));
  const kycRoute = '/customer/kyc/individual' as const;
  const shouldPulseKyc = !loading && !kycCompleted && !kycAwaitingReview && !reduceKycMotion;
  useFocusEffect(useCallback(() => {
    kycPulse.setValue(0);
    if (!shouldPulseKyc) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(kycPulse, { toValue: 1, duration: 1200, easing: Easing.inOut(Easing.sin), useNativeDriver: true, isInteraction: false }),
      Animated.timing(kycPulse, { toValue: 0, duration: 1200, easing: Easing.inOut(Easing.sin), useNativeDriver: true, isInteraction: false }),
    ]));
    loop.start();
    return () => { loop.stop(); kycPulse.setValue(0); };
  }, [kycPulse, shouldPulseKyc]));
  const kycPulseOpacity = kycPulse.interpolate({ inputRange: [0, 1], outputRange: [0.12, 0.8] });
  const kycGlowOpacity = kycPulse.interpolate({ inputRange: [0, 1], outputRange: [0, 0.18] });

  function resetContactDraft() {
    setDraft({
      name: customer?.contact_name ?? profile?.full_name ?? '',
      phone: customer?.phone ?? profile?.phone ?? '',
      email: customer?.email ?? profile?.email ?? '',
      address: profileAddress,
    });
  }

  function openContactEditor() {
    if (!profile || contactBusy.current) return;
    resetContactDraft();
    setContactError(null);
    setEditing(true);
  }

  function cancelContactEditor() {
    if (contactBusy.current) return;
    resetContactDraft();
    setContactError(null);
    setEditing(false);
  }

  async function saveContactDetails() {
    if (!profile || contactBusy.current) return;

    contactBusy.current = true;
    setSaving(true);
    setContactError(null);
    setMessage(null);

    try {
      const name = draft.name.trim();
      const phone = draft.phone.trim();
      const email = draft.email.trim();
      const address = draft.address.trim();

      if (!customer) {
        const profileResult = await supabase
          .from('profiles')
          .update({
            full_name: name,
            phone: phone || null,
            email: email || null,
          })
          .eq('id', profile.id)
          .select('*')
          .single();

        if (profileResult.error || !profileResult.data) {
          setContactError('Your contact details could not be saved. Please try again.');
          return;
        }

        setProfile(profileResult.data);
        setEditing(false);
        setMessage({ text: 'Contact details saved successfully.', type: 'success' });
        return;
      }

      const customerResult = await supabase
        .from('customers')
        .update({
          contact_name: name,
          phone,
          email: email || null,
          address: address || null,
        })
        .eq('id', customer.id)
        .select('*')
        .single();

      if (customerResult.error || !customerResult.data) {
        setContactError('Your contact details could not be saved. Please try again.');
        return;
      }

      setCustomer(customerResult.data);

      const profileResult = await supabase
        .from('profiles')
        .update({
          full_name: name,
          phone: phone || null,
          email: email || null,
        })
        .eq('id', profile.id)
        .select('*')
        .single();

      if (!profileResult.error && profileResult.data) {
        setProfile(profileResult.data);
      }
      setEditing(false);
      setMessage({ text: 'Contact details saved successfully.', type: 'success' });
    } catch (error) {
      console.error('Contact save failed', error);
      setContactError('Your contact details could not be saved. Please try again.');
    } finally {
      contactBusy.current = false;
      setSaving(false);
    }
  }

  async function changeProfilePhoto() {
    if (!customer || !profile || avatarUploading) return;

    setMessage(null);
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.82,
    });
    if (result.canceled || !result.assets[0]) return;

    const asset = result.assets[0];
    if (asset.fileSize && asset.fileSize > 5 * 1024 * 1024) {
      setMessage({ text: 'Please choose a profile photo below 5 MB.', type: 'error' });
      return;
    }

    setAvatarUploading(true);
    try {
      const body = await readClaimDocumentBytes(asset.uri);
      if (body.byteLength > 5 * 1024 * 1024) {
        setMessage({ text: 'Please choose a profile photo below 5 MB.', type: 'error' });
        return;
      }

      const extension = profilePhotoExtension(asset.fileName, asset.mimeType);
      const fileName = asset.fileName?.trim() || `profile-photo.${extension}`;
      const storagePath = `${customer.id}/profile/${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`;
      const uploadResult = await supabase.storage.from('customer-documents').upload(storagePath, body, {
        contentType: asset.mimeType ?? 'image/jpeg',
        upsert: false,
      });
      if (uploadResult.error) {
        setMessage({ text: 'Profile photo upload failed. Please try again.', type: 'error' });
        return;
      }

      const { data, error } = await supabase.from('customer_documents').insert({
        customer_id: customer.id,
        document_type: 'Profile Photo',
        file_name: fileName,
        storage_bucket: 'customer-documents',
        storage_path: storagePath,
        mime_type: asset.mimeType ?? 'image/jpeg',
        file_size: body.byteLength,
        uploaded_by: profile.id,
      }).select('*').single();

      if (error || !data) {
        await supabase.storage.from('customer-documents').remove([storagePath]);
        setMessage({ text: 'Profile photo could not be saved. Please try again.', type: 'error' });
        return;
      }

      const signedPhoto = await supabase.storage.from(data.storage_bucket).createSignedUrl(data.storage_path, 3600);
      if (!signedPhoto.data?.signedUrl) {
        setMessage({ text: 'Profile photo saved, but it could not be displayed yet.', type: 'error' });
        return;
      }

      const previousPhoto = profilePhoto;
      setProfilePhoto(data);
      setAvatarUri(signedPhoto.data.signedUrl);
      publishCustomerProfilePhoto({ customerId: customer.id, url: signedPhoto.data.signedUrl });
      setMessage({ text: 'Profile photo updated.', type: 'success' });

      if (previousPhoto) {
        await supabase.from('customer_documents').delete().eq('id', previousPhoto.id);
        await supabase.storage.from(previousPhoto.storage_bucket).remove([previousPhoto.storage_path]);
      }
    } catch {
      setMessage({ text: 'Profile photo upload failed. Please try again.', type: 'error' });
    } finally {
      setAvatarUploading(false);
    }
  }

  async function uploadCustomerDocument() {
    if (!customer || !profile || documentBusy.current) return;
    documentBusy.current = true;
    setDocumentUploading(true);
    setDocumentError(null);
    setMessage(null);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets[0]) return;
      const asset = result.assets[0];
      if (asset.size && asset.size > 5 * 1024 * 1024) {
        setDocumentError('Please upload a document below 5 MB.');
        return;
      }
      const extension = asset.name.includes('.') ? asset.name.split('.').pop() : 'bin';
      const storagePath = `${customer.id}/${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`;
      const body = await readClaimDocumentBytes(asset.uri);
      if (!body.byteLength || body.byteLength > 5 * 1024 * 1024) {
        setDocumentError('Please select a non-empty document below 5 MB.');
        return;
      }
      const uploadResult = await supabase.storage.from('customer-documents').upload(storagePath, body, {
        contentType: asset.mimeType ?? 'application/octet-stream',
        upsert: false,
      });
      if (uploadResult.error) {
        setDocumentError('Document upload failed. Please try again.');
        return;
      }
      const { data, error } = await supabase.from('customer_documents').insert({
        customer_id: customer.id,
        document_type: selectedDocType,
        file_name: asset.name,
        storage_bucket: 'customer-documents',
        storage_path: storagePath,
        mime_type: asset.mimeType ?? null,
        file_size: body.byteLength,
        uploaded_by: profile.id,
      }).select('*').single();
      if (error || !data) {
        await supabase.storage.from('customer-documents').remove([storagePath]);
        setDocumentError('Document record could not be saved. Please try again.');
        return;
      }
      setDocuments((current) => [data, ...current]);
      setDocumentListOpen(true);
      setUploadDialog(false);
      setMessage({ text: 'Document uploaded.', type: 'success' });
    } catch {
      setDocumentError('Document upload failed. Please try again.');
    } finally {
      documentBusy.current = false;
      setDocumentUploading(false);
    }
  }

  async function openKycDocument(document: CustomerOnboardingDocument) {
    setMessage(null);
    try {
      const { data, error } = await supabase.storage.from(document.storage_bucket).createSignedUrl(document.storage_path, 300);
      if (error || !data?.signedUrl) throw new Error('Unavailable');
      await Linking.openURL(data.signedUrl);
    } catch {
      setMessage({ text: 'Could not open this KYC document.', type: 'error' });
    }
  }

  async function openCustomerDocument(document: CustomerDocument) {
    setMessage(null);
    try {
      const { data, error } = await supabase.storage.from(document.storage_bucket).createSignedUrl(document.storage_path, 300);
      if (error || !data?.signedUrl) throw new Error('Unavailable');
      await Linking.openURL(data.signedUrl);
    } catch {
      setMessage({ text: 'Could not open this document.', type: 'error' });
    }
  }

  async function deleteCustomerDocument(document: CustomerDocument) {
    if (!customer || document.customer_id !== customer.id || !documents.some(item => item.id === document.id) || documentBusy.current) return;
    documentBusy.current = true;
    setDocumentDeleting(true);
    setDocumentError(null);
    setMessage(null);
    try {
      const { data, error } = await supabase.from('customer_documents').delete().eq('id', document.id).eq('customer_id', customer.id).select('id').maybeSingle();
      if (error || data?.id !== document.id) {
        setDocumentError('Could not delete this document.');
        return;
      }
      setDocuments((current) => current.filter((item) => item.id !== document.id));
      setDeleteDialog(null);
      try {
        const { error: storageError } = await supabase.storage.from(document.storage_bucket).remove([document.storage_path]);
        if (storageError) throw storageError;
        setMessage({ text: 'Document deleted.', type: 'success' });
      } catch {
        setMessage({ text: 'Document removed from your list, but file cleanup could not be confirmed. Contact support.', type: 'error' });
      }
    } catch {
      setDocumentError('Could not delete this document. Please try again.');
    } finally {
      documentBusy.current = false;
      setDocumentDeleting(false);
    }
  }

  if (loading) return <Screen title="Profile"><LoadingState /></Screen>;

  return (
    <View style={styles.profileRoot}>
      <Screen title="Profile" showTitleHeader={false} topSpacing="customer-register">
      <View style={styles.pageHeading}>
        <Text style={styles.pageTitle}>Profile</Text>
        <View style={[styles.verified, !kycCompleted && styles.pendingVerification]}><MaterialCommunityIcons name={kycCompleted ? 'check-circle' : 'clock-outline'} size={15} color={kycCompleted ? '#08734E' : '#875B0E'} /><Text style={[styles.verifiedText, !kycCompleted && styles.pendingVerificationText]}>{kycCompleted ? 'Verified account' : kycAwaitingReview ? 'KYC under review' : 'KYC pending'}</Text></View>
      </View>
      {message?.type === 'error' ? <Message type="error">{message.text}</Message> : null}

      <View style={styles.hero}>
        <Animated.View style={[styles.avatarStage, { transform: [{ translateY: avatarLift }, { scale: avatarScale }] }]}>
          <View style={[styles.avatarShell, !avatarUri && styles.avatarFallback]}>
            {avatarUri ? (
              <Image source={{ uri: avatarUri }} style={styles.avatarImage} resizeMode="cover" />
            ) : (
              <Text style={styles.avatarInitials}>{profileInitials(displayName)}</Text>
            )}
          </View>
          {customer ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Change profile photo"
              disabled={avatarUploading}
              onPress={() => void changeProfilePhoto()}
              style={[styles.avatarCamera, avatarUploading && styles.avatarCameraDisabled]}
            >
              <MaterialCommunityIcons name={avatarUploading ? 'progress-upload' : 'camera'} size={17} color="#FFFFFF" />
            </Pressable>
          ) : null}
        </Animated.View>
        <View style={styles.identity}><Text style={styles.customerName}>{displayName}</Text><Text style={styles.customerId}>{customer ? `Customer ID: ${customer.customer_code}` : 'Customer profile not activated'}</Text></View>
      </View>

      {!kycCompleted ? <Pressable accessibilityRole="button" disabled={kycAwaitingReview} onPress={() => router.push(kycRoute)} style={styles.kycActionCard}>{shouldPulseKyc ? <><Animated.View pointerEvents="none" accessible={false} style={[styles.kycPulseGlow, { opacity: kycGlowOpacity }]} /><Animated.View pointerEvents="none" accessible={false} style={[styles.kycPulseBorder, { opacity: kycPulseOpacity }]} /></> : null}<View style={styles.kycActionIcon}><MaterialCommunityIcons name={kycAwaitingReview ? 'clipboard-clock-outline' : 'shield-account-outline'} size={25} color="#0A43A3" /></View><View style={styles.kycActionCopy}><Text style={styles.kycActionTitle}>{kycAwaitingReview ? 'Verification in progress' : kycStarted ? 'Continue KYC' : 'Complete your KYC'}</Text><Text style={styles.kycActionText}>{kycAwaitingReview ? 'Your submitted details are being reviewed.' : 'Complete your individual KYC details and documents.'}</Text></View>{kycAwaitingReview ? <View style={styles.reviewPill}><Text style={styles.reviewPillText}>Submitted</Text></View> : <MaterialCommunityIcons name="chevron-right" size={23} color="#0A43A3" />}</Pressable> : null}

      <Section
        title="Contact Information"
        icon="account-outline"
        iconSource={contactInformationIcon}
        action={profile ? 'Edit' : undefined}
        onAction={openContactEditor}
      >
        <View style={styles.actionRow}>
          <View style={styles.rowIcon}><MaterialCommunityIcons name="account-outline" size={19} color={roleTheme.customer.accent} /></View>
          <Text style={styles.rowLabel}>{displayName}</Text>
        </View>
        <ActionRow icon="phone-outline" label={customer?.phone ?? profile?.phone ?? 'Add mobile number'} onPress={() => void call(customer?.phone ?? profile?.phone)} />
        <ActionRow icon="email-outline" label={customer?.email ?? profile?.email ?? 'Add email address'} onPress={() => void email(customer?.email ?? profile?.email)} />
        {customer ? <ActionRow icon="map-marker-outline" label={profileAddress || 'Add your address'} onPress={() => void openMap(profileAddress)} /> : null}
      </Section>

      {customer ? <View style={styles.kycVaultCard}>
        <View style={styles.kycVaultHeader}>
          <Pressable accessibilityRole="button" accessibilityLabel="View documents and KYC" onPress={() => { setDocumentError(null); setMessage(null); setDocumentListOpen(true); }} style={styles.kycVaultListTrigger}>
          <View style={styles.kycVaultIcon}><Image source={documentsKycIcon} style={styles.cardHeaderArtworkLarge} resizeMode="contain" /></View>
          <View style={styles.kycVaultCopy}>
            <Text style={styles.kycVaultTitle}>Documents & KYC</Text>
            <Text style={styles.kycVaultSub}>{documents.length + kycDocuments.length ? `${documents.length + kycDocuments.length} document${documents.length + kycDocuments.length === 1 ? '' : 's'} stored safely` : 'Keep PAN, Aadhaar, GST and other KYC files ready'}</Text>
          </View>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Upload document" disabled={documentUploading || documentDeleting} onPress={() => { setDocumentError(null); setUploadDialog(true); }} style={styles.kycUploadButton}>
            <MaterialCommunityIcons name="cloud-upload-outline" size={21} color={palette.navy} />
          </Pressable>

        </View>

      </View> : null}

      <CustomerProfileSettings renderAccountPrivacy={(openFeedback) => (
        <Section title="Account & Privacy" icon="shield-account-outline" iconSource={accountPrivacyIcon}>
          <ActionRow icon="file-document-outline" label="Privacy & Legal Center" onPress={() => router.push('/customer/legal')} />
          <ActionRow icon="message-text-outline" label="Feedback" onPress={openFeedback} />
          <ActionRow icon="account-remove-outline" label="Request account deletion" onPress={() => router.push('/customer/account-deletion')} />
        </Section>
      )} />
      </Screen>

      <Modal visible={editing} transparent animationType="fade" onRequestClose={cancelContactEditor}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={[styles.documentModalBackdrop, styles.contactModalBackdrop]}>
          <View style={[styles.documentModalCard, styles.contactModalCard]} accessibilityViewIsModal>
            <Text accessibilityRole="header" style={styles.documentModalTitle}>Edit Contact Information</Text>
            <Text style={styles.contactModalSubtitle}>Update your personal details</Text>
            <ScrollView style={styles.contactModalScroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <TextField label="Full name" value={draft.name} editable={!saving} onChangeText={(name) => setDraft((current) => ({ ...current, name }))} />
              <TextField label="Mobile number" value={draft.phone} editable={!saving} keyboardType="phone-pad" onChangeText={(phone) => setDraft((current) => ({ ...current, phone }))} />
              <TextField label="Email address" value={draft.email} editable={!saving} keyboardType="email-address" autoCapitalize="none" onChangeText={(email) => setDraft((current) => ({ ...current, email }))} />
              {customer ? <TextField label="Address" value={draft.address} editable={!saving} multiline style={[styles.fieldInput, styles.contactAddressInput]} onChangeText={(address) => setDraft((current) => ({ ...current, address }))} /> : null}
              {contactError ? <View style={styles.contactErrorPanel} accessibilityLiveRegion="polite">
                <Text accessibilityRole="alert" style={styles.documentModalError}>{contactError}</Text>
                <Pressable accessibilityRole="button" onPress={() => setContactError(null)} style={styles.contactErrorDismiss}><Text style={styles.documentModalSecondaryText}>OK</Text></Pressable>
              </View> : null}
            </ScrollView>
            <View style={[styles.documentModalActions, styles.contactModalActions]}>
              <Pressable accessibilityRole="button" disabled={saving} onPress={cancelContactEditor} style={[styles.documentModalButton, styles.documentModalSecondary, saving && styles.disabled]}><Text style={styles.documentModalSecondaryText}>Cancel</Text></Pressable>
              <Pressable accessibilityRole="button" disabled={saving} onPress={() => void saveContactDetails()} style={[styles.documentModalButton, styles.documentModalPrimary, saving && styles.disabled]}><Text style={styles.documentModalPrimaryText}>{saving ? 'Saving...' : 'Save'}</Text></Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal visible={documentListOpen || uploadDialog || deleteDialog !== null} transparent animationType="fade" onRequestClose={() => {
        if (documentBusy.current) return;
        if (!uploadDialog && !deleteDialog) setDocumentListOpen(false);
        setUploadDialog(false);
        setDeleteDialog(null);
        setDocumentError(null);
      }}>
        <View style={styles.documentModalBackdrop}>
          {documentListOpen && !uploadDialog && !deleteDialog ? (
            <Pressable accessible={false} importantForAccessibility="no" style={StyleSheet.absoluteFill} onPress={() => { if (!documentBusy.current) setDocumentListOpen(false); }} />
          ) : null}
          {documentListOpen && !uploadDialog && !deleteDialog ? (
          <View style={[styles.documentModalCard, styles.documentListCard]} accessibilityViewIsModal>
            <View style={styles.documentListHeader}>
              <Text style={styles.documentModalTitle}>Documents & KYC</Text>
            </View>
            {message?.type === 'error' ? <Text accessibilityLiveRegion="polite" style={styles.documentModalError}>{message.text}</Text> : null}
        <ScrollView style={styles.documentListScroll} contentContainerStyle={[styles.customerDocList, !documents.length && !kycDocuments.length && styles.emptyDocumentList]} keyboardShouldPersistTaps="handled">
          {(documents.length || kycDocuments.length) ? <>
            {kycDocuments.map((document) => (
              <View key={`kyc-${document.id}`} style={styles.customerDocTile}>
                <View style={styles.customerDocIcon}><MaterialCommunityIcons name="file-document-check-outline" size={19} color="#0B63CE" /></View>
                <View style={styles.customerDocCopy}>
                  <Text accessibilityRole="link" accessibilityLabel={`Open ${document.file_name}`} onPress={() => void openKycDocument(document)} style={styles.customerDocName}>{document.file_name}</Text>
                </View>
              </View>
            ))}
            {documents.map((document) => (
              <View key={document.id} style={styles.customerDocTile}>
                <View style={styles.customerDocIcon}><MaterialCommunityIcons name={documentIcon(document)} size={19} color="#0B63CE" /></View>
                <View style={styles.customerDocCopy}>
                  <Text accessibilityRole="link" accessibilityLabel={`Open ${document.file_name}`} onPress={() => void openCustomerDocument(document)} style={styles.customerDocName}>{document.file_name}</Text>
                </View>
                <Pressable accessibilityRole="button" accessibilityLabel={`Delete ${document.file_name}`} disabled={documentUploading || documentDeleting} onPress={() => { setDocumentError(null); setDeleteDialog(document); }} style={[styles.customerDocAction, styles.customerDocDelete]}>
                  <MaterialCommunityIcons name="trash-can-outline" size={19} color="#C43838" />
                </Pressable>
              </View>
            ))}
          </> : (
            <View style={styles.emptyDocsPanel}>
              <MaterialCommunityIcons name="file-document-multiple-outline" size={30} color="#94A3B8" />
              <Text style={styles.emptyDocsTitle}>No documents uploaded</Text>
            </View>
          )}
        </ScrollView>
            <Pressable accessibilityRole="button" onPress={() => setDocumentListOpen(false)} style={[styles.documentModalButton, styles.documentModalPrimary, styles.documentListCloseButton]}><Text style={styles.documentModalPrimaryText}>Close</Text></Pressable>
          </View>
          ) : (
          <View style={styles.documentModalCard} accessibilityViewIsModal>
            <View style={[styles.documentModalIcon, deleteDialog && styles.customerDocDelete]}>
              <MaterialCommunityIcons name={deleteDialog ? 'trash-can-outline' : 'cloud-upload-outline'} size={29} color={deleteDialog ? '#C43838' : palette.navy} />
            </View>
            <Text style={styles.documentModalTitle}>{deleteDialog ? 'Delete Document?' : 'Upload Document'}</Text>
            <Text style={styles.documentModalMessage}>{deleteDialog ? 'Are you sure you want to delete this document?' : 'Select a document to upload.'}</Text>
            {documentError ? <Text accessibilityLiveRegion="polite" style={styles.documentModalError}>{documentError}</Text> : null}
            <View style={styles.documentModalActions}>
              <Pressable accessibilityRole="button" disabled={documentUploading || documentDeleting} onPress={() => { setUploadDialog(false); setDeleteDialog(null); setDocumentError(null); }} style={[styles.documentModalButton, styles.documentModalSecondary]}>
                <Text style={styles.documentModalSecondaryText}>Cancel</Text>
              </Pressable>
              <Pressable accessibilityRole="button" disabled={documentUploading || documentDeleting} onPress={() => { if (deleteDialog) void deleteCustomerDocument(deleteDialog); else void uploadCustomerDocument(); }} style={[styles.documentModalButton, styles.documentModalPrimary, (documentUploading || documentDeleting) && styles.disabled]}>
                <Text style={styles.documentModalPrimaryText}>{documentDeleting ? 'Deleting...' : documentUploading ? 'Uploading...' : deleteDialog ? 'Delete' : 'Upload'}</Text>
              </Pressable>
            </View>
          </View>
          )}
        </View>
      </Modal>

      {message?.type === 'success' ? (
        <Animated.View
          pointerEvents="none"
          accessibilityLiveRegion="polite"
          style={[
            styles.successToast,
            {
              top: insets.top + 78,
              opacity: successToastOpacity,
              transform: [{ translateY: successToastLift }],
            },
          ]}
        >
          <View style={styles.successToastIcon}>
            <MaterialCommunityIcons name="check-circle" size={22} color="#067647" />
          </View>
          <View style={styles.successToastCopy}>
            <Text style={styles.successToastTitle}>Success</Text>
            <Text style={styles.successToastText}>{message.text}</Text>
          </View>
        </Animated.View>
      ) : null}
    </View>
  );
}

function Section({ title, icon, iconSource, action, onAction, children }: { title: string; icon: keyof typeof MaterialCommunityIcons.glyphMap; iconSource?: number; action?: string; onAction?: () => void; children: React.ReactNode }) { return <View style={styles.section}><View style={styles.sectionHeader}><View style={styles.sectionTitleWrap}><View style={styles.sectionIcon}>{iconSource ? <Image source={iconSource} style={styles.cardHeaderArtwork} resizeMode="contain" /> : <MaterialCommunityIcons name={icon} size={19} color="#0B63CE" />}</View><Text style={styles.sectionTitle}>{title}</Text></View>{action ? <Pressable accessibilityRole="button" onPress={onAction} style={styles.sectionAction}><Text style={styles.sectionActionText}>{action}</Text></Pressable> : null}</View>{children}</View>; }
function ActionRow({ icon, label, value, onPress }: { icon: keyof typeof MaterialCommunityIcons.glyphMap; label: string; value?: string; onPress: () => void }) { return <Pressable accessibilityRole="button" onPress={onPress} style={styles.actionRow}><View style={styles.rowIcon}><MaterialCommunityIcons name={icon} size={19} color={roleTheme.customer.accent} /></View><Text style={styles.rowLabel} numberOfLines={value ? 1 : 2}>{label}</Text>{value ? <Text style={styles.rowValue} numberOfLines={1}>{value}</Text> : null}<MaterialCommunityIcons name="chevron-right" size={19} color="#9BACBE" /></Pressable>; }
function TextField({ label, ...props }: { label: string } & React.ComponentProps<typeof TextInput>) { return <View style={styles.field}><Text style={styles.fieldLabel}>{label}</Text><TextInput style={styles.fieldInput} placeholderTextColor="#8090A6" accessibilityLabel={label} {...props} /></View>; }
function documentIcon(document: CustomerDocument): keyof typeof MaterialCommunityIcons.glyphMap { if (document.mime_type?.startsWith('image/')) return 'image-outline'; if (document.mime_type === 'application/pdf' || /\.pdf$/i.test(document.file_name)) return 'file-pdf-box'; return 'file-document-outline'; }
function profileInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'C';
  const first = parts[0]?.[0] ?? '';
  const last = parts.length > 1 ? parts[parts.length - 1]?.[0] ?? '' : '';
  return (first + last).toUpperCase() || 'C';
}
function profilePhotoExtension(fileName?: string | null, mimeType?: string | null) {
  const fromName = fileName?.includes('.') ? fileName.split('.').pop()?.toLowerCase() : null;
  if (fromName && ['jpg', 'jpeg', 'png', 'webp'].includes(fromName)) return fromName;
  if (mimeType === 'image/png') return 'png';
  if (mimeType === 'image/webp') return 'webp';
  return 'jpg';
}
function formatAddress(customer: Customer | null) {
  if (!customer) return '';

  const extras = [customer.city, customer.state, customer.postal_code]
    .map((value) => value?.trim())
    .filter((value): value is string => Boolean(value));

  let address = customer.address?.trim() ?? '';
  if (!address) return extras.join(', ');

  for (const value of extras) {
    const escaped = value.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
    address = address.replace(new RegExp(`\\b${escaped}\\b`, 'gi'), ' ');
  }

  const parts = address
    .split(',')
    .map((part) => part.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const uniqueParts = parts.filter(
    (part, index) => parts.findIndex((item) => item.toLocaleLowerCase() === part.toLocaleLowerCase()) === index,
  );

  return [...uniqueParts, ...extras].filter(Boolean).join(', ');
}
async function call(phone?: string | null) { if (phone) await Linking.openURL(`tel:${phone.replace(/\s+/g, '')}`); }
async function email(address?: string | null) { if (address) await Linking.openURL(`mailto:${address}`); }
async function openMap(address?: string) { if (address) await Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`); }

const styles = StyleSheet.create({
  profileRoot: { flex: 1, position: 'relative', backgroundColor: '#FFFFFF' },
  successToast: { position: 'absolute', left: 18, right: 18, zIndex: 30, elevation: 12, minHeight: 68, borderRadius: 18, borderWidth: 1, borderColor: '#B7E4CF', backgroundColor: '#F0FBF5', paddingHorizontal: 14, paddingVertical: 11, flexDirection: 'row', alignItems: 'center', gap: 11, shadowColor: '#0B3D2E', shadowOpacity: 0.16, shadowRadius: 14, shadowOffset: { width: 0, height: 6 } },
  successToastIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  successToastCopy: { flex: 1, gap: 2 },
  successToastTitle: { color: '#05603A', fontSize: 13, lineHeight: 17, fontWeight: Platform.OS === 'ios' ? '500' : '900' },
  successToastText: { color: '#067647', fontSize: 13, lineHeight: 18, fontWeight: Platform.OS === 'ios' ? '400' : '700' },
  pageHeading: { marginTop: 0, marginBottom: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, pageTitle: { color: palette.ink, fontSize: 18, lineHeight: 23, fontWeight: Platform.OS === 'ios' ? '500' : '900' },
  hero: { minHeight: 122, marginHorizontal: -14, marginTop: 0, paddingHorizontal: 22, paddingTop: 0, paddingBottom: 4, backgroundColor: 'transparent', overflow: 'hidden', flexDirection: 'row', alignItems: 'center', gap: 14 }, avatarStage: { width: 118, height: 118, position: 'relative', alignItems: 'center', justifyContent: 'center' }, avatarShell: { width: 112, height: 112, borderRadius: 56, backgroundColor: '#FFFFFF', borderWidth: 3, borderColor: '#EAF2FF', overflow: 'hidden', shadowColor: '#000000', shadowOpacity: .3, shadowRadius: 12, elevation: 5 }, avatarFallback: { backgroundColor: '#0B3D78', alignItems: 'center', justifyContent: 'center' }, avatarImage: { width: '100%', height: '100%' }, avatarInitials: { color: '#FFFFFF', fontSize: 34, lineHeight: 40, fontWeight: Platform.OS === 'ios' ? '400' : '900', letterSpacing: 1.2 }, avatarCamera: { position: 'absolute', right: 1, bottom: 5, width: 34, height: 34, borderRadius: 17, backgroundColor: '#0B63CE', borderWidth: 3, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', zIndex: 3, elevation: 7, shadowColor: '#000000', shadowOpacity: .22, shadowRadius: 5, shadowOffset: { width: 0, height: 2 } }, avatarCameraDisabled: { opacity: .62 }, identity: { flex: 1, minWidth: 0 }, customerName: { color: palette.navy, fontSize: 21, fontWeight: Platform.OS === 'ios' ? '500' : '900' }, customerId: { color: palette.slate, fontSize: 11.5, fontWeight: Platform.OS === 'ios' ? '400' : '700', marginTop: 4 }, verified: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 99, backgroundColor: '#E2F5EC', paddingHorizontal: 8, paddingVertical: 5 }, verifiedText: { color: '#08734E', fontSize: 10.5, fontWeight: Platform.OS === 'ios' ? '400' : '900' }, pendingVerification: { backgroundColor: '#FFF3D6' }, pendingVerificationText: { color: '#875B0E' },
  kycPulseGlow: { position: 'absolute', top: -3, bottom: -3, left: -3, right: -3, borderRadius: 19, borderWidth: 4, borderColor: '#2370CF' },
  kycPulseBorder: { ...StyleSheet.absoluteFillObject, borderRadius: 16, borderWidth: 1.5, borderColor: '#2370CF' },
  kycActionCard: { minHeight: 74, marginTop: 10, borderRadius: 16, backgroundColor: '#F1F7FF', borderWidth: 1, borderColor: '#CFE1F7', paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 10 }, kycActionIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D4E6FA', alignItems: 'center', justifyContent: 'center' }, kycActionCopy: { flex: 1, minWidth: 0 }, kycActionTitle: { color: palette.navy, fontSize: 13.5, fontWeight: Platform.OS === 'ios' ? '500' : '800' }, kycActionText: { color: '#5E6E82', fontSize: 9.8, lineHeight: 14, marginTop: 3 }, reviewPill: { borderRadius: 99, backgroundColor: '#FFF3D6', paddingHorizontal: 8, paddingVertical: 5 }, reviewPillText: { color: '#875B0E', fontSize: 8.8, fontWeight: Platform.OS === 'ios' ? '400' : '700' },
  section: { borderRadius: 17, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DCE8F4', marginTop: 10, overflow: 'hidden', shadowColor: palette.ink, shadowOpacity: .035, shadowRadius: 8, elevation: 1 }, sectionHeader: { minHeight: 48, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: '#E8EEF5' }, sectionTitleWrap: { flexDirection: 'row', alignItems: 'center', gap: 9 }, sectionIcon: { width: 32, height: 32, borderRadius: 10, backgroundColor: '#F5F8FC', alignItems: 'center', justifyContent: 'center' }, cardHeaderArtwork: { width: 27, height: 27 }, cardHeaderArtworkLarge: { width: 37, height: 37 }, sectionTitle: { ...customerProfileSectionTypography }, sectionAction: { minHeight: 30, paddingHorizontal: 5, justifyContent: 'center' }, sectionActionText: { color: '#0B63CE', fontSize: 11, fontWeight: Platform.OS === 'ios' ? '500' : '900' },
  actionRow: { minHeight: 48, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 9, borderBottomWidth: 1, borderBottomColor: '#EEF2F6' }, rowIcon: { width: 27, alignItems: 'center' }, rowLabel: { flex: 1, ...customerProfileRowTypography }, rowValue: { maxWidth: 105, color: palette.slate, fontSize: 10.5, fontWeight: Platform.OS === 'ios' ? '500' : '800', textAlign: 'right' },
  editForm: { padding: 12 }, field: { marginBottom: 10 }, fieldLabel: { color: palette.slate, fontSize: 10, fontWeight: Platform.OS === 'ios' ? '400' : '900', textTransform: 'uppercase', letterSpacing: .3, marginBottom: 5 }, fieldInput: { minHeight: 42, borderRadius: 11, borderWidth: 1, borderColor: '#DCE8F4', backgroundColor: '#F8FBFF', color: palette.ink, paddingHorizontal: 10, fontSize: 12, fontWeight: Platform.OS === 'ios' ? '400' : '700' }, saveButton: { height: 42, borderRadius: 12, backgroundColor: roleTheme.customer.accent, alignItems: 'center', justifyContent: 'center', marginTop: 2 }, saveButtonText: { color: '#FFFFFF', fontSize: 12, fontWeight: Platform.OS === 'ios' ? '500' : '900' }, disabled: { opacity: .6 },
  fleetRow: { flexDirection: 'row', padding: 10, gap: 9 }, vehicleCard: { flex: 1, minWidth: 0, alignItems: 'center' }, vehicleImage: { width: '100%', height: 64 }, vehicleCopy: { alignSelf: 'stretch' }, vehicleName: { color: palette.ink, fontSize: 10.5, fontWeight: Platform.OS === 'ios' ? '500' : '900', textAlign: 'center', marginTop: 2 }, vehicleNo: { alignSelf: 'center', color: '#0B63CE', fontSize: 10, fontWeight: Platform.OS === 'ios' ? '400' : '900', backgroundColor: '#EEF5FF', borderRadius: 8, paddingHorizontal: 7, paddingVertical: 4, marginTop: 4 }, policyState: { color: '#12805C', fontSize: 9.5, fontWeight: Platform.OS === 'ios' ? '400' : '800', textAlign: 'center', marginTop: 4 }, policyDot: { color: '#2BA26A' }, emptyPanel: { minHeight: 65, margin: 10, borderRadius: 12, backgroundColor: '#F8FBFF', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 14 }, emptyPanelText: { color: palette.slate, fontSize: 11, fontWeight: Platform.OS === 'ios' ? '400' : '800', flex: 1 },
  kycVaultCard: { borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DCE8F4', marginTop: 10, overflow: 'hidden', shadowColor: palette.ink, shadowOpacity: .045, shadowRadius: 10, elevation: 2 },
  kycVaultHeader: { minHeight: 72, paddingHorizontal: 12, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 10 },
  kycVaultIcon: { width: 42, height: 42, borderRadius: 15, backgroundColor: '#EEF5FF', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#D6E8FF' },
  kycVaultCopy: { flex: 1, minWidth: 0 },
  kycVaultTitle: { color: palette.navy, fontSize: 14.5, fontWeight: Platform.OS === 'ios' ? '500' : '900' },
  kycVaultSub: { color: palette.slate, fontSize: 10.7, lineHeight: 15, fontWeight: Platform.OS === 'ios' ? '400' : '800', marginTop: 3 },
  kycVaultSummary: { flexDirection: 'row', gap: 7, paddingHorizontal: 10, paddingBottom: 10 },
  kycMiniStat: { flex: 1, minHeight: 38, borderRadius: 12, backgroundColor: '#F8FBFF', borderWidth: 1, borderColor: '#E1EAF4', alignItems: 'center', justifyContent: 'center', gap: 2 },
  kycMiniStatValue: { color: '#0B63CE', fontSize: 14, lineHeight: 16, fontWeight: Platform.OS === 'ios' ? '500' : '900' },
  kycMiniStatLabel: { color: palette.slate, fontSize: 8.8, fontWeight: Platform.OS === 'ios' ? '400' : '900', textAlign: 'center' },
  kycUploadPanel: { marginHorizontal: 10, marginBottom: 2, borderRadius: 15, borderWidth: 1, borderColor: '#DCE8F4', backgroundColor: '#FBFDFF', overflow: 'hidden' },
  kycUploadTop: { padding: 11, paddingBottom: 4, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  kycUploadLabel: { color: palette.ink, fontSize: 12, fontWeight: Platform.OS === 'ios' ? '400' : '900' },
  kycUploadHint: { color: palette.slate, fontSize: 9.7, lineHeight: 13, fontWeight: Platform.OS === 'ios' ? '400' : '700', marginTop: 2 },
  kycUploadButton: { width: 44, height: 44, borderRadius: 12, backgroundColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  kycVaultListTrigger: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'stretch' },
  kycUploadButtonDisabled: { opacity: .55 },
  kycUploadButtonText: { color: '#FFFFFF', fontSize: 10.7, fontWeight: Platform.OS === 'ios' ? '500' : '900' },
  kycTypeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, padding: 10, paddingTop: 7 },
  kycTypeChip: { minHeight: 32, borderRadius: 12, borderWidth: 1, borderColor: '#DCE8F4', backgroundColor: '#F8FBFF', paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center' },
  kycTypeChipActive: { backgroundColor: '#0B63CE', borderColor: '#0B63CE' },
  kycTypeText: { color: palette.slate, fontSize: 10.5, fontWeight: Platform.OS === 'ios' ? '400' : '900' },
  kycTypeTextActive: { color: '#FFFFFF' },
  customerDocList: { padding: 10, gap: 8 },
  customerDocTile: { minHeight: 58, borderRadius: 14, borderWidth: 1, borderColor: '#E1EAF4', backgroundColor: '#FBFDFF', padding: 9, flexDirection: 'row', alignItems: 'center', gap: 8 },
  customerDocIcon: { width: 37, height: 37, borderRadius: 13, backgroundColor: '#EEF5FF', alignItems: 'center', justifyContent: 'center' },
  customerDocCopy: { flex: 1, minWidth: 0 },
  customerDocType: { color: palette.ink, fontSize: 12, fontWeight: Platform.OS === 'ios' ? '400' : '900' },
  customerDocName: { alignSelf: 'flex-start', color: '#174E91', fontSize: 12, fontWeight: Platform.OS === 'ios' ? '500' : '700', textDecorationLine: 'underline' },
  customerDocAction: { width: 34, height: 34, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DCE8F4', alignItems: 'center', justifyContent: 'center' },
  customerDocDelete: { borderColor: '#F2C6C6', backgroundColor: '#FFF8F8' },
  emptyDocsPanel: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 16, borderRadius: 14, backgroundColor: '#F8FBFF', borderWidth: 1, borderColor: '#E1EAF4' },
  emptyDocsTitle: { color: palette.ink, fontSize: 12.5, fontWeight: Platform.OS === 'ios' ? '500' : '900', marginTop: 6 },
  emptyDocsText: { color: palette.slate, fontSize: 11, lineHeight: 16, fontWeight: Platform.OS === 'ios' ? '400' : '700', textAlign: 'center', marginTop: 4 },
  documentListCard: { height: 380, maxHeight: '82%', maxWidth: 380 },
  documentListHeader: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderBottomWidth: 1, borderBottomColor: '#E1EAF4', paddingBottom: 8, flexShrink: 0 },
  documentListScroll: { alignSelf: 'stretch', flex: 1, minHeight: 0 },
  emptyDocumentList: { flexGrow: 1, justifyContent: 'center' },
  documentListCloseButton: { alignSelf: 'stretch', flexGrow: 0, flexShrink: 0, flexBasis: 'auto', marginTop: 12 },
  contactModalBackdrop: { paddingVertical: 24, paddingHorizontal: 16 },
  contactModalCard: { maxWidth: 380, maxHeight: '100%', padding: 16 },
  contactModalSubtitle: { color: palette.slate, fontSize: 12, textAlign: 'center', marginTop: 4, marginBottom: 14 },
  contactModalScroll: { alignSelf: 'stretch', flexGrow: 0, flexShrink: 1, minHeight: 0 },
  contactAddressInput: { minHeight: 64, paddingVertical: 10, textAlignVertical: 'top' },
  contactModalActions: { marginTop: 8, flexShrink: 0 },
  contactErrorPanel: { borderRadius: 10, borderWidth: 1, borderColor: '#F2C6C6', backgroundColor: '#FFF8F8', padding: 8 },
  contactErrorDismiss: { minHeight: 32, justifyContent: 'center', alignItems: 'center' },
  documentModalBackdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(7,24,50,0.48)', paddingHorizontal: 24 },
  documentModalCard: { width: '100%', maxWidth: 340, borderRadius: 24, backgroundColor: '#FFFFFF', padding: 20, alignItems: 'center' },
  documentModalIcon: { width: 58, height: 58, borderRadius: 18, backgroundColor: '#EDF5FF', alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  documentModalTitle: { color: palette.navy, fontSize: 19, fontWeight: '800', textAlign: 'center' },
  documentModalMessage: { color: palette.slate, fontSize: 13, lineHeight: 19, textAlign: 'center', marginTop: 8 },
  documentModalError: { color: '#C43838', fontSize: 12, textAlign: 'center', marginTop: 8 },
  documentModalActions: { width: '100%', flexDirection: 'row', gap: 10, marginTop: 20 },
  documentModalButton: { flex: 1, minHeight: 46, borderRadius: 13, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  documentModalSecondary: { borderWidth: 1, borderColor: palette.navy, backgroundColor: '#FFFFFF' },
  documentModalPrimary: { backgroundColor: palette.navy },
  documentModalSecondaryText: { color: palette.navy, fontSize: 13, fontWeight: '800' },
  documentModalPrimaryText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  preferenceToggle: { minHeight: 52, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, preferenceLeft: { flexDirection: 'row', alignItems: 'center', gap: 9 },
});
