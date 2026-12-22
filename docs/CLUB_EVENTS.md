# Club Events guide

## Run locally

Use Node.js 22.13 or newer. Copy .env.example to .env and supply a private DATABASE_URL for PostgreSQL. The app reads .env when present. Keep the file out of Git.

~~~bash
npm install
npm run migrate
npm run seed
npm start
~~~

Open http://localhost:3000. The seed command prints generated demo passwords on its first run only. Keep the output private. It creates organizer and member accounts and three events. The app runs migrations on startup as well.

## Tests

Set TEST_DATABASE_URL to a separate disposable PostgreSQL database. The tests create and drop isolated schemas. Run npm test and npm run coverage. The CI jobs supply a temporary database automatically.

## Demonstration

1. Sign in as a member and register for Web Architecture Workshop.
2. In a separate browser session, sign in as the other member and show that the event is full.
3. Cancel from My registrations, then show that the place is available.
4. Sign in as the organizer and create or edit an event in Organize.
5. Open src/services/events.cjs for the permission and capacity rules, and src/data/store.cjs for the transaction and row lock.

## GitHub sign-in

Register a GitHub OAuth app with callback APP_ORIGIN/auth/github/callback. Set GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET and APP_ORIGIN privately. The app uses one-time state and S256 PKCE. An existing local account links only to a matching verified GitHub email.

## Model suggestions

Run Ollama locally with llama3.2 and set OLLAMA_URL to its loopback HTTP address. The model ranks available event IDs. The app checks every ID and falls back after 30 seconds or on invalid output. Organizers can also enter a description in Organize to draft a title, summary and tags. Review and edit the fields, add the venue, time and capacity, then create the event. Drafting never saves automatically. A Render instance without a local model uses the fallback.

To run Ollama in Docker alongside the app locally, start the container and pull the model. The named volume retains the model between runs.

~~~bash
docker run -d --name club-ollama -p 127.0.0.1:11434:11434 -v club-ollama:/root/.ollama ollama/ollama
docker exec club-ollama ollama pull llama3.2
~~~

## Project MCP

Set DATABASE_URL and a private CLUB_SESSION_TOKEN for an ordinary signed-in user in the MCP client's environment. Start with npm run --silent mcp:project. The server rechecks the session for each tool call. Never commit or share the session cookie value.

## Deployment

See docs/DEPLOYMENT.md for Neon and Render setup.
