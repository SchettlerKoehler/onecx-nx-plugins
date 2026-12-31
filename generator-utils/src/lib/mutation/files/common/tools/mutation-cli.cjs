// The commands of tools/mutation.cjs.
const { appendFileSync, existsSync, readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { mergeBase, readChanges } = require('./mutation-changes.cjs');
const { mutationPlan } = require('./mutation-files.cjs');
const { runGate } = require('./mutation-gate.cjs');
const { mutationSummary } = require('./mutation-summary.cjs');

const USAGE =
  'Usage: node tools/mutation.cjs gate <base> | files <base> | summary\n';

const readScope = () => require(resolve('tools/mutation-scope.cjs'));

function gate(base) {
  const { failed, text } = runGate(base, readScope);
  process.stdout.write(text);
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
  }
  return failed ? 1 : 0;
}

function files(base) {
  const plan = mutationPlan(
    readChanges(mergeBase(base)),
    existsSync,
    readScope()
  );
  process.stdout.write(plan.sources.map(({ file }) => file).join(','));
  return 0;
}

function summary() {
  process.stdout.write(
    mutationSummary(
      JSON.parse(readFileSync('reports/mutation/mutation.json', 'utf8'))
    )
  );
  return 0;
}

const COMMANDS = { gate, files, summary };

/** Runs a command and returns the exit code. */
function main([command, base = 'origin/main']) {
  if (!Object.hasOwn(COMMANDS, command)) {
    process.stderr.write(USAGE);
    return 2;
  }
  return COMMANDS[command](base);
}

module.exports = { main };
