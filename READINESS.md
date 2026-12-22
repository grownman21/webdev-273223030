# Readiness report: Club Events

Draft based on source review and automated tests. The student should verify the live observations and write the final report in their own words.

## 1. Live URL and how to verify it
No live Render URL has been verified. After deployment, open the HTTPS address and request /health. Record the address in course.json only after checking it.

How I checked: no Render account or deployed address was available to this session. The source and CI build were inspected.

## 2. Environment variables
| Name | Purpose | Source | Secret |
| --- | --- | --- | --- |
| PORT | HTTP port | Render or local shell | No |
| DATABASE_URL | PostgreSQL connection | Neon Connect | Yes |
| APP_ORIGIN | Exact public HTTPS origin | Render service URL | No |
| GITHUB_CLIENT_ID | OAuth client identifier | GitHub OAuth app | No |
| GITHUB_CLIENT_SECRET | OAuth exchange secret | GitHub OAuth app | Yes |
| OLLAMA_URL | Local model endpoint | Local model configuration | No |
| TEST_DATABASE_URL | Disposable test database | Local tests or CI service | Yes |
| CLUB_SESSION_TOKEN | Ordinary MCP session | Signed-in user | Yes |

How I checked: reviewed process.env references in src, mcp-server/project.cjs and the CI workflow.

Demo initialization uses SEED_DEMO_DATA and three private password variables, DEMO_ORGANIZER_PASSWORD, DEMO_MEMBER_PASSWORD and DEMO_OTHER_PASSWORD. Render supplies RENDER_EXTERNAL_URL as an alternative origin.

## 3. What happens when things fail
/health returns 503 when the database query fails. Invalid JSON returns a readable 400. Unexpected errors return a generic message. A model failure triggers the date-ordered fallback. A Render rollback and its duration remain unmeasured.

How I checked: reviewed src/server.cjs and the health and HTTP tests in test/club.test.cjs. Run the tests and record a real rollback after deployment.

## 4. Four states of one screen
Events shows a loading message, a list, a message when empty, and a readable error with retry when the request fails.

How I checked: reviewed src/public/client.js. Chromium used controlled request delays and errors. Live network conditions remain unmeasured.

## 5. Request waterfall
The HTML loads CSS and JavaScript. The browser then requests /api/me, /api/auth/options and /api/events in sequence.

How I checked: traced render in src/public/client.js. Request count and finish time still require a production browser Network recording.

## 6. Security basics checked
Passwords use salted scrypt. Session tokens are hashed in PostgreSQL and sent in HTTP-only, SameSite cookies. Production cookies are Secure. Writes require JSON and reject cross-site fetches. Service rules enforce ownership and capacity. GitHub sign-in uses state and PKCE. Password attempts are limited per account within a single process.

How I checked: reviewed src/data/store.cjs, src/auth/github.cjs, src/server.cjs and src/services/events.cjs. The course secret scan runs in CI. A manual full-history search and live HTTPS checks remain pending.

## 7. Known gaps, ranked by risk
1. High: Render and Neon deployment and redeploy persistence are unverified.
2. High: no classmate review or test-first fixes have been completed.
3. Medium: real GitHub OAuth and local model execution remain unverified.
4. Medium: CI checked widths and keyboard booking. Live waterfall measurements remain pending.
5. Medium: password throttling is in memory per instance and resets on restart. Distributed protection remains unverified.

How I checked: compared the repository and available test evidence against the course's Exercise 4 and 5 instructions.

## 8. Model feature
The app sends a preference and available event titles and IDs to Ollama on the same machine. No inference request leaves the host. Free Render uses the fallback without a local model. Organizer descriptions are also sent locally to draft a title, summary and tags. Drafts require an explicit save. The app excludes account fields and registrations. Free text can still contain personal information. Local inference has no hosted per-request fee. Hardware and electricity costs vary. The app validates IDs and draft fields and falls back on timeouts or invalid responses.

How I checked: reviewed src/model/ollama.cjs and fake-client tests in test/integrations.test.cjs. Real model latency and machine costs remain unmeasured.

## 9. MCP
The project MCP process uses an ordinary session token and calls the same event services as HTTP. Organizer access is checked in the service.

How I checked: reviewed mcp-server/project.cjs and the MCP tests in test/integrations.test.cjs. A real client session remains to be demonstrated.

## Local acceptance update

The project owner confirmed successful Google OAuth sign-in and use of the Gemini model feature on the local demo. The local callback is http://127.0.0.1:3031/auth/google/callback. Google credentials are configured privately and a new Google identity gets a member account. The rehearsal Gemini option sends the recommendation preference and available event titles and IDs, or the organizer's draft description, to Google. The original Ollama option uses loopback. Live Render verification and peer review remain pending.
