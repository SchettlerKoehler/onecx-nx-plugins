import { Tree, names } from '@nx/devkit';
import { safeReplace } from '@onecx/generator-utils';
import { fillPlaceholders } from '../../shared/fill-placeholders';
import { GeneratorStep } from '../../shared/generator.utils';
import { DeleteGeneratorSchema } from '../schema';
import { writeSearchEffectSuites } from '../../shared/search-effects-spec';
import { detectMockApi, MockApi } from '../../shared/test-runner';

interface SearchEffectsSpecContext {
  mockApi: MockApi;
  featureName: string;
  resource: string;
  resourceClassName: string;
  resourcePropertyName: string;
  resourceConstantName: string;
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
        it('given a failing search, when results refresh after deleting, then a loading failure is dispatched', () => new Promise<void>((done) => {
          const mockError = 'Refresh search after delete failed'
          store.overrideSelector({{resourcePropertyName}}SearchSelectors.selectCriteria, { changeMe: 'x' })
          {{resourcePropertyName}}Service.search{{resourceClassName}}Items.mockReturnValueOnce(throwError(() => mockError))
          effects.refreshSearchAfterDelete$.pipe(take(1)).subscribe((action) => {
            expect(action).toEqual({{resourcePropertyName}}SearchActions.{{resourcePropertyName}}SearchResultsLoadingFailed({ error: mockError }))
            done()
          })
          actions$.next({{resourcePropertyName}}SearchActions.delete{{resourceClassName}}Succeeded())
        }))
      })

      describe('deleteButtonClicked$', () => {
        const item = { id: 'test-123', name: 'X' } as {{resourceClassName}}
        beforeEach(() => {
          store.overrideSelector({{resourcePropertyName}}SearchSelectors.selectResults, [item])
          store.refreshState()
        })

        it('given two rows, when deleting the second one is confirmed, then it is deleted and success is shown', async () => {
          const other = { id: 'test-456', name: 'Y' } as {{resourceClassName}}
          store.overrideSelector({{resourcePropertyName}}SearchSelectors.selectResults, [item, other])
          store.refreshState()
          portalDialogService.openDialog.mockReturnValue(of({ button: 'primary', result: null }) as never)
          {{resourcePropertyName}}Service.delete{{resourceClassName}}ById.mockReturnValue(of({}) as never)

          const emitted = new Promise((resolve) => effects.deleteButtonClicked$.pipe(take(1)).subscribe(resolve))
          actions$.next({{resourcePropertyName}}SearchActions.delete{{resourceClassName}}ButtonClicked({ id: 'test-456' }))

          expect(await emitted).toEqual({{resourcePropertyName}}SearchActions.delete{{resourceClassName}}Succeeded())
          expect(portalDialogService.openDialog).toHaveBeenLastCalledWith(
            '{{resourceConstantName}}_DELETE.HEADER',
            '{{resourceConstantName}}_DELETE.MESSAGE',
            { key: '{{resourceConstantName}}_DELETE.CONFIRM', icon: expect.any(String) },
            { key: '{{resourceConstantName}}_DELETE.CANCEL', icon: expect.any(String) }
          )
          expect({{resourcePropertyName}}Service.delete{{resourceClassName}}ById).toHaveBeenLastCalledWith({ id: 'test-456' })
          expect(messageService.success).toHaveBeenLastCalledWith({ summaryKey: '{{resourceConstantName}}_DELETE.SUCCESS' })
        })

        it('given a confirmation dialog that reports no state yet, when it then confirms, then only the confirmation counts', async () => {
          portalDialogService.openDialog.mockReturnValue(of(null, { button: 'primary', result: null }) as never)
          {{resourcePropertyName}}Service.delete{{resourceClassName}}ById.mockReturnValue(of({}) as never)

          const emitted = new Promise((resolve) => effects.deleteButtonClicked$.pipe(take(1)).subscribe(resolve))
          actions$.next({{resourcePropertyName}}SearchActions.delete{{resourceClassName}}ButtonClicked({ id: 'test-123' }))

          expect(await emitted).toEqual({{resourcePropertyName}}SearchActions.delete{{resourceClassName}}Succeeded())
        })

        it('given a confirmation dialog, when the user cancels, then deletion is cancelled without a service call', () => new Promise<void>((done) => {
          portalDialogService.openDialog.mockReturnValue(of({ button: 'secondary', result: null }) as never)
          effects.deleteButtonClicked$.pipe(take(1)).subscribe((action) => {
            expect(action.type).toBe({{resourcePropertyName}}SearchActions.delete{{resourceClassName}}Cancelled.type)
            expect({{resourcePropertyName}}Service.delete{{resourceClassName}}ById).not.toHaveBeenCalled()
            done()
          })
          actions$.next({{resourcePropertyName}}SearchActions.delete{{resourceClassName}}ButtonClicked({ id: 'test-123' }))
        }))

        it('given a confirmation dialog, when a navigation closes it, then deletion is cancelled without a service call', async () => {
          portalDialogService.openDialog.mockReturnValue(of(undefined) as never)

          const emitted = new Promise((resolve, reject) => effects.deleteButtonClicked$.pipe(take(1)).subscribe({ next: resolve, error: reject }))
          actions$.next({{resourcePropertyName}}SearchActions.delete{{resourceClassName}}ButtonClicked({ id: 'test-123' }))

          expect(await emitted).toEqual({{resourcePropertyName}}SearchActions.delete{{resourceClassName}}Cancelled())
          expect({{resourcePropertyName}}Service.delete{{resourceClassName}}ById).not.toHaveBeenCalled()
        })

        it('given a confirmed deletion, when the API call fails, then failure is dispatched and shown', () => new Promise<void>((done) => {
          portalDialogService.openDialog.mockReturnValue(of({ button: 'primary', result: null }) as never)
          {{resourcePropertyName}}Service.delete{{resourceClassName}}ById.mockReturnValue(throwError(() => 'Delete failed'))
          effects.deleteButtonClicked$.pipe(take(1)).subscribe((action) => {
            expect(action).toEqual({{resourcePropertyName}}SearchActions.delete{{resourceClassName}}Failed({ error: 'Delete failed' }))
            expect(messageService.error).toHaveBeenLastCalledWith({ summaryKey: '{{resourceConstantName}}_DELETE.ERROR' })
            done()
          })
          actions$.next({{resourcePropertyName}}SearchActions.delete{{resourceClassName}}ButtonClicked({ id: 'test-123' }))
        }))

        it('given an unknown item, when its deletion is confirmed, then an error is raised', () => new Promise<void>((done, fail) => {
          store.overrideSelector({{resourcePropertyName}}SearchSelectors.selectResults, [{ id: 'other' }])
          store.refreshState()
          portalDialogService.openDialog.mockReturnValue(of({ button: 'primary', result: null }) as never)
          effects.deleteButtonClicked$.pipe(take(1)).subscribe({
            next: () => fail(new Error('Expected error')),
            error: (e: unknown) => {
              expect(String(e)).toContain('Item to delete not found!')
              done()
            }
          })
          actions$.next({{resourcePropertyName}}SearchActions.delete{{resourceClassName}}ButtonClicked({ id: 'missing' }))
        }))
      })
    `;

export class SearchEffectsSpecStep
  implements GeneratorStep<DeleteGeneratorSchema>
{
  process(tree: Tree, options: DeleteGeneratorSchema): void {
    const context = getContext(tree, options);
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

function getContext(
  tree: Tree,
  options: DeleteGeneratorSchema
): SearchEffectsSpecContext {
  const featureFileName = names(options.featureName).fileName;
  const resourceFileName = names(options.resource).fileName;
  const searchPath = `src/app/${featureFileName}/pages/${resourceFileName}-search/${resourceFileName}-search`;
  return {
    mockApi: detectMockApi(tree),
    featureName: options.featureName,
    resource: options.resource,
    resourceClassName: names(options.resource).className,
    resourcePropertyName: names(options.resource).propertyName,
    resourceConstantName: names(options.resource).constantName,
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
    safeReplace('Add PortalDialogService provider', filePath, ['providers: ['], [`providers: [\n        { provide: PortalDialogService, useValue: { openDialog: ${context.mockApi}.fn() } },`], tree);
  }
}

function renderSpecs(context: SearchEffectsSpecContext): string {
  return fillPlaceholders(deleteSpecs, context);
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
