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
- Upcoming events are public; administrator-only routes manage event records.
- The admin role is granted through a local command-line script, never through public registration.
- Signed-in users can register for upcoming events, cancel their own registrations, and view only their own registration list.
- Seat availability is checked and updated atomically; duplicate registrations are blocked by a unique user/event index.

## Local setup

1. Install Node.js 20 or newer.
2. Install dependencies with `npm install`.
3. Copy `.env.example` to `.env`.
4. Set `MONGODB_URI` to a local MongoDB database or MongoDB Atlas connection string.
5. Start the app with `npm run dev` and open `http://localhost:3000`.

## Make an existing account an administrator

1. Create an account in the app first.
2. Stop the running development server with `Ctrl+C`.
3. Run `npm run admin:promote` and enter that account's email address.
4. Restart the app and sign out and back in. The admin page is at `/admin.html`.

Never commit `.env` or put database credentials in source files.

During local development, a temporary session secret is generated if `SESSION_SECRET` still has the example value. This signs users out when the server restarts. Set a private, random value in `.env` for stable local sessions; production requires a private value.

The next implementation steps are security review, deployment, and the assignment report.
