# Neon and Render deployment

The course uses Neon PostgreSQL for persistent data and a Render web service built from the Dockerfile. The project is on club-events-course-project. Merging to main requires a separate decision.

## Neon

1. Sign in at https://console.neon.tech with GitHub and create a project in a nearby European region.
2. In Connect, copy the PostgreSQL connection string privately. Use a direct connection with TLS for the application and migrations.
3. Put it in DATABASE_URL in Render's environment. For local migration or seeding, set DATABASE_URL in an ignored .env file on your machine. Keep the value out of chat and Git.
4. Start the app or run npm run migrate. Numbered PostgreSQL migrations run under a transaction and an advisory lock. The old SQLite migration remains as history. Existing SQLite data is not automatically imported.

## Render

1. Sign in at https://dashboard.render.com with GitHub. Create New, Web Service and connect grownman21/webdev-273223030.
2. Choose Docker, Frankfurt and the Free instance type. Use club-events-course-project while validating it. Choose an available service name such as webdev-273223030.
3. Set DATABASE_URL privately and APP_ORIGIN to the exact HTTPS origin without a trailing slash. Render supplies PORT.
4. Register a GitHub OAuth app with callback APP_ORIGIN/auth/github/callback. Set GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET in Render's environment. Keep the secret in the dashboard.
5. Set the health check path to /health and auto-deploy to After CI Checks Pass where available. Deploy and wait for the service to report live.
6. Visit the HTTPS URL and /health. A healthy response includes status ok and db ok. Set course.json liveUrl to the verified address without a trailing slash.
7. For demonstration data, run npm run seed locally against the intended database with DATABASE_URL set privately. The command creates demo accounts only when the users table is empty and prints generated passwords once to the local terminal. Keep that output private. Never use a production database for tests.

The local Ollama model requires a separate local process. A Render service without a local model uses deterministic suggestions. A live model needs separately provisioned infrastructure and a design review before changing the loopback restriction.

## Verification

Create an event on the live site with the organizer account. Redeploy the same commit using Manual Deploy and check the event again. Record actual times and observations in READINESS.md. Test GitHub sign-in with a real OAuth app, the two-account registration rule, and failure responses. Measure browser states and the request waterfall before claiming them.

## Local tests

Use a disposable PostgreSQL database for TEST_DATABASE_URL. The test helper creates and drops isolated schemas. Never point it at the production database. Run npm test and npm run coverage. The GitHub Actions jobs provide their own disposable PostgreSQL service.
