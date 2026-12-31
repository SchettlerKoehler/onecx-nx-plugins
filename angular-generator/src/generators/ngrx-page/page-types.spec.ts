/** @jest-environment node */
import { generateFiles, joinPathFragments } from '@nx/devkit';
import { createTree } from '@nx/devkit/testing';
import * as ts from 'typescript';

const page = 'src/app/books/pages/overview/overview';
const root = joinPathFragments(process.cwd(), '.page-types-test');

function generatePageFiles() {
  const tree = createTree();
  generateFiles(tree, joinPathFragments(__dirname, 'files/ngrx'), '.', {
    featureFileName: 'books',
    featurePropertyName: 'books',
    featureConstantName: 'BOOKS',
    pageFileName: 'overview',
    pageClassName: 'Overview',
    pagePropertyName: 'overview',
    pageConstantName: 'OVERVIEW',
    pageTitle: 'Overview',
    mockApi: 'vi',
  });
  const files = new Map<string, string>();
  for (const suffix of ['state', 'viewmodel', 'reducers', 'selectors']) {
    const path = `${page}.${suffix}.ts`;
    const content = tree.read(path, 'utf8');
    if (content === null) throw new Error(`Missing generated file: ${path}`);
    files.set(
      joinPathFragments(root, path),
      content
        .replace(
          'export const initialState = {',
          'export const initialState = { count: 0,'
        )
        .replace('() => ({})', '() => ({ count: 0 })')
    );
  }
  return files;
}

function addTypecheckFixtures(files: Map<string, string>) {
  files.set(
    joinPathFragments(root, 'src/app/books/books.reducers.ts'),
    'export const booksFeature = { selectOverview: () => ({}) };'
  );
  files.set(
    joinPathFragments(root, 'src/types.d.ts'),
    `declare module '@ngrx/store' {
      export function createReducer<T>(initial: T): T;
      export function createSelector<T>(factory: () => T): (state: object) => T;
    }
    declare module '@onecx/ngrx-accelerator' {
      export function createChildSelectors(selector: unknown, initial: unknown): object;
    }`
  );
  const fixture = joinPathFragments(root, `${page}.typecheck.ts`);
  files.set(
    fixture,
    `import type { OverviewState } from './overview.state';
    import type { OverviewViewModel } from './overview.viewmodel';
    type Assert<T extends true> = T;
    type StateCountIsNumber = Assert<OverviewState['count'] extends number ? true : false>;
    type ViewModelCountIsNumber = Assert<OverviewViewModel['count'] extends number ? true : false>;
    const state: OverviewState = { count: 1 };
    const viewModel: OverviewViewModel = { count: state.count };
    export { viewModel, StateCountIsNumber, ViewModelCountIsNumber };`
  );
}

function typecheck(files: Map<string, string>) {
  const options: ts.CompilerOptions = {
    noEmit: true,
    strict: true,
    skipLibCheck: true,
    types: [],
    moduleResolution: ts.ModuleResolutionKind.Node10,
  };
  const host = ts.createCompilerHost(options);
  const readFile = host.readFile.bind(host);
  const fileExists = host.fileExists.bind(host);
  const directoryExists = host.directoryExists?.bind(host);
  host.readFile = (file) => files.get(file) ?? readFile(file);
  host.fileExists = (file) => files.has(file) || fileExists(file);
  host.directoryExists = (directory) =>
    directory.startsWith(root) || (directoryExists?.(directory) ?? false);
  const program = ts.createProgram([...files.keys()], options, host);
  return ts
    .getPreEmitDiagnostics(program)
    .map((diagnostic) =>
      ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n')
    );
}

it('derives page state and viewmodel types from their generated values', () => {
  const files = generatePageFiles();
  addTypecheckFixtures(files);
  expect(typecheck(files)).toEqual([]);
});
