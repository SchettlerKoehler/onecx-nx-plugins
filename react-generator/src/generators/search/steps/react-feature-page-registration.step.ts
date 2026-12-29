import { Tree, names } from '@nx/devkit';

import { GeneratorStep } from '../../shared/generator.utils';
import {
  assertRouteRegistered,
  hasFeaturePlaceholder,
  replacePlaceholder,
} from '../../shared/replacePlaceholder';
import { SearchGeneratorSchema } from '../schema';

export class ReactFeaturePageRegistrationStep
  implements GeneratorStep<SearchGeneratorSchema>
{
  process(tree: Tree, options: SearchGeneratorSchema): void {
    const featureFileName = names(options.featureName).fileName;
    const resourceFileName = names(options.resource).fileName;
    const resourceClassName = names(options.resource).className;

    const indexFilePath = `src/pages/${featureFileName}/index.tsx`;
    const pageComponent = `${resourceClassName}SearchPage`;
    const importLine = `import { ${pageComponent} } from './${resourceFileName}-search/${resourceFileName}-search.page';`;

    if (hasFeaturePlaceholder(tree.read(indexFilePath, 'utf8') ?? '')) {
      replacePlaceholder(tree, indexFilePath, pageComponent, importLine);
      return;
    }

    // The feature start view is taken, so the search gets a route of its own
    replacePlaceholder(
      tree,
      'src/router.tsx',
      pageComponent,
      `import ${pageComponent} from './pages/${featureFileName}/${resourceFileName}-search/${resourceFileName}-search.page';`,
      `${featureFileName}/${resourceFileName}-search`
    );
    assertRouteRegistered(tree, `${featureFileName}/${resourceFileName}-search`);
  }

  getTitle(): string {
    return 'Adapting React Feature Page Registration';
  }
}
