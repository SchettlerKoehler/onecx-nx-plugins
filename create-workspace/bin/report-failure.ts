import { existsSync, readFileSync } from 'fs';

/** Prints why the workspace was not created, with the log Nx points to, and exits. */
export function reportFailure(error: Error): void {
  console.error(error.message);

  const logPath = /Log file:\s*(\S+)/.exec(error.message)?.[1];
  if (logPath && existsSync(logPath)) {
    console.error('\n── Error details ─────────────────────────────');
    console.error(readFileSync(logPath, 'utf-8'));
    console.error('──────────────────────────────────────────────');
  }

  process.exit(1);
}
