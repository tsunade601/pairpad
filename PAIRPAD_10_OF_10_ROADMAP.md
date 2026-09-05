# PairPad 10/10 Engineering Roadmap

**Repository:** `tsunade601/pairpad`  
**Baseline commit:** `d82bd00`  
**Current audit score:** 7.4/10  
**Target:** A production-ready repository with deterministic builds, verified security boundaries, reproducible releases, strong collaboration correctness, and operational evidence.

## What “10/10” means for this repository

A 10/10 rating does not mean that the repository has no possible defects. It means that the important product paths are implemented, the dangerous boundaries are explicit and hardened, the build is reproducible, the release process proves that the shipped images work, and regression tests cover the failure modes that matter to users and operators.

The plan below prioritizes **release correctness first**, then **execution isolation**, then **distributed collaboration correctness**, and finally **polish, observability, and maintainability**.

## Target scorecard

| Area | Current | Target | Main work required |
|---|---:|---:|---|
| Architecture | 8.2 | 9.5 | Consolidate socket protocols and clarify runtime boundaries. |
| Functionality | 7.8 | 9.5 | Verify full user journeys across REST, Socket.IO, Redis, MongoDB, and execution. |
| Backend quality | 8.0 | 9.5 | Typed errors, shared authorization pipeline, stricter service contracts. |
| Frontend quality and UX | 8.0 | 9.5 | Browser journey coverage, failure-state polish, performance and accessibility gates. |
| Security | 7.0 | 9.5 | Remove or isolate Docker-socket production risk, quotas, abuse controls, secret hardening. |
| Collaboration/CRDT | 7.5 | 9.5 | Property-based convergence tests and two-client distributed verification. |
| Testing | 7.2 | 9.5 | Full-stack smoke, E2E, fault injection, and regression coverage. |
| CI/CD | 5.5 | 10.0 | Fix broken script, deterministic installs, image smoke tests, rollback evidence. |
| Reproducibility | 6.8 | 9.5 | Regenerated lockfile, `npm ci`, pinned images, dependency policy. |
| Documentation/operations | 7.6 | 9.5 | Remove command drift and document secure production topology. |
| Performance/scalability | 7.0 | 9.0 | Worker admission control, load tests, Redis multi-instance evidence. |
| Accessibility | 8.0 | 9.5 | Run browser gates in CI and complete manual keyboard/screen-reader review. |
| Maintainability | 7.8 | 9.5 | Reduce duplicated handlers and centralize contracts. |

## Phase 0 — Establish a clean baseline

**Priority:** P0  
**Goal:** Make all existing checks reproducible before changing behavior.

### Tasks

1. Record the exact Node.js and npm versions supported by each package. Align the frontend engine requirement, Docker images, and GitHub Actions runtime.
2. Regenerate `backend/package-lock.json` with the supported toolchain and commit the result.
3. Run `npm ci` successfully in `backend`, `frontend`, and `execution-worker` from a clean checkout.
4. Restore the working tree and verify that a second clean install produces no lockfile diff.
5. Add a root-level `CONTRIBUTING` or task runner command that documents the canonical validation sequence.
6. Record current test counts, coverage, bundle sizes, and container startup behavior as baseline artifacts.

### Acceptance criteria

- `npm ci` succeeds in every package.
- `git diff` remains clean after installation and tests.
- Node/npm versions are identical across local documentation, Docker, and CI.
- Dependency audit and lockfile checks run automatically on pull requests.

## Phase 1 — Repair the release pipeline

**Priority:** P0  
**Goal:** Ensure the release workflow can pass from a clean checkout.

### Tasks

1. Replace `.github/workflows/release.yml`'s nonexistent `npm run build:budget` with the canonical frontend performance command, or add the missing script and use one name everywhere.
2. Add a CI validation script that parses workflow files and checks that every referenced `npm run <script>` exists in the relevant package manifest.
3. Change install steps from `npm install` to `npm ci` after the lockfile is regenerated.
4. Make the release workflow validate backend, frontend, and execution-worker packages consistently.
5. Pin GitHub Actions to trusted major versions or commit SHAs according to the repository's supply-chain policy.
6. Ensure the release workflow fails if image metadata, version tags, or required secrets are missing.

### Acceptance criteria

- Release validation passes on a clean checkout.
- All workflow-invoked scripts exist and are tested.
- Every package installs deterministically with `npm ci`.
- A failed validation job prevents image publication.

## Phase 2 — Add real release smoke tests

**Priority:** P0  
**Goal:** Prove that the exact images being published work together.

### Tasks

1. Build the backend, frontend, and execution-worker images with immutable commit tags.
2. Start a temporary MongoDB, Redis, backend, frontend, and worker environment using the exact built images.
3. Wait for `/health`, `/ready`, frontend health, Redis, MongoDB, and worker readiness.
4. Run API smoke tests covering registration, login, refresh, room creation, room join, role enforcement, chat retrieval, revision creation, and logout.
5. Run a Socket.IO smoke test covering authenticated connection, room join, edit propagation, cursor/presence events, and disconnect cleanup.
6. Run a worker smoke test using harmless JavaScript and verify timeout, output limit, invalid token, and unsupported-language responses.
7. Upload service logs, rendered configuration, and test reports when the smoke job fails.

### Acceptance criteria

- Release smoke starts the actual published image artifacts.
- Authentication, room creation, collaboration, and execution all pass.
- Smoke tests fail on readiness, authorization, event propagation, or image startup errors.
- Failed releases retain enough logs to diagnose the cause.

## Phase 3 — Harden code execution

**Priority:** P0/P1  
**Goal:** Make untrusted code execution safe by default.

### Tasks

1. Define two explicit modes: `managed-sandbox` for production and `local-development` for development only.
2. Fail startup in production if the worker depends on a host Docker socket unless an explicit, documented isolated-runtime override is present.
3. Move the worker to a separate host or managed sandbox where possible. Prefer rootless or remote container execution with a restricted control channel.
4. Pin the execution image by digest rather than mutable `node:20-alpine` tags.
5. Add a worker-side global concurrency limit and bounded queue.
6. Add per-user, per-room, and global execution quotas at the API layer.
7. Add request body limits, queue timeout behavior, cancellation, and graceful shutdown handling.
8. Use stable error codes instead of matching `error.message` strings.
9. Add security tests for token replay, malformed payloads, output flooding, memory pressure, PID pressure, timeout cleanup, and temporary-directory cleanup.
10. Add metrics for accepted, rejected, queued, timed-out, failed, and completed executions.

### Acceptance criteria

- Production cannot silently start in an unsafe Docker-socket mode.
- A bounded number of jobs can execute concurrently.
- Excess work is rejected or queued predictably.
- Every timed-out job is killed and cleaned up.
- Worker images are immutable and vulnerability-scanned.
- Execution security tests pass in CI.

## Phase 4 — Prove authentication and authorization

**Priority:** P1  
**Goal:** Demonstrate that every protected operation enforces the intended policy.

### Tasks

1. Create an authorization matrix for owner, editor, viewer, non-member, deleted member, and unauthenticated users.
2. Test the matrix against REST endpoints, Socket.IO events, workspace files, revisions, interviews, chat, and execution.
3. Add concurrent refresh tests to prove that refresh-token rotation does not invalidate legitimate parallel requests unexpectedly.
4. Add replay tests for used, revoked, expired, malformed, and cross-user refresh tokens.
5. Validate cookie behavior for local development, HTTPS production, cross-origin frontend, and different SameSite settings.
6. Add tests for account enumeration resistance, login rate limiting, password boundaries, and logout-all semantics.
7. Centralize authorization decisions and error codes so REST and Socket.IO use the same policy functions.

### Acceptance criteria

- The authorization matrix is executable as automated tests.
- No viewer can edit, execute, create revisions, or manage members.
- No non-member can access room data, messages, files, or socket events.
- Token rotation, revocation, and logout-all behavior are deterministic.

## Phase 5 — Consolidate collaboration and CRDT behavior

**Priority:** P1  
**Goal:** Make collaboration behavior consistent in single-node and distributed deployments.

### Tasks

1. Define a versioned event schema for join, leave, edit, cursor, presence, restore, and execution events.
2. Consolidate duplicated socket handlers behind shared authentication, validation, permission, and room-lifecycle functions.
3. Explicitly separate transport concerns from document-state concerns.
4. Add property-based CRDT tests for concurrent insertions, deletions, replacements, duplicate operations, reordering, stale parents, malformed nodes, and reconnect snapshots.
5. Add two-client browser tests with deterministic edit schedules.
6. Add three-client tests for conflicting edits and late joins.
7. Run the same collaboration contract tests with Redis disabled and Redis enabled.
8. Test Redis reconnect, presence expiry, stale node cleanup, and state restoration after a process restart.
9. Add a document version or operation sequence identifier to detect stale-client recovery requirements.
10. Add monitoring for operation rejection, divergence recovery, snapshot load, and presence inconsistencies.

### Acceptance criteria

- Two or more clients converge to the same document for generated operation schedules.
- Single-node and Redis-backed modes pass the same protocol tests.
- Reconnect and late-join behavior restores the correct document state.
- Duplicate and out-of-order operations are harmless.
- Legacy handlers are removed or isolated behind a documented compatibility flag.

## Phase 6 — Strengthen frontend reliability and accessibility

**Priority:** P1/P2  
**Goal:** Verify the user-visible product under success, failure, and recovery conditions.

### Tasks

1. Run Playwright against a real backend, MongoDB, Redis, and worker stack in CI.
2. Add full journeys for register, login, dashboard, room creation, joining, editing, reconnecting, chat, revisions, workspace files, interviews, execution, and deletion.
3. Add tests for expired access tokens, failed refresh, server restart, socket reconnect, room deletion, and permission changes while a room is open.
4. Add keyboard-only tests for every major dialog and editor-adjacent control.
5. Run automated accessibility scans and manually review focus order, announcements, error messages, contrast, reduced motion, and screen-reader labels.
6. Add frontend error boundaries and user-facing recovery actions for network, authentication, and collaboration failures.
7. Set explicit bundle-size budgets and test both compressed and uncompressed output.
8. Add a visual regression baseline for the dashboard, room, interview, and execution panels.

### Acceptance criteria

- Browser tests pass against the real integrated stack.
- Critical flows have success, failure, and recovery coverage.
- Accessibility checks are enforced in CI.
- Bundle budgets fail the build when exceeded.
- Users receive actionable messages for recoverable failures.

## Phase 7 — Performance and scale validation

**Priority:** P1/P2  
**Goal:** Replace design claims with measured operating limits.

### Tasks

1. Define service-level objectives for API latency, socket join latency, edit propagation latency, execution queue latency, and readiness time.
2. Load-test room joins, edits, presence updates, chat, revision creation, and workspace operations.
3. Run multi-instance backend tests with Redis adapter and verify event delivery exactly once where required.
4. Test hot rooms with many viewers, active editors, cursor updates, and message traffic.
5. Measure MongoDB indexes and query plans for rooms, messages, revisions, workspace files, and sessions.
6. Test Redis memory behavior and document-state eviction or recovery policy.
7. Add rate-limit and quota behavior to load tests.
8. Publish a capacity table that states supported concurrent users, rooms, edits, and executions per deployment size.

### Acceptance criteria

- Performance budgets are executable in CI or scheduled validation.
- Multi-instance tests pass without missed or unauthorized events.
- Database queries use intended indexes.
- Capacity limits and scaling assumptions are documented with measured data.

## Phase 8 — Observability, operations, and recovery

**Priority:** P2  
**Goal:** Make production incidents diagnosable and recoverable.

### Tasks

1. Add structured request, socket, execution, and database correlation IDs.
2. Emit metrics for auth failures, authorization denials, socket reconnects, CRDT recovery, queue depth, execution outcomes, and dependency health.
3. Add dashboards and alert thresholds for error rates, latency, readiness failures, Redis disconnects, MongoDB failures, and worker saturation.
4. Add graceful shutdown tests for backend and worker.
5. Test backup and restore of MongoDB data and document state according to the deployment runbook.
6. Test rollback from a failed image release using immutable tags.
7. Add secret rotation procedures for JWT, metrics, worker, Judge0, MongoDB, and Redis credentials.
8. Ensure logs never contain access tokens, refresh tokens, passwords, source code, or sensitive interview results.

### Acceptance criteria

- An operator can identify the affected service and request from logs and metrics.
- A failed dependency produces a clear readiness signal.
- Backup restore and image rollback are tested, not merely documented.
- Secret rotation does not require undocumented manual database changes.

## Phase 9 — Documentation and maintainability cleanup

**Priority:** P2  
**Goal:** Ensure documentation, commands, architecture, and code agree.

### Tasks

1. Correct the canonical repository URL and ownership references.
2. Remove references to nonexistent commands such as `build:budget`, or standardize the script name.
3. Add a single root quick-start path for local development.
4. Add an architecture diagram showing REST, Socket.IO, MongoDB, Redis, frontend, worker, and external execution service boundaries.
5. Document secure and insecure deployment modes separately.
6. Add an API compatibility/versioning policy.
7. Add a decision record for the CRDT model and execution isolation model.
8. Remove deprecated handlers, dead scripts, and duplicate validation paths after migration tests pass.
9. Add a changelog entry for each security or protocol change.

### Acceptance criteria

- Every documented command works from a clean checkout.
- Every major runtime component has ownership, health checks, and failure behavior documented.
- Deprecated code paths are removed or explicitly marked with removal criteria.
- The architecture documentation matches the deployed topology.

## Suggested execution sequence

| Sprint | Focus | Required outcome |
|---|---|---|
| Sprint 1 | Baseline and CI repair | Clean lockfile, deterministic installs, fixed release script, passing quality workflow. |
| Sprint 2 | Release smoke environment | Exact image startup and API/socket/worker smoke tests. |
| Sprint 3 | Execution hardening | Concurrency controls, production safety checks, immutable worker image, security tests. |
| Sprint 4 | Auth and RBAC proof | Complete authorization matrix and token lifecycle tests. |
| Sprint 5 | CRDT and Socket.IO proof | Property-based convergence and distributed two/three-client tests. |
| Sprint 6 | Frontend and accessibility | Real-stack Playwright journeys, recovery UX, accessibility and visual gates. |
| Sprint 7 | Performance and operations | Multi-instance load evidence, SLOs, dashboards, backup/rollback drills. |
| Sprint 8 | Cleanup and release certification | Documentation alignment, deprecation removal, final security and release review. |

## Definition of done for the 10/10 release

The repository can be considered 10/10 when all of the following are true:

1. A clean checkout passes deterministic install, lint, unit, integration, browser, security, performance, and build checks.
2. The release workflow successfully builds immutable images and runs those exact images in a smoke environment.
3. Production execution uses a separately isolated runtime or managed sandbox, and unsafe Docker-socket mode is rejected by default.
4. Execution has bounded concurrency, quotas, timeout cleanup, and observable queue behavior.
5. Authentication and RBAC are proven across REST, Socket.IO, workspace, revision, interview, chat, and execution paths.
6. CRDT convergence is verified with generated concurrent operations and real multi-client browser tests in both single-node and Redis-backed modes.
7. Frontend accessibility, bundle-size, and recovery behavior are enforced in CI.
8. Dependency lockfiles are reproducible, runtime images are pinned, and supply-chain checks are automated.
9. Observability, backup, restore, rollback, and secret rotation procedures have been exercised.
10. Documentation and commands match the actual repository and deployment behavior.

## Immediate next actions

The first implementation batch should be small and decisive:

1. Fix `.github/workflows/release.yml` to call the existing frontend budget command.
2. Regenerate and commit `backend/package-lock.json`.
3. Switch CI installs to `npm ci`.
4. Add a workflow-script consistency check.
5. Add a temporary release smoke job that starts the stack and calls health/readiness endpoints.
6. Create an execution threat model and choose the production sandbox topology.
7. Add worker concurrency limits before exposing execution to broader traffic.

These changes eliminate the current release blocker and establish the foundation for the deeper security and distributed-collaboration work.
