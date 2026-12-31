import { addDependenciesToPackageJson, generateFiles, Tree } from '@nx/devkit';
import { readFileSync } from 'fs';
import { join } from 'path';
import { CiProvider } from './ci-provider';

export interface CiOptions {
  provider: CiProvider;
  framework: 'angular' | 'react';
}

/**
 * The test reporter that the React configuration template uses for the GitHub
 * CI. Angular apps always declare it, and GitLab needs none: Vitest writes the
 * JUnit and Cobertura reports itself.
 */
const GITHUB_REACT_REPORTERS = { 'vitest-sonar-reporter': '^3.0.0' };

/** The ignore files of the templates hide `.gitlab*`, which hides the pipeline. */
function trackGitlabFiles(tree: Tree): void {
  for (const file of ['.gitignore', '.gitignore.org']) {
    const content = tree.read(file, 'utf8');
    if (content) tree.write(file, content.replace(/^\.gitlab\*\r?\n/m, ''));
  }
}

function addReadmeSection(tree: Tree, provider: 'github' | 'gitlab'): void {
  const section = readFileSync(
    join(__dirname, 'files', 'readme', provider, 'README.md'),
    'utf8'
  );
  const readme = tree.read('README.md', 'utf8') ?? '';
  tree.write('README.md', `${readme.trimEnd()}\n\n${section}`.trimStart());
}

/**
 * Adds the pipeline of the chosen provider to a new application and tells in
 * the README what the repository needs for it. `none` changes nothing.
 * Call it after the application files and `package.json` are written.
 */
export function configureCi(tree: Tree, options: CiOptions): void {
  const { provider, framework } = options;
  if (provider === 'none') return;

  generateFiles(tree, join(__dirname, 'files', provider), '.', {
    framework,
    dot: '.',
  });
  if (provider === 'github' && framework === 'react') {
    addDependenciesToPackageJson(tree, {}, GITHUB_REACT_REPORTERS);
  }
  if (provider === 'gitlab') trackGitlabFiles(tree);
  addReadmeSection(tree, provider);
}
