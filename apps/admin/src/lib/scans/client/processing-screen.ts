import { SCAN_COPY } from '../capture/scan-copy';
import type { ScanSnapshot } from '../scan-snapshot';
import { queryPart, queryParts } from './dom-parts';

// Screen 6: the five stages of the pipeline, from the scan's `stage` (1–5). Browser only

type StageState = 'done' | 'now' | 'todo';

const READY_STATUSES: readonly ScanSnapshot['status'][] = ['READY', 'APPLIED'];

// Once submitted the photos are on the server: step 1 is done and a queued scan already shows step 2
const FIRST_WORKING_STAGE = 2;

const getStageState = (stage: number, snapshot: ScanSnapshot): StageState => {
  const currentStage = Math.max(snapshot.stage, FIRST_WORKING_STAGE);
  if (READY_STATUSES.includes(snapshot.status) || stage < currentStage) return 'done';
  return stage === currentStage ? 'now' : 'todo';
};

const STAGE_STATUS_COPY: Readonly<Record<StageState, string>> = {
  done: `: ${SCAN_COPY.processing.stageDone}`,
  now: `: ${SCAN_COPY.processing.stageNow}`,
  todo: '',
};

export type ProcessingScreen = { render: (snapshot: ScanSnapshot) => void; setOffline: (isOffline: boolean) => void };

export const createProcessingScreen = (root: HTMLElement): ProcessingScreen => {
  const stages = queryParts(root, '[data-processing-stage]', HTMLElement);
  const offline = queryPart(root, '[data-processing-offline]', HTMLElement);

  return {
    render: (snapshot) => {
      stages.forEach((item) => {
        const state = getStageState(Number(item.dataset.processingStage), snapshot);
        if (item.dataset.state === state) return;
        item.dataset.state = state;
        const status = item.querySelector<HTMLElement>('[data-processing-stage-status]');
        if (status) status.textContent = STAGE_STATUS_COPY[state];
      });
    },
    setOffline: (isOffline) => {
      offline.hidden = !isOffline;
    },
  };
};
