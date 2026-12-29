## Continuous integration

The workflows in `.github/workflows` call the shared OneCX workflows of `onecx/ci-angular` and `onecx/ci-common`. They publish the Docker image and the Helm chart to `ghcr.io/<owner>`.

Create these repository secrets (Settings > Secrets and variables > Actions):

| Secret        | Value                                                                                                                         |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `CI_PAT`      | GitHub token with write access to contents and pull requests. Used to release, to create fix branches and to approve updates. |
| `SONAR_TOKEN` | SonarCloud token for the Sonar analysis.                                                                                      |

Do not create `GITHUB_TOKEN`; GitHub provides it.

Set up the repository:

1. Commit `package-lock.json`.
2. In Settings > Actions > General > Workflow permissions, select "Read and write permissions".
3. Create a SonarCloud project with the organization `<owner>` and the project key `<owner>_<repository>`.
4. Enable code scanning for CodeQL. A private repository needs GitHub Advanced Security for it.

Pull requests from forks get no Sonar analysis, so that their code never runs next to the secrets.

The workflows pass the secrets with `secrets: inherit`. GitHub supports this only for a repository in the same organization or enterprise as `onecx`. Anywhere else, `CI_PAT` and `SONAR_TOKEN` do not reach the shared workflows, and the jobs that need them fail.
