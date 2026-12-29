import { Tree, joinPathFragments, names } from '@nx/devkit';

import { GeneratorStep } from '../../shared/generator.utils';
import { safeReplace } from '@onecx/generator-utils';
import { SearchGeneratorSchema } from '../schema';

/** The localStorageSync entry for the search state of one feature. */
function syncedSearchKey(propertyName: string): string {
  return `{
        ${propertyName}: [
          {
            search: [
              'chartVisible',
              'resultComponentState',
              'searchHeaderComponentState',
              'diagramComponentState',
            ],
          },
        ],
      },`;
}

const IMPORTS_AND_REDUCERS = [
  "import { ActionReducerMap, MetaReducer } from '@ngrx/store'",
  "import { oneCxReducer } from '@onecx/ngrx-integration-interface'",
  'export const metaReducers: MetaReducer<State>[] = isDevMode() ? [] : []',
];

const STORE_IMPORTS = `import { ActionReducer, ActionReducerMap, MetaReducer } from '@ngrx/store';
       import { localStorageSync } from 'ngrx-store-localstorage';`;

const ONECX_IMPORTS = `import { lazyLoadingMergeReducer, } from '@onecx/ngrx-accelerator';
       import { oneCxReducer } from "@onecx/ngrx-integration-interface"`;

function localStorageSyncCode(propertyName: string): string {
  return `export function localStorageSyncReducer(reducer: ActionReducer<State>): ActionReducer<State> {
  return localStorageSync({
    keys: [
      ${syncedSearchKey(propertyName)}
    ],
    mergeReducer: lazyLoadingMergeReducer,
    rehydrate: true,
    storageKeySerializer: (key) => \`${propertyName}.\${key}\`,
  })(reducer);
}
   
export const metaReducers: MetaReducer<State>[] = isDevMode()
  ? [localStorageSyncReducer]
  : [localStorageSyncReducer]`;
}

/** The first search of the app sets up the localStorage meta reducer. */
function addLocalStorageSync(
  tree: Tree,
  reducerFilePath: string,
  propertyName: string
): void {
  safeReplace(
    `Update AppReducer to include localStorageSyncReducer in metaReducers, implement state synchronization with localStorage, and extend import statements to include necessary dependencies`,
    reducerFilePath,
    IMPORTS_AND_REDUCERS,
    [STORE_IMPORTS, ONECX_IMPORTS, localStorageSyncCode(propertyName)],
    tree
  );
}

export class AppReducerStep implements GeneratorStep<SearchGeneratorSchema> {
  process(tree: Tree, _options: SearchGeneratorSchema) {
    const reducerFilePath = joinPathFragments('src/app/app.reducers.ts');
    const propertyName = names(_options.featureName).propertyName;
    const content = tree.read(reducerFilePath, 'utf8');
    // The first search added the reducer; later features only add their keys.
    if (content?.includes('localStorageSyncReducer')) {
      safeReplace(
        `Sync the search state of ${propertyName} with localStorage`,
        reducerFilePath,
        /keys:\s*\[/,
        `keys: [\n      ${syncedSearchKey(propertyName)}`,
        tree
      );
      return;
    }
    addLocalStorageSync(tree, reducerFilePath, propertyName);
  }

  getTitle(): string {
    return 'Adapting App Reducer';
  }
}
