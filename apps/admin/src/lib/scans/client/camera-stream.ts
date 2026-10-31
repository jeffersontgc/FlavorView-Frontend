// Rear camera for the scan (spec §5): getUserMedia at the highest useful resolution, the torch when the phone
// exposes it, and every track stopped on the way out. Browser only

export type CameraRequest = { kind: 'granted'; stream: MediaStream } | { kind: 'denied' } | { kind: 'unavailable' };

export type CameraHandle = {
  hasTorch: boolean;
  setTorch: (isOn: boolean) => Promise<boolean>;
  // False once the browser ended the track (tab in the background on iOS, camera taken by another app)
  isLive: () => boolean;
  onEnded: (listener: () => void) => void;
  stop: () => void;
};

// 4:3 like the phone's photo mode; the browser picks the closest the camera offers
const IDEAL_WIDTH_PX = 1920;
const IDEAL_HEIGHT_PX = 1440;
const CAMERA_CONSTRAINTS: MediaStreamConstraints = {
  audio: false,
  video: { facingMode: { ideal: 'environment' }, width: { ideal: IDEAL_WIDTH_PX }, height: { ideal: IDEAL_HEIGHT_PX } },
};
// The owner (or the browser settings) refused; anything else means there is no usable camera
const DENIED_ERROR_NAMES: readonly string[] = ['NotAllowedError', 'SecurityError'];
const LIVE_TRACK_STATE: MediaStreamTrackState = 'live';
const ENDED_EVENT = 'ended';

type TorchCapabilities = MediaTrackCapabilities & { torch?: boolean };
type TorchConstraintSet = MediaTrackConstraintSet & { torch: boolean };

const toCameraFailure = (error: unknown): CameraRequest =>
  error instanceof DOMException && DENIED_ERROR_NAMES.includes(error.name) ? { kind: 'denied' } : { kind: 'unavailable' };

// Must be called inside the tap: iOS only shows the prompt for a user gesture
export const requestCameraStream = (): Promise<CameraRequest> => {
  if (typeof navigator.mediaDevices?.getUserMedia !== 'function') return Promise.resolve({ kind: 'unavailable' });
  return navigator.mediaDevices.getUserMedia(CAMERA_CONSTRAINTS).then(
    (stream): CameraRequest => ({ kind: 'granted', stream }),
    toCameraFailure,
  );
};

const stopStream = (stream: MediaStream): void => stream.getTracks().forEach((track) => track.stop());

const hasTorchCapability = (track: MediaStreamTrack): boolean =>
  typeof track.getCapabilities === 'function' && (track.getCapabilities() as TorchCapabilities).torch === true;

export const attachCamera = async (stream: MediaStream, video: HTMLVideoElement): Promise<CameraHandle> => {
  const [track] = stream.getVideoTracks();
  if (!track) {
    stopStream(stream);
    throw new Error('The camera stream has no video track');
  }
  video.srcObject = stream;
  try {
    await video.play();
  } catch (error) {
    stopStream(stream);
    throw error;
  }
  return {
    hasTorch: hasTorchCapability(track),
    setTorch: async (isOn) => {
      const torchConstraint: TorchConstraintSet = { torch: isOn };
      try {
        await track.applyConstraints({ advanced: [torchConstraint] });
        return true;
      } catch {
        // Some phones list the torch but refuse it while streaming: the button just stays off
        return false;
      }
    },
    isLive: () => track.readyState === LIVE_TRACK_STATE,
    onEnded: (listener) => track.addEventListener(ENDED_EVENT, listener, { once: true }),
    stop: () => {
      stopStream(stream);
      video.srcObject = null;
    },
  };
};
