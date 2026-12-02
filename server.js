require("dotenv").config();

const crypto = require("node:crypto");
const express = require("express");
const session = require("express-session");
const path = require("node:path");
const { MongoStore } = require("connect-mongo");
const connectDatabase = require("./config/database");
const authRouter = require("./routes/auth");
const eventRouter = require("./routes/events");
const registrationRouter = require("./routes/registrations");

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

app.use(express.json());
app.use(express.urlencoded({ extended: false }));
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

app.use("/api/auth", authRouter);
app.use("/api/events", eventRouter);
app.use("/api/registrations", registrationRouter);

app.get("/api/health", (_request, response) => {
  response.json({ status: "ok", service: "event-registration-system" });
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
