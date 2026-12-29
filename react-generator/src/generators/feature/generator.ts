import {
  formatFiles,
  GeneratorCallback,
  joinPathFragments,
  names,
  Tree,
} from '@nx/devkit';
import * as ora from 'ora';

import { GeneratorProcessor } from '../shared/generator.utils';
import { generateNewFiles } from '../shared/generate-new-files';
import {
  addPostGenerationTools,
  runPostGeneration,
} from '../shared/post-generation';
import { assertReactProject } from '../shared/assert-react-project';
import processParams, { GeneratorParameter } from '../shared/parameters.utils';
import { addRoute } from '../shared/replacePlaceholder';
import { GeneralOpenAPIStep } from './steps/general-openapi.step';
import { GeneralPermissionStep } from './steps/general-helm-values.step';

import { ReactFeatureGeneratorSchema } from './schema';

const PARAMETERS: GeneratorParameter<ReactFeatureGeneratorSchema>[] = [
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
      return `${names(values.name).className}`;
    },
    prompt:
      'Provide a name for the resource/entity managed by the feature (e.g. Book): ',
    showInSummary: true,
    showRules: [{ showIf: (values) => values.customizeNamingForAPI }],
  },
];

export async function featureGenerator(
  tree: Tree,
  options: ReactFeatureGeneratorSchema
): Promise<GeneratorCallback> {
  const parameters = await processParams<ReactFeatureGeneratorSchema>(
    PARAMETERS,
    options
  );
  Object.assign(options, parameters);
  options.resource = names(options.resource).className;

  const spinner = ora(`Adding React feature ${options.name}`).start();

  assertReactProject(tree, spinner);

  generateNewFiles(tree, joinPathFragments(__dirname, './files/react'), './', {
    ...options,
    featureFileName: names(options.name).fileName,
    featureClassName: names(options.name).className,
    featurePropertyName: names(options.name).propertyName,
  });

  const generatorProcessor =
    new GeneratorProcessor<ReactFeatureGeneratorSchema>();
  generatorProcessor.addStep(new GeneralPermissionStep());
  generatorProcessor.addStep(new GeneralOpenAPIStep());

  await generatorProcessor.run(tree, options, spinner);

  adaptAppRouting(tree, options);

  addPostGenerationTools(tree);
  await formatFiles(tree);

  spinner.succeed();
  return () => runPostGeneration(tree, 'generate feature');
}

function adaptAppRouting(tree: Tree, options: ReactFeatureGeneratorSchema) {
  const fileName = names(options.name).fileName;
  const className = names(options.name).className;
  const routingFilePath = 'src/router.tsx';

  if (!tree.exists(routingFilePath)) {
    console.warn(
      'Route file src/router.tsx not found. Skipping routing adaptation.'
    );
    return;
  }

  const content = tree.read(routingFilePath, 'utf8');
  if (content.includes(`element: <${className}Feature />`)) {
    return;
  }

  addRoute(tree, routingFilePath, {
    component: `${className}Feature`,
    importLine: `import ${className}Feature from "./pages/${fileName}";`,
    path: fileName,
  });

  const updated = tree.read(routingFilePath, 'utf8');
  if (!updated.includes(`path: \`\${href}/${fileName}\``)) {
    throw new Error(
      `Could not insert the feature route into ${routingFilePath}. Please add import ${className}Feature and path \`\${href}/${fileName}\` manually.`
    );
  }
}

export default featureGenerator;
