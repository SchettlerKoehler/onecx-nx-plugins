import {
  formatFiles,
  generateFiles,
  GeneratorCallback,
  joinPathFragments,
  names,
  Tree,
} from '@nx/devkit';
import { execSync } from 'child_process';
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
import { adaptTsConfig } from './utils/ts-config.utils';
import { adaptProjectConfiguration } from './utils/project-config.utils';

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

  const { applicationGenerator } = await import('@nx/react');

  const applicationGeneratorCallback = await applicationGenerator(tree, {
    name: appNames.applicationName,
    directory: directory,
    style: 'css',
    tags: ``,
    projectNameAndRootFormat: 'as-provided',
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

  addReactDependencies(tree);

  addPostGenerationTools(tree);
  configureCi(tree, { provider: options.ci, framework: 'react' });
  addSecurityOverrides(tree, NX_VERSION);

  // npm 10 crashes without a lockfile if a peer pulls another vitest version
  overrideWithDirectDependency(tree, 'vitest');

  adaptTsConfig(tree);
  adaptProjectConfiguration(tree, options);

  await formatFiles(tree);

  spinner.succeed();

  return async () => {
    await applicationGeneratorCallback();

    const dirsToClean = ['.vscode', 'apps', 'libs'].filter((d) =>
      tree.exists(d)
    );
    if (dirsToClean.length > 0) {
      const cmd = `rm -rf ${dirsToClean.join(' ')}`;
      log(cmd);
      execSync(cmd, { cwd: tree.root, stdio: 'inherit' });
    }

    if (tree.exists('.gitignore.org')) {
      const cmd = 'mv -f .gitignore.org .gitignore';
      log(cmd);
      execSync(cmd, { cwd: tree.root, stdio: 'inherit' });
    }

    const cmd = 'npm run apigen ';
    log(cmd);
    execSync(cmd, { cwd: tree.root, stdio: 'inherit' });

    const prettierCmd = 'npm run format';
    log(prettierCmd);
    execSync(prettierCmd, { cwd: tree.root, stdio: 'inherit' });
  };
}

export default reactGenerator;
