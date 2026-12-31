# React application guidance

## Support Level

- Favor elegant, maintainable solutions over verbose code. Assume understanding of language idioms and design patterns.
- Highlight potential performance implications and optimization opportunities in suggested code.
- Frame solutions within broader architectural contexts and suggest design alternatives when appropriate.
- Focus comments on 'why' not 'what' — assume code readability through well-named functions and variables.
- Proactively address edge cases, race conditions, and security considerations without being prompted.
- When debugging, provide targeted diagnostic approaches rather than shotgun solutions.
- Suggest comprehensive testing strategies rather than just example tests, including considerations for mocking, test organization, and coverage.

---

## Architecture — DDD

- Define bounded contexts to separate different parts of the domain with clear boundaries.
- Implement ubiquitous language within each context to align code with business terminology.
- Create rich domain models with behavior, not just data structures.
- Use value objects for concepts with no identity but defined by their attributes.
- Implement domain events to communicate between bounded contexts.
- Use aggregates to enforce consistency boundaries and transactional integrity.

---

## React Coding Standards

- Use functional components with hooks instead of class components.
- Implement `React.memo()` for expensive components that render often with the same props.
- Utilize `React.lazy()` and `Suspense` for code-splitting and performance optimization.
- Use `useCallback` for event handlers passed to child components to prevent unnecessary re-renders.
- Prefer `useMemo` for expensive calculations to avoid recomputation on every render.
- Implement `useId()` for generating unique IDs for accessibility attributes.
- Use `useTransition` for non-urgent state updates to keep the UI responsive.
- Consider `useOptimistic` for optimistic UI updates in forms.

---

## React Router

- Use `createBrowserRouter` instead of `BrowserRouter` for better data loading and error handling.
- Implement lazy loading with `React.lazy()` for route components to improve initial load time.
- Use the `useNavigate` hook instead of the navigate component prop for programmatic navigation.
- Leverage `loader` and `action` functions to handle data fetching and mutations at the route level.
- Implement error boundaries with `errorElement` to gracefully handle routing and data errors.
- Use relative paths with dot notation (e.g., `"../parent"`) to maintain route hierarchy flexibility.
- Utilize `useRouteLoaderData` to access data from parent routes.
- Implement fetchers for non-navigation data mutations.
- Use `route.lazy()` for route-level code splitting with automatic loading states.
- Implement `shouldRevalidate` functions to control when data revalidation happens after navigation.

---

## PrimeReact

- Use PrimeReact components as the default UI building blocks instead of custom HTML when possible.
- Prefer PrimeReact layout and form components (`Card`, `Button`, `InputText`, `DataTable`) for consistent styling.
- Keep custom components as thin wrappers around PrimeReact to avoid duplicating behavior.
- When extending, follow PrimeReact theming and pass-through props rather than overriding styles directly.

---

<% if (styles === 'tailwind') { %>

## Tailwind CSS

- Use Tailwind utility classes for layout, spacing, and responsive behavior instead of bespoke CSS when possible.
- Leverage Tailwind's flex/grid utilities (e.g., `flex`, `gap-2`, `grid`, `col-span-6`) for structure and alignment.
- Keep custom CSS minimal and focused on component-specific visuals that Tailwind cannot express.
- Use Tailwind's spacing scale consistently (`p-`, `m-`, `gap-`) to avoid arbitrary pixel values.
- Apply responsive prefixes (`sm:`, `md:`, `lg:`, `xl:`, `2xl:`) for adaptive layouts.
- Define custom design tokens in an `@theme` block in `src/styles.css`.
- Prefer `@apply` in component CSS only for repeated utility combinations – avoid overusing it.

<% } else { %>

## PrimeFlex

- Use PrimeFlex utility classes for layout, spacing, and responsive behavior instead of bespoke CSS when possible.
- Prefer PrimeFlex grid/flex utilities (`grid`, `col-12`, `md:col-6`, `flex`, `gap-2`) for structure and alignment.
- Keep custom CSS focused on component-specific visuals that PrimeFlex cannot express.
- Use PrimeFlex spacing scale consistently (`p-`, `m-`, `gap-`) to avoid arbitrary pixel values.
- Apply responsive variants (`sm:`, `md:`, `lg:`, `xl:`) for adaptive layouts.

<% } %>

---

## Static Analysis — ESLint

- Configure project-specific rules in `eslint.config.js` to enforce consistent coding standards.
- Use shareable configs as a foundation.
- Configure integration with Prettier to avoid rule conflicts.
- Use the `--fix` flag in CI/CD pipelines to automatically correct fixable issues.
- Implement staged linting with husky and lint-staged to prevent committing non-compliant code.

---

## Static Analysis — Prettier

- Define a consistent `.prettierrc` configuration across all project repositories.
- Configure editor integration to format on save for immediate feedback.
- Use `.prettierignore` to exclude generated files and build artifacts.
- Set `printWidth` based on team preferences (80–120 characters).
- Implement CI checks to ensure all committed code adheres to the defined style.

---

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
- After the seven commands pass, run the check in "Skill — React Doctor". Before every commit, also run "Guardrail before committing". If you change a file because of either check, start again at step 1.

---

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

---

## Testing — Vitest

- Use `vi.fn()` for function mocks, `vi.spyOn()` for collaborator methods, and `vi.stubGlobal()` for global mocks.
- Place `vi.mock()` factory functions at the top level of test files; remember the factory runs before imports are processed.
- Define global mocks, custom matchers, and environment setup in dedicated setup files listed in `setupFiles` in `vite.config.ts` (`src/setupTests.ts`).
- Use inline snapshots (`toMatchInlineSnapshot()`) for readable assertions.
- Run `vitest --watch` during development for instant feedback.
- Set `environment: 'jsdom'` for frontend component tests; combine with testing-library for realistic interaction simulation.
- Follow Arrange-Act-Assert pattern and group related tests in descriptive `describe` blocks.
- Use `expectTypeOf()` for type-level assertions; ensure mocks preserve original type signatures.

---

## Testing rules

- Derive scenarios from documented behavior, public contracts, and callers. If intended behavior is unclear, ask; a test exposing a bug must fail until it is fixed.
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

---

## Skill — Frontend Design

When building UI components, pages, or applications:

- Commit to a bold, intentional aesthetic direction before coding (brutally minimal, maximalist, retro-futuristic, editorial, etc.).
- Choose distinctive, characterful fonts — avoid generic choices like Inter, Roboto, Arial.
- Commit to a cohesive color palette with dominant colors and sharp accents.
- Use animations for high-impact moments (staggered page load reveals, hover states) — prefer CSS-only; use Motion library for React.
- Apply unexpected layouts: asymmetry, overlap, diagonal flow, generous negative space, or controlled density.
- Add atmospheric backgrounds: gradient meshes, noise textures, geometric patterns, layered transparencies.
- Never default to purple gradients on white backgrounds or other clichéd AI-generated aesthetics.
- Match implementation complexity to the aesthetic vision.

---

## Skill — React Doctor

After making React code changes, run the health check:

```bash
npx -y react-doctor@latest . --verbose --diff
```

- `--diff` — scans only changed files vs base branch (use after changes)
- `--verbose` — shows affected files and line numbers per rule
- Without `--diff` — scans full codebase (use for general cleanup)
- `--score` — outputs only the numeric score (0–100)

Fix every error and warning that the output reports for files you changed, errors first.
