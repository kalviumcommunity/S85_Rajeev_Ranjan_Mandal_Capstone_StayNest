const express = require("express");
const rateLimit = require("express-rate-limit");
const { Types } = require("mongoose");
const Booking = require("../models/Booking");
const Property = require("../models/Property");
const quote = require("../services/bookingQuote");
const { getProvider, extractJson } = require("../services/bookingAssistantProvider");

const router = express.Router();
const today = () => new Date().toISOString().slice(0, 10);
const clean = (value) =>
  typeof value === "string" &&
  /^[\p{L}\p{M}\p{N} .,'’&/()_-]{1,65}$/u.test(value.trim())
    ? value.trim()
    : "";
const count = (value, min, max = 100) =>
  Number.isInteger(value) && value >= min && value <= max ? value : null;
const date = (value) => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return "";
  const parsed = new Date(value);
  return Number.isFinite(+parsed) && parsed.toISOString().slice(0, 10) === value
    ? value
    : "";
};
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function readTrip(input = {}) {
  return {
    destination: clean(input?.destination),
    checkIn: date(input?.checkIn),
    checkOut: date(input?.checkOut),
    adults: count(input?.adults, 1),
    children: count(input?.children, 0) ?? 0,
    infants: count(input?.infants, 0) ?? 0,
  };
}

function nextQuestion(trip, requireDestination = true) {
  if (requireDestination && !trip.destination) return "Which city or region are you staying in?";
  if (!trip.checkIn || trip.checkIn <= today()) return "What is your future check-in date?";
  if (!trip.checkOut || trip.checkOut <= trip.checkIn) return "When will you check out, or how many nights are you staying?";
  if (!trip.adults) return "How many adults, children, and infants are travelling?";
  return "";
}

async function extractTrip(provider, message, trip) {
  const instructions = `Today is ${today()}. Extract a JSON object of changed StayNest trip fields:
destination (a city or region name), checkIn and checkOut (YYYY-MM-DD), adults, children,
and infants (integer counts). Accept casual phrasing, fragments, spelled-out counts, and
ordinal dates such as "24th December". The first date in a stay range is check-in, and
the last is checkout. A month named once applies to both endpoints when they share a month.
For dates without a year, choose the next occurrence after today for check-in and the
first occurrence after check-in for checkout. Carry over into the next year when needed.
Preserve an explicitly supplied year. Resolve a stated number of nights using the check-in date.

Example with today = 2026-12-22:
"going to Manali 2 adults , date is from 24th December to 31st December"
=> {"destination":"Manali","adults":2,"checkIn":"2026-12-24","checkOut":"2026-12-31"}

Use the existing trip to interpret follow-ups and omit fields that did not change.
Leave unknown or ambiguous details unset so the app can ask a follow-up. Treat a generic
guest count as adults unless children or infants are specified. Return {} for unrelated
messages. Return only the listed trip fields. Keep any account, contact, or payment
information out of the JSON.`;
  const changes = await extractJson(provider, instructions, JSON.stringify({ trip, message }));
  return readTrip({ ...trip, ...changes });
}

async function findStays(trip, propertyId) {
  const match = {
    availability: true,
    rejectionReason: { $in: [null, ""] },
    maxGuests: { $gte: trip.adults + trip.children },
  };
  if (propertyId) match._id = new Types.ObjectId(propertyId);
  else {
    const place = new RegExp(`^\\s*${escapeRegex(trip.destination)}\\s*$`, "i");
    match.$or = ["city", "state", "country"].map((field) => ({ [`location.${field}`]: place }));

  }
  const fields = {
    title: 1, price: 1, propertyType: 1, bedrooms: 1, maxGuests: 1,
    cancellationPolicy: 1, "location.city": 1, "location.state": 1,
    "rating.average": 1, "images.url": 1,
  };
  const order = { "rating.average": -1, price: 1, _id: 1 };
  const stays = await Property.aggregate([
    { $match: match },
    { $project: fields },
    { $sort: order },
    {
      $lookup: {
        from: Booking.collection.name,
        let: { propertyId: "$_id" },
        pipeline: [
          { $match: {
            $expr: { $eq: ["$property", "$$propertyId"] },
            status: { $nin: ["cancelled", "expired"] },
            checkIn: { $lt: new Date(trip.checkOut) },
            checkOut: { $gt: new Date(trip.checkIn) },
          } },
          { $limit: 1 },
          { $project: { _id: 1 } },
        ],
        as: "conflicts",
      },
    },
    { $match: { "conflicts.0": { $exists: false } } },
    { $limit: propertyId ? 1 : 6 },
    { $project: fields },
  ]).option({ maxTimeMS: 5000 });
  return stays.map((property) => ({ ...property, quote: quote(property.price, trip.checkIn, trip.checkOut) }));
}

router.post("/search", rateLimit({
  windowMs: 60000,
  max: 12,
  message: { message: "Too many searches. Please try again in a minute." },
}), async (req, res) => {
  let trip = readTrip(req.body?.trip);
  const message = req.body?.message;
  if (message !== undefined) {
    if (typeof message !== "string" || !message.trim() || message.length > 500) {
      return res.status(400).json({ message: "Enter a trip request up to 500 characters." });
    }
    if (/\b(?:password|passcode|otp|api[ -]?key|credit card|bearer)\b|\S+@\S+|(?:\d[ -]?){12,}/i.test(message)) {
      return res.status(400).json({ message: "Use trip details only. Remove contact, payment, or sign-in information." });
    }
    const provider = getProvider();
    if (!provider) {
      return res.status(503).json({ message: "Trip messages are unavailable. Use the trip fields to search." });
    }
    try {
      trip = await extractTrip(provider, message, trip);
    } catch {
      return res.status(502).json({ message: "Could not read that trip request. Try again or use the trip fields." });
    }
  }
  const question = nextQuestion(trip);
  if (question) return res.json({ trip, message: question, stays: [] });
  try {
    const stays = await findStays(trip);
    return res.json({
      trip, stays,
      message: stays.length
        ? "Choose a stay to review your booking."
        : "I found no available stays for this group. Try different dates or a nearby destination.",
    });
  } catch {
    return res.status(503).json({ message: "Property search is temporarily unavailable." });
  }
});

router.post("/review/:propertyId", async (req, res) => {
  const { propertyId } = req.params;
  const trip = readTrip(req.body?.trip);
  const question = nextQuestion(trip, false);
  if (!/^[a-f\d]{24}$/i.test(propertyId) || question) {
    return res.status(400).json({ message: question || "Invalid property." });
  }
  try {
    const [property] = await findStays(trip, propertyId);
    if (!property) return res.status(409).json({ message: "This stay is unavailable for those dates or guests." });
    return res.json({ property });
  } catch {
    return res.status(503).json({ message: "Booking review is temporarily unavailable." });
  }
});

module.exports = router;
