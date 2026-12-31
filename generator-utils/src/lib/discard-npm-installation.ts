import { existsSync, rmSync } from 'fs';
import { join } from 'path';

/**
 * npm keeps what is already installed and does not apply new overrides to it,
 * so the vulnerable versions would stay. Without the lockfile and the installed
 * packages the next install resolves everything again. Only for the preset: in
 * an existing workspace this would move every installed version. Workspaces of
 * other package managers have no package-lock.json and are left alone.
 */
export function discardNpmInstallation(root: string): void {
  const lockfile = join(root, 'package-lock.json');
  if (!existsSync(lockfile)) return;
  rmSync(lockfile);
  rmSync(join(root, 'node_modules'), { recursive: true, force: true });
}
