/**
 * Jest globalSetup of the generator projects.
 *
 * The generators read the upstream pre-commit hook from their own source
 * directory. Tests must not depend on `npm run prepare:templates`, nor on
 * another project's tests having run first, so stage a placeholder hook wherever
 * no hook is present. A downloaded hook is never overwritten.
 */
const { createHash } = require('node:crypto');
const { existsSync, mkdirSync, renameSync, writeFileSync } = require('node:fs');
const { join, resolve } = require('node:path');

const hook = '#!/bin/sh\n# OneCX pre-commit entrypoint fixture\n';
const provenance = `${JSON.stringify({
  repository: 'onecx/onecx-ai-workflows',
  commit: 'f'.repeat(40),
  path: 'templates/pre-commit/npm/.husky/pre-commit',
  sha256: createHash('sha256').update(hook).digest('hex'),
})}\n`;

// Projects are tested in parallel: rename so that no reader sees a partial file.
function writeAtomically(file, content, mode) {
  const temporary = `${file}.${process.pid}`;
  writeFileSync(temporary, content, { mode });
  renameSync(temporary, file);
}

module.exports = () => {
  for (const project of ['angular-generator', 'react-generator']) {
    const directory = resolve(
      __dirname,
      `../../${project}/src/generators/pre-commit-validation/files-upstream`
    );
    const hookFile = join(directory, 'pre-commit');
    const provenanceFile = join(directory, 'provenance.json');
    if (existsSync(hookFile) && existsSync(provenanceFile)) continue;
    mkdirSync(directory, { recursive: true });
    writeAtomically(hookFile, hook, 0o755);
    writeAtomically(provenanceFile, provenance, 0o644);
  }
};
