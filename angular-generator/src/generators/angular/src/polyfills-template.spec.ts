import { readFileSync } from 'fs';
import { join } from 'path';

describe('polyfills template', () => {
  const template = readFileSync(
    join(__dirname, '../files/src/polyfills.ts.template'),
    'utf8'
  );

  it.each([
    'createOnecxElement',
    'createElementFromSharedStylesHost',
    'createElementFromPrimeNg',
  ])('defines the remote hook %s via defineHook', (hook) => {
    expect(template).toContain(`defineHook('${hook}')`);
  });

  it('drops the leading context argument before delegating to the native createElement', () => {
    expect(template).toContain('args.slice(1)');
    expect(template).toContain('nativeCreateElement(args[0], ...args.slice(1))');
    expect(template).not.toContain('nativeCreateElement(...args)');
  });

  it('documents the context-first hook signature', () => {
    expect(template).toContain('(context, tagName, options)');
  });
});