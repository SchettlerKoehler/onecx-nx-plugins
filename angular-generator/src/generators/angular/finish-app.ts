import { Tree } from '@nx/devkit';
import { execSync } from 'child_process';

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

/** The task of the Angular generator: install, then clean up and format. */
export async function finishApp(
  tree: Tree,
  install: () => void | Promise<void>,
  log: (command: string) => void
): Promise<void> {
  quietNpmInstalls();
  await install();
  for (const command of COMMANDS) {
    log(command);
    execSync(command, { cwd: tree.root, stdio: 'inherit' });
  }
}
