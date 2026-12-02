# Event Registration System

A Node.js, Express, and MongoDB application for the Web Programming assignment.

## Current foundation

- Express serves the browser application from `public/`.
- MongoDB connection settings are loaded from `.env`.
- Mongoose models define users, events, and event registrations.
- Password hashes are excluded from normal query results and JSON output.
- A user can have only one registration per event.
- Users can create accounts, sign in, check their signed-in session, and sign out.
- MongoDB stores the sessions, which expire after two hours.

## Local setup

1. Install Node.js 20 or newer and pnpm.
2. Install dependencies with `pnpm install`.
3. Copy `.env.example` to `.env`.
4. Set `MONGODB_URI` to a local MongoDB database or MongoDB Atlas connection string.
5. Start the app with `pnpm dev` and open `http://localhost:3000`.

Never commit `.env` or put database credentials in source files.

During local development, a temporary session secret is generated if `SESSION_SECRET` still has the example value. This signs users out when the server restarts. Set a private, random value in `.env` for stable local sessions; production requires a private value.

Event management, event registration, and admin account provisioning are the next implementation steps.
