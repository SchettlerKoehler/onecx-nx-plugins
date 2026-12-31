### Mutation testing in CI

| Workflow               | When          | What it does                                                                                       |
| ---------------------- | ------------- | -------------------------------------------------------------------------------------------------- |
| `mutation-pr.yml`      | pull requests | Job `mutation-check`: fails when no test notices a change to a line that the pull request changes. |
| `mutation-nightly.yml` | every night   | Mutates every source and only reports, in the run summary and the artifact `mutation-report`.      |

No secrets are needed. To block merging on a failed check, require the status check `mutation-check` for your default branch (Settings > Rules > Rulesets).
