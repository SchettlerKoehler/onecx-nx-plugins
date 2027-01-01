# Angular application guidance

Before changing Angular components, templates, state, forms, or services, read
[best-practices.md](./best-practices.md). This upstream snapshot is bundled locally;
no download or network permission is required.

The following compatibility rules take precedence over the upstream snapshot.

## Angular 22 compatibility

Generated apps target Angular 22; framework dependency ranges allow patch updates,
while only the builder is pinned.

- Set `changeDetection: ChangeDetectionStrategy.OnPush` on new components.
- Use Reactive Forms for new forms.
- Use `@Injectable({ providedIn: 'root' })` for singleton services rather than `@Service`.

## OneCX integration and existing code

- Preserve the NgModule adapters required by OneCX remote registration and bootstrap, along with existing NgRx feature wiring. Do not remove or redesign these integration boundaries as part of routine component work.
- Use signals for local component state. Keep established NgRx feature state as the source of truth for shared or feature state.
- Follow established patterns in untouched code; modernize only code in scope rather than mass-rewriting templates, state, or module boundaries.

## Adding features and pages

Follow these steps to add a feature, or a page of one of these types: `search`, `details`, `create-update`, `delete`, `ngrx-page`. Do not write the files of such a feature or page by hand.

1. Read https://onecx.github.io/docs/documentation/current/onecx-nx-plugins/from-spec.html. If you cannot read it, read `node_modules/@onecx/angular-generator/angular-spec.schema.json` instead.
2. Write the file `onecx.yaml` in the app root. It contains only `version: 1` and `features`. It has no `app` section. Put every new page under `features[].pages` of an entry whose `name` is the name of its feature, also if that feature already exists. If the page is for an entity whose name differs from the feature name, set `resource` on the page.
3. Run `npx nx generate @onecx/angular-generator:from-spec --file=onecx.yaml` in the app root.
4. If the output contains `is not a valid spec` or `is not valid YAML`, nothing was written. Change only `onecx.yaml`, as each listed message says, then run step 3 again. Exceptions:
   - If a listed line starts with `(app):`, stop and report the output.
   - If a listed line contains `already exists`, delete that page from `onecx.yaml` and report it. Do not give it another name. If no page is left to add, stop.
   - If step 3 has printed one of these two texts 3 times, stop and report the output.
5. If step 3 fails with any other output, stop. Report the command and its error. Do not run step 3 again.
6. If step 3 exits with code 0, do what each printed `ACTION` place says. If its change is already in the code, leave it. If it needs information that the task does not give, do not invent it: report its file and line. Then follow "Completion".

## Completion

Run these commands from the app root, in this order, after your last change and before you commit:

1. `npm run apigen`
2. `npm run lint`
3. `npm run prettier`
4. `npm run test:ci` (it first type-checks the app code and the specs with `tsc`, then runs the tests)
5. `npm run build`

- A command passes only when it exits with code 0. The task is complete only when all five commands pass.
- If step 3 fails, run `npm run format`, then start again at step 1.
- If step 1, 2, 4 or 5 fails, run `git status --porcelain --untracked-files=all`. If it prints nothing, stop. Otherwise fix the code, also in files you had not changed, then start again at step 1.
- A pass is one run of steps 1 to 5. Every restart at step 1 begins a new pass. Do at most 5 passes. If a command fails in pass 5, stop: do not fix, format or start again.
- When you stop, report the failed command and its error, and do not report the task as complete.
- Never edit files in `src/app/shared/generated`; step 1 writes them.
- Never skip a command, use `--no-verify`, delete or skip a test, change an expected test result only to make it pass, or change lint, test or build configuration.

## Mutation testing

The gate changes your new code in small ways and expects a test to fail for each change. Each such change is a mutant. The CI job `mutation-check`, if the repository has one, runs the same gate.

Run these steps only if the task asks for a mutation check, or the task says or shows that the CI job `mutation-check` failed. Run every command of these steps from the app root.

1. Run `git status --porcelain`. If it prints nothing, go on to step 2. If it prints a line, follow "Completion"; if it tells you to stop, stop. Then run `git add -A`, follow "Guardrail before committing", and run `git commit -m "test: add tests for mutants"`. If `git commit` fails, stop. Report the command and its output. The gate reads only committed changes. Each time this step sends you to "Completion", count its passes from 1 again.
2. Run `git fetch origin`. If it fails, stop. Report the command and its error.
3. `<branch>` is the branch to merge into. If the task does not name it, run `git remote show origin | sed -n 's/.*HEAD branch: //p'` and use the printed name. Then run `rm -f /tmp/mutation-gate-$(basename "$PWD").log; nohup sh -c 'node tools/mutation.cjs gate origin/<branch> > /tmp/mutation-gate-$(basename "$PWD").log 2>&1; echo "exit code $?" >> /tmp/mutation-gate-$(basename "$PWD").log' > /dev/null 2>&1 &`. The gate can take more than one hour. Run `sleep 300; tail -n 1 /tmp/mutation-gate-$(basename "$PWD").log` and give this command at least 6 minutes of time limit. If it prints `cannot open`, stop. Report the command and its output. If the printed line does not start with `exit code`, run the same command again. If you have run it 36 times and the printed line still does not start with `exit code`, stop. Report the command and its output.
4. Run `grep -c '^exit code 0$' /tmp/mutation-gate-$(basename "$PWD").log`. If it prints `1`, you are done. If it prints `0`, go on to step 5. `grep -c` exits with code 1 when it prints `0`. This is not a failure: use the printed number.
5. Run `grep -c 'It could not run' /tmp/mutation-gate-$(basename "$PWD").log; grep -c '## Mutation check: failed' /tmp/mutation-gate-$(basename "$PWD").log`. It prints two numbers. `grep -c` exits with code 1 when it prints `0`. This is not a failure: use the printed number. If the first number is not `0`, or the second number is `0`, stop. Run `tail -n 30 /tmp/mutation-gate-$(basename "$PWD").log` and report its output.
6. Run `sed -n '/^## Mutation check: failed$/,/^## Mutation testing$/p' /tmp/mutation-gate-$(basename "$PWD").log`. Fix only what it prints under these headings:
   - `No test notices these mutants` and `The tests noticed these mutants before`: each line has this form: - Survived: src/app/x.ts:12 ConditionalExpression: `old code` became `new code`. The word after `- ` can also be `NoCoverage` or another status. `src/app/x.ts:12` is the file and line. The code between the first pair of backticks is the old code, and the code after `became` is the new code. Add or change a test so that it passes with the old code and would fail with the new code.
   - `A Stryker comment or setting hides these mutants`: if a `Stryker disable` comment is in the listed file, remove it. Else stop and report the line.
   - `Remove the names of Stryker from these files`: remove the text `__stryker`, `stryMutAct_`, `stryCov_` or `stryNS_` from each listed file.
7. Start again at step 1. Do at most 3 rounds of steps 1 to 7. If the gate fails in round 3, stop. Report the lines listed under the headings of step 6. Do not report the task as complete.

- Never write a `// Stryker disable` comment. Never edit `stryker.config.mjs`, a file in `tools/` or a CI file. Never delete or skip a test.

## Testing

- Use Vitest. Never use Jest or write `jest.` in a file. Use `vi.fn()`, `vi.spyOn()` and `vi.mock()`.
- In a `*.spec.ts` file and in `src/test-setup.ts`, do not import `vi`, `describe`, `it` or `expect`: they are globals. In any other file under `src` that calls `vi.`, add `import { vi } from 'vitest';`. Do not add this import to a file that does not call `vi.`.
- Never declare a `done` parameter on a function passed to `it`, `beforeEach`, `afterEach`, `beforeAll` or `afterAll`. For asynchronous code, write `async () => { ... }`, or `() => new Promise<void>((done) => { ... done(); })`.
- Name every test file `*.spec.ts` and put it under `src`. Other test files do not run.
- Derive scenarios from documented behavior, public contracts, and callers. If intended behavior is unclear, ask; a test exposing a bug must fail until it is fixed.
- Test observable behavior through public APIs: results, emitted values, rendered output, and contractually relevant collaborator calls. Avoid private or protected access (including `as any` and bracket access) and assertions about internal steps.
- Mock collaborators and external modules, not the unit under test. Do not spy on or replace its methods. Prefer Angular test harnesses for component, directive, and pipe tests.
- Name tests as scenarios (`given <state>, when <action>, then <outcome>`), group them logically, and use arrange, act, assert with one scenario and no loops or conditionals in each test body.
- Cover success, error, edge, and boundary scenarios. Statement, branch, function, and line coverage stay at 100%: `npm run test:ci` fails below that. Never lower `coverage.thresholds`, never add a coverage exclusion in `vitest.config.mts`, and never add a `v8 ignore`, `c8 ignore` or `istanbul ignore` comment. After `npm run test:ci` in the Completion steps, report the four coverage values it prints. Coverage must follow meaningful scenarios, not tests written solely for a line or branch; remove unreachable code rather than accessing it privately.

## Clean code

- Use meaningful names and focused, single-responsibility functions. Explain non-obvious reasons in comments, not what the code does; document public APIs with TSDoc.
- New files and functions must meet these limits: 25 non-blank, non-comment lines per function or method (50 in `*.spec.ts`, `*.test.ts`, `*.spec.tsx` and `*.test.tsx` files), 250 lines per file, cyclomatic complexity 10, cognitive complexity 15, nesting depth 3, 5 cases per switch, 3 parameters, and 15 non-type imports per file. Avoid boolean flag parameters, new dependency cycles, and copy-paste.
- For existing violations, do not increase an already exceeded metric or newly cross a limit relative to `HEAD` or `.guardrail-baseline.json`. An over-250-line legacy file cannot grow; place new code elsewhere. Improve touched legacy code with behavior-neutral, tested refactoring.
- Work toward `--strict`: compare strict violations on touched legacy files before and after changes, reduce their count, and fix violations on changed lines, functions, or classes. Pure renames, moves, and import-path-only edits are exempt. Existing strict violations need not all be fixed at once.
- Resolve ESLint and SonarQube errors and code smells. Fix the design instead of adding suppression comments (such as `eslint-disable`, `@ts-ignore`, `@ts-expect-error`, or `jscpd:ignore`) or changing guardrail configuration or baselines to pass checks.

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
