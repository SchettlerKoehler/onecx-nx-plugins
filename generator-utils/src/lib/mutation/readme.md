## Mutation testing

[Stryker](https://stryker-mutator.io) changes the sources in small ways ("mutants") and runs the tests against each change. A mutant that no test notices points at a missing or weak assertion. The HTML and JSON reports are written to `reports/mutation/`.

| Command                                              | Mutates                                                              |
| ---------------------------------------------------- | -------------------------------------------------------------------- |
| `npm run test:mutation`                              | every source; it only reports                                        |
| `npm run test:mutation -- --mutate src/path/file.ts` | the listed files                                                     |
| `node tools/mutation.cjs gate origin/main`           | what the committed changes since `origin/main` touch, with a verdict |

The gate fails when no test notices a change to a line that you added or changed, when changed tests notice less than before, or when a `// Stryker disable` comment hides a mutant. Mutants on other lines are listed and do not fail it.

What is mutated is set in `tools/mutation-scope.cjs`. `src/mutation-anchor.ts` and its test must stay: the gate needs one tested source that it can always mutate.

If no test can notice a mutant, first simplify the code. If that is not possible, a person can accept it in `tools/mutation-accepted.json`:

```json
[
  {
    "file": "src/path/file.ts",
    "mutator": "ConditionalExpression",
    "original": "if (cache.has(key)) {",
    "mutated": "if (false) {",
    "reason": "The cache only saves time, the result is the same."
  }
]
```

The output of a failed gate shows these values.
