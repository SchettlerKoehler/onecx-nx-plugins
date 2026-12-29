## Continuous integration

`.gitlab-ci.yml` lints, tests, audits and builds the application, then builds the Docker image and the Helm chart.

- On the default branch and on version tags, the image and the chart are pushed to the GitLab container registry of the project.
- A tag such as `1.2.0` or `v1.2.0` publishes version `1.2.0` and creates a GitLab release.

You do not have to create CI/CD variables; the pipeline uses the variables that GitLab provides.

Set up the project:

1. Commit `package-lock.json`.
2. Enable the container registry of the project.
3. Use a runner that allows Docker-in-Docker (privileged mode).
