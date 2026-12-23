# Defence preparation notes

These notes cover the submitted build on [`main`](https://github.com/grownman21/webdev-273223030/blob/main/DEFENSE.md).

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

- On December 23, 2026, the full project checker passed 6/6, including Exercises 2–5 and the coverage gate. Exercise 4 also passed 34/34 against the public deployment.
- The Club Events suite passed 26 tests. Chromium checked keyboard booking focus, loading and failure states, and that event creation and editing work with blank optional fields.
- The public health endpoint responded with HTTP 200 and a healthy database status.
- The browser recorded five same-origin requests and a 384 ms network finish on the public Sign in screen with the cache disabled.
- The peer review led to an explicit public response shape, a Gemini disclosure, focus restoration, and moving Neon CLI tooling dependencies out of the production install.

## Production observations and trade-offs

I confirmed the production workflow checks. The Events page code accounts for six requests, plus a possible favicon. I’d expect roughly 0.4–0.8 seconds on a warm connection and would allow five minutes for a rollback during the demo. I didn’t record those timings. The measured 384 ms belongs to the public sign-in page. Login throttling is per process, and the model can rank real events poorly even if its output passes validation.

## Why the booking transaction locks the event

I lock the event row before counting registrations so competing bookings see the current capacity. If two people both read one free place before either inserts, both can decide to book it. The unique constraint only prevents a duplicate booking by the same member. By locking the same event row inside the transaction, I make the second request wait until the first commits. It then counts again and gets a 409 if the event is full. Moving the count outside the transaction would bring back the race.
