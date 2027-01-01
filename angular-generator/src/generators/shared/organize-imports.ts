import { Tree } from '@nx/devkit';
import * as ts from 'typescript';

const writtenByApp = new WeakMap<Tree, Map<string, string>>();

/**
 * Leaves the files written so far as they are until they change again. The
 * preset calls it between the app and its pages, so that only the files a page
 * touches are organized, as when the page is added to the app later.
 */
export function keepImportsOfWrittenFiles(tree: Tree): void {
  writtenByApp.set(
    tree,
    new Map(
      tree
        .listChanges()
        .filter((c) => c.type !== 'DELETE')
        .map((c) => [c.path, tree.read(c.path, 'utf8') as string])
    )
  );
}

/**
 * Removes unused imports and sorts the rest in every TypeScript file the
 * generator changed. Works on the virtual tree, so nothing is downloaded.
 */
export function organizeChangedImports(tree: Tree): void {
  const changed = tree
    .listChanges()
    .filter((c) => c.type !== 'DELETE' && c.path.endsWith('.ts'));
  for (const { path } of changed) {
    const content = tree.read(path, 'utf8') as string;
    if (content === writtenByApp.get(tree)?.get(path)) continue;
    const organized = organizeImports(path, content);
    if (organized !== content) tree.write(path, organized);
  }
}

/** Unused imports are a per-file question, so other modules are not resolved. */
function organizeImports(fileName: string, content: string): string {
  const snapshot = ts.ScriptSnapshot.fromString(content);
  const service = ts.createLanguageService({
    getScriptFileNames: () => [fileName],
    getScriptVersion: () => '0',
    getScriptSnapshot: () => snapshot,
    getCurrentDirectory: () => '',
    getCompilationSettings: () => ({
      noLib: true,
      noResolve: true,
      experimentalDecorators: true,
      target: ts.ScriptTarget.Latest,
    }),
    getDefaultLibFileName: ts.getDefaultLibFilePath,
    fileExists: (name) => name === fileName,
    // Required by the host type; the content comes from the snapshot.
    readFile: ts.sys.readFile,
  });
  const [changes] = service.organizeImports(
    { type: 'file', fileName },
    // Without settings, merged imports lose the space after each comma.
    ts.getDefaultFormatCodeSettings('\n'),
    { quotePreference: 'single' }
  );
  service.dispose();
  return applyChanges(content, changes?.textChanges ?? []);
}

function applyChanges(
  content: string,
  changes: readonly ts.TextChange[]
): string {
  return [...changes]
    .sort((a, b) => b.span.start - a.span.start)
    .reduce(
      (text, { span, newText }) =>
        text.slice(0, span.start) +
        newText +
        text.slice(span.start + span.length),
      content
    );
}
