import { Tree, names } from '@nx/devkit';

import { GeneratorStep } from '../../shared/generator.utils';
import { safeReplace } from '@onecx/generator-utils';
import { CreateUpdateGeneratorSchema } from '../schema';
import { ensureSpecImport } from '../../shared/spec-import';

function ensureSearchTestSetupImport(
  tree: Tree,
  filePath: string,
  options: CreateUpdateGeneratorSchema
): void {
  const featureFileName = names(options.featureName).fileName;
  const { fileName, className } = names(options.resource);
  if (tree.exists(`src/app/${featureFileName}/pages/${fileName}-search/${fileName}-search.component-test-setup.ts`)) {
    ensureSpecImport(tree, filePath, {
      symbol: `base${className}SearchViewModel`,
      module: `./${fileName}-search.component-test-setup`,
    });
  }
}

function ensureSearchTestImports(
  tree: Tree,
  filePath: string,
  options: CreateUpdateGeneratorSchema
): void {
  const { fileName, className, propertyName } = names(options.resource);
  ensureSpecImport(tree, filePath, {
    symbol: 'ColumnType',
    module: '@onecx/angular-accelerator',
  });
  ensureSpecImport(tree, filePath, {
    symbol: `${propertyName}SearchActions`,
    module: `./${fileName}-search.actions`,
  });
  ensureSpecImport(tree, filePath, {
    symbol: `select${className}SearchViewModel`,
    module: `./${fileName}-search.selectors`,
  });
  ensureSearchTestSetupImport(tree, filePath, options);
}

function editTestTitle(resourceClassName: string): string {
  return `it('should dispatch edit${resourceClassName}ButtonClicked action on item edit click'`;
}

export class SearchTestsStep
  implements GeneratorStep<CreateUpdateGeneratorSchema> {
  process(tree: Tree, options: CreateUpdateGeneratorSchema): void {
    const featureFileName = names(options.featureName).fileName;
    const resourceFileName = names(options.resource).fileName;
    const resourceClassName = names(options.resource).className;
    const resourcePropertyName = names(options.resource).propertyName;
    const filePath = `src/app/${featureFileName}/pages/${resourceFileName}-search/${resourceFileName}-search.component.spec.ts`;

    const content = tree.read(filePath, 'utf8') ?? '';
    if (content.includes(editTestTitle(resourceClassName))) {
      return;
    }

    ensureSearchTestImports(tree, filePath, options);

    const snippet = `
      it('should dispatch edit${resourceClassName}ButtonClicked action on item edit click', async () => {
        jest.spyOn(store, 'dispatch');

        store.overrideSelector(select${resourceClassName}SearchViewModel, {
          ...base${resourceClassName}SearchViewModel,
          results: [
            {
              id: '1',
              imagePath: '',
              column_1: 'val_1',
            },
          ],
          columns: [
            {
              columnType: ColumnType.STRING,
              nameKey: 'COLUMN_KEY',
              id: 'column_1',
            },
          ],
        });
        store.refreshState();

        const interactiveDataView = await ${resourcePropertyName}Search.getSearchResults();
        const dataView = await interactiveDataView.getDataView();
        const dataTable = await dataView.getDataListGrid();
        const rowActionButtons = await dataTable?.getActionButtons('list');

        if (rowActionButtons) {
          expect(rowActionButtons?.length).toBeGreaterThan(0);
          let editButton;
          for (const actionButton of rowActionButtons ?? []) {
            const icon = await actionButton.getAttribute('icon');
            expect(icon).toBeTruthy();
            if (icon === 'pi pi-pencil') {
              editButton = actionButton;
            }
          }
          expect(editButton).toBeTruthy();
          await editButton?.click();
  
          expect(store.dispatch).toHaveBeenCalledWith(
            ${resourcePropertyName}SearchActions.edit${resourceClassName}ButtonClicked({ id: '1' })
          );
        }
      });

      it('should dispatch create${resourceClassName}ButtonClicked action on create click', async () => {
        jest.spyOn(store, 'dispatch');

        const header = await ${resourcePropertyName}Search.getHeader();
        const createButton = await (await header.getPageHeader()).getInlineActionButtonByLabel('Create')

        expect(createButton).toBeTruthy();
        await createButton?.click();

        expect(store.dispatch).toHaveBeenCalledWith(
          ${resourcePropertyName}SearchActions.create${resourceClassName}ButtonClicked()
        );
      });
    `;

    safeReplace(
      `Add create/update search component tests to the search component spec file. Look for the marker comment '// <<SPEC-EXTENSIONS-MARKER-!!!-DO-NOT-REMOVE-!!!>>' in ${filePath} and insert the test code above it.`,
      filePath,
      ['// <<SPEC-EXTENSIONS-MARKER-!!!-DO-NOT-REMOVE-!!!>>'],
      [snippet + '  // <<SPEC-EXTENSIONS-MARKER-!!!-DO-NOT-REMOVE-!!!>>'],
      tree
    );
  }

  getTitle(): string {
    return 'Adapting Search Tests (create/update)';
  }
}