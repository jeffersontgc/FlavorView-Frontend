import type { PhotoRing, ScanRing } from './capture-constants';
import type { SmoothedPlate } from './plate-ellipse';
import type { FrameMetrics, QualityHint } from './quality-check';
import type { OrientationReading, RingTrackerState } from './ring-tracker';

export type CaptureStatus = 'idle' | 'permission' | 'capturing' | 'paused' | 'review' | 'uploading' | 'submitted';

export type CapturedPhoto = {
  index: number;
  // Always a flow ring for new shots; 'mid' only on photos restored from before the two-turn flow
  ring: PhotoRing;
  // null for photos taken in photo-count mode
  sector: number | null;
  headingDegrees: number | null;
  capturedAtMs: number;
};

export type CaptureNotice =
  | 'camera_denied'
  | 'sensor_denied'
  | 'fallback_mode'
  | 'ring_incomplete'
  | 'max_photos'
  | 'storage_full'
  | 'scan_gone'
  | 'scan_locked'
  | 'session_expired';

export type CaptureSession = {
  status: CaptureStatus;
  scanUuid: string;
  ring: ScanRing;
  photos: readonly CapturedPhoto[];
  uploadedIndexes: readonly number[];
  // Photos dropped after the shot because the full-size JPEG came out blurry ("Descartamos 2 fotos movidas")
  discardedCount: number;
  lastShotAtMs: number | null;
  tracker: RingTrackerState;
  hint: QualityHint;
  // The last analysed frame, for the diagnostics overlay (?debug=1)
  lastFrame: AnalysedFrame | null;
  // The plate outline drawn over the camera, smoothed across frames; null when no plate was seen lately
  plate: SmoothedPlate | null;
  notice: CaptureNotice | null;
};

export type AnalysedFrame = {
  metrics: FrameMetrics;
  // Passed the blocking checks (exposure, blur, speed): the shutter may fire on it
  isAccepted: boolean;
  atMs: number;
};

export type PermissionResult = 'granted' | 'denied' | 'unavailable';

export type DiscardReason = 'blurry' | 'failed' | 'storage_full';

export type UploadStopReason = 'unauthorized' | 'scan_gone' | 'scan_locked';

export type CaptureEvent =
  | { type: 'open' }
  | { type: 'permissions_resolved'; camera: PermissionResult; motion: PermissionResult; nowMs: number }
  | { type: 'orientation'; reading: OrientationReading }
  | { type: 'tick'; nowMs: number }
  | { type: 'frame'; metrics: FrameMetrics; nowMs: number }
  | { type: 'manual_capture'; nowMs: number }
  | { type: 'photo_discarded'; index: number; reason: DiscardReason }
  | { type: 'undo' }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'select_ring'; ring: ScanRing }
  | { type: 'finish' }
  | { type: 'exit' }
  | { type: 'add_more'; ring?: ScanRing }
  | { type: 'photo_uploaded'; index: number }
  | { type: 'upload_stopped'; reason: UploadStopReason }
  | { type: 'create_model' }
  | { type: 'submitted' }
  | { type: 'submit_failed' }
  | { type: 'dismiss_notice' };

export type CaptureEffect =
  // Ask for camera + motion permission (on iOS this must run inside the tap handler)
  | { type: 'request_permissions' }
  // Grab a full-size JPEG now and persist it with putPhoto under this index/ring/sector
  | { type: 'capture'; photo: CapturedPhoto }
  // Remove it from IndexedDB
  | { type: 'delete_photo'; index: number }
  | { type: 'vibrate'; durationMs: number }
  | { type: 'release_camera' }
  // Start (or nudge) the upload queue; it is idempotent
  | { type: 'start_upload' }
  // Every photo is on the server: call actions.scans.submit with this coverage (0..100)
  | { type: 'submit'; coverage: number }
  | { type: 'clear_store' }
  | { type: 'go_to_login' };

export type CaptureTransition = { session: CaptureSession; effects: CaptureEffect[] };

// A stored photo as read back from IndexedDB after a reload
export type RestoredPhoto = {
  index: number;
  ring: PhotoRing;
  sector: number | null;
  headingDegrees: number | null;
  uploaded: boolean;
  createdAt: number;
};
