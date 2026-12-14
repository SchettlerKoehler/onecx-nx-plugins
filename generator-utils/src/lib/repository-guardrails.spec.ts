import { readJson, Tree, updateJson } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import { execFileSync, spawnSync } from 'child_process';
import { createHash } from 'crypto';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'fs';
import { tmpdir } from 'os';
import { dirname, join, resolve } from 'path';
import {
  configurePreCommit,
  configureQualityChecks,
} from './repository-guardrails';

// The Angular generator resolves `files-upstream` from its own source directory, so
// the generator specs need something there. This is the packaged location the
// snapshot-template CI job fills with the real hook.
const upstreamTemplates = resolve(
  __dirname,
  '../../../angular-generator/src/generators/pre-commit-validation/files-upstream'
);

// The React generator resolves the same directory inside its own source tree.
const reactUpstreamTemplates = resolve(
  __dirname,
  '../../../react-generator/src/generators/pre-commit-validation/files-upstream'
);

// Must be captured before the placeholder fallback below runs, which would
// otherwise make the directory look populated whether or not the real hook is there.
const hasRealSnapshot = existsSync(join(upstreamTemplates, 'pre-commit'));
// Only the snapshot-template CI job downloads the upstream hook. When it has
// run, the real snapshot is installed and gated as a real commit hook would be.
const describeRealSnapshot = hasRealSnapshot ? describe : describe.skip;

// A template directory with the shape `configurePreCommit` expects: the hook plus
// a provenance file whose checksum and upstream commit match.
function writeTemplate(directory: string, template: string, commit: string) {
  writeFileSync(join(directory, 'pre-commit'), template, { mode: 0o755 });
  writeFileSync(
    join(directory, 'provenance.json'),
    `${JSON.stringify({
      repository: 'onecx/onecx-ai-workflows',
      commit,
      path: 'templates/pre-commit/npm/.husky/pre-commit',
      sha256: createHash('sha256').update(template).digest('hex'),
    })}\n`
  );
}

// Synthesised stand-in for the downloaded upstream snapshot, used by the tests that
// only care about the wiring. They, and the generator specs, must not depend on
// `npm run prepare:templates`; the real hook is exercised by the dedicated
// snapshot-template CI job, which is the only place the download runs.
const hook = '#!/bin/sh\n# OneCX pre-commit entrypoint fixture\n';
const templates = mkdtempSync(join(tmpdir(), 'onecx-templates-'));
writeTemplate(templates, hook, 'f'.repeat(40));

// Both generator packages resolve the snapshot relative to their own source tree,
// with no injection point, so stage the fixture there unless a real snapshot is
// present. The files are Git-ignored and the snapshot-template CI job overwrites
// them with the downloaded hook.
for (const directory of [upstreamTemplates, reactUpstreamTemplates]) {
  if (!existsSync(join(directory, 'pre-commit'))) {
    mkdirSync(directory, { recursive: true });
    writeTemplate(directory, hook, 'f'.repeat(40));
  }
}

function writeTree(directory: string, tree: Tree) {
  for (const change of tree.listChanges()) {
    if (change.type === 'DELETE') {
      rmSync(join(directory, change.path));
    } else {
      const file = join(directory, change.path);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, change.content, change.options);
    }
  }
}

describe('repository guardrails', () => {
  let directory: string;
  let tree: Tree;

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'onecx-guardrails-'));
    tree = createTreeWithEmptyWorkspace();
  });

  afterEach(() => {
    rmSync(directory, { recursive: true, force: true });
  });

  it.each(['angular', 'react'] as const)(
    'configures working quality entrypoints for %s without losing existing scripts',
    (framework) => {
      updateJson(tree, 'package.json', (pkg) => ({
        ...pkg,
        scripts: {
          lint: 'nx lint',
          prepare: 'node setup.cjs',
          custom: 'echo keep',
        },
      }));
      configureQualityChecks(tree, framework);
      configurePreCommit(tree, templates);
      configurePreCommit(tree, templates);

      const { scripts } = readJson(tree, 'package.json');
      expect(scripts).toMatchObject({
        lint: 'npm run lint:eslint && npm run lint:styles',
        'lint:styles': 'stylelint "src/**/*.{css,scss}"',
        prettier: 'prettier --check .',
        'test:ci': 'nx test --watch=false --coverage',
        custom: 'echo keep',
        prepare: 'node setup.cjs && husky',
      });
      expect(tree.read('scripts/pre-commit-qa')).toEqual(
        readFileSync(join(templates, 'pre-commit'))
      );
      expect(tree.read('scripts/pre-commit-qa.provenance.json', 'utf8')).toBe(
        readFileSync(join(templates, 'provenance.json'), 'utf8')
      );
      expect(
        tree.listChanges().find((change) => change.path === '.husky/pre-commit')
          ?.options?.mode
      ).toBe(0o755);
    }
  );

  it('refuses to overwrite a custom hook or lint script', () => {
    tree.write('.husky/pre-commit', 'echo custom');
    expect(() => configurePreCommit(tree, templates)).toThrow(
      'not managed by OneCX'
    );
    expect(tree.read('.husky/pre-commit', 'utf8')).toBe('echo custom');
    configurePreCommit(tree, templates, {
      qualityChecks: false,
      secrets: false,
    });
    expect(tree.read('.husky/pre-commit', 'utf8')).toBe('echo custom');
    updateJson(tree, 'package.json', (pkg) => ({
      ...pkg,
      scripts: { lint: 'custom-linter' },
    }));
    expect(() => configureQualityChecks(tree, 'react')).toThrow(
      'Existing lint script'
    );
  });

  it('rejects a damaged snapshot instead of installing an unchecked hook', () => {
    writeFileSync(join(directory, 'pre-commit'), '#!/bin/sh\nexit 0\n');
    writeFileSync(
      join(directory, 'provenance.json'),
      JSON.stringify({ sha256: 'wrong' })
    );
    expect(() => configurePreCommit(tree, directory)).toThrow(
      'checksum does not match'
    );
  });

  it('rejects an unversioned placeholder even when its checksum matches', () => {
    const hook = '#!/bin/sh\nexit 0\n';
    writeFileSync(join(directory, 'pre-commit'), hook);
    writeFileSync(
      join(directory, 'provenance.json'),
      JSON.stringify({
        commit: 'local-synthesized',
        sha256: createHash('sha256').update(hook).digest('hex'),
      })
    );
    expect(() => configurePreCommit(tree, directory)).toThrow(
      'must identify a valid upstream commit'
    );
    expect(tree.exists('scripts/pre-commit-qa')).toBe(false);
  });

  it('retains existing Stylelint configuration', () => {
    tree.write('stylelint.config.cjs', 'module.exports = { rules: {} };');
    configureQualityChecks(tree, 'react');
    expect(tree.exists('.stylelintrc.json')).toBe(false);
    expect(tree.read('stylelint.config.cjs', 'utf8')).toBe(
      'module.exports = { rules: {} };'
    );
  });

  // The lint/prettier-always, CI-gated-heavy-checks behaviour lives in the
  // downloaded hook itself, not in the synthesised placeholder, so this can
  // only run where the snapshot-template CI job has installed the real one.
  (hasRealSnapshot ? it : it.skip)(
    'runs fast checks normally, gates heavy checks, and blocks an actual commit on failure',
    () => {
      configurePreCommit(tree, upstreamTemplates);
      const names = [
        'lint',
        'prettier',
        'build',
        'test:ci',
        'sonar',
        'test:arch',
        'test:a11y',
        'extra',
      ];
      updateJson(tree, 'package.json', (pkg) => {
        pkg.scripts = Object.fromEntries(
          names.map((name) => [
            name,
            `node -e "require('fs').appendFileSync('checks', '${name} ')"`,
          ])
        );
        return pkg;
      });
      writeTree(directory, tree);
      const env = { ...process.env };
      for (const name of [
        'CI',
        'FORCE_CI_COMMIT_HOOKS',
        'EXTRA_LINT_SCRIPTS',
        'EXTRA_QA_SCRIPTS',
      ]) {
        delete env[name];
      }
      const run = (extraEnv: NodeJS.ProcessEnv = {}) =>
        spawnSync('sh', ['.husky/pre-commit'], {
          cwd: directory,
          env: { ...env, ...extraEnv },
          encoding: 'utf8',
        });
      expect(run().status).toBe(0);
      expect(readFileSync(join(directory, 'checks'), 'utf8')).toBe(
        'lint prettier '
      );
      writeFileSync(join(directory, 'checks'), '');
      expect(
        run({ FORCE_CI_COMMIT_HOOKS: '1', EXTRA_QA_SCRIPTS: 'extra' }).status
      ).toBe(0);
      expect(readFileSync(join(directory, 'checks'), 'utf8')).toBe(
        `${names.join(' ')} `
      );
      writeFileSync(join(directory, 'checks'), '');
      expect(run({ CI: 'true' }).status).toBe(0);
      expect(readFileSync(join(directory, 'checks'), 'utf8')).toContain(
        'sonar '
      );

      updateJson(tree, 'package.json', (pkg) => {
        pkg.scripts.lint = 'node -e "process.exit(1)"';
        return pkg;
      });
      writeTree(directory, tree);
      execFileSync('git', ['init', '--quiet'], { cwd: directory });
      execFileSync('git', ['add', 'package.json'], { cwd: directory });
      const commit = spawnSync(
        'git',
        [
          '-c',
          'core.hooksPath=.husky',
          '-c',
          'user.name=Guardrail Test',
          '-c',
          'user.email=guardrail-test@example.invalid',
          'commit',
          '-m',
          'test: exercise generated guardrails',
          '-m',
          'Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>',
        ],
        { cwd: directory, env, encoding: 'utf8' }
      );
      expect(commit.status).not.toBe(0);
      expect(commit.stdout + commit.stderr).toContain('FAILED: lint');
      expect(commit.stdout + commit.stderr).toContain('commit aborted');
    },
    60000
  );

  // QA enabled: true routes secrets:check through the downloaded orchestrator
  // script, so that case needs the real snapshot; QA enabled: false execs
  // secrets:check directly and works with the placeholder.
  it.each(hasRealSnapshot ? [false, true] : [false])(
    'checks staged content without exposing blacklist values (QA enabled: %s)',
    (qualityChecks) => {
      configurePreCommit(tree, qualityChecks ? upstreamTemplates : templates, {
        qualityChecks,
        secrets: true,
      });
      writeTree(directory, tree);
      const blacklist = join(directory, 'blacklist.txt');
      writeFileSync(blacklist, 'blocked-test-word\n');
      const stagedFile = join(directory, 'file with spaces.txt');
      writeFileSync(stagedFile, 'blocked-test-word');
      execFileSync('git', ['init', '--quiet'], { cwd: directory });
      execFileSync('git', ['add', 'file with spaces.txt'], { cwd: directory });
      writeFileSync(stagedFile, 'working tree is clean');
      const run = (blacklistFile: string) =>
        spawnSync('sh', ['.husky/pre-commit'], {
          cwd: directory,
          env: { ...process.env, BLACKLIST_FILE: blacklistFile },
          encoding: 'utf8',
        });
      const blocked = run(blacklist);
      expect(blocked.status).not.toBe(0);
      expect(blocked.stderr).toContain('file with spaces.txt');
      expect(blocked.stdout + blocked.stderr).not.toContain(
        'blocked-test-word'
      );
      execFileSync('git', ['add', 'file with spaces.txt'], { cwd: directory });
      expect(run(blacklist).status).toBe(0);
      expect(run(join(directory, 'missing-blacklist'))).toMatchObject({
        status: 1,
        stderr: expect.stringContaining('ENOENT'),
      });
    }
  );

  describeRealSnapshot('installs the downloaded upstream snapshot', () => {
    it('gates a real commit on the packaged hook and its provenance', () => {
      configurePreCommit(tree, upstreamTemplates);
      writeTree(directory, tree);
      expect(tree.read('scripts/pre-commit-qa')).toEqual(
        readFileSync(join(upstreamTemplates, 'pre-commit'))
      );
      const provenance = JSON.parse(
        readFileSync(join(upstreamTemplates, 'provenance.json'), 'utf8')
      );
      expect(provenance.commit).toMatch(/^[a-f0-9]{40}$/);
      expect(tree.read('scripts/pre-commit-qa.provenance.json', 'utf8')).toBe(
        readFileSync(join(upstreamTemplates, 'provenance.json'), 'utf8')
      );
      execFileSync('git', ['init', '--quiet'], { cwd: directory });
      execFileSync('git', ['add', '.'], { cwd: directory });
      // The real hook skips scripts that don't exist, so a failing commit needs
      // an actual failing script rather than just a bare package.json.
      updateJson(tree, 'package.json', (pkg) => ({
        ...pkg,
        scripts: { ...pkg.scripts, lint: 'node -e "process.exit(1)"' },
      }));
      writeFileSync(
        join(directory, 'package.json'),
        JSON.stringify(readJson(tree, 'package.json'))
      );
      const result = spawnSync(
        'git',
        [
          '-c',
          'core.hooksPath=.husky',
          '-c',
          'user.name=Guardrail Test',
          '-c',
          'user.email=guardrail-test@example.invalid',
          'commit',
          '-m',
          'test: exercise the packaged hook',
        ],
        { cwd: directory, encoding: 'utf8' }
      );
      expect(result.status).not.toBe(0);
      expect(result.stdout + result.stderr).toContain('FAILED: lint');
      expect(result.stdout + result.stderr).toContain('commit aborted');
    }, 60000);
  });
});
