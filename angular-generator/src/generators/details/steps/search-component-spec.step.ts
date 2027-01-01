import { Tree, names } from '@nx/devkit';

import { safeReplace } from '@onecx/generator-utils';
import { GeneratorStep } from '../../shared/generator.utils';
import { SearchGeneratorSchema } from '../../search/schema';
import { ensureRowListGridDataImport } from '../../search/steps/row-list-grid-data-import';
import { ensureSpecImport } from '../../shared/spec-import';
import { ensureSpecVariables } from '../../shared/spec-variables';
import {
  isAlreadyGenerated,
  searchPageFile,
} from '../../shared/already-generated';
import { detectMockApi, MockApi } from '../../shared/test-runner';

function createDetailsTestSnippet(
  mockApi: MockApi,
  resourcePropertyName: string
): string {
  return `
      it('given a result row, when its details are requested, then the row id is dispatched', () => {
        ${mockApi}.spyOn(store, 'dispatch');
        const row: RowListGridData = { id: 'test-id', imagePath: '' };
        component.details(row);
        expect(store.dispatch).toHaveBeenCalledWith(
          ${resourcePropertyName}SearchActions.detailsButtonClicked({ id: 'test-id' })
        );
      });
    `;
}

function appendDetailsTest(
  tree: Tree,
  filePath: string,
  resourcePropertyName: string
): void {
  const snippet = createDetailsTestSnippet(
    detectMockApi(tree),
    resourcePropertyName
  );
  // safeReplace interprets dollar signs in its replacement string.
  const snippetEscaped = snippet.replace(/\$/g, '$$$$');
  safeReplace(
    `Add details effect tests to search effects spec file. Look for the marker comment '// <<SPEC-EXTENSIONS-MARKER-!!!-DO-NOT-REMOVE-!!!>>' in ${filePath} and insert the test code above it.`,
    filePath,
    ['// <<SPEC-EXTENSIONS-MARKER-!!!-DO-NOT-REMOVE-!!!>>'],
    [snippetEscaped + '  // <<SPEC-EXTENSIONS-MARKER-!!!-DO-NOT-REMOVE-!!!>>'],
    tree
  );
}

export class SearchComponentTestsStep
  implements GeneratorStep<SearchGeneratorSchema>
{
  isApplied(tree: Tree, options: SearchGeneratorSchema): boolean {
    return isAlreadyGenerated(
      tree,
      searchPageFile(options, 'component.spec.ts'),
      'component.details(row)'
    );
  }

  process(tree: Tree, options: SearchGeneratorSchema): void {
    const featureFileName = names(options.featureName).fileName;
    const resourceFileName = names(options.resource).fileName;
    const resourcePropertyName = names(options.resource).propertyName;
    const filePath = `src/app/${featureFileName}/pages/${resourceFileName}-search/${resourceFileName}-search.component.spec.ts`;

    ensureSpecImport(tree, filePath, {
      symbol: `${resourcePropertyName}SearchActions`,
      module: `./${resourceFileName}-search.actions`,
    });
    ensureRowListGridDataImport(tree, filePath);
    ensureSpecVariables(tree, filePath, {
      store: 'store',
      component: 'component',
    });
    appendDetailsTest(tree, filePath, resourcePropertyName);
  }
  getTitle(): string {
    return 'Adapting Search Tests (details)';
  }
}
