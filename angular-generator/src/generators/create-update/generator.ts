import {
  generateFiles,
  GeneratorCallback,
  joinPathFragments,
  names,
  Tree,
} from '@nx/devkit';
import * as ora from 'ora';

import { skipWhenApplied } from '../shared/already-generated';
import { GeneratorProcessor } from '../shared/generator.utils';
import { finishGeneration } from '../shared/finish-generation';
import processParams, { GeneratorParameter } from '../shared/parameters.utils';
import {
  assertFeatureExists,
  assertNgRxProject,
  assertSearchPage,
  isStandaloneApp,
} from '../shared/preconditions';
import { detectMockApi } from '../shared/test-runner';
import type { CreateUpdateGeneratorSchema } from './schema';
import { FeatureModuleStep } from './steps/feature-module.step';
import { GeneralOpenAPIStep } from './steps/general-openapi.step';
import { GeneralTranslationsStep } from './steps/general-translations.step';
import { SearchActionsStep } from './steps/search-actions.step';
import { SearchComponentStep } from './steps/search-component.step';
import { SearchEffectsStep } from './steps/search-effects.step';
import { SearchEffectsSpecStep } from './steps/search-effects.spec.step';
import { SearchHTMLStep } from './steps/search-html.step';
import { SearchTestsStep } from './steps/search-tests.step';

const PARAMETERS: GeneratorParameter<CreateUpdateGeneratorSchema>[] = [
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
    default: (values) => {
      return `${names(values.featureName).className}`;
    },
    prompt: 'Provide a name for the Resource (e.g. Book): ',
    showInSummary: true,
    showRules: [{ showIf: (values) => values.customizeNamingForAPI }],
  },
  {
    key: 'createRequestName',
    type: 'text',
    required: 'interactive',
    default: (values) => {
      return `Create${names(values.resource).className}Request`;
    },
    prompt: 'Provide a name for the create request (e.g. CreateBookRequest): ',
    showInSummary: true,
    showRules: [{ showIf: (values) => values.customizeNamingForAPI }],
  },
  {
    key: 'createResponseName',
    type: 'text',
    required: 'interactive',
    default: (values) => {
      return `Create${names(values.resource).className}Response`;
    },
    prompt:
      'Provide a name for the create response (e.g. CreateBookResponse): ',
    showInSummary: true,
    showRules: [{ showIf: (values) => values.customizeNamingForAPI }],
  },
  {
    key: 'updateRequestName',
    type: 'text',
    required: 'interactive',
    default: (values) => {
      return `Update${names(values.resource).className}Request`;
    },
    prompt: 'Provide a name for the update request (e.g. UpdateBookRequest): ',
    showInSummary: true,
    showRules: [{ showIf: (values) => values.customizeNamingForAPI }],
  },
  {
    key: 'updateResponseName',
    type: 'text',
    required: 'interactive',
    default: (values) => {
      return `Update${names(values.resource).className}Response`;
    },
    prompt:
      'Provide a name for the update response (e.g. UpdateBookResponse): ',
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
];

export async function createUpdateGenerator(
  tree: Tree,
  options: CreateUpdateGeneratorSchema
): Promise<GeneratorCallback> {
  options.standalone ??= isStandaloneApp(tree);
  const parameters = await processParams<CreateUpdateGeneratorSchema>(
    PARAMETERS,
    options
  );
  Object.assign(options, parameters);

  assertNgRxProject(tree);
  options.resource = names(options.resource).className;
  assertFeatureExists(tree, options.featureName);
  assertSearchPage(tree, options);

  const spinner = ora(`Adding create/update to ${options.featureName}`).start();
  const directory = '.';

  generateFiles(
    tree,
    joinPathFragments(__dirname, './files/ngrx'),
    `${directory}/`,
    {
      ...options,
      mockApi: detectMockApi(tree),
      featureFileName: names(options.featureName).fileName,
      featurePropertyName: names(options.featureName).propertyName,
      featureClassName: names(options.featureName).className,
      featureConstantName: names(options.featureName).constantName,
      resource: options.resource,
      resourceFileName: names(options.resource).fileName,
      resourcePropertyName: names(options.resource).propertyName,
      resourceClassName: names(options.resource).className,
      resourceConstantName: names(options.resource).constantName,
    }
  );

  const generatorProcessor = new GeneratorProcessor();

  generatorProcessor.addStep(new FeatureModuleStep());
  generatorProcessor.addStep(new GeneralTranslationsStep());
  generatorProcessor.addStep(new GeneralOpenAPIStep());

  generatorProcessor.addStep(skipWhenApplied(new SearchActionsStep()));
  generatorProcessor.addStep(skipWhenApplied(new SearchEffectsStep()));
  generatorProcessor.addStep(new SearchEffectsSpecStep());
  generatorProcessor.addStep(skipWhenApplied(new SearchComponentStep()));
  generatorProcessor.addStep(skipWhenApplied(new SearchHTMLStep()));
  generatorProcessor.addStep(new SearchTestsStep());
  await generatorProcessor.run(tree, options, spinner);

  const task = await finishGeneration(tree, {
    label: 'generate create/update',
    install: true,
    apigen: true,
  });

  spinner.succeed();
  return task;
}

export default createUpdateGenerator;
