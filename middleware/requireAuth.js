function requireAuth(request, response, next) {
  if (!request.session.userId) {
    return response.status(401).json({ error: "Please sign in to continue." });
  }

  return next();
}

function requireAdmin(request, response, next) {
  if (!request.session.userId || request.session.role !== "admin") {
    return response.status(403).json({ error: "Administrator access is required." });
  }

  return next();
}

module.exports = { requireAuth, requireAdmin };
