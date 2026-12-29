import { Tree } from '@nx/devkit';
import { execSync } from 'child_process';
import { existsSync } from 'fs';
import { join } from 'path';

/**
 * The first install resolves incrementally on top of the workspace lockfile and
 * leaves peer dependencies out of it, so `npm ci` rejects the lockfile. One more
 * install completes it. Other package managers have no package-lock.json.
 */
function completeLockfile(tree: Tree): string[] {
  return existsSync(join(tree.root, 'package-lock.json'))
    ? ['npm install']
    : [];
}

function commandsAfterInstall(tree: Tree): string[] {
  const unused = ['.vscode', 'apps', 'libs'].filter((d) => tree.exists(d));
  return [
    ...(unused.length > 0 ? [`rm -rf ${unused.join(' ')}`] : []),
    ...(tree.exists('.gitignore.org')
      ? ['mv -f .gitignore.org .gitignore']
      : []),
    'npm run apigen ',
    'npm run format',
    ...completeLockfile(tree),
  ];
}

/** The task of the React generator: install, then clean up and format. */
export async function finishApp(
  tree: Tree,
  install: () => void | Promise<void>,
  log: (command: string) => void
): Promise<void> {
  await install();
  for (const command of commandsAfterInstall(tree)) {
    log(command);
    execSync(command, { cwd: tree.root, stdio: 'inherit' });
  }
}
