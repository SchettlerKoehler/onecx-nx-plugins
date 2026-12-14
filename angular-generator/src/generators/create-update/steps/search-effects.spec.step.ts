import { Tree, names } from '@nx/devkit';

import { safeReplace } from '@onecx/generator-utils';
import { GeneratorStep } from '../../shared/generator.utils';
import { writeSearchEffectSuites } from '../../shared/search-effects-spec';
import { CreateUpdateGeneratorSchema } from '../schema';

interface SearchEffectsSpecContext {
  featureName: string;
  resource: string;
  resourceClassName: string;
  resourcePropertyName: string;
  updateResponseName: string;
  filePath: string;
  setupPath: string;
}

interface LegacyImportsContext extends SearchEffectsSpecContext {
  content: string;
  splitSpecs: boolean;
}

const createUpdateSpecs = `
      describe('refreshSearchAfterCreateUpdate$', () => {
        it('should dispatch ResultsLoadingFailed when search after create/update fails', (done) => {
          const mockError = 'Refresh search failed';

          store.overrideSelector({{resourcePropertyName}}SearchSelectors.selectCriteria, {});
          {{resourcePropertyName}}Service.search{{resourceClassName}}Items.mockReturnValueOnce(throwError(() => mockError));

          effects.refreshSearchAfterCreateUpdate$.pipe(take(1)).subscribe((action) => {
            expect(action).toEqual({{resourcePropertyName}}SearchActions.{{resourcePropertyName}}SearchResultsLoadingFailed({ error: mockError }));
            done();
          });

          actions$.next({{resourcePropertyName}}SearchActions.create{{resourceClassName}}Succeeded());
        });
      });

      describe('editButtonClicked$', () => {
        const item = { id: 'test-123', name: 'Item' };
        beforeEach(() => {
          store.overrideSelector({{resourcePropertyName}}SearchSelectors.selectResults, [item]);
          store.refreshState();
        });

        it('should dispatch updateSucceeded and show a success message when update succeeds', (done) => {
          const dialog = { button: 'primary', result: { ...item } };

          portalDialogService.openDialog.mockReturnValue(of(dialog) as never);
          {{resourcePropertyName}}Service.update{{resourceClassName}}ById.mockReturnValue(of({} as HttpEvent<{{updateResponseName}}>));

          effects.editButtonClicked$.pipe(take(1)).subscribe((action) => {
            expect(action.type).toBe({{resourcePropertyName}}SearchActions.update{{resourceClassName}}Succeeded.type);

            expect(messageService.success).toHaveBeenCalled();
            done();
          });

          actions$.next({{resourcePropertyName}}SearchActions.edit{{resourceClassName}}ButtonClicked({ id: 'test-123' }));
        });

        it('should dispatch updateCancelled and not call the service when dialog is cancelled', (done) => {

          portalDialogService.openDialog.mockReturnValue(of({ button: 'secondary', result: null }) as never);

          effects.editButtonClicked$.pipe(take(1)).subscribe((action) => {
            expect(action.type).toBe({{resourcePropertyName}}SearchActions.update{{resourceClassName}}Cancelled.type);

            expect({{resourcePropertyName}}Service.update{{resourceClassName}}ById).not.toHaveBeenCalled();
            done();
          });

          actions$.next({{resourcePropertyName}}SearchActions.edit{{resourceClassName}}ButtonClicked({ id: 'test-123' }));
        });

        it('should dispatch updateFailed and show an error message when API update call fails', (done) => {
          const dialog = { button: 'primary', result: { ...item } };
          portalDialogService.openDialog.mockReturnValue(of(dialog) as never);
          {{resourcePropertyName}}Service.update{{resourceClassName}}ById.mockReturnValue(throwError(() => 'Update failed'));

          effects.editButtonClicked$.pipe(take(1)).subscribe((action) => {
            expect(action).toEqual({{resourcePropertyName}}SearchActions.update{{resourceClassName}}Failed({ error: 'Update failed' }));

            expect(messageService.error).toHaveBeenCalled();
            done();
          });

          actions$.next({{resourcePropertyName}}SearchActions.edit{{resourceClassName}}ButtonClicked({ id: 'test-123' }));
        });

        it('should dispatch updateFailed when dialog confirms but returns no result', (done) => {
          portalDialogService.openDialog.mockReturnValue(of({ button: 'primary', result: undefined }) as never);

          effects.editButtonClicked$.pipe(take(1)).subscribe((action) => {
            expect(action.type).toBe({{resourcePropertyName}}SearchActions.update{{resourceClassName}}Failed.type);

            expect({{resourcePropertyName}}Service.update{{resourceClassName}}ById).not.toHaveBeenCalled();
            done();
          });

          actions$.next({{resourcePropertyName}}SearchActions.edit{{resourceClassName}}ButtonClicked({ id: 'test-123' }));
        });
      });

      describe('createButtonClicked$', () => {
        it('should dispatch createSucceeded and show a success message when creation succeeds', (done) => {
          const dialog = { button: 'primary', result: { name: 'New' } };
          portalDialogService.openDialog.mockReturnValue(of(dialog) as never);
          {{resourcePropertyName}}Service.create{{resourceClassName}}.mockReturnValue(of({}) as never);

          effects.createButtonClicked$.pipe(take(1)).subscribe((action) => {
            expect(action.type).toBe({{resourcePropertyName}}SearchActions.create{{resourceClassName}}Succeeded.type);
            expect(messageService.success).toHaveBeenCalled();
            done();
          });

          actions$.next({{resourcePropertyName}}SearchActions.create{{resourceClassName}}ButtonClicked());
        });

        it('should dispatch createCancelled and not call the service when dialog is cancelled', (done) => {
          portalDialogService.openDialog.mockReturnValue(of({ button: 'secondary', result: { name: 'x' } }) as never);

          effects.createButtonClicked$.pipe(take(1)).subscribe((action) => {
            expect(action.type).toBe({{resourcePropertyName}}SearchActions.create{{resourceClassName}}Cancelled.type);
            expect({{resourcePropertyName}}Service.create{{resourceClassName}}).not.toHaveBeenCalled();
            done();
          });

          actions$.next({{resourcePropertyName}}SearchActions.create{{resourceClassName}}ButtonClicked());
        });

        it('should dispatch createFailed when dialog confirms but returns no result', (done) => {
          portalDialogService.openDialog.mockReturnValue(of({ button: 'primary', result: undefined }) as never);

          effects.createButtonClicked$.pipe(take(1)).subscribe((action) => {
            expect(action.type).toBe({{resourcePropertyName}}SearchActions.create{{resourceClassName}}Failed.type);
            expect({{resourcePropertyName}}Service.create{{resourceClassName}}).not.toHaveBeenCalled();
            done();
          });

          actions$.next({{resourcePropertyName}}SearchActions.create{{resourceClassName}}ButtonClicked());
        });

        it('should dispatch createFailed and show an error message when API create call fails', (done) => {
          const dialog = { button: 'primary', result: { name: 'New' } };
          portalDialogService.openDialog.mockReturnValue(of(dialog) as never);
          {{resourcePropertyName}}Service.create{{resourceClassName}}.mockReturnValue(throwError(() => 'API Error'));

          effects.createButtonClicked$.pipe(take(1)).subscribe((action) => {
            expect(action).toEqual({{resourcePropertyName}}SearchActions.create{{resourceClassName}}Failed({ error: 'API Error' }));
            expect(messageService.error).toHaveBeenCalled();
            done();
          });

          actions$.next({{resourcePropertyName}}SearchActions.create{{resourceClassName}}ButtonClicked());
        });
      });
    `;

export class SearchEffectsSpecStep
  implements GeneratorStep<CreateUpdateGeneratorSchema>
{
  process(tree: Tree, options: CreateUpdateGeneratorSchema): void {
    const context = getContext(options);
    const content = tree.read(context.filePath, 'utf8') ?? '';
    const splitSpecs = tree.exists(context.setupPath);
    if (!splitSpecs && content.includes(`describe('createButtonClicked$'`)) {
      return;
    }

    updateLegacyImports(tree, { ...context, content, splitSpecs });
    const spec = renderSpecs(context);
    writeSpec(tree, { ...context, spec, splitSpecs });
  }

  getTitle(): string {
    return 'Adapting Search Effects Spec (create/update)';
  }
}

function getContext(
  options: CreateUpdateGeneratorSchema
): SearchEffectsSpecContext {
  const featureFileName = names(options.featureName).fileName;
  const resourceFileName = names(options.resource).fileName;
  const searchPath = `src/app/${featureFileName}/pages/${resourceFileName}-search/${resourceFileName}-search`;
  return {
    featureName: options.featureName,
    resource: options.resource,
    resourceClassName: names(options.resource).className,
    resourcePropertyName: names(options.resource).propertyName,
    updateResponseName: names(options.updateResponseName).className,
    filePath: `${searchPath}.effects.spec.ts`,
    setupPath: `${searchPath}.effects-test-setup.ts`,
  };
}

function updateLegacyImports(
  tree: Tree,
  context: LegacyImportsContext
): void {
  if (context.splitSpecs) return;
  const { content, filePath, updateResponseName } = context;
  if (!content.includes('PortalDialogService') || !content.includes(`from '@onecx/angular-accelerator'`)) {
    safeReplace('Add PortalDialogService import', filePath, [/^/], [`import { PortalDialogService } from '@onecx/angular-accelerator';\n`], tree);
  }
  if (content.includes('providers: [') && !content.includes('PortalDialogService')) {
    safeReplace('Add PortalDialogService provider', filePath, ['providers: ['], [`providers: [\n        { provide: PortalDialogService, useValue: { openDialog: jest.fn() } },`], tree);
  }
  if (!content.includes(` ${updateResponseName}`)) {
    safeReplace(`Add import of ${updateResponseName} to effects spec`, filePath, [`} from 'src/app/shared/generated'`], [`, ${updateResponseName} } from 'src/app/shared/generated'`], tree);
  }
}

function renderSpecs(context: SearchEffectsSpecContext): string {
  return createUpdateSpecs.replace(/\{\{(\w+)\}\}/g, (_match, key: string) => {
    return context[key as keyof SearchEffectsSpecContext] ?? '';
  });
}

function writeSpec(
  tree: Tree,
  context: SearchEffectsSpecContext & { spec: string; splitSpecs: boolean }
): void {
  const { featureName, resource, spec, splitSpecs, updateResponseName } = context;
  const marker = '// <<SPEC-EXTENSIONS-MARKER-!!!-DO-NOT-REMOVE-!!!>>';
  if (splitSpecs) return writeSearchEffectSuites(tree, {
    featureName, resource, source: spec,
    extraImports: `import type { HttpEvent } from '@angular/common/http';\nimport type { ${updateResponseName} } from 'src/app/shared/generated';`,
  });
  safeReplace(
    `Add create/update effect tests to search effects spec file. Look for the marker comment '${marker}' in ${context.filePath} and insert the test code above it.`,
    context.filePath,
    [marker],
    [spec.replace(/\$/g, '$$$$') + `\n  ${marker}`],
    tree
  );
}
