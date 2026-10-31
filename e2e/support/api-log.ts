import { readFileSync } from 'node:fs';
import { getRuntime } from './runtime';

// The E2E API's log: the only place that says how many provider jobs a scan created

const readApiLog = (): string => readFileSync(getRuntime().apiLogFile, 'utf8');

const countMatches = (text: string, needle: string): number => text.split('\n').filter((line) => line.includes(needle)).length;

// "Scan <uuid>: processing as job <id>" is written once per job the provider accepted
export const countProviderJobs = (scanUuid: string): number => countMatches(readApiLog(), `Scan ${scanUuid}: processing as job`);

// "Scan <uuid> (optimizing) attempt N: ..." is a retried download/optimize step
export const countRetriedSteps = (scanUuid: string, status: string): number =>
  countMatches(readApiLog(), `Scan ${scanUuid} (${status}) attempt`);
