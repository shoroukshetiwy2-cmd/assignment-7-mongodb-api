const { Router } = require('express');
const { asyncRoute, document, nonEmptyString, objectId, requireCollection } = require('../utils/http');

function logRoutes(db) {
  const router = Router();

  // 7. Insert a log, converting the JSON book ID to the BSON ObjectId for $lookup.
  router.post('/', asyncRoute(async (req, res) => {
    const log = document(req.body);
    const book_id = objectId(log.book_id);
    const action = nonEmptyString(log.action, 'action');
    await requireCollection(db, 'logs', 'POST /collection/logs/capped');
    res.status(201).json(await db.collection('logs').insertOne({ ...log, book_id, action }));
  }));

  return router;
}

module.exports = logRoutes;
