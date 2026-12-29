import { parseCiProvider } from './ci-provider';

describe('parseCiProvider', () => {
  it('given no value, when parsed, then the provider is none', () => {
    const provider = parseCiProvider(undefined);

    expect(provider).toBe('none');
  });

  it.each(['none', 'github', 'gitlab'])(
    'given %s, when parsed, then it is the provider',
    (value) => {
      const provider = parseCiProvider(value);

      expect(provider).toBe(value);
    }
  );

  it.each(['jenkins', 'GitHub', ''])(
    'given the unknown value "%s", when parsed, then the error names the choices',
    (value) => {
      const parse = () => parseCiProvider(value);

      expect(parse).toThrow(
        `Invalid value "${value}" for ci. Use one of: none, github, gitlab.`
      );
    }
  );
});
