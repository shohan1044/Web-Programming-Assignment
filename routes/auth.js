const bcrypt = require("bcryptjs");
const express = require("express");
const { rateLimit } = require("express-rate-limit");
const User = require("../models/User");

const router = express.Router();

const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many account attempts. Please try again later." },
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many sign-in attempts. Please try again later." },
});

function cleanEmail(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function validEmail(email) {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function regenerateSession(request) {
  return new Promise((resolve, reject) => {
    request.session.regenerate((error) => (error ? reject(error) : resolve()));
  });
}

function saveSession(request) {
  return new Promise((resolve, reject) => {
    request.session.save((error) => (error ? reject(error) : resolve()));
  });
}

router.post("/register", registerLimiter, async (request, response, next) => {
  const body = request.body && typeof request.body === "object" && !Array.isArray(request.body)
    ? request.body
    : {};
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = cleanEmail(body.email);
  const password = typeof body.password === "string" ? body.password : "";

  if (name.length < 2 || name.length > 80) {
    return response.status(400).json({ error: "Name must be between 2 and 80 characters." });
  }

  if (!validEmail(email)) {
    return response.status(400).json({ error: "Enter a valid email address." });
  }

  if (password.length < 8 || password.length > 128) {
    return response.status(400).json({ error: "Password must be between 8 and 128 characters." });
  }

  try {
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({ name, email, passwordHash });
    return response.status(201).json({
      message: "Account created. You can now sign in.",
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    });
  } catch (error) {
    if (error.code === 11000) {
      return response.status(409).json({ error: "An account with this email already exists." });
    }

    return next(error);
  }
});

router.post("/login", loginLimiter, async (request, response, next) => {
  const body = request.body && typeof request.body === "object" && !Array.isArray(request.body)
    ? request.body
    : {};
  const email = cleanEmail(body.email);
  const password = typeof body.password === "string" ? body.password : "";

  if (!validEmail(email) || password.length === 0 || password.length > 128) {
    return response.status(400).json({ error: "Enter a valid email and password." });
  }

  try {
    const user = await User.findOne({ email }).select("+passwordHash");
    const passwordMatches = user && (await bcrypt.compare(password, user.passwordHash));

    if (!passwordMatches) {
      return response.status(401).json({ error: "Email or password is incorrect." });
    }

    await regenerateSession(request);
    request.session.userId = user.id;
    request.session.role = user.role;
    await saveSession(request);

    return response.json({
      message: "Signed in successfully.",
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    });
  } catch (error) {
    return next(error);
  }
});

router.get("/me", async (request, response, next) => {
  if (!request.session.userId) {
    return response.status(401).json({ error: "You are not signed in." });
  }

  try {
    const user = await User.findById(request.session.userId);

    if (!user) {
      request.session.destroy(() => {});
      return response.status(401).json({ error: "You are not signed in." });
    }

    return response.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch (error) {
    return next(error);
  }
});

router.post("/logout", async (request, response) => {
  if (!request.session) {
    return response.json({ message: "Signed out." });
  }

  request.session.destroy((error) => {
    if (error) {
      return response.status(500).json({ error: "Could not sign out. Please try again." });
    }

    response.clearCookie("event.sid", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    });
    return response.json({ message: "Signed out." });
  });
});

module.exports = router;
