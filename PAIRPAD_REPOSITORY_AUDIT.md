# PairPad Repository Audit

**Repository:** `tsunade601/pairpad`  
**Audited commit:** `d82bd00` (`fix: patch moderate CVEs in execution-worker (qs) and frontend (react-router-dom)`)  
**Audit date:** 2026-09-05  
**Reviewer:** Manus AI

## Executive conclusion

PairPad is an unusually ambitious and relatively mature full-stack collaboration application. The repository has clear separation between frontend, API, Socket.IO collaboration, persistence, CRDT state, execution, and operational documentation. The automated baseline is healthy: backend lint passes, 48 backend suites with 298 tests pass, frontend lint passes, the production frontend build passes, and 13 frontend test files with 52 tests pass. Production dependency audits reported no moderate-or-higher vulnerabilities in the installed dependency graph.

The repository is **not release-ready without follow-up work**, however. The most immediate defect is a release workflow that invokes a nonexistent `frontend` script, so the release validation job cannot pass as written. The most important architectural risk is the execution worker's Docker-socket design: a compromise of that worker can become host-level compromise. The main quality gap is that the test suite is heavily unit/API focused and does not verify the full distributed collaboration, Docker execution, browser, and production deployment paths together.

## Overall score

**Overall: 7.4/10**

The score reflects strong engineering effort and good defensive patterns, discounted for a broken release gate, incomplete end-to-end verification, operational security exposure, and some documentation/configuration drift.

## Category scores

| Category | Score | Assessment |
|---|---:|---|
| Architecture and separation of concerns | 8.2/10 | Clear frontend/backend/worker boundaries, service modules, controllers, models, and operational docs. Some complexity is duplicated across legacy and distributed socket paths. |
| Functional completeness | 7.8/10 | Broad feature set including rooms, RBAC, CRDT editing, revisions, workspace files, interviews, chat, and execution. The breadth increases integration risk, and several production paths are not exercised together. |
| Backend code quality | 8.0/10 | Consistent controllers, helpers, error handling, validation, and logging. Some error mapping is string-based and there are many high-complexity real-time paths. |
| Frontend code quality and UX | 8.0/10 | Good componentization, route handling, accessibility attention, and resilient auth state handling. Browser-level behavior is not part of the passing local baseline. |
| Security | 7.0/10 | Strong authentication, RBAC, rate limits, Helmet/CSP, validation, and isolated execution controls. Docker socket exposure and production configuration assumptions remain material risks. |
| Real-time collaboration and CRDT correctness | 7.5/10 | Deterministic sequence CRDT implementation and dedicated tests are positives. Multi-client, reconnect, Redis, stale-operation, and browser concurrency coverage should be expanded. |
| Testing and verification | 7.2/10 | 298 backend and 52 frontend tests pass with meaningful coverage. Critical deployment and browser collaboration gates are incomplete or not runnable from the documented commands. |
| CI/CD and release engineering | 5.5/10 | Quality workflow is substantial, but `release.yml` calls missing `npm run build:budget`; this is a direct release-blocking defect. |
| Dependency and build reproducibility | 6.8/10 | Frontend and worker lockfiles are usable. The committed backend lockfile is modified by `npm install`, and the README explicitly acknowledges the reproducibility gap. |
| Documentation and operational readiness | 7.6/10 | Documentation is extensive and candid about execution risks. Some claims and commands do not match the current scripts and release workflow. |
| Performance and scalability | 7.0/10 | Redis adapter, presence state, bounded execution output, and performance scripts are good foundations. There is no demonstrated integrated multi-instance load result in this audit. |
| Accessibility | 8.0/10 | Dedicated documentation, semantic UI intent, focus handling, and accessibility tests are strong. The browser gate still needs to be run in a fully provisioned environment. |
| Maintainability and developer experience | 7.8/10 | Naming and module boundaries are generally clear. A single root workflow, shared validation, and removal of duplicated socket implementations would reduce maintenance cost. |

## Verified checks

| Check | Result |
|---|---|
| Backend `npm run lint` | Passed |
| Backend `npm test -- --runInBand` | Passed: 48 suites, 298 tests |
| Frontend `npm run lint` | Passed |
| Frontend `npm run build` | Passed with 157 modules transformed |
| Frontend `npm test -- --run` | Passed: 13 files, 52 tests |
| Backend production dependency audit | 0 reported vulnerabilities |
| Frontend production dependency audit | 0 reported vulnerabilities |
| Frontend `npm run build:budget` | **Failed: script does not exist** |
| Frontend `npm run perf` | Passed; budget script reported 348,157 total JavaScript bytes and 264,340 largest bundle bytes |
| Docker Compose validation | Not executable in the audit sandbox because Docker CLI is unavailable |
| Browser E2E suite | Not run; requires a provisioned application and database/Redis environment |

## Findings requiring action

### P0 — Release workflow calls a nonexistent script

**Evidence:** `.github/workflows/release.yml:85` runs `npm run build:budget`, while `frontend/package.json` defines `perf` and does not define `build:budget`.

**Impact:** The release validation job fails before release images are built. This contradicts the README's claim that CI validates build and performance gates. It is a deterministic failure, not an environment-dependent issue.

**Fix:** Change the workflow to `npm run perf`, or add a clearly named `build:budget` script and make the workflow and documentation use the same canonical command. Add a CI test that enumerates every workflow-invoked npm script and verifies it exists.

### P1 — Docker socket gives the execution worker host-level power

**Evidence:** `docker-compose.yml:43-44` mounts `/var/run/docker.sock` into the worker. The worker accepts source code over HTTP and launches Docker containers through that socket. The repository's own `docs/EXECUTION_SECURITY.md` correctly acknowledges this risk.

**Impact:** A worker compromise, dependency exploit, request-handling bug, or future unsafe change can control the Docker daemon and potentially compromise the host. Running the worker as `root` in Compose (`docker-compose.yml:30`) increases the blast radius.

**Fix:** Do not place the Docker socket on the main application host for public multi-tenant deployments. Prefer a managed sandbox, Judge0, a separate execution host, rootless Docker, or a restricted remote runtime. If the Compose setup remains for development, make the insecure mode explicit and fail closed for production unless an approved isolated runtime is configured.

### P1 — Execution has no visible concurrency admission control

**Evidence:** `execution-worker/src/server.js` starts one Docker process per request and only bounds each process's memory, CPU, PIDs, output, and wall-clock time. The API execution path applies request rate limiting, but the worker endpoint itself has no queue, concurrency limit, or per-tenant quota.

**Impact:** A caller with a valid worker token, or an abused backend-to-worker path, can create many simultaneous containers. Aggregate CPU, memory, Docker daemon, temporary-directory, and process pressure can still exhaust the host even when each individual job is bounded.

**Fix:** Add a bounded queue and hard global concurrency limit. Add per-user and per-room quotas at the API layer, worker-side request limits, queue timeout behavior, and metrics for rejected jobs. Ensure shutdown drains or cancels active jobs safely.

### P1 — Critical release and browser paths are not covered by the passing baseline

**Evidence:** Local checks passed unit/API suites, lint, and build. The browser E2E suite was not run because it requires a provisioned application stack. Docker Compose could not be validated in the sandbox because Docker is unavailable. The release workflow itself is currently broken by the missing script.

**Impact:** The most failure-prone behaviors—two-browser CRDT convergence, reconnect/rejoin, Redis scaling, execution worker integration, and production proxy behavior—can regress while unit tests remain green.

**Fix:** Make CI run a deterministic smoke stack and the Playwright suite on every release candidate. Include at least two application instances with Redis, MongoDB, the worker, and a browser pair. Preserve artifacts for collaboration divergence, socket errors, and execution failures.

### P1 — Backend lockfile is not currently reproducible under the documented policy

**Evidence:** `README.md:113` and `docs/RELEASE.md` state that the backend lockfile needs regeneration. Running `npm install` changed the committed `backend/package-lock.json` by 72 lines, including optional dependency metadata changes. The audit restored the working tree afterward.

**Impact:** CI currently uses `npm install` instead of deterministic `npm ci`. Dependency resolution can drift between runs, especially as semver ranges advance.

**Fix:** Regenerate and commit the backend lockfile using the supported Node/npm version. Then switch CI and Docker builds to `npm ci`, and add a clean-install verification job that fails when `npm install --package-lock-only` produces a diff.

### P2 — Two socket collaboration implementations increase protocol drift risk

**Evidence:** The repository contains `socketHandler.js`, `socketHandlerDistributed.js`, and `crdtSocketHandler.js`, plus separate Redis presence/document-state services and V2 presence code.

**Impact:** Similar authorization, lifecycle, reconnect, and event logic has multiple maintenance points. A fix applied to one handler can be missed in another, causing inconsistent behavior between single-node and Redis-backed deployments.

**Fix:** Define one versioned collaboration protocol and one authorization pipeline. Keep transport adapters thin, share validation and room lifecycle functions, and remove or isolate legacy handlers behind an explicit feature flag. Add contract tests that run the same scenarios against single-node and distributed adapters.

### P2 — Error handling relies on message-string matching

**Evidence:** `backend/src/controllers/executeController.js:46-51` maps failures using `error.message.includes(...)`.

**Impact:** A wording change can alter HTTP status behavior. Wrapped errors, localization, upstream error messages, or unrelated messages containing the same text can produce incorrect responses.

**Fix:** Introduce typed error classes or stable error codes such as `EXECUTION_UNAVAILABLE`, `EXECUTION_TIMEOUT`, `RATE_LIMITED`, and `UNSUPPORTED_LANGUAGE`. Map codes centrally in the error middleware.

### P2 — Release workflow does not run a real release smoke test

**Evidence:** The `smoke` job in `.github/workflows/release.yml` validates Compose syntax and writes provenance, but it does not start the built images, call health/readiness endpoints, authenticate, create a room, or execute a collaboration flow.

**Impact:** Image build success and YAML validity do not prove that the published images can start or interoperate.

**Fix:** Pull the exact image tags produced by the job, start a minimal test environment, wait on health/readiness, run API smoke tests, and tear down the stack. Upload logs on failure.

### P2 — Documentation and commands have drifted

**Evidence:** The README says the release workflow validates performance, but the release workflow invokes a missing script. `frontend/package.json` exposes `perf`, while CI expects `build:budget`. The README also contains a clone URL for `assishmoncs/pairpad`, while the audited repository URL is `tsunade601/pairpad` and GitHub reported the upstream repository under the former owner.

**Impact:** New contributors and operators can follow commands that fail or clone an unexpected canonical location.

**Fix:** Generate command references from package scripts where practical. Correct the canonical repository URL, document the ownership/redirect situation, and add a documentation CI check for referenced scripts and paths.

## Additional observations

The authentication design is one of the stronger parts of the codebase. It uses short-lived access tokens, rotating refresh sessions, HttpOnly refresh cookies, logout-all support, and a frontend retry interceptor. The server also applies role checks rather than relying only on hidden UI controls. These are good foundations, but they should be tested with explicit concurrent refresh requests, token replay, cookie policy permutations, and cross-origin deployment configurations.

The CRDT implementation has useful deterministic ordering and bounded node state. Its tests are valuable, but convergence claims should be backed by property-based tests that generate concurrent inserts, deletes, replacements, duplicate operations, delayed operations, malformed parent references, reconnect snapshots, and operations received in different orders. A passing unit suite does not by itself establish convergence under realistic multi-client schedules.

The repository is candid about its execution security model, which is a strength. The risk is not that the Docker socket is undocumented; the risk is that the insecure Compose topology remains easy to deploy and is close to the default operational path. Production deployment should make the safe path the easiest path and should refuse unsafe settings in `NODE_ENV=production`.

The dependency audit found no moderate-or-higher production vulnerabilities at audit time. This is a point-in-time result, not a permanent security guarantee. Continue Dependabot updates, lockfile review, and runtime image scanning. The worker should also pin or digest-lock its execution image rather than using a mutable tag such as `node:20-alpine` for reproducible sandbox behavior.

## Recommended fix order

| Priority | Work | Definition of done |
|---|---|---|
| 1 | Fix the release script mismatch | Release validation passes from a clean checkout. |
| 2 | Regenerate and commit the backend lockfile | `npm ci` succeeds consistently in backend CI and Docker builds. |
| 3 | Add release smoke tests | Published images start, report readiness, authenticate, create a room, and execute a minimal workflow. |
| 4 | Harden execution deployment | Production rejects Docker-socket mode or routes execution to a separately isolated runtime. |
| 5 | Add worker admission control | Global concurrency, per-user/room quotas, queue limits, and cancellation are tested. |
| 6 | Run two-browser and distributed collaboration tests | CRDT convergence, reconnect, presence, and authorization pass on single-node and Redis modes. |
| 7 | Consolidate socket protocols and typed errors | Shared protocol/authorization code has contract coverage and legacy paths are removed or isolated. |
| 8 | Synchronize documentation and commands | README, release docs, package scripts, and workflow commands agree. |

## Final rating

**7.4/10 — strong project foundation, not yet a dependable production release.**

The repository demonstrates serious engineering effort and a broad feature implementation. Its score is held back primarily by release-process correctness and operational risk rather than by basic code quality. Fixing the broken CI command, making dependency installation deterministic, adding real release smoke tests, and isolating execution from the application host would move the project toward the 8.5–9.0 range.

## References

[1]: https://github.com/tsunade601/pairpad "PairPad GitHub repository"
[2]: https://docs.docker.com/engine/security/protect-access/ "Docker Engine security and protecting the Docker daemon socket"
[3]: https://docs.npmjs.com/cli/v10/commands/npm-ci "npm ci documentation"
