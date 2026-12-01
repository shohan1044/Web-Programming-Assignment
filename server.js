const express = require("express");
const path = require("node:path");

const app = express();
const port = Number(process.env.PORT) || 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/health", (_request, response) => {
  response.json({ status: "ok", service: "event-registration-system" });
});

app.listen(port, () => {
  console.log(`Event Registration System is running at http://localhost:${port}`);
});
