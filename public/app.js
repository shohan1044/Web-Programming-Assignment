"use strict";

const loginForm = document.querySelector("#login-form");
const registerForm = document.querySelector("#register-form");
const loginTab = document.querySelector("#login-tab");
const registerTab = document.querySelector("#register-tab");

async function getCsrfToken() {
  const response = await fetch("/api/csrf-token");
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Could not get a security token.");
  return result.csrfToken;
}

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
    const csrfToken = await getCsrfToken();
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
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
    const csrfToken = await getCsrfToken();
    const response = await fetch("/api/auth/logout", {
      method: "POST",
      headers: { "X-CSRF-Token": csrfToken },
    });
    if (response.ok) window.location.reload();
  });
}

function formatEventDate(value) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function createPublicEventCard(event, user, registeredEventIds) {
  const card = document.createElement("article");
  card.className = "event-card";

  const date = document.createElement("p");
  date.className = "event-card-date";
  date.textContent = formatEventDate(event.date);

  const title = document.createElement("h3");
  title.textContent = event.title;

  const venue = document.createElement("p");
  venue.className = "event-card-venue";
  venue.textContent = event.venue;

  const description = document.createElement("p");
  description.className = "event-card-description";
  description.textContent = event.description || "Join us for this upcoming event.";

  const seats = document.createElement("p");
  seats.className = "event-card-seats";
  seats.textContent = event.remainingSeats > 0
    ? `${event.remainingSeats} ${event.remainingSeats === 1 ? "seat" : "seats"} remaining`
    : "Fully booked";

  const action = createRegistrationAction(event, user, registeredEventIds.has(event.id));
  card.append(date, title, venue, description, seats, action);
  return card;
}

function createRegistrationAction(event, user, isRegistered) {
  if (!user) {
    const signInLink = document.createElement("a");
    signInLink.className = "event-action-link";
    signInLink.href = "/account.html#login";
    signInLink.textContent = "Sign in to register";
    return signInLink;
  }

  const button = document.createElement("button");
  button.className = isRegistered ? "secondary-button event-action" : "primary-button event-action";
  button.type = "button";
  button.textContent = isRegistered ? "Cancel registration" : event.remainingSeats > 0 ? "Register" : "Fully booked";
  button.disabled = !isRegistered && event.remainingSeats <= 0;
  button.addEventListener("click", () => changeRegistration(event, isRegistered, button));
  return button;
}

async function changeRegistration(event, isRegistered, button) {
  const feedback = document.querySelector("#event-feedback");
  button.disabled = true;

  try {
    const csrfToken = await getCsrfToken();
    const response = await fetch(`/api/registrations/${event.id}`, {
      method: isRegistered ? "DELETE" : "POST",
      headers: { "X-CSRF-Token": csrfToken },
    });
    const result = await response.json();

    if (!response.ok) {
      feedback.textContent = result.error || "The registration could not be changed.";
      feedback.classList.add("is-error");
      button.disabled = false;
      return;
    }

    feedback.textContent = result.message;
    feedback.classList.remove("is-error");
    await loadPublicEvents();
  } catch {
    feedback.textContent = "Could not reach the server. Check that the app is running.";
    feedback.classList.add("is-error");
    button.disabled = false;
  }
}

function renderMyRegistrations(registrations) {
  const section = document.querySelector("#my-registrations");
  const registrationList = document.querySelector("#registration-list");
  if (!section || !registrationList) return;

  section.hidden = false;
  registrationList.replaceChildren();

  if (registrations.length === 0) {
    const empty = document.createElement("p");
    empty.className = "registration-empty-state";
    empty.textContent = "You haven’t registered for an event yet.";
    registrationList.append(empty);
    return;
  }

  registrations.forEach((registration) => {
    if (!registration.event) return;

    const card = document.createElement("article");
    card.className = "registration-card";

    const details = document.createElement("div");
    const title = document.createElement("h3");
    title.textContent = registration.event.title;
    const date = document.createElement("p");
    date.textContent = formatEventDate(registration.event.date);
    const venue = document.createElement("p");
    venue.textContent = registration.event.venue;
    details.append(title, date, venue);

    const cancelButton = document.createElement("button");
    cancelButton.className = "secondary-button";
    cancelButton.type = "button";
    cancelButton.textContent = "Cancel registration";
    cancelButton.addEventListener("click", () => changeRegistration(registration.event, true, cancelButton));

    card.append(details, cancelButton);
    registrationList.append(card);
  });
}

async function loadPublicEvents() {
  const eventList = document.querySelector("#event-list");
  if (!eventList) return;

  try {
    const [eventsResponse, userResponse] = await Promise.all([
      fetch("/api/events"),
      fetch("/api/auth/me"),
    ]);
    const response = eventsResponse;
    if (!response.ok) throw new Error("Could not load events.");
    const { events } = await response.json();
    let user = null;
    let registrations = [];

    if (userResponse.ok) {
      const result = await userResponse.json();
      user = result.user;
      const registrationsResponse = await fetch("/api/registrations/me");
      if (registrationsResponse.ok) {
        const registrationResult = await registrationsResponse.json();
        registrations = registrationResult.registrations;
      }
      renderMyRegistrations(registrations);
    } else {
      const myRegistrations = document.querySelector("#my-registrations");
      if (myRegistrations) myRegistrations.hidden = true;
    }

    const registeredEventIds = new Set(
      registrations.map((registration) => registration.event && registration.event.id).filter(Boolean)
    );
    eventList.replaceChildren();

    if (events.length === 0) {
      eventList.className = "empty-state";
      const icon = document.createElement("span");
      icon.className = "empty-icon";
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = "✳";
      const title = document.createElement("h3");
      title.textContent = "No upcoming events yet";
      const message = document.createElement("p");
      message.textContent = "Check back soon for something worth showing up for.";
      eventList.append(icon, title, message);
      return;
    }

    eventList.className = "event-grid";
    events.forEach((event) => eventList.append(createPublicEventCard(event, user, registeredEventIds)));
  } catch {
    eventList.className = "empty-state";
    const message = document.createElement("p");
    message.textContent = "Events could not load. Please refresh the page.";
    eventList.replaceChildren(message);
  }
}

async function updateAdminNavigation() {
  const adminLink = document.querySelector("#admin-nav-link");
  if (!adminLink) return;

  try {
    const response = await fetch("/api/auth/me");
    if (!response.ok) return;
    const { user } = await response.json();
    adminLink.hidden = user.role !== "admin";
  } catch {
    // Keep the admin link hidden when account status cannot be checked.
  }
}

loadPublicEvents();
updateAdminNavigation();
refreshAccountStatus();
