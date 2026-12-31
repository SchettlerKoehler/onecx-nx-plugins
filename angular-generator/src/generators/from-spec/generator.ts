import { GeneratorCallback, Tree } from '@nx/devkit';
import { printGenerationReport } from '@onecx/generator-utils';
import { parseSpec, readSpecFile } from '@onecx/generator-utils/src/lib/spec';
import { resolve } from 'path';

import { finishGeneration } from '../shared/finish-generation';
import type { FromSpecGeneratorSchema } from './schema';
import { writeFeatures } from './write-features';

const CONTRACT = 'src/assets/api/openapi-bff.yaml';

/** Adds the features and pages of a spec file to an existing app. */
export async function fromSpecGenerator(
  tree: Tree,
  { file }: FromSpecGeneratorSchema
): Promise<GeneratorCallback> {
  const content = readSpecFile(resolve(tree.root, file));
  const { features } = parseSpec(content, file, {
    mode: 'existing-app',
    family: 'angular',
    workspace: tree,
  });

  await writeFeatures(tree, features);

  const changes = tree.listChanges();
  if (changes.length === 0) {
    return () => console.log('Nothing to add: the app has all of the spec.');
  }
  const finish = await finishGeneration(tree, {
    label: 'generate from spec',
    install: true,
    apigen: changes.some(({ path }) => path === CONTRACT),
  });
  return async () => {
    await finish();
    printGenerationReport(tree);
  };
}

export default fromSpecGenerator;
