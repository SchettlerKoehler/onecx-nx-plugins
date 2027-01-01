import {
  generateFiles,
  GeneratorCallback,
  joinPathFragments,
  names,
  Tree,
} from '@nx/devkit';
import * as ora from 'ora';
import { GeneratorProcessor } from '../shared/generator.utils';
import { finishGeneration } from '../shared/finish-generation';
import processParams, { GeneratorParameter } from '../shared/parameters.utils';
import {
  assertFeatureExists,
  assertNgRxProject,
  isStandaloneApp,
} from '../shared/preconditions';
import { detectMockApi } from '../shared/test-runner';
import { PageGeneratorSchema } from './schema';
import { FeatureModuleStep } from './steps/feature-module.step';
import { FeatureReducerStep } from './steps/feature-reducer.step';
import { FeatureRoutesStep } from './steps/feature-routes.step';
import { FeatureStateStep } from './steps/feature-state.step';
import { GeneralPermissionsStep } from './steps/general-permissions.step';
import { GeneralTranslationsStep } from './steps/general-translations.step';

const PARAMETERS: GeneratorParameter<PageGeneratorSchema>[] = [
  {
    key: 'pageName',
    type: 'text',
    required: 'always',
    default: 'Page',
    prompt: 'Provide a name for the page (e.g. "Book" for BookComponent): ',
    showInSummary: true,
  },
  {
    key: 'pageTitle',
    type: 'text',
    required: 'interactive',
    default: 'Page Title',
    prompt: 'Provide a title for the page: ',
    showInSummary: true,
  },
];

export async function componentGenerator(
  tree: Tree,
  options: PageGeneratorSchema
): Promise<GeneratorCallback> {
  options.standalone ??= isStandaloneApp(tree);
  const parameters = await processParams<PageGeneratorSchema>(
    PARAMETERS,
    options
  );
  Object.assign(options, parameters);

  assertNgRxProject(tree);
  assertFeatureExists(tree, options.featureName);

  const spinner = ora(`Adding page to ${options.featureName}`).start();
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
      pageConstantName: names(options.pageName).constantName,
      pageClassName: names(options.pageName).className,
      pagePropertyName: names(options.pageName).propertyName,
      pageFileName: names(options.pageName).fileName,
      pageName: options.pageName,
      pageTitle: options.pageTitle,
      standalone: options.standalone,
    }
  );

  const generatorProcessor = new GeneratorProcessor();
  generatorProcessor.addStep(new FeatureModuleStep());
  generatorProcessor.addStep(new FeatureRoutesStep());
  generatorProcessor.addStep(new FeatureStateStep());
  generatorProcessor.addStep(new FeatureReducerStep());
  generatorProcessor.addStep(new GeneralTranslationsStep());
  generatorProcessor.addStep(new GeneralPermissionsStep());

  await generatorProcessor.run(tree, options, spinner);

  const task = await finishGeneration(tree, {
    label: 'generate page',
    install: true,
    apigen: false,
  });

  spinner.succeed();
  return task;
}

export default componentGenerator;
