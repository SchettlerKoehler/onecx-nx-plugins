import { Tree } from '@nx/devkit';
import {
  discardNpmInstallation,
  printGenerationReport,
} from '@onecx/generator-utils';
import { readNewAppSpec } from '@onecx/generator-utils/src/lib/spec';
import { PresetGeneratorSchema } from './schema';
import reactGenerator from '../react/generator';
import { writeFeatures } from '../from-spec/write-features';
import { formatSources } from '../shared/post-generation';

const GENERATORS = {
  react: reactGenerator,
};

export async function presetGenerator(
  tree: Tree,
  options: PresetGeneratorSchema
) {
  if (!GENERATORS[options.flavor]) {
    throw 'Unknown flavor: ' + options.flavor;
  }
  const spec = options.specContent
    ? readNewAppSpec(options.specContent)
    : undefined;
  if (spec) Object.assign(options, spec.appOptions, { nonInteractive: true });
  const generatorCallback = await GENERATORS[options.flavor](tree, options);
  const finishPages = spec && (await writePages(tree, spec));
  return async () => {
    // installs, runs apigen and formats for the app and its pages
    discardNpmInstallation(tree.root);
    await generatorCallback();
    finishPages?.();
  };
}

/**
 * Writes the features of the spec into the app that was just written.
 * @returns what is left to do once the app is installed
 */
async function writePages(
  tree: Tree,
  spec: ReturnType<typeof readNewAppSpec>
): Promise<() => void> {
  const features = spec.featuresFor(tree);
  const app = contentsOf(tree);
  await writeFeatures(tree, features);
  const pages = [...contentsOf(tree)]
    .filter(([path, content]) => app.get(path) !== content)
    .map(([path]) => path);
  return () => {
    formatSources(tree, 'generate from spec', pages);
    printGenerationReport(tree);
  };
}

/** The text of every file written so far. */
function contentsOf(tree: Tree): Map<string, string> {
  return new Map(
    tree
      .listChanges()
      .filter((change) => change.type !== 'DELETE')
      .map(({ path }) => [path, tree.read(path, 'utf8') as string])
  );
}

export default presetGenerator;
