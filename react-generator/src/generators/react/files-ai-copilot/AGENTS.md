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
- Configure custom design tokens in `tailwind.config.ts` to maintain design consistency across the codebase.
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

## Testing — Vitest

- Use `vi.fn()` for function mocks, `vi.spyOn()` for collaborator methods, and `vi.stubGlobal()` for global mocks.
- Place `vi.mock()` factory functions at the top level of test files; remember the factory runs before imports are processed.
- Define global mocks, custom matchers, and environment setup in dedicated setup files referenced in `vitest.config.ts`.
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

If the score dropped after your changes, fix regressions before committing. Fix errors first, then warnings.
