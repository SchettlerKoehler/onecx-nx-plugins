import { readJson, writeJson } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';

import { addSecurityOverrides } from './react/utils/security-overrides.utils';

function overridesOf(devDependencies: Record<string, string>) {
  const tree = createTreeWithEmptyWorkspace();
  writeJson(tree, 'package.json', { devDependencies });

  addSecurityOverrides(tree, '24.2.1');

  return readJson(tree, 'package.json').overrides;
}

describe('security overrides of a react app', () => {
  it('given the pinned matcher of Nx, when overridden, then the patched release is used', () => {
    const overrides = overridesOf({});

    expect(overrides['@isaacs/nonrecursive-glob-match']).toBe('^1.1.11');
  });

  it('given the OpenAPI generator as dependency, when overridden, then only its glob is raised', () => {
    const overrides = overridesOf({
      '@openapitools/openapi-generator-cli': '^2.16.3',
    });

    expect(overrides['@openapitools/openapi-generator-cli']).toEqual({
      glob: '^15.0.14',
    });
  });

  it('given a newer axios in the app, when overridden, then the override follows it', () => {
    const overrides = overridesOf({ axios: '^1.99.0' });

    expect(overrides.axios).toBe('^1.99.0');
  });
});
