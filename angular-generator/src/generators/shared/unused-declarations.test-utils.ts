import { Tree, visitNotIgnoredFiles } from '@nx/devkit';
import * as ts from 'typescript';

/** TypeScript codes for unused imports, variables and types. */
const UNUSED_CODES = [6133, 6192, 6196, 6198, 6199];

function unusedIn(path: string, content: string): string[] {
  const options = { noUnusedLocals: true, noResolve: true, noLib: true };
  const file = ts.createSourceFile(path, content, ts.ScriptTarget.Latest, true);
  const host = ts.createCompilerHost(options);
  host.getSourceFile = (name) => (name === path ? file : undefined);
  const program = ts.createProgram([path], options, host);
  return program
    .getSemanticDiagnostics(file)
    .filter((diagnostic) => UNUSED_CODES.includes(diagnostic.code))
    .map(
      (diagnostic) =>
        `${path}: ${ts.flattenDiagnosticMessageText(
          diagnostic.messageText,
          ' '
        )}`
    );
}

/** Unused declarations of the generated specs, as the app's lint sees them. */
export function unusedSpecDeclarations(tree: Tree): string[] {
  const found: string[] = [];
  visitNotIgnoredFiles(tree, 'src', (path) => {
    if (path.endsWith('.spec.ts')) {
      found.push(...unusedIn(path, tree.read(path, 'utf8') ?? ''));
    }
  });
  return found;
}
