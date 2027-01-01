import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const [command, project] = process.argv.slice(2);
if (!['hash', 'copy'].includes(command)) {
  throw new Error('Expected hash or copy.');
}
if (!['angular-generator', 'react-generator'].includes(project)) {
  throw new Error('Expected angular-generator or react-generator.');
}

const directory = new URL(
  `../../${project}/src/generators/pre-commit-validation/files-upstream/`,
  import.meta.url
);
if (!existsSync(new URL('pre-commit', directory))) {
  // The main CI job (lint/test/build) runs before the dedicated snapshot-template
  // job downloads the real hook, so a missing template here is expected, not fatal.
  // Only `publish`/`release` ship the result, and those run after
  // `npm run prepare:templates` in the release workflow, so they always see the
  // real hook.
  if (command === 'copy') {
    console.log(
      `Skipping upstream pre-commit template for ${project}: not prepared. Run npm run prepare:templates before publishing.`
    );
  } else {
    console.log(
      createHash('sha256').update('missing-upstream-hook').digest('hex')
    );
  }
} else if (command === 'hash') {
  const hook = readFileSync(new URL('pre-commit', directory));
  const provenance = readFileSync(new URL('provenance.json', directory));
  const metadata = JSON.parse(provenance.toString('utf8'));
  assertTemplate(hook, provenance, metadata);
  console.log(
    createHash('sha256').update(hook).update(provenance).digest('hex')
  );
} else {
  const hook = readFileSync(new URL('pre-commit', directory));
  const provenance = readFileSync(new URL('provenance.json', directory));
  const metadata = JSON.parse(provenance.toString('utf8'));
  assertTemplate(hook, provenance, metadata);
  const destination = new URL(
    `../../dist/${project}/src/generators/pre-commit-validation/files-upstream/`,
    import.meta.url
  );
  mkdirSync(destination, { recursive: true });
  writeFileSync(new URL('pre-commit', destination), hook);
  writeFileSync(new URL('provenance.json', destination), provenance);
  console.log(`Packaged upstream pre-commit template for ${project}.`);
}

function assertTemplate(hook, provenance, metadata) {
  if (createHash('sha256').update(hook).digest('hex') !== metadata.sha256) {
    throw new Error('Upstream pre-commit template checksum does not match.');
  }
  if (
    typeof metadata.commit !== 'string' ||
    !/^[a-f0-9]{40}$/.test(metadata.commit)
  ) {
    throw new Error(
      'Invalid upstream pre-commit template provenance. Run npm run prepare:templates first.'
    );
  }
}