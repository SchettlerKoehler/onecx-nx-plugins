# React application guidance

## Dependencies

- To change the version of `@vitest/ui`, `@vitest/coverage-v8`, `nx`, `@nx/*`, `axios` or `vitest` (update, upgrade or downgrade), edit `package.json` by hand, including `overrides`, in these steps:
  1. In `dependencies`, `devDependencies` and `overrides` (including nested objects inside `overrides`), find every existing key with the package name and set it to the new version. If no key with that name exists, change nothing and tell the user.
  2. Only if the package is `nx` or its name starts with `@nx/`: set `nx` and every existing key that starts with `@nx/` to that same version.
  3. Only if the package is `vitest`, `@vitest/ui` or `@vitest/coverage-v8`: set every existing `vitest`, `@vitest/ui` and `@vitest/coverage-v8` key to that same version.
  4. Run `npm install` with no arguments. If it fails, show the user the error and stop. Never add `--force` or `--legacy-peer-deps`.
- Never run `npm install`, `npm i`, `npm add`, `npm update` or `nx migrate` to change the version of `nx`, a package that starts with `@nx/`, `axios`, `vitest`, `@vitest/ui` or `@vitest/coverage-v8`.

## Adding features and pages

Follow these steps to add a feature, or a page of one of these types: `search`, `details`, `page`. Do not write the files of such a feature or page by hand.

1. Read https://onecx.github.io/docs/documentation/current/onecx-nx-plugins/from-spec.html. If you cannot read it, read `node_modules/@onecx/react-generator/react-spec.schema.json` instead.
2. Write the file `onecx.yaml` in the app root. It contains only `version: 1` and `features`. It has no `app` section. Put every new page under `features[].pages` of an entry whose `name` is the name of its feature, also if that feature already exists. If the page is for an entity whose name differs from the feature name, set `resource` on the page.
3. Run `npx nx generate @onecx/react-generator:from-spec --file=onecx.yaml` in the app root.
4. If the output contains `is not a valid spec` or `is not valid YAML`, nothing was written. Change only `onecx.yaml`, as each listed message says, then run step 3 again. Exceptions:
   - If a listed line starts with `(app):`, stop and report the output.
   - If a listed line contains `already exists`, delete that page from `onecx.yaml` and report it. Do not give it another name. If no page is left to add, stop.
   - If step 3 has printed one of these two texts 3 times, stop and report the output.
5. If step 3 fails with any other output, stop. Report the command and its error. Do not run step 3 again.
6. If step 3 exits with code 0, do what each printed `ACTION` place says. If its change is already in the code, leave it. If it needs information that the task does not give, do not invent it: report its file and line. Then follow "Completion".

## Completion

Run these commands from the app root, in this order, after your last change:

1. `npm run apigen`
2. `npm run lint`
3. `npm run prettier`
4. `npx tsc -p tsconfig.app.json --noEmit`
5. `npx tsc -p tsconfig.spec.json --noEmit`
6. `npm run test:ci`
7. `npm run build`

- A command passes only when it exits with code 0. The task is complete only when all seven commands pass.
- If step 3 fails, run `npm run format`, then start again at step 1. If `npm run format` fails, fix the file named in its error, then start again at step 1.
- If step 1, 2, 4, 5, 6 or 7 fails, fix the code, then start again at step 1. Exceptions: in the next three bullets, stop instead.
- If the output contains `command not found`, `java: not found`, `ENOTFOUND`, `ECONNREFUSED` or `ETIMEDOUT`, stop. Report the command and its error. Do not report the task as complete.
- If the same command still fails with the same error after 3 fixes, stop. Report the command and its error. Do not report the task as complete.
- Never edit files in `src/api/generated`; step 1 writes them. If an error names a file in `src/api/generated`, stop. Report the command and its error. Do not report the task as complete.
- Never skip a command, add `|| true`, use `git commit --no-verify`, delete or skip a test, change an expected test result unless the task changes that behaviour, add `eslint-disable`, `stylelint-disable`, `@ts-ignore`, `@ts-expect-error` or `jscpd:ignore`, or change `package.json` scripts or lint, type check, test or build configuration to make a command pass.
- Before every commit, also run "Guardrail before committing". If you change a file because of it, start again at step 1.

## Mutation testing

The gate changes your new code in small ways and expects a test to fail for each change. Each such change is a mutant. The CI job `mutation-check`, if the repository has one, runs the same gate.

Run these steps only if the task asks for a mutation check, or the task says or shows that the CI job `mutation-check` failed. Run every command of these steps from the app root.

1. Run `git status --porcelain`. If it prints a line, follow "Completion"; if it tells you to stop, stop. Then run `git add -A`, follow "Guardrail before committing", and run `git commit -m "test: add tests for mutants"`. The gate reads only committed changes. Each time this step sends you to "Completion", count its passes from 1 again.
2. Run `git fetch origin`. If it fails, stop. Report the command and its error.
3. `<branch>` is the branch to merge into. If the task does not name it, run `git remote show origin | sed -n 's/.*HEAD branch: //p'` and use the printed name. Then run `rm -f /tmp/mutation-gate.log; nohup sh -c 'node tools/mutation.cjs gate origin/<branch> > /tmp/mutation-gate.log 2>&1; echo "exit code $?" >> /tmp/mutation-gate.log' > /dev/null 2>&1 &`. Every 5 minutes, run `tail -n 1 /tmp/mutation-gate.log`. It can take more than one hour. Go on to step 4 when it prints a line that starts with `exit code`. If it has not printed such a line after 3 hours, stop. Report the command and the end of the file.
4. If that last line is `exit code 0`, you are done.
5. If `/tmp/mutation-gate.log` contains `It could not run`, or does not contain `## Mutation check: failed`, stop. Report the command and the end of the file.
6. Fix only what `/tmp/mutation-gate.log` lists under these headings, between the line `## Mutation check: failed` and the line `## Mutation testing` (or the end of the file if that line is missing):
   - `No test notices these mutants` and `The tests noticed these mutants before`: each line starts with `- `, then a word such as `Survived` or `NoCoverage`, then `<file>:<line>`, and ends with the old code, the word `became` and the new code. Add or change a test so that it passes with the old code and would fail with the new code.
   - `A Stryker comment or setting hides these mutants`: if a `Stryker disable` comment is in the listed file, remove it. Else stop and report the line.
   - `Remove the names of Stryker from these files`: remove the text `__stryker`, `stryMutAct_`, `stryCov_` or `stryNS_` from each listed file.
7. Start again at step 1. Do at most 3 rounds of steps 1 to 7. If the gate fails in round 3, stop. Report the lines listed under the headings of step 6. Do not report the task as complete.

- Never write a `// Stryker disable` comment. Never edit `stryker.config.mjs`, a file in `tools/` or a CI file. Never delete or skip a test.

## Testing

- Use Vitest and derive scenarios from documented behavior, public contracts, and callers. If intended behavior is unclear, ask; a test exposing a bug must fail until it is fixed.
- Test observable behavior through public APIs: results, emitted values, rendered output, and contractually relevant collaborator calls. Avoid private or protected access (including `as any` and bracket access) and assertions about internal steps.
- Mock collaborators and external modules, not the unit under test. Do not spy on or replace its methods.
- Name tests as scenarios (`given <state>, when <action>, then <outcome>`), group them logically, and use arrange, act, assert with one scenario and no loops or conditionals in each test body.
- Cover success, error, edge, and boundary scenarios. Target 100% statement, branch, function, and line coverage for new non-generated code; aim for at least 80% for existing code without excessive legacy work. Check and report coverage when completing a subtask. Coverage must follow meaningful scenarios, not tests written solely for a line or branch; remove unreachable code rather than accessing it privately.

## Clean code

- Use meaningful names and focused, single-responsibility functions. Explain non-obvious reasons in comments, not what the code does; document public APIs with TSDoc.
- New files and functions must meet these limits: 25 non-blank, non-comment lines per function or method (50 in `*.spec.ts`, `*.test.ts`, `*.spec.tsx` and `*.test.tsx` files), 250 lines per file, cyclomatic complexity 10, cognitive complexity 15, nesting depth 3, 5 cases per switch, 3 parameters, and 15 non-type imports per file. Avoid boolean flag parameters, new dependency cycles, and copy-paste.
- For existing violations, do not increase an already exceeded metric or newly cross a limit relative to `HEAD` or `.guardrail-baseline.json`. An over-250-line legacy file cannot grow; place new code elsewhere. Improve touched legacy code with behavior-neutral, tested refactoring.
- Work toward `--strict`: compare strict violations on touched legacy files before and after changes, reduce their count, and fix violations on changed lines, functions, or classes. Pure renames, moves, and import-path-only edits are exempt. Existing strict violations need not all be fixed at once.
- Resolve ESLint and SonarQube errors and code smells by fixing the design; see "Completion" for forbidden shortcuts. Never change guardrail configuration or baselines to pass checks.

### Guardrail before committing

Stage the intended changes and run the guardrail from the repository root before every commit. Node 20+ is required; the GitHub release fallback also requires an authenticated `gh` CLI. Exit code 1 means violations; exit code 2 means a tool error. Fix either and rerun the entire snippet until it prints `[ONECX-GUARDRAIL PASSED]`; do not commit on failure.

```sh
G="$(mktemp -d)"
if npm view @onecx/guardrail version >/dev/null 2>&1; then
  npx --prefer-offline -y @onecx/guardrail@latest --staged
else
  gh release download --repo onecx/onecx-guardrail --pattern 'onecx-guardrail-*.tgz' --dir "$G" \
    && npm install --silent --no-audit --no-fund --prefix "$G" "$G"/onecx-guardrail-*.tgz \
    && "$G/node_modules/.bin/onecx-guardrail" --staged
fi
```

For the strict comparison, run the same snippet with `--strict` appended to each guardrail invocation. Exit code 1 for pre-existing strict debt is expected and does not itself block a commit.
