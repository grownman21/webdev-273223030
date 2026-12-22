# Readiness

## Live URL
No public deployment has been configured. Set course.json liveUrl after verifying the HTTPS address and /health on the chosen host.

## Environment variables
| Variable | Purpose |
| --- | --- |
| PORT | HTTP port, default 3000 |
| CLUB_DB | Persistent SQLite file path |
| APP_ORIGIN | Public origin used in the GitHub OAuth callback |
| GITHUB_CLIENT_ID | GitHub OAuth application ID |
| GITHUB_CLIENT_SECRET | Private OAuth application secret |
| OLLAMA_URL | Loopback address for the local model |
| CLUB_EMAIL and CLUB_PASSWORD | Private credentials for the local MCP process |

## Failure handling
The service returns conflicts for full events and refuses unauthorized changes. The model has a 2.5-second timeout and falls back to available events. HTTP errors return readable messages. How I checked: application tests and the CI run linked below.

## Screen states
The events screen shows a loading message, a list of events, an empty-state message and readable request errors. Successful registration and cancellation show a confirmation. How I checked: reviewed src/public/client.js and the HTTP tests. Browser interaction still needs a manual check.

## Request waterfall
The browser loads the HTML, CSS and JavaScript, then requests the current user, authentication options and events. A registration calls the HTTP handler, the shared service and the SQLite transaction. How I checked: traced src/server.cjs, src/services/events.cjs and src/data/store.cjs.

## Security
Sessions use HTTP-only, SameSite cookies and hashed tokens. Passwords use salted scrypt. Changes require JSON and reject cross-site requests. OAuth uses one-time state and verified email, with explicit linking to an existing account. How I checked: reviewed the source and ran the automated permission and OAuth tests in CI. Real GitHub OAuth credentials have not been tested.

## Model in production
The app sends a preference and available event titles and IDs to a loopback model process. No hosted model call is configured. The model has no per-request provider fee. Hardware and electricity costs depend on the machine. Invalid output, timeouts and failures trigger a deterministic fallback. How I checked: fake-client tests exercise the success and fallback paths. A real model run remains to be verified.

## MCP in production
The local stdio process authenticates using the configured account and invokes the same services as HTTP. Organizer tools require an organizer account. How I checked: automated MCP handler tests cover member and organizer permissions. A real MCP client session remains to be verified.

## Known gaps
1. High risk: no public HTTPS deployment or persistent hosted volume has been verified.
2. High risk: a real peer review and any resulting test-first fixes remain outstanding.
3. Medium risk: live OAuth and a local model have not been exercised with real configuration.
4. Medium risk: keyboard, screen widths and screen reader behavior need browser checks and screenshots.

## Verification
The application tests, coverage gate, Docker build, MCP conformance and Exercise 2 check ran in GitHub Actions. See the [CI run](https://github.com/grownman21/webdev-273223030/actions/runs/51023708234). Run npm test, npm run coverage and node checks/ex3.mjs again after changes.
