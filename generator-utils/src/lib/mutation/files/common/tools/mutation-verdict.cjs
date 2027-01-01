// Decides which mutants of a pull request run block it, see "Mutation testing" in README.md.
const { existsSync } = require('node:fs');
const { applyAccepted, oneLine } = require('./mutation-accepted.cjs');
const { identity } = require('./mutation-place.cjs');
const {
  allMutants,
  describe,
  isStatic,
  isUndetected,
} = require('./mutation-summary.cjs');

// Only a Stryker comment or setting ignores a mutant that is not static.
const isHidden = (mutant) => mutant.status === 'Ignored' && !isStatic(mutant);

// The parser of Stryker ends a line at these characters, git does not: the line numbers of the two would differ.
const OTHER_LINE_BREAK = /\r(?!\n)|\u2028|\u2029/;

// `original` is the text of the whole lines the mutant is on, `mutated` the same lines with the mutant.
function withText(report, mutant) {
  const { start, end } = mutant.location;
  const { source } = report.files[mutant.file];
  if (OTHER_LINE_BREAK.test(source)) {
    throw new Error(
      `${mutant.file} contains a line break other than LF or CRLF, remove or escape it`
    );
  }
  const lines = source.split('\n').slice(start.line - 1, end.line);
  const text = lines.join('\n');
  const rest = lines.at(-1).slice(end.column - 1);
  const mutated = `${text.slice(0, start.column - 1)}${
    mutant.replacement
  }${rest}`;
  return { ...mutant, original: oneLine(text), mutated: oneLine(mutated) };
}

/**
 * Sorts the undetected mutants of the pull request. `sources` maps each mutated file to its entry of the mutation plan
 * and its `lines`. `suspects` were not touched, but a test of their source was: they block if the merge base detects
 * them.
 */
function sortMutants(report, sources, entries) {
  const mutants = allMutants(report).map((mutant) => withText(report, mutant));
  const { accepted, open, unused } = applyAccepted(
    mutants.filter(isUndetected),
    entries
  );
  const isChanged = ({ file, location: { start, end } }) =>
    sources.get(file).lines.touches(start.line, end.line);
  const untouched = open.filter((mutant) => !isChanged(mutant));
  return {
    hidden: mutants.filter(isHidden),
    changed: open.filter(isChanged),
    suspects: untouched.filter(({ file }) => sources.get(file).testsChanged),
    accepted,
    unused: unused.filter(({ file }) => sources.has(file) || !existsSync(file)),
  };
}

/** The suspects that are not undetected in the merge base too. Lines are matched through the diff. */
function newlyUndetected(suspects, baseReport, sources) {
  const known = allMutants(baseReport).filter(isUndetected);
  const before = new Set(known.map((mutant) => identity(mutant.file, mutant)));
  return suspects.filter((mutant) => {
    const source = sources.get(mutant.file);
    return !before.has(identity(source.before, mutant, source.lines.before));
  });
}

const listed = (mutant) =>
  `${describe(mutant)}: \`${mutant.original}\` became \`${mutant.mutated}\``;

const section = (title, lines) =>
  lines.length > 0 ? [title, '', ...lines, ''] : [];

const files = (paths) => paths.map((path) => `- ${path}`);

// The sections that fail the check, each with a title and one line per finding.
const blocking = ({ aware = [], hidden = [], changed = [], weakened = [] }) => [
  [
    'Remove the names of Stryker from these files. They let a test detect the mutation run:',
    files(aware),
  ],
  [
    'No test notices these mutants on lines this pull request adds or changes:',
    changed.map(listed),
  ],
  [
    'The tests noticed these mutants before this pull request changed the tests, and do not any more:',
    weakened.map(listed),
  ],
  [
    'A Stryker comment or setting hides these mutants. Remove it:',
    hidden.map(listed),
  ],
];

const unusedEntry = ({ file, mutator, original, mutated }) =>
  `- ${file} ${mutator}: \`${original}\` became \`${mutated}\``;

const informing = ({ accepted = [], unused = [], unmatched, notMutated }) => [
  ['Accepted in tools/mutation-accepted.json:', accepted.map(listed)],
  [
    'Entries of tools/mutation-accepted.json that match no undetected mutant. A person should remove them:',
    unused.map(unusedEntry),
  ],
  [
    'Changed test files without a source of that name, not checked:',
    files(unmatched),
  ],
  ['Changed files this check cannot judge:', files(notMutated)],
];

/** The result of the check, as a flag and as Markdown. */
function verdict(findings) {
  const failing = blocking(findings);
  const failed = failing.some(([, lines]) => lines.length > 0);
  const sections = [...failing, ...informing(findings)].flatMap(
    ([title, lines]) => section(title, lines)
  );
  return {
    failed,
    text: [
      `## Mutation check: ${failed ? 'failed' : 'passed'}`,
      '',
      ...sections,
    ].join('\n'),
  };
}

module.exports = { newlyUndetected, sortMutants, verdict };
