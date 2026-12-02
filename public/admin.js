"use strict";

const accessMessage = document.querySelector("#admin-access");
const toolsPanel = document.querySelector("#admin-tools");
const eventForm = document.querySelector("#event-form");
const eventList = document.querySelector("#admin-event-list");
const formMessage = document.querySelector("#event-form-message");
const formTitle = document.querySelector("#event-form-title");
const saveButton = document.querySelector("#save-event");
const cancelEditButton = document.querySelector("#cancel-edit");
let editingEventId = null;

function displayMessage(element, message, isError = false) {
  element.textContent = message;
  element.classList.toggle("is-error", isError);
}

function formatEventDate(value) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

async function apiRequest(url, options = {}) {
  const method = (options.method || "GET").toUpperCase();
  const headers = { ...options.headers };

  if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
    const tokenResponse = await fetch("/api/csrf-token");
    const tokenResult = await tokenResponse.json();
    if (!tokenResponse.ok) throw new Error(tokenResult.error || "Could not get a security token.");
    headers["X-CSRF-Token"] = tokenResult.csrfToken;
  }

  const response = await fetch(url, {
    ...options,
    method,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...headers,
    },
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "The request could not be completed.");
  return result;
}

function createEventCard(event) {
  const card = document.createElement("article");
  card.className = "admin-event-card";

  const details = document.createElement("div");
  details.className = "admin-event-details";

  const title = document.createElement("h3");
  title.textContent = event.title;

  const date = document.createElement("p");
  date.textContent = formatEventDate(event.date);

  const venue = document.createElement("p");
  venue.textContent = event.venue;

  const seats = document.createElement("p");
  seats.textContent = `${event.registeredCount} registered · ${event.remainingSeats} of ${event.seatLimit} seats left`;

  details.append(title, date, venue, seats);
  if (event.description) {
    const description = document.createElement("p");
    description.className = "admin-event-description";
    description.textContent = event.description;
    details.append(description);
  }

  const actions = document.createElement("div");
  actions.className = "admin-event-actions";

  const editButton = document.createElement("button");
  editButton.className = "secondary-button";
  editButton.type = "button";
  editButton.textContent = "Edit";
  editButton.addEventListener("click", () => beginEdit(event));

  const deleteButton = document.createElement("button");
  deleteButton.className = "danger-button";
  deleteButton.type = "button";
  deleteButton.textContent = "Delete";
  deleteButton.disabled = event.registeredCount > 0;
  deleteButton.title = deleteButton.disabled ? "This event has registrations." : "Delete this event";
  deleteButton.addEventListener("click", () => deleteEvent(event));

  actions.append(editButton, deleteButton);
  card.append(details, actions);
  return card;
}

async function loadEvents() {
  try {
    const { events } = await apiRequest("/api/events/admin");
    eventList.replaceChildren();

    if (events.length === 0) {
      const empty = document.createElement("p");
      empty.className = "admin-empty-state";
      empty.textContent = "There are no events yet. Add the first one above.";
      eventList.append(empty);
      return;
    }

    events.forEach((event) => eventList.append(createEventCard(event)));
  } catch (error) {
    displayMessage(accessMessage, error.message, true);
  }
}

function toLocalDateTime(value) {
  const date = new Date(value);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60 * 1000);
  return local.toISOString().slice(0, 16);
}

function beginEdit(event) {
  editingEventId = event.id;
  eventForm.elements.title.value = event.title;
  eventForm.elements.description.value = event.description || "";
  eventForm.elements.date.value = toLocalDateTime(event.date);
  eventForm.elements.venue.value = event.venue;
  eventForm.elements.seatLimit.value = event.seatLimit;
  formTitle.textContent = "Edit event";
  saveButton.textContent = "Save changes";
  cancelEditButton.hidden = false;
  displayMessage(formMessage, "");
  eventForm.scrollIntoView({ behavior: "smooth", block: "center" });
}

function clearEditor() {
  editingEventId = null;
  eventForm.reset();
  formTitle.textContent = "Add an event";
  saveButton.textContent = "Create event";
  cancelEditButton.hidden = true;
  displayMessage(formMessage, "");
}

async function deleteEvent(event) {
  if (!window.confirm(`Delete “${event.title}”? This cannot be undone.`)) return;

  try {
    const result = await apiRequest(`/api/events/${event.id}`, { method: "DELETE" });
    displayMessage(formMessage, result.message);
    if (editingEventId === event.id) clearEditor();
    await loadEvents();
  } catch (error) {
    displayMessage(formMessage, error.message, true);
  }
}

eventForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  displayMessage(formMessage, "Saving event…");

  const formData = Object.fromEntries(new FormData(eventForm).entries());
  const url = editingEventId ? `/api/events/${editingEventId}` : "/api/events";
  const method = editingEventId ? "PUT" : "POST";

  try {
    const result = await apiRequest(url, { method, body: JSON.stringify(formData) });
    displayMessage(formMessage, editingEventId ? "Event updated." : "Event created.");
    clearEditor();
    await loadEvents();
    if (!result.event) displayMessage(formMessage, "Event saved.");
  } catch (error) {
    displayMessage(formMessage, error.message, true);
  }
});

cancelEditButton.addEventListener("click", clearEditor);

async function startAdminPage() {
  try {
    const { user } = await apiRequest("/api/auth/me");
    if (user.role !== "admin") {
      displayMessage(accessMessage, "This page is for administrators. Sign in with an admin account to manage events.", true);
      return;
    }

    accessMessage.hidden = true;
    toolsPanel.hidden = false;
    await loadEvents();
  } catch {
    accessMessage.replaceChildren();
    accessMessage.append(document.createTextNode("Please "));
    const signIn = document.createElement("a");
    signIn.href = "/account.html";
    signIn.textContent = "sign in";
    accessMessage.append(signIn, document.createTextNode(" to continue."));
  }
}

startAdminPage();
