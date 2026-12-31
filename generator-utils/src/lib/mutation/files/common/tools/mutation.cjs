// Command line of the mutation tools:
//   node tools/mutation.cjs gate <base>    mutates what changed since <base> and fails on undetected mutants
//   node tools/mutation.cjs files <base>   lists the sources that `gate` mutates
//   node tools/mutation.cjs summary        summarises reports/mutation/mutation.json
const { main } = require('./mutation-cli.cjs');

process.exitCode = main(process.argv.slice(2));
