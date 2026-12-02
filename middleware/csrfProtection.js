const crypto = require("node:crypto");

function createCsrfToken(request, response) {
  if (!request.session.csrfToken) {
    request.session.csrfToken = crypto.randomBytes(32).toString("hex");
  }

  response.set("Cache-Control", "no-store");
  return response.json({ csrfToken: request.session.csrfToken });
}

function csrfProtection(request, response, next) {
  if (["GET", "HEAD", "OPTIONS"].includes(request.method)) return next();

  const expected = request.session && request.session.csrfToken;
  const supplied = request.get("X-CSRF-Token");

  if (typeof expected !== "string" || typeof supplied !== "string") {
    return response.status(403).json({ error: "Security token is missing or expired. Refresh the page and try again." });
  }

  const expectedBytes = Buffer.from(expected);
  const suppliedBytes = Buffer.from(supplied);

  if (
    expectedBytes.length !== suppliedBytes.length ||
    !crypto.timingSafeEqual(expectedBytes, suppliedBytes)
  ) {
    return response.status(403).json({ error: "Security token is invalid. Refresh the page and try again." });
  }

  return next();
}

module.exports = { createCsrfToken, csrfProtection };
