"use strict";

const loginForm = document.querySelector("#login-form");
const registerForm = document.querySelector("#register-form");
const loginTab = document.querySelector("#login-tab");
const registerTab = document.querySelector("#register-tab");

function showAccountTab(tabName) {
  if (!loginTab || !registerTab) return;

  const showLogin = tabName === "login";
  loginTab.classList.toggle("is-active", showLogin);
  registerTab.classList.toggle("is-active", !showLogin);
  loginTab.setAttribute("aria-selected", String(showLogin));
  registerTab.setAttribute("aria-selected", String(!showLogin));
  document.querySelector("#login-panel").hidden = !showLogin;
  document.querySelector("#register-panel").hidden = showLogin;
}

async function submitAccountForm(form, endpoint, messageElement) {
  const formData = Object.fromEntries(new FormData(form).entries());
  messageElement.textContent = "";

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(formData),
    });
    const result = await response.json();

    if (!response.ok) {
      messageElement.textContent = result.error || "Something went wrong. Please try again.";
      messageElement.classList.add("is-error");
      return false;
    }

    messageElement.textContent = result.message;
    messageElement.classList.remove("is-error");
    form.reset();
    return true;
  } catch {
    messageElement.textContent = "Could not reach the server. Check that the app is running.";
    messageElement.classList.add("is-error");
    return false;
  }
}

if (loginTab && registerTab) {
  loginTab.addEventListener("click", () => showAccountTab("login"));
  registerTab.addEventListener("click", () => showAccountTab("register"));

  if (window.location.hash === "#register") showAccountTab("register");
}

if (registerForm) {
  registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const success = await submitAccountForm(
      registerForm,
      "/api/auth/register",
      document.querySelector("#register-message")
    );

    if (success) showAccountTab("login");
  });
}

if (loginForm) {
  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const success = await submitAccountForm(
      loginForm,
      "/api/auth/login",
      document.querySelector("#login-message")
    );

    if (success) await refreshAccountStatus();
  });
}

async function refreshAccountStatus() {
  const statusPanel = document.querySelector("#account-status");
  const formsPanel = document.querySelector("#account-forms");
  if (!statusPanel || !formsPanel) return;

  try {
    const response = await fetch("/api/auth/me");
    if (!response.ok) return;

    const { user } = await response.json();
    statusPanel.hidden = false;
    formsPanel.hidden = true;
    document.querySelector("#signed-in-message").textContent = `Signed in as ${user.name} (${user.email})`;
  } catch {
    // Leave the forms available when the account status request cannot reach the server.
  }
}

const logoutButton = document.querySelector("#logout-button");
if (logoutButton) {
  logoutButton.addEventListener("click", async () => {
    const response = await fetch("/api/auth/logout", { method: "POST" });
    if (response.ok) window.location.reload();
  });
}

refreshAccountStatus();
