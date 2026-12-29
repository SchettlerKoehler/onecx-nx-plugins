import {
  formatFiles,
  generateFiles,
  GeneratorCallback,
  joinPathFragments,
  names,
  readJson,
  Tree,
} from '@nx/devkit';
import * as ora from 'ora';

import { GeneratorProcessor } from '../shared/generator.utils';
import { assertFeatureExists } from '../shared/assert-feature-exists';
import { generateNewFiles } from '../shared/generate-new-files';
import { ensureApiClient } from '../shared/api-client';
import {
  addPostGenerationTools,
  runPostGeneration,
} from '../shared/post-generation';
import processParams, {
  GeneratorParameter,
} from '../shared/parameters.utils';
import { GeneralOpenAPIStep } from './steps/general-openapi.step';
import { GeneralPermissionsStep } from './steps/general-permissions.step';
import { GeneralTranslationsStep } from './steps/general-translations.step';
import { ReactFeaturePageRegistrationStep } from './steps/react-feature-page-registration.step';

import { SearchGeneratorSchema } from './schema';

const PARAMETERS: GeneratorParameter<SearchGeneratorSchema>[] = [
  {
    key: 'customizeNamingForAPI',
    type: 'boolean',
    required: 'interactive',
    default: false,
    prompt: 'Do you want to customize the names for the generated API?',
  },
  {
    key: 'resource',
    type: 'text',
    required: 'interactive',
    default: (values) => `${names(values.featureName).className}`,
    prompt: 'Provide a name for the Resource (e.g. Book): ',
    showInSummary: true,
    showRules: [{ showIf: (values) => values.customizeNamingForAPI }],
  },
  {
    key: 'searchRequestName',
    type: 'text',
    required: 'interactive',
    default: (values) => `Search${names(values.resource).className}Request`,
    prompt: 'Provide a name for the Search Request (e.g. SearchBookRequest): ',
    showInSummary: true,
    showRules: [{ showIf: (values) => values.customizeNamingForAPI }],
  },
  {
    key: 'searchResponseName',
    type: 'text',
    required: 'interactive',
    default: (values) => `Search${names(values.resource).className}Response`,
    prompt:
      'Provide a name for the Search Response (e.g. SearchBookResponse): ',
    showInSummary: true,
    showRules: [{ showIf: (values) => values.customizeNamingForAPI }],
  },
  {
    key: 'serviceName',
    type: 'text',
    required: 'never',
    default: (values) =>
      GeneratorProcessor.getServiceName(`${names(values.resource).className}`),
  },
  {
    key: 'standalone',
    type: 'boolean',
    required: 'never',
    default: false,
  },
];

export async function searchGenerator(
  tree: Tree,
  options: SearchGeneratorSchema
): Promise<GeneratorCallback> {
  const parameters = await processParams<SearchGeneratorSchema>(
    PARAMETERS,
    options
  );
  Object.assign(options, parameters);
  assertFeatureExists(tree, options.featureName);
  options.resource = names(options.resource).className;

  const spinner = ora(
    `Adding React search to feature "${options.featureName}"`
  ).start();

  const pkg = readJson(tree, 'package.json');
  const deps = {
    ...(pkg.dependencies ?? {}),
    ...(pkg.devDependencies ?? {}),
  };
  const isReact = !!Object.keys(deps).find((k) => k.includes('react'));

  if (!isReact) {
    spinner.fail('Currently only React projects are supported.');
    throw new Error('Currently only React projects are supported.');
  }

  const directory = '.';
  const featureNames = names(options.featureName);
  const resourceNames = names(options.resource);

  const templateVariables = {
    ...options,
    featureFileName: featureNames.fileName,
    featureClassName: featureNames.className,
    featurePropertyName: featureNames.propertyName,
    resourceFileName: resourceNames.fileName,
    resourceClassName: resourceNames.className,
    resourcePropertyName: resourceNames.propertyName,
    resourceConstantName: resourceNames.constantName,
  };

  generateNewFiles(
    tree,
    joinPathFragments(__dirname, './files/react/src/pages'),
    `${directory}/src/pages`,
    templateVariables
  );

  generateNewFiles(
    tree,
    joinPathFragments(
      __dirname,
      './files/react/src/components/__featureFileName__/__resourceFileName__-search'
    ),
    `${directory}/src/components/${resourceNames.fileName}`,
    templateVariables
  );

  const acceleratorIndexPath = 'src/components/accelerator/index.ts';
  if (!tree.exists(acceleratorIndexPath)) {
    generateFiles(
      tree,
      joinPathFragments(__dirname, './files/react/src/components/accelerator'),
      `${directory}/src/components/accelerator`,
      templateVariables
    );
  } else {
    spinner.info(
      'Skipping shared accelerator generation because src/components/accelerator already exists.'
    );
  }

  if (!tree.exists('src/hooks')) {
    spinner.info('Creating src/hooks folder for generated hooks.');
  }
  generateNewFiles(
    tree,
    joinPathFragments(__dirname, './files/react/src/hooks'),
    `${directory}/src/hooks`,
    templateVariables
  );

  ensureApiClient(tree);

  const generatorProcessor = new GeneratorProcessor<SearchGeneratorSchema>();
  generatorProcessor.addStep(new ReactFeaturePageRegistrationStep());
  generatorProcessor.addStep(new GeneralTranslationsStep());
  generatorProcessor.addStep(new GeneralOpenAPIStep());
  generatorProcessor.addStep(new GeneralPermissionsStep());
  await generatorProcessor.run(tree, options, spinner, true);

  addPostGenerationTools(tree);
  await formatFiles(tree);
  spinner.succeed('React search generator scaffold is ready.');

  return () => runPostGeneration(tree, 'generate react search');
}

export default searchGenerator;
