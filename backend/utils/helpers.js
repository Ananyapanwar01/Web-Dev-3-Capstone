const mongoose = require('mongoose');

// Escape user text before putting it in a RegExp (prevents regex injection).
const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const containsRegex = (text) => new RegExp(escapeRegex(text), 'i');
const exactRegex = (text) => new RegExp(`^${escapeRegex(text)}$`, 'i');

// Aggregation pipelines do NOT auto-cast strings to ObjectId, so we do it ourselves.
const toObjectId = (id) => new mongoose.Types.ObjectId(String(id));

// Copy only the allowed keys that are present in the object.
function pick(source, keys) {
  const result = {};
  keys.forEach((key) => {
    if (source[key] !== undefined) result[key] = source[key];
  });
  return result;
}

// Remove duplicate ids (ObjectId or string) while keeping the original values.
const uniqueIds = (ids) => [...new Map(ids.filter(Boolean).map((id) => [String(id), id])).values()];

// Session dates are stored as UTC midnight so "same day" comparisons are exact.
function normalizeDate(date) {
  const d = new Date(date);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

const endOfTodayUTC = () => {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999));
};

module.exports = { escapeRegex, containsRegex, exactRegex, toObjectId, pick, uniqueIds, normalizeDate, endOfTodayUTC };
