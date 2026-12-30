import { main } from './create';
import { reportFailure } from './report-failure';

/** Creates the workspace only when node started the entry file, not on import. */
export function runCli(started: unknown, entry: unknown): void {
  if (started === entry) main().catch(reportFailure);
}
