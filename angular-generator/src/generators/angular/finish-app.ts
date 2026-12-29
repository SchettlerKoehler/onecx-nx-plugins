import { Tree } from '@nx/devkit';
import { execSync } from 'child_process';
import { existsSync } from 'fs';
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

const APPLY_OVERRIDES_NOTE =
  'The overrides in package.json are not applied to packages that were already ' +
  'installed. To apply them, delete package-lock.json and node_modules, then ' +
  'run npm install. This resolves all versions again.';

/** The task of the Angular generator: install, then clean up and format. */
export async function finishApp(
  tree: Tree,
  install: () => void | Promise<void>,
  log: (command: string) => void
): Promise<void> {
  quietNpmInstalls();
  // False after the preset discarded the installation.
  const keepsInstalled = existsSync(join(tree.root, 'node_modules'));
  await install();
  for (const command of COMMANDS) {
    log(command);
    execSync(command, { cwd: tree.root, stdio: 'inherit' });
  }
  if (keepsInstalled) console.log(APPLY_OVERRIDES_NOTE);
}
