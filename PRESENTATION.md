# Club Events | 10-minute presentation
**Goal** — Prove that two students cannot take the last place, then show where the code enforces it.

## Before the room fills
If the demo is already running, use **npm run demo:accounts** privately. Otherwise in VS Code open Terminal and run **npm run demo** on Windows. The terminal prints three local passwords. Keep it off the projector. Open http://127.0.0.1:3030/login in regular and private windows. Use marc@example.test and member@example.test. Keep organizer@example.test ready in a different browser. Never project .env files, cookies or the database URL.

Create a new event with capacity 1 and a future date as organizer. Use a fresh title each rehearsal, since the original events expire. Reload both member windows. Pin src/public/client.js, src/server.cjs, src/services/events.cjs, src/data/store.cjs and test/services.test.cjs. Use Ctrl+P to open files and Ctrl+F for the names below.

## 0:00–0:45 | The problem
“Two students see one free seat. If both click at once, who gets it? Club Events lets members reserve and cancel places, and lets organizers manage their own club. I’ll show the rule from the browser down to PostgreSQL.”

## 0:45–2:15 | Demonstrate the last seat
Register in window A. In window B use the still-visible Sign up button. Expect a full-event error. Refresh B to show zero free places. Cancel in A under My registrations. Refresh B and book. Explain that this shows a stale screen. Open test/last-seat.test.cjs for the simultaneous test. Promise.allSettled starts both attempts together. One succeeds and one returns 409. The test checks the final database state.

## 2:15–3:30 | Trace one HTTP request
Open DevTools → Network → Fetch/XHR. Show the register request without opening cookie headers.
- **src/public/client.js** — render builds event cards. The Sign up action calls api with POST /api/events/:id/register. On success it fetches fresh data.
- **src/server.cjs** — createApp reads the session cookie, resolves the user and checks JSON. The route extracts the event ID, then calls events.register. A successful insert returns 201. Full or duplicate returns 409. Missing login returns 401. Wrong owner returns 403.
- REST fits these few resource operations. GraphQL could let different clients select fields, but it would add a schema and resolvers.

## 3:30–5:00 | Explain the code line by line
In **src/services/events.cjs**, find async function register.
1. requireUser rejects anonymous callers. The session supplies the member ID.
2. transaction groups the checks and insert. A thrown error causes rollback.
3. getEvent locks the event row. In **src/data/store.cjs** show FOR UPDATE. A second booking waits. The next query counts committed registrations after acquiring the lock.
4. The service rejects missing, started, duplicate and full events. Then addRegistration inserts the booking.
5. In **002-postgres-initial.sql** show UNIQUE (member_id, event_id). A registration links one member and one event. The constraint prevents duplicate pairs. The lock protects capacity across different members.
The app uses parameterized SQL through pg. There is no ORM. Values are passed separately from SQL text.

## 5:00–6:00 | Frontend
The server delivers an HTML shell. Browser JavaScript builds the screen, so this is client-side rendering. PostgreSQL owns bookings. The browser holds form values and the current list. In Network show /api/me, /api/auth/options and /api/events. Sequential calls add waiting time. Independent requests could run together. Show docs/UI.md for loading, empty, error and success. Those screenshots use test data.

## 6:00–7:00 | Identity and security
Passwords use salted scrypt. The browser holds a random HttpOnly session cookie. PostgreSQL stores its hash and expiry. Authentication identifies the user. Authorization checks whether they own a booking or organize that club. GitHub OAuth uses state and PKCE. The app checks verified email and requires explicit linking. Only claim live OAuth if demonstrated. JSON checks and cross-site request rejection reduce CSRF risk. Login throttling resets on restart.

## 7:00–8:00 | Ollama and MCP
Show Organize → Draft event details. Enter “Beginner robotics workshop with a team challenge”. Review the title, summary and allowed tags. Saving is separate. **src/model/ollama.cjs** limits requests to loopback and uses a 30-second timeout. Invalid output triggers a basic draft. Recommendations fall back to date order. No hosted inference fee applies. Local power and hardware still cost money.
In **mcp-server/project.cjs** show list_events, register_event, cancel_registration, draft_event and create_event. Each uses the caller’s session and shared services. A member cannot create events. The original course server is separate.

## 8:00–9:15 | Evidence and delivery
Show AC-2 in SPEC.md and test/services.test.cjs. Explain how dependency injection lets tests supply a clock, store or fake model. In test/oauth-capacity.test.cjs show the bounded pending-state test. In test/client-labels.test.cjs show unique labels. A suspicious finding can be false. For example MCP creation goes through the organizer check.
Docker packages Node and the app. CI builds the image and checks tests, coverage, MCP, specification and Chrome. Render starts the server and /health queries PostgreSQL. Neon keeps records outside the container. A successful build alone cannot verify deployment.

## 9:15–10:00 | Finish
“Wherever a booking starts, the same service checks the rule. The database serializes competing bookings. My evidence is the two-window demo and the automated tests.”
State the actual deployment status. If the hosted app is unavailable, identify the demo as local. Mention any unverified OAuth, live model, rollback or peer review. Leave time for one question.

## Quick answers if interrupted
- **Why no cache for capacity?** A stale number can mislead. The transaction always checks the current count.
- **Why no automatic booking retry?** A lost response might follow a successful insert. Refresh state first.
- **Where would you add a waitlist?** Add a migration and service tests, handle promotion inside the cancellation transaction, then expose it to HTTP and MCP.
- **What does coverage miss?** Executing a line does not prove its assertion checks the right result.
- **How do you stop the demo?** Ctrl+C in the terminal, then npm run demo:stop. The local database survives.

## Course references
[Exercise 4](https://webdev-course.tu-sofia.workers.dev/en/resources/exercises/4/) · [Exercise 5](https://webdev-course.tu-sofia.workers.dev/en/resources/exercises/5/) · [Defence and costs](https://webdev-course.tu-sofia.workers.dev/en/resources/lectures/12/)


