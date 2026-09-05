# PairPad Release Runbook

This runbook defines the release path from a reviewed change to immutable container artifacts.

## 1. Pre-release gates

A release candidate must have green results for:

- backend lint and tests
- frontend lint, formatting, tests, and build
- API security tests
- Playwright collaboration tests
- accessibility browser gate
- performance budgets
- CodeQL and dependency checks
- OpenAPI contract tests

Do not release from a branch with a failing or unknown required check.

## 2. Source and version

Create an annotated Git tag using semantic versioning:

```text
vMAJOR.MINOR.PATCH
```

The release workflow uses the tag as the immutable application version and also records the source commit in its provenance artifact.

## 3. Container artifacts

The release workflow builds and publishes three images to GitHub Container Registry:

- `backend`
- `frontend`
- `execution-worker`

Each image receives the release tag and a source-SHA tag. Production should deploy the immutable release tag or digest, never an unpinned floating tag.

## 4. Promotion

PairPad separates image publication from production promotion. A release may be built and smoke-tested before a deployment target is selected.

Recommended promotion flow:

```text
main / reviewed PR
  -> green quality gates
  -> version tag
  -> publish immutable images
  -> deployment smoke test
  -> staging
  -> manual approval
  -> production
```

## 5. Rollback

Rollback means redeploying the previous known-good immutable image version. Do not rebuild old source into a new image during an incident.

Keep at least the previous production image tag available.

## 6. Provenance

Every release should record:

- repository
- source commit SHA
- release tag
- image names/tags
- verification state
- deployment timestamp

The GitHub Actions release workflow uploads a provenance artifact containing the source commit and release reference.

## 7. Dependency-lock policy

The backend lockfile is regenerated and committed whenever backend dependencies change. CI and container builds use `npm ci` so dependency resolution is deterministic. A clean checkout must pass `npm ci` without modifying any lockfile.

Before publishing a release, run the workflow-script consistency check and verify that the backend, frontend, and execution-worker lockfiles are present and unchanged after installation.

The execution worker runs as a non-root user in Compose. Set `DOCKER_GID` to the group ID owning `/var/run/docker.sock` on the host; the default `999` is common but must be verified on each deployment host. Do not restore `user: root` as a workaround.

The quality workflow blocks releases when any production dependency has a high or critical npm audit finding. Dependency audits run against all three lockfiles after deterministic `npm ci --ignore-scripts` installation.

## 8. Final certification

Before creating the release tag, run the repository certification gate from a clean checkout:

```bash
node .github/scripts/release-certify.mjs
```

This verifies required source files, lockfile metadata, required package scripts, CI gates, executable smoke checks, non-root worker configuration, and deployment secret placeholders. The release workflow runs the same check before installing dependencies or building images.

For rollback, record the deployed image digest for each service, redeploy the previous known-good digest, and run `.github/scripts/release-smoke.sh` against the rollback environment. Do not use a mutable `latest` tag and do not rebuild the previous source during an incident.
