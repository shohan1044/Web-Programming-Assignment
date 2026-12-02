require("dotenv").config();

const readline = require("node:readline/promises");
const { stdin, stdout } = require("node:process");
const mongoose = require("mongoose");
const connectDatabase = require("../config/database");
const User = require("../models/User");

async function promoteAdmin() {
  const terminal = readline.createInterface({ input: stdin, output: stdout });

  try {
    const email = (await terminal.question("Email of the account to make admin: ")).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error("Enter a valid email address.");
    }

    await connectDatabase();
    const user = await User.findOneAndUpdate(
      { email },
      { $set: { role: "admin" } },
      { new: true, runValidators: true }
    );

    if (!user) {
      throw new Error("No account has that email. Create the account first, then run this command again.");
    }

    console.log(`${user.email} now has the admin role. Sign out and sign back in to refresh the session.`);
  } finally {
    terminal.close();
    await mongoose.disconnect();
  }
}

promoteAdmin().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
