import { installPackagesTask, Tree } from '@nx/devkit';

/**
 * Audit and funding requests only add time to a generator run. `--prefer-offline`
 * is left out on purpose: npm does not refetch a cached package list that lacks
 * a newly required version, so the install would fail.
 */
export function quietNpmInstalls(): void {
  process.env['npm_config_audit'] ??= 'false';
  process.env['npm_config_fund'] ??= 'false';
}

export function installPackages(tree: Tree): void {
  quietNpmInstalls();
  installPackagesTask(tree);
}
