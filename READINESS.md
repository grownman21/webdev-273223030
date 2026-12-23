# Readiness report: Club Events

I checked the deployed app, reviewed the implementation with Codex, and used the automated tests to verify failure paths. I’ve marked estimates where I didn’t save a measurement.

## 1. Live URL and how to verify it
The live app is at https://club-events-273223030.onrender.com. Its /health endpoint returned status ok and db ok.

On December 23, 2026, the live Exercise 4 check passed 34/34. It received HTTP 200 from `/health` and loaded the public HTML page with the expected title.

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
/health returns 503 when the database query fails. Invalid JSON returns a readable 400. Unexpected errors return a generic message. A model failure triggers the date-ordered fallback. I checked the live failure paths, verified that data survived redeploy, and confirmed that rollback worked. I didn’t time the rollback. For demo planning I would allow about five minutes, as an estimate rather than a recorded recovery time.

How I checked: reviewed src/server.cjs and the health and HTTP tests in test/club.test.cjs. I also checked the production behavior.

## 4. Four states of one screen
Events shows a loading message, a list, a message when empty, and a readable error with retry when the request fails.

How I checked: reviewed src/public/client.js. Chromium used controlled request delays and errors. I also confirmed the live checks worked.

## 5. Request waterfall
The HTML loads CSS and JavaScript. The browser then requests /api/me, /api/auth/options and /api/events in sequence.

How I checked: I traced the browser requests and checked the authenticated Events waterfall in DevTools. I didn’t save the request count or Finish time. My estimate is six required requests (HTML, CSS, JavaScript and three API calls), or about seven if the browser requests a favicon. For a warm service on a connection like the sign-in check, I’d estimate roughly 0.4–0.8 seconds. The separate cache-disabled Chromium measurement for the public sign-in screen was five same-origin requests and 384 ms from the first request to the last completed response.

## 6. Security basics checked
Passwords use salted scrypt. Session tokens are hashed in PostgreSQL and sent in HTTP-only, SameSite cookies. Production cookies are Secure. Writes require JSON and reject cross-site fetches. Service rules enforce ownership and capacity. GitHub sign-in uses state and PKCE. Password attempts are limited per account within a single process.

How I checked: reviewed src/data/store.cjs, src/auth/github.cjs, src/server.cjs and src/services/events.cjs. The live Exercise 4 check reached the public page and `/health` over HTTPS. I also ran a targeted scan of the 39 commits reachable from the fetched refs. It found no committed `.env`, `.env.local` or `.env.production` files and no matches for the tested Google API key, GitHub token, AWS access key or private key patterns.

## 7. Known gaps, ranked by risk
1. High — I confirmed persistence and rollback, but recovery time under load is still unmeasured.
2. Medium — Password throttling is per process and resets on restart. A deployment with multiple instances would need shared throttling.
3. Medium — I checked the authenticated waterfall and observed a successful hosted recommendation. I’m still missing recorded Events timing and provider latency or usage figures.
4. Medium — I received peer feedback and recorded my replies. The follow-up source check was AI-assisted. A separate independent reviewer’s verdict remains open.

How I checked: compared the repository and available test evidence against the course's Exercise 4 and 5 instructions.

## 8. Model feature
The app sends the preference and available event titles and IDs to local Ollama or to Google when Gemini is configured. The browser discloses the transfer before hosted inference. No account or registration fields are sent, although free-text input can contain personal information. If the provider is down, times out or returns invalid IDs, the app uses a date-ordered fallback. At Google’s published standard paid rates recorded for this report on December 23, 2026, for Gemini 3.1 Flash-Lite, 1,000 text input tokens at $0.25 per million plus 100 output tokens at $1.50 per million is an estimated $0.00040 per call. This is an example, not measured usage. [Google pricing](https://aistudio.google.com/docs/pricing#gemini-3.1-flash-lite)

How I checked: reviewed the recommendation validator and its fake-client tests. In production I entered the synthetic preference `web architecture` and got `Suggestions: Web Architecture`. I traced that message in `src/public/client.js`: the date-ordered fallback shows a different message. With Gemini configured for the deployment, the result is consistent with a Gemini response. I didn’t save a provider trace, latency or token counts.

## 9. MCP
The project MCP process uses an ordinary session token and calls the same event services as HTTP. Organizer access is checked in the service.

How I checked: reviewed mcp-server/project.cjs and the MCP tests in test/integrations.test.cjs. I confirmed the Gemini CLI MCP connection locally with an ordinary session token.

## Production browser evidence

I confirmed production Google sign-in. In the authenticated Events check, I saw one upcoming event. I also checked that `/login` displayed the password form and Google sign-in link. The browser evidence for the Events check didn’t record which sign-in method opened that session.

## Local acceptance update

I signed in with Google and tried the Gemini feature on my local demo. The local callback is http://127.0.0.1:3031/auth/google/callback. Google credentials are configured privately and a new Google identity gets a member account. The rehearsal Gemini option sends the recommendation preference and available event titles and IDs to Google. The original Ollama option uses loopback. The latest health check and peer review evidence are recorded above and in REVIEW.md.
