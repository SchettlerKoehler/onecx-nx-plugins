import { Tree, names } from '@nx/devkit';

import { safeReplace } from '@onecx/generator-utils';
import { GeneratorStep } from '../../shared/generator.utils';
import { SearchGeneratorSchema } from '../../search/schema';
import {
  isAlreadyGenerated,
  searchPageFile,
} from '../../shared/already-generated';

interface NavigationContext {
  filePath: string;
  navigationPath: string;
  resourceClassName: string;
  resourcePropertyName: string;
  resourceFileName: string;
}

const navigationHelper = `
export function navigateToDetails(actions$: Actions, store: Store, router: Router) {
  return actions$.pipe(
    ofType({{resourcePropertyName}}SearchActions.detailsButtonClicked),
    concatLatestFrom(() => store.select(selectUrl)),
    tap(([action, currentUrl]) => {
      const urlTree = router.parseUrl(currentUrl as string);
      urlTree.queryParams = {};
      urlTree.fragment = null;
      router.navigate([urlTree.toString(), 'details', action.id]);
    })
  );
}
`;

const inlineNavigation = `navigateToOrderDetailsPage$ = createEffect(
          () => {
            return this.actions$.pipe(
              ofType({{resourcePropertyName}}SearchActions.detailsButtonClicked),
              concatLatestFrom(() => this.store.select(selectUrl)),
              tap(([action, currentUrl]) => {
                const urlTree = this.router.parseUrl(currentUrl as string);
                urlTree.queryParams = {};
                urlTree.fragment = null;
                this.router.navigate([urlTree.toString(), 'details', action.id]);
            })
          )},
          { dispatch: false }
        );

        searchByUrl$`;

export class SearchEffectsStep implements GeneratorStep<SearchGeneratorSchema> {
  isApplied(tree: Tree, options: SearchGeneratorSchema): boolean {
    return isAlreadyGenerated(
      tree,
      searchPageFile(options, 'effects.ts'),
      'navigateToOrderDetailsPage$'
    );
  }

  process(tree: Tree, options: SearchGeneratorSchema): void {
    const context = getNavigationContext(options);
    if (tree.exists(context.navigationPath)) {
      addNavigationHelper(tree, context);
      addNavigationEffect(tree, context);
      return;
    }

    addInlineNavigation(tree, context);
  }

  getTitle(): string {
    return 'Adapting Search Effects';
  }
}

function getNavigationContext(
  options: SearchGeneratorSchema
): NavigationContext {
  const featureFileName = names(options.featureName).fileName;
  const resourceFileName = names(options.resource).fileName;
  return {
    filePath: `src/app/${featureFileName}/pages/${resourceFileName}-search/${resourceFileName}-search.effects.ts`,
    navigationPath: `src/app/${featureFileName}/pages/${resourceFileName}-search/${resourceFileName}-search.navigation.ts`,
    resourceClassName: names(options.resource).className,
    resourcePropertyName: names(options.resource).propertyName,
    resourceFileName,
  };
}

function addNavigationHelper(tree: Tree, context: NavigationContext): void {
  safeReplace(
    `Add details navigation to ${context.resourceClassName} search`,
    context.navigationPath,
    [/^/, /$/],
    [
      `import { selectUrl } from 'src/app/shared/selectors/router.selectors';\n`,
      renderNavigation(navigationHelper, context),
    ],
    tree
  );
}

function addNavigationEffect(tree: Tree, context: NavigationContext): void {
  safeReplace(
    `Add details navigation effect to ${context.resourceClassName}SearchEffects`,
    context.filePath,
    [/^/, 'searchByUrl$'],
    [
      `import { navigateToDetails } from './${context.resourceFileName}-search.navigation';\n`,
      `navigateToOrderDetailsPage$ = createEffect(
            () => navigateToDetails(this.actions$, this.store, this.router),
            { dispatch: false }
          );
          searchByUrl$`,
    ],
    tree
  );
}

function addInlineNavigation(tree: Tree, context: NavigationContext): void {
  safeReplace(
    `Add details navigation effect to ${context.resourceClassName}SearchEffects`,
    context.filePath,
    [/^/, 'searchByUrl$'],
    [
      `import { selectUrl } from 'src/app/shared/selectors/router.selectors';\n`,
      renderNavigation(inlineNavigation, context),
    ],
    tree
  );
}

function renderNavigation(
  template: string,
  context: NavigationContext
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_match, key: string) => {
    return context[key as keyof NavigationContext] ?? '';
  });
}
