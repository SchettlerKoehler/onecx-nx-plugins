import { Tree, names } from '@nx/devkit';
import { GeneratorStep } from '../../shared/generator.utils';
import { addFeatureStateMember } from '../../shared/feature-state';
import { PageGeneratorSchema } from '../schema';

export class FeatureStateStep implements GeneratorStep<PageGeneratorSchema> {
  process(tree: Tree, options: PageGeneratorSchema): void {
    const pageClassName = names(options.pageName).className;
    const pagePropertyName = names(options.pageName).propertyName;
    const pageFileName = names(options.pageName).fileName;
    const pageStateName =
      names(options.featureName).className === pageClassName
        ? `${pageClassName}PageState`
        : `${pageClassName}State`;
    const pageStateImport =
      pageStateName === `${pageClassName}State`
        ? pageStateName
        : `${pageClassName}State as ${pageStateName}`;

    addFeatureStateMember(tree, {
      featureName: options.featureName,
      member: `${pagePropertyName}: ${pageStateName};`,
      importLine: `import { ${pageStateImport} } from './pages/${pageFileName}/${pageFileName}.state';`,
    });
  }
  getTitle(): string {
    return 'Adapting Feature State';
  }
}
