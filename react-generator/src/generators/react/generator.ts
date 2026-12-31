import {
  formatFiles,
  generateFiles,
  GeneratorCallback,
  joinPathFragments,
  names,
  Tree,
} from '@nx/devkit';
import * as ora from 'ora';

import processParams, { GeneratorParameter } from '../shared/parameters.utils';
import { GeneratorProcessor } from '../shared/generator.utils';
import type { ReactGeneratorSchema } from './schema';
import { GeneralOpenAPIStep } from './steps/general-openapi.step';
import { StylesStep } from './steps/styles.step';
import { AIStep } from './steps/ai.step';
import { StateManagementStep } from './steps/state-management.step';
import {
  configurePreCommit,
  configureQualityChecks,
  configureCi,
  configureMutationTesting,
  parseCiProvider,
  applicationNames,
} from '@onecx/generator-utils';
import {
  addBaseToPackageJson,
  addScriptsToPackageJson,
  overrideWithDirectDependency,
} from './utils/package-json.utils';
import { addPostGenerationTools } from '../shared/post-generation';
import { addSecurityOverrides } from './utils/security-overrides.utils';
import { addReactDependencies, NX_VERSION } from './utils/dependencies.utils';
import { finishApp } from './finish-app';
import { adaptTsConfig } from './utils/ts-config.utils';
import { adaptNxApplication } from './utils/nx-files.utils';

const PARAMETERS: GeneratorParameter<ReactGeneratorSchema>[] = [
  {
    key: 'chatty',
    type: 'boolean',
    required: 'never',
    default: false,
  },
  {
    key: 'styles',
    type: 'select',
    required: 'interactive',
    prompt: 'Which CSS framework would you like to use?',
    default: 'primeflex',
    choices: ['primeflex', 'tailwind'],
  },
  {
    key: 'aiTool',
    type: 'select',
    required: 'interactive',
    prompt: 'Would you like to add AI agent configuration files?',
    default: 'none',
    choices: ['none', 'copilot'],
  },
  {
    key: 'stateManagement',
    type: 'select',
    required: 'interactive',
    prompt: 'Would you like to add state management?',
    default: 'none',
    choices: ['none', 'zustand'],
  },
];

export async function reactGenerator(
  tree: Tree,
  options: ReactGeneratorSchema
): Promise<GeneratorCallback> {
  function log(command: unknown) {
    if (options.chatty) {
      console.log('');
      console.log('generate react ==> ' + command);
    }
  }
  options.ci = parseCiProvider(options.ci);
  const parameters = await processParams<ReactGeneratorSchema>(
    PARAMETERS,
    options
  );
  Object.assign(options, parameters);
  const appNames = applicationNames(options);

  const spinner = ora('Adding React').start();
  const directory = '.';

  // first, so the Nx application generator keeps these versions of the tools
  addReactDependencies(tree);

  const { applicationGenerator } = await import('@nx/react');

  const applicationGeneratorCallback = await applicationGenerator(tree, {
    name: appNames.applicationName,
    directory: directory,
    style: 'css',
    tags: ``,
    e2eTestRunner: 'none',
    bundler: 'vite',
    unitTestRunner: 'vitest',
    routing: false,
    linter: 'eslint',
  });

  tree.delete(`${directory}/src/app/app.tsx`);
  tree.delete(`${directory}/src/app/app.spec.tsx`);
  tree.delete(`${directory}/src/app/app.module.css`);

  tree.delete(`${directory}/src/app/nx-welcome.tsx`);
  adaptNxApplication(tree, appNames.applicationName);

  generateFiles(
    tree,
    joinPathFragments(__dirname, './files'),
    `${directory}/`,
    {
      ...options,
      className: names(options.name).className,
      ...appNames,
      fileName: names(options.name).fileName,
      constantName: names(options.name).constantName,
      propertyName: names(options.name).propertyName,
    }
  );

  const generatorProcessor = new GeneratorProcessor();
  generatorProcessor.addStep(new GeneralOpenAPIStep());
  generatorProcessor.addStep(new StylesStep());
  generatorProcessor.addStep(new AIStep());
  generatorProcessor.addStep(new StateManagementStep());

  await generatorProcessor.run(tree, options, spinner);

  addBaseToPackageJson(tree, options);
  addScriptsToPackageJson(tree);
  configureQualityChecks(tree, 'react');
  configurePreCommit(
    tree,
    joinPathFragments(__dirname, '../pre-commit-validation/files-upstream')
  );

  addPostGenerationTools(tree);
  // before the CI, which adds the jobs that run the mutation tests
  configureMutationTesting(tree, 'react');
  configureCi(tree, { provider: options.ci, framework: 'react' });
  addSecurityOverrides(tree, NX_VERSION);

  // npm 10 crashes without a lockfile if a peer pulls another vitest version
  overrideWithDirectDependency(tree, 'vitest');

  adaptTsConfig(tree);

  await formatFiles(tree);

  spinner.succeed();

  return () => finishApp(tree, applicationGeneratorCallback, log);
}

export default reactGenerator;
