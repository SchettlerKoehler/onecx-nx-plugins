import { Tree, names } from '@nx/devkit';
import { safeReplace } from '@onecx/generator-utils';
import { GeneratorStep } from '../../shared/generator.utils';
import { DeleteGeneratorSchema } from '../schema';
import { writeSearchEffectSuites } from '../../shared/search-effects-spec';

interface SearchEffectsSpecContext {
  featureName: string;
  resource: string;
  resourceClassName: string;
  resourcePropertyName: string;
  serviceName: string;
  filePath: string;
  setupPath: string;
}

interface LegacyImportsContext extends SearchEffectsSpecContext {
  content: string;
  splitSpecs: boolean;
}

const deleteSpecs = `
      describe('refreshSearchAfterDelete$', () => {
        it('given a failing search, when results refresh after deleting, then a loading failure is dispatched', (done) => {
          const mockError = 'Refresh search after delete failed'
          store.overrideSelector({{resourcePropertyName}}SearchSelectors.selectCriteria, { changeMe: 'x' })
          {{resourcePropertyName}}Service.search{{resourceClassName}}Items.mockReturnValueOnce(throwError(() => mockError))
          effects.refreshSearchAfterDelete$.pipe(take(1)).subscribe((action) => {
            expect(action).toEqual({{resourcePropertyName}}SearchActions.{{resourcePropertyName}}SearchResultsLoadingFailed({ error: mockError }))
            done()
          })
          actions$.next({{resourcePropertyName}}SearchActions.delete{{resourceClassName}}Succeeded())
        })
      })

      describe('deleteButtonClicked$', () => {
        const item = { id: 'test-123', name: 'X' } as {{resourceClassName}}
        beforeEach(() => {
          store.overrideSelector({{resourcePropertyName}}SearchSelectors.selectResults, [item])
          store.refreshState()
        })

        it('given a confirmation dialog, when the user confirms, then the item is deleted and success is shown', (done) => {
          portalDialogService.openDialog.mockReturnValue(of({ button: 'primary', result: null }) as never)
          {{resourcePropertyName}}Service.delete{{resourceClassName}}ById.mockReturnValue(of({}) as never)
          effects.deleteButtonClicked$.pipe(take(1)).subscribe((action) => {
            expect(action.type).toBe({{resourcePropertyName}}SearchActions.delete{{resourceClassName}}Succeeded.type)
            expect(messageService.success).toHaveBeenCalled()
            expect({{resourcePropertyName}}Service.delete{{resourceClassName}}ById).toHaveBeenCalled()
            done()
          })
          actions$.next({{resourcePropertyName}}SearchActions.delete{{resourceClassName}}ButtonClicked({ id: 'test-123' }))
        })

        it('given a confirmation dialog, when the user cancels, then deletion is cancelled without a service call', (done) => {
          portalDialogService.openDialog.mockReturnValue(of({ button: 'secondary', result: null }) as never)
          effects.deleteButtonClicked$.pipe(take(1)).subscribe((action) => {
            expect(action.type).toBe({{resourcePropertyName}}SearchActions.delete{{resourceClassName}}Cancelled.type)
            expect({{resourcePropertyName}}Service.delete{{resourceClassName}}ById).not.toHaveBeenCalled()
            done()
          })
          actions$.next({{resourcePropertyName}}SearchActions.delete{{resourceClassName}}ButtonClicked({ id: 'test-123' }))
        })

        it('given a confirmed deletion, when the API call fails, then failure is dispatched and shown', (done) => {
          portalDialogService.openDialog.mockReturnValue(of({ button: 'primary', result: null }) as never)
          {{resourcePropertyName}}Service.delete{{resourceClassName}}ById.mockReturnValue(throwError(() => 'Delete failed'))
          effects.deleteButtonClicked$.pipe(take(1)).subscribe((action) => {
            expect(action).toEqual({{resourcePropertyName}}SearchActions.delete{{resourceClassName}}Failed({ error: 'Delete failed' }))
            expect(messageService.error).toHaveBeenCalled()
            done()
          })
          actions$.next({{resourcePropertyName}}SearchActions.delete{{resourceClassName}}ButtonClicked({ id: 'test-123' }))
        })

        it('given an unknown item, when its deletion is confirmed, then an error is raised', (done) => {
          store.overrideSelector({{resourcePropertyName}}SearchSelectors.selectResults, [{ id: 'other' }])
          store.refreshState()
          portalDialogService.openDialog.mockReturnValue(of({ button: 'primary', result: null }) as never)
          effects.deleteButtonClicked$.pipe(take(1)).subscribe({
            next: () => done.fail('Expected error'),
            error: (e: unknown) => {
              expect(String(e)).toContain('Item to delete not found!')
              done()
            }
          })
          actions$.next({{resourcePropertyName}}SearchActions.delete{{resourceClassName}}ButtonClicked({ id: 'missing' }))
        })
      })
    `;

export class SearchEffectsSpecStep
  implements GeneratorStep<DeleteGeneratorSchema>
{
  process(tree: Tree, options: DeleteGeneratorSchema): void {
    const context = getContext(options);
    const content = tree.read(context.filePath, 'utf8') ?? '';
    const splitSpecs = tree.exists(context.setupPath);
    if (
      !splitSpecs &&
      (content.includes(`describe('refreshSearchAfterDelete$'`) ||
        content.includes(`describe('deleteButtonClicked$'`))
    ) {
      return;
    }

    updateLegacyImports(tree, { ...context, content, splitSpecs });
    writeSpec(tree, { ...context, spec: renderSpecs(context), splitSpecs });
  }

  getTitle(): string {
    return 'Adapting Search Effects Spec (delete)';
  }
}

function getContext(options: DeleteGeneratorSchema): SearchEffectsSpecContext {
  const featureFileName = names(options.featureName).fileName;
  const resourceFileName = names(options.resource).fileName;
  const searchPath = `src/app/${featureFileName}/pages/${resourceFileName}-search/${resourceFileName}-search`;
  return {
    featureName: options.featureName,
    resource: options.resource,
    resourceClassName: names(options.resource).className,
    resourcePropertyName: names(options.resource).propertyName,
    serviceName: options.serviceName,
    filePath: `${searchPath}.effects.spec.ts`,
    setupPath: `${searchPath}.effects-test-setup.ts`,
  };
}

function updateLegacyImports(
  tree: Tree,
  context: LegacyImportsContext
): void {
  if (context.splitSpecs) return;
  const { content, filePath, resourceClassName, serviceName } = context;
  if (!content.includes(`import { ${resourceClassName},`) && content.includes(`from 'src/app/shared/generated'`)) {
    safeReplace(`Add ${resourceClassName} import`, filePath, [serviceName], [`${resourceClassName}, ${serviceName}`], tree);
  }
  if (!content.includes('PortalDialogService') || !content.includes(`from '@onecx/angular-accelerator'`)) {
    safeReplace('Add PortalDialogService import', filePath, [/^/], [`import { PortalDialogService } from '@onecx/angular-accelerator';\n`], tree);
  }
  if (content.includes('providers: [') && !content.includes('PortalDialogService')) {
    safeReplace('Add PortalDialogService provider', filePath, ['providers: ['], [`providers: [\n        { provide: PortalDialogService, useValue: { openDialog: jest.fn() } },`], tree);
  }
}

function renderSpecs(context: SearchEffectsSpecContext): string {
  return deleteSpecs.replace(/\{\{(\w+)\}\}/g, (_match, key: string) => {
    return context[key as keyof SearchEffectsSpecContext] ?? '';
  });
}

function writeSpec(
  tree: Tree,
  context: SearchEffectsSpecContext & { spec: string; splitSpecs: boolean }
): void {
  const { featureName, resource, resourceClassName, spec, splitSpecs } = context;
  const marker = '// <<SPEC-EXTENSIONS-MARKER-!!!-DO-NOT-REMOVE-!!!>>';
  if (splitSpecs) return writeSearchEffectSuites(tree, {
    featureName, resource, source: spec,
    extraImports: `import type { ${resourceClassName} } from 'src/app/shared/generated';`,
  });
  safeReplace(
    `Add delete effect tests to search effects spec file. Look for the marker comment '${marker}' in ${context.filePath} and insert the test code above it.`,
    context.filePath,
    [marker],
    [spec.replace(/\$/g, '$$$$') + `\n  ${marker}`],
    tree
  );
}
