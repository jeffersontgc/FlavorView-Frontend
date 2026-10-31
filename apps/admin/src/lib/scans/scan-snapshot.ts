import type { DishScanFieldsFragment } from '../../../graphql/generated/graphql';

// What the capture and result screens need from a scan: the status endpoint and the actions answer with it
export type ScanSnapshot = Pick<
  DishScanFieldsFragment,
  'uuid' | 'status' | 'stage' | 'photosCount' | 'failureReason' | 'glbUrl' | 'usdzUrl' | 'sizeBytes'
>;

export const toScanSnapshot = ({
  uuid,
  status,
  stage,
  photosCount,
  failureReason,
  glbUrl,
  usdzUrl,
  sizeBytes,
}: ScanSnapshot): ScanSnapshot => ({ uuid, status, stage, photosCount, failureReason, glbUrl, usdzUrl, sizeBytes });
