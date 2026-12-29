import { Tree, names } from '@nx/devkit';

import { GeneratorStep } from '../../shared/generator.utils';
import { safeReplace } from '@onecx/generator-utils';
import { DetailsGeneratorSchema } from '../schema';
import {
  featureFile,
  isAlreadyGenerated,
} from '../../shared/already-generated';

export class FeatureStateStep implements GeneratorStep<DetailsGeneratorSchema> {
  isApplied(tree: Tree, options: DetailsGeneratorSchema): boolean {
    const { className } = names(options.resource);
    return isAlreadyGenerated(
      tree,
      featureFile(options.featureName, 'state.ts'),
      `details: ${className}DetailsState`
    );
  }

  process(tree: Tree, options: DetailsGeneratorSchema): void {
    const featureFileName = names(options.featureName).fileName;
    const resourceFileName = names(options.resource).fileName;
    const featureClassName = names(options.featureName).className;
    const resourceClassName = names(options.resource).className;
    const filePath = `src/app/${featureFileName}/${featureFileName}.state.ts`;

    const find = [/^/, 'State {'];
    const replaceWith = [
      `import { ${resourceClassName}DetailsState } from './pages/${resourceFileName}-details/${resourceFileName}-details.state';`,
      `State { details: ${resourceClassName}DetailsState; `,
    ];
    safeReplace(
      `Add details state to ${featureClassName}State`,
      filePath,
      find,
      replaceWith,
      tree
    );
  }
  getTitle(): string {
    return 'Adapting Feature State';
  }
}
