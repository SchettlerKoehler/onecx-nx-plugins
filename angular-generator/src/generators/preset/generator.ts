import { Tree } from '@nx/devkit';
import { printGenerationReport } from '@onecx/generator-utils';
import { PresetGeneratorSchema } from './schema';
import angularGenerator from '../angular/generator';
import ngrxGenerator from '../ngrx/generator';
import standaloneNgRxGenerator from '../standalone/ngrx/generator';
import { discardNpmInstallation } from './discard-npm-installation';
import { readNewAppSpec } from '@onecx/generator-utils/src/lib/spec';
import { writeFeatures } from '../from-spec/write-features';
import { keepImportsOfWrittenFiles } from '../shared/organize-imports';

const GENERATORS = {
  angular: angularGenerator,
  ngrx: ngrxGenerator,
  'standalone-ngrx': standaloneNgRxGenerator,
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
  Object.assign(options, spec?.appOptions);
  const generatorCallback = await GENERATORS[options.flavor](tree, options);
  if (spec) await writePages(tree, spec);
  return async () => {
    discardNpmInstallation(tree.root);
    await generatorCallback();
    if (spec) printGenerationReport(tree);
  };
}

/** Writes the features of the spec into the app that was just written. */
async function writePages(
  tree: Tree,
  spec: ReturnType<typeof readNewAppSpec>
): Promise<void> {
  const features = spec.featuresFor(tree);
  keepImportsOfWrittenFiles(tree);
  await writeFeatures(tree, features);
}

export default presetGenerator;
