import { readFileSync } from 'fs';
import {
  encodeSpec,
  familyOf,
  readNewAppSpec,
  readSpecFile,
  schemaPath,
} from './index';
import { workspace } from './spec.test-utils';

describe('the schema of a family', () => {
  it.each(['angular', 'react'] as const)(
    'given %s, then it is found next to the reader',
    (family) => {
      expect(
        JSON.parse(readFileSync(schemaPath(family), 'utf8')).title
      ).toMatch(/spec file/);
    }
  );

  it('given a flavor, then its family is told', () => {
    expect(familyOf('standalone-ngrx')).toBe('angular');
    expect(familyOf('vue')).toBeUndefined();
  });
});

describe('a spec handed to a preset', () => {
  const content =
    'version: 1\napp: {flavor: ngrx, directory: ., ci: gitlab}\nfeatures: [{name: a}]';

  it('given the encoded file, then the preset gets its app options and features', () => {
    const spec = readNewAppSpec(encodeSpec(content));

    expect(encodeSpec(content)).toMatch(/^[\w-]+$/);
    expect(spec.appOptions).toEqual({ ci: 'gitlab' });
    expect(spec.featuresFor(workspace({})).map((f) => f.name)).toEqual(['a']);
  });
});

describe('reading a spec file', () => {
  it('given a missing file, then the error names it', () => {
    expect(() => readSpecFile('/no/onecx.yaml')).toThrow(
      'Cannot read the spec file /no/onecx.yaml'
    );
  });

  it('given a file, then its text is returned', () => {
    expect(readSpecFile(__filename)).toContain('reading a spec file');
  });
});
