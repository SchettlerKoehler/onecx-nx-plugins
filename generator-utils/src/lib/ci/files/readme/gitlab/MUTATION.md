### Mutation testing in CI

| Job                  | When              | What it does                                                                                             |
| -------------------- | ----------------- | -------------------------------------------------------------------------------------------------------- |
| `mutation-check`     | merge requests    | Fails when no test notices a change to a line that the merge request changes.                            |
| `mutation-scheduled` | pipeline schedule | Mutates every source and only reports, in the job log and the artifacts. No image or chart is published. |

Set up in the project:

1. Create a pipeline schedule for the default branch (Build > Pipeline schedules), for example every night. Every scheduled pipeline of this project runs only `mutation-scheduled`.
2. The jobs set timeouts of 2 and 6 hours. Allow them in the maximum job timeout of your runner.
3. To block merging on a failed check, enable "Pipelines must succeed" (Settings > Merge requests).
