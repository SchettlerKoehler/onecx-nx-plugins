import { Tree } from '@nx/devkit';
import * as ts from 'typescript';

/**
 * Removes unused imports and sorts the rest in every TypeScript file the
 * generator changed. Works on the virtual tree, so nothing is downloaded.
 */
export function organizeChangedImports(tree: Tree): void {
  const changed = tree
    .listChanges()
    .filter((c) => c.type !== 'DELETE' && c.path.endsWith('.ts'));
  for (const { path } of changed) {
    const content = tree.read(path, 'utf8') ?? '';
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
    getScriptSnapshot: (name) => (name === fileName ? snapshot : undefined),
    getCurrentDirectory: () => '',
    getCompilationSettings: () => ({
      noLib: true,
      noResolve: true,
      experimentalDecorators: true,
      target: ts.ScriptTarget.Latest,
    }),
    getDefaultLibFileName: ts.getDefaultLibFilePath,
    fileExists: (name) => name === fileName,
    readFile: (name) => (name === fileName ? content : undefined),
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
