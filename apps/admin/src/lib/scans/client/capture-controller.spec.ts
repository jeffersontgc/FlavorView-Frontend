import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createCaptureSession } from '../capture/capture-session';
import type { CaptureStore } from '../capture/capture-store';
import type { CameraHandle, CameraRequest } from './camera-stream';
import { createCaptureController, type CapturePermissions } from './capture-controller';

// The controller against fake hardware: camera, sensors, screen and upload queue are stubs, the state machine is real

const fakes = vi.hoisted(() => ({
  attachCamera: vi.fn(),
  requestCameraStream: vi.fn(),
  stopSampler: vi.fn(),
  stopOrientation: vi.fn(),
  stopWatchingLandscape: vi.fn(),
  releaseCanvases: vi.fn(),
  wakeLock: { hold: vi.fn(), release: vi.fn(), refresh: vi.fn() },
  queue: { start: vi.fn(), stop: vi.fn(), subscribe: vi.fn() },
}));

vi.mock('./camera-stream', () => ({ attachCamera: fakes.attachCamera, requestCameraStream: fakes.requestCameraStream }));
vi.mock('./motion-sensor', () => ({
  requestMotionPermission: vi.fn(async () => 'granted'),
  listenToOrientation: vi.fn(() => fakes.stopOrientation),
}));
vi.mock('./immersive-screen', () => ({
  enterImmersive: vi.fn(),
  exitImmersive: vi.fn(),
  createScreenWakeLock: () => fakes.wakeLock,
}));
vi.mock('./scan-device', () => ({ isLandscape: () => false, watchLandscape: vi.fn(() => fakes.stopWatchingLandscape) }));
vi.mock('./photo-capture', () => ({
  createPhotoGrabber: () => ({ grab: vi.fn(), release: fakes.releaseCanvases }),
  startFrameSampler: vi.fn(() => fakes.stopSampler),
}));
vi.mock('../capture/upload-queue', () => ({ createUploadQueue: () => fakes.queue }));
vi.mock('../capture/capture-store', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../capture/capture-store')>()),
  requestPersistentStorage: vi.fn(async () => true),
}));

const SCAN_UUID = '1f2e3d4c-5b6a-4798-8a7b-6c5d4e3f2a1b';

type FakeDocument = EventTarget & { visibilityState: DocumentVisibilityState };

const buildStream = () => {
  const track = { stop: vi.fn() };
  return { track, stream: { getTracks: () => [track] } as unknown as MediaStream };
};

const buildCamera = () =>
  ({
    hasTorch: false,
    setTorch: vi.fn(async () => false),
    isLive: vi.fn<() => boolean>(() => true),
    onEnded: vi.fn(),
    stop: vi.fn<() => void>(),
  }) satisfies CameraHandle;

const grantedPermissions = (stream: MediaStream): Promise<CapturePermissions> =>
  Promise.resolve({ camera: { kind: 'granted', stream } as CameraRequest, motion: 'granted' });

const STORE = { deletePhoto: vi.fn(async () => undefined), putPhoto: vi.fn(), clear: vi.fn(async () => undefined) } as unknown as CaptureStore;

describe('capture controller (hardware lifecycle)', () => {
  let fakeDocument: FakeDocument;
  let fakeWindow: EventTarget;

  const setVisibility = (state: DocumentVisibilityState): void => {
    fakeDocument.visibilityState = state;
    fakeDocument.dispatchEvent(new Event('visibilitychange'));
  };

  const createOpenController = async () => {
    const camera = buildCamera();
    fakes.attachCamera.mockResolvedValue(camera);
    const controller = createCaptureController(createCaptureSession(SCAN_UUID, Date.now()), STORE, {
      video: {} as HTMLVideoElement,
      onSubmit: vi.fn(),
      onSessionExpired: vi.fn(),
      onPhotoLost: vi.fn(),
    });
    controller.open({ permissions: grantedPermissions(buildStream().stream) });
    await vi.waitFor(() => expect(controller.getSession().status).toBe('capturing'));
    return { controller, camera };
  };

  beforeEach(() => {
    vi.clearAllMocks();
    fakeDocument = Object.assign(new EventTarget(), { visibilityState: 'visible' as DocumentVisibilityState });
    fakeWindow = new EventTarget();
    vi.stubGlobal('document', fakeDocument);
    vi.stubGlobal('window', fakeWindow);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('pauses when the tab is hidden and resumes on visible, re-attaching a camera the browser ended', async () => {
    const { controller, camera } = await createOpenController();
    const { stream } = buildStream();
    fakes.requestCameraStream.mockResolvedValue({ kind: 'granted', stream });

    setVisibility('hidden');
    expect(controller.getSession().status).toBe('paused');

    camera.isLive.mockReturnValue(false);
    setVisibility('visible');

    await vi.waitFor(() => expect(controller.getSession().status).toBe('capturing'));
    expect(fakes.requestCameraStream).toHaveBeenCalledTimes(1);
    expect(fakes.attachCamera).toHaveBeenLastCalledWith(stream, expect.anything());
    expect(camera.stop).toHaveBeenCalled();
    expect(fakes.wakeLock.refresh).toHaveBeenCalled();
  });

  it('keeps a live camera on resume without asking for a new stream', async () => {
    const { controller } = await createOpenController();

    setVisibility('hidden');
    setVisibility('visible');

    await vi.waitFor(() => expect(controller.getSession().status).toBe('capturing'));
    expect(fakes.requestCameraStream).not.toHaveBeenCalled();
  });

  it('pagehide stops the camera tracks, the sensors and releases the capture canvases', async () => {
    const { controller, camera } = await createOpenController();

    fakeWindow.dispatchEvent(new Event('pagehide'));

    expect(controller.getSession().status).toBe('paused');
    expect(camera.stop).toHaveBeenCalled();
    expect(fakes.stopSampler).toHaveBeenCalled();
    expect(fakes.stopOrientation).toHaveBeenCalled();
    expect(fakes.releaseCanvases).toHaveBeenCalled();
    expect(fakes.wakeLock.release).toHaveBeenCalled();
  });

  it('stops the stream of permissions that resolve after the owner left', async () => {
    const controller = createCaptureController(createCaptureSession(SCAN_UUID, Date.now()), STORE, {
      video: {} as HTMLVideoElement,
      onSubmit: vi.fn(),
      onSessionExpired: vi.fn(),
      onPhotoLost: vi.fn(),
    });
    const { stream, track } = buildStream();
    let grant: (permissions: CapturePermissions) => void = () => undefined;
    controller.open({ permissions: new Promise((resolve) => (grant = resolve)) });
    expect(controller.getSession().status).toBe('permission');

    controller.dispatch({ type: 'exit' });
    grant({ camera: { kind: 'granted', stream }, motion: 'granted' });

    await vi.waitFor(() => expect(track.stop).toHaveBeenCalled());
    expect(fakes.attachCamera).not.toHaveBeenCalled();
  });

  it('destroy stops everything and removes its listeners', async () => {
    const { controller, camera } = await createOpenController();
    const removeDocumentListener = vi.spyOn(fakeDocument, 'removeEventListener');
    const removeWindowListener = vi.spyOn(fakeWindow, 'removeEventListener');

    controller.destroy();
    setVisibility('hidden');
    fakeWindow.dispatchEvent(new Event('pagehide'));

    expect(camera.stop).toHaveBeenCalled();
    expect(fakes.queue.stop).toHaveBeenCalled();
    expect(fakes.stopWatchingLandscape).toHaveBeenCalled();
    expect(fakes.releaseCanvases).toHaveBeenCalled();
    expect(removeDocumentListener).toHaveBeenCalledWith('visibilitychange', expect.any(Function));
    expect(removeWindowListener).toHaveBeenCalledWith('pagehide', expect.any(Function));
    // Nothing reacts any more: the session stays where destroy left it
    expect(controller.getSession().status).toBe('capturing');
  });
});
