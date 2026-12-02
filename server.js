require("dotenv").config();

const crypto = require("node:crypto");
const express = require("express");
const helmet = require("helmet");
const session = require("express-session");
const path = require("node:path");
const { MongoStore } = require("connect-mongo");
const connectDatabase = require("./config/database");
const authRouter = require("./routes/auth");
const eventRouter = require("./routes/events");
const registrationRouter = require("./routes/registrations");
const { createCsrfToken, csrfProtection } = require("./middleware/csrfProtection");

const app = express();
const port = Number(process.env.PORT) || 3000;
const sessionMaxAge = 2 * 60 * 60 * 1000;
const placeholderSessionSecret = "replace-this-with-a-long-random-value";
const configuredSessionSecret = process.env.SESSION_SECRET;

if (
  process.env.NODE_ENV === "production" &&
  (!configuredSessionSecret || configuredSessionSecret === placeholderSessionSecret)
) {
  throw new Error("Set a private SESSION_SECRET in the production environment.");
}

const sessionSecret =
  configuredSessionSecret && configuredSessionSecret !== placeholderSessionSecret
    ? configuredSessionSecret
    : crypto.randomBytes(32).toString("hex");

if (!configuredSessionSecret || configuredSessionSecret === placeholderSessionSecret) {
  console.warn("Using a temporary development session secret; sessions reset when the server restarts.");
}

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        baseUri: ["'self'"],
        fontSrc: ["'self'", "https://fonts.gstatic.com"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
        imgSrc: ["'self'", "data:"],
        objectSrc: ["'none'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "https://fonts.googleapis.com"],
        connectSrc: ["'self'"],
        upgradeInsecureRequests: process.env.NODE_ENV === "production" ? [] : null,
      },
    },
    hsts: process.env.NODE_ENV === "production" ? undefined : false,
  })
);
app.use(express.json({ limit: "20kb" }));
app.use(express.urlencoded({ extended: false, limit: "20kb" }));
app.use(express.static(path.join(__dirname, "public")));
app.use(
  session({
    name: "event.sid",
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({
      mongoUrl: process.env.MONGODB_URI,
      collectionName: "sessions",
      ttl: sessionMaxAge / 1000,
    }),
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: sessionMaxAge,
    },
  })
);

app.get("/api/csrf-token", createCsrfToken);
app.use("/api", csrfProtection);
app.use("/api/auth", authRouter);
app.use("/api/events", eventRouter);
app.use("/api/registrations", registrationRouter);

app.get("/api/health", (_request, response) => {
  response.json({ status: "ok", service: "event-registration-system" });
});

app.use((error, _request, response, next) => {
  if (response.headersSent) return next(error);

  console.error(error);
  const status = Number.isInteger(error.status) ? error.status : 500;
  const message = status >= 500 ? "An unexpected server error occurred." : error.message;
  return response.status(status).json({ error: message });
});

async function startServer() {
  await connectDatabase();

  app.listen(port, () => {
    console.log(`Event Registration System is running at http://localhost:${port}`);
  });
}

startServer().catch((error) => {
  console.error(`Unable to start the application: ${error.message}`);
  process.exitCode = 1;
});
