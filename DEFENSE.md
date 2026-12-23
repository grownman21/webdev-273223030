# Defence preparation notes

## What the app does

Members browse upcoming events, reserve places and cancel their own registrations. Organizers create and edit events belonging to their club. The latest form checks confirm that summary and tags can be left blank.

## Demo sequence

1. Show an upcoming event with one free place in two member sessions. Make one booking and show the other session receiving a conflict. Cancel the booking from the account that owns it.
2. Open the organizer screen and create an event with the required fields. Show the difference between the organizer and member permissions.
3. Request an event recommendation using a short synthetic preference. Explain that the server validates returned IDs against the available events and uses date order as its fallback.
4. Ask the configured MCP server to list events. Explain how its session token identifies the caller and how the MCP and HTTP paths reach the same service rules.

## Trace a booking through the code

The browser in src/public/client.js sends a POST to the registration endpoint. The handler in src/server.cjs resolves the session and calls register in src/services/events.cjs. The service uses a database transaction and asks src/data/store.cjs to lock the event row. It checks the current registration count before inserting. A competing transaction waits on the same row and sees the updated count. The unique constraint also prevents two registrations by the same member.

## Decisions and trade-offs

- PostgreSQL keeps records across container replacements and provides transactions and row locks.
- Browser JavaScript keeps the static shell simple. The event list depends on the session, so it loads after the browser identifies the signed-in user. Sequential requests add latency.
- Password authentication uses salted scrypt. Session tokens are random and only their hashes are stored. OAuth uses state and PKCE. The Google account path requires a verified email and creates a member when the identity is new.
- The model sees a preference and available event titles and IDs. Recommendation output is constrained to known available IDs. Manual booking works when inference is unavailable.
- The project MCP tools reuse the service layer. That puts registration ownership and organizer permissions in one place.

## Evidence

- The Club Events suite passed 26 tests. Chromium checked keyboard booking focus, loading and failure states, and that event creation and editing work with blank optional fields.
- The public health endpoint responded with HTTP 200 and a healthy database status.
- The browser recorded five same-origin requests and a 384 ms network finish on the public Sign in screen with the cache disabled.
- The peer review led to an explicit public response shape, a Gemini disclosure, focus restoration, and moving Neon CLI tooling dependencies out of the production install.

## Gaps to explain

The production workflow checks were confirmed by the project owner. The Events waterfall numbers and rollback duration are still awaiting recorded measurements. Login throttling is per process. The model can produce a weak ranking even when all IDs are valid.

## Function to rehearse

Open register in src/services/events.cjs and explain the boundaries of its transaction. Describe what would happen if the lock were removed or if the capacity check ran before the transaction. Add your own account of the step you found hardest to explain.
