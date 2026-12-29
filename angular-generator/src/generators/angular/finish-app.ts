import { Tree } from '@nx/devkit';
import { execSync } from 'child_process';
import { existsSync, rmSync } from 'fs';
import { join } from 'path';

import { quietNpmInstalls } from '../shared/install.utils';

/**
 * Replaces the generated gitignore and jest setup, which do not fit the
 * application and would need manual changes after generation otherwise.
 */
const COMMANDS = [
  'rm -rf .vscode',
  'mv -f .gitignore.org .gitignore',
  'rm -f jest.config.ts jest.config.d.ts jest.config.js.map',
  'mv -f jest.config.ts.org jest.config.ts',
  'npm run apigen',
  'npm run format',
];

/**
 * npm keeps what is already installed and does not apply new overrides to it,
 * so the vulnerable versions would stay. Without the lockfile and the installed
 * packages the next install resolves everything again. Workspaces of other
 * package managers have no package-lock.json and are left alone.
 */
function discardNpmInstallation(root: string): void {
  const lockfile = join(root, 'package-lock.json');
  if (!existsSync(lockfile)) return;
  rmSync(lockfile);
  rmSync(join(root, 'node_modules'), { recursive: true, force: true });
}

/** The task of the Angular generator: install, then clean up and format. */
export async function finishApp(
  tree: Tree,
  install: () => void | Promise<void>,
  log: (command: string) => void
): Promise<void> {
  quietNpmInstalls();
  discardNpmInstallation(tree.root);
  await install();
  for (const command of COMMANDS) {
    log(command);
    execSync(command, { cwd: tree.root, stdio: 'inherit' });
  }
}
