import {ClaimStageActivityRemarks} from '../../components/claim-stage-activity-remarks';
import {DriverInjuryFields,emptyInjury,readInjury,validInjury,type DriverInjury} from '../../components/claim-driver-injury';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as Location from 'expo-location';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppDatePicker } from '@/components/design-system';
import { ExternalClaimErrorPopup } from '@/components/external-claim-error-popup';
import { IncidentVoiceNote, type IncidentVoiceNoteFile } from '@/components/incident-voice-note';
import { ClaimActionBar, ClaimFormSection, ClaimIdentityCard, ExternalClaimStageHeader } from '@/components/external-claim-ui';
import { LoadingState, Screen, TextField } from '@/components/ui';
import { getCurrentSession } from '@/lib/auth';
import { readClaimDocumentBytes,
  claimUploadFileReadMessage,
  claimUploadMetadataMessage,
  claimUploadStorageErrorStatus,
  claimUploadStorageMessage,
  claimUploadTooLargeMessage,
  classifyClaimUploadStorageError,
  resolveClaimUploadDescriptor,
} from '@/lib/claim-document-upload';
import { type ClaimMilestone } from '@/lib/claim-service-mode';
import { detailRecord, stringValue, validateStageChronology } from '@/lib/self-managed-claim-timeline';
import { supabase } from '@/lib/supabase';
import { palette } from '@/lib/theme';
import { prepareVideoForUpload } from '@/lib/video-compression';
import type { ClaimDocument, Vehicle } from '@/lib/types';

type ExternalPolicy = {
  id: string;
  customer_id: string;
  vehicle_id: string;
  insurance_company_id: string;
  policy_no: string;
  policy_type: string;
  start_date: string;
  end_date: string;
};

type TimeTarget = 'incident' | 'intimation' | null;
type DocumentKey = 'rc' | 'insurance' | 'licence' | 'gr' | 'accident_photo' | 'accident_video' | 'bulk';
type PickedDocument = { name: string; uri: string; mimeType?: string | null; size?: number | null };
type DocumentTileState = 'idle' | 'ready' | 'saved';
type DeleteTarget = { key: DocumentKey; title: string } | null;
type DocumentTileIconName = keyof typeof MaterialCommunityIcons.glyphMap;
type LocationNotice = { tone: 'info' | 'error'; text: string } | null;
type UploadClaimTarget = { id: string; controlNo: string };

const MAX_UPLOAD_SIZE_BYTES = 5 * 1024 * 1024;
const MAX_VIDEO_UPLOAD_SIZE_BYTES = 50 * 1024 * 1024;
const CLAIM_UPLOAD_MAX_ATTEMPTS = 3;
const CLAIM_UPLOAD_RETRY_DELAY_MS = 350;
const DOCUMENT_TYPE_BY_KEY: Record<Exclude<DocumentKey, 'bulk'>, string> = {
  rc: 'RC Copy',
  insurance: 'Insurance Copy',
  licence: 'Driver Licence',
  gr: 'GR / Load Bill',
  accident_photo: 'Accident Photo',
  accident_video: 'Accident Video',
};
const BULK_DOCUMENT_TYPE = 'Spot Intimation Attachment';
const VOICE_NOTE_DOCUMENT_TYPE = 'Incident Voice Note';

function isMultiMediaKey(key: Exclude<DocumentKey, 'bulk'>): key is 'accident_photo' | 'accident_video' {
  return key === 'accident_photo' || key === 'accident_video';
}

function waitForClaimUploadRetry(attempt: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, CLAIM_UPLOAD_RETRY_DELAY_MS * attempt));
}

export default function SelfManagedClaimScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ externalPolicyId?: string; id?: string; documentType?: string }>();
  const externalPolicyId = typeof params.externalPolicyId === 'string' ? params.externalPolicyId : '';
  const claimId = typeof params.id === 'string' ? params.id : '';
  const editing = Boolean(claimId);
  const focusDocumentType = typeof params.documentType === 'string' ? params.documentType : '';
  const [documentSectionY, setDocumentSectionY] = useState<number | null>(null);
  const [policy, setPolicy] = useState<ExternalPolicy | null>(null);
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [insurerName, setInsurerName] = useState('Insurance company');
  const [claimNo, setClaimNo] = useState('');
  const [draftClaimId, setDraftClaimId] = useState('');
  const [draftClaimNo, setDraftClaimNo] = useState('');
  const [incidentDate, setIncidentDate] = useState('');
  const [incidentTime, setIncidentTime] = useState('');
  const [intimationDate, setIntimationDate] = useState('');
  const [intimationTime, setIntimationTime] = useState('');
  const [driver, setDriver] = useState('');
  const [injury,setInjury]=useState<DriverInjury>(emptyInjury);
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState('');
  const [locationNotice, setLocationNotice] = useState<LocationNotice>(null);
  const [locating, setLocating] = useState(false);
  const [milestones, setMilestones] = useState<ClaimMilestone[]>([]);
  const [documents, setDocuments] = useState<Record<DocumentKey, PickedDocument[]>>({ rc: [], insurance: [], licence: [], gr: [], accident_photo: [], accident_video: [], bulk: [] });
  const [savedDocumentTypes, setSavedDocumentTypes] = useState<string[]>([]);
  const [savedDocuments, setSavedDocuments] = useState<ClaimDocument[]>([]);
  const [savedBulkCount, setSavedBulkCount] = useState(0);
  const [uploadingDocuments, setUploadingDocuments] = useState(false);
  const [videoProcessingStatus, setVideoProcessingStatus] = useState('');
  const [voiceNote, setVoiceNote] = useState<IncidentVoiceNoteFile | null>(null);
  const [voiceRecording, setVoiceRecording] = useState(false);
  const [message, setMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget>(null);
  const [validationMessage, setValidationMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [timeTarget, setTimeTarget] = useState<TimeTarget>(null);
  const [createdClaimSuccess, setCreatedClaimSuccess] = useState<{ id: string; controlNo: string } | null>(null);

  useEffect(() => {
    if (!successMessage) return;
    const timer = setTimeout(() => setSuccessMessage(''), 2800);
    return () => clearTimeout(timer);
  }, [successMessage]);

  useEffect(() => {
    let active = true;
    void (async () => {
      if (editing) {
        const [claimResult, milestoneResult, documentResult] = await Promise.all([
          (supabase as any).from('claims').select('id,claim_no,customer_id,vehicle_id,external_policy_id,accident_at,accident_location,claim_service_mode,customer_driver_injury').eq('id', claimId).maybeSingle(),
          (supabase as any).from('claim_milestones').select('*').eq('claim_id', claimId),
          (supabase as any).from('claim_documents').select('*').eq('claim_id', claimId).order('created_at', { ascending: false }),
        ]);
        if (!active) return;
        const claim = claimResult.data as any;
        setClaimNo(claim?.claim_no ?? '');
        if (!claim || !claim.external_policy_id) {
          setMessage('This external claim is not available for self-tracked editing.');
          setLoading(false);
          return;
        }
        const [policyResult, vehicleResult] = await Promise.all([
          (supabase as any).from('external_policies').select('*').eq('id', claim.external_policy_id).maybeSingle(),
          supabase.from('vehicles').select('*').eq('id', claim.vehicle_id).maybeSingle(),
        ]);
        if (!active) return;
        const nextPolicy = policyResult.data as ExternalPolicy | null;
        setPolicy(nextPolicy);
        setVehicle(vehicleResult.data ?? null);
        const existingDocuments = (documentResult.data ?? []) as ClaimDocument[];
        const existingTypes = existingDocuments.map((item) => String(item.document_type || '')).filter(Boolean);
        setSavedDocuments(existingDocuments);
        setSavedDocumentTypes(existingTypes);
        setSavedBulkCount(existingTypes.filter((type: string) => type === BULK_DOCUMENT_TYPE).length);
        if (nextPolicy?.insurance_company_id) {
          const insurerResult = await supabase.from('insurance_companies').select('name').eq('id', nextPolicy.insurance_company_id).maybeSingle();
          if (active && insurerResult.data?.name) setInsurerName(insurerResult.data.name);
        }
        const nextMilestones = (milestoneResult.data ?? []) as ClaimMilestone[];
        setMilestones(nextMilestones);
        const spot = nextMilestones.find((item) => item.milestone_key === 'spot_intimation');
        const details = detailRecord(spot?.details);
        setInjury(readInjury(typeof details.driver_injured==='boolean'?details:claim.customer_driver_injury));
        const incident = claim.accident_at ? new Date(claim.accident_at) : null;
        if (incident && !Number.isNaN(incident.getTime())) {
          setIncidentDate(toLocalDate(incident));
          setIncidentTime(toLocalTime(incident));
        }
        const intimationAt = parseStoredDateTime(stringValue(details.spot_intimation_at));
        if (intimationAt) {
          setIntimationDate(toLocalDate(intimationAt));
          setIntimationTime(toLocalTime(intimationAt));
        }
        setDriver(stringValue(details.driver_name));
        setPhone(stringValue(details.driver_phone));
        setLocation(stringValue(details.location) || claim.accident_location || '');
        setLoading(false);
        return;
      }

      if (!externalPolicyId) { setMessage('Select a policy before starting a claim.'); setLoading(false); return; }
      const { data } = await (supabase as any).from('external_policies').select('*').eq('id', externalPolicyId).maybeSingle();
      if (!active) return;
      const next = data as ExternalPolicy | null;
      if (!next) { setMessage('This customer-added policy is not available.'); setLoading(false); return; }
      const [vehicleResult, insurerResult] = await Promise.all([
        supabase.from('vehicles').select('*').eq('id', next.vehicle_id).maybeSingle(),
        supabase.from('insurance_companies').select('name').eq('id', next.insurance_company_id).maybeSingle(),
      ]);
      if (!active) return;
      setPolicy(next);
      setVehicle(vehicleResult.data ?? null);
      if (insurerResult.data?.name) setInsurerName(insurerResult.data.name);
      setLoading(false);
    })();
    return () => { active = false; };
  }, [claimId, editing, externalPolicyId]);

  async function ensureUploadClaim(): Promise<UploadClaimTarget | null> {
    if (!policy) {
      setMessage('The external policy is not ready yet. Please try again.');
      return null;
    }

    if (editing) return { id: claimId, controlNo: claimNo };
    if (draftClaimId) return { id: draftClaimId, controlNo: draftClaimNo };

    const { data, error } = await (supabase.rpc as any)('ensure_self_managed_external_claim_draft', {
      p_customer_id: policy.customer_id,
      p_vehicle_id: policy.vehicle_id,
      p_external_policy_id: policy.id,
    });
    if (error) {
      setMessage(error.message || 'We could not prepare this claim for document upload.');
      return null;
    }

    const draft = Array.isArray(data) ? data[0] : data;
    if (!draft?.claim_id) {
      setMessage('We could not prepare this claim for document upload. Please try again.');
      return null;
    }

    const nextControlNo = typeof draft.claim_no === 'string' ? draft.claim_no.trim() : '';
    setDraftClaimId(draft.claim_id);
    setDraftClaimNo(nextControlNo);
    return { id: draft.claim_id, controlNo: nextControlNo };
  }

  async function pickDocument(key: Exclude<DocumentKey, 'bulk'>) {
    if (uploadingDocuments) return;
    setMessage('');
    const multiMedia = isMultiMediaKey(key);
    const pickerTypes = key === 'accident_video' ? ['video/*'] : key === 'accident_photo' ? ['image/*'] : ['application/pdf', 'image/*'];
    const result = await DocumentPicker.getDocumentAsync({ type: pickerTypes, multiple: multiMedia, copyToCacheDirectory: true });
    if (result.canceled || !result.assets?.length) return;
    const pickedFiles: PickedDocument[] = result.assets.map((asset) => ({ name: asset.name, uri: asset.uri, mimeType: asset.mimeType, size: asset.size ?? null }));
    const maxUploadSizeBytes = key === 'accident_video' ? MAX_VIDEO_UPLOAD_SIZE_BYTES : MAX_UPLOAD_SIZE_BYTES;
    const maxUploadSizeLabel = key === 'accident_video' ? '50 MB' : '5 MB';
    const tooLarge = pickedFiles.find((file) => file.size !== null && file.size !== undefined && file.size > maxUploadSizeBytes);
    if (tooLarge) return setMessage(claimUploadTooLargeMessage(tooLarge.name, maxUploadSizeLabel));
    const unsupported = pickedFiles.map((file) => resolveClaimUploadDescriptor(file)).find((descriptor) => !descriptor.ok);
    if (unsupported && !unsupported.ok) return setMessage(unsupported.message);

    setUploadingDocuments(true);
    const target = await ensureUploadClaim();
    if (!target || !policy) {
      setUploadingDocuments(false);
      return;
    }

    const uploadedDocuments: ClaimDocument[] = [];
    let firstFailureMessage = '';
    for (const picked of pickedFiles) {
      const uploaded = await uploadClaimDocument(target.id, policy.customer_id, DOCUMENT_TYPE_BY_KEY[key], picked);
      if (uploaded.ok && uploaded.document) uploadedDocuments.push(uploaded.document);
      else if (!firstFailureMessage) firstFailureMessage = uploaded.message;
    }
    setUploadingDocuments(false);
    if (uploadedDocuments.length) {
      setSavedDocuments((current) => [...uploadedDocuments, ...current]);
      setSavedDocumentTypes((current) => [...current.filter((type) => type !== DOCUMENT_TYPE_BY_KEY[key]), DOCUMENT_TYPE_BY_KEY[key]]);
    }
    if (uploadedDocuments.length !== pickedFiles.length) setMessage(`${uploadedDocuments.length} of ${pickedFiles.length} files were saved. ${firstFailureMessage || 'Please retry the remaining files.'}`);
    setDocuments((current) => ({ ...current, [key]: [] }));
  }

  async function pickBulkDocuments() {
    if (uploadingDocuments) return;
    setMessage('');
    const result = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/*'], multiple: true, copyToCacheDirectory: true });
    if (result.canceled || !result.assets?.length) return;
    const additions: PickedDocument[] = result.assets.map((asset) => ({ name: asset.name, uri: asset.uri, mimeType: asset.mimeType, size: asset.size ?? null }));
    const tooLarge = additions.find((file) => file.size !== null && file.size !== undefined && file.size > MAX_UPLOAD_SIZE_BYTES);
    if (tooLarge) return setMessage(claimUploadTooLargeMessage(tooLarge.name, '5 MB'));
    const unsupported = additions.map((file) => resolveClaimUploadDescriptor(file)).find((descriptor) => !descriptor.ok);
    if (unsupported && !unsupported.ok) return setMessage(unsupported.message);

    setUploadingDocuments(true);
    const target = await ensureUploadClaim();
    if (!target || !policy) {
      setUploadingDocuments(false);
      return;
    }

    let successCount = 0;
    let firstFailureMessage = '';
    for (const file of additions) {
      const uploaded = await uploadClaimDocument(target.id, policy.customer_id, BULK_DOCUMENT_TYPE, file);
      if (uploaded.ok) successCount += 1;
      else if (!firstFailureMessage) firstFailureMessage = uploaded.message;
    }
    setUploadingDocuments(false);
    if (successCount !== additions.length) setMessage(`${successCount} of ${additions.length} documents were saved. ${firstFailureMessage || 'Please retry the remaining files.'}`);
    if (successCount) setSavedBulkCount((current) => current + successCount);
    setDocuments((current) => ({ ...current, bulk: [] }));
  }

  async function removeSavedDocuments(documentType: string) {
    const targetClaimId = editing ? claimId : draftClaimId;
    if (!targetClaimId || uploadingDocuments) return true;
    setMessage('');
    setUploadingDocuments(true);
    try {
      const { data, error } = await (supabase as any).from('claim_documents').select('id,storage_bucket,storage_path').eq('claim_id', targetClaimId).eq('document_type', documentType);
      if (error) {
        setMessage('We could not load the saved document for removal. Please try again.');
        return false;
      }
      const rows = data ?? [];
      if (!rows.length) return true;
      const ids = rows.map((item: any) => item.id).filter(Boolean);
      if (ids.length) {
        const removeRecords = await (supabase as any).from('claim_documents').delete().in('id', ids);
        if (removeRecords.error) {
          setMessage('We could not remove the document from this claim. Please try again.');
          return false;
        }
      }
      const pathsByBucket = new Map<string, string[]>();
      for (const item of rows) {
        if (!item.storage_bucket || !item.storage_path) continue;
        const bucket = String(item.storage_bucket);
        pathsByBucket.set(bucket, [...(pathsByBucket.get(bucket) ?? []), String(item.storage_path)]);
      }
      for (const [bucket, paths] of pathsByBucket) {
        const storageResult = await supabase.storage.from(bucket).remove(paths);
        if (storageResult.error) setMessage('The document was removed from the claim, but storage cleanup could not be completed.');
      }
      return true;
    } finally {
      setUploadingDocuments(false);
    }
  }

  async function removeSavedDocument(document: ClaimDocument) {
    const targetClaimId = editing ? claimId : draftClaimId;
    if (!targetClaimId || uploadingDocuments) return false;
    setMessage('');
    setSuccessMessage('');
    setUploadingDocuments(true);
    try {
      const removeRecord = await (supabase as any).from('claim_documents').delete().eq('id', document.id).eq('claim_id', targetClaimId);
      if (removeRecord.error) {
        setMessage('We could not remove the document from this claim. Please try again.');
        return false;
      }
      if (document.storage_bucket && document.storage_path) {
        const storageResult = await supabase.storage.from(document.storage_bucket).remove([document.storage_path]);
        if (storageResult.error) {
          setMessage('The document was removed from the claim, but storage cleanup could not be completed.');
        }
      }
      return true;
    } finally {
      setUploadingDocuments(false);
    }
  }

  async function removeDocument(key: Exclude<DocumentKey, 'bulk'>) {
    if (uploadingDocuments) return;
    const type = DOCUMENT_TYPE_BY_KEY[key];

    if (isMultiMediaKey(key)) {
      const queuedCount = documents[key].length;
      const savedCount = savedDocuments.filter((item) => item.document_type === type).length;
      if (queuedCount) setDocuments((current) => ({ ...current, [key]: [] }));
      if (savedCount) {
        const removed = await removeSavedDocuments(type);
        if (!removed) return;
        setSavedDocuments((current) => current.filter((item) => item.document_type !== type));
        setSavedDocumentTypes((current) => current.filter((item) => item !== type));
      }
      if (queuedCount || savedCount) setSuccessMessage(`${key === 'accident_photo' ? 'Accident photos' : 'Accident videos'} deleted successfully`);
      return;
    }

    if (documents[key].length) {
      setDocuments((current) => ({ ...current, [key]: [] }));
      setSavedDocumentTypes((current) => current.filter((item) => item !== type));
      setSuccessMessage('Document deleted successfully');
      return;
    }
    const savedDocument = savedDocuments.find((item) => item.document_type === type);
    if (!savedDocument) return;
    const removed = await removeSavedDocument(savedDocument);
    if (!removed) return;
    setSavedDocuments((current) => current.filter((item) => item.document_type !== type));
    setSavedDocumentTypes((current) => current.filter((item) => item !== type));
    setDocuments((current) => ({ ...current, [key]: [] }));
    setSuccessMessage('Document deleted successfully');
  }

  async function removeBulkDocuments() {
    if (uploadingDocuments) return;
    if (documents.bulk.length) setDocuments((current) => ({ ...current, bulk: [] }));
    if (!savedBulkCount) {
      setSuccessMessage('Selected documents removed successfully.');
      return;
    }
    const removed = await removeSavedDocuments(BULK_DOCUMENT_TYPE);
    if (removed) {
      setSavedBulkCount(0);
      setSavedDocuments((current) => current.filter((item) => item.document_type !== BULK_DOCUMENT_TYPE));
      setSuccessMessage('Uploaded documents deleted successfully.');
    }
  }

  function requestDelete(key: DocumentKey, title: string) {
    if (uploadingDocuments) return;
    setSuccessMessage('');
    setDeleteTarget({ key, title });
  }

  async function confirmDelete() {
    const target = deleteTarget;
    if (!target) return;
    setDeleteTarget(null);
    if (target.key === 'bulk') {
      await removeBulkDocuments();
      return;
    }
    await removeDocument(target.key);
  }

  function savedDocumentFor(key: Exclude<DocumentKey, 'bulk'>) {
    const type = DOCUMENT_TYPE_BY_KEY[key];
    return savedDocuments.find((item) => item.document_type === type) ?? null;
  }

  function mediaCount(key: 'accident_photo' | 'accident_video') {
    const type = DOCUMENT_TYPE_BY_KEY[key];
    return savedDocuments.filter((item) => item.document_type === type).length + documents[key].length;
  }

  function mediaStatusLabel(key: 'accident_photo' | 'accident_video') {
    const count = mediaCount(key);
    if (!count) return undefined;
    const noun = key === 'accident_photo' ? 'photo' : 'video';
    const status = savedDocuments.some((item) => item.document_type === DOCUMENT_TYPE_BY_KEY[key]) ? 'saved' : 'ready';
    return `${count} ${noun}${count === 1 ? '' : 's'} ${status}`;
  }

  async function uploadClaimDocument(targetClaimId: string, customerId: string, documentType: string, pickedFile: PickedDocument) {
    const isAccidentVideo = documentType === DOCUMENT_TYPE_BY_KEY.accident_video;
    const storageBucket = 'claim-documents';
    let storagePath = '';
    let storageUploaded = false;
    try {
      const session = await getCurrentSession();
      if (!session?.user) return { ok: false, message: 'Please sign in again before uploading documents.', document: null };
      let uploadUri = pickedFile.uri;
      let uploadName = pickedFile.name;
      let uploadMimeType = pickedFile.mimeType;
      if (isAccidentVideo) {
        setVideoProcessingStatus(pickedFile.size && pickedFile.size > 10 * 1024 * 1024 ? 'Preparing video for compression…' : 'Preparing video…');
        try {
          const prepared = await prepareVideoForUpload(pickedFile.uri, pickedFile.size, (progress) => {
            setVideoProcessingStatus(`Compressing video… ${Math.round(progress * 100)}%`);
          });
          uploadUri = prepared.uri;
          if (prepared.compressed) {
            const stem = pickedFile.name.replace(/\.[^.]+$/, '') || 'accident-video';
            uploadName = `${stem}.mp4`;
            uploadMimeType = 'video/mp4';
          }
          setVideoProcessingStatus(prepared.compressed ? 'Uploading compressed video…' : 'Uploading video…');
        } catch {
          return { ok: false, message: `${pickedFile.name || 'The selected video'} could not be prepared for upload. Please try again.`, document: null };
        }
      }

      const descriptor = resolveClaimUploadDescriptor({ name: uploadName, mimeType: uploadMimeType });
      if (!descriptor.ok) return { ok: false, message: descriptor.message, document: null };
      uploadMimeType = descriptor.mimeType;
      storagePath = `${customerId}/${targetClaimId}/${Date.now()}-${Math.random().toString(36).slice(2)}.${descriptor.storageExtension}`;

      let body: ArrayBuffer;
      try {
        body = await readClaimDocumentBytes(uploadUri);
      } catch {
        return { ok: false, message: claimUploadFileReadMessage(pickedFile.name), document: null };
      }

      const maxUploadSizeBytes = isAccidentVideo ? MAX_VIDEO_UPLOAD_SIZE_BYTES : MAX_UPLOAD_SIZE_BYTES;
      const maxUploadSizeLabel = isAccidentVideo ? '50 MB' : '5 MB';
      if (body.byteLength > maxUploadSizeBytes) return { ok: false, message: claimUploadTooLargeMessage(pickedFile.name, maxUploadSizeLabel), document: null };

      let authRefreshAttempted = false;
      for (let attempt = 1; attempt <= CLAIM_UPLOAD_MAX_ATTEMPTS; attempt += 1) {
        let uploadError: unknown = null;
        try {
          const uploadResult = await supabase.storage.from(storageBucket).upload(storagePath, body, {
            contentType: uploadMimeType,
            upsert: false,
          });
          uploadError = uploadResult.error;
        } catch (error) {
          uploadError = error;
        }

        if (!uploadError) {
          storageUploaded = true;
          break;
        }

        const failureKind = classifyClaimUploadStorageError(uploadError);
        console.warn('Self-managed claim document storage upload attempt failed', {
          attempt,
          kind: failureKind,
          status: claimUploadStorageErrorStatus(uploadError),
        });

        if (failureKind === 'already_exists' && attempt > 1) {
          storageUploaded = true;
          break;
        }

        const canRefreshAuth = failureKind === 'auth' && !authRefreshAttempted && attempt < CLAIM_UPLOAD_MAX_ATTEMPTS;
        const canRetryTransient = failureKind === 'transient' && attempt < CLAIM_UPLOAD_MAX_ATTEMPTS;
        if (!canRefreshAuth && !canRetryTransient) break;

        if (canRefreshAuth) {
          authRefreshAttempted = true;
          const { error: refreshError } = await supabase.auth.refreshSession();
          if (refreshError) break;
        }

        await waitForClaimUploadRetry(attempt);
      }

      if (!storageUploaded) return { ok: false, message: claimUploadStorageMessage(pickedFile.name, true), document: null };

      const { data, error } = await supabase.from('claim_documents').insert({
        claim_id: targetClaimId,
        customer_id: customerId,
        document_type: documentType,
        file_name: uploadName,
        storage_bucket: storageBucket,
        storage_path: storagePath,
        mime_type: uploadMimeType,
        file_size: body.byteLength,
        uploaded_by: session.user.id,
      }).select('*').single();
      if (error) {
        await supabase.storage.from(storageBucket).remove([storagePath]);
        storageUploaded = false;
        return { ok: false, message: claimUploadMetadataMessage(pickedFile.name), document: null };
      }
      return { ok: true, message: '', document: data as ClaimDocument };
    } catch {
      if (storageUploaded && storagePath) await supabase.storage.from(storageBucket).remove([storagePath]);
      return { ok: false, message: `${pickedFile.name || 'The selected document'} could not be uploaded. Please try again.`, document: null };
    } finally {
      if (isAccidentVideo) setVideoProcessingStatus('');
    }
  }

  async function persistPendingDocuments(targetClaimId: string, customerId: string) {
    const queued: Array<{ type: string; file: PickedDocument }> = [
      ...documents.rc.map((file) => ({ type: DOCUMENT_TYPE_BY_KEY.rc, file })),
      ...documents.insurance.map((file) => ({ type: DOCUMENT_TYPE_BY_KEY.insurance, file })),
      ...documents.licence.map((file) => ({ type: DOCUMENT_TYPE_BY_KEY.licence, file })),
      ...documents.gr.map((file) => ({ type: DOCUMENT_TYPE_BY_KEY.gr, file })),
      ...documents.accident_photo.map((file) => ({ type: DOCUMENT_TYPE_BY_KEY.accident_photo, file })),
      ...documents.accident_video.map((file) => ({ type: DOCUMENT_TYPE_BY_KEY.accident_video, file })),
      ...documents.bulk.map((file) => ({ type: BULK_DOCUMENT_TYPE, file })),
      ...(voiceNote ? [{ type: VOICE_NOTE_DOCUMENT_TYPE, file: voiceNote }] : []),
    ];
    if (!queued.length) return { total: 0, saved: 0, firstFailureMessage: '' };

    setUploadingDocuments(true);
    let saved = 0;
    let firstFailureMessage = '';
    for (const item of queued) {
      const result = await uploadClaimDocument(targetClaimId, customerId, item.type, item.file);
      if (result.ok) saved += 1;
      else if (!firstFailureMessage) firstFailureMessage = result.message;
    }
    setUploadingDocuments(false);
    return { total: queued.length, saved, firstFailureMessage };
  }

  async function captureCurrentLocation() {
    if (locating) return;
    setLocationNotice(null);
    setLocating(true);

    try {
      const servicesEnabled = await Location.hasServicesEnabledAsync();
      if (!servicesEnabled) {
        setLocationNotice({ tone: 'error', text: 'Turn on device location services, or enter the location manually.' });
        return;
      }

      let permission = await Location.getForegroundPermissionsAsync();
      if (permission.status !== Location.PermissionStatus.GRANTED) {
        permission = await Location.requestForegroundPermissionsAsync();
      }

      if (permission.status !== Location.PermissionStatus.GRANTED) {
        setLocationNotice({ tone: 'error', text: 'Location permission is not available. You can still enter the location manually.' });
        return;
      }

      const current = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const coordinates = { latitude: current.coords.latitude, longitude: current.coords.longitude };
      let resolvedLocation = `${coordinates.latitude.toFixed(6)}, ${coordinates.longitude.toFixed(6)}`;

      try {
        const [address] = await Location.reverseGeocodeAsync(coordinates);
        if (address) {
          const parts = [address.name, address.street, address.district, address.city || address.subregion, address.region, address.postalCode]
            .map((part) => part?.trim())
            .filter((part): part is string => Boolean(part));
          const uniqueParts = parts.filter((part, index, items) => items.findIndex((candidate) => candidate.toLowerCase() === part.toLowerCase()) === index);
          if (uniqueParts.length) resolvedLocation = uniqueParts.join(', ');
        }
      } catch (error) {
        console.warn('Spot Intimation reverse geocoding failed; using coordinates instead', error);
      }

      setLocation(resolvedLocation);
      setLocationNotice({ tone: 'info', text: 'Current location added. You can edit it if needed.' });
    } catch (error) {
      console.warn('Spot Intimation GPS location capture failed', error);
      setLocationNotice({ tone: 'error', text: 'Could not fetch your current location. Please try again or enter it manually.' });
    } finally {
      setLocating(false);
    }
  }

  async function submit() {
    if (!policy || !vehicle || saving || uploadingDocuments || voiceRecording) return;
    setMessage('');
    setValidationMessage('');
    const missingMandatoryFields = [
      !incidentDate ? 'Accident Date' : '',
      !incidentTime ? 'Accident Time' : '',
      !intimationDate ? 'Spot Intimation Date' : '',
      !intimationTime ? 'Spot Intimation Time' : '',
    ].filter(Boolean);
    if (missingMandatoryFields.length) {
      return setValidationMessage(`Please complete the required Stage 1 fields: ${missingMandatoryFields.join(', ')}.`);
    }

    const incidentAt = parseDateTime(incidentDate, incidentTime);
    const spotIntimationAt = parseDateTime(intimationDate, intimationTime);
    if (!incidentAt) return setValidationMessage('Please enter Accident Date and Time.');
    if (!spotIntimationAt) return setValidationMessage('Please enter Spot Intimation Date and Time.');
    if (incidentAt.getTime() > Date.now()) return setValidationMessage('Accident Date / Time cannot be in the future.');
    if (spotIntimationAt.getTime() > Date.now()) return setValidationMessage('Spot Intimation Date / Time cannot be in the future.');
    if (spotIntimationAt.getTime() < incidentAt.getTime()) return setValidationMessage('Spot Intimation Date / Time cannot be earlier than Accident Date / Time.');
    if(!validInjury(injury)) return setValidationMessage('Enter injury remarks (up to 2,000 characters).');
    const chronology = validateStageChronology('spot_intimation', spotIntimationAt.toISOString(), milestones);
    if (chronology) return setValidationMessage(chronology);

    setSaving(true);
    const details = {
      incident_at: incidentAt.toISOString(),
      spot_intimation_at: spotIntimationAt.toISOString(),
      ...injury,
      driver_name: driver.trim() || null,
      driver_phone: phone.trim() || null,
      location: location.trim() || null,
    };

    if (editing) {
      const current = milestones.find((item) => item.milestone_key === 'spot_intimation');
      const session = await getCurrentSession();
      if (!session?.user) { setSaving(false); return router.replace('/login'); }
      const [claimUpdate, milestoneUpdate] = await Promise.all([
        (supabase as any).from('claims').update({ accident_at: incidentAt.toISOString(), accident_location: location.trim() || null }).eq('id', claimId),
        (supabase as any).from('claim_milestones').upsert({
          claim_id: claimId,
          milestone_key: 'spot_intimation',
          milestone_status: 'completed',
          details: { ...detailRecord(current?.details), ...details },
          completed_at: current?.completed_at ?? new Date().toISOString(),
          recorded_by: session.user.id,
          recorded_by_actor: 'customer',
        }, { onConflict: 'claim_id,milestone_key' }),
      ]);
      if (claimUpdate.error || milestoneUpdate.error) { setSaving(false); return setMessage(claimUpdate.error?.message || milestoneUpdate.error?.message || 'We could not update Spot Intimation.'); }
      const persisted = await persistPendingDocuments(claimId, policy.customer_id);
      setSaving(false);
      if (persisted.saved !== persisted.total) setMessage(`${persisted.saved} of ${persisted.total} queued documents were saved. ${persisted.firstFailureMessage || 'You can retry the remaining documents from Spot Intimation.'}`);
      router.replace({ pathname: '/customer/self-managed-spot-status', params: { id: claimId } });
      return;
    }

    const draft = await ensureUploadClaim();
    if (!draft) {
      setSaving(false);
      return;
    }

    const { data, error } = await (supabase.rpc as any)('finalize_self_managed_external_claim_draft_with_injury', {
      p_claim_id: draft.id,
      p_accident_at: incidentAt.toISOString(),
      p_spot_intimation_at: spotIntimationAt.toISOString(),
      p_driver_name: driver.trim() || null,
      p_driver_phone: phone.trim() || null,
      p_location: location.trim() || null,
      p_driver_injury: injury,
    });
    if (error) { setSaving(false); return setMessage(error.message || 'We could not start claim tracking.'); }
    const created = {claim_id:draft.id,claim_no:draft.controlNo};

    const persisted = await persistPendingDocuments(created.claim_id, policy.customer_id);
    setSaving(false);
    if (persisted.saved !== persisted.total) setMessage(`${persisted.saved} of ${persisted.total} selected documents were saved to the claim. ${persisted.firstFailureMessage || 'The saved documents are available in Claim Tracker.'}`);

    let controlNo = typeof created.claim_no === 'string' ? created.claim_no.trim() : draft.controlNo || draftClaimNo;
    if (!controlNo) {
      const claimResult = await (supabase as any).from('claims').select('claim_no').eq('id', created.claim_id).maybeSingle();
      controlNo = typeof claimResult.data?.claim_no === 'string' ? claimResult.data.claim_no.trim() : '';
    }
    if (!controlNo) {
      return setMessage('Stage 1 was saved, but the Control No. could not be loaded. Open the claim from My Claims to continue.');
    }

    setCreatedClaimSuccess({ id: created.claim_id, controlNo });
  }

  function tileState(key: Exclude<DocumentKey, 'bulk'>): DocumentTileState {
    const type = DOCUMENT_TYPE_BY_KEY[key];
    if (savedDocumentTypes.includes(type)) return 'saved';
    if (documents[key].length) return 'ready';
    return 'idle';
  }

  if (loading) return <Screen title="Spot Intimation"><LoadingState label={editing ? 'Opening Spot Intimation' : 'Opening policy'} /></Screen>;

  return (
    <Screen title="Spot Intimation" showTitleHeader={false} scrollTargetY={focusDocumentType ? documentSectionY : null}>
      <ExternalClaimStageHeader
        step={1}
        title="Spot Intimation"
        subtitle="Start tracking an incident."
        vehicleNo={vehicle?.vehicle_no ?? undefined}
        claimNo={claimNo || undefined}
        onBack={() => router.back()}
      />

      {policy ? <ClaimIdentityCard claimNo={claimNo || (editing ? 'Claim' : 'New claim')} insurerName={insurerName} vehicleNo={vehicle?.vehicle_no ?? 'Vehicle'} policyNo={policy.policy_no} vehicleMeta={[vehicle?.make, vehicle?.model].filter(Boolean).join(' · ')} /> : null}

      <ExternalClaimErrorPopup
        visible={Boolean(message)}
        message={message}
        title="Something went wrong"
        onClose={() => setMessage('')}
      />

      <ClaimFormSection title="Incident Details" subtitle="Accident date, time and first insurer intimation" iconImage={require('../../assets/claims/claim-intimation.png')}>
        <AppDatePicker label="Accident Date *" value={incidentDate} onChange={setIncidentDate} maxDate={todayIsoDate()} />
        <TimePickerField label="Accident Time *" value={incidentTime} onPress={() => setTimeTarget('incident')} />
        <View style={styles.subsection}><Text style={styles.subsectionTitle}>Spot Intimation</Text></View>
        <AppDatePicker label="Spot Intimation Date *" value={intimationDate} onChange={setIntimationDate} maxDate={todayIsoDate()} />
        <TimePickerField label="Spot Intimation Time *" value={intimationTime} onPress={() => setTimeTarget('intimation')} />
        <View style={styles.gap} />
        <TextField label="Driver Name (Optional)" value={driver} onChangeText={setDriver} />
        <View style={styles.gap} />
        <TextField label="Driver Number (Optional)" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
        <View style={styles.gap} />
        <View style={styles.locationFieldWrap}>
          <TextField label="Location (Optional)" value={location} onChangeText={(value) => { setLocation(value); setLocationNotice(null); }} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={locating ? 'Locating current location' : 'Use current location'}
            accessibilityState={{ disabled: locating }}
            hitSlop={8}
            disabled={locating}
            onPress={() => void captureCurrentLocation()}
            style={({ pressed }) => [styles.gpsLocationInlineAction, locating && styles.gpsLocationButtonDisabled, pressed && !locating && styles.gpsLocationInlineActionPressed]}
          >
            <MaterialCommunityIcons name="crosshairs-gps" size={16} color="#0A43A3" />
            <Text style={styles.gpsLocationInlineText}>Use Current Location</Text>
          </Pressable>
        </View>
        {locationNotice ? (
          <View style={[styles.locationNotice, locationNotice.tone === 'error' && styles.locationNoticeError]}>
            <MaterialCommunityIcons name={locationNotice.tone === 'error' ? 'alert-circle-outline' : 'check-circle-outline'} size={15} color={locationNotice.tone === 'error' ? '#B42318' : '#16764B'} />
            <Text style={[styles.locationNoticeText, locationNotice.tone === 'error' && styles.locationNoticeTextError]}>{locationNotice.text}</Text>
          </View>
        ) : null}
        <DriverInjuryFields value={injury} onChange={setInjury} onSave={async(value)=>{const target=await ensureUploadClaim();if(!target)return false;if(editing){const current=milestones.find(item=>item.milestone_key==='spot_intimation');if(!current)return false;const {data,error}=await (supabase as any).from('claim_milestones').update({details:{...detailRecord(current.details),...value}}).eq('claim_id',target.id).eq('milestone_key','spot_intimation').select('id').maybeSingle();return !error&&Boolean(data);}const {data,error}=await (supabase as any).from('claims').update({customer_driver_injury:value}).eq('id',target.id).eq('current_status','Draft').select('id').maybeSingle();return !error&&Boolean(data);}}/>
      </ClaimFormSection>
      <ClaimStageActivityRemarks stage="spot_intimation"/>

      <View style={styles.documentReadyCard} onLayout={(event) => { if (focusDocumentType && documentSectionY === null) setDocumentSectionY(event.nativeEvent.layout.y); }}>
        <View style={styles.documentReadyHeader}>
          <View style={styles.documentReadyHeaderCopy}>
            <Text style={styles.documentReadyTitle}>Upload claim documents</Text>
            {focusDocumentType ? <Text style={styles.reuploadHint}>Please replace the rejected {focusDocumentType} document below.</Text> : null}
          </View>
          <View style={styles.documentReadyBadge}><Text style={styles.documentReadyBadgeText}>Optional now</Text></View>
        </View>
        <View style={styles.documentReadyGrid}>
          <DocumentReadyTile title="RC Copy" focusReupload={focusDocumentType === 'RC Copy'} fileName={savedDocumentFor('rc')?.file_name ?? documents.rc[0]?.name ?? ''} source={require('../../assets/brand/spot-intimation/glossy_green_vehicle_document_icon.png')} state={tileState('rc')} onPress={() => void pickDocument('rc')} onRemove={() => requestDelete('rc', savedDocumentFor('rc')?.file_name ?? documents.rc[0]?.name ?? 'RC Copy')} />
          <DocumentReadyTile title="Insurance Copy" focusReupload={focusDocumentType === 'Insurance Copy'} fileName={savedDocumentFor('insurance')?.file_name ?? documents.insurance[0]?.name ?? ''} source={require('../../assets/brand/spot-intimation/glossy_blue_secure_policy_document_icon.png')} state={tileState('insurance')} onPress={() => void pickDocument('insurance')} onRemove={() => requestDelete('insurance', savedDocumentFor('insurance')?.file_name ?? documents.insurance[0]?.name ?? 'Insurance Copy')} />
          <DocumentReadyTile title="Driver Licence" focusReupload={focusDocumentType === 'Driver Licence'} fileName={savedDocumentFor('licence')?.file_name ?? documents.licence[0]?.name ?? ''} source={require('../../assets/brand/spot-intimation/glossy_purple_id_card_icon.png')} state={tileState('licence')} onPress={() => void pickDocument('licence')} onRemove={() => requestDelete('licence', savedDocumentFor('licence')?.file_name ?? documents.licence[0]?.name ?? 'Driver Licence')} />
          <DocumentReadyTile title="GR / Load Bill" focusReupload={focusDocumentType === 'GR / Load Bill'} fileName={savedDocumentFor('gr')?.file_name ?? documents.gr[0]?.name ?? ''} source={require('../../assets/brand/spot-intimation/glossy_orange_delivery_document_icon.png')} state={tileState('gr')} onPress={() => void pickDocument('gr')} onRemove={() => requestDelete('gr', savedDocumentFor('gr')?.file_name ?? documents.gr[0]?.name ?? 'GR / Load Bill')} />
          <DocumentReadyTile title="Accident Photo" focusReupload={focusDocumentType === 'Accident Photo'} statusText={mediaStatusLabel('accident_photo')} source={require('../../assets/brand/spot-intimation/glossy_pink_camera_document_icon.png')} state={tileState('accident_photo')} onPress={() => void pickDocument('accident_photo')} onRemove={() => requestDelete('accident_photo', `${mediaCount('accident_photo')} accident photo${mediaCount('accident_photo') === 1 ? '' : 's'}`)} />
          <DocumentReadyTile title="Accident Video" focusReupload={focusDocumentType === 'Accident Video'} statusText={videoProcessingStatus || mediaStatusLabel('accident_video')} artwork="accident-video" state={tileState('accident_video')} onPress={() => void pickDocument('accident_video')} onRemove={() => requestDelete('accident_video', `${mediaCount('accident_video')} accident video${mediaCount('accident_video') === 1 ? '' : 's'}`)} />
        </View>
        <View style={styles.bulkUploadShell}>
          <Pressable accessibilityRole="button" disabled={uploadingDocuments} onPress={() => void pickBulkDocuments()} style={[styles.bulkUpload, (documents.bulk.length > 0 || savedBulkCount > 0) && styles.bulkUploadSelected]}>
            {savedBulkCount > 0
              ? <MaterialCommunityIcons name="file-document-multiple-outline" size={29} color="#0A43A3" />
              : <Image source={require('../../assets/claims/claim-documents.png')} style={styles.bulkUploadIconArtwork} resizeMode="contain" />}
            <View style={styles.bulkUploadCopy}>
              <Text style={styles.bulkUploadTitle}>Upload multiple documents</Text>
              <Text style={styles.bulkUploadText}>{savedBulkCount > 0 ? `${savedBulkCount} file${savedBulkCount === 1 ? '' : 's'} saved · Tap again to add more` : documents.bulk.length > 0 ? `${documents.bulk.length} file${documents.bulk.length === 1 ? '' : 's'} ready · Retry upload before continuing` : 'Select several files now, or tap again later to add more.'}</Text>
            </View>
            {!documents.bulk.length && !savedBulkCount ? <MaterialCommunityIcons name="plus-circle-outline" size={21} color="#0A43A3" /> : null}
          </Pressable>
          {documents.bulk.length > 0 || savedBulkCount > 0 ? <Pressable accessibilityRole="button" accessibilityLabel="Remove all bulk documents" disabled={uploadingDocuments} onPress={() => requestDelete('bulk', 'uploaded documents')} style={styles.bulkRemoveButton}><MaterialCommunityIcons name="close" size={14} color="#C43232" /></Pressable> : null}
        </View>
      </View>

      <IncidentVoiceNote
        value={voiceNote}
        saved={savedDocuments.some((item) => item.document_type === VOICE_NOTE_DOCUMENT_TYPE)}
        busy={saving || uploadingDocuments}
        onChange={setVoiceNote}
        onRecordingChange={setVoiceRecording}
        onRemoveSaved={async () => {
          const removed = await removeSavedDocuments(VOICE_NOTE_DOCUMENT_TYPE);
          if (!removed) return;
          setSavedDocuments((current) => current.filter((item) => item.document_type !== VOICE_NOTE_DOCUMENT_TYPE));
          setSavedDocumentTypes((current) => current.filter((item) => item !== VOICE_NOTE_DOCUMENT_TYPE));
          setSuccessMessage('Voice note deleted successfully');
        }}
      />

      <ClaimActionBar
        primaryDisabled={saving || uploadingDocuments || voiceRecording || !policy}
        primaryIcon="arrow-right"
        primaryLabel={voiceRecording ? 'Stop recording first' : uploadingDocuments ? 'Uploading...' : saving ? 'Saving...' : editing ? 'Save & Continue' : 'Start Claim & Continue'}
        onPrimary={() => void submit()}
        onAssistance={() => editing ? router.push({ pathname: '/customer/request-claim-assistance', params: { id: claimId, returnStage: 'spot_intimation' } }) : router.push('/customer/support')}
      />

      <Modal visible={Boolean(createdClaimSuccess)} transparent animationType="fade" statusBarTranslucent onRequestClose={() => undefined}>
        <View style={styles.controlSuccessBackdrop}>
          <View accessibilityRole="alert" style={styles.controlSuccessCard}>
            <View style={styles.controlSuccessIcon}>
              <MaterialCommunityIcons name="check" size={18} color="#FFFFFF" />
            </View>
            <Text style={styles.controlSuccessTitle}>Control No. Created</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open claim using generated control number"
              onPress={() => {
                const target = createdClaimSuccess;
                if (!target) return;
                setCreatedClaimSuccess(null);
                router.replace({ pathname: '/customer/self-managed-spot-status', params: { id: target.id } });
              }}
              style={({ pressed }) => [styles.controlSuccessNumber, pressed && styles.controlSuccessNumberPressed]}
            >
              <View style={styles.controlSuccessNumberCopy}>
                <Text style={styles.controlSuccessNumberLabel}>CONTROL NO.</Text>
                <Text style={styles.controlSuccessNumberValue}>{createdClaimSuccess?.controlNo ?? ''}</Text>
              </View>
              <View style={styles.controlSuccessOk}>
                <Text style={styles.controlSuccessOkText}>OK</Text>
              </View>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal visible={Boolean(successMessage)} transparent animationType="fade" statusBarTranslucent onRequestClose={() => setSuccessMessage('')}>
        <View pointerEvents="none" style={styles.deleteSuccessToastOverlay}>
          <View accessibilityRole="alert" style={styles.deleteSuccessToast}>
            <View style={styles.deleteSuccessToastIcon}><MaterialCommunityIcons name="check" size={16} color="#FFFFFF" /></View>
            <Text style={styles.deleteSuccessToastText}>{successMessage}</Text>
          </View>
        </View>
      </Modal>

      <Modal visible={Boolean(deleteTarget)} transparent animationType="fade" onRequestClose={() => setDeleteTarget(null)}>
        <View style={styles.validationBackdrop}>
          <View accessibilityRole="alert" style={styles.validationCard}>
            <View style={styles.deleteConfirmIcon}>
              <MaterialCommunityIcons name="trash-can-outline" size={19} color="#C43232" />
            </View>
            <Text style={styles.validationTitle}>Delete document?</Text>
            <Text style={styles.validationBody}>{deleteTarget ? `Are you sure you want to delete ${deleteTarget.title}?` : ''}</Text>
            <View style={styles.deleteConfirmActions}>
              <Pressable accessibilityRole="button" onPress={() => setDeleteTarget(null)} style={styles.deleteCancelButton}>
                <Text style={styles.deleteCancelText}>Cancel</Text>
              </Pressable>
              <Pressable accessibilityRole="button" disabled={uploadingDocuments} onPress={() => void confirmDelete()} style={styles.deleteConfirmButton}>
                <Text style={styles.deleteConfirmText}>{uploadingDocuments ? 'Deleting...' : 'Delete'}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <ExternalClaimErrorPopup
        visible={Boolean(validationMessage)}
        message={validationMessage}
        title="Alert"
        onClose={() => setValidationMessage('')}
      />

      <TimePickerModal
        value={timeTarget === 'intimation' ? intimationTime : incidentTime}
        visible={timeTarget !== null}
        title={timeTarget === 'intimation' ? 'Select spot intimation time' : 'Select incident time'}
        onClose={() => setTimeTarget(null)}
        onSelect={(value) => {
          if (timeTarget === 'intimation') setIntimationTime(value); else setIncidentTime(value);
          setTimeTarget(null);
        }}
      />
    </Screen>
  );
}

function DocumentReadyTile({ title, fileName, statusText, source, iconName, iconColor, artwork, state, focusReupload = false, onPress, onRemove }: { title: string; fileName?: string; statusText?: string; source?: any; iconName?: DocumentTileIconName; iconColor?: string; artwork?: 'accident-video'; state: DocumentTileState; focusReupload?: boolean; onPress: () => void; onRemove: () => void }) {
  const saved = state === 'saved';
  const ready = state === 'ready';
  return <Pressable accessibilityRole="button" accessibilityState={{ selected: state !== 'idle' }} onPress={onPress} style={[styles.documentReadyTile, ready && styles.documentReadyTileReady, saved && styles.documentReadyTileSelected, focusReupload && styles.documentReadyTileReupload]}>
    
    {state !== 'idle' ? <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${title}`} onPress={(event) => { event.stopPropagation(); onRemove(); }} style={styles.documentRemoveButton}><MaterialCommunityIcons name="close" size={13} color="#C43232" /></Pressable> : null}
    <View style={styles.documentReadyArtworkWrap}>
      {artwork === 'accident-video' ? <AccidentVideoArtwork /> : source ? <Image source={source} style={styles.documentReadyArtwork} resizeMode="contain" /> : iconName ? <MaterialCommunityIcons name={iconName} size={32} color={iconColor ?? '#0A43A3'} /> : null}
    </View>
    <Text style={styles.documentReadyTileText} numberOfLines={2}>{title}</Text>
    {fileName ? <Text style={styles.documentReadyFileName} numberOfLines={1}>{fileName}</Text> : null}
    <Text style={[styles.documentReadyStatus, ready && styles.documentReadyStatusReady, saved && styles.documentReadyStatusSelected]}>{statusText ?? (saved ? 'Saved' : ready ? 'Ready' : 'Tap to upload')}</Text>
  </Pressable>;
}

function AccidentVideoArtwork() {
  return <View style={styles.accidentVideoArtwork}>
    <View style={styles.accidentVideoGloss} />
    <View style={styles.accidentVideoFold} />
    <MaterialCommunityIcons name="video" size={18} color="#FFFFFF" />
    <View style={styles.accidentVideoLineLong} />
    <View style={styles.accidentVideoLineShort} />
  </View>;
}

function TimePickerField({ label, value, onPress }: { label: string; value: string; onPress: () => void }) {
  return <View style={styles.timeField}><Text style={styles.timeLabel}>{label}</Text><Pressable accessibilityRole="button" onPress={onPress} style={styles.timeButton}><MaterialCommunityIcons name="clock-outline" size={19} color="#0A43A3" /><Text style={[styles.timeValue, !value && styles.timePlaceholder]}>{value ? formatTime(value) : 'Select time'}</Text><MaterialCommunityIcons name="chevron-down" size={21} color={palette.navy} /></Pressable></View>;
}

function TimePickerModal({ value, visible, title, onClose, onSelect }: { value: string; visible: boolean; title: string; onClose: () => void; onSelect: (value: string) => void }) {
  const [hour, setHour] = useState(() => parseTime(value).hour);
  const [minute, setMinute] = useState(() => parseTime(value).minute);
  useEffect(() => { if (!visible) return; const parsed = parseTime(value); setHour(parsed.hour); setMinute(parsed.minute); }, [value, visible]);
  return <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}><View style={styles.timeModalBackdrop}><View style={styles.timeModalCard}><View style={styles.timeModalHeader}><View><Text style={styles.timeModalEyebrow}>CLAIM TIMELINE</Text><Text style={styles.timeModalTitle}>{title}</Text></View><Pressable accessibilityRole="button" onPress={onClose} style={styles.timeClose}><MaterialCommunityIcons name="close" size={21} color={palette.navy} /></Pressable></View><View style={styles.timeColumns}><TimeColumn label="Hour" value={hour} options={Array.from({ length: 24 }, (_, index) => index)} onSelect={setHour} /><Text style={styles.timeColon}>:</Text><TimeColumn label="Minute" value={minute} options={[0,5,10,15,20,25,30,35,40,45,50,55]} onSelect={setMinute} /></View><Pressable accessibilityRole="button" onPress={() => onSelect(`${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`)} style={styles.timeDone}><Text style={styles.timeDoneText}>Use this time</Text><MaterialCommunityIcons name="check" size={19} color="#FFFFFF" /></Pressable></View></View></Modal>;
}

function TimeColumn({ label, value, options, onSelect }: { label: string; value: number; options: number[]; onSelect: (value: number) => void }) {
  return <View style={styles.timeColumn}><Text style={styles.timeColumnLabel}>{label}</Text><View style={styles.timeOptions}>{options.map((option) => <Pressable key={option} accessibilityRole="button" accessibilityState={{ selected: option === value }} onPress={() => onSelect(option)} style={[styles.timeOption, option === value && styles.timeOptionSelected]}><Text style={[styles.timeOptionText, option === value && styles.timeOptionTextSelected]}>{String(option).padStart(2, '0')}</Text></Pressable>)}</View></View>;
}

function parseTime(value: string) { const match = /^(\d{2}):(\d{2})$/.exec(value); return match ? { hour: Number(match[1]), minute: Number(match[2]) } : { hour: new Date().getHours(), minute: Math.floor(new Date().getMinutes() / 5) * 5 }; }
function parseDateTime(date: string, time: string) { if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):([0-5]\d)$/.test(time.trim())) return null; const [year, month, day] = date.split('-').map(Number); const [hour, minute] = time.trim().split(':').map(Number); const value = new Date(year, month - 1, day, hour, minute); return Number.isNaN(value.getTime()) ? null : value; }
function parseStoredDateTime(value: string) { if (!value) return null; const date = new Date(value); return Number.isNaN(date.getTime()) ? null : date; }
function toLocalDate(value: Date) { return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`; }
function toLocalTime(value: Date) { return `${String(value.getHours()).padStart(2, '0')}:${String(value.getMinutes()).padStart(2, '0')}`; }
function todayIsoDate() { return toLocalDate(new Date()); }
function formatTime(value: string) { const parsed = parseTime(value); const date = new Date(2000, 0, 1, parsed.hour, parsed.minute); return date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }); }

const styles = StyleSheet.create({
  gap: { height: 10 },
  subsection: { marginTop: 16, marginBottom: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#E7EBF0' },
  subsectionTitle: { color: palette.navy, fontSize: 12.5, fontWeight: Platform.OS === 'ios' ? '500' : '900' },
  locationFieldWrap: { position: 'relative' },
  gpsLocationInlineAction: { position: 'absolute', top: -3, right: 0, zIndex: 2, minHeight: 26, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 4, paddingHorizontal: 2 },
  gpsLocationInlineActionPressed: { opacity: 0.72 },
  gpsLocationButtonDisabled: { opacity: 0.58 },
  gpsLocationInlineText: { color: '#0A43A3', fontSize: 10.5, lineHeight: 14, fontWeight: Platform.OS === 'ios' ? '400' : '900' },
  locationNotice: { marginTop: 7, borderRadius: 11, backgroundColor: '#EFFAF4', borderWidth: 1, borderColor: '#B7E4CC', paddingHorizontal: 10, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 7 },
  locationNoticeError: { backgroundColor: '#FFF5F5', borderColor: '#F2C5C2' },
  locationNoticeText: { flex: 1, color: '#166A45', fontSize: 9.5, lineHeight: 13, fontWeight: Platform.OS === 'ios' ? '400' : '700' },
  locationNoticeTextError: { color: '#9F2D24' },
  documentReadyCard: { borderRadius: 18, borderWidth: 1, borderColor: '#D7E2EF', backgroundColor: '#FFFFFF', padding: 12, marginBottom: 12, shadowColor: '#14375F', shadowOpacity: 0.05, shadowRadius: 9, shadowOffset: { width: 0, height: 4 }, elevation: 1 },
  documentReadyHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, marginBottom: 10 },
  documentReadyHeaderCopy: { flex: 1, minWidth: 0 },
  documentReadyTitle: { color: palette.navy, fontSize: 12.5, fontWeight: Platform.OS === 'ios' ? '500' : '900' },
  documentReadyBadge: { borderRadius: 999, backgroundColor: '#EEF5FF', paddingHorizontal: 9, paddingVertical: 5 },
  documentReadyBadgeText: { color: '#0A43A3', fontSize: 8.5, fontWeight: Platform.OS === 'ios' ? '400' : '900' },
  documentReadyGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  documentReadyTile: { position: 'relative', width: '31.5%', minWidth: 0, minHeight: 106, borderRadius: 14, backgroundColor: '#F7FAFF', borderWidth: 1.5, borderColor: '#E2EAF4', paddingVertical: 8, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center' },
  reuploadHint: { marginTop: 5, color: '#9E5D00', fontSize: 11, fontWeight: '700' },
  documentReadyTileReupload: { borderColor: '#E2A043', backgroundColor: '#FFF5E6', borderWidth: 2 },
  documentReadyTileReady: { backgroundColor: '#F2F7FF', borderColor: '#6D9EE8' },
  documentReadyTileSelected: { backgroundColor: '#EFFAF4', borderColor: '#52B57F', shadowColor: '#18864B', shadowOpacity: 0.08, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  documentSelectedCheck: { position: 'absolute', top: 5, left: 5, width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(46, 173, 99, 0.16)', alignItems: 'center', justifyContent: 'center' },
  documentRemoveButton: { position: 'absolute', top: 5, right: 5, zIndex: 3, width: 23, height: 23, borderRadius: 12, backgroundColor: '#FFF5F5', borderWidth: 1, borderColor: '#F1B5B5', alignItems: 'center', justifyContent: 'center' },
  documentReadyArtworkWrap: { width: 45, height: 45, alignItems: 'center', justifyContent: 'center' },
  documentReadyArtwork: { width: 43, height: 43 },
  accidentVideoArtwork: { width: 36, height: 38, borderRadius: 8, backgroundColor: '#FF1018', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', paddingTop: 1, shadowColor: '#B60000', shadowOpacity: 0.18, shadowRadius: 2, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  accidentVideoGloss: { position: 'absolute', top: 2, left: 3, width: 21, height: 8, borderRadius: 7, backgroundColor: 'rgba(255,255,255,0.20)', transform: [{ rotate: '-12deg' }] },
  accidentVideoFold: { position: 'absolute', top: 0, right: 0, width: 11, height: 11, borderBottomLeftRadius: 7, backgroundColor: '#FFDDE2' },
  accidentVideoLineLong: { width: 19, height: 2.5, borderRadius: 2, backgroundColor: '#FFFFFF', marginTop: 3 },
  accidentVideoLineShort: { width: 12, height: 2.5, borderRadius: 2, backgroundColor: '#FFFFFF', marginTop: 2 },
  documentReadyTileText: { color: palette.navy, fontSize: 8.5, lineHeight: 11, fontWeight: Platform.OS === 'ios' ? '400' : '800', textAlign: 'center', marginTop: 3 },
  documentReadyFileName: { maxWidth: '100%', color: '#56657A', fontSize: 7.3, lineHeight: 10, fontWeight: Platform.OS === 'ios' ? '500' : '700', textAlign: 'center', marginTop: 2 },
  documentReadyStatus: { color: '#7A8799', fontSize: 7.5, fontWeight: Platform.OS === 'ios' ? '400' : '800', marginTop: 3 },
  documentReadyStatusReady: { color: '#326FC6' },
  documentReadyStatusSelected: { color: '#18864B' },
  bulkUploadShell: { position: 'relative' },
  bulkUpload: { minHeight: 58, marginTop: 10, borderRadius: 14, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#AFC8E8', backgroundColor: '#F7FAFF', paddingHorizontal: 10, paddingRight: 38, flexDirection: 'row', alignItems: 'center', gap: 9 },
  bulkUploadSelected: { borderStyle: 'solid', borderColor: '#52B57F', backgroundColor: '#EFFAF4' },
  bulkUploadIconArtwork: { width: 34, height: 34 },
  bulkUploadCopy: { flex: 1, minWidth: 0 },
  bulkUploadTitle: { color: palette.navy, fontSize: 10.5, fontWeight: Platform.OS === 'ios' ? '500' : '900' },
  bulkUploadText: { color: '#718198', fontSize: 8.5, lineHeight: 12, fontWeight: Platform.OS === 'ios' ? '400' : '600', marginTop: 2 },
  bulkRemoveButton: { position: 'absolute', top: 15, right: 7, zIndex: 3, width: 24, height: 24, borderRadius: 12, backgroundColor: '#FFF5F5', borderWidth: 1, borderColor: '#F1B5B5', alignItems: 'center', justifyContent: 'center' },
  voicePlaceholder: { borderRadius: 18, borderWidth: 1, borderColor: '#CADAF0', backgroundColor: '#F5F9FF', padding: 13, marginBottom: 12 },
  voiceHeadingRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  voiceIcon: { width: 48, height: 48, borderRadius: 15, backgroundColor: '#E6F0FF', alignItems: 'center', justifyContent: 'center' },
  voiceCopy: { flex: 1, minWidth: 0 },
  voiceTitle: { color: palette.navy, fontSize: 12.5, fontWeight: Platform.OS === 'ios' ? '500' : '900' },
  voiceText: { color: '#68778D', fontSize: 9.5, lineHeight: 14, fontWeight: Platform.OS === 'ios' ? '400' : '600', marginTop: 3 },
  voiceButton: { width: '100%', minHeight: 48, marginTop: 12, borderRadius: 14, backgroundColor: '#0A43A3', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, opacity: 0.78 },
  voiceButtonText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: Platform.OS === 'ios' ? '500' : '900' },
  voiceComingSoon: { marginTop: 9, borderTopWidth: 1, borderTopColor: '#D9E5F3', paddingTop: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  voiceComingSoonText: { color: '#60738B', fontSize: 9.5, lineHeight: 13, fontWeight: Platform.OS === 'ios' ? '400' : '700' },
  validationBackdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(7, 24, 50, 0.48)', paddingHorizontal: 24 },
  controlSuccessBackdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(5, 20, 48, 0.48)', paddingHorizontal: 28 },
  controlSuccessCard: { width: '100%', maxWidth: 300, borderRadius: 18, backgroundColor: '#FFFFFF', paddingHorizontal: 16, paddingTop: 14, paddingBottom: 12, alignItems: 'center', shadowColor: '#071D49', shadowOpacity: 0.18, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 10 },
  controlSuccessIcon: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#168161', alignItems: 'center', justifyContent: 'center', marginBottom: 7 },
  controlSuccessTitle: { color: palette.navy, fontSize: 15, lineHeight: 19, fontWeight: Platform.OS === 'ios' ? '500' : '900', textAlign: 'center' },
  controlSuccessNumber: { width: '100%', minHeight: 58, marginTop: 10, borderRadius: 11, borderWidth: 1, borderColor: '#D8E3F0', backgroundColor: '#F8FBFF', paddingHorizontal: 10, paddingVertical: 7, flexDirection: 'row', alignItems: 'center', gap: 10 },
  controlSuccessNumberPressed: { backgroundColor: '#EEF5FF', borderColor: '#BFD4EE', transform: [{ scale: 0.995 }] },
  controlSuccessNumberCopy: { flex: 1, minWidth: 0, alignItems: 'flex-start' },
  controlSuccessNumberLabel: { color: '#6B7B90', fontSize: 8.5, lineHeight: 11, fontWeight: Platform.OS === 'ios' ? '500' : '900', letterSpacing: 0.7 },
  controlSuccessNumberValue: { color: palette.navy, fontSize: 17, lineHeight: 21, fontWeight: Platform.OS === 'ios' ? '500' : '900', marginTop: 2 },
  controlSuccessOk: { minWidth: 54, height: 34, borderRadius: 10, backgroundColor: '#0A43A3', paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  controlSuccessOkText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: Platform.OS === 'ios' ? '400' : '900', letterSpacing: 0.2 },
  deleteSuccessToastOverlay: { flex: 1, justifyContent: 'flex-start', paddingTop: 54, paddingHorizontal: 14 },
  deleteSuccessToast: { minHeight: 48, borderRadius: 14, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#B7E4CC', paddingHorizontal: 12, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 9, shadowColor: '#0E5C3D', shadowOpacity: 0.16, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 14 },
  deleteSuccessToastIcon: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#168161', alignItems: 'center', justifyContent: 'center' },
  deleteSuccessToastText: { flex: 1, color: '#145E43', fontSize: 11.5, lineHeight: 16, fontWeight: Platform.OS === 'ios' ? '400' : '900' },
  deleteConfirmIcon: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#FFF0F0', alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  deleteConfirmActions: { width: '100%', flexDirection: 'row', gap: 8, marginTop: 14 },
  deleteCancelButton: { flex: 1, minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  deleteCancelText: { color: palette.navy, fontSize: 11, fontWeight: Platform.OS === 'ios' ? '400' : '900' },
  deleteConfirmButton: { flex: 1, minHeight: 44, borderRadius: 12, backgroundColor: '#C43232', alignItems: 'center', justifyContent: 'center' },
  deleteConfirmText: { color: '#FFFFFF', fontSize: 11, fontWeight: Platform.OS === 'ios' ? '400' : '900' },
  validationCard: { width: '100%', maxWidth: 340, borderRadius: 20, backgroundColor: '#FFFFFF', paddingHorizontal: 20, paddingTop: 18, paddingBottom: 16, alignItems: 'center', shadowColor: '#071D49', shadowOpacity: 0.18, shadowRadius: 18, shadowOffset: { width: 0, height: 10 }, elevation: 10 },
  validationIcon: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#FFF1EC', alignItems: 'center', justifyContent: 'center', marginBottom: 11 },
  validationTitle: { color: '#172033', fontSize: 18, lineHeight: 22, fontWeight: Platform.OS === 'ios' ? '500' : '900', textAlign: 'center' },
  validationBody: { color: '#667085', fontSize: 13, lineHeight: 18, fontWeight: Platform.OS === 'ios' ? '400' : '600', textAlign: 'center', marginTop: 7, paddingHorizontal: 4 },
  validationButton: { width: '100%', minHeight: 46, borderRadius: 13, backgroundColor: '#07327B', alignItems: 'center', justifyContent: 'center', marginTop: 17 },
  validationButtonText: { color: '#FFFFFF', fontSize: 13, fontWeight: Platform.OS === 'ios' ? '500' : '900' },
  timeField: { gap: 5, marginTop: 10 },
  timeLabel: { color: '#3F4D63', fontSize: 11, fontWeight: Platform.OS === 'ios' ? '400' : '800' },
  timeButton: { minHeight: 48, borderRadius: 13, borderWidth: 1, borderColor: '#D2DFEC', backgroundColor: '#FBFDFF', paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 8 },
  timeValue: { flex: 1, color: palette.navy, fontSize: 12.5, fontWeight: Platform.OS === 'ios' ? '500' : '800' },
  timePlaceholder: { color: '#8A94A6' },
  timeModalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(7, 28, 62, 0.38)' },
  timeModalCard: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 18, paddingBottom: 28 },
  timeModalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 },
  timeModalEyebrow: { color: '#0A43A3', fontSize: 9, fontWeight: Platform.OS === 'ios' ? '400' : '900', letterSpacing: 0.8 },
  timeModalTitle: { color: palette.navy, fontSize: 19, fontWeight: Platform.OS === 'ios' ? '500' : '900', marginTop: 3 },
  timeClose: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#EEF5FF', alignItems: 'center', justifyContent: 'center' },
  timeColumns: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center', gap: 10 },
  timeColumn: { flex: 1, minWidth: 0 },
  timeColumnLabel: { color: '#667085', fontSize: 10, fontWeight: Platform.OS === 'ios' ? '400' : '800', textAlign: 'center', marginBottom: 6 },
  timeOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' },
  timeOption: { width: 48, height: 40, borderRadius: 10, backgroundColor: '#F5F8FC', alignItems: 'center', justifyContent: 'center' },
  timeOptionSelected: { backgroundColor: '#0A43A3' },
  timeOptionText: { color: '#56657A', fontSize: 12, fontWeight: Platform.OS === 'ios' ? '400' : '800' },
  timeOptionTextSelected: { color: '#FFFFFF' },
  timeColon: { color: palette.navy, fontSize: 23, fontWeight: Platform.OS === 'ios' ? '400' : '900', marginTop: 23 },
  timeDone: { minHeight: 50, marginTop: 18, borderRadius: 14, backgroundColor: palette.navy, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  timeDoneText: { color: '#FFFFFF', fontSize: 13, fontWeight: Platform.OS === 'ios' ? '400' : '900' },
});