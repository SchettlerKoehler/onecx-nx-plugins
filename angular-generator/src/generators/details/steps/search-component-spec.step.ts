import { Tree, names } from '@nx/devkit';

import { safeReplace } from '@onecx/generator-utils';
import { GeneratorStep } from '../../shared/generator.utils';
import { SearchGeneratorSchema } from '../../search/schema';
import { ensureSpecImport } from '../../shared/spec-import';

function ensureRowListGridDataImport(
  tree: Tree,
  filePath: string,
  resourceClassName: string
): void {
  const content = tree.exists(filePath) ? tree.read(filePath, 'utf8') : '';
  if (content.includes('RowListGridData')) return;
  safeReplace(
    `Add RowListGridData import to ${resourceClassName}SearchComponent spec`,
    filePath,
    [/^/],
    [`import { RowListGridData } from '@onecx/angular-accelerator';\n`],
    tree
  );
}

function createDetailsTestSnippet(resourcePropertyName: string): string {
  return `
      it('should dispatch detailsButtonClicked action on details', () => {
        jest.spyOn(store, 'dispatch');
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
  const snippet = createDetailsTestSnippet(resourcePropertyName);
  // safeReplace interprets dollar signs in its replacement string.
  const snippetEscaped = snippet.replace(/\$/g, '$$$$');
  safeReplace(
    `Add details effect tests to search effects spec file. Look for the marker comment '// <<SPEC-EXTENSIONS-MARKER-!!!-DO-NOT-REMOVE-!!!>>' in ${filePath} and insert the test code above it.`,
    filePath,
    ['// <<SPEC-EXTENSIONS-MARKER-!!!-DO-NOT-REMOVE-!!!>>'],
    [
      snippetEscaped +
        '  // <<SPEC-EXTENSIONS-MARKER-!!!-DO-NOT-REMOVE-!!!>>',
    ],
    tree
  );
}

export class SearchComponentTestsStep implements GeneratorStep<SearchGeneratorSchema> {
  process(tree: Tree, options: SearchGeneratorSchema): void {
    const featureFileName = names(options.featureName).fileName;
    const resourceFileName = names(options.resource).fileName;
    const resourceClassName = names(options.resource).className;
    const resourcePropertyName = names(options.resource).propertyName;
    const filePath = `src/app/${featureFileName}/pages/${resourceFileName}-search/${resourceFileName}-search.component.spec.ts`;

    ensureSpecImport(tree, filePath, {
      symbol: `${resourcePropertyName}SearchActions`,
      module: `./${resourceFileName}-search.actions`,
    });
    ensureRowListGridDataImport(tree, filePath, resourceClassName);
    appendDetailsTest(tree, filePath, resourcePropertyName);
  }
  getTitle(): string {
    return 'Adapting Search Tests (details)';
  }
}
