# Club Events guide

## Run locally

Use Node.js 22.13 or newer with SQLite support.

~~~bash
npm install
npm test
npm run seed
npm start
~~~

Open http://localhost:3000. The seed command prints generated demo passwords on its first run. Keep that output private. The organizer account can create and edit events. Two member accounts can demonstrate the last-place rule. Data defaults to the current user's local data directory under .local/share/tu-club-events. Set CLUB_DB to use another file.

## Demonstration

1. Sign in as a member and open Events.
2. Register for Web Architecture Workshop, which starts with one place.
3. Sign in as the other member in a separate browser session and show that the event is full.
4. Cancel the first registration from My registrations.
5. Sign in as the organizer, open Organize, and create an event.
6. Run npm test and explain the HTTP conflict test and SQLite transaction.

## GitHub sign-in

Register a GitHub OAuth application with callback APP_ORIGIN/auth/github/callback. Export GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET and APP_ORIGIN in the environment. Use HTTPS for a deployed instance. Keep the secret outside the repository. Sign in locally and use Link GitHub to connect an existing account. An unlinked GitHub identity with a new verified email creates a member account.

## Event suggestions

Run a local Ollama instance with llama3.2 available. Set OLLAMA_URL to its loopback HTTP address if needed. The app asks the model to rank available event IDs, checks every ID against the database results, and falls back after 2.5 seconds or on invalid output. The app remains usable without the model.

## Project MCP

Seed the same database used by the app. Supply CLUB_EMAIL and CLUB_PASSWORD privately in the MCP client's environment, and set CLUB_DB if the app uses a custom path. Start with npm run --silent mcp:project. The server authenticates the local account and exposes list_events, register_event, cancel_registration and create_event over standard input and output. Restart it when its session expires.

## Container

~~~bash
docker build -t club-events .
docker volume create club-events-data
docker run --rm -p 3000:3000 -v club-events-data:/data club-events node src/server.cjs --seed
docker run --rm -p 3000:3000 -v club-events-data:/data club-events
~~~

A public deployment needs an HTTPS origin, a persistent volume for SQLite, OAuth configuration if enabled and a local model process if suggestions should use the model. The container's loopback address refers to the container itself. Configure the runtime to run the model alongside the app or leave the fallback enabled.
