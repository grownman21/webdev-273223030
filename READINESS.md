# Readiness report: Club Events

Draft based on source review and automated tests. The student should verify the live observations and write the final report in their own words.

## 1. Live URL and how to verify it
The live app is at https://club-events-273223030.onrender.com. Its /health endpoint returned status ok and db ok.

Verification evidence: Codex requested the live HTTPS health endpoint and observed the healthy PostgreSQL response. This does not verify redeploy persistence.

## 2. Environment variables
| Name | Purpose | Source | Secret |
| --- | --- | --- | --- |
| PORT | HTTP port | Render or local shell | No |
| DATABASE_URL | PostgreSQL connection | Neon Connect | Yes |
| APP_ORIGIN | Exact public HTTPS origin | Render service URL | No |
| GOOGLE_CLIENT_ID | Google OAuth client identifier | Google Cloud | No |
| GOOGLE_CLIENT_SECRET | Google OAuth exchange secret | Google Cloud | Yes |
| GEMINI_API_KEY | Hosted model credential | Google AI Studio | Yes |
| GEMINI_MODEL | Hosted model name override | Application configuration | No |
| GITHUB_CLIENT_ID | OAuth client identifier | GitHub OAuth app | No |
| GITHUB_CLIENT_SECRET | OAuth exchange secret | GitHub OAuth app | Yes |
| OLLAMA_URL | Local model endpoint | Local model configuration | No |
| TEST_DATABASE_URL | Disposable test database | Local tests or CI service | Yes |
| CLUB_SESSION_TOKEN | Ordinary MCP session | Signed-in user | Yes |

How I checked: reviewed process.env references in src, mcp-server/project.cjs and the CI workflow.

Demo initialization uses SEED_DEMO_DATA and three private password variables, DEMO_ORGANIZER_PASSWORD, DEMO_MEMBER_PASSWORD and DEMO_OTHER_PASSWORD. Render supplies RENDER_EXTERNAL_URL as an alternative origin.

## 3. What happens when things fail
/health returns 503 when the database query fails. Invalid JSON returns a readable 400. Unexpected errors return a generic message. A model failure triggers the date-ordered fallback. The project owner reports that the live failure checks and rollback worked. No rollback duration was supplied.

How I checked: reviewed src/server.cjs and the health and HTTP tests in test/club.test.cjs. The project owner separately confirmed the production checks.

## 4. Four states of one screen
Events shows a loading message, a list, a message when empty, and a readable error with retry when the request fails.

How I checked: reviewed src/public/client.js. Chromium used controlled request delays and errors. The project owner also confirmed the live checks worked.

## 5. Request waterfall
The HTML loads CSS and JavaScript. The browser then requests /api/me, /api/auth/options and /api/events in sequence.

How I checked: traced render in src/public/client.js. The project owner confirmed the DevTools waterfall check worked. A separate Chromium measurement of the live Sign in screen with cache disabled recorded five same-origin requests and 384 ms from the first request to the last completed response. The supplied live test also passed the authenticated Events waterfall check. It did not include a request count or Finish time.

## 6. Security basics checked
Passwords use salted scrypt. Session tokens are hashed in PostgreSQL and sent in HTTP-only, SameSite cookies. Production cookies are Secure. Writes require JSON and reject cross-site fetches. Service rules enforce ownership and capacity. GitHub sign-in uses state and PKCE. Password attempts are limited per account within a single process.

How I checked: reviewed src/data/store.cjs, src/auth/github.cjs, src/server.cjs and src/services/events.cjs. The course secret scan runs in CI. A manual full-history search and live HTTPS checks remain pending.

## 7. Known gaps, ranked by risk
1. High: the live health endpoint passes. The owner confirmed redeploy persistence and rollback worked. Rollback timing is not recorded.
2. High: peer feedback and test-first changes are recorded locally. The fresh independent pass and final student verdicts remain pending.
3. Medium: the owner confirmed local Google OAuth and Gemini. The owner also confirmed that production Google sign-in and Gemini worked.
4. Medium: CI checked widths and keyboard booking. The owner confirmed the live waterfall check. Numeric measurements were not supplied.
5. Medium: password throttling is in memory per instance and resets on restart. Distributed protection remains unverified.

How I checked: compared the repository and available test evidence against the course's Exercise 4 and 5 instructions.

## 8. Model feature
The app sends the preference and available event titles and IDs to local Ollama or to Google when Gemini is configured. The browser discloses the transfer before hosted inference. No account or registration fields are sent, although free-text input can contain personal information. If the provider is down, times out or returns invalid IDs, the app uses a date-ordered fallback. At Google’s published standard paid rates for Gemini 3.1 Flash-Lite, 1,000 text input tokens at $0.25 per million plus 100 output tokens at $1.50 per million is an estimated $0.00040 per call. This is an example, not measured usage. [Google pricing](https://aistudio.google.com/docs/pricing#gemini-3.1-flash-lite)

How I checked: reviewed the recommendation validator and its fake-client tests. In the supplied production test, the synthetic preference `web architecture` displayed `Suggestions: Web Architecture`. This was the normal suggestion state. Model latency and actual token usage were not recorded.

## 9. MCP
The project MCP process uses an ordinary session token and calls the same event services as HTTP. Organizer access is checked in the service.

How I checked: reviewed mcp-server/project.cjs and the MCP tests in test/integrations.test.cjs. The project owner confirmed the Gemini CLI MCP connection works locally.

## Production browser evidence

The supplied live browser report confirmed that `/login` loaded the password form and Google sign-in link. The authenticated `/events` page displayed Upcoming events with one event. The report confirmed a healthy `/health` response and successful recommendations. It did not specify the sign-in method used for that particular Events session.

## Local acceptance update

The project owner confirmed successful Google OAuth sign-in and use of the Gemini model feature on the local demo. The local callback is http://127.0.0.1:3031/auth/google/callback. Google credentials are configured privately and a new Google identity gets a member account. The rehearsal Gemini option sends the recommendation preference and available event titles and IDs to Google. The original Ollama option uses loopback. The latest health check and peer review evidence are recorded above and in REVIEW.md.
