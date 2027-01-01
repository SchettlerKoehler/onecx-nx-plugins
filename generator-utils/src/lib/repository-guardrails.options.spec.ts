import { readJson, Tree, updateJson } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import { createHash } from 'crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { configurePreCommit } from './repository-guardrails';

const hook = '#!/bin/sh\n# OneCX pre-commit entrypoint fixture\n';
const provenance = {
  commit: 'f'.repeat(40),
  sha256: createHash('sha256').update(hook).digest('hex'),
};
const none = { qualityChecks: false, secrets: false };
const secretsOnly = { qualityChecks: false, secrets: true };

let templates: string;
let tree: Tree;

beforeAll(() => {
  templates = mkdtempSync(join(tmpdir(), 'onecx-templates-'));
  writeFileSync(join(templates, 'pre-commit'), hook);
  writeFileSync(
    join(templates, 'provenance.json'),
    JSON.stringify(provenance)
  );
});
afterAll(() => rmSync(templates, { recursive: true, force: true }));
beforeEach(() => {
  tree = createTreeWithEmptyWorkspace();
});

describe('given every check disabled', () => {
  it('when there is a managed hook, then it is removed', () => {
    configurePreCommit(tree, templates);

    configurePreCommit(tree, templates, none);

    expect(tree.exists('.husky/pre-commit')).toBe(false);
  });

  it('when there is no hook, then none is created', () => {
    configurePreCommit(tree, templates, none);

    expect(tree.exists('.husky/pre-commit')).toBe(false);
  });
});

describe('given secret scanning', () => {
  it('when installed alone into a package without scripts, then the hook runs only the scan', () => {
    updateJson(tree, 'package.json', ({ scripts, ...pkg }) => pkg);

    configurePreCommit(tree, templates, secretsOnly);

    expect(tree.read('.husky/pre-commit', 'utf8')).toContain(
      'exec npm run secrets:check'
    );
    expect(readJson(tree, 'package.json').scripts).toEqual({
      'secrets:check': 'node scripts/check-secrets.cjs',
      prepare: 'husky',
    });
  });

  it('when installed next to the quality checks, then the hook adds the scan to the lint scripts', () => {
    configurePreCommit(tree, templates, {
      qualityChecks: true,
      secrets: true,
    });

    const written = tree.read('.husky/pre-commit', 'utf8');
    expect(written).toContain('EXTRA_LINT_SCRIPTS');
    expect(written).toContain('exec sh scripts/pre-commit-qa');
  });

  it('when another secrets:check script exists, then it is refused', () => {
    updateJson(tree, 'package.json', (pkg) => ({
      ...pkg,
      scripts: { 'secrets:check': 'gitleaks' },
    }));

    expect(() => configurePreCommit(tree, templates, secretsOnly)).toThrow(
      'Existing secrets:check script differs'
    );
  });
});
