const express = require("express");
const mongoose = require("mongoose");
const Event = require("../models/Event");
const { requireAdmin, requireAuth } = require("../middleware/requireAuth");

const router = express.Router();

function normalizeEvent(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "Enter event details." };
  }

  const title = typeof input.title === "string" ? input.title.trim() : "";
  const description = typeof input.description === "string" ? input.description.trim() : "";
  const venue = typeof input.venue === "string" ? input.venue.trim() : "";
  const date = typeof input.date === "string" ? new Date(input.date) : new Date(Number.NaN);
  const rawSeatLimit = input.seatLimit;
  const seatLimit = typeof rawSeatLimit === "number" ? rawSeatLimit : Number(rawSeatLimit);

  if (title.length < 3 || title.length > 120) {
    return { error: "Title must be between 3 and 120 characters." };
  }

  if (description.length > 2000) {
    return { error: "Description must be 2,000 characters or fewer." };
  }

  if (!Number.isFinite(date.getTime())) {
    return { error: "Enter a valid event date and time." };
  }

  if (venue.length < 2 || venue.length > 160) {
    return { error: "Venue must be between 2 and 160 characters." };
  }

  if (!Number.isSafeInteger(seatLimit) || seatLimit < 1) {
    return { error: "Seat limit must be a whole number greater than zero." };
  }

  return { value: { title, description, date, venue, seatLimit } };
}

router.get("/", async (_request, response, next) => {
  try {
    const events = await Event.find({ date: { $gte: new Date() } }).sort({ date: 1 });
    return response.json({ events });
  } catch (error) {
    return next(error);
  }
});

router.get("/admin", requireAuth, requireAdmin, async (_request, response, next) => {
  try {
    const events = await Event.find().sort({ date: 1 });
    return response.json({ events });
  } catch (error) {
    return next(error);
  }
});

router.get("/:eventId", async (request, response, next) => {
  if (!mongoose.isValidObjectId(request.params.eventId)) {
    return response.status(400).json({ error: "Invalid event ID." });
  }

  try {
    const event = await Event.findById(request.params.eventId);
    if (!event) return response.status(404).json({ error: "Event not found." });
    return response.json({ event });
  } catch (error) {
    return next(error);
  }
});

router.post("/", requireAuth, requireAdmin, async (request, response, next) => {
  const result = normalizeEvent(request.body);
  if (result.error) return response.status(400).json({ error: result.error });

  try {
    const event = await Event.create(result.value);
    return response.status(201).json({ event });
  } catch (error) {
    return next(error);
  }
});

router.put("/:eventId", requireAuth, requireAdmin, async (request, response, next) => {
  if (!mongoose.isValidObjectId(request.params.eventId)) {
    return response.status(400).json({ error: "Invalid event ID." });
  }

  const result = normalizeEvent(request.body);
  if (result.error) return response.status(400).json({ error: result.error });

  try {
    const event = await Event.findById(request.params.eventId);
    if (!event) return response.status(404).json({ error: "Event not found." });

    if (result.value.seatLimit < event.registeredCount) {
      return response.status(400).json({
        error: `Seat limit cannot be below the ${event.registeredCount} existing registrations.`,
      });
    }

    Object.assign(event, result.value);
    await event.save();
    return response.json({ event });
  } catch (error) {
    return next(error);
  }
});

router.delete("/:eventId", requireAuth, requireAdmin, async (request, response, next) => {
  if (!mongoose.isValidObjectId(request.params.eventId)) {
    return response.status(400).json({ error: "Invalid event ID." });
  }

  try {
    const event = await Event.findOneAndDelete({
      _id: request.params.eventId,
      registeredCount: 0,
    });

    if (!event) {
      const stillExists = await Event.exists({ _id: request.params.eventId });
      if (!stillExists) return response.status(404).json({ error: "Event not found." });
      return response.status(409).json({ error: "An event with registrations cannot be deleted." });
    }

    return response.json({ message: "Event deleted." });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
