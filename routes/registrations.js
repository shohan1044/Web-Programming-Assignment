const express = require("express");
const mongoose = require("mongoose");
const Event = require("../models/Event");
const Registration = require("../models/Registration");
const { requireAuth } = require("../middleware/requireAuth");

const router = express.Router();

router.get("/me", requireAuth, async (request, response, next) => {
  try {
    const registrations = await Registration.find({ user: request.session.userId })
      .populate("event")
      .sort({ createdAt: -1 });
    return response.json({ registrations });
  } catch (error) {
    return next(error);
  }
});

router.post("/:eventId", requireAuth, async (request, response, next) => {
  const { eventId } = request.params;
  if (!mongoose.isValidObjectId(eventId)) {
    return response.status(400).json({ error: "Invalid event ID." });
  }

  try {
    const event = await Event.findOneAndUpdate(
      {
        _id: eventId,
        date: { $gte: new Date() },
        $expr: { $lt: ["$registeredCount", "$seatLimit"] },
      },
      { $inc: { registeredCount: 1 } },
      { new: true, runValidators: true }
    );

    if (!event) {
      const existingEvent = await Event.findById(eventId);
      if (!existingEvent) return response.status(404).json({ error: "Event not found." });
      if (existingEvent.date < new Date()) {
        return response.status(400).json({ error: "Registration for this event has closed." });
      }
      return response.status(409).json({ error: "This event is full." });
    }

    try {
      const registration = await Registration.create({
        user: request.session.userId,
        event: eventId,
      });
      return response.status(201).json({
        message: "You are registered for this event.",
        registration,
      });
    } catch (error) {
      try {
        await Event.updateOne({ _id: eventId, registeredCount: { $gt: 0 } }, { $inc: { registeredCount: -1 } });
      } catch (rollbackError) {
        return next(rollbackError);
      }

      if (error.code === 11000) {
        return response.status(409).json({ error: "You are already registered for this event." });
      }

      return next(error);
    }
  } catch (error) {
    return next(error);
  }
});

router.delete("/:eventId", requireAuth, async (request, response, next) => {
  const { eventId } = request.params;
  if (!mongoose.isValidObjectId(eventId)) {
    return response.status(400).json({ error: "Invalid event ID." });
  }

  try {
    const registration = await Registration.findOneAndDelete({
      event: eventId,
      user: request.session.userId,
    });

    if (!registration) {
      return response.status(404).json({ error: "Your registration was not found." });
    }

    await Event.updateOne(
      { _id: eventId, registeredCount: { $gt: 0 } },
      { $inc: { registeredCount: -1 } }
    );

    return response.json({ message: "Your registration has been cancelled." });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
