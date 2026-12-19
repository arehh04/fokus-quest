import { createRecorder } from './recorder';
import { getOfflineRuntime } from './runtime';

/** The page-wide recorder. Components call `recorder.record(...)`. */
export const recorder = createRecorder(getOfflineRuntime);
