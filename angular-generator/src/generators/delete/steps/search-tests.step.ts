import { Tree, names } from '@nx/devkit';

import { safeReplace } from '@onecx/generator-utils';
import { GeneratorStep } from '../../shared/generator.utils';
import { DeleteGeneratorSchema } from '../schema';
import { ensureSpecImport } from '../../shared/spec-import';

const SPEC_EXTENSIONS_MARKER =
  '// <<SPEC-EXTENSIONS-MARKER-!!!-DO-NOT-REMOVE-!!!>>';

function deleteTestTitle(resourceClassName: string): string {
  return `it('should dispatch delete${resourceClassName}ButtonClicked on delete(row)'`;
}

function deleteTestSnippet(resourceClassName: string, propertyName: string) {
  return `
      ${deleteTestTitle(resourceClassName)}, () => {
        jest.spyOn(store, 'dispatch');
        const row = { id: '1' } as Parameters<typeof component.delete>[0];
        component.delete(row);
        expect(store.dispatch).toHaveBeenCalledWith(
          ${propertyName}SearchActions.delete${resourceClassName}ButtonClicked({ id: '1' })
        );
      });
    `;
}

export class SearchTestsStep implements GeneratorStep<DeleteGeneratorSchema> {
  process(tree: Tree, options: DeleteGeneratorSchema): void {
    const featureFileName = names(options.featureName).fileName;
    const resourceFileName = names(options.resource).fileName;
    const resourceClassName = names(options.resource).className;
    const resourcePropertyName = names(options.resource).propertyName;
    const filePath = `src/app/${featureFileName}/pages/${resourceFileName}-search/${resourceFileName}-search.component.spec.ts`;

    const content = tree.read(filePath, 'utf8') ?? '';
    if (content.includes(deleteTestTitle(resourceClassName))) {
      return;
    }

    ensureSpecImport(tree, filePath, {
      symbol: `${resourcePropertyName}SearchActions`,
      module: `./${resourceFileName}-search.actions`,
    });

    safeReplace(
      `Add delete search component tests to the search component spec file. Look for the marker comment '${SPEC_EXTENSIONS_MARKER}' in ${filePath} and insert the test code above it.`,
      filePath,
      [SPEC_EXTENSIONS_MARKER],
      [
        deleteTestSnippet(resourceClassName, resourcePropertyName) +
          '  ' +
          SPEC_EXTENSIONS_MARKER,
      ],
      tree
    );
  }

  getTitle(): string {
    return 'Adapting Search Tests (delete)';
  }
}
