import { execFileSync } from 'child_process';
import { copyFileSync, mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

/**
 * The npm majors a generated app has to install with: the one of this repository
 * and the older one, which reads version ranges in `overrides` keys differently.
 */
const NPM_VERSIONS = ['10', '11'];
const CI_ARGUMENTS = ['ci', '--ignore-scripts', '--no-audit', '--no-fund'];

/** Runs `npm ci` as a pipeline does, on a copy so that the app stays installed. */
export function assertLockfileInstalls(
  projectDirectory: string,
  env: NodeJS.ProcessEnv
): void {
  for (const version of NPM_VERSIONS) {
    const copy = mkdtempSync(join(tmpdir(), 'onecx-npm-ci-'));
    try {
      for (const file of ['package.json', 'package-lock.json']) {
        copyFileSync(join(projectDirectory, file), join(copy, file));
      }
      execFileSync(
        'npx',
        ['--yes', `npm@${version}`, ...CI_ARGUMENTS],
        { cwd: copy, stdio: 'inherit', env }
      );
    } finally {
      rmSync(copy, { recursive: true, force: true });
    }
  }
}
