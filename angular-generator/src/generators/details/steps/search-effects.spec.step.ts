import { Tree, names } from '@nx/devkit';

import { GeneratorStep } from '../../shared/generator.utils';
import { safeReplace } from '@onecx/generator-utils';
import { SearchGeneratorSchema } from '../../search/schema';
import { writeSearchEffectSuites } from '../../shared/search-effects-spec';
import { ensureSpecImport } from '../../shared/spec-import';
import { fillPlaceholders } from '../../shared/fill-placeholders';
import {
  isAlreadyGenerated,
  searchPageFile,
} from '../../shared/already-generated';
import { detectMockApi } from '../../shared/test-runner';

const navigationSpecs = `
      describe('navigateToOrderDetailsPage$', () => {

        it('given a result id, when details are clicked, then the details page is opened', () => new Promise<void>((done) => {
          const testId = 'test-123';
          const navigateSpy = {{mockApi}}.spyOn(router, 'navigate');

          effects.navigateToOrderDetailsPage$.pipe(take(1)).subscribe(() => {
            expect(navigateSpy).toHaveBeenCalledWith(['/search', 'details', testId]);
            done();
          });

          actions$.next({{resourcePropertyName}}SearchActions.detailsButtonClicked({ id: testId }));
        }));

        it('given a URL with query and fragment, when details are opened, then both are cleared', () => new Promise<void>((done) => {
          const testId = 'test-456';
          const mockUrlTree = router.parseUrl('/search');
          mockUrlTree.queryParams = { a: 1 };
          mockUrlTree.fragment = 'frag';
          {{mockApi}}.mocked(router.parseUrl).mockReturnValue(mockUrlTree);

          const emissions: Array<{ queryParams: unknown, fragment: unknown }> = [];
          emissions.push({ queryParams: { ...mockUrlTree.queryParams }, fragment: mockUrlTree.fragment });

          effects.navigateToOrderDetailsPage$.pipe(take(1)).subscribe(() => {
            emissions.push({ queryParams: { ...mockUrlTree.queryParams }, fragment: mockUrlTree.fragment });

            expect(emissions).toEqual([
              { queryParams: { a: 1 }, fragment: 'frag' },
              { queryParams: {}, fragment: null }
            ]);
            done();
          });

          actions$.next({{resourcePropertyName}}SearchActions.detailsButtonClicked({ id: testId }));
        }));

        it('given the search effects, when they are registered, then opening details dispatches no action', () => {
          expect(getEffectsMetadata(effects).navigateToOrderDetailsPage$).toMatchObject({ dispatch: false });
        });
      });
    `;

export class SearchEffectsSpecStep
  implements GeneratorStep<SearchGeneratorSchema>
{
  isApplied(tree: Tree, options: SearchGeneratorSchema): boolean {
    // Split suites are never overwritten, so only the single spec can repeat.
    return isAlreadyGenerated(
      tree,
      searchPageFile(options, 'effects.spec.ts'),
      "describe('navigateToOrderDetailsPage$'"
    );
  }

  process(tree: Tree, options: SearchGeneratorSchema): void {
    const featureFileName = names(options.featureName).fileName;
    const resourceFileName = names(options.resource).fileName;
    const propertyName = names(options.resource).propertyName;
    const filePath = `src/app/${featureFileName}/pages/${resourceFileName}-search/${resourceFileName}-search.effects.spec.ts`;

    const specToAppend = fillPlaceholders(navigationSpecs, {
      mockApi: detectMockApi(tree),
      resourcePropertyName: propertyName,
    });

    if (tree.exists(`src/app/${featureFileName}/pages/${resourceFileName}-search/${resourceFileName}-search.effects-test-setup.ts`)) {
      writeSearchEffectSuites(tree, {
        ...options,
        source: specToAppend,
        extraImports: "import { getEffectsMetadata } from '@ngrx/effects';",
      });
      return;
    }

    ensureSpecImport(tree, filePath, {
      symbol: 'getEffectsMetadata',
      module: '@ngrx/effects',
    });

    // Escape $ characters to prevent unintended template literal interpolation during string replacement
    // Variable names like 'actions$', 'effects.navigateToOrderDetailsPage$' need escaping to remain literal
    // Template variables like ${className} are intentionally left unescaped for proper interpolation
    const specToAppendEscaped = specToAppend.replace(/\$/g, '$$$$');

    safeReplace(
      `Add details effect tests to search effects spec file. Look for the marker comment '// <<SPEC-EXTENSIONS-MARKER-!!!-DO-NOT-REMOVE-!!!>>' in ${filePath} and insert the test code above it.`,
      filePath,
      ['// <<SPEC-EXTENSIONS-MARKER-!!!-DO-NOT-REMOVE-!!!>>'],
      [
        specToAppendEscaped +
          '\n  // <<SPEC-EXTENSIONS-MARKER-!!!-DO-NOT-REMOVE-!!!>>',
      ],
      tree
    );
  }

  getTitle(): string {
    return 'Adapting Search Effects Spec (details)';
  }
}
