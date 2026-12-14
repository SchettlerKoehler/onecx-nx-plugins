import { readFileSync } from 'fs';
import { join } from 'path';
import { runInNewContext } from 'vm';
import { ModuleKind, ScriptTarget, transpileModule } from 'typescript';

describe('polyfills template', () => {
  const template = readFileSync(
    join(__dirname, '../files/src/polyfills.ts.template'),
    'utf8'
  );
  const compiled = transpileModule(template, {
    compilerOptions: { module: ModuleKind.CommonJS, target: ScriptTarget.ES2020 },
  }).outputText;

  it.each([
    'createOnecxElement',
    'createElementFromSharedStylesHost',
    'createElementFromPrimeNg',
  ] as const)('delegates %s to native element creation without the context', (hook) => {
    const element = {};
    const createElement = jest.fn().mockReturnValue(element);
    const doc: Record<string, (...args: unknown[]) => unknown> = {
      createElement,
    };
    const options = { is: 'custom-element' };

    runInNewContext(compiled, { document: doc, exports: {}, require: jest.fn() });
    const result = doc[hook]({ source: 'remote' }, 'div', options);

    expect(result).toBe(element);
    expect(createElement).toHaveBeenCalledWith('div', options);
    expect(createElement.mock.contexts[0]).toBe(doc);
  });

  it('preserves hooks already provided by the host', () => {
    const existing = jest.fn();
    const doc = { createOnecxElement: existing, createElement: jest.fn() };

    runInNewContext(compiled, { document: doc, exports: {}, require: jest.fn() });

    expect(doc.createOnecxElement).toBe(existing);
  });

  it('can run when no document is available', () => {
    expect(() =>
      runInNewContext(compiled, { exports: {}, require: jest.fn() })
    ).not.toThrow();
  });
});