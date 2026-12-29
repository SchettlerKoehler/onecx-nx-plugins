import { Tree, names } from '@nx/devkit';

import { GeneratorStep } from '../../shared/generator.utils';
import { addFeatureStateMember } from '../../shared/feature-state';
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
    const resourceFileName = names(options.resource).fileName;
    const resourceClassName = names(options.resource).className;

    addFeatureStateMember(tree, {
      featureName: options.featureName,
      member: `details: ${resourceClassName}DetailsState;`,
      importLine: `import { ${resourceClassName}DetailsState } from './pages/${resourceFileName}-details/${resourceFileName}-details.state';`,
    });
  }
  getTitle(): string {
    return 'Adapting Feature State';
  }
}
