import {
  addDependenciesToPackageJson,
  formatFiles,
  generateFiles,
  installPackagesTask,
  Tree,
} from '@nx/devkit';
import * as path from 'path';
import { PreCommitValidationGeneratorSchema } from './schema';
import {
  configureHusky,
  configurePreCommit,
  configureQualityChecks,
} from '@onecx/generator-utils';
import processParams, { GeneratorParameter } from '../shared/parameters.utils';

type Parameter = GeneratorParameter<PreCommitValidationGeneratorSchema>;

/** Every check is on unless the user declines it. */
const check = (key: string, prompt: string): Parameter => ({
  key,
  type: 'boolean',
  required: 'interactive',
  default: true,
  prompt,
});

const PARAMETERS: Parameter[] = [
  check(
    'enableEslint',
    'Do you want to enable quality checks before committing?'
  ),
  check(
    'enableConventionalCommits',
    'Do you want to enable conventional commits check before committing?'
  ),
  check(
    'enableDetectSecrets',
    'Do you want to enable detect secrets check before committing?'
  ),
];

function addCommitMessageCheck(tree: Tree): void {
  const templates = path.join(__dirname, 'files', 'src');
  configureHusky(tree);
  addDependenciesToPackageJson(
    tree,
    {},
    {
      '@commitlint/cli': '^19.0.0',
      '@commitlint/config-conventional': '^19.0.0',
    }
  );
  console.log('Setting up ConventionalCommits check...');
  generateFiles(
    tree,
    path.join(templates, 'husky-commits', 'commit-msg'),
    '.husky',
    {}
  );
  tree.changePermissions('.husky/commit-msg', 0o755);
  generateFiles(tree, path.join(templates, 'config', 'commitlint'), '.', {});
  console.log('ConventionalCommits commit-msg hook created.');
}

export async function preCommitValidationGenerator(
  tree: Tree,
  options: PreCommitValidationGeneratorSchema
) {
  options.enableEslint ??= options.enableEslintCheck;
  options.enableConventionalCommits ??= options.enableConventionalCommitsCheck;
  options.enableDetectSecrets ??= options.enableDetectSecretsCheck;
  const parameters = await processParams<PreCommitValidationGeneratorSchema>(
    PARAMETERS,
    options
  );
  Object.assign(options, parameters);

  if (options.enableEslint) {
    configureQualityChecks(tree, 'react');
  }

  if (options.enableConventionalCommits) {
    addCommitMessageCheck(tree);
  } else {
    console.log('Skipped ConventionalCommits commit-msg hook.');
  }

  configurePreCommit(tree, path.join(__dirname, 'files-upstream'), {
    qualityChecks: options.enableEslint,
    secrets: options.enableDetectSecrets,
  });

  await formatFiles(tree);
  return () => installPackagesTask(tree);
}

export default preCommitValidationGenerator;
