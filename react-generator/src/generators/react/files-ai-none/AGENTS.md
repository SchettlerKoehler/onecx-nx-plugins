# React application guidance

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
