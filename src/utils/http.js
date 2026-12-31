const { ObjectId } = require('mongodb');

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const asyncRoute = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function nonEmptyString(value, name) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new HttpError(400, `${name} must be a non-empty string.`);
  }
  return value;
}

function integer(value, name) {
  if (typeof value !== 'string' || !/^-?\d+$/.test(value) || !Number.isSafeInteger(Number(value))) {
    throw new HttpError(400, `${name} must be an integer.`);
  }
  return Number(value);
}

function document(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new HttpError(400, 'A JSON object is required.');
  }
  return value;
}

function objectId(value) {
  if (typeof value !== 'string' || !/^[0-9a-f]{24}$/i.test(value)) {
    throw new HttpError(400, 'book_id must be a valid MongoDB ObjectId.');
  }
  return new ObjectId(value);
}

async function requireCollection(db, name, createRoute) {
  if (!await db.listCollections({ name }, { nameOnly: true }).hasNext()) {
    throw new HttpError(409, `Create the ${name} collection first using ${createRoute}.`);
  }
}

function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error.code === 121) return res.status(400).json({ message: 'Document failed validation: title must be non-empty.' });
  if (error.code === 48) return res.status(409).json({ message: 'Collection already exists.' });
  if (error.code === 11000) return res.status(409).json({ message: 'Duplicate key.' });
  if (error.status >= 400 && error.status < 500) {
    return res.status(error.status).json({ message: error.message });
  }
  console.error(error);
  return res.status(500).json({ message: 'Internal server error.' });
}

module.exports = { HttpError, asyncRoute, nonEmptyString, integer, document, objectId, requireCollection, errorHandler };
