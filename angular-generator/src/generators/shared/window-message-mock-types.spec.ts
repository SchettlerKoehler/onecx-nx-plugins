import { joinPathFragments } from '@nx/devkit';
import { createTree } from '@nx/devkit/testing';
import * as ts from 'typescript';
import { generateWindowMessageMock } from './window-message-mock';
import { readTreeFile } from './window-message-mock-test-helpers';

describe('generated window event mock types', () => {
  it('generates a type-checking helper', () => {
    const tree = createTree();
    generateWindowMessageMock(tree);
    const source = readTreeFile(tree, 'src/app/testing/window-message.mock.ts');
    const path = joinPathFragments(
      process.cwd(),
      'window-message.generated.ts'
    );
    const options: ts.CompilerOptions = {
      noEmit: true,
      strict: true,
      skipLibCheck: true,
      types: [],
      lib: ['lib.es2021.d.ts', 'lib.dom.d.ts'],
    };
    const host = ts.createCompilerHost(options);
    const hostReadFile = host.readFile.bind(host);
    const fileExists = host.fileExists.bind(host);
    host.readFile = (file) => (file === path ? source : hostReadFile(file));
    host.fileExists = (file) => file === path || fileExists(file);
    const program = ts.createProgram([path], options, host);
    expect(
      ts
        .getPreEmitDiagnostics(program)
        .map((diagnostic) =>
          ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n')
        )
    ).toEqual([]);
  });
});
